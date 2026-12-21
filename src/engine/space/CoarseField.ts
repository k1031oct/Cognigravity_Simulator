/**
 * 粗い層：世界全体の霧・風・熱（DATA_FLOW.md 7章）
 *
 * 升ごとに、その升の帯域（地形から引く。models/Geography）の流体（data/spaceMedia）の性質で外の力（霧律・昼夜・ゆっくり変わる天気）へ寄り、隣の升と混ざる。
 * 風は昼に斜面を上り夜に下る流れと、横のゆっくりした天気の揺れからなり、霧を風下へ運ぶ。乱数は使わない。
 */

import type { EnvClocks } from '../../models/types';
import { COARSE_CELLS, COARSE_COLS, COARSE_ROWS, coarseIndex, spaceHash, type CoarseField, type SpaceState } from '../../models/SpaceTypes';
import { type BandId } from '../../data/biomes';
import { geographyFor, GEO_COLS, GEO_ROWS } from '../../models/Geography';
import { SPACE_MEDIA, type MediumDefinition } from '../../data/spaceMedia';
import { clamp } from '../../utils/math';

type MediumRow = Omit<MediumDefinition, 'label' | 'drag'>;

/**
 * 升ごとの流体：升の中の地形から引いた帯域（Geography の升）の割合で、帯域ごとの流体を混ぜる（帯域の境目の升では両方が混ざる）。
 * 地形はシードで決まるので、シードごとに一度だけ作る
 */
let mediaSeed: number | null = null;
let CELL_MEDIA: MediumRow[] = [];
function cellMedia(seed: number): MediumRow[] {
  if (mediaSeed === seed) return CELL_MEDIA;
  const g = geographyFor(seed);
  const sub = GEO_COLS / COARSE_COLS;
  const subR = GEO_ROWS / COARSE_ROWS;
  CELL_MEDIA = Array.from({ length: COARSE_CELLS }, (_, i) => {
    const c0 = (i % COARSE_COLS) * sub;
    const r0 = Math.floor(i / COARSE_COLS) * subR;
    const count: Partial<Record<BandId, number>> = {};
    for (let r = r0; r < r0 + subR; r++)
      for (let c = c0; c < c0 + sub; c++) {
        const b = g.band[r * GEO_COLS + c] as BandId;
        count[b] = (count[b] ?? 0) + 1;
      }
    const out: MediumRow = { mobility: 0, windGain: 0, mistGain: 0, mistRate: 0, mixing: 0, heatSwing: 0, heatRate: 0 };
    for (const k of Object.keys(count)) {
      const m = SPACE_MEDIA[Number(k) as BandId];
      const s = (count[Number(k) as BandId] ?? 0) / (sub * subR);
      for (const f of Object.keys(out) as (keyof MediumRow)[]) out[f] += m[f] * s;
    }
    return out;
  });
  mediaSeed = seed;
  return CELL_MEDIA;
}

/* ─────────────── 大結晶による場の偏り（2026-12-22 ユーザー判断） ─────────────── */

/**
 * 昼夜の斜面の流れの強さ（下の stepCoarseField の「昼は海から山へ、夜は山から海へ」の 0.22。
 * 大結晶へ向かう流れの強さもこの値で読む）
 */
const SLOPE_FLOW = 0.22;
/** 大結晶の場を解く時の収束の幅と、繰り返しの上限 */
const CRYSTAL_EPS = 1e-9;
const CRYSTAL_MAX_ITER = 5000;

export interface CrystalField {
  seed: number;
  /** 大結晶の置き場（地形の標高が最小の点）と、その粗い層の升 */
  x: number;
  y: number;
  cell: number;
  /**
   * 升ごとの大結晶の効き（0〜1。大結晶の升で 1）。
   * 霧の場の広がり方そのもの（升ごとの流体の mixing で隣と混ざり、mistRate で外の力へ戻る）の定常の形：
   * 大結晶の升を 1 に保って k ← k + mixing·(隣の平均 − k) − mistRate·k を収まるまで繰り返した値。
   * 届く範囲は新しく置かず、流体の値（data/spaceMedia）から決まる
   */
  pull: Float32Array;
  /** 升の中心から大結晶へ向かう向き（単位。大結晶の升では 0） */
  towardX: Float32Array;
  towardY: Float32Array;
  /** 収まるまでの繰り返しの回数 */
  iterations: number;
}

let crystalSeed: number | null = null;
let CRYSTAL: CrystalField | null = null;

