/**
 * 社会の者（人間・山の民・海の民）の脅威への応じ方：逃げる・戦う（防衛）・狩りに向かう。
 *
 * 何に応じるか（ThreatPerception）：
 *  1. 知覚している脅威（目：threatSee を土台に見晴らし・霧・遮蔽、耳：脅威の立てる音・振動。ThreatPerception.threatSense）。いちばん近いものへ、従来どおりに応じる
 *  2. 見えていなければ、本人の記憶に残る脅威の場所（目撃・噂・記録）。向かう時も避ける時も、行き先・避ける先は記録された場所のまま。
 *     着いて見えなければ（記録の場所から arrive の内）それ以上は動かず、脅威の今の位置へは追尾しない
 *  3. どちらもなければ反応しない（獣を避けると決めただけで場所の記録がなければ、向きは作らない）
 * 反応の半径（逃げる 0.08・防衛 0.3・狩り 0.35・噂を行動に使う 300m）・脅威の強さ・被害は従来のまま。
 * 逃げる・向かうは、座標を直接動かさず、向かう点・離れる点を置く（ReactionMove）。次の Tick の通常移動が、身体の速さ・足元・勾配・荷・風・霧を通して押す。
 * 半径は、見えている脅威・記録の場所への行動の条件としてだけ読み、見えていない脅威を知る理由にはしない。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { THREAT_DEFINITIONS } from '../data/threats';
import { infoDistance } from '../data/informationChannels';
import { isHunter } from './SocietySystem';
import { GUIDE_RADIUS, tryGuide } from './BeastTalk';
import { setReaction, beginReactions, type ReactionKind } from './ReactionMove';
import { followInterpreter } from './InterpreterFollow';
import { meterScope } from './MeterScope';
import { noteActed } from './SpeakerTrust';
import { recalledThreat, seenThreatsByAgent, type RecalledThreat, type SeenThreat } from './ThreatPerception';
import {
  noteArrivedNothing, noteHiddenReaction, noteNoPlace, noteReactionTarget, noteRecalledReaction, noteSeenReaction, omniscientAction, type ThreatAction,
} from './ThreatPerceptionMeter';

/** 接触の距離 */
export const CONTACT = 0.025;
/** 人間が脅威に気づいて逃げる距離（行動の条件。見える距離ではない） */
const FLEE_RADIUS = 0.08;
/** 脅威の噂を聞いていた者が逃げ始める距離（従来の値。測定の比較にだけ使う） */
const FLEE_RADIUS_WARNED = 0.14;
/** 傭兵・武具を持つ者が脅威に向かう距離 */
const DEFEND_RADIUS = 0.3;
/** 飢えた海の民の大人は、脅威を狩りに向かう（体が強く、狩りが食料の中心。docs/threat-society-spec-2026-12-13.md） */
const HUNT_SATIETY = 70;
const HUNT_RADIUS = 0.35;

export function hunts(a: WorldAgent): boolean {
  return a.species === 'abyssal' && a.workCapacity > 0 && a.satiety < HUNT_SATIETY && a.energy > 30;
}

/** 脅威に向かって戦う側か（傭兵・武具を持つ大人） */
export function isDefender(a: WorldAgent): boolean {
  return a.workCapacity > 0 && (a.job === 'mercenary' || a.hasWeapon || isHunter(a));
}

/** 介入者が、この拍に戦うと決めた（engine/PlayerActs）。応じ方・打つ強さ・受ける傷は、戦う民と同じ */
const choseToFight = (state: SimulationWorldState, a: WorldAgent): boolean => state.players.fight?.agentId === a.id && a.workCapacity > 0;

/** 向かって戦うか：戦う者・襲撃を決めた者・飢えて狩る者（獲物になる脅威＝肉のあるもの） */
function engages(state: SimulationWorldState, a: WorldAgent, meat: number): { engage: boolean; action: ThreatAction } {
  const defender = isDefender(a) || a.spatial.raidUntil > state.tick || choseToFight(state, a);
  const hunting = hunts(a) && !isDefender(a) && meat > 0;
  return { engage: defender || hunting, action: defender ? '防衛' : '狩り' };
}

/** 逃げる：離れる点（脅威の位置か記録の場所）を置く。次の Tick の通常移動が、その点から離れる向きへ押す */
function flee(state: SimulationWorldState, a: WorldAgent, away: { x: number; y: number }, kind: ReactionKind): void {
  setReaction(state, a, { x: away.x, y: away.y, mode: 'flee', stop: 0, kind, action: '逃走' });
}

