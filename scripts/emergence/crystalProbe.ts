/**
 * 測定のみ（src は書き換えない）。大結晶（最も深い場所に置く。2026-12-22 ユーザー判断）の地図の材料と、実走の居場所・場の分布を出す。
 * 変更前のコード（大結晶の場の偏りがない 1c17649）でも同じ形で回るように、大結晶の置き場はこのスクリプトの中でも
 * 地形の標高から同じ規則で求める（src に Geography.crystal があれば一致を確かめる）。
 *
 * 使い方: npx tsx scripts/emergence/crystalProbe.ts <seed=1000> <ticks=3000> <outDir=reports/crystal> <tag=now>
 * 出すもの（outDir の下）：
 *   - crystal-<seed>-<tag>.json   大結晶の置き場・最も深い点の確認・粗い層の升ごとの霧／流れの平均・大結晶の効き・
 *                                 実走の種ごとの人口・居場所（大結晶からの距離・東西）・深海結晶から浮かんだ潮珀の x
 *   - crystal-<seed>-<tag>-field.csv  粗い層の升ごと：列, 行, x, y, 帯域の多い方, 大結晶の効き, 霧の平均, 流れ x の平均, 流れ y の平均, 居場所の延べ（種ごと）
 *   - crystal-<seed>-<tag>-mist.png   霧の平均（明るいほど濃い）。大結晶の升は赤い枠
 * 実走の条件は他の測定と同じ：三機構すべて有効、METER_COMPARE on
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
import { GEO_COLS, GEO_ROWS, bandAt, generateGeography } from '../../src/models/Geography';
import { COARSE_CELLS, COARSE_COLS, COARSE_ROWS, coarseIndex } from '../../src/models/SpaceTypes';
import { WORLD_SCALE } from '../../src/data/worldScale';
import * as CoarseFieldModule from '../../src/engine/space/CoarseField';
import { stepBeat } from '../timescale/clock';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const ticks = Number(process.argv[3] ?? 3000);
const outDir = process.argv[4] ?? 'reports/crystal';
const tag = process.argv[5] ?? 'now';
mkdirSync(outDir, { recursive: true });

const CELLS = GEO_COLS * GEO_ROWS;
const CELL_W = WORLD_SCALE.sizeM / GEO_COLS;
const CELL_H = WORLD_SCALE.sizeM / GEO_ROWS;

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

/* ─────────── 大結晶の置き場（地形の標高が最小の点。src と同じ規則をここでも求める） ─────────── */

const g = generateGeography(seed);
let minElev = Infinity;
for (let i = 0; i < CELLS; i++) if (g.elevation[i] < minElev) minElev = g.elevation[i];
const tied: number[] = [];
for (let i = 0; i < CELLS; i++) if (g.elevation[i] === minElev) tied.push(i);
// 最小より高い升からの距離（8方向。升の中心どうしの直線距離の最小。総当たり）
const shallowerCells: number[] = [];
for (let i = 0; i < CELLS; i++) if (g.elevation[i] !== minElev) shallowerCells.push(i);
const cx = (i: number): number => (i % GEO_COLS) * CELL_W;
const cy = (i: number): number => Math.floor(i / GEO_COLS) * CELL_H;
let bestCell = -1;
let bestD = -1;
// 大結晶の近く（最小の升）だけを総当たりで測る。最小より高い升は、最小の升の行の帯の周りに絞る
const tiedRows = tied.map((i) => Math.floor(i / GEO_COLS));
const rLo = Math.max(0, Math.min(...tiedRows) - 40);
const near = shallowerCells.filter((j) => Math.floor(j / GEO_COLS) >= rLo);
for (const i of tied) {
  let d = Infinity;
  for (const j of near) {
    const v = Math.hypot(cx(i) - cx(j), cy(i) - cy(j));
    if (v < d) d = v;
  }
  if (d > bestD + 1e-6) {
    bestD = d;
    bestCell = i;
  }
}
const crystalX = ((bestCell % GEO_COLS) + 0.5) / GEO_COLS;
const crystalY = (Math.floor(bestCell / GEO_COLS) + 0.5) / GEO_ROWS;
const srcCrystal = (g as unknown as { crystal?: { cell: number; x: number; y: number; elevationM: number; tiedCells: number; shallowerDistM: number } }).crystal ?? null;
const crystalCoarse = coarseIndex(crystalX, crystalY);

/* ─────────── 大結晶の効き（src にあれば） ─────────── */

const cfm = CoarseFieldModule as unknown as { crystalFieldFor?: (s: number) => { pull: Float32Array; iterations: number; cell: number } };
const crystalField = cfm.crystalFieldFor ? cfm.crystalFieldFor(seed) : null;

/* ─────────── 実走 ─────────── */

setMeterCompare(true);
setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const st0 = engine.getState() as unknown as { greatCrystal: { x: number; y: number } };
const greatCrystalState = { x: st0.greatCrystal.x, y: st0.greatCrystal.y };

