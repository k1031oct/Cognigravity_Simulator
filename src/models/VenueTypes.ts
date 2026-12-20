/**
 * 結晶化した施設（docs/necessities-commerce-spec-2026-12-11.md 14章）
 *
 * 施設は最初から種類と場所が決まった制度ではない。同じ場所で同じ営みが繰り返されると、その場所が名前を持つ。
 * 使われなくなれば薄れて消え、別の場所で新しく結晶化してよい。
 */

import type { FacilityId } from './types';

/** 施設の種類（営みの種類）。工房・酒場・診療所・市・神殿・詰所 */
export type VenueKind = FacilityId;

export const VENUE_KINDS: readonly VenueKind[] = ['workshop', 'tavern', 'clinic', 'market', 'shrine', 'bellpost'];

/** 営みの記録の区画（m ごとの格子）。区画ごと・種類ごとに、繰り返しを数える */
export interface ActivityCell {
  kind: VenueKind;
  key: number;
  /** 日ごとに薄れる繰り返しの量と、その重心 */
  n: number;
  sx: number;
  sy: number;
  /** 近ごろここで営んだ人（id と最後のティック） */
  users: { id: number; tick: number }[];
  last: number;
  /** 区画自身の経過の起点（作られた tick。丸1生活日の薄れを進めた分だけ進む。VenueOwnTime） */
  fadedTick: number;
}

export interface Venue {
  id: number;
  kind: VenueKind;
  x: number;
  y: number;
  /** 一般名（素材・由来＋機能＋形）と、育った固有名（領域の名などが付いたもの。なければ一般名と同じ） */
  generic: string;
  name: string;
  foundedTick: number;
  /** 結晶化してからの利用の回数・最後に使われたティック */
  uses: number;
  lastUsedTick: number;
  /** 建物として建てられたか（Construction） */
  built: boolean;
}

export interface VenueStats {
  crystallized: Record<VenueKind, number>;
  faded: Record<VenueKind, number>;
  /** 施設のないところで起きた営み（住まい・集まり場・広場）と、施設で起きた営み */
  organicActs: Record<VenueKind, number>;
  venueActs: Record<VenueKind, number>;
  /** 祈り・見守りの営みの回数（施設の有無を問わず） */
  prayers?: number;
  watches?: number;
  /** 消えた施設の記録（種類・名前・成立・消えたティック・利用回数） */
  fadedLog: { kind: VenueKind; name: string; founded: number; faded: number; uses: number }[];
}

export interface VenueState {
  venues: Venue[];
  cells: ActivityCell[];
  nextId: number;
  stats: VenueStats;
}

const per = (): Record<VenueKind, number> => ({ workshop: 0, tavern: 0, clinic: 0, market: 0, shrine: 0, bellpost: 0 });

export function createVenueState(): VenueState {
  return {
    venues: [],
    cells: [],
    nextId: 1,
    stats: { crystallized: per(), faded: per(), organicActs: per(), venueActs: per(), fadedLog: [] },
  };
}
