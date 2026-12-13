/**
 * 食料を買う人と、貯蓄の釣り合いによる時間執着 w4 の変化
 *
 * 市場と倉庫はない（必需品と商売 2章）。食料は作った人が自分の蓄えに持ち、腹の減った人は自分・家族の蓄えから食べ、
 * 足りなければ近くで余らせている人から買う（Trade）。子どもは買わない（親の蓄えと施しで食べる）。
 *
 * 1生活日ごとに、その日の稼ぎと使った額から貯蓄率 (稼ぎ − 支出) / (稼ぎ + 支出) を求め、
 * 貯蓄が正なら未来への執着 w4 が強まり、使い込めば弱まる（SAVINGS_W4_PER_DAY × 貯蓄率）。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { FERTILE_START_RATIO } from '../data/worldConstants';
import { clamp } from '../utils/math';
import { isSocialBeing } from '../models/SpeciesSociety';

/** 貯蓄率1（稼ぎを全て蓄えた日）の w4 の変化 */
export const SAVINGS_W4_PER_DAY = 0.02;
/** 1日の稼ぎと支出の合計がこれ未満の日は、貯蓄の傾向を測らない */
const MIN_DAILY_FLOW = 0.2;

/** 食料を自分で買う人か（三種族の社会の大人。子どもは親の蓄えと施しで食べる。docs/threat-society-spec-2026-12-13.md） */
export function purchasedFoodShare(_state: SimulationWorldState, a: WorldAgent): number {
  if (!isSocialBeing(a)) return 0;
  if (a.age / Math.max(1, a.maxAge) < FERTILE_START_RATIO) return 0;
  return 1;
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
