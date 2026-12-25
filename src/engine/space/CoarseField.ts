/**
 * 粗い層：世界全体の霧・風・熱（DATA_FLOW.md 7章）
 *
 * 升ごとに、その升の帯域（地形から引く。models/Geography）の流体（data/spaceMedia）の性質で外の力（霧律・昼夜・ゆっくり変わる天気）へ寄り、隣の升と混ざる。
 * 風は昼に斜面を上り夜に下る流れと、横のゆっくりした天気の揺れからなり、霧と湿り気を風下へ運ぶ。
 * 霧の総量は毎日の霧律が決め、どこに立つかは地理と天気が決める：水上・湿った密林で湿り気が生まれ、冷えた所で霧になり、斜面を下って窪地に溜まる。
 * 気温は、熱の場・標高・水・季節・地熱から読む（temperatureAt）。乱数は使わない。
 */

import type { EnvClocks } from '../../models/types';
import { COARSE_CELLS, COARSE_COLS, COARSE_PER_X, COARSE_PER_Y, COARSE_ROWS, coarseIndex, spaceHash, type CoarseField, type SpaceState } from '../../models/SpaceTypes';
import { type BandId } from '../../data/biomes';
import { geographyFor, GEO_COLS, GEO_ROWS } from '../../models/Geography';
import { SPACE_MEDIA, type MediumDefinition } from '../../data/spaceMedia';
import { GRADE_MAX } from '../../data/terrain';
import { WEATHER, geothermalAt } from '../../data/fieldRules';
import { BEATS_PER_DAY, DAYS_PER_YEAR } from '../../data/timeScale';
import { WORLD_SCALE } from '../../data/worldScale';
import { buildMist, placeMapsOf, type MistMap } from '../../models/geo/PlaceMaps';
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
  let next = new Float64Array(COARSE_CELLS);
  k[cell] = 1;
  const r0 = Math.floor(cell / COARSE_COLS);
  const c0 = cell % COARSE_COLS;
  let iterations = 0;
  for (; iterations < CRYSTAL_MAX_ITER; iterations++) {
    let change = 0;
    // 効きは1回の繰り返しで1升しか広がらない。届いていない升は 0 のままなので調べない
    const reach = iterations + 1;
    for (let r = Math.max(0, r0 - reach); r <= Math.min(COARSE_ROWS - 1, r0 + reach); r++)
      for (let c = Math.max(0, c0 - reach); c <= Math.min(COARSE_COLS - 1, c0 + reach); c++) {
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
    [k, next] = [next, k];
    if (change < CRYSTAL_EPS) break;
  }
  const pull = Float32Array.from(k);
  const towardX = new Float32Array(COARSE_CELLS);
  const towardY = new Float32Array(COARSE_CELLS);
  for (let i = 0; i < COARSE_CELLS; i++) {
    if (i === cell) continue;
    const cx = ((i % COARSE_COLS) + 0.5) / COARSE_PER_X;
    const cy = (Math.floor(i / COARSE_COLS) + 0.5) / COARSE_PER_Y;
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

/** 天気の揺れ（周期の違う波の重なり。−1〜1） */
function weather(seed: number, tick: number, lane: number): number {
  const ph = (k: number): number => spaceHash(seed ^ 0x77e1, k) * Math.PI * 2;
  return (
    0.5 * Math.sin((tick / 97) * Math.PI * 2 + ph(1) + lane * 0.5) +
    0.3 * Math.sin((tick / 171) * Math.PI * 2 + ph(2) - lane * 0.8) +
    0.2 * Math.sin((tick / 31) * Math.PI * 2 + ph(3) + lane * 1.7)
  );
}

/* ─────────────── 地理に沿う霧と、天気の気温（2026-12-25 正本指示 第1部の1・2） ─────────────── */

interface WeatherGround extends MistMap {
  seed: number;
  /** 地熱（°C） */
  geoC: Float32Array;
}
let groundSeed: number | null = null;
let GROUND: WeatherGround | null = null;

/** シードの天気の下地（霧の源・流れ下る先・水の割合・標高・地熱。シードごとに一度だけ作る） */
export function weatherGroundFor(seed: number): WeatherGround {
  if (groundSeed === seed && GROUND) return GROUND;
  const g = geographyFor(seed);
  const { crater } = placeMapsOf(g).volcano;
  const geoC = new Float32Array(COARSE_CELLS);
  for (let i = 0; i < COARSE_CELLS; i++) {
    const cx = ((i % COARSE_COLS) + 0.5) / COARSE_PER_X;
    const cy = (Math.floor(i / COARSE_COLS) + 0.5) / COARSE_PER_Y;
    geoC[i] = geothermalAt(Math.hypot(cx - crater.x, cy - crater.y) * WORLD_SCALE.sizeM);
  }
  GROUND = { ...buildMist(g, COARSE_COLS, COARSE_ROWS), seed, geoC };
  groundSeed = seed;
  return GROUND;
}

/** 季節による気温のずれ（°C。年平均 0。水の上では小さく遅れる） */
export function seasonC(doy: number, water: number): number {
  const W = WEATHER;
  const at = (peak: number): number => Math.cos(((doy - peak) / DAYS_PER_YEAR) * Math.PI * 2);
  return (1 - water) * W.seasonLandC * at(W.peakDoyLand) + water * W.seasonWaterC * at(W.peakDoyWater);
}

/** 粗い升 i の気温（°C）：年平均 ＋ 季節 ＋ 昼夜の熱 − 標高の逓減 ＋ 地熱。heat は熱の場の値（場所の中ならその熱） */
export function temperatureAt(seed: number, i: number, heat: number, doy: number): number {
  const w = weatherGroundFor(seed);
  return WEATHER.meanC + seasonC(doy, w.water[i]) + WEATHER.dayC * heat - WEATHER.lapseCPerM * w.heightM[i] + w.geoC[i];
}

export function stepCoarseField(space: SpaceState, env: EnvClocks, seed: number, tick: number): void {
  const f = space.field;
  // 日が地平線の上にある間は暖まり、下にある間は冷える（太陽高度は暦から。models/SkyClock）
  const sun = env.sunAltitude > 0 ? 1 : -1;
  const mist = new Array<number>(COARSE_CELLS);
  const heat = new Array<number>(COARSE_CELLS);
  const damp = new Array<number>(COARSE_CELLS);
  const lanes = Array.from({ length: COARSE_ROWS }, (_, r) => weather(seed, tick, r * 0.25));
  const gusts = Array.from({ length: COARSE_COLS }, (_, c) => weather(seed ^ 0x2b, tick, c * 0.4));
  const media = cellMedia(seed);
  const crystal = crystalFieldFor(seed);
  const ground = weatherGroundFor(seed);
  // 風・湿り気・霧の立ちやすさ。霧の総量は霧律（毎日）が決め、どこに立つかは湿り気・冷え・窪みが決める
  const rise = new Float64Array(COARSE_CELLS);
  let supply = 0;
  let rising = 0;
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
      // 湿り気：源（水上・湿った密林）で満ち、風で風下へ運ばれ、隣と混ざり、源のない所では乾いていく
      const q = f.damp[i];
      const src = ground.source[i];
      damp[i] = clamp(q + (src - q) * (src > q ? m.mistRate : DRYING) + (neighborMean(f.damp, r, c) - q) * m.mixing + upwind(f.damp, f, i, r, c, DAMP_CARRY), 0, 1);
      const still = (0.75 + 0.5 * f.hollow[i]) * (1 - 0.4 * wind);
      supply += m.mistGain * still;
      // 冷えた空気ほど同じ湿り気で霧になる
      rise[i] = damp[i] * still * (1 - 0.5 * f.heat[i]);
      rising += rise[i];
    }
  }
  // 霧の濃さは 1 で満ちるので、満ちた升からこぼれる分は、まだ満ちていない升へ立ちやすさの比で回す（総量を保つ）
  let share = rising > 0 ? supply / rising : 0;
  for (let pass = 0; pass < SPREAD_PASSES && env.mistLevel > 0; pass++) {
    let full = 0;
    let open = 0;
    for (let i = 0; i < COARSE_CELLS; i++) {
      if (env.mistLevel * share * rise[i] >= 1) full += 1 / env.mistLevel;
      else open += rise[i];
    }
    if (full === 0 || open <= 0) break;
    share = Math.max(share, (supply - full) / open);
  }
  for (let r = 0; r < COARSE_ROWS; r++) {
    for (let c = 0; c < COARSE_COLS; c++) {
      const i = r * COARSE_COLS + c;
      const m = media[i];
      const k = crystal.pull[i];
      const base = clamp(env.mistLevel * share * rise[i], 0, 1);
      // 大結晶の周りでは、霧の寄る先が霧の上限 1 へ、升の効きの割合だけ近づく（大結晶の升で 1）
      const target = base + (1 - base) * k;
      const here = f.mist[i];
      mist[i] = clamp(here + (target - here) * m.mistRate + (neighborMean(f.mist, r, c) - here) * m.mixing + upwind(f.mist, f, i, r, c, 0.15), 0, 1);
      const h = f.heat[i];
      heat[i] = clamp(h + (sun * m.heatSwing - h) * m.heatRate + (neighborMean(f.heat, r, c) - h) * m.mixing, -1, 1);
    }
  }
  // 霧は冷たく重いので、斜面を下って窪みに溜まる（強さは昼夜の斜面の流れと同じ SLOPE_FLOW。移すだけで総量は変えない）
  for (const i of flowOrder(ground)) {
    const j = ground.down[i];
    const give = Math.min(mist[i] * Math.min(1, SLOPE_FLOW * media[i].windGain * Math.min(1, ground.grade[i] / GRADE_MAX)), 1 - mist[j]);
    if (give <= 0) continue;
    mist[i] -= give;
    mist[j] += give;
  }
  f.mist = mist;
  f.heat = heat;
  f.damp = damp;
}

