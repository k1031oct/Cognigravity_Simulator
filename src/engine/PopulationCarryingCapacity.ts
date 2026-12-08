/**
 * 食料充足率 R_food による人間人口の自然制御（v3_5.md 第4節）
 *
 * 固定の人口上限は持たない。都市倉庫の食料と人間の消費の釣り合いから
 *   R_food = (生食料の合計 + 保存食の合計 × 1.5 + 1生活日に納められる見込み) / max(1, 1生活日の消費量)
 * （納められる見込みは食料の納品量を1生活日でならした `foodInflowDaily`。生食料は日々傷むため在庫だけでは日数が伸びない）
 * を求め、4つの局面で出生・ボンディング・飢餓を切り替える。
 * 1生活日の消費量は一律の「人数 × 1」ではなく、生きている一人ひとりの状態から積み上げる
 * （personalDailyFoodNeed：職業の重さ・幼さ・老い・身重・大潮律の配給）。
 *   豊穣期   R ≥ 1.5        懐胎の進みが 1.3 倍
 *   均衡期   0.8 ≤ R < 1.5  通常
 *   緊縮期   0.4 ≤ R < 0.8  人間同士の新規ボンディングと出産が完全停止
 *   飢饉期   R < 0.4        毎ティック飢餓ダメージ（高齢・虚弱ほど重い）
 *
 * 食料難では女性と子どもへの配給を優先し、男性の取り分を削って女性と子どもの充足率を出産できる水準（0.8）まで
 * 引き上げる（傾斜配給）。新規ボンディングと懐胎はこの傾斜後の充足率で決まる。豊穣期は男性が多く食べ、
 * 滋養（vigor）を蓄えて紛争での生存率が上がる。
 *
 * 「人口」は都市の倉庫で食べる人間（非偉人・非不死）のみ。海・山の民は自然から直接糧を得るため、
 * 不死の結晶兵は食を必要としないため数えない。
 *
 * 加えて、人間同士の出産には「育児の糧」BIRTH_FOOD_COST を倉庫から支払う（v3.4 ISSUE-03 の考え方を継承）。
 * 人間は生まれてすぐ次の世代を持てるため、在庫日数だけで出生を止めると反応が1世代遅れて人口が数倍に
 * 行き過ぎる。出産のたびに倉庫が減ることで、R_food が出生の勢いにすぐ追従する。
 */

import { inEconomyScope } from './LocalEconomy';
import type { SimulationWorldState } from '../models/WorldState';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { appendWorldLog, isTidalLawActive } from '../models/WorldState';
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

/** 人間1人が1日に食べる食料ユニット */
export const DAILY_FOOD_PER_CAPITA = 1;

/** 人間同士の出産1回で倉庫から支払う育児の糧（食料ユニット） */
export const BIRTH_FOOD_COST = 2;

/** 飢饉期の毎ティック飢餓ダメージ（v3_5.md 4. の基準値） */
export const FAMINE_ENERGY_DAMAGE = 1.2;

/**
 * 食料難の暮らしの重さ（毎ティック）。空腹で思考が濁る。
 * 塩貨の目減りは値上がりした食料を市場で買うことで起こり（FoodMarket）、貧困層が塩一揆の火種になる。
 */
const SCARCITY_STRESS: Record<FoodRegime, { noise: number }> = {
  abundance: { noise: 0 },
  balance: { noise: 0 },
  austerity: { noise: 0.15 },
  famine: { noise: 0.6 },
};

export type FoodRegime = 'abundance' | 'balance' | 'austerity' | 'famine';

export const FOOD_REGIME_LABELS: Record<FoodRegime, string> = {
  abundance: '豊穣期',
  balance: '均衡期',
  austerity: '食糧難・緊縮期',
  famine: '飢饉・淘汰期',
};

/** 食料事情の実感がならされる時間（ティック、ゲーム内1日） */
const FELT_SMOOTHING_TICKS = 12;

/** 大潮律の配給：精密な配給で食べ残しと浪費がなくなり、1人あたりの消費が減る */
const TIDAL_LAW_RATION = 0.85;

