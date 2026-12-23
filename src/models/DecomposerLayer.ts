/**
 * 分解者層（docs/decomposer-layer-spec-2026-12-10.md）
 *
 * 分解者は個体ではなく、細菌とウイルスの混合のような微視的な層として、生態系のパッチごとに置く。
 * - 細菌の側：死骸・排泄・残渣（デトリタス）を分解し、栄養塩として生産者へ還す
 * - ウイルスの側：分解した個体の記憶の断片を保持し、近くの個体へ意図せず横流しする（水平伝播。DecomposerEngine）
 * - 山＝菌糸ネットワーク（分解は遅く、情報は長く残る）、海＝塩溶菌層（分解は速く、情報はすぐ消える）、汽水＝混合層
 * - 濁り＝分解の滞りの可視化。デトリタスが分解能力を超えて溜まった分が濁りになり、人間への毒圧になる
 *
 * 6帯域（data/biomes.ts）× パッチごとに置く。分解の速さと情報の保持は帯域の属する従来の領域（山・汽水・海）で決まる。
 * 深淵海溝・外洋（帯域6）には一次生産者がなく、珊瑚棚（帯域5）の死骸が沈んで届く。
 * DOM・Canvas に依存しない純粋 TypeScript。乱数は使わない（決定論的）。
 */

import type { EcoZone } from '../data/ecologyAndIndustries';
import { BANDS, bandZone } from '../data/biomes';
import { bandAt, homeland } from './Geography';
import type { BandId } from '../data/biomes';
import type { InformationPacket } from './InformationTypes';
import {
  DECOMPOSE_CAPACITY,
  DECOMPOSE_SPEED,
  DECOMPOSER_ADAPT,
  DECOMPOSER_HALF_SAT,
  MIST_MYCELIUM_BOOST,
  NUTRIENT_GROWTH_BASE,
  NUTRIENT_GROWTH_MAX,
  NUTRIENT_HALF_SAT,
  NUTRIENT_LEACH,
  NUTRIENT_YIELD,
  TURBID_ADAPT,
  TURBID_BACKLOG_SPAN,
  TURBID_BACKLOG_START,
} from '../data/decomposerConstants';

export const DECOMPOSER_BANDS: readonly BandId[] = BANDS;
/** 珊瑚棚の死骸のうち、MacroTick ごとに深淵へ沈む割合 */
const SINK_TO_ABYSS = 0.1;

/** パッチ1つぶんの分解者層 */
export interface DecomposerCell {
  /** 未分解の死骸・排泄・残渣の量 */
  detritus: number;
  /** 分解者層の充足率（0〜1） */
  decomposer: number;
  /** 分解で生じた栄養塩プール。生産者の成長を押し上げる */
  nutrients: number;
  /** 濁り濃度（0〜1）。滞ったデトリタスから導かれる */
  turbidity: number;
}

/** 分解者層に残る記憶の断片 */
export interface MemoryFragment {
  band: BandId;
  patch: number;
  packet: InformationPacket;
  /** 残された時の正確さ（時間とともに薄れる） */
  fidelity: number;
  depositedTick: number;
  expiresTick: number;
}

/** 分解者層の累計（検証・観察用） */
export interface DecomposerStats {
  /** デトリタスの出どころごとの累計 */
  fromDeaths: number;
  fromExcreta: number;
  fromResidue: number;
  fromWild: number;
  decomposed: number;
  /** 死骸になった数（種別を問わず） */
  bodies: number;
  fragmentsDeposited: number;
  /** 断片が記憶として混入した回数・ノイズとして混入した回数 */
  fragmentsAsMemory: number;
  fragmentsAsNoise: number;
  /** 人間の死者の、死んだ帯域ごとの「死んでから忘れられるまで」（人数・ティックの合計） */
  forgottenAfterDeath: Record<EcoZone, { count: number; ticks: number }>;
}

export interface DecomposerState {
  cells: Record<BandId, DecomposerCell[]>;
  fragments: MemoryFragment[];
  /** 死んだ人の帯域と死んだティック（年代記・記憶の忘却の補正に使う） */
  deathPlaces: Record<number, { band: BandId; tick: number; human: boolean }>;
  stats: DecomposerStats;
}

export function createDecomposerState(patchesPerZone: number): DecomposerState {
  const cells = (): DecomposerCell[] =>
    Array.from({ length: patchesPerZone }, () => ({ detritus: 2, decomposer: 0.3, nutrients: NUTRIENT_HALF_SAT, turbidity: 0 }));
  const zero = (): { count: number; ticks: number } => ({ count: 0, ticks: 0 });
  return {
    cells: { 1: cells(), 2: cells(), 3: cells(), 4: cells(), 5: cells(), 6: cells() },
    fragments: [],
    deathPlaces: {},
    stats: {
      fromDeaths: 0,
      fromExcreta: 0,
      fromResidue: 0,
      fromWild: 0,
      decomposed: 0,
      bodies: 0,
      fragmentsDeposited: 0,
      fragmentsAsMemory: 0,
      fragmentsAsNoise: 0,
      forgottenAfterDeath: { yama: zero(), kisui: zero(), umi: zero() },
    },
  };
}

