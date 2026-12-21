/**
 * 粗い層：世界全体の霧・風・熱（DATA_FLOW.md 7章）
 *
 * 升ごとに、その升の帯域（地形から引く。models/Geography）の流体（data/spaceMedia）の性質で外の力（霧律・昼夜・ゆっくり変わる天気）へ寄り、隣の升と混ざる。
 * 風は昼に斜面を上り夜に下る流れと、横のゆっくりした天気の揺れからなり、霧を風下へ運ぶ。乱数は使わない。
 */

import type { EnvClocks } from '../../models/types';
import { COARSE_CELLS, COARSE_COLS, COARSE_ROWS, spaceHash, type CoarseField, type SpaceState } from '../../models/SpaceTypes';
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
  for (let r = 0; r < COARSE_ROWS; r++) {
    for (let c = 0; c < COARSE_COLS; c++) {
      const i = r * COARSE_COLS + c;
      const m = media[i];
      const calm = 1 - 0.6 * f.hollow[i];
      // 昼は海から山へ（y が減る向き）、夜は山から海へ吹く。横風は天気で変わる
      const tx = 0.55 * lanes[r] * m.windGain * calm;
      const ty = (-0.22 * sun + 0.35 * gusts[c]) * m.windGain * calm;
      f.windX[i] += (tx - f.windX[i]) * m.mobility;
      f.windY[i] += (ty - f.windY[i]) * m.mobility;
      const wind = Math.hypot(f.windX[i], f.windY[i]);
      const target = clamp(env.mistLevel * m.mistGain * (0.75 + 0.5 * f.hollow[i]) * (1 - 0.4 * wind), 0, 1);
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
