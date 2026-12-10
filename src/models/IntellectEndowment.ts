/**
 * 生まれつきの知性（docs/desire-intellect-scale-spec-2026-12-10.md 2章）
 *
 * - 大多数は低く、稀に高い外れ値が出る分布から引く（平均を上げず、突出した個体が現れる形）。
 *   外れ値は構造照合の閾値（0.3）を生まれつき越える
 * - 遺伝は異性の親からのみ（息子は母から、娘は父から）。分布から引いた値を、異性の親の生まれつきの知性へ 25% だけ寄せる。
 *   残りは分布からの抽選そのもの（＝平均への回帰）。同性の親から継がないので、知性の峰は世代ごとに性別を渡る
 * - 抽選はシード乱数の流れを消費しない。世界のシードと個体 id からの決定論的なハッシュで引く（既存の乱数列を変えない）
 *
 * 集計は state.learning.stats.intellectBirths（世界の内側の判断には使わない）。
 */

import type { WorldAgent } from './WorldAgent';
import type { Species } from './types';
import { drawSpeciesIntellect } from './SpeciesEndowment';

/** 外れ値の出る割合・外れ値の帯 */
export const OUTLIER_RATE = 0.04;
const OUTLIER_MIN = 0.3;
const OUTLIER_SPAN = 0.4;
/** 大多数の帯（低い側に厚い） */
const COMMON_MIN = 0.04;
const COMMON_SPAN = 0.22;
const COMMON_SKEW = 1.8;
/** 異性の親へ寄せる幅 */
export const HEREDITY_PULL = 0.25;

/** 外れ値とみなす生まれつきの知性（構造照合の閾値） */
export const INNATE_OUTLIER_LINE = 0.3;

function hash01(seed: number, id: number, salt: number): number {
  let h = Math.imul((seed ^ 0x5bd1e995) >>> 0, 0x9e3779b1) ^ Math.imul(id + salt, 0x85ebca6b);
  h ^= h >>> 15;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 13;
  h = Math.imul(h, 0x27d4eb2f);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** 分布から1つ引く（大多数は 0.04〜0.26 の低い側、稀に 0.3〜0.7） */
export function drawInnateIntellect(worldSeed: number, id: number, species: Species = 'human'): number {
  const u = hash01(worldSeed, id, 0x1f3);
  // 海・山の民は種族の分布から引く（SpeciesEndowment。人間はこれまでの式のまま）
  if (species !== 'human') return drawSpeciesIntellect(species, u, hash01(worldSeed, id, 0x2c9), hash01(worldSeed, id, 0x3a7));
  if (u < OUTLIER_RATE) return OUTLIER_MIN + OUTLIER_SPAN * Math.pow(hash01(worldSeed, id, 0x2c9), 1.5);
  return COMMON_MIN + COMMON_SPAN * Math.pow(hash01(worldSeed, id, 0x3a7), COMMON_SKEW);
}

/** 異性の親（息子なら母、娘なら父）。いなければ null */
export function oppositeSexParent(sex: WorldAgent['sex'], a: WorldAgent | null, b: WorldAgent | null): WorldAgent | null {
  if (a && a.sex !== sex) return a;
  if (b && b.sex !== sex) return b;
  return null;
}

/** 生まれつきの知性（分布から引き、異性の親がいればその生まれつきの知性へ弱く寄せる） */
export function innateIntellect(worldSeed: number, id: number, oppositeParent: WorldAgent | null, species: Species = 'human'): number {
  const drawn = drawInnateIntellect(worldSeed, id, species);
  if (!oppositeParent) return drawn;
  return drawn * (1 - HEREDITY_PULL) + oppositeParent.innateIntellect * HEREDITY_PULL;
}

/* ─────────────────────── 集計（観測用） ─────────────────────── */

export interface IntellectBirthStats {
  count: number;
  outliers: number;
  /** 生まれつきの知性の分布（0.05 刻み、最後の区間は 0.5 以上） */
  hist: number[];
  bySex: Record<'male' | 'female', { n: number; sum: number; outliers: number }>;
  /** 世代別（人間の世代 0〜、10 以上はまとめる） */
  byGen: { n: number; sum: number; outliers: number; values: number[] }[];
  /** 異性の親から寄せた数 */
  inherited: number;
}

export function createIntellectBirthStats(): IntellectBirthStats {
  return {
    count: 0,
    outliers: 0,
    hist: new Array(11).fill(0),
    bySex: { male: { n: 0, sum: 0, outliers: 0 }, female: { n: 0, sum: 0, outliers: 0 } },
    byGen: [],
    inherited: 0,
  };
}

export function recordIntellectBirth(st: IntellectBirthStats, a: WorldAgent, inherited: boolean): void {
  const v = a.innateIntellect;
  const out = v >= INNATE_OUTLIER_LINE;
  st.count++;
  if (out) st.outliers++;
  if (inherited) st.inherited++;
  st.hist[Math.min(10, Math.floor(v / 0.05))]++;
  const s = st.bySex[a.sex];
  s.n++;
  s.sum += v;
  if (out) s.outliers++;
  const g = Math.min(10, a.generation);
  while (st.byGen.length <= g) st.byGen.push({ n: 0, sum: 0, outliers: 0, values: [] });
  const bg = st.byGen[g];
  bg.n++;
  bg.sum += v;
  if (out) bg.outliers++;
  if (bg.values.length < 4000) bg.values.push(v);
}
