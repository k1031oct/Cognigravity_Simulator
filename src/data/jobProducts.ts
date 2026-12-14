/**
 * 職が作る品（作り手の稼ぎの見込みは、本人が覚えている値段で動く。JobAssignment）。
 * 売れ残りを職の実績に返す時にも使う（Trade.processUnsold → WorkReturns）
 */
import type { TradeKind } from '../models/CommerceTypes';
import type { JobId } from './ecologyAndIndustries';

export const JOB_PRODUCT: Partial<Record<JobId, readonly TradeKind[]>> = {
  fisher_hunter: ['food'],
  farmer: ['food'],
  aquaculturist: ['food'],
  herder: ['food'],
  artisan: ['tool', 'gloves'],
  apothecary: ['mistWater'],
  weaponsmith: ['weapon'],
};
