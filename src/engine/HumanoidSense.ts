/**
 * 人型を成したばかりの山の民（性質定義 9-2）が、潮珀に触れて意識を得ようとする時に「どの海の民へ向かうか」を、本人の知覚と記憶に閉じる。
 *
 * 向かえるのは二つだけ：
 *  - いま知覚している海の民（既存の視界の定義 InterpreterSense.perceivesPerson。候補は空間の区切りの近くの者だけで、全個体は走査しない）
 *  - 知覚した海の民を最後に見た場所（WorldAgent.seekX/Y/seekSeen）。着いても誰も知覚できなければ忘れる（触れる距離は既存の AWARENESS_TOUCH）
 * どちらもなければ呼ぶ側の既存の徘徊に落ちる。知覚していない海の民の今の位置は使わない。新しい閾値・確率・台本は置いていない。
 * 潮珀の結節（場所）は今回は変えていない（全結節の距離のまま）。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { nearbyAgents } from './InformationPropagation';
import { perceivesPerson } from './InterpreterSense';
import { clearReach } from './space/Sight';

/** 本人がいま知覚している海の民のうち最も近い者と距離（いなければ null／Infinity） */
export function nearestPerceivedAbyssal(state: SimulationWorldState, a: WorldAgent): { o: WorldAgent | null; d: number } {
  const r = clearReach(state, a, 'person');
  let best: WorldAgent | null = null;
  let bd = Infinity;
  for (const o of nearbyAgents(state, a.x, a.y, r)) {
    if (o === a || o.species !== 'abyssal') continue;
    const d = Math.hypot(o.x - a.x, o.y - a.y);
    if (d > r || d >= bd) continue;
    if (!perceivesPerson(state, a, o)) continue;
    best = o;
    bd = d;
  }
  return { o: best, d: bd };
}

/** 知覚した海の民を、最後に見た場所として覚える */
export function holdSeen(state: SimulationWorldState, a: WorldAgent, o: WorldAgent): void {
  a.seekX = o.x;
  a.seekY = o.y;
  a.seekSeen = state.tick;
}

/** 最後に見た場所（持っていなければ null）。着いても誰も知覚できなければ忘れる（touch は既存の触れる距離） */
export function heldSeekPlace(a: WorldAgent, touch: number, perceivedNone: boolean): { x: number; y: number } | null {
  if (a.seekSeen < 0) return null;
  if (perceivedNone && Math.hypot(a.seekX - a.x, a.seekY - a.y) <= touch) {
    a.seekSeen = -1;
    return null;
  }
  return { x: a.seekX, y: a.seekY };
}
