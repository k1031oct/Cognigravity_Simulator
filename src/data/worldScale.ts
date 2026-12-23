/**
 * ワールドの規模（広さと人口の目安。2026-12-10 にこの1つに統一し、規模の選択と名称を廃止した。2026-12-24 に世界を約61 km四方へ広げた）
 *
 * 座標は 0〜WORLD_SPAN の平面（北ほど高い。山・タイダル・海の領域は地形から引く。models/Geography）で、1単位＝sizeM（6,100 m）。
 * populationFactor（5.5）は始まりの土地（1単位四方・約37km²。以前の世界1つ分）の収容力の倍率で、世界を広げても変えていない。
 * 会話・合図の届く距離などは現実の値（メートル）を sizeM で割って使う。
 */

export interface WorldScale {
  /** 座標の1単位の長さ（m） */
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
