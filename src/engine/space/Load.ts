/**
 * 荷の重さと、持てる重さの上限（docs/material-weight-spec-2026-12-13.md）
 *
 * - 品物の重さ＝マテリアルの体積×密度（data/materials）。荷の重さは空間の側の状態で、社会の側へは数字として渡さない
 * - 持てる上限は身体で決まる：体力の上限（body.energyCap。種族の中心×個体のずれ×性差）と年頃。
 *   海の民は体が強く多く持て、山の民は弱く少なく持てる（種族差は身体から自然に出る）
 * - 社会の側に届くのは知覚できる変化だけ：重い荷では歩みが遅く疲れる（SpatialMovement）、煽られて落としやすい（SpatialEvents）、
 *   持ちきれない時は持てる分だけ持って残りは置いていく（分けて運ぶ。残りは次の道中で運ぶ）、少しも持てなければ運ばない
 * - 重い荷を運ぶ同じ道のりが繰り返されると、住まいに縛られていない人は住まいを運ぶ先の近くへ移す（近くに拠点を作る理由）
 * 乱数は使わない。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import type { WorldAgent } from '../../models/WorldAgent';
import type { HaulKind } from '../../models/LoadTypes';
import { FOOD_ITEMS, type FoodItemId } from '../../data/foodItems';
import { AMBER_UNIT, BUILDING_MATERIAL_UNIT, FOOD_UNIT_KG, weightOf } from '../../data/materials';
import { metersToNorm } from '../../data/worldScale';

/** 持てる重さの上限の基準（kg）：体力の上限 100（人間の男性の標準）の働き盛りの大人 */
const BASE_CARRY_KG = 25;
/** 荷の重さによる歩みの重さ：上限いっぱいの荷で 1＋LOAD_DRAG 倍 */
const LOAD_DRAG = 0.6;
/** 出る時の体力の費えの、上限いっぱいの荷での増え方 */
const LOAD_COST = 0.5;
/** 重い荷とみなす、上限に対する割合 */
const HEAVY_SHARE = 0.6;
/** 住まいの移しを考える：重い荷の道のりの長さ（m）・同じ先とみなす距離（m）・繰り返しの数・一度に移す割合と上限（m） */
const HEAVY_FAR_M = 600;
const SAME_PLACE_M = 500;
const HEAVY_REPEATS = 3;
const MOVE_SHARE = 1 / 3;
const MOVE_MAX_M = 400;

export const AMBER_KG = weightOf(AMBER_UNIT);
export const MATERIAL_UNIT_KG = weightOf(BUILDING_MATERIAL_UNIT);

/** 持てる重さの上限（kg）：体力の上限と年頃（子どもは少しずつ増え、老いると減る） */
export function carryCapKg(a: WorldAgent): number {
  const life = a.age / Math.max(1, a.maxAge);
  const age = life < 0.2 ? 0.35 + 0.65 * (life / 0.2) : life > 0.75 ? Math.max(0.45, 1 - (life - 0.75) * 2.2) : 1;
  return BASE_CARRY_KG * (a.body.energyCap / 100) * age;
}

/** 食料の取り合わせ（品目ごとの量）の重さ（kg） */
export function foodMixKg(food: Partial<Record<FoodItemId, number>>): number {
  let kg = 0;
  for (const f of FOOD_ITEMS) kg += (food[f.id] ?? 0) * FOOD_UNIT_KG[f.id];
  return kg;
}

/** 食料1ユニットの重さ（kg）：その人の蓄えの取り合わせで決まる（蓄えがなければ鮮魚） */
export function foodUnitKg(a: WorldAgent): number {
  let n = 0;
  let kg = 0;
  for (const f of FOOD_ITEMS) {
    const q = a.larder.food[f.id];
    if (q <= 0) continue;
    n += q;
    kg += q * FOOD_UNIT_KG[f.id];
  }
  return n > 1e-9 ? kg / n : FOOD_UNIT_KG.fish;
}

/** いま背負っている荷の重さ（kg）：道中の食料・掘って持ち帰る潮珀・率いる隊商の積荷 */
export function loadKg(state: SimulationWorldState, a: WorldAgent): number {
  let kg = a.spatial.amber * AMBER_KG;
  const t = a.trip;
  if (t && t.phase !== 'stay' && t.carried > 0) kg += t.carried * (t.unitKg ?? foodUnitKg(a));
  // 異種の組の拠点の材（BaseBuilding）：建築地へ運んでいる間の背負い荷
  // 拠点へ運ぶ余りの食料（PlaceStoring）。手元の蓄えの内の、運ぶ分だけ
  if (a.storeHaul) kg += Math.min(a.storeHaul.units, FOOD_ITEMS.reduce((t, f) => t + a.larder.food[f.id], 0)) * FOOD_UNIT_KG.fish;
  if (a.basePlan && a.basePlan.carry > 0) kg += a.basePlan.carry * MATERIAL_UNIT_KG;
  if (a.task?.kind === 'caravan') {
    const c = state.caravans.find((x) => x.id === a.task!.refId && x.leaderId === a.id);
    if (c) kg += foodMixKg(c.cargo);
  }
  return kg;
}