/** シードの大結晶の場（地形と流体だけから決まる。シードごとに一度だけ作る） */
export function crystalFieldFor(seed: number): CrystalField {
  if (crystalSeed === seed && CRYSTAL) return CRYSTAL;
  const g = geographyFor(seed);
  const media = cellMedia(seed);
  const { x, y } = g.crystal;
  const cell = coarseIndex(x, y);
  let k = new Float64Array(COARSE_CELLS);
  k[cell] = 1;
  let iterations = 0;
  for (; iterations < CRYSTAL_MAX_ITER; iterations++) {
    const next = new Float64Array(COARSE_CELLS);
    let change = 0;
    for (let r = 0; r < COARSE_ROWS; r++)
      for (let c = 0; c < COARSE_COLS; c++) {
        const i = r * COARSE_COLS + c;
        if (i === cell) {
          next[i] = 1;
          continue;
        }
        const m = media[i];
        const v = k[i] + m.mixing * (neighborMean64(k, r, c) - k[i]) - m.mistRate * k[i];
        next[i] = Math.max(0, v);
        change = Math.max(change, Math.abs(next[i] - k[i]));
      }
    k = next;
    if (change < CRYSTAL_EPS) break;
  }
  const pull = Float32Array.from(k);
  const towardX = new Float32Array(COARSE_CELLS);
  const towardY = new Float32Array(COARSE_CELLS);
  for (let i = 0; i < COARSE_CELLS; i++) {
    if (i === cell) continue;
    const cx = ((i % COARSE_COLS) + 0.5) / COARSE_COLS;
    const cy = (Math.floor(i / COARSE_COLS) + 0.5) / COARSE_ROWS;
    const d = Math.hypot(x - cx, y - cy);
    if (d > 0) {
      towardX[i] = (x - cx) / d;
      towardY[i] = (y - cy) / d;
    }
  }
  CRYSTAL = { seed, x, y, cell, pull, towardX, towardY, iterations };
  crystalSeed = seed;
  return CRYSTAL;
}

function neighborMean64(v: Float64Array, r: number, c: number): number {
  const i = r * COARSE_COLS + c;
  const l = c > 0 ? v[i - 1] : v[i];
  const rr = c < COARSE_COLS - 1 ? v[i + 1] : v[i];
  const u = r > 0 ? v[i - COARSE_COLS] : v[i];
  const d = r < COARSE_ROWS - 1 ? v[i + COARSE_COLS] : v[i];
  return (l + rr + u + d) / 4;
}

/** 深海結晶から潮珀が浮かぶ x の範囲と、浮かぶ段の中ほど（FateAndMortalityProcessor の 0.15〜0.85・段 0.69〜0.78） */
export const AMBER_RISE_X: readonly [number, number] = [0.15, 0.85];
const AMBER_RISE_MID_LEVEL = (0.69 + 0.78) / 2;
let amberSeed: number | null = null;
let AMBER_CDF: { xs: number[]; cdf: number[] } | null = null;

/**
 * 深海結晶から浮かぶ潮珀の x を、0〜1 の乱数 u から決める。
 * 浮かぶ所の重みは「1（以前の一様）＋ その所（x の列の浮かぶ段の中ほど）の大結晶の効き」。
 * 効きがどこも 0 なら以前と同じ x（0.15 + 0.7·u）になる。乱数の引く数は以前と同じ1つ
 */
