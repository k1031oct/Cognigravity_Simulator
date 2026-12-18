/**
 * 隊の者（率いる者・護衛）が隊商について歩く先（同行・護送）。SocietySystem.moveCaravans から、隊商が進んだ後に1人1回。
 *
 * 行き先（本人の務め task の x・y）を書き換えるのは、本人が隊商をいま実際に知覚できている時だけ（既存の視界の定義
 * space/Sight.sightReach の「人」の大きさで、隊商の位置を見る。隊商は人と荷の一団で、新しい見え方の定義は置いていない）。
 * 知覚できなければ、行き先は前のまま＝本人が保持している場所（最後に見た隊商の位置、まだ見ていなければ知らされた出発地）。
 * そこに着いて隊商が見えなければ、それ以上は追わない（隊商の今の位置へは追尾しない）。
 * 本人の座標は書かない。歩みは通常の移動（AgentInteraction）が速度・地形・荷・身体を通して決める。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Caravan } from '../models/SocietyTypes';
import { infoDistance } from '../data/informationChannels';
import { sightReach } from './space/Sight';
import { noteCaravanFollow, noteCaravanGap, type CaravanRole } from './CopresenceMeter';

export function followCaravan(state: SimulationWorldState, a: WorldAgent, c: Caravan): void {
  const t = a.task;
  if (!t) return;
  const role: CaravanRole = a.id === c.leaderId ? '率いる者' : t.kind === 'quest' ? '護衛（依頼）' : '護衛（守りの契約）';
  const M = state.scale.sizeM;
  const d = Math.hypot(c.x - a.x, c.y - a.y);
  if (role === '率いる者') noteCaravanGap(state, d * M);
  if (d <= sightReach(state, a, 'person', c.x, c.y)) {
    t.x = c.x;
    t.y = c.y;
    noteCaravanFollow(state, role, '知覚中（見えている隊商の位置へ）', 0);
    return;
  }
  // 測定のみ：保持している場所と隊商の今の実際の位置の差（判断には使わない）
  const off = Math.hypot(c.x - t.x, c.y - t.y) * M;
  const atHeld = Math.hypot(t.x - a.x, t.y - a.y) <= infoDistance(state.scale, 'arrive');
  noteCaravanFollow(state, role, atHeld ? '到着時不在（保持している場所に着いたが隊商が見えない。追尾しない）' : '保持している場所へ（最後に見た場所・知らされた出発地）', off);
}
