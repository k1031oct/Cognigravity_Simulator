/**
 * 通訳（山の民などの獣の言葉の通じる者に頼る）まわりの、「相手がどこにいるか」を知る経路。
 *
 * 知れるのは二つだけ：
 *  - 実際に知覚している相手：既存の視界の定義（space/Sight.sightReach。見晴らし・霧・間の地面と建物の遮蔽・種族の目と耳）で見て取れる範囲の内にいる人
 *  - 本人が覚えている場所：本人の見えたものの記憶（spatial.seen。人は PERSON_MEMORY の間）に残る、最後に見た場所。相手が今もそこにいるかは分からない
 * 知覚していない相手の今の位置・今も生きているか・全体に脅威がいるか、は使わない。新しい半径・確率・記憶は置いていない。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { remembers, sightReach } from './space/Sight';

/** a が o をいま知覚しているか（既存の視界：人として見えるか音で分かる距離の内） */
export function perceivesPerson(state: SimulationWorldState, a: WorldAgent, o: WorldAgent): boolean {
  const d = Math.hypot(o.x - a.x, o.y - a.y);
  return d <= sightReach(state, a, 'person', o.x, o.y);
}

export interface PersonFix {
  x: number;
  y: number;
  /** 見えている（いまの位置）／最後に見た場所（記憶） */
  how: 'perceived' | 'held';
}

/**
 * a が、id が oid の人の場所として使えるもの。o＝その人（世界にいれば。見えているかの判定にだけ使う）。
 * 見えていなければ、本人の見えたものの記憶の最後に見た場所だけ。どちらもなければ null（方向を作らない）
 */
export function personFix(state: SimulationWorldState, a: WorldAgent, oid: number, o: WorldAgent | undefined): PersonFix | null {
  if (o && perceivesPerson(state, a, o)) return { x: o.x, y: o.y, how: 'perceived' };
  const seen = a.spatial.seen.get(oid);
  if (seen && seen.kind === 'person' && remembers(state, seen)) return { x: seen.x, y: seen.y, how: 'held' };
  return null;
}
