/**
 * 社会の者（人間・山の民・海の民）の脅威への応じ方：逃げる・戦う（防衛）・狩りに向かう。
 *
 * 何に応じるか（ThreatPerception）：
 *  1. 見えている脅威（既存の見える距離の内）。いちばん近いものへ、従来どおりに応じる
 *  2. 見えていなければ、本人の記憶に残る脅威の場所（目撃・噂・記録）。向かう時も避ける時も、行き先・避ける先は記録された場所のまま。
 *     着いて見えなければ（記録の場所から arrive の内）それ以上は動かず、脅威の今の位置へは追尾しない
 *  3. どちらもなければ反応しない（獣を避けると決めただけで場所の記録がなければ、向きは作らない）
 * 反応の半径（逃げる 0.08・防衛 0.3・狩り 0.35・噂を行動に使う 300m）・歩幅・速度・脅威の強さ・被害は従来のまま。
 * 半径は、見えている脅威・記録の場所への行動の条件としてだけ読み、見えていない脅威を知る理由にはしない。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { THREAT_DEFINITIONS } from '../data/threats';
import { infoDistance } from '../data/informationChannels';
import { clamp } from '../utils/math';
import { isHunter } from './SocietySystem';
import { GUIDE_RADIUS, tryGuide } from './BeastTalk';
import { noteKidShift } from './ChildMoveMeter';
import { noteThreatShift } from './ThreatShiftMeter';
import { noteActed } from './SpeakerTrust';
import { recalledThreat, seenThreatsByAgent, type RecalledThreat, type SeenThreat } from './ThreatPerception';
import {
  noteArrivedNothing, noteFleeEdge, noteNoPlace, noteRecalledReaction, noteSeenReaction, omniscientAction, type ThreatAction,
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
/** 逃げる一歩 */
const FLEE_STEP = 0.005;

export function hunts(a: WorldAgent): boolean {
  return a.species === 'abyssal' && a.workCapacity > 0 && a.satiety < HUNT_SATIETY && a.energy > 30;
}

/** 脅威に向かって戦う側か（傭兵・武具を持つ大人） */
export function isDefender(a: WorldAgent): boolean {
  return a.workCapacity > 0 && (a.job === 'mercenary' || a.hasWeapon || isHunter(a));
}

/** 向かう歩幅（海の民は泳ぎも足も速く、手負いの獲物に追いつける） */
const approachStep = (a: WorldAgent): number => (a.species === 'abyssal' ? 0.01 : 0.006);

/** 向かって戦うか：戦う者・襲撃を決めた者・飢えて狩る者（獲物になる脅威＝肉のあるもの） */
function engages(state: SimulationWorldState, a: WorldAgent, meat: number): { engage: boolean; action: ThreatAction } {
  const defender = isDefender(a) || a.spatial.raidUntil > state.tick;
  const hunting = hunts(a) && !isDefender(a) && meat > 0;
  return { engage: defender || hunting, action: defender ? '防衛' : '狩り' };
}

/** 逃げる一歩（離れる向き。範囲は世界の物理境界 0.02〜0.98 だけ。帯の端では切らない） */
function flee(state: SimulationWorldState, a: WorldAgent, from: { x: number; y: number }, away: { x: number; y: number }, d: number, radius: number, basis: string): void {
  const fx = a.x;
  const fy = a.y;
  const rawX = a.x - ((away.x - a.x) / Math.max(d, 1e-6)) * FLEE_STEP;
  const rawY = a.y - ((away.y - a.y) / Math.max(d, 1e-6)) * FLEE_STEP;
  a.x = clamp(rawX, 0.02, 0.98);
  a.y = clamp(rawY, 0.02, 0.98);
  noteKidShift(state, a, '脅威から逃げた', FLEE_STEP, Math.hypot(a.x - fx, a.y - fy));
  noteThreatShift(state, a, '逃げる一歩', FLEE_STEP, from, away, radius, '逃走', basis);
  noteFleeEdge(state, a, from, { x: rawX, y: rawY });
}

