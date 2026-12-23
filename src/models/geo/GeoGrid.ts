/**
 * 地理の升と、升の上の計算の道具（models/Geography・models/geo が使う。乱数は使わない）
 *
 * 升の大きさ：横 GEO_COLS × 縦 GEO_ROWS（1単位あたり 192×288。地面の升の4倍の細かさ。約32×21m）。
 */

import { PROFILE_LEVELS } from '../../data/terrain';
import { WORLD_SCALE, WORLD_SPAN } from '../../data/worldScale';

/** 座標1単位（WORLD_SCALE.sizeM）あたりの升の数 */
export const GEO_PER_X = 192;
export const GEO_PER_Y = 288;
export const GEO_COLS = GEO_PER_X * WORLD_SPAN;
export const GEO_ROWS = GEO_PER_Y * WORLD_SPAN;
export const CELLS = GEO_COLS * GEO_ROWS;
export const CELL_W_M = WORLD_SCALE.sizeM / GEO_PER_X;
export const CELL_H_M = WORLD_SCALE.sizeM / GEO_PER_Y;
const DIAG_M = Math.hypot(CELL_W_M, CELL_H_M);

export const colOf = (i: number): number => i % GEO_COLS;
export const rowOf = (i: number): number => Math.floor(i / GEO_COLS);
export const cellX = (i: number): number => (colOf(i) + 0.5) / GEO_PER_X;
export const cellY = (i: number): number => (rowOf(i) + 0.5) / GEO_PER_Y;

export function geoIndex(x: number, y: number): number {
  const c = Math.max(0, Math.min(GEO_COLS - 1, Math.floor(x * GEO_PER_X)));
  const r = Math.max(0, Math.min(GEO_ROWS - 1, Math.floor(y * GEO_PER_Y)));
  return r * GEO_COLS + c;
}

export const NEIGHBORS: readonly [number, number, number][] = [
  [1, 0, CELL_W_M], [-1, 0, CELL_W_M], [0, 1, CELL_H_M], [0, -1, CELL_H_M],
  [1, 1, DIAG_M], [-1, 1, DIAG_M], [1, -1, DIAG_M], [-1, -1, DIAG_M],
];

/** 升 i の隣の升（世界の外なら −1） */
export function neighbor(i: number, dc: number, dr: number): number {
  const c = colOf(i) + dc;
  const r = rowOf(i) + dr;
  return c < 0 || r < 0 || c >= GEO_COLS || r >= GEO_ROWS ? -1 : r * GEO_COLS + c;
}

