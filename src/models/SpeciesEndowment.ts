/**
 * 種族偏差と個体偏差（docs/species-deviation-spec-2026-12-10.md 1・2章）
 *
 * - 海の民：身体が強く、知性が低い。山の民：身体が弱く、知性が高い。人間：中間で、種族内の幅がもっとも広い
 * - 種族偏差は個体の生まれつきの分布（中心と幅）であり、種族全体の状態変数ではない
 * - 身体（体力の上限・回復・滋養の抜け・塩化と霧化の溜まりやすさ・食べる量）は、種族の中心 × 個体のずれ × 性差（sexTraits）
 * - W にも個体のずれを足す（種族の分布の中で個体ごとにずれる。人間がいちばん大きく揺れる）
 * - 抽選はどれも世界のシードと id のハッシュで行い、シード乱数の流れを消費しない（再現性はそのまま）
 */

import type { Species } from './types';
import { SEX_TRAITS, type SexTraits } from '../data/sexTraits';

export function hashUnit(seed: number, id: number, salt: number): number {
  let h = Math.imul((seed ^ 0x2545f491) >>> 0, 0x9e3779b1) ^ Math.imul(id + salt, 0x85ebca6b);
  h ^= h >>> 15;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 13;
  h = Math.imul(h, 0x27d4eb2f);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** 知性の分布（種族ごと）：大多数の帯 [min, min+span]（skew で低い側に厚く）と、稀な外れ値の帯 */
interface IntellectShape {
  commonMin: number;
  commonSpan: number;
  skew: number;
  outlierRate: number;
  outlierMin: number;
  outlierSpan: number;
}

/** 人間は従来の分布（中間・幅最大）。海の民は低く狭く、山の民は高く狭い */
export const INTELLECT_SHAPE: Record<Species, IntellectShape> = {
  human: { commonMin: 0.04, commonSpan: 0.22, skew: 1.8, outlierRate: 0.04, outlierMin: 0.3, outlierSpan: 0.4 },
  // 海の民は狩りが自然な行動になるよう、知性をさらに低く狭く（docs/threat-society-spec-2026-12-13.md）
  abyssal: { commonMin: 0.015, commonSpan: 0.06, skew: 1.8, outlierRate: 0.008, outlierMin: 0.12, outlierSpan: 0.08 },
  highlander: { commonMin: 0.24, commonSpan: 0.14, skew: 1.0, outlierRate: 0.03, outlierMin: 0.4, outlierSpan: 0.2 },
};

/** 種族の分布から生まれつきの知性を1つ引く（人間は従来の IntellectEndowment と同じ式・同じハッシュ） */
export function drawSpeciesIntellect(species: Species, u: number, uOutlier: number, uCommon: number): number {
  const s = INTELLECT_SHAPE[species];
  if (u < s.outlierRate) return s.outlierMin + s.outlierSpan * Math.pow(uOutlier, 1.5);
  return s.commonMin + s.commonSpan * Math.pow(uCommon, s.skew);
}

/** 身体の種族の中心（性差の倍率に掛ける）。satietyUse は食べる量（食性と食料事情：海は多く、山は少ない） */
export const SPECIES_BODY: Record<Species, SexTraits> = {
  human: { satietyUse: 1, energyCap: 1, energyRecovery: 1, vigorDecay: 1, saltIntake: 1, mistIntake: 1 },
  abyssal: { satietyUse: 1.3, energyCap: 1.1, energyRecovery: 1.2, vigorDecay: 0.85, saltIntake: 0.85, mistIntake: 0.95 },
  highlander: { satietyUse: 0.65, energyCap: 0.86, energyRecovery: 0.85, vigorDecay: 1.15, saltIntake: 1.12, mistIntake: 1 },
};

/**
 * 種族の体の強さ（闘う力に掛かる。docs/threat-society-spec-2026-12-13.md）。海の民は体が強く、脅威を狩って食べられる。
 * 山の民は体が弱く、撃退より意思疎通で巣へ帰す方へ向かう
 */
export const SPECIES_MIGHT: Record<Species, number> = { human: 1, abyssal: 1.7, highlander: 0.75 };

/** 個体のずれの幅（±）。人間がいちばん広い */
export const BODY_SPREAD: Record<Species, number> = { human: 0.14, abyssal: 0.05, highlander: 0.05 };
export const W_SPREAD: Record<Species, number> = { human: 0.25, abyssal: 0.05, highlander: 0.05 };

const BODY_KEYS: readonly (keyof SexTraits)[] = ['satietyUse', 'energyCap', 'energyRecovery', 'vigorDecay', 'saltIntake', 'mistIntake'];

/** 個体の身体（種族の中心 × 個体のずれ × 性差）。energyCap は体力の上限そのもの（100 が人間の男性の標準） */
export function drawBody(seed: number, id: number, species: Species, sex: 'male' | 'female'): SexTraits {
  const center = SPECIES_BODY[species];
  const spread = BODY_SPREAD[species];
  const out = { ...SEX_TRAITS[sex] };
  BODY_KEYS.forEach((k, i) => {
    out[k] = out[k] * center[k] * (1 + spread * (2 * hashUnit(seed, id, 0x51 + i * 7) - 1));
  });
  return out;
}

/** W の個体のずれ（軸ごと、±W_SPREAD） */
export function wDeviation(seed: number, id: number, species: Species): [number, number, number, number] {
  const s = W_SPREAD[species];
  return [0, 1, 2, 3].map((i) => s * (2 * hashUnit(seed, id, 0x91 + i * 13) - 1)) as [number, number, number, number];
}

/* ─────────────── 集計（外から数える。世界の内側の判断には使わない） ─────────────── */

export interface Moments {
  n: number;
  sum: number;
  sumSq: number;
}
const moments = (): Moments => ({ n: 0, sum: 0, sumSq: 0 });
export function addMoment(m: Moments, v: number): void {
  m.n++;
  m.sum += v;
  m.sumSq += v * v;
}
export function meanSd(m: Moments): { mean: number; sd: number } {
  if (m.n === 0) return { mean: 0, sd: 0 };
  const mean = m.sum / m.n;
  return { mean, sd: Math.sqrt(Math.max(0, m.sumSq / m.n - mean * mean)) };
}

type PerSpecies<T> = Record<Species, T>;
const perSpecies = <T>(f: () => T): PerSpecies<T> => ({ human: f(), abyssal: f(), highlander: f() });

export interface SpeciesTraitStats {
  /** 生まれた個体の分布（種族別） */
  intellect: PerSpecies<Moments>;
  energyCap: PerSpecies<Moments>;
  saltIntake: PerSpecies<Moments>;
  w: PerSpecies<Moments[]>;
  /** 深海の大結晶：預け入れ・受け取り・受け取った仮説の実行と成功・受け取った個体の知性 */
  crystalDeposits: number;
  crystalReceipts: number;
  crystalUsed: number;
  crystalOk: number;
  crystalReceiverIntellect: Moments;
  /** 山の民の風化欲求：蓄積（欲求の充足ごと）・帰郷の引き・死んだ時の年齢（寿命比）・潮間帯にいた割合の標本 */
  weatherGained: number;
  weatherPulls: number;
  highlanderLifespan: Moments;
  highlanderTidalSamples: number;
  highlanderSamples: number;
  /** 欲求の対：一方が満たされた時に対の充足が下がった回数と、下がった量 */
  pairDrops: number;
  pairDropSum: number;
  /** 食性：種族別の食料値（標本）・飢え（15未満）の標本・食べた量・飢えで削れた回数 */
  satiety: PerSpecies<Moments>;
  starving: PerSpecies<number>;
  eaten: PerSpecies<number>;
  /** 海のバイオマスを海の民が食べた量・山の民が吸った霧と鉱物・潮珀 */
  seaEaten: number;
  mistInhaled: number;
  mineralsTaken: number;
  shiohakuTaken: number;
  /** 種族の職で自分の食料を獲った量（食料は種族ごとに閉じる） */
  ownFoodByJob: PerSpecies<number>;
  /** 飢えで死んだ個体（種族別） */
  starvedDeaths: PerSpecies<number>;
}

export function createSpeciesTraitStats(): SpeciesTraitStats {
  return {
    intellect: perSpecies(moments),
    energyCap: perSpecies(moments),
    saltIntake: perSpecies(moments),
    w: perSpecies(() => [moments(), moments(), moments(), moments()]),
    crystalDeposits: 0,
    crystalReceipts: 0,
    crystalUsed: 0,
    crystalOk: 0,
    crystalReceiverIntellect: moments(),
    weatherGained: 0,
    weatherPulls: 0,
    highlanderLifespan: moments(),
    highlanderTidalSamples: 0,
    highlanderSamples: 0,
    pairDrops: 0,
    pairDropSum: 0,
    satiety: perSpecies(moments),
    starving: perSpecies(() => 0),
    eaten: perSpecies(() => 0),
    seaEaten: 0,
    mistInhaled: 0,
    mineralsTaken: 0,
    shiohakuTaken: 0,
    ownFoodByJob: perSpecies(() => 0),
    starvedDeaths: perSpecies(() => 0),
  };
}

/** 生まれた個体の分布を数える（外から数えるだけ） */
export function noteEndowment(
  st: SpeciesTraitStats,
  a: { species: Species; innateIntellect: number; body: SexTraits; w: readonly number[] }
): void {
  addMoment(st.intellect[a.species], a.innateIntellect);
  addMoment(st.energyCap[a.species], a.body.energyCap);
  addMoment(st.saltIntake[a.species], a.body.saltIntake);
  for (let i = 0; i < 4; i++) addMoment(st.w[a.species][i], a.w[i]);
}