/** 毎ティック、社会の者の応じ方を処理する（processThreats の中で呼ぶ） */
export function reactToThreats(state: SimulationWorldState, prey: WorldAgent[], isPrey: (a: WorldAgent) => boolean): void {
  const seen = seenThreatsByAgent(state, isPrey);
  const arrive = infoDistance(state.scale, 'arrive');
  const warnDist = infoDistance(state.scale, 'threatWarn');
  const radii = { flee: FLEE_RADIUS, fleeWarned: FLEE_RADIUS_WARNED, defend: DEFEND_RADIUS, hunt: HUNT_RADIUS };
  for (const a of prey) {
    let vis: SeenThreat | null = null;
    const list = seen.get(a);
    if (list) {
      const chaser = hunts(a) || isDefender(a);
      for (const s of list) {
        // 退く脅威は追わない。ただし狩る者・戦う者は、傷ついて退く獲物を追って仕留めにかかる
        if (s.t.retreating && !(chaser && s.t.wounded)) continue;
        vis = s;
        break;
      }
    }
    if (vis) {
      reactToSeen(state, a, vis, recalledThreat(state, a) !== null);
      continue;
    }
    const rec = recalledThreat(state, a);
    const acted = rec ? reactToRecalled(state, a, rec, arrive, warnDist) : null;
    // 測定のみ：見えている脅威も使える記録の場所もなかった人のうち、これまでの全知の判定なら反応していた人
    if (!acted && state.threats.length > 0) {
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
  const hunting = hunts(a) && !isDefender(a);
  if (hunting && nearest.kind !== 'memory_jelly' && def.meat > 0 && (a.id + state.tick) % 24 === 0) state.threatEncounters.hunts[a.species]++;
  if (nd < GUIDE_RADIUS && tryGuide(state, a, nearest)) return;
  const { engage, action } = engages(state, a, def.meat);
  if (engage) {
    noteSeenReaction(state, a, action, nd, alsoRecalled);
    if (nd > CONTACT) {
      const step = Math.min(approachStep(a), nd - CONTACT * 0.5);
      const from = { x: a.x, y: a.y };
      a.x += ((nearest.x - a.x) / nd) * step;
      a.y += ((nearest.y - a.y) / nd) * step;
      noteKidShift(state, a, '脅威へ向かった', step);
      noteThreatShift(state, a, '向かう一歩', step, from, nearest, DEFEND_RADIUS, action, '見えている');
    } else {
      nearest.hp -= 0.6 * a.combatPower * (a.job === 'mercenary' ? 1.5 : 1) * (a.hasWeapon ? 1.5 : 1);
      nearest.lastHitBy = a.id;
    }
  } else if (nd < FLEE_RADIUS) {
    noteSeenReaction(state, a, '逃走', nd, alsoRecalled);
    flee(state, a, { x: a.x, y: a.y }, nearest, nd, FLEE_RADIUS, '見えている');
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
    const step = Math.min(approachStep(a), d - arrive * 0.5);
    const from = { x: a.x, y: a.y };
    a.x += ((rec.x - a.x) / d) * step;
    a.y += ((rec.y - a.y) / d) * step;
    noteActed(state, rec.m);
    noteRecalledReaction(state, a, action, rec, d, { x: rec.x, y: rec.y });
    noteKidShift(state, a, '脅威へ向かった', step);
    noteThreatShift(state, a, '向かう一歩', step, from, rec, DEFEND_RADIUS, action, '記録の場所');
    return action;
  }
  // 逃げる：噂の場所の近く（既存の threatWarn の内）にいる者が、記録された場所から離れる。着いて見えなくても追わない
  if (d >= warnDist) return null;
  noteActed(state, rec.m);
  noteRecalledReaction(state, a, '逃走', rec, d, { x: rec.x, y: rec.y });
  flee(state, a, { x: a.x, y: a.y }, rec, d, warnDist, '記録の場所');
  return '逃走';
}
