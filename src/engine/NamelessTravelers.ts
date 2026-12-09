/**
 * 名もなき旅人（ISSUE-05）
 *
 * 『名もなき旅人』は一人の偉人の名ではなく、文明紀が終わる瞬間（最後の人間が世を去った時）にそこに残っていた者たちの総称。
 * 最後の人間たちと、海・山へ還った元人間を含む。
 * 旅人のうち語られている者の持ち物は、物語を運ぶ物として世界に残る（人→物の経路。WorldObjects）。
 * 次の文明紀へは、物と物語の両方が残ったものが遺物として渡る。個数の上限は置かない（性質定義 10-4・11-4）。
 */

import type { NamelessTraveler } from '../models/types';
import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { personName } from '../data/organizations';
import { objectFromPerson } from './WorldObjects';

function isTraveler(a: WorldAgent): boolean {
  return a.species === 'human' || a.formerHuman;
}

function displayNameOf(state: SimulationWorldState, a: WorldAgent): string {
  return `${personName(state.worldSeed, a.id)}（${a.getOriginLabel()} #${a.id}）`;
}

/**
 * 文明紀の終わりの瞬間に呼ぶ。名もなき旅人を確定し、語られている旅人の持ち物を物として残す。
 * 返り値は記録に添える一文。
 */
export function concludeWithNamelessTravelers(state: SimulationWorldState, lastHumans: readonly WorldAgent[]): string {
  const travelers = [...lastHumans, ...state.agents.filter(isTraveler)];
  state.namelessTravelers = travelers.map((a) => ({
    agentId: a.id,
    displayName: displayNameOf(state, a),
    species: a.species,
    w: [...a.w] as NamelessTraveler['w'],
  }));
  const objects = travelers.map((a) => objectFromPerson(state, a, '旅の果てに残った')).filter((o) => o !== null);
  appendWorldLog(
    state,
    `🧳【名もなき旅人】世界の終わりに残っていたのは${travelers.length}人。彼らはまとめて『名もなき旅人』と呼ばれることになります。`,
    'text-slate-100'
  );
  const relicText =
    objects.length > 0
      ? `語られていた旅人の持ち物『${objects.map((o) => o!.name).join('』『')}』が残された。`
      : '物語を運ぶ持ち物は残されなかった。';
  return `最後まで残った${travelers.length}人は『名もなき旅人』として語られる。${relicText}`;
}
