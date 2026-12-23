/**
 * 大きな地形の骨組み（models/Geography の標高の場をつくる最初の段階。乱数は使わない。揺らぎはシードの hash）
 *
 * 約254 m の粗い升の上で、隆起と川の浸食のつり合いを進めて、尾根・谷・流域を成り立ちから作る：
 *  - 海岸線：北が陸、南が海。大きなうねりで湾と岬ができる。東に、半島と島の列で外海から隔てられた内海
 *  - 隆起：海岸から北へ入るほど速い。場所の揺らぎと、海岸の近くまで山が迫る所（tectonic）がある
 *  - 浸食：川の下刻（勾配 × 流域面積^m に比例）と、岩の斜面が保てる勾配の上限。水は最も急な下りへ集まる
 *  - 海底：大陸棚（山が迫る海岸では狭い）→ 大陸斜面 → 深海底。大きな川の沖には海底谷。内海は浅い
 */

import { MACRO } from '../../data/landforms';
import { WORLD_M, WORLD_SPAN } from '../../data/worldScale';
import { hash, smoothNoise, smoothstep } from './GeoGrid';

/** 骨組みの升（1単位あたり24。地面の粗い層の縦の升と同じ約254 m） */
export const MACRO_N = 24 * WORLD_SPAN;
export const MACRO_M = WORLD_M / MACRO_N;
const CELLS = MACRO_N * MACRO_N;
const DIRS: readonly [number, number, number][] = [
  [1, 0, MACRO_M], [-1, 0, MACRO_M], [0, 1, MACRO_M], [0, -1, MACRO_M],
  [1, 1, MACRO_M * Math.SQRT2], [-1, 1, MACRO_M * Math.SQRT2], [1, -1, MACRO_M * Math.SQRT2], [-1, -1, MACRO_M * Math.SQRT2],
];

export interface Macro {
  /** 標高（m。海底は負） */
  z: Float32Array;
  /** 流域面積（km²）と、水の行き先の升（海の升は −1） */
  area: Float32Array;
  receiver: Int32Array;
  /** 隆起の速さ（浸食との比。岩の硬さの目安） */
  uplift: Float32Array;
  peninsulaTip: { x: number; y: number };
  islands: { x: number; y: number; crestM: number }[];
}

/** 揺らぎの重なり（−1〜1 ほど）。u・v は世界の1辺を1とした位置 */
export function fbm(seed: number, u: number, v: number, freq: number, octaves: number): number {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  for (let k = 0; k < octaves; k++) {
    sum += amp * smoothNoise(seed + k * 7919, u, v, freq * 2 ** k, freq * 2 ** k);
    norm += amp;
    amp *= 0.5;
  }
  return sum / norm;
}

/** 折れ線からの距離（世界の1辺を1）と、線に沿った位置（0〜1） */
function toLine(p: readonly { x: number; y: number }[], u: number, v: number): { d: number; t: number } {
  let d = Infinity;
  let t = 0;
  for (let k = 1; k < p.length; k++) {
    const vx = p[k].x - p[k - 1].x;
    const vy = p[k].y - p[k - 1].y;
    const s = Math.max(0, Math.min(1, ((u - p[k - 1].x) * vx + (v - p[k - 1].y) * vy) / (vx * vx + vy * vy)));
    const e = Math.hypot(u - p[k - 1].x - vx * s, v - p[k - 1].y - vy * s);
    if (e < d) {
      d = e;
      t = (k - 1 + s) / (p.length - 1);
    }
  }
  return { d, t };
}