/** 荷の重さによる歩みの重さ（1 で荷なし） */
export const loadDragAt = (ratio: number): number => 1 + LOAD_DRAG * Math.pow(Math.min(1.5, Math.max(0, ratio)), 1.5);

/** いまの荷による歩みの重さ（SpatialMovement が足元の重さに掛ける） */
export function loadDrag(state: SimulationWorldState, a: WorldAgent): number {
  if (a.spatial.amber <= 0 && !a.trip && !a.storeHaul && a.task?.kind !== 'caravan' && !(a.basePlan && a.basePlan.carry > 0)) return 1;
  const kg = loadKg(state, a);
  return kg > 0 ? loadDragAt(kg / Math.max(1, carryCapKg(a))) : 1;
}

/** 出る時の体力の費えの倍率（荷の重さで増える） */
export const loadCostMul = (ratio: number): number => 1 + LOAD_COST * Math.min(1.5, Math.max(0, ratio));

/**
 * 持って出る量を決める：持ちたい量（単位）のうち、ほかに背負っている荷を除いて持てる分だけ。
 * 持ちきれない時は持てる分だけにし（残りは置いていき、次の道中で運ぶ）、少しも持てなければ 0
 */
export function fitLoad(state: SimulationWorldState, a: WorldAgent, kind: HaulKind, units: number, unitKg: number, minUnits = 0): number {
  if (units <= 0) return 0;
  const ls = state.space.load;
  const free = Math.max(0, carryCapKg(a) - loadKg(state, a));
  const fit = unitKg > 0 ? free / unitKg : units;
  if (fit >= units) return units;
  if (fit < Math.max(1e-6, minUnits)) {
    ls.cannot[kind]++;
    return 0;
  }
  ls.split[kind]++;
  ls.leftKg[kind] += (units - fit) * unitKg;
  return fit;
}

/** 荷を持って出たことを数える（ratio は上限に対する割合） */
export function noteHaul(state: SimulationWorldState, a: WorldAgent, kind: HaulKind, kg: number): number {
  if (kg <= 0) return 0;
  const ls = state.space.load;
  const cap = Math.max(1, carryCapKg(a));
  const ratio = kg / cap;
  ls.hauls[kind]++;
  ls.kg[kind] += kg;
  ls.ratioSum[kind] += ratio;
  if (ratio >= HEAVY_SHARE) ls.heavy[kind]++;
  ls.capSum[a.species] += cap;
  ls.capN[a.species]++;
  return ratio;
}

/** 歩みの1ティック：荷を持って歩いた進みやすさと、荷で増えた疲れを数える */
export function noteLoadedStep(state: SimulationWorldState, drag: number, fatigue: number, fatigueWithout: number): void {
  const ls = state.space.load;
  ls.loadedSteps++;
  ls.loadedSpeedSum += 1 / drag;
  ls.loadFatigue += Math.max(0, fatigue - fatigueWithout);
}

/**
 * 重い荷を運ぶ道のりが終わった：同じ先（far）への重い道のりが繰り返されると、住まいに縛られていない人
 * （住まいがない・傷んでいる）は住まいを運ぶ先の近くへ移す。重さは「重かった」という覚えとしてだけ残る
 */
export function noteHeavyHaul(state: SimulationWorldState, a: WorldAgent, ratio: number, farX: number, farY: number): void {
  if (ratio < HEAVY_SHARE) return;
  const toM = (d: number): number => d / metersToNorm(state.scale, 1);
  const d = Math.hypot(farX - a.homeX, farY - a.homeY);
  if (toM(d) < HEAVY_FAR_M) return;
  const s = a.spatial;
  const same = s.heavy && toM(Math.hypot(s.heavy.x - farX, s.heavy.y - farY)) <= SAME_PLACE_M;
  s.heavy = same ? { x: s.heavy!.x, y: s.heavy!.y, n: s.heavy!.n + 1 } : { x: farX, y: farY, n: 1 };
  if (s.heavy.n < HEAVY_REPEATS) return;
  s.heavy = null;
  if (a.dwelling && a.dwelling.integrity > 0.6) return;
  const step = Math.min(d * MOVE_SHARE, metersToNorm(state.scale, MOVE_MAX_M));
  // 今の住まいと運ぶ先を結ぶ線の上へ移す（どちらも居られる所なので、間も外れない）
  a.homeX += ((farX - a.homeX) / d) * step;
  a.homeY += ((farY - a.homeY) / d) * step;
  const ls = state.space.load;
  ls.movedCloser++;
  ls.movedMeters += toM(step);
}
