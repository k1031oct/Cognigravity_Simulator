/**
 * 3種族の社会形成（docs/three-species-society-spec-2026-12-10.md）
 *
 * 社会を形成する系統（職業・学習・概念・欲求・医療・信念・建築・共同体・組織・依頼）は、人間だけでなく
 * 海の民・山の民にも同じ機構で開く。社会ができるかどうかは許可ではなく、個体の行動の結果として決まる。
 *
 * ここに置くのは、
 * - 誰が社会の機構に参加しうるか（isSocialBeing：意識を得て山を登り終えていない山の民の原型だけを除く）
 * - 種族をまたいだ聞き取りの正確さ（既存の伝達様式の翻訳率をそのまま使う。同じ種族どうしは 1）
 * - 外から数えるための種族別の累計（世界の内側の値ではない。「社会のレベル」のような集計値は持たない）
 */

import type { Species } from './types';
import type { WorldAgent } from './WorldAgent';
import { NATIVE_CHANNEL, translationRate } from '../data/informationChannels';
import { speakerLang, speaksNoWords, understanding } from './LanguageTypes';

export const SPECIES_LIST: readonly Species[] = ['human', 'abyssal', 'highlander'];

/** 社会の機構に参加しうる個体（人間・海の民・山を登り終えた山の民） */
export function isSocialBeing(a: WorldAgent): boolean {
  return a.species === 'human' || a.genesis === 'climbed';
}

export function isNative(a: WorldAgent): boolean {
  return a.species !== 'human';
}

/**
 * 語り手の様式（人間は声、口のきけない人間は指話、海の民は共鳴、山の民は指話）の受け取りやすさ × 聞き手の言葉の理解（三言語）。
 * 同じ母語の人間どうし・同じ種族の海山の民どうしは 1。母語の違う人間どうしは隔たりで減り、学習した習熟で上がる（LanguageTypes）
 */
export function crossSpeciesFidelity(speaker: WorldAgent, listener: WorldAgent, inWater = false): number {
  const channel = speaker.species === 'human' && speaker.isMute ? 'finger_sign' : NATIVE_CHANNEL[speaker.species];
  // 2026-12-20 判断2：習熟のある言葉が1つもない未定着の子は言葉で語らない（聞き手に届くものがない）
  if (speaksNoWords(speaker)) return 0;
  const lang = speakerLang(speaker);
  if (listener.tongueSettled !== false && lang === speakerLang(listener) && (speaker.species === listener.species || channel === 'voice')) return 1;
  return translationRate(channel, listener.species, inWater) * understanding(listener, lang);
}

type Counts = Record<Species, number>;
const zero = (): Counts => ({ human: 0, abyssal: 0, highlander: 0 });

/** 種族別の累計（検証で外から数える） */
export interface SpeciesSocietyStats {
  /** 学習：仮説の生成・照合・別の単位への転用・実行・成功・語った・取り込んだ */
  learnGenerated: Counts;
  learnMatched: Counts;
  learnCross: Counts;
  learnExecuted: Counts;
  learnOk: Counts;
  learnPropagated: Counts;
  learnAdopted: Counts;
  /** 種族を越えて取り込まれた成功パターン */
  learnAdoptedCrossSpecies: number;
  /** 種族ごとの問題（単位別の失敗の件数） */
  problems: Record<string, number>;
  /** 概念：試み（発明・写し）・名前・廃れ・写し・変異・語った */
  conceptTried: Counts;
  conceptNamed: Counts;
  conceptAbandoned: Counts;
  conceptCopies: Counts;
  conceptMutants: Counts;
  conceptTold: Counts;
  /** 種族を越えた概念の写し（写した人と元の概念の発明者の種族が違う） */
  conceptCrossCopies: number;
  conceptCrossTold: number;
  /** 欲求：種族ごとの目的の生成・充足（欲求の id 別） */
  desireGenerated: Record<Species, Record<string, number>>;
  desireSatisfied: Record<Species, Record<string, number>>;
  /** 医療：治療した（治療者の種族）・治した・患者になった（患者の種族）・治った */
  healerTreated: Counts;
  healerCured: Counts;
  patientTreated: Counts;
  patientCured: Counts;
  /** 種族を越えた治療 */
  crossTreated: number;
  /** 信念：特異点の成立（長の種族）・改宗（改宗者の種族）・種族を越えた改宗・種族を越えた継承 */
  beliefRisen: Counts;
  converts: Counts;
  crossConverts: number;
  crossInherited: number;
  /** 職：就いた（種族別）・離れた */
  jobsTaken: Counts;
  jobsLeft: Counts;
  /** 交易：種族を越えた売り買い（買い手の種族）・塩貨が動いた量 */
  crossTrades: Counts;
  crossTradeCoin: number;
  /** 生理の失敗（種族の問題ドメイン）として扱われた件数 */
  nativeFailures: Record<string, number>;
}

export function createSpeciesSocietyStats(): SpeciesSocietyStats {
  return {
    learnGenerated: zero(),
    learnMatched: zero(),
    learnCross: zero(),
    learnExecuted: zero(),
    learnOk: zero(),
    learnPropagated: zero(),
    learnAdopted: zero(),
    learnAdoptedCrossSpecies: 0,
    problems: {},
    conceptTried: zero(),
    conceptNamed: zero(),
    conceptAbandoned: zero(),
    conceptCopies: zero(),
    conceptMutants: zero(),
    conceptTold: zero(),
    conceptCrossCopies: 0,
    conceptCrossTold: 0,
    desireGenerated: { human: {}, abyssal: {}, highlander: {} },
    desireSatisfied: { human: {}, abyssal: {}, highlander: {} },
    healerTreated: zero(),
    healerCured: zero(),
    patientTreated: zero(),
    patientCured: zero(),
    crossTreated: 0,
    beliefRisen: zero(),
    converts: zero(),
    crossConverts: 0,
    crossInherited: 0,
    jobsTaken: zero(),
    jobsLeft: zero(),
    crossTrades: zero(),
    crossTradeCoin: 0,
    nativeFailures: {},
  };
}

/** 種族を越えた売り買いを数える（買い手・売り手の種族が違う時） */
export function noteTrade(stats: SpeciesSocietyStats, buyer: WorldAgent, sellerSpecies: Species, coin: number): void {
  if (buyer.species === sellerSpecies) return;
  stats.crossTrades[buyer.species]++;
  stats.crossTradeCoin += coin;
}
