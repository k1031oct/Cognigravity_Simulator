/**
 * ワールドの規模（広さと人口の目安。2026-12-10 にこの1つに統一し、規模の選択と名称を廃止した）
 *
 * シミュレーターの座標は 0〜1 に正規化した平面（北ほど高い。山・タイダル・海の領域は地形から引く。models/Geography）で、
 * 1辺を約6.1km（sizeM）とみなし、世界の収容力を5.5倍（populationFactor）にする。
 * 約37km²（約6.1km四方）に約1,000人（1km²あたり約27人。ユーザー決定 2026-12-08）。
 * 会話・合図の届く距離などは現実の値（メートル）を広さで割って使う。
 */

export interface WorldScale {
  /** 正規化座標の1辺の長さ（m） */
  sizeM: number;
  /** 世界の収容力の倍率（野生のパッチ数・海山の民の湧き上限・脅威や鉱脈の上限・初期の海山の民） */
  populationFactor: number;
  /** 近くの相手探しを空間の区切り（SpatialGrid）で行う個体数の下限 */
  spatialIndexMinAgents: number;
}

export const WORLD_SCALE: WorldScale = {
  sizeM: 6100,
  populationFactor: 5.5,
  spatialIndexMinAgents: 400,
};

/** 世界の1辺（座標の単位の数。座標は 0〜WORLD_SPAN。1単位＝WORLD_SCALE.sizeM m なので、行動の距離の定数はメートルの意味を変えない） */
export const WORLD_SPAN: number = 10;
/** 世界の1辺の長さ（m） */
export const WORLD_M = WORLD_SCALE.sizeM * WORLD_SPAN;
/** 座標を世界の縁から margin だけ内側に収める（以前の clamp(v, margin, 1 − margin)） */
export const clampWorld = (v: number, margin: number): number => Math.max(margin, Math.min(WORLD_SPAN - margin, v));

/** メートルを正規化座標の距離に直す */
export function metersToNorm(scale: WorldScale, meters: number): number {
  return meters / scale.sizeM;
}

/** 収容力の上限などを規模に合わせる（少なくとも1） */
export function scaleCount(scale: WorldScale, base: number): number {
  return Math.max(1, Math.round(base * scale.populationFactor));
}
