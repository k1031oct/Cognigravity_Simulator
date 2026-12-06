/**
 * 食料充足率 R_food による人間人口の自然制御（v3_5.md 第4節）
 *
 * 固定の人口上限は持たない。都市倉庫の食料と人間の消費の釣り合いから
 *   R_food = (rawFood + preservedFood × 1.5) / max(1, 人間人口 × 1日の1人あたり消費量)
 * を求め、4つの局面で出生・ボンディング・飢餓を切り替える。
 *   豊穣期   R ≥ 1.5        懐胎の進みが 1.3 倍
 *   均衡期   0.8 ≤ R < 1.5  通常
 *   緊縮期   0.4 ≤ R < 0.8  人間同士の新規ボンディングと出産が完全停止
 *   飢饉期   R < 0.4        毎ティック飢餓ダメージ（高齢・虚弱ほど重い）
 *
 * 「人口」は都市の倉庫で食べる人間（非偉人・非不死）のみ。海・山の民は自然から直接糧を得るため、
 * 不死の結晶兵は食を必要としないため数えない。
 *
 * 加えて、人間同士の出産には「育児の糧」BIRTH_FOOD_COST を倉庫から支払う（v3.4 ISSUE-03 の考え方を継承）。
 * 人間は生まれてすぐ次の世代を持てるため、在庫日数だけで出生を止めると反応が1世代遅れて人口が数倍に
 * 行き過ぎる。出産のたびに倉庫が減ることで、R_food が出生の勢いにすぐ追従する。
 */

import type { SimulationWorldState } from '../models/WorldState';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { appendWorldLog } from '../models/WorldState';

/** 人間1人が1日に食べる食料ユニット */
export const DAILY_FOOD_PER_CAPITA = 1;

/** 人間同士の出産1回で倉庫から支払う育児の糧（食料ユニット） */
export const BIRTH_FOOD_COST = 2;

/** 飢饉期の毎ティック飢餓ダメージ（v3_5.md 4. の基準値） */
export const FAMINE_ENERGY_DAMAGE = 1.2;

/**
 * 食料難の暮らしの重さ（毎ティック）。値上がりした食料に塩貨が溶け（体温破産）、空腹で思考が濁る。
 * 飢饉が長引くほど貧困層が増え、塩一揆（ConflictAndCommunityEngine）の火種になる。
 */
const SCARCITY_STRESS: Record<FoodRegime, { wealth: number; noise: number }> = {
  abundance: { wealth: 0, noise: 0 },
  balance: { wealth: 0, noise: 0 },
  austerity: { wealth: 0.1, noise: 0.15 },
  famine: { wealth: 0.25, noise: 0.6 },
};

export type FoodRegime = 'abundance' | 'balance' | 'austerity' | 'famine';

export const FOOD_REGIME_LABELS: Record<FoodRegime, string> = {
  abundance: '豊穣期',
  balance: '均衡期',
  austerity: '食糧難・緊縮期',
  famine: '飢饉・淘汰期',
};

/** 倉庫で食べる人間（非偉人・非不死）の人数 */
export function countFedHumans(state: SimulationWorldState): number {
  return state.agents.filter((a) => a.species === 'human' && !a.isLegend && !a.isImmortal).length;
}

/** 育児の糧を支払えれば支払って true（生食料から先に使う） */
export function payBirthFood(state: SimulationWorldState): boolean {
  const wh = state.warehouse;
  if (wh.rawFood + wh.preservedFood < BIRTH_FOOD_COST) return false;
  const fromRaw = Math.min(wh.rawFood, BIRTH_FOOD_COST);
  wh.rawFood -= fromRaw;
  wh.preservedFood -= BIRTH_FOOD_COST - fromRaw;
  return true;
}

/** 食料充足率 R_food */
export function computeFoodSufficiency(state: SimulationWorldState, humans: number): number {
  const wh = state.warehouse;
  return (wh.rawFood + wh.preservedFood * 1.5) / Math.max(1, humans * DAILY_FOOD_PER_CAPITA);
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

/**
 * 毎ティック：人間の食事（生食料から先に食べ、足りなければ保存食）、R_food の更新、
 * 局面の切り替えログ、飢饉期の飢餓ダメージを処理する。
 */
export function processFoodConsumptionAndRegime(state: SimulationWorldState): void {
  const humans = countFedHumans(state);
  const wh = state.warehouse;

  let need = (humans * DAILY_FOOD_PER_CAPITA) / FOOD_DAY_TICKS;
  const fromRaw = Math.min(wh.rawFood, need);
  wh.rawFood -= fromRaw;
  need -= fromRaw;
  const fromPreserved = Math.min(wh.preservedFood, need);
  wh.preservedFood -= fromPreserved;

  state.foodSufficiency = computeFoodSufficiency(state, humans);
  const regime = humans > 0 ? classifyFoodRegime(state.foodSufficiency) : 'abundance';
  if (regime !== state.foodRegime) {
    if (humans > 0) logRegimeChange(state, state.foodRegime, regime, humans);
    state.foodRegime = regime;
  }

  const stress = SCARCITY_STRESS[regime];
  if (stress.noise > 0) {
    for (const a of state.agents) {
      if (a.species !== 'human' || a.isLegend || a.isImmortal) continue;
      a.wealth = Math.max(0, a.wealth - stress.wealth);
      a.noise = Math.min(100, a.noise + stress.noise);
      if (regime === 'famine') {
        // 高齢個体・虚弱個体ほど飢えに弱い
        const frailty = 0.6 + 0.8 * Math.min(1, a.age / Math.max(1, a.maxAge));
        a.energy -= FAMINE_ENERGY_DAMAGE * frailty;
      }
    }
  }
}

function logRegimeChange(
  state: SimulationWorldState,
  from: FoodRegime,
  to: FoodRegime,
  humans: number
): void {
  const r = state.foodSufficiency.toFixed(2);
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
