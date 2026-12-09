/**
 * 文明紀と遺構の型（CivilizationSystem）
 */

import type { CommunityTypeId } from '../data/conflictsAndCommunities';

export interface CivilizationState {
  /** 今の文明紀が始まった tick */
  startTick: number;
}

export function createCivilizationState(): CivilizationState {
  return { startTick: 0 };
}

export interface LegacyOrg {
  kind: CommunityTypeId;
  name: string;
  generations: number;
  lastLeader: string;
}

/** 文明紀を越えて残る遺構 */
export interface LegacySite {
  /** 元の領域の id */
  territoryId: number;
  name: string;
  x: number;
  y: number;
  peakPop: number;
  wasTown: boolean;
  cycle: number;
  /** 属していた国の名 */
  nationName: string | null;
  orgs: LegacyOrg[];
  /** 再興した文明紀（まだなら null） */
  revivedCycle: number | null;
  /** 何度目の再興か（継いだ名の重なり） */
  revivals: number;
  /** 近くで働く人が掘り進めた回数と、出土物が出たか（WorldObjects） */
  digProgress?: number;
  excavated?: boolean;
}

