/**
 * 一人ひとりの食料値（性質定義 4）
 *
 * 社会全体の食料局面（R_food による豊穣・均衡・緊縮・飢饉の切り替え）は持たない。
 * 人はそれぞれ食料値 satiety（0〜100）を持ち、暮らすほど減る（personalDailyFoodNeed）。
 * 減ってきたら自分で倉庫（市場）から食料を買って食べ、食料値を戻す。払えない分は施しで一部だけ食べられ、
 * 倉庫に食料がなければ食べられない。食料値が尽きかけると体が削れる（高齢・虚弱ほど重い）。
 * 伴侶と結ばれるか・身ごもった子が育つかは、本人の食料値と体で決まる（canBond・gestationRate）。
 *
 * R_food（倉庫の在庫と納品の流れが消費の何日分か）は、観測のための値として残す。行いを決めることはない。
 * 局面の名（豊穣期など）も、R_food から後で読んだラベルにすぎない。
 *
 * 人間同士の出産には「育児の糧」BIRTH_FOOD_COST を倉庫から支払う。
 */

import { inEconomyScope } from './LocalEconomy';
import type { SimulationWorldState } from '../models/WorldState';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import type { WorldAgent } from '../models/WorldAgent';
import { getJobDefinition } from '../data/ecologyAndIndustries';
import { preservedFoodTotal, rawFoodTotal, takeFood } from '../models/EcosystemGrid';
import {
  FOOD_CHARITY_SHARE,
  buyMeal,
  purchasedFoodShare,
  isSavingsDayBoundary,
  settleSavingsDay,
} from './FoodMarket';
import { updateMarketPrices } from './MarketPrices';
import { SEX_TRAITS } from '../data/sexTraits';

/** 人間1人が1日に食べる食料ユニット */
export const DAILY_FOOD_PER_CAPITA = 1;

/** 人間同士の出産1回で倉庫から支払う育児の糧（食料ユニット） */
export const BIRTH_FOOD_COST = 2;

/** 飢えの毎ティックのダメージ（食料値 0 のとき。高齢・虚弱ほど重い） */
export const FAMINE_ENERGY_DAMAGE = 1.2;

/** 1生活日の標準の食事量（1日分）を食べたときに戻る食料値。暮らしで1日に減る量も同じ */
export const SATIETY_PER_DAY = 60;
/** これを下回ると食事を取りに行く（腹が減った） */
export const APPETITE_SATIETY = 70;
/** 1回の食事で食べる上限（1生活日分の何割か） */
const MEAL_DAY_SHARE = 0.5;
/** これを下回ると体が削れ始める */
export const STARVING_SATIETY = 15;
/** 空腹で思考が濁る（食料値がこれを下回ると、毎ティック noise が増える） */
const HUNGER_NOISE_SATIETY = 30;
const HUNGER_NOISE = 0.4;
/** 伴侶と結ばれるのに必要な食料値（自分が食べられていないと、人を想う余裕がない） */
export const BOND_SATIETY = 60;
/** 胎の子が育つ食料値（これより下では胎の子は育たない）と、よく育つ食料値 */
const GESTATION_SATIETY = 60;
const GESTATION_RICH_SATIETY = 85;
/** 身ごもる前に二人の懐で見込む、子の糧の日数 */
const CHILD_FOOD_DAYS = 4;
/** 満ち足りた体に蓄えられる滋養（vigor）：食料値がこれ以上で満ち、下回ると抜ける */
const VIGOR_SATIETY = 80;
const VIGOR_GAIN_TICKS = 120;
const VIGOR_DECAY_TICKS = 240;

/** 観測のためのラベル（行いを決めない） */
export type FoodRegime = 'abundance' | 'balance' | 'austerity' | 'famine';

export const FOOD_REGIME_LABELS: Record<FoodRegime, string> = {
  abundance: '豊かな食卓',
  balance: '足りている',
  austerity: '細る食卓',
  famine: '飢えが広がる',
};

