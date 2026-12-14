/**
 * 職が作る品（作り手の稼ぎの見込みは、本人が覚えている値段で動く。JobAssignment）。
 * 売れ残りを職の実績に返す時にも使う（Trade.processUnsold → WorkReturns）
 */
import type { TradeKind } from '../models/CommerceTypes';
import type { JobId } from './ecologyAndIndustries';

export const JOB_PRODUCT: Partial<Record<JobId, readonly TradeKind[]>> = {
  fisher_hunter: ['food'],
  // 原料も作り手の品（売れ残り・値段の覚えが職の実績と見込みに返る。docs/human-emergence-stage1-fix-spec-2026-12-14.md）
  farmer: ['food', 'mistMoss', 'herbs'],
  aquaculturist: ['food', 'rawShiohaku'],
  forester: ['materials', 'reeds'],
  miner: ['rawShiohaku'],
  herder: ['food'],
  artisan: ['tool', 'gloves'],
  apothecary: ['mistWater'],
  weaponsmith: ['weapon'],
};
