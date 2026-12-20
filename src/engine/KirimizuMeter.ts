/**
 * 霧水の場所ごとの在庫（2026-12-20）の測定の欄。外から数えるだけで、判断・移動・在庫へは戻さない。
 * 欄は FamilyMeter.bumpFamily（result.family.counts）に接頭辞「霧水在庫:」で置く。場所は粗い場の区画の番号（coarseIndex）。
 */
import type { SimulationWorldState } from '../models/WorldState';
import { bumpFamily } from './FamilyMeter';

export const KQ = '霧水在庫:';
const bump = (state: SimulationWorldState, k: string, n = 1): void => bumpFamily(state, KQ + k, n);

/** 凝結：場所ごとの量と件数（KirimizuPlaces.condenseAndEvaporateByPlace） */
export function noteCondensed(state: SimulationWorldState, place: number, amount: number): void {
  bump(state, `凝結:量:${place}`, amount);
  bump(state, `凝結:件:${place}`);
}

/** 蒸発：場所ごとの量（同じ場所） */
export function noteEvaporated(state: SimulationWorldState, place: number, amount: number): void {
  bump(state, `蒸発:量:${place}`, amount);
}

/** 山の民が恵んだ：本人のいる場所ごとの量と件数（BandStages.mistStage） */
export function noteGift(state: SimulationWorldState, place: number, amount: number): void {
  bump(state, `山の民が恵んだ:量:${place}`, amount);
  bump(state, `山の民が恵んだ:件:${place}`);
}

/** 神殿で消費された：経路ごと・場所ごと（HumanBehavior の神殿／LearningCountermeasures の神殿の代替） */
export function noteConsumed(state: SimulationWorldState, path: string, place: number): void {
  bump(state, `神殿で消費された:${path}:${place}`);
}

/** 着いた神殿の場所の在庫がなかった：経路ごと・場所ごと */
export function noteEmptyAt(state: SimulationWorldState, path: string, place: number): void {
  bump(state, `着いた場所の在庫がなかった:${path}:${place}`);
}

/** 在庫の全ての場所の写し（前後を比べるためだけ） */
export const snapshotPlaces = (state: SimulationWorldState): number[] => state.kirimizuPlaces.slice();

/**
 * 前後を比べ、本人の場所（own。null なら場所なし）以外で在庫が動いた場所の数を「着いていない場所の在庫が動いた」に数える。
 * 経路ごと。構造上は0
 */
export function noteOthersMoved(state: SimulationWorldState, path: string, before: number[], own: number | null): number {
  const s = state.kirimizuPlaces;
  let n = 0;
  for (let i = 0; i < s.length; i++) if (i !== own && s[i] !== before[i]) n++;
  bump(state, `比べた:${path}`);
  if (n > 0) bump(state, `着いていない場所の在庫が動いた:${path}`, n);
  return n;
}
