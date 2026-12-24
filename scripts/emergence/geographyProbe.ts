/**
 * 測定のみ（src は書き換えない）。地理（models/Geography。2026-12-22 ユーザー指示）の地図の材料と、実走の居場所の分布を出す。
 *
 * 使い方: npx tsx scripts/emergence/geographyProbe.ts <seed=1000> <ticks=3000> <outDir=reports/geography>
 * 出すもの（outDir の下）：
 *   - geography-<seed>.png        升（192×288）ごとのバイオームの色・川・海岸線（2倍に拡大）
 *   - geography-<seed>-elevation.png  標高の濃淡（海は青、陸は高いほど明るい）・川
 *   - geography-<seed>.csv        升ごとの x, y, 標高(m), 地形の段, 海, 川, 海までの距離(m), 川までの距離(m), バイオーム
 *   - geography-<seed>.json       湾の数、川の本数・総延長、バイオームごとの面積比（変更前の y の帯との比較）、
 *                                 同じシードでの再現の確認、実走の種ごとの人口と居場所（バイオーム・海/陸・川べり・地形の段）
 * 実走の条件は他の測定（voiceCueDirectionProbe など）と同じ：三機構すべて有効、METER_COMPARE on
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { writeFileSync as writeFileSyncRaw, mkdirSync as mkdirSyncRaw } from 'node:fs';
// @ts-ignore 同上
import { deflateSync as deflateSyncRaw } from 'node:zlib';
const writeFileSync = writeFileSyncRaw as (f: string, d: string | Uint8Array) => void;
const mkdirSync = mkdirSyncRaw as (d: string, o: { recursive: boolean }) => void;
const deflateSync = deflateSyncRaw as (b: Uint8Array) => Uint8Array;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { setMeterCompare } from '../../src/engine/MeterScope';
import { BANDS, BAND_DEFINITIONS, type BandId } from '../../src/data/biomes';
import {
  GEO_COLS, GEO_ROWS, bandAreas, bandAt, generateGeography, isRiverAt, isSeaAt, riverDistanceAt, terrainLevelAt, type Geography,
} from '../../src/models/Geography';
import { createInitialWorldState } from '../../src/models/WorldState';
import { WORLD_SCALE } from '../../src/data/worldScale';
import { stepBeat } from '../timescale/clock';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const ticks = Number(process.argv[3] ?? 3000);
const outDir = process.argv[4] ?? 'reports/geography';
mkdirSync(outDir, { recursive: true });

const CELLS = GEO_COLS * GEO_ROWS;
const CELL_W = WORLD_SCALE.sizeM / GEO_COLS;

/* ─────────── 画像（PNG を手で組む） ─────────── */

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(b: Uint8Array): number {
  let c = 0xffffffff;
  for (const v of b) c = CRC[(c ^ v) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
function png(w: number, h: number, rgb: (x: number, y: number) => [number, number, number]): Uint8Array {
  const raw = new Uint8Array((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const [r, g, b] = rgb(x, y);
      const o = y * (w * 3 + 1) + 1 + x * 3;
      raw[o] = r;
      raw[o + 1] = g;
      raw[o + 2] = b;
    }
  }
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, w);
  dv.setUint32(4, h);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', new Uint8Array(0))];
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

const BAND_RGB: Record<BandId, [number, number, number]> = {
  1: [205, 200, 190], 2: [70, 120, 80], 3: [160, 190, 110], 4: [200, 180, 120], 5: [80, 160, 200], 6: [20, 50, 110],
};

/* ─────────── 地図の数字 ─────────── */

function hashGeo(g: Geography): string {
  let h = 2166136261;
  const mix = (v: number): void => {
    h = Math.imul(h ^ v, 16777619) >>> 0;
  };
  for (let i = 0; i < CELLS; i++) {
    mix(Math.round(g.elevation[i] * 1000));
    mix(g.band[i]);
    mix(g.river[i]);
  }
  return h.toString(16);
}

/** 海岸線（列ごとに北から見て最初の海の升の y）から湾を数える：海岸線を5列でならし、北へ食い込んだ谷（局所の最小）のうち、両側の山（岬）から BAY_DEPTH 以上深いもの */
const BAY_DEPTH = 0.02;
function bays(g: Geography): { count: number; list: { x: number; coastY: number; depthM: number }[]; coast: number[] } {
  const coast: number[] = [];
  for (let c = 0; c < GEO_COLS; c++) {
    let y = 1;
    for (let r = 0; r < GEO_ROWS; r++)
      if (g.sea[r * GEO_COLS + c]) {
        y = r / GEO_ROWS;
        break;
      }
    coast.push(y);
  }
  const sm = coast.map((_, c) => {
    let s = 0;
    let n = 0;
    for (let k = -2; k <= 2; k++) if (c + k >= 0 && c + k < GEO_COLS) (s += coast[c + k]), n++;
    return s / n;
  });
  // 谷（局所の最小）を並べ、間の山が BAY_DEPTH に届かない隣どうしは一つの湾にまとめる（深いほうを残す）
  const mins: number[] = [];
  for (let c = 1; c < GEO_COLS - 1; c++) if (sm[c] < sm[c - 1] - 1e-12 || (sm[c] <= sm[c - 1] && sm[c] < sm[c + 1])) if (sm[c] <= sm[c + 1]) mins.push(c);
  const merged: number[] = [];
  for (const c of mins) {
    const prev = merged[merged.length - 1];
    if (prev !== undefined) {
      let hump = -Infinity;
      for (let k = prev; k <= c; k++) hump = Math.max(hump, sm[k]);
      if (hump - Math.max(sm[prev], sm[c]) < BAY_DEPTH) {
        if (sm[c] < sm[prev]) merged[merged.length - 1] = c;
        continue;
      }
    }
    merged.push(c);
  }
  const list: { x: number; coastY: number; depthM: number }[] = [];
  for (const c of merged) {
    // 岬：谷から左右へ、谷より浅い所が続く間の最も浅い所（海岸線の y が最も小さい＝北）ではなく、海が最も南へ退いた所（y が最大）
    let lPeak = sm[c];
    for (let k = c - 1; k >= 0; k--) lPeak = Math.max(lPeak, sm[k]);
    let rPeak = sm[c];
    for (let k = c + 1; k < GEO_COLS; k++) rPeak = Math.max(rPeak, sm[k]);
    // 左右の隣の谷までの間に限る
    const i = merged.indexOf(c);
    const lo = i > 0 ? merged[i - 1] : 0;
    const hi = i < merged.length - 1 ? merged[i + 1] : GEO_COLS - 1;
    lPeak = sm[c];
    for (let k = c - 1; k >= lo; k--) lPeak = Math.max(lPeak, sm[k]);
    rPeak = sm[c];
    for (let k = c + 1; k <= hi; k++) rPeak = Math.max(rPeak, sm[k]);
    const depth = Math.min(lPeak, rPeak) - sm[c];
    if (depth >= BAY_DEPTH) list.push({ x: Math.round(((c + 0.5) / GEO_COLS) * 1000) / 1000, coastY: Math.round(sm[c] * 1000) / 1000, depthM: Math.round(depth * WORLD_SCALE.sizeM) });
  }
  return { count: list.length, list, coast };
}

/** 変更前の帯域の決め方（y の範囲）で同じ升を数えた面積（比較のためだけ。src では使わない） */
function oldBandAreas(): Record<BandId, number> {
  const out = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 } as Record<BandId, number>;
  for (let r = 0; r < GEO_ROWS; r++) {
    const y = (r + 0.5) / GEO_ROWS;
    let b: BandId = 6;
    for (const k of BANDS) if (y < BAND_DEFINITIONS[k].level[1]) {
      b = k;
      break;
    }
    out[b] += GEO_COLS;
  }
  return out;
}

const g = generateGeography(seed);
const g2 = generateGeography(seed);
const gOther = generateGeography(seed + 1);
const bay = bays(g);
const areas = bandAreas(g);
const oldAreas = oldBandAreas();
const share = (a: Record<BandId, number>): Record<string, number> => Object.fromEntries(BANDS.map((b) => [b, Math.round((a[b] / CELLS) * 10000) / 10000]));
let riverCells = 0;
let seaCells = 0;
for (let i = 0; i < CELLS; i++) {
  riverCells += g.river[i];
  seaCells += g.sea[i];
}

// 世界の状態を二度作り、地面の高さが同じか（同じシードで同じ地図）
const hashHeights = (h: number[]): string => {
  let x = 2166136261;
  for (const v of h) x = Math.imul(x ^ Math.round(v * 1000), 16777619) >>> 0;
  return x.toString(16);
};
const s1 = createInitialWorldState(seed);
const s2 = createInitialWorldState(seed);
const heightsSame = hashHeights(s1.space.terrain.height) === hashHeights(s2.space.terrain.height);

// 画像
const S = 2;
writeFileSync(`${outDir}/geography-${seed}.png`, png(GEO_COLS * S, GEO_ROWS * S, (x, y) => {
  const i = Math.floor(y / S) * GEO_COLS + Math.floor(x / S);
  if (g.river[i]) return [30, 90, 230];
  return BAND_RGB[g.band[i] as BandId];
}));
writeFileSync(`${outDir}/geography-${seed}-elevation.png`, png(GEO_COLS * S, GEO_ROWS * S, (x, y) => {
  const i = Math.floor(y / S) * GEO_COLS + Math.floor(x / S);
  const e = g.elevation[i];
  if (g.river[i]) return [30, 90, 230];
  if (g.sea[i]) {
    const d = Math.min(1, Math.sqrt(-e / 600));
    return [Math.round(60 - 50 * d), Math.round(140 - 110 * d), Math.round(220 - 120 * d)];
  }
  const v = Math.min(1, Math.sqrt(Math.max(0, e) / 700));
  return [Math.round(90 + 160 * v), Math.round(120 + 120 * v), Math.round(70 + 170 * v)];
}));
// CSV（升ごと）
const lines = ['x,y,elevation_m,terrain_level,sea,river,sea_dist_m,river_dist_m,band'];
for (let r = 0; r < GEO_ROWS; r++)
  for (let c = 0; c < GEO_COLS; c++) {
    const i = r * GEO_COLS + c;
    lines.push([((c + 0.5) / GEO_COLS).toFixed(4), ((r + 0.5) / GEO_ROWS).toFixed(4), g.elevation[i].toFixed(2), g.level[i].toFixed(4), g.sea[i], g.river[i], Number.isFinite(g.seaDistM[i]) ? g.seaDistM[i].toFixed(0) : '', Number.isFinite(g.riverDistM[i]) ? g.riverDistM[i].toFixed(0) : '', g.band[i]].join(','));
  }
writeFileSync(`${outDir}/geography-${seed}.csv`, lines.join('\n') + '\n');

/* ─────────── 実走：種ごとの人口と居場所 ─────────── */

setMeterCompare(true);
setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
type Place = Record<string, number>;
const where: Record<string, Place> = {};
const add = (sp: string, k: string): void => {
  const p = (where[sp] ??= {});
  p[k] = (p[k] ?? 0) + 1;
};
const samples: { tick: number; pop: Record<string, number> }[] = [];
const t0 = Date.now();
let error: string | null = null;
try {
  for (let t = 1; t <= ticks; t++) {
    stepBeat(engine);
    const st = engine.getState();
    if (t % 10 === 0) {
      for (const a of st.agents) {
        const sp = a.species;
        add(sp, `帯${bandAt(a.x, a.y)}`);
        add(sp, isSeaAt(a.x, a.y) ? '海の升' : '陸の升');
        if (isRiverAt(a.x, a.y)) add(sp, '川の升');
        else if (riverDistanceAt(a.x, a.y) <= 100) add(sp, '川から100m以内');
        const L = terrainLevelAt(a.x, a.y);
        add(sp, `段${(Math.floor(L * 10) / 10).toFixed(1)}`);
        add(sp, '延べ');
      }
    }
    if (t % 500 === 0) {
      const pop: Record<string, number> = { human: 0, highlander: 0, abyssal: 0 };
      for (const a of st.agents) pop[a.species]++;
      samples.push({ tick: t, pop });
    }
  }
} catch (e) {
  error = e instanceof Error ? `${e.message}\n${e.stack}` : String(e);
}
const st = engine.getState();

const out = {
  seed,
  ticks,
  error,
  seconds: Math.round((Date.now() - t0) / 1000),
  grid: { cols: GEO_COLS, rows: GEO_ROWS, cellM: [Math.round(CELL_W * 10) / 10, Math.round((WORLD_SCALE.sizeM / GEO_ROWS) * 10) / 10] },
  reproduce: { sameSeedSameMap: hashGeo(g) === hashGeo(g2), hash: hashGeo(g), otherSeedHash: hashGeo(gOther), otherSeedDiffers: hashGeo(g) !== hashGeo(gOther), worldHeightsSame: heightsSame },
  bays: { count: bay.count, minDepth: BAY_DEPTH, list: bay.list },
  rivers: {
    count: g.rivers.length,
    toSea: g.rivers.filter((r) => r.toSea).length,
    tributaries: g.rivers.filter((r) => !r.toSea).length,
    totalLengthM: Math.round(g.rivers.reduce((s, r) => s + r.lengthM, 0)),
    eachLengthM: g.rivers.map((r) => Math.round(r.lengthM)),
    riverCells,
  },
  sea: { cells: seaCells, share: Math.round((seaCells / CELLS) * 10000) / 10000 },
  bandShareNow: share(areas),
  bandShareBefore: share(oldAreas),
  population: samples,
  finalPopulation: { human: st.agents.filter((a) => a.species === 'human').length, highlander: st.agents.filter((a) => a.species === 'highlander').length, abyssal: st.agents.filter((a) => a.species === 'abyssal').length },
  whereEvery10Ticks: where,
};
writeFileSync(`${outDir}/geography-${seed}.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ ...out, whereEvery10Ticks: undefined, bays: { count: bay.count, list: bay.list } }, null, 1));
console.log(JSON.stringify(where));
