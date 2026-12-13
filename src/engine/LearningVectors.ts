/**
 * 問題ベクトルと類似検知・知性の成長（docs/learning-cycle-spec-2026-12-10.md 1〜2章）
 *
 * - 問題ベクトルの成分は既存の観測量だけから取る（傷＝体力の欠け、毒＝塩化・霧化の帯域、飢え＝食料値の低さ、
 *   場所＝山・潮間帯・海、提供側か、構造＝枯渇型・閾値超過型・競合型・連鎖型）
 * - 問題同士の類似は W の近似率と同じ式 S=(1+cos)/2。知性が高いほど構造成分の重みが上がる（抽象化の範囲）
 * - 浮動小数の集計は常に成分の順に足す（集計順序で末尾が揺れないように）
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import {
  STRUCT_CHAIN,
  STRUCT_CONTENTION,
  STRUCT_DEPLETION,
  STRUCT_THRESHOLD,
  NATIVE_SURFACE_START,
  SURFACE_DIMS,
  UNIT_INDEX,
  VECTOR_DIMS,
  createAgentLearning,
  type AgentLearning,
  type ProblemUnit,
  type ProblemVector,
} from '../models/LearningTypes';
import { clamp } from '../utils/math';
import { rawFoodTotal, preservedFoodTotal } from '../models/EcosystemGrid';
import { turbidityAt } from '../models/DecomposerLayer';
import { nativeSurface } from './NativeProblems';

/** 「前に出くわした問題だ」とみなす照合の閾値（全体で一番敏感なノブ。プロトタイプと同じ 0.75） */
export const MATCH_THRESHOLD = 0.75;
/** 構造照合（別の単位の仮説まで探す）をする実効の知性の下限。これ未満は同じ単位（表層）の中だけで探す */
export const STRUCT_MATCH_INTELLECT = 0.3;

/* ─────────────────────── 類似 ─────────────────────── */

function cosine(a: readonly number[], b: readonly number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return clamp(dot / (Math.sqrt(na) * Math.sqrt(nb)), -1, 1);
}

/** 知性で重み付けた見え方：表層は (1 − 0.5×知性)、構造は (0.5 + 1.5×知性) 倍 */
export function weightedView(v: readonly number[], intellect: number, surfaceDims: number = SURFACE_DIMS): number[] {
  const s = 1 - 0.5 * intellect;
  const k = 0.5 + 1.5 * intellect;
  return v.map((x, i) => x * (i < surfaceDims || i >= NATIVE_SURFACE_START ? s : k));
}

/** 問題同士の類似：W の近似率と同じ S=(1+cos)/2 を、知性で重み付けた見え方で測る */
export function problemSimilarity(a: readonly number[], b: readonly number[], intellect: number, surfaceDims: number = SURFACE_DIMS): number {
  return (1 + cosine(weightedView(a, intellect, surfaceDims), weightedView(b, intellect, surfaceDims))) / 2;
}

/** いちばん大きい構造成分の位置（構造の型） */
export function dominantStruct(v: ProblemVector): number {
  let best = STRUCT_DEPLETION;
  for (let i = STRUCT_DEPLETION + 1; i <= STRUCT_CHAIN; i++) if (v[i] > v[best]) best = i;
  return best;
}

/* ─────────────────────── 問題ベクトル ─────────────────────── */

const band = (v: number): number => Math.min(0.75, Math.floor(clamp(v, 0, 99.9) / 25) * 0.25);

/** 治療を待つ人と治療者の数（同じ経済で数えたい時は呼び出し側で絞る） */
export interface CareContext {
  /** 患者の数 ÷ (治療者の数 + 1) */
  load: number;
  /** 治せる人がいなかった／物資がなかった */
  untreated?: boolean;
  noSupply?: boolean;
  /** 倉庫の食料（1人あたり） */
  foodPerHead?: number;
}

/**
 * subject の今の状態から問題ベクトルを作る。provider は治療者の目で見た問題か。
 * 枯渇型＝食料値・倉庫の食料・物資が減っている、閾値超過型＝毒が帯域を越えて溜まっている、
 * 競合型＝治療者や食料を取り合っている、連鎖型＝悪化が重なっている（同時の状態の数・場所の濁り）
 */
/** 曝露の成分（いま感じている曝露をならした値。1.5 で 1） */
export function exposureValue(a: WorldAgent): number {
  return clamp(a.exposureLevel / 1.5, 0, 1);
}