/** 倉庫で食べる人間 */
function isFedHuman(a: WorldAgent): boolean {
  return a.species === 'human' && inEconomyScope(a);
}

/** 倉庫で食べる人間の人数 */
export function countFedHumans(state: SimulationWorldState): number {
  return state.agents.filter(isFedHuman).length;
}

/**
 * 1人の1生活日の食事量（DAILY_FOOD_PER_CAPITA が標準）。
 *  - 一次産業と傭兵の体を使う仕事が標準で、工房・酒場・市場の仕事は少し少ない
 *  - 生まれて間もない子（寿命の15%まで）と老いた者（寿命の80%以降）は少ない
 *  - 身重の者は多い
 */
export function personalDailyFoodNeed(a: WorldAgent): number {
  let need = DAILY_FOOD_PER_CAPITA;
  if (a.job) {
    const def = getJobDefinition(a.job);
    if (def.sector !== 'primary' && a.job !== 'mercenary') need *= 0.9;
  }
  const lifeRatio = a.age / Math.max(1, a.maxAge);
  if (lifeRatio < 0.15) need *= 0.7;
  else if (lifeRatio > 0.8) need *= 0.85;
  if (a.gestationTimer > 0) need *= 1.1;
  return need;
}

/** 倉庫で食べる人間全員の1生活日の消費量（観測用） */
export function computeDailyFoodNeed(state: SimulationWorldState): number {
  let sum = 0;
  for (const a of state.agents) if (isFedHuman(a)) sum += personalDailyFoodNeed(a);
  return sum;
}

/** 出産時に育児の糧を倉庫から取る（傷みやすいものから使う。ある分だけ） */
export function payBirthFood(state: SimulationWorldState): boolean {
  const wh = state.warehouse;
  const available = rawFoodTotal(wh) + preservedFoodTotal(wh);
  if (available > 0) takeFood(wh, Math.min(BIRTH_FOOD_COST, available));
  return true;
}

/** R_food（観測用）：倉庫の在庫（保存食は1.5倍）＋1生活日の納品の見込みが、1生活日の消費の何日分か */
export function computeFoodSufficiency(state: SimulationWorldState, dailyNeed: number): number {
  const wh = state.warehouse;
  return (rawFoodTotal(wh) + preservedFoodTotal(wh) * 1.5 + state.foodInflowDaily) / Math.max(1, dailyNeed);
}

/** 観測のためのラベル（人々の食料値の平均から読む） */
export function classifyFoodRegime(meanSatiety: number): FoodRegime {
  if (meanSatiety >= 75) return 'abundance';
  if (meanSatiety >= 50) return 'balance';
  if (meanSatiety >= 25) return 'austerity';
  return 'famine';
}

/**
 * 身ごもった子の育つ速さ：母本人の食料値で決まる（食べられていない母の胎は育たない）。
 * 加えて、身ごもるには、伴侶と二人の懐で、市場の値段で子の数日分の糧が買えると見込めること（本人たちの懐と、目に見える値段）
 */
export function gestationRate(state: SimulationWorldState, mother: WorldAgent, partner: WorldAgent): number {
  if (mother.satiety < GESTATION_SATIETY) return 0;
  if (mother.gestationTimer <= 0 && mother.wealth + partner.wealth < CHILD_FOOD_DAYS * DAILY_FOOD_PER_CAPITA * 0.7 * state.foodPrice) return 0;
  if (mother.satiety >= GESTATION_RICH_SATIETY) return 1.3;
  return 1;
}

/** 二人が伴侶として結ばれる体の余裕があるか（本人たちの食料値） */
export function canBond(a: WorldAgent, b: WorldAgent): boolean {
  return a.satiety >= BOND_SATIETY && b.satiety >= BOND_SATIETY;
}

