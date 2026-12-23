/**
 * 骨組みの地形（Macro。約254 m の升）から、細かい升の標高をつくる（models/Geography の段階の1つ。乱数は使わない）
 */

import { DETAIL, TIED_ISLE } from '../../data/landforms';
import { WORLD_SCALE, WORLD_SPAN } from '../../data/worldScale';
import { CELLS, cellX, cellY, distanceFrom, hash, markWhere, smoothNoise, smoothstep } from './GeoGrid';
import { MACRO_M, MACRO_N, type Macro } from './Macro';

const PER = MACRO_N / WORLD_SPAN;
const at = (c: number, r: number): number => Math.max(0, Math.min(MACRO_N - 1, r)) * MACRO_N + Math.max(0, Math.min(MACRO_N - 1, c));

/** 骨組みの値を、まわりの4升からならして読む */
export function macroRead(v: Float32Array, x: number, y: number): number {
  const fx = x * PER - 0.5;
  const fy = y * PER - 0.5;
  const c = Math.floor(fx);
  const r = Math.floor(fy);
  const kx = fx - c;
  const ky = fy - r;
  return (v[at(c, r)] * (1 - kx) + v[at(c + 1, r)] * kx) * (1 - ky) + (v[at(c, r + 1)] * (1 - kx) + v[at(c + 1, r + 1)] * kx) * ky;
}

/** 位置のゆがみ（座標の単位）：骨組みの尾根・海岸線・川が升の向きに揃わないように、読む所を滑らかにずらす */
export function warp(seed: number, x: number, y: number): [number, number] {
  return [warpAxis(seed ^ 0x6a10, x, y), warpAxis(seed ^ 0x6a20, x, y)];
}
const WARP_A = WORLD_SCALE.sizeM / DETAIL.warpWaveM[0];
const WARP_B = WORLD_SCALE.sizeM / DETAIL.warpWaveM[1];
const WARP_K = DETAIL.warpM / WORLD_SCALE.sizeM;
const warpAxis = (seed: number, x: number, y: number): number => WARP_K * (0.7 * smoothNoise(seed, x, y, WARP_A, WARP_A) + 0.3 * smoothNoise(seed ^ 1, x, y, WARP_B, WARP_B));
/** 骨組みの上の点が、細かい地図のどこに現れるか（warp の逆） */
export function unwarp(seed: number, x: number, y: number): [number, number] {
  let px = x;
  let py = y;
  for (let k = 0; k < 6; k++) {
    const [dx, dy] = warp(seed, px, py);
    px = x - dx;
    py = y - dy;
  }
  return [px, py];
}

const line = (z: Float32Array, c: number, q: number, a0: number, a1: number, a2: number, a3: number): number =>
  a0 * z[at(c - 1, q)] + a1 * z[at(c, q)] + a2 * z[at(c + 1, q)] + a3 * z[at(c + 2, q)];

/** 骨組みの標高を滑らかな曲面（Catmull-Rom）でつなぐ */
export function smoothSurface(seed: number, macro: Macro): Float32Array {
  const z = macro.z;
  const out = new Float32Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    const x = cellX(i);
    const y = cellY(i);
    const wx = warpAxis(seed ^ 0x6a10, x, y);
    const wy = warpAxis(seed ^ 0x6a20, x, y);
    const fx = (x + wx) * PER - 0.5;
    const fy = (y + wy) * PER - 0.5;
    const c = Math.floor(fx);
    const r = Math.floor(fy);
    const t = fx - c;
    const u = fy - r;
    const a0 = 0.5 * (-t + 2 * t * t - t * t * t);
    const a1 = 0.5 * (2 - 5 * t * t + 3 * t * t * t);
    const a2 = 0.5 * (t + 4 * t * t - 3 * t * t * t);
    const a3 = 0.5 * (-t * t + t * t * t);
    out[i] =
      0.5 * (-u + 2 * u * u - u * u * u) * line(z, c, r - 1, a0, a1, a2, a3) + 0.5 * (2 - 5 * u * u + 3 * u * u * u) * line(z, c, r, a0, a1, a2, a3) +
      0.5 * (u + 4 * u * u - 3 * u * u * u) * line(z, c, r + 1, a0, a1, a2, a3) + 0.5 * (-u * u + u * u * u) * line(z, c, r + 2, a0, a1, a2, a3);
  }
  return out;
}

