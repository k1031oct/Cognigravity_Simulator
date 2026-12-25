/**
 * 脅威・三種族社会・親子（docs/threat-society-spec-2026-12-13.md）の外から数えるための累計
 *
 * 世界の内側の判断には使わない（測定・報告のためだけに数える）。
 */

import type { Species } from './types';

/** 食料の源泉：肉（狩った脅威）・バイオマス（海の藻場・霧・鉱物・潮珀など自然から直接）・自分の蓄え・家族の蓄え・買った・溜め場・施し */
export type FoodSource = 'meat' | 'biomass' | 'stores' | 'kin' | 'bought' | 'cache' | 'charity' | 'place';
export const FOOD_SOURCES: readonly FoodSource[] = ['meat', 'biomass', 'stores', 'kin', 'bought', 'cache', 'charity', 'place'];
export const FOOD_SOURCE_LABELS: Record<FoodSource, string> = {
  meat: '肉（狩り）',
  biomass: 'バイオマス（自然から直接）',
  stores: '自分の蓄え',
  kin: '家族の蓄え',
  bought: '買った',
  cache: '溜め場',
  charity: '施し',
  place: '場所の蓄え',
};

export type FoodSourceStats = Record<Species, Record<FoodSource, number>>;

const zeroSources = (): Record<FoodSource, number> => ({ meat: 0, biomass: 0, stores: 0, kin: 0, bought: 0, cache: 0, charity: 0, place: 0 });
export const createFoodSourceStats = (): FoodSourceStats => ({ human: zeroSources(), abyssal: zeroSources(), highlander: zeroSources() });

type Counts = Record<Species, number>;
const zero = (): Counts => ({ human: 0, abyssal: 0, highlander: 0 });

/** 脅威と三種族の出会い */
export interface ThreatEncounterStats {
  /** 仕留めた（仕留めた人の種族）・傷ついて退かせた（最後に傷を負わせた人の種族）・山の民の言葉で巣へ帰した */
  slainBy: Counts;
  repelledBy: Counts;
  guided: number;
  /** 意思疎通を試みた・しくじった（試みた人の種族）・通訳を頼って試みた */
  talkTried: Counts;
  talkFailed: Counts;
  talkViaInterpreter: number;
  /** 脅威に傷を負わされた（襲われた人の種族、のべ） */
  hitsOn: Counts;
  /** 植生が和らげた傷（体力）・開けた場所で単独の気づかない者が受けた致命打（のべ） */
  shielded: Counts;
  fatal: Counts;
  /** 獲物を求めて脅威へ向かった狩り（狩った人の種族、のべの試み） */
  hunts: Counts;
  /** 死（種族別）と、そのうち脅威の傷がもとで倒れた数 */
  deaths: Counts;
  deathsByThreat: Counts;
}
export const createThreatEncounterStats = (): ThreatEncounterStats => ({
  slainBy: zero(), repelledBy: zero(), guided: 0, talkTried: zero(), talkFailed: zero(), talkViaInterpreter: 0, hitsOn: zero(), shielded: zero(), fatal: zero(), hunts: zero(), deaths: zero(), deathsByThreat: zero(),
});

/** 親子：拠点づくりと出生・独り立ち */
export interface FamilyStats {
  /** 子を成す前に建てた拠点・伴侶の拠点に移った・子の領域に合わせて移した */
  basesBuilt: number;
  basesJoined: number;
  basesMoved: number;
  /** 拠点づくりに材が足りずしくじった */
  baseBuildFailed: number;
  /** 拠点がなく懐胎を見送った（ペア × 機会、のべ） */
  conceptionDeferred: number;
  /** 出生（のべ）・拠点で生まれた */
  births: number;
  birthsAtBase: number;
  /** 種類ごとの出生（人間どうし・混血） */
  birthsPure: number;
  birthsHybrid: number;
  /** 親が拠点へ戻った回数（のべ） */
  parentReturns: number;
  /** 独り立ちした子（のべ）と、独り立ちした時の寿命に対する年齢の割合の合計 */
  independent: number;
  independentAgeSum: number;
  /** 独り立ち前の子の拠点共有の標本（共有していた・全体） */
  sharedSamples: number;
  childSamples: number;
}
export const createFamilyStats = (): FamilyStats => ({
  basesBuilt: 0, basesJoined: 0, basesMoved: 0, baseBuildFailed: 0, conceptionDeferred: 0, births: 0, birthsAtBase: 0,
  birthsPure: 0, birthsHybrid: 0, parentReturns: 0, independent: 0, independentAgeSum: 0, sharedSamples: 0, childSamples: 0,
});