export function problemVectorOf(
  state: SimulationWorldState,
  subject: WorldAgent,
  unit: ProblemUnit,
  provider: boolean,
  ctx: CareContext
): ProblemVector {
  const v = new Array<number>(VECTOR_DIMS).fill(0);
  const hurt = state.tick - Math.max(subject.lastWoundTick, subject.lastThreatHitTick) <= 60;
  const wound = hurt ? band(100 - subject.energy) : 0;
  const native = subject.species !== 'human';
  const salt = native ? 0 : band(subject.saltLevel);
  // 山の民の霧化は毒ではなく生理（霧化の進み過ぎ・overmist）として見る
  const mist = native ? 0 : band(subject.etherealness);
  const hunger = native ? 0 : clamp((40 - subject.satiety) / 40, 0, 1);
  // 海・山の民の生理の成分（人間では0）
  const ns = native ? nativeSurface(state, subject) : null;
  if (ns) for (let i = 0; i < ns.length; i++) v[NATIVE_SURFACE_START + i] = ns[i];
  v[UNIT_INDEX.wound] = wound;
  v[UNIT_INDEX.salt] = salt;
  v[UNIT_INDEX.mist] = mist;
  v[UNIT_INDEX.hunger] = hunger;
  v[UNIT_INDEX.exposure] = exposureValue(subject);
  v[UNIT_INDEX.astray] = subject.spatial.strayLevel;
  v[UNIT_INDEX.unheard] = subject.spatial.unheardLevel;
  v[UNIT_INDEX.spill] = subject.spatial.spillLevel;
  v[UNIT_INDEX.omen] = subject.spatial.omenLevel;
  v[UNIT_INDEX.unseen] = subject.spatial.unseenLevel;
  v[UNIT_INDEX.misseen] = subject.spatial.misseenLevel;
  v[UNIT_INDEX.trapped] = subject.spatial.trappedLevel;
  v[UNIT_INDEX.cavein] = subject.spatial.caveinLevel;
  v[UNIT_INDEX.decay] = subject.spatial.decayLevel;
  v[UNIT_INDEX.den] = subject.spatial.denLevel;
  v[UNIT_INDEX.beast_talk] = subject.spatial.talkLevel;
  // 問題の単位そのものは、いま値が戻っていても「この問題」として必ず立てておく
  v[UNIT_INDEX[unit]] = Math.max(v[UNIT_INDEX[unit]], 0.25);
  const zone = subject.getZone();
  v[5] = zone === 'yama' ? 0.5 : 0;
  v[6] = zone === 'tidal' ? 0.5 : 0;
  v[7] = zone === 'umi' ? 0.5 : 0;
  v[8] = provider ? 0.5 : 0;
  const food = ctx.foodPerHead ?? 1;
  if (ns) {
    // 海・山の民：枯渇型＝体力の尽き、閾値超過型＝濁り・霧化の溜まり、競合型＝場所の取り合い（鉱脈の上限・混み具合）
    v[STRUCT_DEPLETION] = clamp(0.6 * clamp(1 - subject.energy / 100, 0, 1) + (ctx.noSupply ? 0.5 : 0), 0, 1);
    v[STRUCT_THRESHOLD] = clamp(Math.max(ns[0], ns[4]) / 0.75, 0, 1);
  } else {
    v[STRUCT_DEPLETION] = clamp(0.6 * hunger + 0.4 * clamp(1 - food, 0, 1) + (ctx.noSupply ? 0.5 : 0), 0, 1);
    v[STRUCT_THRESHOLD] = clamp(Math.max(salt, mist) / 0.75, 0, 1);
  }
  v[STRUCT_CONTENTION] = clamp(ctx.load / 3 + (ctx.untreated ? 0.4 : 0), 0, 1);
  const nativeConditions = ns ? ns.filter((x) => x > 0).length : 0;
  const conditions = (wound > 0 ? 1 : 0) + (salt > 0 ? 1 : 0) + (mist > 0 ? 1 : 0) + (hunger > 0.3 ? 1 : 0) + nativeConditions;
  v[STRUCT_CHAIN] = clamp(Math.max(0, conditions - 1) / 3 + 2 * turbidityAt(state.ecosystem.decomposer, subject.x, subject.y), 0, 1);
  return v;
}

/** 倉庫の食料（1人あたり、0〜） */
export function foodPerHead(wh: Parameters<typeof rawFoodTotal>[0], humans: number): number {
  return (rawFoodTotal(wh) + preservedFoodTotal(wh)) / Math.max(1, humans);
}

/* ─────────────────────── 知性 ─────────────────────── */

/** 年齢による知性の頭打ち（寿命の35%で上限1に届き、70%を過ぎると伸びにくくなる）。生まれつきの値は下回らない（天才は若くして天才） */
function intellectCap(a: WorldAgent): number {
  const r = a.age / Math.max(1, a.maxAge);
  return Math.max(a.innateIntellect, 0.25 + 0.75 * clamp(r / 0.35, 0, 1));
}

/**
 * 知性を伸ばす（試行の成功で大きく、失敗でも少し、教える・発見で伸びる）。
 * 上限に近づくほど伸びが鈍る（賢い→成功→もっと賢い、の暴走を抑えて分散を保つ）
 */
export function growIntellect(a: WorldAgent, amount: number): void {
  const cap = intellectCap(a);
  if (a.intellect >= cap) return;
  const r = a.age / Math.max(1, a.maxAge);
  const late = r >= 0.7 ? 0.5 : 1;
  a.intellect = Math.min(cap, a.intellect + amount * (cap - a.intellect) * late);
}

export const GROW_SUCCESS = 0.2;
export const GROW_FAILURE = 0.08;
export const GROW_TEACH = 0.05;
export const GROW_DISCOVERY = 0.02;

/** 学習の器（なければ作る。3種族とも持つ） */
export function learningOf(a: WorldAgent): AgentLearning {
  if (!a.learning) a.learning = createAgentLearning();
  return a.learning;
}
