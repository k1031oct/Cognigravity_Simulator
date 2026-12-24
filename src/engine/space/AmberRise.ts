/**
 * 深海結晶から潮珀が浮かぶ x の偏り（大結晶による。2026-12-22 ユーザー判断）
 *
 * 浮かぶ所の重みは「1（一様）＋ その所の大結晶の効き」。この形・強さ（大結晶の所で 1）は、霧・流れの偏りと一緒に置いた時のまま。
 * 届く範囲だけを、潮珀専用の値 AMBER_CRYSTAL_REACH で持つ（2026-12-22 ユーザー判断：流体の値とは別に置く）。
 * 流体（data/spaceMedia）と粗い層の場（CoarseField の霧・流れの効き）は、このファイルでは読まない。
 * 人物の判断はここを読まない（人物に届くのは、浮かんだ結節を知覚・採取する既存の経路だけ）。乱数は使わない
 */

import { geographyFor, GEO_PER_X, homelandX } from '../../models/Geography';

/** 深海結晶から潮珀が浮かぶ x の範囲（始まりの土地の中の横の位置）と、浮かぶ段の中ほど（FateAndMortalityProcessor の段 0.69〜0.78） */
export const AMBER_RISE_X: readonly [number, number] = [0.15, 0.85];
export const AMBER_RISE_MID_LEVEL = (0.69 + 0.78) / 2;

/**
 * 潮珀への大結晶の効きが届く範囲（正規化座標の距離。効きが 1/e になる距離）。【新規の値】0.35（約 2,135 m）
 * 根拠：潮珀の分布そのものの横の広がり AMBER_RISE_X（既存の 0.15〜0.85）の半幅。
 */
export const AMBER_CRYSTAL_REACH = (AMBER_RISE_X[1] - AMBER_RISE_X[0]) / 2;

/** 場所での、潮珀への大結晶の効き（0〜1。大結晶の所で 1、離れるほど exp(−距離／届く範囲) で弱まる） */
export function amberCrystalPullAt(seed: number, x: number, y: number): number {
  const c = geographyFor(seed).crystal;
  return Math.exp(-Math.hypot(x - c.x, y - c.y) / AMBER_CRYSTAL_REACH);
}

let amberSeed: number | null = null;
let AMBER_CDF: { xs: number[]; cdf: number[] } | null = null;

/**
 * 深海結晶から浮かぶ潮珀の x を、0〜1 の乱数 u から決める。
 * 浮かぶ所の重みは「1（以前の一様）＋ その所（x の線に最も近い、浮かぶ段の中ほどの所。levelPoint）の大結晶の効き（amberCrystalPullAt）」。
 * 効きがどこも 0 なら以前と同じ x（始まりの土地の 0.15 + 0.7·u）になる。乱数の引く数は以前と同じ1つ
 */
export function amberRiseX(seed: number, u: number, levelPoint: (x: number, level: number) => { x: number; y: number }): number {
  if (amberSeed !== seed || !AMBER_CDF) {
    const [x0, x1] = AMBER_RISE_X.map(homelandX);
    // 浮かぶのは始まりの土地だけ
    const n = GEO_PER_X;
    const xs: number[] = [];
    const cdf: number[] = [0];
    for (let j = 0; j <= n; j++) xs.push(x0 + ((x1 - x0) * j) / n);
    for (let j = 0; j < n; j++) {
      const xm = (xs[j] + xs[j + 1]) / 2;
      const p = levelPoint(xm, AMBER_RISE_MID_LEVEL);
      const w = 1 + amberCrystalPullAt(seed, p.x, p.y);
      cdf.push(cdf[j] + w);
    }
    const total = cdf[n];
    for (let j = 0; j <= n; j++) cdf[j] /= total;
    AMBER_CDF = { xs, cdf };
    amberSeed = seed;
  }
  const { xs, cdf } = AMBER_CDF;
  let j = 0;
  while (j < cdf.length - 2 && cdf[j + 1] < u) j++;
  const span = cdf[j + 1] - cdf[j];
  const k = span > 0 ? (u - cdf[j]) / span : 0;
  return xs[j] + (xs[j + 1] - xs[j]) * Math.min(1, Math.max(0, k));
}