/** 升からの距離（m。8方向。印のついた升を 0 とする） */
export function macroDistance(mark: Uint8Array): Float32Array {
  const d = new Float32Array(CELLS).fill(1e9);
  for (let i = 0; i < CELLS; i++) if (mark[i]) d[i] = 0;
  const sweep = (i: number, forward: boolean): void => {
    const c = i % MACRO_N;
    const r = (i / MACRO_N) | 0;
    for (const [dc, dr, m] of DIRS) {
      if (forward !== (dr < 0 || (dr === 0 && dc < 0))) continue;
      const cc = c + dc;
      const rr = r + dr;
      if (cc < 0 || rr < 0 || cc >= MACRO_N || rr >= MACRO_N) continue;
      d[i] = Math.min(d[i], d[rr * MACRO_N + cc] + m);
    }
  };
  for (let i = 0; i < CELLS; i++) sweep(i, true);
  for (let i = CELLS - 1; i >= 0; i--) sweep(i, false);
  return d;
}

/** 海の升に外海のうねりが届く向きの割合（0〜1）：南半分の向きへまっすぐ見て、陸に当たらず南の縁へ抜ける割合。東西の縁は折り返す */
export function macroSwell(sea: Uint8Array, rays: number): Float32Array {
  const out = new Float32Array(CELLS);
  const dirs = Array.from({ length: rays }, (_, k) => ((k + 0.5) / rays) * Math.PI * 2).map((a) => [Math.cos(a), Math.sin(a)]).filter(([, dy]) => dy > 0.05);
  for (let i = 0; i < CELLS; i++) {
    if (!sea[i]) continue;
    let open = 0;
    for (const [dx, dy] of dirs) {
      let c = (i % MACRO_N) + 0.5;
      let r = ((i / MACRO_N) | 0) + 0.5;
      let sx = dx;
      for (;;) {
        c += sx;
        r += dy;
        if (r >= MACRO_N) {
          open++;
          break;
        }
        if (c < 0 || c >= MACRO_N) {
          c = c < 0 ? -c : 2 * MACRO_N - c - 1e-6;
          sx = -sx;
        }
        if (!sea[(r | 0) * MACRO_N + (c | 0)]) break;
      }
    }
    out[i] = open / rays;
  }
  return out;
}

/** 低い順に広げて、窪みを越える水の道と行き先を決める。order は下流から上流への順 */
function route(z: Float32Array, sea: Uint8Array, receiver: Int32Array, order: Int32Array): number {
  // 二分ヒープ（水位の低い順）
  const heap = new Int32Array(CELLS);
  const level = new Float64Array(CELLS);
  const done = new Uint8Array(CELLS);
  let size = 0;
  const push = (i: number): void => {
    let k = size++;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (level[heap[p]] <= level[i]) break;
      heap[k] = heap[p];
      k = p;
    }
    heap[k] = i;
  };
  const pop = (): number => {
    const top = heap[0];
    const last = heap[--size];
    let k = 0;
    for (;;) {
      let q = 2 * k + 1;
      if (q >= size) break;
      if (q + 1 < size && level[heap[q + 1]] < level[heap[q]]) q++;
      if (level[heap[q]] >= level[last]) break;
      heap[k] = heap[q];
      k = q;
    }
    heap[k] = last;
    return top;
  };
  let n = 0;
  for (let i = 0; i < CELLS; i++) {
    receiver[i] = -1;
    if (!sea[i]) continue;
    done[i] = 1;
    const c = i % MACRO_N;
    const r = (i / MACRO_N) | 0;
    for (const [dc, dr] of DIRS) {
      const cc = c + dc;
      const rr = r + dr;
      if (cc < 0 || rr < 0 || cc >= MACRO_N || rr >= MACRO_N) continue;
      const j = rr * MACRO_N + cc;
      if (!sea[j] && !done[j]) {
        done[j] = 2;
        level[j] = z[j];
        push(j);
      }
    }
  }
  while (size > 0) {
    const i = pop();
    done[i] = 1;
    order[n++] = i;
    const c = i % MACRO_N;
    const r = (i / MACRO_N) | 0;
    let best = -1;
    let steep = -Infinity;
    for (const [dc, dr, m] of DIRS) {
      const cc = c + dc;
      const rr = r + dr;
      if (cc < 0 || rr < 0 || cc >= MACRO_N || rr >= MACRO_N) continue;
      const j = rr * MACRO_N + cc;
      if (done[j] === 1) {
        // 行き先：すでに水の道が決まった隣のうち、最も急に下る升
        const s = (level[i] - (sea[j] ? 0 : level[j])) / m;
        if (s > steep) {
          steep = s;
          best = j;
        }
      } else if (done[j] === 0) {
        done[j] = 2;
        level[j] = Math.max(z[j], level[i] + 1e-3);
        push(j);
      }
    }
    receiver[i] = best;
  }
  return n;
}

