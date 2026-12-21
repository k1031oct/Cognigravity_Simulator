/**
 * 地理（2026-12-22 ユーザー指示：バイオームの整列をやめ、自然な地理にする）
 *
 * 地形は標高で持つ。標高は「北ほど高い基本勾配（data/terrain の PROFILE）＋滑らかな大域のうねり」で決まる決定論的な場で、
 * 世界の生成時にシードから作る（Tick ごとの乱数・実行時の乱数は使わない。同じシードでは同じ地図）。
 *  - 海：標高が平均の海水面（0m）を下回る場所。うねりで海岸線に湾が複数できる
 *  - 川：山地の高い所から、標高の下りをたどって海へ至る流れとして、生成時に地図へ刻む（谷として標高を下げる）。
 *    水の流れは空間の側の現象で、人物の判断には混ぜない
 *  - 地形の段（terrainLevelAt）：標高を、北ほど高い基本勾配の上の位置（0 山頂〜1 外洋）に直した値。
 *    以前 y で書かれていた場所の条件（「霧の線より上」「海の食料帯より深い」など）は、この段で読む
 *  - バイオーム（帯域）：場所の段（標高）と水（海・川）への近さから引く。正本は classifyBiome の1つだけで、
 *    bandAt(x, y) はその結果を升から読む。y だけで帯を決める経路は置かない
 *
 * 升の大きさ：横 GEO_COLS × 縦 GEO_ROWS（地面の升の4倍の細かさ。約32×21m）。
 */

import { BANDS, BAND_DEFINITIONS, type BandId } from '../data/biomes';
import { PROFILE_LEVELS, profileHeight } from '../data/terrain';
import { WORLD_SCALE } from '../data/worldScale';

export const GEO_COLS = 192;
export const GEO_ROWS = 288;
const CELLS = GEO_COLS * GEO_ROWS;
const CELL_W_M = WORLD_SCALE.sizeM / GEO_COLS;
const CELL_H_M = WORLD_SCALE.sizeM / GEO_ROWS;

/** 大域のうねりの大きさ（段の単位。海岸線が南北に約 ±0.08 揺れ、湾が複数できる程度） */
const UNDULATION = 0.085;
/** 南北に長い尾根と谷の揺らぎの大きさ（段の単位。川が谷筋へ集まる程度） */
const VALLEY = 0.06;
/** 川の数（山地の高い所の源） */
const RIVER_SOURCES = 6;
/** 川の源の段（結晶峰の中ほど） */
const RIVER_SOURCE_LEVEL = 0.07;
/** 川が刻む谷の深さ（m）：平地で RIVER_DEPTH_M、高い所ほど深い（標高1mあたり RIVER_DEPTH_PER_M） */
const RIVER_DEPTH_M = 2;
const RIVER_DEPTH_PER_M = 0.03;

/** 水への近さでバイオームが変わる距離（m） */
const SHORE_REACH_M = 200;
const RIVER_REACH_M = 45;
/** 川べりが潮汐の坩堝（河口の汽水）になる段（これより下流の平野の川べり） */
const ESTUARY_LEVEL = 0.42;

export interface RiverPath {
  /** 源から海までの升（最後の升は海か、合流した川） */
  cells: number[];
  /** 陸の上の長さ（m） */
  lengthM: number;
  /** 海へ注いだか（false なら別の川へ合流した支流） */
  toSea: boolean;
}

export interface Geography {
  seed: number;
  /** 大域の標高（m。基本勾配＋うねり＋川の谷。尾根と窪地の細かい起伏は地面の高さ TerrainTypes で足す） */
  elevation: Float32Array;
  /** 地形の段（0 山頂〜1 外洋。標高を基本勾配の上の位置に直した値） */
  level: Float32Array;
  /** 海（標高が平均の海水面を下回る）＝1 */
  sea: Uint8Array;
  /** 川の流れる升＝1 */
  river: Uint8Array;
  /** 海・川までの距離（m） */
  seaDistM: Float32Array;
  riverDistM: Float32Array;
  /** 升ごとのバイオーム（classifyBiome の結果） */
  band: Uint8Array;
  rivers: RiverPath[];
  /** 大結晶の置き場（標高が最小の升。2026-12-22 ユーザー判断。locateDeepest） */
  crystal: DeepestPoint;
}

