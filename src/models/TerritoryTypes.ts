/**
 * 領域（集落・街・国）の型
 *
 * 人間の住まい（homeX, homeY）が寄り集まったところに集落が生まれ、人が増えると街になり、
 * 近くの集落をまとめる街が国の都になる。人が絶えた領域は廃墟として地図に残る。
 * 酒場を含む都市の領域は世界の倉庫と市場を使い、それ以外の集落・街は自分の倉庫と市場を持つ（LocalEconomy）。
 */

import type { LocalEconomy } from '../engine/LocalEconomy';
import type { Government } from './OrganizationTypes';

/** 領域の段階 */
export type TerritoryTier = 'settlement' | 'town';

export interface Territory {
  id: number;
  /** 地名（「シオナギ」など。段階の呼び名は付けない） */
  baseName: string;
  tier: TerritoryTier;
  /** 集まり場（領域の中心。住まいの重心へゆっくり寄っていく） */
  x: number;
  y: number;
  /** 境界の半径（正規化座標） */
  radius: number;
  /** 住んでいる人間の id（id の昇順） */
  memberIds: number[];
  foundedTick: number;
  peakPop: number;
  /** 属する国（なければ null） */
  nationId: number | null;
  /** 人が絶えて廃墟になった tick（生きている領域は null） */
  ruinTick: number | null;
  /** 人がほとんどいない見直しが続いた回数（2回で廃墟になる） */
  emptyReviews: number;
  /** 自分の倉庫・食料事情・市場（酒場を含む都市の領域と廃墟は null。LocalEconomy） */
  economy: LocalEconomy | null;
  /** 統治（長老会・領主。人が GOVERNMENT_MIN_POP に満たない領域は null。OrganizationSystem） */
  government: Government | null;
  /** 前の文明紀の遺構の名を継いで再興した領域なら、その元（CivilizationSystem） */
  revival?: { fromTerritoryId: number; cycle: number; revivals: number };
}

export interface Nation {
  id: number;
  /** 国名（都の地名 + 「国」） */
  name: string;
  /** 都になっている街 */
  capitalId: number;
  /** 国に属する領域（都を含む、id の昇順） */
  territoryIds: number[];
  foundedTick: number;
}

/** 「シオナギの集落」「シオナギの街」「シオナギの廃墟」 */
export function territoryLabel(t: Territory): string {
  if (t.ruinTick !== null) return `${t.baseName}の廃墟`;
  return `${t.baseName}の${t.tier === 'town' ? '街' : '集落'}`;
}

/** 領域の累計 */
export interface TerritoryStats {
  nextTerritoryId: number;
  nextNationId: number;
  founded: number;
  promotedToTown: number;
  ruined: number;
  merged: number;
  nationsFounded: number;
  peakSettlements: number;
  peakTowns: number;
  peakNations: number;
}

export function createTerritoryStats(): TerritoryStats {
  return {
    nextTerritoryId: 1,
    nextNationId: 1,
    founded: 0,
    promotedToTown: 0,
    ruined: 0,
    merged: 0,
    nationsFounded: 0,
    peakSettlements: 0,
    peakTowns: 0,
    peakNations: 0,
  };
}
