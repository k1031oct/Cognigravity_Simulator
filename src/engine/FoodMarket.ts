/**
 * 食料の売買（塩貨経済）と、貯蓄の釣り合いによる時間執着 w4 の変化
 *
 * 都市の倉庫は食料の市場を兼ねる。
 *  - 大人は毎ティック自分の取り分を市場値で買って食べる。代金は市場の金庫に入る
 *  - 漁師・猟師、養殖師、農耕師、牧畜師は自給と購入のハイブリッド：取り分の SELF_SUPPLY_SHARE は
 *    自分で獲った糧（倉庫に納める前に手元に残す分）で賄い、残りを市場で買う。売上と食費の差が生産者の貯蓄になる
 *  - 子ども（寿命の20%まで）の糧は共同体が持つ（買わない）
 *  - 大潮律の時代は計画配給で、誰も食料を買わない
 *  - 塩貨が足りない者は払える分だけ買い、残りの半分を施しで食べる。食べられなかった分だけ飢える
 *  - 食料を納めた働き手（と商人）は、市場値で金庫から代金を受け取る。塩蔵加工師は加工の手間賃を受け取る
 * 塩貨は金庫を通って食べる者から作る者へ回るだけで、無から生まれも消えもしない。
 *
 * 市場値は人々が感じている食料事情（foodSufficiencyFelt）で上下する：
 *   価格 = FOOD_BASE_PRICE × clamp(1 / 充足率, 0.5, 4)
 *
 * 1生活日ごとに、その日の稼ぎと使った額から貯蓄率 (稼ぎ − 支出) / (稼ぎ + 支出) を求め、
 * 貯蓄が正なら未来への執着 w4 が強まり、使い込めば弱まる（SAVINGS_W4_PER_DAY × 貯蓄率）。
 */

import type { SimulationWorldState } from '../models/WorldState';
import { isTidalLawActive } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { JobId } from '../data/ecologyAndIndustries';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { FERTILE_START_RATIO } from '../data/worldConstants';
import { clamp } from '../utils/math';

/** 充足率1（ちょうど1日分の在庫）のときの食料1ユニットの値（塩貨） */
export const FOOD_BASE_PRICE = 0.5;
/** 払えなかった分のうち、施しで食べられる割合 */
export const FOOD_CHARITY_SHARE = 0.5;
/** 食料を作る職が自分の取り分のうち自給で賄う割合 */
export const SELF_SUPPLY_SHARE = 0.5;
/** 自給と購入のハイブリッドで食べる職 */
const FOOD_PRODUCER_JOBS: ReadonlySet<JobId> = new Set<JobId>(['fisher_hunter', 'aquaculturist', 'farmer', 'herder']);
/** 塩蔵加工師が加工1ユニットごとに受け取る手間賃（市場値に対する割合） */
const PRESERVE_WAGE_SHARE = 0.3;
/** 貯蓄率1（稼ぎを全て蓄えた日）の w4 の変化 */
export const SAVINGS_W4_PER_DAY = 0.02;
/** 1日の稼ぎと支出の合計がこれ未満の日は、貯蓄の傾向を測らない */
const MIN_DAILY_FLOW = 0.2;

/** 今の市場値（食料1ユニットあたりの塩貨） */
export function computeFoodPrice(feltSufficiency: number): number {
  return FOOD_BASE_PRICE * clamp(1 / Math.max(0.05, feltSufficiency), 0.5, 4);
}

/**
 * その人が自分の取り分のうち市場で買う割合（0〜1）。
 * 子どもと大潮律の時代は 0、食料を作る職は 1 − SELF_SUPPLY_SHARE、それ以外の大人は 1。
 */
export function purchasedFoodShare(state: SimulationWorldState, a: WorldAgent): number {
  if (isTidalLawActive(state)) return 0;
  if (a.age / Math.max(1, a.maxAge) < FERTILE_START_RATIO) return 0;
  if (a.job && FOOD_PRODUCER_JOBS.has(a.job)) return 1 - SELF_SUPPLY_SHARE;
  return 1;
}

/**
 * 1ティック分の食事を買う。払えた割合（0〜1）を返し、代金は市場の金庫へ入る。
 * cost が 0 のとき（買わない者・食べない者）は 1。
 */
export function buyMeal(state: SimulationWorldState, a: WorldAgent, cost: number): number {
  if (cost <= 0) return 1;
  const paid = a.spend(cost);
  state.foodMarketCoin += paid;
  return paid / cost;
}

/** 食料を納めた働き手に、市場値で金庫から代金を払う（金庫にある分まで） */
export function payForDelivery(state: SimulationWorldState, a: WorldAgent, amount: number): void {
  if (amount <= 0 || isTidalLawActive(state)) return;
  const pay = Math.min(state.foodMarketCoin, amount * state.foodPrice);
  state.foodMarketCoin -= pay;
  a.wealth += pay;
}

/** 塩蔵加工の手間賃を、塩蔵・発酵加工師に働ける力の割合で分ける */
export function payPreserveWages(state: SimulationWorldState, workers: WorldAgent[], preserved: number): void {
  if (preserved <= 0 || isTidalLawActive(state)) return;
  const preservers = workers.filter((a) => a.job === 'food_preserver' && a.workCapacity > 0);
  const labor = preservers.reduce((s, a) => s + a.workCapacity, 0);
  if (labor <= 0) return;
  const pay = Math.min(state.foodMarketCoin, preserved * state.foodPrice * PRESERVE_WAGE_SHARE);
  state.foodMarketCoin -= pay;
  for (const a of preservers) a.wealth += (pay * a.workCapacity) / labor;
}

/**
 * 1生活日の締め：その日の稼ぎと支出から貯蓄率を求めて w4 を動かし、次の日の帳簿を開く。
 * 塩貨の目減り（溶解）や仕送りは稼ぎにも支出にも数えない。
 */
export function settleSavingsDay(a: WorldAgent): void {
  const net = a.wealth - a.dayWealthStart + a.dayExemptLoss;
  const spent = a.daySpend;
  const earned = Math.max(0, net + spent);
  const flow = earned + spent;
  if (flow >= MIN_DAILY_FLOW) {
    const savingsRate = (earned - spent) / flow;
    a.w[3] = clamp(a.w[3] + SAVINGS_W4_PER_DAY * savingsRate, -1, 1);
  }
  a.dayWealthStart = a.wealth;
  a.daySpend = 0;
  a.dayExemptLoss = 0;
}

/** 1生活日の境目か */
export function isSavingsDayBoundary(tick: number): boolean {
  return tick % FOOD_DAY_TICKS === 0;
}
