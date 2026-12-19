/**
 * 取引の内訳を数える（docs/fix-plan-2-2026-12-12.md 1章）
 *
 * 見えている売り手を先に選ぶこと・聞き伝え・遠くの相手との取引の内訳、相手の広がり、協定の交渉の引き金が
 * どの条件で止まるかを、外から見るための累計。世界の内側の判断には使わない。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { DEAL_DISTANCES, PARTNERS_MAX, type DealWay, type TriggerTally } from '../models/TradeTraceTypes';

/** 取引の相手を、どう選んだか。near は近くで選んだ時の見え方 */
function wayOf(b: WorldAgent, s: WorldAgent, near: 'seenFirst' | 'seen' | 'unseen'): DealWay {
  if (b.trip?.kind === 'fetch') return b.trip.basis === 'heard' ? 'fetchHeard' : b.trip.basis === 'seen' ? 'fetchSeen' : 'fetchOwn';
  if (s.trip?.kind === 'carry') return 'carried';
  return near;
}

export function traceDeal(state: SimulationWorldState, b: WorldAgent, s: WorldAgent, coin: number, near: 'seenFirst' | 'seen' | 'unseen' | 'bulk'): void {
  const T = state.commerce.trace;
  const w = T.ways[near === 'bulk' ? 'bulk' : wayOf(b, s, near)];
  const meters = Math.hypot(b.homeX - s.homeX, b.homeY - s.homeY) * state.scale.sizeM;
  w.deals++;
  w.coin += coin;
  w.meters += meters;
  if (b.territoryId === null || s.territoryId === null) w.noLand++;
  else if (b.territoryId !== s.territoryId) w.cross++;
  if (!b.tradedWith.has(s.id)) w.fresh++;
  let i = 0;
  while (i < DEAL_DISTANCES.length && meters >= DEAL_DISTANCES[i]) i++;
  T.distance[i]++;
  for (const [p, q] of [[b, s], [s, b]] as const) {
    if (p.tradedWith.has(q.id)) continue;
    p.tradedWith.add(q.id);
    if (p.tradedWith.size <= PARTNERS_MAX) T.partners[p.tradedWith.size]++;
  }
}

/** 交渉の引き金を1つ見た：条件ごとに数えるだけ（測定のみ。引き金を引くかは呼ぶ側が本人・住人の覚えから決め、ready として渡す） */
export function traceTrigger(t: TriggerTally, c: { ok: boolean; obstructed: boolean; recent: boolean; stress: boolean; loss: boolean }, ready: boolean): void {
  t.seen++;
  if (c.ok) t.ok++;
  if (c.obstructed) t.obstructed++;
  if (c.recent) t.recent++;
  if (c.stress) t.stress++;
  if (c.loss) t.loss++;
  const rest = c.obstructed && c.recent && c.stress && c.loss;
  if (rest && !c.ok) t.onlyOkShort++;
  if (ready) t.all++;
}
