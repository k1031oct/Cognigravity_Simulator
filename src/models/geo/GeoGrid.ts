/**
 * 地理の升と、升の上の計算の道具（models/Geography・models/geo が使う。乱数は使わない）
 *
 * 升の大きさ：横 GEO_COLS × 縦 GEO_ROWS（地面の升の4倍の細かさ。約32×21m）。
 */

import { PROFILE_LEVELS } from '../../data/terrain';
import { WORLD_SCALE } from '../../data/worldScale';

export const GEO_COLS = 192;
export const GEO_ROWS = 288;
export const CELLS = GEO_COLS * GEO_ROWS;
export const CELL_W_M = WORLD_SCALE.sizeM / GEO_COLS;
export const CELL_H_M = WORLD_SCALE.sizeM / GEO_ROWS;
const DIAG_M = Math.hypot(CELL_W_M, CELL_H_M);

export const colOf = (i: number): number => i % GEO_COLS;
export const rowOf = (i: number): number => Math.floor(i / GEO_COLS);
export const cellX = (i: number): number => (colOf(i) + 0.5) / GEO_COLS;
export const cellY = (i: number): number => (rowOf(i) + 0.5) / GEO_ROWS;

export function geoIndex(x: number, y: number): number {
  const c = Math.max(0, Math.min(GEO_COLS - 1, Math.floor(x * GEO_COLS)));
  const r = Math.max(0, Math.min(GEO_ROWS - 1, Math.floor(y * GEO_ROWS)));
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
  const v = (i: number, j: number): number => hash(seed, (j + 97) * 4099 + (i + 97)) * 2 - 1;
  const a = v(ix, iy) + (v(ix + 1, iy) - v(ix, iy)) * sx;
  const b = v(ix, iy + 1) + (v(ix + 1, iy + 1) - v(ix, iy + 1)) * sx;
  return a + (b - a) * sy;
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
  const fx = Math.max(0, Math.min(GEO_COLS - 1, x * GEO_COLS - 0.5));
  const fy = Math.max(0, Math.min(GEO_ROWS - 1, y * GEO_ROWS - 0.5));
  const c = Math.min(GEO_COLS - 2, Math.floor(fx));
  const r = Math.min(GEO_ROWS - 2, Math.floor(fy));
  const kx = fx - c;
  const ky = fy - r;
  const i = r * GEO_COLS + c;
  return (v[i] * (1 - kx) + v[i + 1] * kx) * (1 - ky) + (v[i + GEO_COLS] * (1 - kx) + v[i + GEO_COLS + 1] * kx) * ky;
}

/* ─────────────── 距離・つながり ─────────────── */

/** 印のついた升からの距離（m。8方向のつながりの最短）と、その最も近い印の升（なければ −1） */
export function nearestFrom(mark: Uint8Array): { dist: Float32Array; from: Int32Array } {
  const d = new Float32Array(CELLS).fill(Infinity);
  const from = new Int32Array(CELLS).fill(-1);
  for (let i = 0; i < CELLS; i++)
    if (mark[i]) {
      d[i] = 0;
      from[i] = i;
    }
  // 小さい世界なので、行ったり来たりの掃き出しで足りる
  const relax = (i: number, dc: number, dr: number, m: number): void => {
    const j = neighbor(i, dc, dr);
    if (j < 0) return;
    const v = d[j] + m;
    if (v < d[i]) {
      d[i] = v;
      from[i] = from[j];
    }
  };
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < CELLS; i++) for (const [dc, dr, m] of NEIGHBORS) if (dr < 0 || (dr === 0 && dc < 0)) relax(i, dc, dr, m);
    for (let i = CELLS - 1; i >= 0; i--) for (const [dc, dr, m] of NEIGHBORS) if (dr > 0 || (dr === 0 && dc > 0)) relax(i, dc, dr, m);
  }
  return { dist: d, from };
}

export const distanceFrom = (mark: Uint8Array): Float32Array => nearestFrom(mark).dist;

/** 印のついた升のひとつながり（8方向）ごとの番号（0 から。印のない升は −1）と、升の数 */
export function components(mark: Uint8Array): { label: Int32Array; sizes: number[] } {
  const label = new Int32Array(CELLS).fill(-1);
  const sizes: number[] = [];
  for (let s = 0; s < CELLS; s++) {
    if (!mark[s] || label[s] >= 0) continue;
    const id = sizes.length;
    const stack = [s];
    label[s] = id;
    let n = 0;
    while (stack.length > 0) {
      const i = stack.pop()!;
      n++;
      for (const [dc, dr] of NEIGHBORS) {
        const j = neighbor(i, dc, dr);
        if (j >= 0 && mark[j] && label[j] < 0) {
          label[j] = id;
          stack.push(j);
        }
      }
    }
    sizes.push(n);
  }
  return { label, sizes };
}

/**
 * 外海のうねりが届く向きの割合（0〜1）：升から rays 本の向きへまっすぐ見て、陸に当たらずに南の外洋（世界の南の縁）へ抜ける向きの割合。
 * 東西の縁の外は、縁の内と同じ地形が折り返して続くとみなす（縁の外の地形はないため）。
 * 波は陰へ回り込むので、最後にまわりの海の升とならす（SPREAD 升まで。向きを数える粗さの筋も消える）
 */
const SPREAD = 3;
export function openSwell(sea: Uint8Array, rays: number): Float32Array {
  const out = new Float32Array(CELLS);
  const dirs = Array.from({ length: rays }, (_, k) => {
    const a = ((k + 0.5) / rays) * Math.PI * 2;
    // 1歩＝約 CELL_H_M。向きは実際の距離で測る（升は正方形ではない）
    return [(Math.cos(a) * CELL_H_M) / CELL_W_M, Math.sin(a)] as const;
  }).filter(([, dy]) => dy > 0.02);
  for (let i = 0; i < CELLS; i++) {
    if (!sea[i]) continue;
    let open = 0;
    for (const [dx, dy] of dirs) {
      let c = colOf(i) + 0.5;
      let r = rowOf(i) + 0.5;
      let sx = dx;
      for (;;) {
        c += sx;
        r += dy;
        if (r >= GEO_ROWS) {
          open++;
          break;
        }
        if (c < 0) {
          c = -c;
          sx = -sx;
        } else if (c >= GEO_COLS) {
          c = 2 * GEO_COLS - c - 1e-6;
          sx = -sx;
        }
        if (!sea[Math.floor(r) * GEO_COLS + Math.floor(c)]) break;
      }
    }
    out[i] = open / rays;
  }
  const even = new Float32Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    if (!sea[i]) continue;
    let s = 0;
    let n = 0;
    for (let dr = -SPREAD; dr <= SPREAD; dr++)
      for (let dc = -SPREAD; dc <= SPREAD; dc++) {
        const j = neighbor(i, dc, dr);
        if (j < 0 || !sea[j]) continue;
        s += out[j];
        n++;
      }
    even[i] = s / n;
  }
  return even;
}