/** 骨組みの勾配（升の両隣から） */
export function macroSlope(macro: Macro): Float32Array {
  return macro.z.map((_, i) => {
    const c = i % MACRO_N;
    const r = Math.floor(i / MACRO_N);
    return Math.hypot(macro.z[at(c + 1, r)] - macro.z[at(c - 1, r)], macro.z[at(c, r + 1)] - macro.z[at(c, r - 1)]) / (2 * MACRO_M);
  });
}

/** 尾根・沢・崖の細かい起伏を重ねる：大きな斜面が急なほど粗い。川べりでは消える */
export function roughen(seed: number, elev: Float32Array, macro: Macro, riverDist: Float32Array): void {
  const D = DETAIL;
  const slope = macroSlope(macro);
  for (let i = 0; i < CELLS; i++) {
    const x = cellX(i);
    const y = cellY(i);
    const h = elev[i];
    const g = D.flat + macroRead(slope, x, y) * (h < 0 ? D.land + (D.deep - D.land) * smoothstep(100, 400, -h) : D.land);
    const calm = h >= 0 ? smoothstep(40, D.riverCalmM, riverDist[i]) : 1;
    // 水際では、起伏が海と陸を入れ替えない程度に弱まる
    const shore = 0.15 + 0.85 * smoothstep(0, 25, Math.abs(h));
    const k = g * calm * shore;
    if (k <= 0) continue;
    let n = 0;
    for (let o = 0; o < D.wavesM.length; o++) {
      const f = WORLD_SCALE.sizeM / D.wavesM[o];
      n += D.wavesM[o] * smoothNoise(seed ^ (0x33e + o * 7919), x, y, f, f);
    }
    elev[i] = h + k * n;
  }
}

/** 岸の近くの、独立した固い岩の高まり（外海の側。後で砂州が岸とつなぐ）。半島の外海側の岸で、岸から決まった隔たりの所 */
export function raiseTiedIsle(seed: number, elev: Float32Array, rock: Float32Array, near: { x: number; y: number }): { x: number; y: number; crestM: number } | null {
  const T = TIED_ISLE;
  const off = distanceFrom(markWhere((i) => elev[i] >= 0));
  let best = -1;
  let score = Infinity;
  for (let i = 0; i < CELLS; i++) {
    const x = cellX(i);
    const y = cellY(i);
    if (elev[i] >= 0 || elev[i] < -40 || x > near.x - 0.2 || x < near.x - 1.6 || Math.abs(y - near.y + 0.8) > 0.8) continue;
    const s = Math.abs(off[i] - T.offshoreM) + 60 * hash(seed ^ 0x77, i);
    if (s < score) {
      score = s;
      best = i;
    }
  }
  if (best < 0) return null;
  const p = { x: cellX(best), y: cellY(best) };
  const M = WORLD_SCALE.sizeM;
  for (let i = 0; i < CELLS; i++) {
    const dx = Math.abs(cellX(i) - p.x) * M;
    const dy = Math.abs(cellY(i) - p.y) * M;
    if (dx > 400 || dy > 400) continue;
    const h = T.crestM - T.flank * Math.hypot(Math.max(0, dx - T.halfM), dy) * (1 + 0.3 * smoothNoise(seed ^ 0x91b, cellX(i), cellY(i), 17, 17));
    if (h > elev[i]) {
      elev[i] = h;
      rock[i] = 1;
    }
  }
  return { ...p, crestM: T.crestM };
}
