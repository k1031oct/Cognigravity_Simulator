/**
 * 深海の大結晶（docs/species-deviation-spec-2026-12-10.md 3章）
 *
 * 海の民が深海で大結晶と記憶振動を同期する時、自分の確かめた知識（成功した仮説）を結晶に刻み、
 * 結晶に刻まれた知識を受け取る。知識は結晶という物に宿る（「海の民の知識レベル」のような集計値は持たない）。
 */

import type { Point2D } from './types';
import type { Hypothesis } from './LearningTypes';
import { deepestPoint } from './Geography';

/** 結晶に刻まれた知識（仮説の写しと、刻んだ海の民の数） */
export interface CrystalRecord {
  hypothesis: Hypothesis;
  /** 同じ考え（lineage）を刻んだ回数 */
  deposits: number;
  lastDepositTick: number;
}

export interface GreatCrystal {
  /** 深海の大結晶の位置（地形の標高が最小の点。2026-12-22 ユーザー判断。以前は x 0.5 の列の段 0.88 の所） */
  x: number;
  y: number;
  records: CrystalRecord[];
}

/**
 * 大結晶の場所。海の民は生まれつきこの場所を知っている（本能。2026-12-26 判断）。使うのは海の民の大結晶との同期
 * （そばへ向かう行き先と、そばにいるかの判定）だけで、他の種族・他の振る舞いには広げない（構造確認 crystalStructureCheck C9）
 */
export function crystalPlace(c: GreatCrystal): Point2D {
  return { x: c.x, y: c.y };
}

export function createGreatCrystal(): GreatCrystal {
  // 深海大結晶は、地形の最も深い場所（標高が最小の点。models/Geography の locateDeepest）
  const p = deepestPoint();
  return { x: p.x, y: p.y, records: [] };
}