/**
 * 毎ティック：一人ひとりの暮らしで食料値が減り、腹が減った人は倉庫（市場）で食料を買って食べる。
 * 払えない分は施しで一部だけ食べられる。倉庫が空なら食べられない。食料値が尽きかけると体が削れる。
 * 観測用に R_food と人々の食卓のラベルを更新し、需給で値段を動かす。
 */
export function processFoodConsumptionAndRegime(state: SimulationWorldState): void {
  let humans = 0;
  let dailyNeed = 0;
  let satietySum = 0;
  const dayBoundary = isSavingsDayBoundary(state.tick);
  const wh = state.warehouse;
  let available = rawFoodTotal(wh) + preservedFoodTotal(wh);
  let eaten = 0;
  for (const a of state.agents) {
    if (!isFedHuman(a)) continue;
    humans++;
    const need = personalDailyFoodNeed(a);
    dailyNeed += need;
    // 暮らしで減る
    a.satiety = Math.max(0, a.satiety - (SATIETY_PER_DAY / FOOD_DAY_TICKS) * SEX_TRAITS[a.sex].satietyUse);
    // 腹が減ったら、1回の食事の分だけ食べる（倉庫にある分まで）
    if (a.satiety < APPETITE_SATIETY && available > 0) {
      const want = Math.min(need * MEAL_DAY_SHARE, (need * (100 - a.satiety)) / SATIETY_PER_DAY, available);
      const bought = purchasedFoodShare(state, a);
      const paidRatio = bought > 0 ? buyMeal(state, a, want * bought * state.foodPrice) : 1;
      const unpaid = bought * (1 - paidRatio);
      const portion = want * (1 - unpaid * (1 - FOOD_CHARITY_SHARE));
      available -= portion;
      eaten += portion;
      a.satiety = Math.min(100, a.satiety + (portion / need) * SATIETY_PER_DAY);
    }
    satietySum += a.satiety;
    if (a.satiety < HUNGER_NOISE_SATIETY) a.noise = Math.min(100, a.noise + HUNGER_NOISE);
    if (a.satiety < STARVING_SATIETY) {
      const frailty = 0.6 + 0.8 * Math.min(1, a.age / Math.max(1, a.maxAge));
      a.sufferAttrition(FAMINE_ENERGY_DAMAGE * frailty * (1 - a.satiety / STARVING_SATIETY));
    }
    // 滋養：満ち足りた体に蓄えられ、そうでない間は抜けていく
    if (a.satiety >= VIGOR_SATIETY) a.vigor = Math.min(1, a.vigor + 1 / VIGOR_GAIN_TICKS);
    else if (a.vigor > 0) a.vigor = Math.max(0, a.vigor - SEX_TRAITS[a.sex].vigorDecay / VIGOR_DECAY_TICKS);
    // 体力の上限（性差）
    if (a.energy > SEX_TRAITS[a.sex].energyCap) a.energy = SEX_TRAITS[a.sex].energyCap;
    // 1生活日の締め：稼ぎと支出の釣り合い（貯蓄）が時間執着 w4 を動かす
    if (dayBoundary) settleSavingsDay(a);
  }

  takeFood(wh, eaten);
  state.market.foodConsumed += eaten;

  // 観測：納品の流れを1生活日でならし、R_food と食卓のラベルを更新する
  state.foodInflowDaily += (state.foodInflowThisTick * FOOD_DAY_TICKS - state.foodInflowDaily) / FOOD_DAY_TICKS;
  state.foodInflowThisTick = 0;
  state.foodSufficiency = computeFoodSufficiency(state, dailyNeed);
  state.foodSufficiencyFelt =
    humans > 0 && state.lastFedHumans > 0
      ? state.foodSufficiencyFelt + (state.foodSufficiency - state.foodSufficiencyFelt) / FOOD_DAY_TICKS
      : state.foodSufficiency;
  state.lastFedHumans = humans;
  state.foodRegime = humans > 0 ? classifyFoodRegime(satietySum / humans) : 'abundance';
  updateMarketPrices(state, dailyNeed);
}