/** 毎ティック、社会の者の応じ方を処理する（processThreats の中で呼ぶ） */
export function reactToThreats(state: SimulationWorldState, prey: WorldAgent[], isPrey: (a: WorldAgent) => boolean): void {
  beginReactions(state);
  const hidden = new Set<WorldAgent>();
  const seen = seenThreatsByAgent(state, isPrey, hidden);
  const arrive = infoDistance(state.scale, 'arrive');
  const warnDist = infoDistance(state.scale, 'threatWarn');
  const radii = { flee: FLEE_RADIUS, fleeWarned: FLEE_RADIUS_WARNED, defend: DEFEND_RADIUS, hunt: HUNT_RADIUS };
  for (const a of prey) {
    let vis: SeenThreat | null = null;
    const list = seen.get(a);
    if (list) {
      a.spatial.threatSeen = state.tick;
      const chaser = hunts(a) || isDefender(a) || choseToFight(state, a);
      for (const s of list) {
        // 退く脅威は追わない。ただし狩る者・戦う者は、傷ついて退く獲物を追って仕留めにかかる
        if (s.t.retreating && !(chaser && s.t.wounded)) continue;
        vis = s;
        break;
      }
    }
    const rec = vis ? null : recalledThreat(state, a);
    // 通訳を頼っている者は、本人に見えている脅威か記憶に残る脅威の場所があれば、通訳のそばへ寄る（反応の力。全体の門・通訳の今の位置は使わない）
    if (a.spatial.interpreterId !== null) followInterpreter(state, a, vis !== null || (rec ?? recalledThreat(state, a)) !== null);
    if (vis) {
      reactToSeen(state, a, vis, recalledThreat(state, a) !== null);
      continue;
    }
    const acted = rec ? reactToRecalled(state, a, rec, arrive, warnDist) : null;
    // 測定のみ：距離は threatSee の内なのに霧・見晴らしで見えなかった脅威がいた人の、その Tick の反応
    if (hidden.has(a)) noteHiddenReaction(state, a, acted, rec);
    // 測定のみ（比較の測定が on の時だけ）：見えている脅威も使える記録の場所もなかった人のうち、これまでの全知の判定なら反応していた人
    if (!acted && meterScope.compare && state.threats.length > 0) {
      const old = omniscientAction(state, a, hunts(a), isDefender(a), radii);
      if (old) noteNoPlace(state, a, old, rec ? '記録はあるが行動条件の外' : '記録なし・使えない');
    }
  }
}

/** 見えている脅威への応じ方（従来どおり。最寄りの見えている脅威） */
function reactToSeen(state: SimulationWorldState, a: WorldAgent, vis: SeenThreat, alsoRecalled: boolean): void {
  const nearest = vis.t;
  const nd = vis.d;
  const def = THREAT_DEFINITIONS[nearest.kind];
  // 介入の跡（読むだけ。判断には使わない）
  const fight = choseToFight(state, a) ? state.players.fight! : null;
  if (fight) fight.seenM = nd * state.scale.sizeM;
  const hunting = hunts(a) && !isDefender(a);
  if (hunting && nearest.kind !== 'memory_jelly' && def.meat > 0 && (a.id + state.tick) % 24 === 0) state.threatEncounters.hunts[a.species]++;
  if (nd < GUIDE_RADIUS && tryGuide(state, a, nearest)) return;
  const { engage, action } = engages(state, a, def.meat);
  if (engage) {
    noteSeenReaction(state, a, action, nd, alsoRecalled);
    if (nd > CONTACT) {
      // 向かう点は、いま見えている脅威の位置。次の Tick の通常移動が押す（止まる距離は接触の半分。従来の止まり方と同じ）
      setReaction(state, a, { x: nearest.x, y: nearest.y, mode: 'approach', stop: CONTACT * 0.5, kind: '見えている脅威', action });
      noteReactionTarget(state, a, vis.by);
    } else {
      const harm = 0.6 * a.combatPower * (a.job === 'mercenary' ? 1.5 : 1) * (a.hasWeapon ? 1.5 : 1);
      nearest.hp -= harm;
      if (fight) fight.struck = { kind: nearest.kind, harm };
      nearest.lastHitBy = a.id;
    }
  } else if (nd < FLEE_RADIUS) {
    noteSeenReaction(state, a, '逃走', nd, alsoRecalled);
    flee(state, a, nearest, '見えている脅威');
    noteReactionTarget(state, a, vis.by);
    // 逃げきれずに捕まった大人は、素手でも抗う
    if (nd < CONTACT && a.workCapacity > 0) nearest.hp -= 0.15 * a.combatPower;
  }
}

/** 見えていない時：記憶に残る場所への応じ方。反応したら action を返す（何もしなければ null） */
function reactToRecalled(state: SimulationWorldState, a: WorldAgent, rec: RecalledThreat, arrive: number, warnDist: number): ThreatAction | null {
  const meat = rec.kind ? THREAT_DEFINITIONS[rec.kind].meat : 0;
  const d = Math.hypot(rec.x - a.x, rec.y - a.y);
  const { engage, action } = engages(state, a, rec.kind && rec.kind !== 'memory_jelly' ? meat : 0);
  if (engage) {
    // 向かう先は記録された場所。行動の条件（防衛 0.3・狩り 0.35 の内）は従来の値のまま
    if (d >= (hunts(a) ? HUNT_RADIUS : DEFEND_RADIUS)) return null;
    if (d <= arrive) {
      noteArrivedNothing(state, a, action, rec);
      return null;
    }
    const hunting = hunts(a) && !isDefender(a);
    if (hunting && (a.id + state.tick) % 24 === 0) state.threatEncounters.hunts[a.species]++;
    noteActed(state, rec.m);
    noteRecalledReaction(state, a, action, rec, d, { x: rec.x, y: rec.y });
    // 向かう点は記録された場所のまま（止まる距離は着いたとみなす距離の半分。従来の止まり方と同じ）
    setReaction(state, a, { x: rec.x, y: rec.y, mode: 'approach', stop: arrive * 0.5, kind: '記録の場所', action });
    return action;
  }
  // 逃げる：噂の場所の近く（既存の threatWarn の内）にいる者が、記録された場所から離れる。着いて見えなくても追わない
  if (d >= warnDist) return null;
  noteActed(state, rec.m);
  noteRecalledReaction(state, a, '逃走', rec, d, { x: rec.x, y: rec.y });
  flee(state, a, rec, '記録の場所');
  return '逃走';
}