/** 位置のパッチ（x 方向に並ぶ）。パッチは始まりの土地を分けたもので、その外は両端のパッチに入る */
export function patchAt(x: number, patches: number): number {
  return Math.max(0, Math.min(patches - 1, Math.floor((x - homeland().x) * patches)));
}

export function cellAt(d: DecomposerState, x: number, y: number): DecomposerCell {
  const row = d.cells[bandAt(x, y)];
  return row[patchAt(x, row.length)];
}

/** 場所の濁り（0〜1） */
export function turbidityAt(d: DecomposerState, x: number, y: number): number {
  return cellAt(d, x, y).turbidity;
}

/** 生産者の成長に掛かる栄養塩の倍率（尽きれば基礎率、満ちれば最大） */
export function nutrientGrowthFactor(cell: DecomposerCell): number {
  const n = Math.max(0, cell.nutrients);
  return NUTRIENT_GROWTH_BASE + (NUTRIENT_GROWTH_MAX - NUTRIENT_GROWTH_BASE) * (n / (n + NUTRIENT_HALF_SAT));
}

/** その帯域の分解の環境補正：潮の動きがある帯域は速い（山は菌糸の育ちで補う） */
function speedModifier(zone: EcoZone, tideLevel: number): number {
  if (zone === 'yama') return 1;
  const motion = 1 - Math.abs(tideLevel - 0.5) * 2;
  return 1 + 0.5 * motion;
}

/** 分解者層の充足率の目標：餌（デトリタス）が濃いほど育つ。濃霧の山では菌糸が育ちやすい */
function decomposerTarget(zone: EcoZone, detritus: number, mistLevel: number): number {
  const base = detritus / (detritus + DECOMPOSER_HALF_SAT);
  return Math.min(1, zone === 'yama' && mistLevel > 0.45 ? base * MIST_MYCELIUM_BOOST : base);
}

/** 1パッチの全力の分解能力（1 MacroTick） */
export function fullCapacity(band: BandId): number {
  return DECOMPOSE_CAPACITY * DECOMPOSE_SPEED[bandZone(band)];
}

/**
 * MacroTick 1回分の分解を進める：分解者層が育ち、デトリタスを分解して栄養塩へ還し、滞った分が濁りになる
 */
export function stepDecomposition(d: DecomposerState, tideLevel: number, mistLevel: number): void {
  // 珊瑚棚の死骸の一部は深淵へ沈み、外洋の回遊魚群を養う
  d.cells[5].forEach((c, p) => {
    const sink = c.detritus * SINK_TO_ABYSS;
    c.detritus -= sink;
    const abyss = d.cells[6][p];
    if (abyss) abyss.detritus += sink;
  });
  for (const band of DECOMPOSER_BANDS) {
    const zone = bandZone(band);
    const cap = fullCapacity(band);
    const mod = speedModifier(zone, tideLevel);
    for (const c of d.cells[band]) {
      c.decomposer += DECOMPOSER_ADAPT * (decomposerTarget(zone, c.detritus, mistLevel) - c.decomposer);
      const amount = Math.min(c.detritus, c.decomposer * cap * mod);
      c.detritus -= amount;
      c.nutrients = c.nutrients * (1 - NUTRIENT_LEACH) + amount * NUTRIENT_YIELD;
      d.stats.decomposed += amount;
      // 滞り：分解能力の何回分も溜まったデトリタスが濁りになる
      const backlog = (c.detritus - TURBID_BACKLOG_START * cap) / (TURBID_BACKLOG_SPAN * cap);
      const target = Math.max(0, Math.min(1, backlog));
      c.turbidity += TURBID_ADAPT * (target - c.turbidity);
      if (c.turbidity < 1e-4) c.turbidity = 0;
    }
  }
}

/** 場所にデトリタスを加える */
export function addDetritusAt(d: DecomposerState, x: number, y: number, amount: number): void {
  if (amount > 0) cellAt(d, x, y).detritus += amount;
}

/** 帯域とパッチ番号でデトリタスを加える（生態系のパッチから） */
export function addDetritusToPatch(d: DecomposerState, band: BandId, patch: number, amount: number): void {
  const row = d.cells[band];
  const c = row[Math.max(0, Math.min(row.length - 1, patch))];
  if (c && amount > 0) c.detritus += amount;
}

/** 濁りの平均と最大（観察用） */
export function turbiditySummary(d: DecomposerState): { mean: number; max: number; detritus: number } {
  let sum = 0;
  let n = 0;
  let max = 0;
  let detritus = 0;
  for (const band of DECOMPOSER_BANDS) {
    for (const c of d.cells[band]) {
      sum += c.turbidity;
      max = Math.max(max, c.turbidity);
      detritus += c.detritus;
      n++;
    }
  }
  return { mean: n > 0 ? sum / n : 0, max, detritus };
}
