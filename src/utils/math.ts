/**
 * 数理・ベクトル演算ユーティリティ
 */

import type { CognitionVector } from '../models/types';

/**
 * 数値を [min, max] の範囲に収める。非有限値の場合は min を返す。
 */
export function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

/**
 * 2つの4次元認知重力ベクトル間の精神的近似率 S_ij = (1 + cos(W_a, W_b)) / 2 を算出する。
 * ゼロベクトル近傍では中立値 0.5 を返す。
 */
export function calcAffinity(wA: CognitionVector, wB: CognitionVector): number {
  let dot = 0;
  let mA = 0;
  let mB = 0;
  for (let i = 0; i < 4; i++) {
    dot += wA[i] * wB[i];
    mA += wA[i] * wA[i];
    mB += wB[i] * wB[i];
  }
  const d = Math.sqrt(mA) * Math.sqrt(mB);
  return d < 1e-6 ? 0.5 : (1 + clamp(dot / d, -1, 1)) / 2;
}
