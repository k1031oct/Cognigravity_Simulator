/**
 * 営みの区画・施設の「自身の経過」（2026-12-20 その4：Venues の tick%40==23 の置き換え）
 *
 * これまで、営みの区画の繰り返しの薄れ（n・sx・sy×0.85）・近ごろ営んだ人の除外（200 Tick より前）・薄れた区画の消滅（n<0.5）・
 * 使われない施設の消滅（400 Tick）は、世界の時計（tick % 40 == 23）で全区画・全施設が一斉に進んでいた。
 * ここでは、それぞれを区画・施設・営んだ人の覚え自身の経過で進める。割合・長さ（×0.85、USER_MEMORY、0.5、FADE_TICKS）は変えない。
 *
 * - 区画の薄れ：区画が作られた tick（fadedTick の起点）から丸1生活日（FOOD_DAY_TICKS）経つごとに ×0.85（OwnDay.takeOwnDays）
 * - 区画の消滅：その区画の量が薄れて 0.5 を下回った時（その場所の状態）。量が減るのは薄れの時だけなので、薄れた直後に見る
 * - 営んだ人の除外：その人の覚え（最後にそこで営んだ tick）から USER_MEMORY 経った時
 * - 施設の消滅：その施設が最後に使われてから FADE_TICKS 経った時
 *
 * 測定（「場所:」の欄。FamilyMeter.bumpFamily）は数えるだけで、判断へ戻さない。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { Venue } from '../models/VenueTypes';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { bumpFamily } from './FamilyMeter';
import { takeOwnDays } from './OwnDay';

/** 以前の世界の合図の位相（Venues.processVenues の tick%40==23）。測定の欄を分けるためだけに読む */
export const VENUE_WORLD_PHASE = 23;

/** 測定：自身の経過で進んだ件数。世界の tick%40==23 と同じティックだった件数も別の欄に数える */
export function noteVenueOwn(state: SimulationWorldState, item: string, n = 1): void {
  if (n <= 0) return;
  bumpFamily(state, `場所:${item}`, n);
  if (state.tick % FOOD_DAY_TICKS === VENUE_WORLD_PHASE) bumpFamily(state, `場所:${item}（世界の tick%40==23 と同じティックだった）`, n);
}

/** 営みの区画を、区画・営んだ人の覚え自身の経過で進める（薄れ・除外・消滅） */
export function fadeCellsOwn(state: SimulationWorldState, decay: number, userMemory: number, minN: number): void {
  const vs = state.venues;
  let gone = 0;
  vs.cells = vs.cells.filter((c) => {
    const before = c.users.length;
    c.users = c.users.filter((u) => state.tick - u.tick < userMemory);
    noteVenueOwn(state, '営んだ人:最後に営んでから自身の経過で外れた', before - c.users.length);
    const days = takeOwnDays(c, state.tick);
    if (days <= 0) return true;
    for (let i = 0; i < days; i++) {
      c.n *= decay;
      c.sx *= decay;
      c.sy *= decay;
    }
    noteVenueOwn(state, '区画:区画自身の1生活日で薄れた（×0.85）', days);
    if (c.n >= minN) return true;
    gone++;
    return false;
  });
  noteVenueOwn(state, '区画:薄れて消えた（区画の量が0.5未満）', gone);
}

/** 使われなくなった施設を、その施設が最後に使われてからの経過で消す。消えた施設を返す */
export function fadeVenuesOwn(state: SimulationWorldState, fadeTicks: number): Venue[] {
  const vs = state.venues;
  const gone = vs.venues.filter((v) => state.tick - v.lastUsedTick >= fadeTicks);
  if (gone.length === 0) return gone;
  vs.venues = vs.venues.filter((v) => !gone.includes(v));
  noteVenueOwn(state, '施設:最後に使われてから自身の経過で消えた', gone.length);
  return gone;
}
