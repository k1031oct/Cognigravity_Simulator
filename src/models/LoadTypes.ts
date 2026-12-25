/**
 * 荷の重さの集計（docs/material-weight-spec-2026-12-13.md）
 *
 * 外から数えるだけの累計で、世界の内側の判断には使わない。重さ（kg）は空間の側の値で、社会の側へは渡さない。
 */

import type { Species } from './types';

/** 荷を運ぶ営み：買い出し・運び売り・集まり場へ・掘った潮珀を持ち帰る・隊商・建材の採取・異種の組の拠点の材を建築地へ運ぶ（base）・余った食料を拠点へ運ぶ（store） */
export const HAUL_KINDS = ['fetch', 'carry', 'market', 'amber', 'caravan', 'gather', 'supply', 'base', 'store'] as const;
export type HaulKind = (typeof HAUL_KINDS)[number];

const byHaul = (): Record<HaulKind, number> => ({ fetch: 0, carry: 0, market: 0, amber: 0, caravan: 0, gather: 0, supply: 0, base: 0, store: 0 });
const bySpecies = (): Record<Species, number> => ({ human: 0, abyssal: 0, highlander: 0 });

export interface LoadStats {
  /** 荷を持って出た回数と、運んだ重さ（kg）の合計 */
  hauls: Record<HaulKind, number>;
  kg: Record<HaulKind, number>;
  /** 出る時の、持てる上限に対する荷の割合の合計（平均を出す） */
  ratioSum: Record<HaulKind, number>;
  /** 上限の6割以上の重い荷 */
  heavy: Record<HaulKind, number>;
  /** 持ちきれず、持てる分だけにして残りを置いていった（分けて運ぶ）と、置いていった重さ（kg） */
  split: Record<HaulKind, number>;
  leftKg: Record<HaulKind, number>;
  /** 少しも持てず、運ぶのをやめた */
  cannot: Record<HaulKind, number>;
  /** 荷を持って歩いたティック・その間の進みやすさの合計（荷のない時を 1）・荷で増えた疲れ（体力） */
  loadedSteps: number;
  loadedSpeedSum: number;
  loadFatigue: number;
  /** 出る時に払う体力の費えのうち、荷の重さで増えた分 */
  loadTripEnergy: number;
  /** 荷の重さで遅くなった隊商の進み（ティック数と、進みやすさの合計） */
  caravanTicks: number;
  caravanSpeedSum: number;
  /** 重い荷を運ぶ道のりが繰り返され、住まいを運ぶ先の近くへ移した */
  movedCloser: number;
  movedMeters: number;
  /** 持てる上限（kg）の標本：種族ごとの合計と数（荷を持って出た時） */
  capSum: Record<Species, number>;
  capN: Record<Species, number>;
}

export function createLoadStats(): LoadStats {
  return {
    hauls: byHaul(), kg: byHaul(), ratioSum: byHaul(), heavy: byHaul(), split: byHaul(), leftKg: byHaul(), cannot: byHaul(),
    loadedSteps: 0, loadedSpeedSum: 0, loadFatigue: 0, loadTripEnergy: 0,
    caravanTicks: 0, caravanSpeedSum: 0,
    movedCloser: 0, movedMeters: 0,
    capSum: bySpecies(), capN: bySpecies(),
  };
}