const mistSum = new Float64Array(COARSE_CELLS);
const wxSum = new Float64Array(COARSE_CELLS);
const wySum = new Float64Array(COARSE_CELLS);
let fieldSamples = 0;
const SPECIES = ['human', 'highlander', 'abyssal'] as const;
const occ: Record<string, Float64Array> = { human: new Float64Array(COARSE_CELLS), highlander: new Float64Array(COARSE_CELLS), abyssal: new Float64Array(COARSE_CELLS) };
type Tally = Record<string, number>;
const where: Record<string, Tally> = {};
const add = (sp: string, k: string, v = 1): void => {
  const p = (where[sp] ??= {});
  p[k] = (p[k] ?? 0) + v;
};
const DIST_BINS = [400, 800, 1600, 3200];
const distLabel = (m: number): string => {
  for (let k = 0; k < DIST_BINS.length; k++) if (m < DIST_BINS[k]) return `距離<${DIST_BINS[k]}m`;
  return `距離≥${DIST_BINS[DIST_BINS.length - 1]}m`;
};
const crystalRow = Math.floor(crystalCoarse / COARSE_COLS);
const crystalCol = crystalCoarse % COARSE_COLS;
const seenNodes = new Set<object>();
const risen: { tick: number; x: number; y: number }[] = [];
const samples: { tick: number; pop: Record<string, number>; amberNodes: number }[] = [];
const amberSnap: Tally = {};
// 粗い升ごとの潮珀の結節（10 ティックごとの写しの延べ）：数と値（value）。深海結晶からの分（origin crystal）は別にも数える
const amberCount = new Float64Array(COARSE_CELLS);
const amberValue = new Float64Array(COARSE_CELLS);
const amberCrystalCount = new Float64Array(COARSE_CELLS);
const amberCrystalValue = new Float64Array(COARSE_CELLS);
let amberSamples = 0;
const t0 = Date.now();
let error: string | null = null;
try {
  const st = engine.getState();
  for (const n of st.shiohakuNodes) seenNodes.add(n);
  for (let t = 1; t <= ticks; t++) {
    stepBeat(engine);
    const s = engine.getState();
    const f = s.space.field;
    for (let i = 0; i < COARSE_CELLS; i++) {
      mistSum[i] += f.mist[i];
      wxSum[i] += f.windX[i];
      wySum[i] += f.windY[i];
    }
    fieldSamples++;
    for (const n of s.shiohakuNodes) {
      if (seenNodes.has(n)) continue;
      seenNodes.add(n);
      if (n.origin === 'crystal') risen.push({ tick: t, x: n.x, y: n.y });
    }
    if (t % 10 === 0) {
      for (const a of s.agents) {
        const sp = a.species;
        const dm = Math.hypot((a.x - crystalX) * WORLD_SCALE.sizeM, (a.y - crystalY) * WORLD_SCALE.sizeM);
        add(sp, '延べ');
        add(sp, distLabel(dm));
        const ci = coarseIndex(a.x, a.y);
        occ[sp][ci]++;
        const r = Math.floor(ci / COARSE_COLS);
        const c = ci % COARSE_COLS;
        if (ci === crystalCoarse) add(sp, '大結晶の升');
        else if (Math.abs(r - crystalRow) <= 1 && Math.abs(c - crystalCol) <= 1) add(sp, '大結晶の升の隣（8升）');
        add(sp, a.x < crystalX ? '西（x<大結晶）' : '東（x≥大結晶）');
        const b = bandAt(a.x, a.y);
        if (b === 6) add(sp, a.x < crystalX ? '帯6の西' : '帯6の東');
        add(sp, '霧の延べ（本人の升）', f.mist[ci]);
        add(sp, `霧の延べ（本人の升）:${distLabel(dm)}`, f.mist[ci]);
        add(sp, `${distLabel(dm)}:件`);
        add(sp, '|x−大結晶のx| の延べ', Math.abs(a.x - crystalX));
      }
      amberSamples++;
      for (const n of s.shiohakuNodes) {
        const ni = coarseIndex(n.x, n.y);
        amberCount[ni]++;
        amberValue[ni] += n.value;
        if (n.origin === 'crystal') {
          amberCrystalCount[ni]++;
          amberCrystalValue[ni] += n.value;
        }
        const dm = Math.hypot((n.x - crystalX) * WORLD_SCALE.sizeM, (n.y - crystalY) * WORLD_SCALE.sizeM);
        amberSnap[distLabel(dm)] = (amberSnap[distLabel(dm)] ?? 0) + 1;
        amberSnap[n.x < crystalX ? '西' : '東'] = (amberSnap[n.x < crystalX ? '西' : '東'] ?? 0) + 1;
        amberSnap['延べ'] = (amberSnap['延べ'] ?? 0) + 1;
      }
    }
    if (t % 500 === 0) {
      const pop: Record<string, number> = { human: 0, highlander: 0, abyssal: 0 };
      for (const a of s.agents) pop[a.species]++;
      samples.push({ tick: t, pop, amberNodes: s.shiohakuNodes.length });
    }
  }
} catch (e) {
  error = e instanceof Error ? `${e.message}\n${e.stack}` : String(e);
}
const st = engine.getState();