export function amberRiseX(seed: number, u: number, levelY: (x: number, level: number) => number): number {
  if (amberSeed !== seed || !AMBER_CDF) {
    const [x0, x1] = AMBER_RISE_X;
    const n = GEO_COLS;
    const xs: number[] = [];
    const cdf: number[] = [0];
    for (let j = 0; j <= n; j++) xs.push(x0 + ((x1 - x0) * j) / n);
    for (let j = 0; j < n; j++) {
      const xm = (xs[j] + xs[j + 1]) / 2;
      const w = 1 + crystalPullAt(seed, xm, levelY(xm, AMBER_RISE_MID_LEVEL));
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

/** 場所での大結晶の効き（粗い層の升の値。0〜1） */
export function crystalPullAt(seed: number, x: number, y: number): number {
  return crystalFieldFor(seed).pull[coarseIndex(x, y)];
}

/** 昼か（曝露の夜と同じ区切り） */
const isNight = (p: number): boolean => p < 0.22 || p > 0.62;

/** 天気の揺れ（周期の違う波の重なり。−1〜1） */
function weather(seed: number, tick: number, lane: number): number {
  const ph = (k: number): number => spaceHash(seed ^ 0x77e1, k) * Math.PI * 2;
  return (
    0.5 * Math.sin((tick / 97) * Math.PI * 2 + ph(1) + lane * 0.5) +
    0.3 * Math.sin((tick / 171) * Math.PI * 2 + ph(2) - lane * 0.8) +
    0.2 * Math.sin((tick / 31) * Math.PI * 2 + ph(3) + lane * 1.7)
  );
}

export function stepCoarseField(space: SpaceState, env: EnvClocks, seed: number, tick: number): void {
  const f = space.field;
  const sun = isNight(env.rhythmProgress) ? -1 : 1;
  const mist = new Array<number>(COARSE_CELLS);
  const heat = new Array<number>(COARSE_CELLS);
  const lanes = Array.from({ length: COARSE_ROWS }, (_, r) => weather(seed, tick, r * 0.25));
  const gusts = Array.from({ length: COARSE_COLS }, (_, c) => weather(seed ^ 0x2b, tick, c * 0.4));
  const media = cellMedia(seed);
  const crystal = crystalFieldFor(seed);
  for (let r = 0; r < COARSE_ROWS; r++) {
    for (let c = 0; c < COARSE_COLS; c++) {
      const i = r * COARSE_COLS + c;
      const m = media[i];
      const calm = 1 - 0.6 * f.hollow[i];
      // 昼は海から山へ（y が減る向き）、夜は山から海へ吹く。横風は天気で変わる
      // 大結晶の周りでは、流れが大結晶（最も深い所）へ向かって寄る（強さは斜面の流れと同じ SLOPE_FLOW に、升の効きを掛ける）
      const k = crystal.pull[i];
      const tx = (0.55 * lanes[r] + SLOPE_FLOW * k * crystal.towardX[i]) * m.windGain * calm;
      const ty = (-SLOPE_FLOW * sun + 0.35 * gusts[c] + SLOPE_FLOW * k * crystal.towardY[i]) * m.windGain * calm;
      f.windX[i] += (tx - f.windX[i]) * m.mobility;
      f.windY[i] += (ty - f.windY[i]) * m.mobility;
      const wind = Math.hypot(f.windX[i], f.windY[i]);
      const base = clamp(env.mistLevel * m.mistGain * (0.75 + 0.5 * f.hollow[i]) * (1 - 0.4 * wind), 0, 1);
      // 大結晶の周りでは、霧の寄る先が霧の上限 1 へ、升の効きの割合だけ近づく（大結晶の升で 1）
      const target = base + (1 - base) * k;
      const here = f.mist[i];
      const around = neighborMean(f.mist, r, c);
      // 風上の升の霧が流れ込む
      const upC = clamp(c - Math.sign(f.windX[i]), 0, COARSE_COLS - 1);
      const upR = clamp(r - Math.sign(f.windY[i]), 0, COARSE_ROWS - 1);
      const carried = 0.15 * (Math.abs(f.windX[i]) * (f.mist[r * COARSE_COLS + upC] - here) + Math.abs(f.windY[i]) * (f.mist[upR * COARSE_COLS + c] - here));
      mist[i] = clamp(here + (target - here) * m.mistRate + (around - here) * m.mixing + carried, 0, 1);
      const h = f.heat[i];
      heat[i] = clamp(h + (sun * m.heatSwing - h) * m.heatRate + (neighborMean(f.heat, r, c) - h) * m.mixing, -1, 1);
    }
  }
  f.mist = mist;
  f.heat = heat;
}

function neighborMean(v: number[], r: number, c: number): number {
  const i = r * COARSE_COLS + c;
  const l = c > 0 ? v[i - 1] : v[i];
  const rr = c < COARSE_COLS - 1 ? v[i + 1] : v[i];
  const u = r > 0 ? v[i - COARSE_COLS] : v[i];
  const d = r < COARSE_ROWS - 1 ? v[i + COARSE_COLS] : v[i];
  return (l + rr + u + d) / 4;
}

export const windSpeedAt = (f: CoarseField, i: number): number => Math.min(1, Math.hypot(f.windX[i], f.windY[i]));

/** 掘られた升は窪みが深まる（霧が溜まりやすくなる） */
export function deepenCell(f: CoarseField, i: number, work: number): void {
  f.hollow[i] = Math.min(1, f.hollow[i] + 0.004 * work);
}