/** 倉庫で食べる人間（非偉人・非不死） */
function isFedHuman(a: WorldAgent): boolean {
  return a.species === 'human' && !a.isLegend && !a.isImmortal && inEconomyScope(a);
}

/** 倉庫で食べる人間（非偉人・非不死）の人数 */
export function countFedHumans(state: SimulationWorldState): number {
  return state.agents.filter(isFedHuman).length;
}

/**
 * 1人の1生活日の食事量（DAILY_FOOD_PER_CAPITA が標準）。
 *  - 一次産業と傭兵の体を使う仕事が標準で、工房・酒場・市場の仕事は少し少ない
 *  - 生まれて間もない子（寿命の15%まで）と老いた者（寿命の80%以降）は少ない
 *  - 身重の者は多い
 */
export function personalDailyFoodNeed(a: WorldAgent, tidalLaw: boolean): number {
  let need = DAILY_FOOD_PER_CAPITA;
  if (a.job) {
    const def = getJobDefinition(a.job);
    if (def.sector !== 'primary' && a.job !== 'mercenary') need *= 0.9;
  }
  const lifeRatio = a.age / Math.max(1, a.maxAge);
  if (lifeRatio < 0.15) need *= 0.7;
  else if (lifeRatio > 0.8) need *= 0.85;
  if (a.gestationTimer > 0) need *= 1.1;
  if (tidalLaw) need *= TIDAL_LAW_RATION;
  return need;
}

/** 倉庫で食べる人間全員の1生活日の消費量 */
export function computeDailyFoodNeed(state: SimulationWorldState): number {
  const tidalLaw = isTidalLawActive(state);
  let sum = 0;
  for (const a of state.agents) if (isFedHuman(a)) sum += personalDailyFoodNeed(a, tidalLaw);
  return sum;
}

/**
 * 出産時に育児の糧を倉庫から取る（傷みやすいものから使う）。
 * 懐胎は母の局面が均衡期以上のときだけ進むため、産み月には糧の流れはある。
 * 倉庫が食事の直後で空でも出産は止めず、ある分だけを取る（在庫の瞬間値で出産が何日も待たされないように）。
 */
export function payBirthFood(state: SimulationWorldState): boolean {
  const wh = state.warehouse;
  const available = rawFoodTotal(wh) + preservedFoodTotal(wh);
  if (available > 0) takeFood(wh, Math.min(BIRTH_FOOD_COST, available));
  return true;
}

/**
 * 食料充足率 R_food：「倉庫の在庫（保存食は1.5倍に数える）＋ これから1生活日に納められる見込み」が
 * 1生活日の消費の何日分あるか。
 * 生食料は1日に15〜50%傷むため、在庫だけでは作る量と食べる量が釣り合っていても日数が伸びない。
 * 人々は日々の納品の流れも含めて食料事情を感じ取る（納品が消費に届いていれば R ≥ 1）。
 */
export function computeFoodSufficiency(state: SimulationWorldState, dailyNeed: number): number {
  const wh = state.warehouse;
  return (rawFoodTotal(wh) + preservedFoodTotal(wh) * 1.5 + state.foodInflowDaily) / Math.max(1, dailyNeed);
}

export function classifyFoodRegime(rFood: number): FoodRegime {
  if (rFood >= 1.5) return 'abundance';
  if (rFood >= 0.8) return 'balance';
  if (rFood >= 0.4) return 'austerity';
  return 'famine';
}

/** 懐胎の進み（人間同士の出産に掛かる倍率）。緊縮期・飢饉期は 0 */
export function humanGestationRate(regime: FoodRegime): number {
  if (regime === 'abundance') return 1.3;
  if (regime === 'balance') return 1;
  return 0;
}

/** 人間同士の新規ボンディングが可能か */
export function humanBondingAllowed(regime: FoodRegime): boolean {
  return regime === 'abundance' || regime === 'balance';
}

/** 豊穣期に男性が食べる量（標準の倍率） */
export const MEN_FEAST_RATION = 1.2;
/** 食料難で男性の配給を切り詰められる下限（標準の倍率） */
export const MEN_RATION_MIN = 0.4;
/** 女性と子どもへの傾斜配給で目指す充足率（均衡期の下限＝懐胎が進む水準） */
const BIRTH_SUFFICIENCY = 0.8;
/** 豊穣期に男性の滋養が満ちるまでのティック（3生活日） */
const VIGOR_GAIN_TICKS = 120;
/** 豊穣期でない間に滋養が抜けきるまでのティック（6生活日。配給が削られるほど速く抜ける） */
const VIGOR_DECAY_TICKS = 240;

