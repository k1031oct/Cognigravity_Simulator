/**
 * 視界の遮蔽の型（docs/vision-occlusion-spec-2026-12-12.md。DATA_FLOW.md 7章）
 *
 * 何が遮っているかは空間の側の状態。社会の側へは「見えた・見えなかった」だけが届く。
 */

import type { Tally } from './TerrainTypes';

/** 視線を遮ったもの：地面・建物（施設と住まい） */
export const SHADE_CAUSES = ['ground', 'building'] as const;
export type ShadeCause = (typeof SHADE_CAUSES)[number];

/** 視線を遮る建物 */
export interface Blocker {
  x: number;
  y: number;
  /** 中心から壁まで（正規化座標） */
  half: number;
  /** 建っている面からの高さ（m） */
  tall: number;
}

/** 外から数える累計 */
export interface OcclusionStats {
  /** 霧を引いた目の届く距離の中にあったもの（種族ごと。のべ） */
  inReach: Tally;
  /** そのうち目では見えなかった（`種族:ground|building`）・音でも気づけなかった（同） */
  blocked: Tally;
  lost: Tally;
  /** 行き先：晴れていれば目か耳の届く距離にあった（種族ごと）・陰だった（`種族:ground|building`） */
  aims: Tally;
  aimsShaded: Tally;
}

export interface OcclusionState {
  /** 地面の升 → そこに掛かる建物（見る対象と同じ間隔で集め直す） */
  cells: Map<number, Blocker[]>;
  stats: OcclusionStats;
}

export const createOcclusionStats = (): OcclusionStats => ({ inReach: {}, blocked: {}, lost: {}, aims: {}, aimsShaded: {} });
export const createOcclusionState = (): OcclusionState => ({ cells: new Map(), stats: createOcclusionStats() });
