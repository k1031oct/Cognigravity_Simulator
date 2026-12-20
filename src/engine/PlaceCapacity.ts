/**
 * 砂絵と潮珀結節の場所ごとの容量（2026-12-20 ユーザー判断：世界の総数の上限を場所ごとの容量へ置き換える。設計判断項目5）
 *
 * 「物理現象は空間から、社会は人物から」：
 *  - 砂絵はその場の砂に描かれ、その場の気候（placeClimate の区画の霧・風）で消える。潮珀結節は吐いた・浮かんだ場所に生じる
 *  - 容量の単位は粗い場の区画（SpaceTypes.coarseIndex。16×24）。砂絵の寿命を決める placeClimate の区画、霧水の在庫（KirimizuPlaces）の区画と同じ
 *  - 描ける・吐ける・浮かべるかは、置く場所の区画にいまある数だけで決まる。世界の総数は判断に使わない
 * 値は従来の世界の上限の基の値（砂絵 5＝MAX_SAND_ARTS の基、結節 30）を、区画ごとの上限としてそのまま使う。
 * 2026-12-20 判断6：区画ごとの容量には世界の収容力の倍率（populationFactor。scaleCount）を掛けない（以前は scaleCount(5)=28・scaleCount(30)=165）。
 */
import type { SimulationWorldState } from '../models/WorldState';
import { coarseIndex } from '../models/SpaceTypes';

/** 1区画に同時に残る砂絵の上限（従来の世界の MAX_SAND_ARTS の基の値。倍率は掛けない） */
export const SAND_ARTS_PER_PLACE = 5;
/** 1区画に同時にある潮珀結節の上限（従来の世界の上限の基の値 30。倍率は掛けない） */
export const NODES_PER_PLACE = 30;

/** その座標の場所（容量の単位） */
export const capacityPlaceOf = (x: number, y: number): number => coarseIndex(x, y);

/** その場所にいまある砂絵の数 */
export function sandArtsAt(state: SimulationWorldState, place: number): number {
  let n = 0;
  for (const s of state.sandArts) if (coarseIndex(s.x, s.y) === place) n++;
  return n;
}

/** その場所にいまある潮珀結節の数 */
export function nodesAt(state: SimulationWorldState, place: number): number {
  let n = 0;
  for (const s of state.shiohakuNodes) if (coarseIndex(s.x, s.y) === place) n++;
  return n;
}

/** その場所に砂絵を描く余地があるか */
export const sandRoomAt = (state: SimulationWorldState, place: number): boolean =>
  sandArtsAt(state, place) < SAND_ARTS_PER_PLACE;

/** その場所に潮珀結節が生じる余地があるか */
export const nodeRoomAt = (state: SimulationWorldState, place: number): boolean =>
  nodesAt(state, place) < NODES_PER_PLACE;