const mistAvg = Array.from(mistSum, (v) => v / Math.max(1, fieldSamples));
const wxAvg = Array.from(wxSum, (v) => v / Math.max(1, fieldSamples));
const wyAvg = Array.from(wySum, (v) => v / Math.max(1, fieldSamples));
const risenBins = new Array<number>(10).fill(0);
for (const p of risen) risenBins[Math.min(9, Math.floor(((p.x - 0.15) / 0.7) * 10))]++;
const majorBand = (i: number): number => {
  const c = ((i % COARSE_COLS) + 0.5) / COARSE_COLS;
  const r = (Math.floor(i / COARSE_COLS) + 0.5) / COARSE_ROWS;
  return bandAt(c, r);
};

const out = {
  seed,
  ticks,
  tag,
  error,
  seconds: Math.round((Date.now() - t0) / 1000),
  crystal: {
    x: crystalX,
    y: crystalY,
    cell: bestCell,
    col: bestCell % GEO_COLS,
    row: Math.floor(bestCell / GEO_COLS),
    elevationM: g.elevation[bestCell],
    mapMinElevationM: minElev,
    isMinimum: g.elevation[bestCell] === minElev,
    tiedCells: tied.length,
    shallowerDistM: Math.round(bestD),
    coarseCell: crystalCoarse,
    coarseColRow: [crystalCol, crystalRow],
    src: srcCrystal,
    srcMatches: srcCrystal ? srcCrystal.cell === bestCell : null,
    greatCrystalState,
    greatCrystalStateMatches: Math.abs(greatCrystalState.x - crystalX) < 1e-12 && Math.abs(greatCrystalState.y - crystalY) < 1e-12,
  },
  crystalField: crystalField ? { iterations: crystalField.iterations, cell: crystalField.cell, pull: Array.from(crystalField.pull) } : null,
  field: { samples: fieldSamples, mistAvg, windXAvg: wxAvg, windYAvg: wyAvg },
  population: samples,
  finalPopulation: { human: st.agents.filter((a) => a.species === 'human').length, highlander: st.agents.filter((a) => a.species === 'highlander').length, abyssal: st.agents.filter((a) => a.species === 'abyssal').length },
  whereEvery10Ticks: where,
  occupancyByCoarseCell: occ ? Object.fromEntries(SPECIES.map((sp) => [sp, Array.from(occ[sp])])) : null,
  amber: {
    risenFromCrystal: risen.length,
    risenXBins_0p15to0p85_10: risenBins,
    risenWest: risen.filter((p) => p.x < crystalX).length,
    risenEast: risen.filter((p) => p.x >= crystalX).length,
    risenMeanAbsDx: risen.length ? risen.reduce((s, p) => s + Math.abs(p.x - crystalX), 0) / risen.length : null,
    nodesEvery10Ticks: amberSnap,
    byCoarseCell: { samples: amberSamples, count: Array.from(amberCount), value: Array.from(amberValue), crystalCount: Array.from(amberCrystalCount), crystalValue: Array.from(amberCrystalValue) },
    risen,
    finalNodes: st.shiohakuNodes.length,
  },
};
writeFileSync(`${outDir}/crystal-${seed}-${tag}.json`, JSON.stringify(out));

const lines = ['col,row,x,y,band,crystal_pull,mist_avg,flow_x_avg,flow_y_avg,occ_human,occ_highlander,occ_abyssal'];
for (let i = 0; i < COARSE_CELLS; i++) {
  const c = i % COARSE_COLS;
  const r = Math.floor(i / COARSE_COLS);
  lines.push([c, r, ((c + 0.5) / COARSE_COLS).toFixed(4), ((r + 0.5) / COARSE_ROWS).toFixed(4), majorBand(i), crystalField ? crystalField.pull[i].toExponential(4) : '', mistAvg[i].toFixed(5), wxAvg[i].toFixed(5), wyAvg[i].toFixed(5), occ.human[i], occ.highlander[i], occ.abyssal[i]].join(','));
}
writeFileSync(`${outDir}/crystal-${seed}-${tag}-field.csv`, lines.join('\n') + '\n');

const S = 16;
writeFileSync(
  `${outDir}/crystal-${seed}-${tag}-mist.png`,
  png(COARSE_COLS * S, COARSE_ROWS * S, (px, py) => {
    const c = Math.floor(px / S);
    const r = Math.floor(py / S);
    const i = r * COARSE_COLS + c;
    const edge = px % S === 0 || py % S === 0 || px % S === S - 1 || py % S === S - 1;
    if (i === crystalCoarse && edge) return [230, 30, 30];
    const v = Math.max(0, Math.min(1, mistAvg[i]));
    return [Math.round(30 + 220 * v), Math.round(30 + 220 * v), Math.round(50 + 205 * v)];
  })
);
console.log(JSON.stringify({ ...out, amber: { ...out.amber, byCoarseCell: undefined, risen: undefined }, crystalField: crystalField ? { iterations: crystalField.iterations, cell: crystalField.cell } : null, field: undefined, occupancyByCoarseCell: undefined }, null, 1));
