/**
 * ワールドの規模（広さと人口の目安）
 *
 * シミュレーターの座標は 0〜1 に正規化した縦断面（山 y < 0.28 / タイダル / 海 y > 0.68）で、
 * 規模はその 1 辺を何メートルとみなすか（sizeM）と、世界の収容力を何倍にするか（populationFactor）で決める。
 *
 *  - legacy：これまでのシミュレーター。距離は実寸ではなく、圧縮した抽象空間の値（正規化座標のまま）を使う。
 *            人間は最盛期120人前後、海・山の民はそれぞれ30人前後。既定値で、検証結果はこれまでと変わらない
 *  - skyrim：最終的に作るワールド（ユーザー決定 2026-12-08）。Skyrim と同じ約37km²（約6.1km四方）に約1,000人
 *            （1km²あたり約27人）。会話・合図の届く距離は現実の値（メートル）を広さで割って使う
 *
 * 規模を上げると、街が1つしかない今の前提が合わなくなる。領域（共同体→集落→街→国）の創発は次の段階で入れる。
 */

export type WorldScaleId = 'legacy' | 'skyrim';

export interface WorldScale {
  id: WorldScaleId;
  label: string;
  /** 正規化座標の1辺の長さ（m） */
  sizeM: number;
  /** 世界の収容力の倍率（野生のパッチ数・海山の民の湧き上限・脅威や鉱脈の上限・初期の海山の民） */
  populationFactor: number;
  /** 距離を実寸（メートル）で扱うか。legacy は圧縮した抽象空間なので false */
  physicalDistances: boolean;
  /** 近くの相手探しを空間の区切り（SpatialGrid）で行う個体数の下限 */
  spatialIndexMinAgents: number;
}

export const WORLD_SCALES: Record<WorldScaleId, WorldScale> = {
  legacy: {
    id: 'legacy',
    label: 'これまでの規模（約180体）',
    sizeM: 1600,
    populationFactor: 1,
    physicalDistances: false,
    spatialIndexMinAgents: 400,
  },
  skyrim: {
    id: 'skyrim',
    label: 'Skyrim規模（約6.1km四方・約1,000人）',
    sizeM: 6100,
    populationFactor: 5.5,
    physicalDistances: true,
    spatialIndexMinAgents: 400,
  },
};

export const DEFAULT_WORLD_SCALE: WorldScale = WORLD_SCALES.legacy;

export function getWorldScale(id: string | undefined): WorldScale {
  return id && id in WORLD_SCALES ? WORLD_SCALES[id as WorldScaleId] : DEFAULT_WORLD_SCALE;
}

/** メートルを正規化座標の距離に直す */
export function metersToNorm(scale: WorldScale, meters: number): number {
  return meters / scale.sizeM;
}

/** 収容力の上限などを規模に合わせる（少なくとも1） */
export function scaleCount(scale: WorldScale, base: number): number {
  return Math.max(1, Math.round(base * scale.populationFactor));
}

/**
 * 距離の値を規模に合わせて返す。legacy（抽象空間）はこれまでの正規化座標の値、
 * 実寸の規模では現実の長さ（m）をワールドの広さで割った値
 */
export function scaledDistance(scale: WorldScale, legacyNorm: number, meters: number): number {
  return scale.physicalDistances ? metersToNorm(scale, meters) : legacyNorm;
}
