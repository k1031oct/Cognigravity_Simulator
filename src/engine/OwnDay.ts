/**
 * 本人・物の「自身の1生活日」（2026-12-20 その3：tick%40 の一斉減衰の置き換え）
 *
 * これまで、貯蓄の日の締め（FoodMarket.settleSavingsDay）・言い値の覚えの見直し（Trade.processUnsold）・
 * 取引の覚えの薄れ（TradeLedger の recentObs×0.9・stress×0.95）は、世界の時計（tick % 40）で全員一斉に進んでいた。
 * ここでは、それぞれを本人・その覚え自身の経過で進める。1生活日（FOOD_DAY_TICKS）あたりの割合・量は変えない。
 *
 * - 本人の日の区切り：本人が生きてきたティック（a.age。AgentBehavior で本人の step ごとに1増える）が1生活日の倍数になった時
 * - 覚えの日の区切り：その覚え（LedgerEntry）が置かれてから（fadedTick を起点に）丸1生活日が経つごと。読む・書く時に、経った日数分を進める
 *
 * 測定（「減衰:」の欄。FamilyMeter.bumpFamily）は数えるだけで、判断へ戻さない。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { bumpFamily } from './FamilyMeter';

/** 本人の1生活日の境目か（本人が生きてきたティックで数える。世界の tick は読まない） */
export function isOwnDayBoundary(a: WorldAgent): boolean {
  return a.age > 0 && a.age % FOOD_DAY_TICKS === 0;
}

/** その覚え自身の経過のうち、まだ進めていない丸1生活日の数（起点は進めた所まで動く。端数は次へ持ち越す） */
export function takeOwnDays(holder: { fadedTick: number }, tick: number): number {
  const days = Math.floor((tick - holder.fadedTick) / FOOD_DAY_TICKS);
  if (days <= 0) return 0;
  holder.fadedTick += days * FOOD_DAY_TICKS;
  return days;
}

/** 測定：自身の経過で進んだ1件。世界の tick%40 の境目と同じティックだったかも別の欄に数える（創始の世代は世界と同じティックに生まれている） */
export function noteOwnDay(state: SimulationWorldState, item: string, n = 1, phase = 0): void {
  bumpFamily(state, `減衰:${item}`, n);
  if (state.tick % FOOD_DAY_TICKS === phase) bumpFamily(state, `減衰:${item}（世界の tick%40 の境目と同じティックだった）`, n);
}