/** 標高が最小の場所（大結晶の置き場） */
export interface DeepestPoint {
  /** 升の番号と、その升の中心 */
  cell: number;
  x: number;
  y: number;
  /** その升の標高（m。地図全体の最小値） */
  elevationM: number;
  /** 最小の標高を持つ升の数（基本勾配の深い端で標高が平らになるため、複数ありうる） */
  tiedCells: number;
  /** 選んだ升から、最小より高い升までの距離（m） */
  shallowerDistM: number;
}

/* ─────────────── シードからの揺らぎ ─────────────── */

function hash(a: number, b: number): number {
  let h = Math.imul((a | 0) ^ Math.imul(b | 0, 0x9e3779b1), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 滑らかな値の揺らぎ（格子の値を滑らかにつなぐ。−1〜1） */
function smoothNoise(seed: number, x: number, y: number, freqX: number, freqY: number): number {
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

/**
 * 大域のうねり（段の単位）。横方向の長い波の重なりで海岸線に湾と岬をつくり（UNDULATION）、
 * 南北に長い尾根と谷の揺らぎ（VALLEY）で川の集まる谷筋をつくる。
 * 縦の変化は小さく抑える（段が南へ必ず増える＝窪みに水が溜まって止まらない）
 */
function undulation(seed: number, x: number, y: number): number {
  const ph = (k: number): number => hash(seed ^ 0x6e0a, k) * Math.PI * 2;
  const f1 = 1.6 + hash(seed ^ 0x6e0a, 11) * 0.6;
  const f2 = 3.1 + hash(seed ^ 0x6e0a, 12) * 0.8;
  const f3 = 5.6 + hash(seed ^ 0x6e0a, 13) * 1.2;
  const wave =
    0.5 * Math.sin(Math.PI * 2 * f1 * x + ph(1) + 0.9 * y) +
    0.3 * Math.sin(Math.PI * 2 * f2 * x + ph(2) - 1.4 * y) +
    0.2 * Math.sin(Math.PI * 2 * f3 * x + ph(3) + 2.1 * y);
  const rough = 0.35 * smoothNoise(seed ^ 0x3d11, x, y, 4, 3);
  const valley = 0.7 * smoothNoise(seed ^ 0x7a2f, x, y, 8, 5) + 0.3 * smoothNoise(seed ^ 0x19c3, x, y, 15, 9);
  return UNDULATION * (wave + rough) + VALLEY * valley;
}

/* ─────────────── バイオームの正本 ─────────────── */

/** 段がどの帯域の段の範囲にあるか（水への近さを足す前） */
function bandOfLevel(level: number): BandId {
  for (const b of BANDS) if (level < BAND_DEFINITIONS[b].level[1]) return b;
  return 6;
}

/**
 * バイオームの正本：場所の段（標高）と、水（海・川）への近さから帯域を引く。帯域の決定はこの関数だけ
 *  - 海の升は、段の深さで珊瑚棚（5）か深淵海溝（6）
 *  - 陸の升は段の範囲で決め、水に近い所を変える：
 *    海岸から SHORE_REACH_M 以内の平野（3）は潮汐の坩堝（4）、
 *    川べり（RIVER_REACH_M 以内）は、結晶峰（1）なら渓谷（2）、下流の平野（段 ESTUARY_LEVEL 以上の 3）なら汽水の潮汐の坩堝（4）
 */
export function classifyBiome(level: number, sea: boolean, seaDistM: number, riverDistM: number): BandId {
  const b = bandOfLevel(level);
  if (sea) return b >= 6 ? 6 : 5;
  let land: BandId = b >= 5 ? 5 : b;
  if (land === 3 && seaDistM <= SHORE_REACH_M) land = 4;
  if (riverDistM <= RIVER_REACH_M) {
    if (land === 1) land = 2;
    else if (land === 3 && level >= ESTUARY_LEVEL) land = 4;
  }
  return land;
}

/* ─────────────── 生成 ─────────────── */

/** 段 → 標高（基本勾配） */
const heightOfLevel = (level: number): number => profileHeight(level, 0.5);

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

const NEIGHBORS: readonly [number, number, number][] = [
  [1, 0, CELL_W_M], [-1, 0, CELL_W_M], [0, 1, CELL_H_M], [0, -1, CELL_H_M],
  [1, 1, Math.hypot(CELL_W_M, CELL_H_M)], [-1, 1, Math.hypot(CELL_W_M, CELL_H_M)], [1, -1, Math.hypot(CELL_W_M, CELL_H_M)], [-1, -1, Math.hypot(CELL_W_M, CELL_H_M)],
];

/** 印のついた升からの距離（m。8方向のつながりの最短） */
function distanceFrom(mark: Uint8Array): Float32Array {
  const d = new Float32Array(CELLS).fill(Infinity);
  // 小さい世界なので、距離の順に広げる単純な方法（バケツの代わりに2回の掃き出し）で足りる
  for (let i = 0; i < CELLS; i++) if (mark[i]) d[i] = 0;
  for (let pass = 0; pass < 3; pass++) {
    for (let r = 0; r < GEO_ROWS; r++)
      for (let c = 0; c < GEO_COLS; c++) {
        const i = r * GEO_COLS + c;
        for (const [dc, dr, m] of NEIGHBORS) {
          if (dr > 0 || (dr === 0 && dc > 0)) continue;
          const cc = c + dc;
          const rr = r + dr;
          if (cc < 0 || rr < 0 || cc >= GEO_COLS) continue;
          const v = d[rr * GEO_COLS + cc] + m;
          if (v < d[i]) d[i] = v;
        }
      }
    for (let r = GEO_ROWS - 1; r >= 0; r--)
      for (let c = GEO_COLS - 1; c >= 0; c--) {
        const i = r * GEO_COLS + c;
        for (const [dc, dr, m] of NEIGHBORS) {
          if (dr < 0 || (dr === 0 && dc < 0)) continue;
          const cc = c + dc;
          const rr = r + dr;
          if (cc >= GEO_COLS || rr >= GEO_ROWS || cc < 0) continue;
          const v = d[rr * GEO_COLS + cc] + m;
          if (v < d[i]) d[i] = v;
        }
      }
  }
  return d;
}

/** 升の値を、まわりの4升からならして読む */
function smoothRead(v: Float32Array, x: number, y: number): number {
  const fx = Math.max(0, Math.min(GEO_COLS - 1, x * GEO_COLS - 0.5));
  const fy = Math.max(0, Math.min(GEO_ROWS - 1, y * GEO_ROWS - 0.5));
  const c = Math.min(GEO_COLS - 2, Math.floor(fx));
  const r = Math.min(GEO_ROWS - 2, Math.floor(fy));
  const kx = fx - c;
  const ky = fy - r;
  const i = r * GEO_COLS + c;
  return (v[i] * (1 - kx) + v[i + 1] * kx) * (1 - ky) + (v[i + GEO_COLS] * (1 - kx) + v[i + GEO_COLS + 1] * kx) * ky;
}

/**
 * 源から、標高の最も急な下り（勾配の向き）を少しずつたどって、海（または既にある川）へ至る升の列。
 * 升の8方向ではなく勾配の向きそのものへ進むので、谷筋に沿って曲がる
 */
function traceRiver(elev: Float32Array, river: Uint8Array, startX: number, startY: number): { cells: number[]; toSea: boolean } {
  const stepM = 0.5 * Math.min(CELL_W_M, CELL_H_M);
  const ex = CELL_W_M / WORLD_SCALE.sizeM;
  const ey = CELL_H_M / WORLD_SCALE.sizeM;
  let x = startX;
  let y = startY;
  const cells = [geoIndex(x, y)];
  for (let step = 0; step < 20000; step++) {
    const i = cells[cells.length - 1];
    if (elev[i] < 0) return { cells, toSea: true };
    const gx = (smoothRead(elev, x + ex, y) - smoothRead(elev, x - ex, y)) / (2 * CELL_W_M);
    const gy = (smoothRead(elev, x, y + ey) - smoothRead(elev, x, y - ey)) / (2 * CELL_H_M);
    const g = Math.hypot(gx, gy);
    const ux = g > 1e-9 ? -gx / g : 0;
    const uy = g > 1e-9 ? -gy / g : 1;
    x = Math.min(1 - 1e-6, Math.max(0, x + (ux * stepM) / WORLD_SCALE.sizeM));
    y += (uy * stepM) / WORLD_SCALE.sizeM;
    if (y >= 1) return { cells, toSea: false };
    const j = geoIndex(x, y);
    if (j === i) continue;
    cells.push(j);
    if (river[j]) return { cells, toSea: false };
  }
  return { cells, toSea: false };
}

export function generateGeography(seed: number): Geography {
  const elevation = new Float32Array(CELLS);
  for (let r = 0; r < GEO_ROWS; r++)
    for (let c = 0; c < GEO_COLS; c++) {
      const x = (c + 0.5) / GEO_COLS;
      const y = (r + 0.5) / GEO_ROWS;
      elevation[r * GEO_COLS + c] = heightOfLevel(Math.min(1, Math.max(0, y + undulation(seed, x, y))));
    }

  // 川：山地の高い所の源（横に散らした RIVER_SOURCES か所。シードでずらす）から海へ
  const river = new Uint8Array(CELLS);
  const rivers: RiverPath[] = [];
  for (let k = 0; k < RIVER_SOURCES; k++) {
    const x = (k + 0.5 + (hash(seed ^ 0x51e7, k) - 0.5) * 0.6) / RIVER_SOURCES;
    const c = Math.min(GEO_COLS - 1, Math.max(0, Math.floor(x * GEO_COLS)));
    let r = 0;
    while (r < GEO_ROWS - 1 && levelOfHeight(elevation[r * GEO_COLS + c]) < RIVER_SOURCE_LEVEL) r++;
    const start = r * GEO_COLS + c;
    if (river[start]) continue;
    const path = traceRiver(elevation, river, x, (r + 0.5) / GEO_ROWS);
    // 谷を刻む：源から下流へ、必ず下るように、高い所ほど深く
    let prev = Infinity;
    let lengthM = 0;
    const last = path.cells.length - 1;
    path.cells.forEach((j, n) => {
      const joined = n === last && !path.toSea;
      if (!joined) {
        const h = elevation[j];
        const carved = Math.min(h - (RIVER_DEPTH_M + RIVER_DEPTH_PER_M * Math.max(0, h)), prev - 0.05);
        elevation[j] = Math.min(h, carved);
        prev = elevation[j];
        river[j] = 1;
      }
      if (n > 0) {
        const a = path.cells[n - 1];
        const dc = (j % GEO_COLS) - (a % GEO_COLS);
        const dr = Math.floor(j / GEO_COLS) - Math.floor(a / GEO_COLS);
        if (!(elevation[a] < 0)) lengthM += Math.hypot(dc * CELL_W_M, dr * CELL_H_M);
      }
    });
    rivers.push({ cells: path.cells, lengthM, toSea: path.toSea });
  }

  const sea = new Uint8Array(CELLS);
  const level = new Float32Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    sea[i] = elevation[i] < 0 ? 1 : 0;
    level[i] = levelOfHeight(elevation[i]);
  }
  // 海に入った後の川の升は川として数えない（川は陸の上の流れ）
  for (let i = 0; i < CELLS; i++) if (sea[i]) river[i] = 0;
  const seaDistM = distanceFrom(sea);
  const riverDistM = distanceFrom(river);
  const band = new Uint8Array(CELLS);
  for (let i = 0; i < CELLS; i++) band[i] = classifyBiome(level[i], sea[i] === 1, seaDistM[i], riverDistM[i]);
  const crystal = locateDeepest(elevation);
  return { seed, elevation, level, sea, river, seaDistM, riverDistM, band, rivers, crystal };
}

/**
 * 標高が最小の点（大結晶の置き場。2026-12-22 ユーザー判断）。地形だけから決まる（乱数は使わない）。
 * 基本勾配の深い端（段 1 で標高 −600 m）では最小の標高の升が平らに並ぶので、その中から
 * 「最小より高い升から最も遠い升」（最も深い窪みの奥）を選ぶ。それも並べば升の番号の小さい方
 */
export function locateDeepest(elevation: Float32Array): DeepestPoint {
  let min = Infinity;
  for (let i = 0; i < CELLS; i++) if (elevation[i] < min) min = elevation[i];
  const shallower = new Uint8Array(CELLS);
  let tiedCells = 0;
  for (let i = 0; i < CELLS; i++) {
    if (elevation[i] === min) tiedCells++;
    else shallower[i] = 1;
  }
  const d = distanceFrom(shallower);
  let best = -1;
  for (let i = 0; i < CELLS; i++) if (elevation[i] === min && (best < 0 || d[i] > d[best])) best = i;
  return {
    cell: best,
    x: ((best % GEO_COLS) + 0.5) / GEO_COLS,
    y: (Math.floor(best / GEO_COLS) + 0.5) / GEO_ROWS,
    elevationM: min,
    tiedCells,
    shallowerDistM: d[best],
  };
}

/* ─────────────── いまの世界の地理 ─────────────── */

const cache = new Map<number, Geography>();
let active: Geography | null = null;

/** シードの地理（同じシードでは同じ地図。作った物は覚えておく） */
export function geographyFor(seed: number): Geography {
  let g = cache.get(seed);
  if (!g) {
    g = generateGeography(seed);
    cache.set(seed, g);
    if (cache.size > 8) cache.delete(cache.keys().next().value as number);
  }
  return g;
}

/** いま進めている世界の地理にする（世界の生成時と、各ティックの始め） */
export function useGeography(seed: number): Geography {
  if (!active || active.seed !== seed) active = geographyFor(seed);
  return active;
}

export function activeGeography(): Geography {
  if (!active) throw new Error('Geography: 世界の地理がまだ作られていない（useGeography を先に呼ぶ）');
  return active;
}

export function geoIndex(x: number, y: number): number {
  const c = Math.max(0, Math.min(GEO_COLS - 1, Math.floor(x * GEO_COLS)));
  const r = Math.max(0, Math.min(GEO_ROWS - 1, Math.floor(y * GEO_ROWS)));
  return r * GEO_COLS + c;
}

/** 大結晶の置き場（いまの世界の標高が最小の点） */
export function deepestPoint(): DeepestPoint {
  return activeGeography().crystal;
}

/** 場所の帯域（バイオームの正本 classifyBiome の結果を升から読む） */
export function bandAt(x: number, y: number): BandId {
  return activeGeography().band[geoIndex(x, y)] as BandId;
}

/** 場所の地形の段（0 山頂〜1 外洋。標高から） */
export function terrainLevelAt(x: number, y: number): number {
  return smoothRead(activeGeography().level, x, y);
}

/** 場所の大域の標高（m） */
export function elevationAt(x: number, y: number): number {
  return smoothRead(activeGeography().elevation, x, y);
}

export const isSeaAt = (x: number, y: number): boolean => activeGeography().sea[geoIndex(x, y)] === 1;
export const isRiverAt = (x: number, y: number): boolean => activeGeography().river[geoIndex(x, y)] === 1;
export const seaDistanceAt = (x: number, y: number): number => activeGeography().seaDistM[geoIndex(x, y)];
export const riverDistanceAt = (x: number, y: number): number => activeGeography().riverDistM[geoIndex(x, y)];

/** 帯域の重なりを見る幅（m。境目の前後では隣の帯域と分け合う＝エコトーン） */
const ECOTONE_M = 180;

/** 場所での帯域ごとの重み（合計1）。正本の帯域を、まわり（ECOTONE_M）の升と分け合う */
export function bandWeights(x: number, y: number): Partial<Record<BandId, number>> {
  const dx = ECOTONE_M / WORLD_SCALE.sizeM;
  const pts: [number, number, number][] = [[x, y, 4], [x + dx, y, 1], [x - dx, y, 1], [x, y + dx, 1], [x, y - dx, 1]];
  const out: Partial<Record<BandId, number>> = {};
  for (const [px, py, w] of pts) {
    const b = bandAt(Math.min(1, Math.max(0, px)), Math.min(1, Math.max(0, py)));
    out[b] = (out[b] ?? 0) + w / 8;
  }
  return out;
}

/**
 * 地形の段 level の場所の y：本人の今いる x の列を北から南へ見て、段が初めて level に届く所。
 * 以前 y の値で書かれていた行き先・生まれる高さを、同じ段の地形へ移すのに使う
 */
export function yAtLevel(x: number, level: number): number {
  const g = activeGeography();
  const c = Math.max(0, Math.min(GEO_COLS - 1, Math.floor(x * GEO_COLS)));
  let prev = g.level[c];
  if (level <= prev) return 0.5 / GEO_ROWS;
  for (let r = 1; r < GEO_ROWS; r++) {
    const v = g.level[r * GEO_COLS + c];
    if (v >= level) {
      const k = v > prev ? (level - prev) / (v - prev) : 0;
      return (r - 0.5 + k) / GEO_ROWS;
    }
    prev = v;
  }
  return 1 - 0.5 / GEO_ROWS;
}

/** 段の範囲 [lo, hi] の内へ、本人の今いる x の列で y を寄せる（以前の clamp(y, lo, hi) を地形の段で） */
export function clampToLevels(x: number, y: number, lo: number, hi: number): number {
  const L = terrainLevelAt(x, y);
  if (L < lo) return yAtLevel(x, lo);
  if (L > hi) return yAtLevel(x, hi);
  return y;
}

/** 帯域の升の数（面積の比を外から読む） */
export function bandAreas(g: Geography): Record<BandId, number> {
  const out = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 } as Record<BandId, number>;
  for (let i = 0; i < CELLS; i++) out[g.band[i] as BandId]++;
  return out;
}

/** 本人の今いる x の列で、帯域 band の升の y の中ほど（なければ段の範囲の中ほどの y） */
export function bandMidY(x: number, band: BandId): number {
  const g = activeGeography();
  const c = Math.max(0, Math.min(GEO_COLS - 1, Math.floor(x * GEO_COLS)));
  let sum = 0;
  let n = 0;
  for (let r = 0; r < GEO_ROWS; r++)
    if (g.band[r * GEO_COLS + c] === band) {
      sum += r + 0.5;
      n++;
    }
  if (n > 0) return sum / n / GEO_ROWS;
  const [lo, hi] = BAND_DEFINITIONS[band].level;
  return yAtLevel(x, (lo + Math.min(1, hi)) / 2);
}

/** x の範囲 [x0, x1] の中で、帯域 bands のどれかの場所を、乱数 u・v（0〜1）から決める（決まらなければ段の範囲の中ほど） */
export function pointInBands(bands: readonly BandId[], u: number, v: number, x0 = 0.04, x1 = 0.96): { x: number; y: number } {
  const g = activeGeography();
  const x = x0 + (x1 - x0) * u;
  const c = Math.max(0, Math.min(GEO_COLS - 1, Math.floor(x * GEO_COLS)));
  const rows: number[] = [];
  for (let r = 0; r < GEO_ROWS; r++) if (bands.includes(g.band[r * GEO_COLS + c] as BandId)) rows.push(r);
  if (rows.length === 0) return { x, y: bandMidY(x, bands[0]) };
  const r = rows[Math.min(rows.length - 1, Math.floor(v * rows.length))];
  return { x, y: (r + 0.5) / GEO_ROWS };
}

/** 本人の今いる x の列で、帯域 bands のどれかの升のうち y に最も近い所の y（なければ y のまま） */
export function nearestYInBands(x: number, y: number, bands: readonly BandId[]): number {
  const g = activeGeography();
  const c = Math.max(0, Math.min(GEO_COLS - 1, Math.floor(x * GEO_COLS)));
  const r0 = Math.max(0, Math.min(GEO_ROWS - 1, Math.floor(y * GEO_ROWS)));
  for (let d = 0; d < GEO_ROWS; d++) {
    for (const r of d === 0 ? [r0] : [r0 - d, r0 + d]) {
      if (r < 0 || r >= GEO_ROWS) continue;
      if (bands.includes(g.band[r * GEO_COLS + c] as BandId)) return d === 0 ? y : (r + 0.5) / GEO_ROWS;
    }
  }
  return y;
}

/** 場所から手の届く帯域（境目の前後なら隣の帯域も。bandWeights と同じ幅） */
export function bandsNear(x: number, y: number): BandId[] {
  return Object.keys(bandWeights(x, y)).map((k) => Number(k) as BandId);
}

/** 場所 p の地形の段 */
export const levelOf = (p: { x: number; y: number }): number => terrainLevelAt(p.x, p.y);

/** 帯域の段の範囲の中ほど */
export function bandMidLevel(band: BandId): number {
  const [lo, hi] = BAND_DEFINITIONS[band].level;
  return (lo + Math.min(1, hi)) / 2;
}

/** 海の帯域（珊瑚棚・深淵海溝。以前の y > 0.68）にあるか */
export const inSeaBands = (p: { x: number; y: number }): boolean => bandAt(p.x, p.y) >= 5;
/** 山の帯域（結晶峰・霧樹林。以前の y < 0.28）にあるか */
export const inMountainBands = (p: { x: number; y: number }): boolean => bandAt(p.x, p.y) <= 2;