export const smoothstep = (a: number, b: number, v: number): number => {
  const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** 升ごとの印（条件に合えば 1） */
export function markWhere(test: (i: number) => boolean): Uint8Array {
  const out = new Uint8Array(CELLS);
  for (let i = 0; i < CELLS; i++) if (test(i)) out[i] = 1;
  return out;
}

/* ─────────────── シードからの揺らぎ ─────────────── */

export function hash(a: number, b: number): number {
  let h = Math.imul((a | 0) ^ Math.imul(b | 0, 0x9e3779b1), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 滑らかな値の揺らぎ（格子の値を滑らかにつなぐ。−1〜1） */
export function smoothNoise(seed: number, x: number, y: number, freqX: number, freqY: number): number {
  const fx = x * freqX;
  const fy = y * freqY;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const kx = fx - ix;
  const ky = fy - iy;
  const sx = kx * kx * (3 - 2 * kx);
  const sy = ky * ky * (3 - 2 * ky);
  const k0 = (iy + 97) * 4099 + ix + 97;
  const v00 = hash(seed, k0);
  const v01 = hash(seed, k0 + 4099);
  const a = v00 + (hash(seed, k0 + 1) - v00) * sx;
  const b = v01 + (hash(seed, k0 + 4100) - v01) * sx;
  return (a + (b - a) * sy) * 2 - 1;
}

/* ─────────────── 標高と段 ─────────────── */

/** 標高 → 段（基本勾配を逆にたどる。範囲の外は 0〜1 に収める） */
export function levelOfHeight(h: number): number {
  const L = PROFILE_LEVELS;
  if (h >= L[0].height) return 0;
  for (let i = 1; i < L.length; i++) {
    if (h >= L[i].height) {
      const a = L[i - 1];
      const b = L[i];
      return a.level + ((a.height - h) / (a.height - b.height)) * (b.level - a.level);
    }
  }
  return 1;
}

/** 升の値を、まわりの4升からならして読む */
export function smoothRead(v: Float32Array, x: number, y: number): number {
  const fx = Math.max(0, Math.min(GEO_COLS - 1, x * GEO_PER_X - 0.5));
  const fy = Math.max(0, Math.min(GEO_ROWS - 1, y * GEO_PER_Y - 0.5));
  const c = Math.min(GEO_COLS - 2, Math.floor(fx));
  const r = Math.min(GEO_ROWS - 2, Math.floor(fy));
  const kx = fx - c;
  const ky = fy - r;
  const i = r * GEO_COLS + c;
  return (v[i] * (1 - kx) + v[i + 1] * kx) * (1 - ky) + (v[i + GEO_COLS] * (1 - kx) + v[i + GEO_COLS + 1] * kx) * ky;
}

/* ─────────────── 距離・つながり ─────────────── */

/** 印のついた升からの距離（m。8方向のつながりの最短）と、その最も近い印の升（なければ −1）。行きと戻りの掃き出し1回ずつで決まる */
export function nearestFrom(mark: Uint8Array): { dist: Float32Array; from: Int32Array } {
  const d = new Float32Array(CELLS).fill(Infinity);
  const from = new Int32Array(CELLS).fill(-1);
  for (let i = 0; i < CELLS; i++)
    if (mark[i]) {
      d[i] = 0;
      from[i] = i;
    }
  const W = GEO_COLS;
  for (let i = 0; i < CELLS; i++) {
    const c = i % W;
    let v = d[i];
    let f = from[i];
    if (v === 0) continue;
    if (c > 0 && d[i - 1] + CELL_W_M < v) { v = d[i - 1] + CELL_W_M; f = from[i - 1]; }
    if (i >= W) {
      if (d[i - W] + CELL_H_M < v) { v = d[i - W] + CELL_H_M; f = from[i - W]; }
      if (c > 0 && d[i - W - 1] + DIAG_M < v) { v = d[i - W - 1] + DIAG_M; f = from[i - W - 1]; }
      if (c < W - 1 && d[i - W + 1] + DIAG_M < v) { v = d[i - W + 1] + DIAG_M; f = from[i - W + 1]; }
    }
    d[i] = v;
    from[i] = f;
  }
  for (let i = CELLS - 1; i >= 0; i--) {
    const c = i % W;
    let v = d[i];
    let f = from[i];
    if (v === 0) continue;
    if (c < W - 1 && d[i + 1] + CELL_W_M < v) { v = d[i + 1] + CELL_W_M; f = from[i + 1]; }
    if (i < CELLS - W) {
      if (d[i + W] + CELL_H_M < v) { v = d[i + W] + CELL_H_M; f = from[i + W]; }
      if (c < W - 1 && d[i + W + 1] + DIAG_M < v) { v = d[i + W + 1] + DIAG_M; f = from[i + W + 1]; }
      if (c > 0 && d[i + W - 1] + DIAG_M < v) { v = d[i + W - 1] + DIAG_M; f = from[i + W - 1]; }
    }
    d[i] = v;
    from[i] = f;
  }
  return { dist: d, from };
}

export const distanceFrom = (mark: Uint8Array): Float32Array => nearestFrom(mark).dist;

/** 印のついた升のひとつながり（8方向）ごとの番号（0 から。印のない升は −1）と、升の数 */
export function components(mark: Uint8Array): { label: Int32Array; sizes: number[] } {
  const label = new Int32Array(CELLS).fill(-1);
  const sizes: number[] = [];
  const stack = new Int32Array(CELLS);
  for (let s = 0; s < CELLS; s++) {
    if (!mark[s] || label[s] >= 0) continue;
    const id = sizes.length;
    let top = 0;
    stack[top++] = s;
    label[s] = id;
    let n = 0;
    while (top > 0) {
      const i = stack[--top];
      n++;
      const c = i % GEO_COLS;
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          const j = i + dr * GEO_COLS + dc;
          if (c + dc < 0 || c + dc >= GEO_COLS || j < 0 || j >= CELLS) continue;
          if (mark[j] && label[j] < 0) {
            label[j] = id;
            stack[top++] = j;
          }
        }
    }
    sizes.push(n);
  }
  return { label, sizes };
}
