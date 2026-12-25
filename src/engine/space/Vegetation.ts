/**
 * 植生の被覆（2026-12-25 正本指示 第1部の5・8）
 *
 * 地面の升ごとの被覆（0〜1.3）。上限は土壌・地質（models/geo/PlaceMaps の土壌）で、再生の目標も同じ値。人が升に入ると踏まれて減り、時がたてば目標へ戻る。
 * 世界の始まりには目標まで育っているが、灰が厚く積もった所（0.15 m 以上）は失われた所から始まる（噴火の始まり。models/SpaceTypes の createVegetation）。
 * 溶岩の上には育たない。毎拍すべての升は進めない：升を最後に踏んだ拍を覚え、読む時にそこからの再生を閉じた式で足す（読む間隔によらず同じ値になる）。乱数は使わない。
 *
 * 社会の側へは、霧と同じ経路（space/Perception）で本人が知覚した段だけを渡す。W・推測・申し出には配線していない。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import type { WorldAgent } from '../../models/WorldAgent';
import { GROUND_COLS, GROUND_ROWS, groundIndex } from '../../models/SpaceTypes';
import { GREEN } from '../../data/fieldRules';
import { activeGeography } from '../../models/Geography';
import { placeMapsOf, type SoilMap } from '../../models/geo/PlaceMaps';

/** 再生の時定数（拍。土壌の種類 kind の順：なし・陸・海草・灰） */
const TAU = [Infinity, GREEN.tauLand, GREEN.tauSea, GREEN.tauAsh];

const soil = (): SoilMap => placeMapsOf(activeGeography()).soil;

/** 升 i のいまの被覆 */
export function coverAt(state: SimulationWorldState, i: number): number {
  const v = state.space.vegetation;
  const map = soil();
  const cap = map.cap[i];
  const c = v.cover[i];
  if (c === cap) return cap;
  return cap + (c - cap) * Math.exp(-(state.tick - v.touched[i]) / TAU[map.kind[i]]);
}

/** 人が升に入った：踏まれて減る */
export function treadOn(state: SimulationWorldState, i: number): void {
  const v = state.space.vegetation;
  const c = coverAt(state, i);
  const next = Math.max(0, c - GREEN.tread);
  v.cover[i] = next;
  v.touched[i] = state.tick;
  v.treads++;
  v.trodden += c - next;
}

/** 本人の立つ所の有効な被覆：洞窟・掘った穴の中では 0 */
export function coverOf(state: SimulationWorldState, a: WorldAgent): number {
  return a.spatial.underground ? 0 : coverAt(state, groundIndex(a.x, a.y));
}

/** 近くの升（四方の隣）でいちばん豊かな被覆 */
export function coverNear(state: SimulationWorldState, a: WorldAgent): number {
  if (a.spatial.underground) return 0;
  const i = groundIndex(a.x, a.y);
  const c = i % GROUND_COLS;
  const r = Math.floor(i / GROUND_COLS);
  let best = 0;
  if (c > 0) best = Math.max(best, coverAt(state, i - 1));
  if (c < GROUND_COLS - 1) best = Math.max(best, coverAt(state, i + 1));
  if (r > 0) best = Math.max(best, coverAt(state, i - GROUND_COLS));
  if (r < GROUND_ROWS - 1) best = Math.max(best, coverAt(state, i + GROUND_COLS));
  return best;
}

/**
 * 身体への効き（ここだけ）：豊かな植生の中で食べると、体力が少し戻る。beats は食べた分が占める拍、share は食べたい量のうち食べられた割合。
 * 1拍あたりの最大は GREEN.restEnergy で、被覆が restFrom を超えた分に比例する（被覆 1 で最大）。体力の上限は既存どおり
 */
export function restoreByGreen(state: SimulationWorldState, a: WorldAgent, beats: number, share: number): void {
  const c = Math.min(1, coverOf(state, a));
  if (c <= GREEN.restFrom || share <= 0 || beats <= 0) return;
  const top = Math.min(100, a.body.energyCap);
  const gain = Math.min(Math.max(0, top - a.energy), GREEN.restEnergy * beats * Math.min(1, share) * ((c - GREEN.restFrom) / (1 - GREEN.restFrom)));
  a.energy += gain;
  const v = state.space.vegetation;
  v.meals[a.species]++;
  v.restored[a.species] += gain;
}