/**
 * 男性の配給率を決める。
 *  - 豊穣期：男性は多く食べる（MEN_FEAST_RATION）
 *  - 均衡期：標準
 *  - 緊縮期・飢饉期：女性と子どもの充足率が BIRTH_SUFFICIENCY に届くまで男性の取り分を削る（下限 MEN_RATION_MIN）
 * felt は標準の消費（nominal = priorityNeed + menNeed）に対する充足率。
 */
export function computeMenRation(
  regime: FoodRegime,
  felt: number,
  priorityNeed: number,
  menNeed: number
): number {
  if (regime === 'abundance') return MEN_FEAST_RATION;
  if (regime === 'balance' || menNeed <= 0) return 1;
  const stock = felt * (priorityNeed + menNeed);
  const ration = (stock / BIRTH_SUFFICIENCY - priorityNeed) / menNeed;
  return Math.min(1, Math.max(MEN_RATION_MIN, ration));
}

/**
 * 毎ティック：人間の食事（生食料から先に食べ、足りなければ保存食）、R_food の更新、
 * 局面の切り替えログ、男女の傾斜配給、飢えのダメージ、男性の滋養を処理する。
 *
 * R_food と局面は標準の消費（配給の増減を入れない量）に対して測る。配給を削った分で R_food が
 * 見かけ上よくなり、局面が勝手に戻ってしまうのを防ぐため。実際に倉庫から減るのは傾斜後の量。
 */
