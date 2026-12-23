/**
 * 波の届き方・陸の突き出し方のような、数 km の広がりを見る性質（骨組みの粗い升〔約254 m〕で測り、細かい升へならして渡す）
 */

import { CELLS, GEO_COLS, GEO_PER_X, GEO_PER_Y } from './GeoGrid';
import { MACRO_M, MACRO_N, macroSwell } from './Macro';
import { WORLD_SPAN } from '../../data/worldScale';

const PER = MACRO_N / WORLD_SPAN;
const SX = GEO_PER_X / PER;
const SY = GEO_PER_Y / PER;
const N2 = MACRO_N * MACRO_N;

/** 細かい升の海を、粗い升の海（半分以上が海）にする */
export function macroSea(sea: Uint8Array): Uint8Array {
  const out = new Uint8Array(N2);
  for (let r = 0; r < MACRO_N; r++)
    for (let c = 0; c < MACRO_N; c++) {
      let n = 0;
      for (let y = 0; y < SY; y++) for (let x = 0; x < SX; x++) n += sea[(r * SY + y) * GEO_COLS + c * SX + x];
      out[r * MACRO_N + c] = 2 * n >= SX * SY ? 1 : 0;
    }
  return out;
}

/** 粗い升の値を細かい升へ（まわりの4升のうち use の印のある升だけでならす。なければ fallback） */
function spread(v: Float32Array, use: Uint8Array, want: Uint8Array, value: number, fallback: number): Float32Array {
  const out = new Float32Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    if (want[i] !== value) continue;
    const fx = ((i % GEO_COLS) + 0.5) / SX - 0.5;
    const fy = (Math.floor(i / GEO_COLS) + 0.5) / SY - 0.5;
    const c0 = Math.floor(fx);
    const r0 = Math.floor(fy);
    let s = 0;
    let w = 0;
    for (let k = 0; k < 4; k++) {
      const c = c0 + (k & 1);
      const r = r0 + (k >> 1);
      if (c < 0 || r < 0 || c >= MACRO_N || r >= MACRO_N) continue;
      const q = r * MACRO_N + c;
      if (!use[q]) continue;
      const m = (1 - Math.abs(fx - c)) * (1 - Math.abs(fy - r)) + 1e-6;
      s += v[q] * m;
      w += m;
    }
    out[i] = w > 0 ? s / w : fallback;
  }
  return out;
}

/** 海の升ごとの、外海のうねりが届く向きの割合（0〜1。陸の升は 0）。粗い升に入らない小さな入江は、うねりの届かない所とみなす */
export function openSwell(sea: Uint8Array, rays: number): Float32Array {
  const m = macroSea(sea);
  return spread(macroSwell(m, rays), m, sea, 1, 0);
}

/** 陸の升ごとの、まわり16向きのうち reachM 以内で海に当たる割合 */
export function seaAroundOf(sea: Uint8Array, reachM: number): Float32Array {
  const m = macroSea(sea);
  const land = m.map((v) => 1 - v);
  const v = new Float32Array(N2);
  const steps = Math.round(reachM / MACRO_M);
  for (let i = 0; i < N2; i++) {
    if (m[i]) continue;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      for (let d = 1; d <= steps; d++) {
        const c = Math.round((i % MACRO_N) + Math.cos(a) * d);
        const r = Math.round(Math.floor(i / MACRO_N) + Math.sin(a) * d);
        if (c < 0 || r < 0 || c >= MACRO_N || r >= MACRO_N) break;
        if (m[r * MACRO_N + c]) {
          v[i] += 1 / 16;
          break;
        }
      }
    }
  }
  return spread(v, land, sea, 0, 1);
}
