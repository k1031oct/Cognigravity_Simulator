/**
 * 深海の大結晶（docs/species-deviation-spec-2026-12-10.md 3章）
 *
 * 海の民が深海で大結晶と記憶振動を同期する時、自分の確かめた知識（成功した仮説）を結晶に刻み、
 * 結晶に刻まれた知識を受け取る。知識は結晶という物に宿る（「海の民の知識レベル」のような集計値は持たない）。
 */

import type { Hypothesis } from './LearningTypes';
import { yAtLevel } from './Geography';

/** 結晶に刻まれた知識（仮説の写しと、刻んだ海の民の数） */
export interface CrystalRecord {
  hypothesis: Hypothesis;
  /** 同じ考え（lineage）を刻んだ回数 */
  deposits: number;
  lastDepositTick: number;
}

export interface GreatCrystal {
  /** 深海の大結晶の位置（深淵海溝・外洋の帯の中心） */
  x: number;
  y: number;
  records: CrystalRecord[];
}

export function createGreatCrystal(): GreatCrystal {
  // 深海大結晶は世界の中ほどの x の、深淵の段 0.88 の所（地形から）
  return { x: 0.5, y: yAtLevel(0.5, 0.88), records: [] };
}
