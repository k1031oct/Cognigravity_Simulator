/**
 * 見えたものを判断の材料にする（docs/vision-coupling-spec-2026-12-12.md 3章。DATA_FLOW.md 7章）
 *
 * 買い出しの先・夕べの行き先・売り買いの相手・衣や住まいの思いつきに、本人が見て覚えているものだけを使う。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import type { WorldAgent } from '../../models/WorldAgent';
import type { SeenThing } from '../../models/SightTypes';
import { THICK_MIST } from '../../data/spaceMedia';
import { metersToNorm } from '../../data/worldScale';
import { FOOD_DAY_TICKS } from '../../data/ecologyAndIndustries';
import { remembers } from './Sight';

/** 見えている売り手は、言い値がこの割合だけ安いのと同じに感じる（探す手間がない） */
const SEEN_SELLER_EDGE = 0.1;
/** 集まりを当てにする新しさ（ティック）と、向きを変えるに足る近さの差（m） */
const CROWD_FRESH = 12;
const CROWD_NEARER_M = 150;
/** 集まり場にいるとみなす、見えた売り手の距離（m） */
const AT_PLACE_M = 200;

/** 霧が晴れるのを待つと決めた人は、濃い霧の中では見えたものを頼りに出かけない */
const holdsBack = (state: SimulationWorldState, a: WorldAgent): boolean => a.spatial.waitClearUntil > state.tick && a.spatial.mist > THICK_MIST;

/** 食べ物を売っていそうな所：市 → 売る荷を運ぶ人 → 集落 の順、同じなら近いほう。minD より近い所は除く */
export function seenSource(state: SimulationWorldState, a: WorldAgent, minD: number): SeenThing | null {
  if (holdsBack(state, a)) return null;
  let best: SeenThing | null = null;
  let bestRank = 0;
  let bd = Infinity;
  for (const t of a.spatial.seen.values()) {
    const rank = t.kind === 'market' ? 3 : t.load ? 2 : t.kind === 'settlement' ? 1 : 0;
    if (rank === 0 || rank < bestRank || !remembers(state, t)) continue;
    const d = Math.hypot(t.x - a.x, t.y - a.y);
    if (d <= minD || (rank === bestRank && d >= bd)) continue;
    best = t;
    bestRank = rank;
    bd = d;
  }
  return best;
}

/** p のそばに、市か売る荷を運ぶ人を見たか */
export function sawSellerAt(state: SimulationWorldState, a: WorldAgent, p: { x: number; y: number }): boolean {
  if (holdsBack(state, a)) return false;
  const r = metersToNorm(state.scale, AT_PLACE_M);
  for (const t of a.spatial.seen.values()) {
    if ((t.kind === 'market' || t.load) && remembers(state, t) && Math.hypot(t.x - p.x, t.y - p.y) <= r) return true;
  }
  return false;
}

/** 夕べの行き先：決まった集まり場 p より近くに、さっき人の集まりが見えていれば、そこへ（住まいから homeReachM まで） */
export function seenGathering(state: SimulationWorldState, a: WorldAgent, p: { x: number; y: number }, homeReachM: number): { x: number; y: number } {
  const reach = metersToNorm(state.scale, homeReachM);
  let best: SeenThing | null = null;
  let bd = Math.hypot(p.x - a.x, p.y - a.y) - metersToNorm(state.scale, CROWD_NEARER_M);
  for (const t of a.spatial.seen.values()) {
    if (t.kind !== 'crowd' || state.tick - t.tick > CROWD_FRESH) continue;
    const d = Math.hypot(t.x - a.x, t.y - a.y);
    if (d >= bd || Math.hypot(t.x - a.homeX, t.y - a.homeY) > reach) continue;
    best = t;
    bd = d;
  }
  if (!best) return p;
  if (state.tick - a.spatial.joinedTick >= FOOD_DAY_TICKS) {
    a.spatial.joinedTick = state.tick;
    state.space.sight.stats.crowdJoined++;
  }
  return best;
}

/** 売り手を比べる時の言い値の感じ方の倍率（実際に払う額は変わらない） */
export const sellerFeel = (state: SimulationWorldState, b: WorldAgent, sellerId: number): number =>
  remembers(state, b.spatial.seen.get(sellerId)) ? 1 - SEEN_SELLER_EDGE : 1;

/** 衣をまとった人・誰かの住まいを見て覚えているか（身をさらして削れた時の思いつきを後押しする） */
export function sawCover(state: SimulationWorldState, a: WorldAgent): { clothes: boolean; home: boolean } {
  let clothes = false;
  let home = false;
  for (const t of a.spatial.seen.values()) {
    if (!remembers(state, t)) continue;
    if (t.clothed) clothes = true;
    if (t.kind === 'home') home = true;
  }
  return { clothes, home };
}