export function buildMacro(seed: number): Macro {
  const M = MACRO;
  const ph = (k: number): number => hash(seed ^ 0x6e0a, k);
  const coastY = (u: number): number =>
    M.coastY + M.coastWave * (0.6 * Math.sin((u * (1.5 + 0.6 * ph(11)) + ph(1)) * Math.PI * 2) + 0.4 * Math.sin((u * (3 + ph(12)) + ph(2)) * Math.PI * 2));
  const between = ([a, b]: readonly [number, number], k: number): number => a + (b - a) * k;

  // 東の内海を抱える半島と、その先端から東の縁へ弧を描く島の列
  const rootX = between(M.peninsulaX, ph(21));
  const root = { x: rootX, y: coastY(rootX) - 0.03 };
  const reachY = coastY(rootX) + M.peninsulaReachM / WORLD_M;
  const tip = { x: rootX + 0.03, y: reachY };
  const peninsula = [root, { x: rootX - 0.02 + 0.04 * ph(22), y: (root.y + reachY) / 2 }, tip];
  const chain = [tip, { x: (tip.x + 1.02) / 2, y: reachY + 0.022 }, { x: 1.02, y: reachY + 0.004 }];
  const chainM = (Math.hypot(chain[1].x - tip.x, chain[1].y - tip.y) + Math.hypot(chain[2].x - chain[1].x, chain[2].y - chain[1].y)) * WORLD_M;
  const count = Math.max(3, Math.round(chainM / M.islandPitchM));
  const isles = Array.from({ length: count }, (_, k) => {
    const t = (k + 0.75 + 0.2 * (ph(40 + k) - 0.5)) / (count + 0.25);
    const s = t * 2;
    const [a, b] = s < 1 ? [chain[0], chain[1]] : [chain[1], chain[2]];
    const f = s < 1 ? s : s - 1;
    const x = a.x + (b.x - a.x) * f;
    const y = a.y + (b.y - a.y) * f + ((ph(120 + k) - 0.5) * M.islandScatterM) / WORLD_M;
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    const half = between(M.islandHalfM, ph(60 + k)) / WORLD_M;
    const turn = 0.9 * (ph(140 + k) - 0.5);
    const ex = (b.x - a.x) / L;
    const ey = (b.y - a.y) / L;
    const dx = (ex * Math.cos(turn) - ey * Math.sin(turn)) * half;
    const dy = (ey * Math.cos(turn) + ex * Math.sin(turn)) * half;
    return { x, y, line: [{ x: x - dx, y: y - dy }, { x: x + dx, y: y + dy }], rM: between(M.islandWidthM, ph(80 + k)), up: between(M.islandUplift, ph(100 + k)) };
  });

  // 山が海岸へ迫る度合い：海岸に沿って滑らかに変わり、どの世界にも、最も迫る海岸と最も開けた海岸がある
  const press = Array.from({ length: MACRO_N }, (_, c) => fbm(seed ^ 0x7a2f, (c + 0.5) / MACRO_N, 0.5, 5, 2));
  const pressMin = Math.min(...press);
  const pressMax = Math.max(...press);

  // 陸の範囲（正が陸の側。およその m）・隆起・山が海岸へ迫る度合い・内海の範囲
  const inland = new Float32Array(CELLS);
  const uplift = new Float32Array(CELLS);
  const tectonic = new Float32Array(CELLS);
  const inner = new Uint8Array(CELLS);
  const sea = new Uint8Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    const u = ((i % MACRO_N) + 0.5) / MACRO_N;
    const v = (((i / MACRO_N) | 0) + 0.5) / MACRO_N;
    const rough = fbm(seed ^ 0x3d11, u, v, 11, 4);
    let L = (coastY(u) - v) * WORLD_M + M.coastRoughM * rough;
    let up = 0;
    const p = toLine(peninsula, u, v);
    const pen = between(M.peninsulaHalfM, p.t) * (1 + 1.1 * rough) - p.d * WORLD_M;
    if (pen > 0) up = Math.max(up, M.peninsulaUplift * Math.min(1, pen / 2000) * (1 + 0.6 * fbm(seed ^ 0x4c7, u, v, 14, 2)));
    for (const s of isles) {
      const e = s.rM * (1 + 1.0 * fbm(seed ^ 0x91b, u, v, 36, 3)) - toLine(s.line, u, v).d * WORLD_M;
      if (e > 0) up = Math.max(up, s.up);
      L = Math.max(L, e);
    }
    L = Math.max(L, pen);
    inland[i] = L;
    const T = smoothstep(M.tectonicRange[0], M.tectonicRange[1], (press[i % MACRO_N] - pressMin) / (pressMax - pressMin));
    tectonic[i] = T;
    const north = Math.max(0, Math.min(1, ((coastY(u) - v) * WORLD_M) / M.rangeM));
    const belts = 1 + M.upliftNoise * fbm(seed ^ 0x19c3, u, v, 6, 3);
    const nearCoast = T * M.coastUplift * Math.exp(-Math.max(0, L) / M.coastUpliftReachM);
    uplift[i] = Math.max(up, M.lowUplift + M.peakUplift * north ** M.rangePower * belts + nearCoast * belts);
    sea[i] = L <= 0 ? 1 : 0;
    if (u > peninsula[1].x && v < (u < chain[1].x ? tip.y + ((u - tip.x) / (chain[1].x - tip.x)) * (chain[1].y - tip.y) : chain[1].y)) inner[i] = 1;
  }

  // 隆起と浸食のつり合い（川の下刻は陰解法。下流から上流へ解く）
  const z = new Float32Array(CELLS);
  for (let i = 0; i < CELLS; i++) z[i] = sea[i] ? 0 : 1 + 4 * hash(seed ^ 0x33e, i) + inland[i] * 0.002;
  const receiver = new Int32Array(CELLS);
  const order = new Int32Array(CELLS);
  const areaM2 = new Float64Array(CELLS);
  const cellM2 = MACRO_M * MACRO_M;
  let n = 0;
  const drain = (): void => {
    n = route(z, sea, receiver, order);
    for (let k = 0; k < n; k++) areaM2[order[k]] = cellM2;
    for (let k = n - 1; k >= 0; k--) {
      const j = receiver[order[k]];
      if (j >= 0 && !sea[j]) areaM2[j] += areaM2[order[k]];
    }
  };
  for (let step = 0; step < M.steps; step++) {
    drain();
    for (let k = 0; k < n; k++) {
      const i = order[k];
      const j = receiver[i];
      if (j < 0) continue;
      const dist = Math.abs(j - i) === 1 || Math.abs(j - i) === MACRO_N ? MACRO_M : MACRO_M * Math.SQRT2;
      const base = sea[j] ? 0 : z[j];
      const f = (M.stepK * areaM2[i] ** M.areaPower) / dist;
      const h = (z[i] + uplift[i] * M.stepK + f * base) / (1 + f);
      z[i] = Math.max(base + 1e-3 * dist, Math.min(h, base + M.maxGrade * dist));
    }
  }
  drain();

  // 海底
  const coast = macroDistance(sea.map((s) => 1 - s));
  // 大きな川の沖の海底谷：河口の沖へ、棚を横切って落ちる溝
  const canyon = new Float32Array(CELLS);
  for (let k = 0; k < n; k++) {
    const i = order[k];
    const j = receiver[i];
    if (j < 0 || !sea[j] || inner[j] || areaM2[i] < M.canyonAreaKm2 * 1e6) continue;
    let u = ((j % MACRO_N) + 0.5) / MACRO_N;
    let v = (((j / MACRO_N) | 0) + 0.5) / MACRO_N;
    for (let s = 0; s < 400 && v < 1; s++) {
      const a = Math.PI / 2 + 1.3 * smoothNoise(seed ^ 0x5d3, u, v, 16, 16);
      u += (Math.cos(a) * 0.5) / MACRO_N;
      v += (Math.sin(a) * 0.5) / MACRO_N;
      const c0 = Math.floor(u * MACRO_N);
      const r0 = Math.floor(v * MACRO_N);
      const w = Math.min(1, s / 12);
      for (let dr = -3; dr <= 3; dr++)
        for (let dc = -3; dc <= 3; dc++) {
          const c = c0 + dc;
          const r = r0 + dr;
          if (c < 0 || r < 0 || c >= MACRO_N || r >= MACRO_N) continue;
          const q = r * MACRO_N + c;
          canyon[q] = Math.max(canyon[q], w * Math.max(0, 1 - Math.hypot(dc, dr) / 2.6));
        }
    }
  }
  for (let i = 0; i < CELLS; i++) {
    if (!sea[i]) continue;
    const u = ((i % MACRO_N) + 0.5) / MACRO_N;
    const v = (((i / MACRO_N) | 0) + 0.5) / MACRO_N;
    const d = coast[i];
    if (inner[i]) {
      z[i] = -Math.max(1, Math.min(M.innerSeaM, 1 + (M.innerSeaM * d) / M.innerReachM));
      continue;
    }
    const shelf = between(M.shelfM, tectonic[i]) * (1 + 0.3 * fbm(seed ^ 0x9a1, u, v, 8, 2));
    const edge = M.shelfEdgeM;
    let depth = d < shelf ? 1 + (edge - 1) * (d / shelf) ** 1.2 : edge + (d - shelf) * M.slopeGrade * (1 + 0.35 * fbm(seed ^ 0x2b, u, v, 14, 3));
    if (depth > edge) depth = edge + (M.abyssM - edge) * (1 - Math.exp(-(depth - edge) / (M.abyssM - edge)));
    depth += canyon[i] * M.canyonM * Math.min(1, d / 2500) * (1 - smoothstep(M.abyssM * 0.6, M.abyssM, depth));
    depth *= 1 + 0.12 * smoothstep(200, 800, depth) * fbm(seed ^ 0x77, u, v, 10, 3);
    z[i] = -depth;
  }

  const at = (u: number, v: number): number => Math.min(MACRO_N - 1, Math.floor(v * MACRO_N)) * MACRO_N + Math.min(MACRO_N - 1, Math.floor(u * MACRO_N));
  return {
    z, receiver, uplift,
    area: Float32Array.from(areaM2, (a, i) => (sea[i] ? 0 : a / 1e6)),
    peninsulaTip: { x: tip.x * WORLD_SPAN, y: tip.y * WORLD_SPAN },
    islands: isles.filter((s) => s.x < 1).map((s) => {
      let crestM = 0;
      for (let dr = -4; dr <= 4; dr++) for (let dc = -4; dc <= 4; dc++) crestM = Math.max(crestM, z[at(Math.max(0, s.x + dc / MACRO_N), s.y + dr / MACRO_N)]);
      return { x: s.x * WORLD_SPAN, y: s.y * WORLD_SPAN, crestM };
    }),
  };
}