/**
 * 源のない所で湿り気が乾く速さ（1拍。暦の1日で入れ替わる）と、風が湿り気を運ぶ割合（強さ 1 の風は、1拍＝6分で粗い升1つ〔254〜381 m、約1 m/秒〕より速いので、風上の升とそのまま入れ替わる）。
 * 設計版の世界（6.1 km）は風がすぐ渡りきる広さだった。10倍の広さで同じ意味（内陸まで届く）になるよう、時間でなく1日の入れ替わりで読む
 */
const DRYING = 1 / BEATS_PER_DAY;
const DAMP_CARRY = 1;
/** 満ちた升からこぼれた霧を回す回数の上限 */
const SPREAD_PASSES = 6;

/** 風上の升の値が流れ込む分 */
function upwind(v: number[], f: CoarseField, i: number, r: number, c: number, rate: number): number {
  const here = v[i];
  const upC = clamp(c - Math.sign(f.windX[i]), 0, COARSE_COLS - 1);
  const upR = clamp(r - Math.sign(f.windY[i]), 0, COARSE_ROWS - 1);
  const ax = Math.abs(f.windX[i]);
  const ay = Math.abs(f.windY[i]);
  // 風上の2升から合わせて1升ぶんまで（それより強い風でも、元の量より多くは入れ替わらない）
  const k = rate * Math.min(1, 1 / (ax + ay));
  return ax + ay > 0 ? k * (ax * (v[r * COARSE_COLS + upC] - here) + ay * (v[upR * COARSE_COLS + c] - here)) : 0;
}

/** 霧が流れ下る順（低い升から先に渡す：1拍に1升だけ下る） */
let ORDER: { of: MistMap; list: Int32Array } | null = null;
function flowOrder(g: MistMap): Int32Array {
  if (ORDER?.of === g) return ORDER.list;
  const list = Int32Array.from(Array.from({ length: COARSE_CELLS }, (_, i) => i).filter((i) => g.down[i] >= 0).sort((a, b) => g.heightM[a] - g.heightM[b] || a - b));
  ORDER = { of: g, list };
  return list;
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