export function processFoodConsumptionAndRegime(state: SimulationWorldState): void {
  const tidalLaw = isTidalLawActive(state);
  let humans = 0;
  let priorityNeed = 0;
  let menNeed = 0;
  for (const a of state.agents) {
    if (!isFedHuman(a)) continue;
    humans++;
    const need = personalDailyFoodNeed(a, tidalLaw);
    if (a.isRationPriority) priorityNeed += need;
    else menNeed += need;
  }
  const dailyNeed = priorityNeed + menNeed;

  // 納品の流れを1生活日でならす
  state.foodInflowDaily += (state.foodInflowThisTick * FOOD_DAY_TICKS - state.foodInflowDaily) / FOOD_DAY_TICKS;
  state.foodInflowThisTick = 0;

  state.foodSufficiency = computeFoodSufficiency(state, dailyNeed);
  // 食料事情は日々の食卓を通じて少しずつ実感される（人がいない間は実感をそのまま置き換える）
  state.foodSufficiencyFelt =
    humans > 0 && state.lastFedHumans > 0
      ? state.foodSufficiencyFelt + (state.foodSufficiency - state.foodSufficiencyFelt) / FELT_SMOOTHING_TICKS
      : state.foodSufficiency;
  state.lastFedHumans = humans;
  const regime = humans > 0 ? classifyFoodRegime(state.foodSufficiencyFelt) : 'abundance';
  if (regime !== state.foodRegime) {
    if (humans > 0) logRegimeChange(state, state.foodRegime, regime, humans);
    state.foodRegime = regime;
  }

  // 男女の傾斜配給：食料難では男性の取り分を削って女性と子どもに回し、豊かな時代は男性が多く食べる
  const menRation = humans > 0 ? computeMenRation(regime, state.foodSufficiencyFelt, priorityNeed, menNeed) : 1;
  const rationedNeed = priorityNeed + menRation * menNeed;
  const maternal =
    humans === 0 || priorityNeed <= 0 || menRation >= 1
      ? state.foodSufficiencyFelt
      : (state.foodSufficiencyFelt * dailyNeed) / Math.max(1e-6, rationedNeed);
  state.menRationFactor = menRation;
  state.maternalFoodSufficiency = maternal;
  state.maternalFoodRegime = humans > 0 ? classifyFoodRegime(maternal) : 'abundance';

  const dayBoundary = isSavingsDayBoundary(state.tick);

  const stress = SCARCITY_STRESS[regime];
  let eaten = 0;
  const maternalFamine = state.maternalFoodRegime === 'famine';
  // 削られた配給による男性の飢え（0.6 倍を切ると効き始め、下限 0.4 倍で飢饉の 0.4 倍の重さ）
  const menUnderfed = menRation < 0.6 ? ((0.6 - menRation) / 0.2) * 0.4 : 0;
  for (const a of state.agents) {
    if (!isFedHuman(a)) continue;
    const priority = a.isRationPriority;

    if (stress.noise > 0) a.noise = Math.min(100, a.noise + stress.noise);

    // 自分の取り分を市場で買って食べる（払えない分は半分だけ施しで食べ、残りは飢える）
    const share = (personalDailyFoodNeed(a, tidalLaw) * (priority ? 1 : menRation)) / FOOD_DAY_TICKS;
    const bought = purchasedFoodShare(state, a);
    const paidRatio = bought > 0 ? buyMeal(state, a, share * bought * state.foodPrice) : 1;
    const unpaidHunger = bought * (1 - paidRatio) * (1 - FOOD_CHARITY_SHARE);
    eaten += share * (1 - unpaidHunger);

    // 飢えのダメージ（高齢個体・虚弱個体ほど飢えに弱い）
    let hunger = unpaidHunger;
    if (priority) {
      if (maternalFamine) hunger += 1;
    } else if (regime === 'famine') {
      hunger += 2 - menRation; // 取り分を削られた分だけ重い（1〜1.6）
    } else {
      hunger += menUnderfed;
    }
    if (hunger > 0) {
      const frailty = 0.6 + 0.8 * Math.min(1, a.age / Math.max(1, a.maxAge));
      a.sufferAttrition(FAMINE_ENERGY_DAMAGE * frailty * hunger);
    }

    // 滋養：豊かな時代に多く食べる男性に蓄えられ、そうでない間は抜けていく
    if (!priority && menRation > 1) {
      a.vigor = Math.min(1, a.vigor + 1 / VIGOR_GAIN_TICKS);
    } else if (a.vigor > 0) {
      const drain = priority ? 4 : 1 + 4 * Math.max(0, 1 - menRation);
      a.vigor = Math.max(0, a.vigor - drain / VIGOR_DECAY_TICKS);
    }

    // 1生活日の締め：稼ぎと支出の釣り合い（貯蓄）が時間執着 w4 を動かす
    if (dayBoundary) settleSavingsDay(a);
  }

  // 傷みやすい生食料から先に食べ、足りなければ保存食を食べる
  takeFood(state.warehouse, eaten);
  state.market.foodConsumed += eaten;
  // 需要と供給で食料と物品の値段を動かす
  updateMarketPrices(state, dailyNeed);
}

function logRegimeChange(
  state: SimulationWorldState,
  from: FoodRegime,
  to: FoodRegime,
  humans: number
): void {
  const r = state.foodSufficiencyFelt.toFixed(2);
  const severityOrder: FoodRegime[] = ['abundance', 'balance', 'austerity', 'famine'];
  const worsened = severityOrder.indexOf(to) > severityOrder.indexOf(from);
  if (to === 'famine') {
    appendWorldLog(
      state,
      `🥀【飢饉】食料充足率 ${r}。${humans}人の倉庫は底をつき、老いた者や弱った者から飢えに倒れ始めました。`,
      'text-rose-300'
    );
  } else if (to === 'austerity' && worsened) {
    appendWorldLog(
      state,
      `🍂【食糧難】食料充足率 ${r}。新しい家族を持つ余裕が失われ、出産が途絶えました。`,
      'text-amber-300'
    );
  } else if (to === 'abundance') {
    appendWorldLog(
      state,
      `🌾【豊穣】食料充足率 ${r}。倉庫に保存食が満ち、子が生まれやすい季節になりました。`,
      'text-emerald-200'
    );
  } else if (!worsened && from !== 'abundance') {
    appendWorldLog(
      state,
      `🍚【${FOOD_REGIME_LABELS[to]}へ回復】食料充足率 ${r}。食卓に落ち着きが戻りました。`,
      'text-slate-200'
    );
  }
}
