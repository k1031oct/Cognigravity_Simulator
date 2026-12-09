/**
 * 文明の歪みと遺構の型（CivilizationSystem）
 */

import type { CommunityTypeId } from '../data/conflictsAndCommunities';

export interface CivilizationState {
  /** ならした歪み（0〜1） */
  strain: number;
  /** 衝撃（信念の特異点の反転など。見直しごとに薄れる） */
  shock: number;
  /** 今の文明紀が始まった tick */
  startTick: number;
  /** 直近の見直しで測った値（記録・表示用） */
  lastInstant: number;
  lastFatigue: number;
  lastScarcity: number;
  lastDiscord: number;
  lastIllegitimacy: number;
  lastShrink: number;
  /** 領域ごとの歪み（衰退期の崩れ方を決める） */
  local: Record<number, number>;
  /** 前回の見直しのときの抗争・分派の累計 */
  lastConflicts: number;
  lastSchisms: number;
  /** この文明紀で「持ちこたえている」と記したか */
  heldOutLogged: boolean;
  /** 持ちこたえた見直しの回数（時代の張力は満ちたが、歪みが小さく衰退期に入らなかった） */
  heldOutReviews: number;
  /** 再分化を逃れた隠れ里（次の文明紀の種）。なければ null */
  enclave: { territoryId: number; name: string; cycle: number; founders: number } | null;
}

export function createCivilizationState(): CivilizationState {
  return {
    strain: 0,
    shock: 0,
    startTick: 0,
    lastInstant: 0,
    lastFatigue: 0,
    lastScarcity: 0,
    lastDiscord: 0,
    lastIllegitimacy: 0,
    lastShrink: 0,
    local: {},
    lastConflicts: 0,
    lastSchisms: 0,
    heldOutLogged: false,
    heldOutReviews: 0,
    enclave: null,
  };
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
}

