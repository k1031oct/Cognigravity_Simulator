/**
 * 測定のみ：測定と判断を切り離した4経路（2026-12-20）で、判断が何から決めたかを数える。判断へは戻さない。
 * 欄は FamilyMeter.bumpFamily の「漏れ:」で始まる名前。判断が測定値を読む経路はコード上にない（構造確認は leakSplitStructureCheck.ts）
 */
import type { SimulationWorldState } from '../models/WorldState';
import { bumpFamily } from './FamilyMeter';

export function noteLeak(state: SimulationWorldState, path: '交渉の引き金:個人' | '交渉の引き金:領域' | '拠点づくり:老い' | '拾った物の物語' | '自立欲の食事', what: string, n = 1): void {
  bumpFamily(state, `漏れ:${path}:${what}`, n);
}
