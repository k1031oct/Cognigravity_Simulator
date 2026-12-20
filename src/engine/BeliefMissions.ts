/**
 * 信念型ミッション（性質定義 6-2・6-4・6-6・6-7）
 *
 * 組織の構成員は、熱量に応じた間隔で、信念を軸に実現したい未来へ向けた課題を自分で起こす（特異点のあいだは倍の勢い）。
 * 信念型ごとに出る課題の種類と量が違い、それが世界の書き換えの実体になる：
 *   説く（全ての信念型）・掟を刻む（法典化型）・塩貨で味方につける（全買収型）・記録を焼き道具を壊す（純化型）・境の先を切り拓く（加速型）
 * 成功すれば熱量が増し、期限までに果たせなければ熱量が減って不満が残る（特異点の長にも不満が届く）。
 */

import { guessOf } from './WInference';
import { noteWI } from './WInferenceMeter';
import { dispose } from './WorkRounds';
import { isSocialBeing } from '../models/SpeciesSociety';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Organization } from '../models/OrganizationTypes';
import type { BeliefMissionKind } from '../models/BeliefTypes';
import { clamp } from '../utils/math';
import { wForce } from './WForces';
import { noteCausal } from './EmergenceMeter';
import { addGrievance } from './Grievance';
import { reportDeed } from './Renown';
import { bumpFamily } from './FamilyMeter';
import { perceivesPerson } from './InterpreterSense';
import { nearbyAgents } from './InformationPropagation';
import { engraveStele } from './OrganizationSystem';
import { noteW4Input } from './Upbringing';
import {
  BELIEF_MISSION_TICKS,
  BELIEF_REVIEW_TICKS,
  CODIFY_TICKS,
  FAILURE_GRIEVANCE,
  LEADER_FAILURE_GRIEVANCE,
  MISSION_CHARGE,
  ZEAL_ON_FAILURE,
  ZEAL_ON_SUCCESS,
  infoDistance,
  joinOrg,
  singularityOfOrg,
} from './BeliefSystem';

/** 説かれた人の考え方が、説く人へ寄る量（熱量1・近さ1のとき、見直しごと） */
const PREACH_PULL = 0.03;
/** 買う額（塩貨） */
const BUY_COST = 1;

/** 毎ティック呼ぶ。構成員それぞれが自分の見直しの日に、信念型ミッションを起こし・進める */
export function processBelief(state: SimulationWorldState): void {
  const phase = state.tick % BELIEF_REVIEW_TICKS;
  const orgs = new Map(state.organizations.map((o) => [o.id, o]));
  let byId: Map<number, WorldAgent> | null = null;
  for (const a of state.agents) {
    if (a.orgId === null || !isSocialBeing(a) || a.id % BELIEF_REVIEW_TICKS !== phase) continue;
    const org = orgs.get(a.orgId);
    if (!org || !org.creed) {
      a.beliefMission = null;
      continue;
    }
    byId ??= new Map(state.agents.map((x) => [x.id, x]));
    const leader = org.leaderId !== null ? byId.get(org.leaderId) : undefined;
    const boosted = singularityOfOrg(state, org.id) !== undefined;
    if (!a.beliefMission) {
      a.zealCharge += MISSION_CHARGE * a.zeal * (boosted ? 2 : 1);
      if (a.zealCharge < 1) continue;
      a.zealCharge = 0;
      const kind = chooseKind(state, a, org);
      a.beliefMission = {
        kind,
        orgId: org.id,
        since: state.tick,
        deadline: state.tick + (kind === 'codify' ? CODIFY_TICKS * 2 : BELIEF_MISSION_TICKS),
        targetId: null,
        startValue: a.discoveryPeak,
      };
    }
    advance(state, a, org, leader, byId);
  }
}

/** 信念型ごとの課題の出方：説く課題と、その信念型に固有の課題が交互に出る */
function chooseKind(state: SimulationWorldState, a: WorldAgent, org: Organization): BeliefMissionKind {
  const own: Record<string, BeliefMissionKind> = { codifier: 'codify', buyer: 'buy', purist: 'purge', accelerationist: 'vanguard' };
  return (Math.floor(state.tick / BELIEF_REVIEW_TICKS) + a.id) % 2 === 0 ? 'preach' : own[org.creed ?? 'purist'];
}

function advance(state: SimulationWorldState, a: WorldAgent, org: Organization, leader: WorldAgent | undefined, byId: Map<number, WorldAgent>): void {
  const m = a.beliefMission!;
  const near = infoDistance(state.scale, 'deedSee') * 0.6;
  let done = false;
  switch (m.kind) {
    case 'preach': {
      let target = m.targetId !== null ? byId.get(m.targetId) : undefined;
      // 続けて説く相手も、いま知覚している間だけ（2026-12-20 社会・組織の塊）
      if (!target || target.orgId === org.id || Math.hypot(target.x - a.x, target.y - a.y) > near || !perceivesPerson(state, a, target)) {
        target = nearestNonMember(state, a, org, near);
        m.targetId = target?.id ?? null;
      }
      if (!target) break;
      // 改宗の圧は説く人の熱量と、聞く側から見た引力で決まる。斥力が引力を上回る相手は耳を貸さない（WForces）。
      // 2026-12-20（WInference）：聞く側から見た引力・W の寄る先は、説く人の本物の W ではなく、聞く側本人の推量で。推量が無ければ W 由来の引力は 0（圧も寄りもない既定）
      const g = guessOf(target, a.id);
      noteWI(state, g ? '説法:聞く側の推量を使った' : '説法:聞く側に推量なしで既定（引力0）');
      const force = g ? wForce(target.w, g) : { pull: 0, push: 0 };
      if (force.push > force.pull) {
        noteCausal(state, 'w:説法を斥力で拒んだ');
        break;
      }
      const aff = force.pull;
      target.creedPressure += a.zeal * aff;
      const w4Before = target.w[3];
      if (g) for (let i = 0; i < 4; i++) target.w[i] = clamp(target.w[i] + (g[i] - target.w[i]) * PREACH_PULL * a.zeal * aff, -1, 1);
      // 出生した子の w4 の蓄積（測定のみ。Upbringing）
      if (target.upbringing) noteW4Input(state, target, w4Before, '説法', a.id, perceivesPerson(state, target, a));
      const s = singularityOfOrg(state, org.id);
      if (s && target.territoryId !== null && target.territoryId !== org.territoryId) {
        s.incursions[target.territoryId] = (s.incursions[target.territoryId] ?? 0) + 1;
      }
      if (target.creedPressure >= 1) {
        target.creedPressure = 0;
        if (joinOrg(state, org, target, a)) {
          state.beliefStats.converts++;
          noteConvert(state, target, leader ?? a);
          if (s) s.converts++;
          done = true;
        }
      }
      break;
    }
    case 'codify': {
      const t = state.territories.find((x) => x.id === org.territoryId && x.ruinTick === null);
      if (t && Math.hypot(a.x - t.x, a.y - t.y) <= t.radius && state.tick - m.since >= CODIFY_TICKS) {
        engraveStele(state, a, a.x, a.y, `『${org.name}』の掟`);
        state.beliefStats.steles++;
        done = true;
      }
      break;
    }
    case 'buy': {
      const target = nearestNonMember(state, a, org, near, true);
      if (!target || a.wealth < BUY_COST * 2) break;
      a.wealth -= BUY_COST;
      target.wealth += BUY_COST;
      target.creedPressure += 0.5;
      state.beliefStats.bribes++;
      if (target.creedPressure >= 1) {
        target.creedPressure = 0;
        if (joinOrg(state, org, target, a)) {
          state.beliefStats.converts++;
          noteConvert(state, target, leader ?? a);
        }
      }
      done = true;
      break;
    }
    case 'purge': {
      const i = state.infoRecords.findIndex(
        (r) => r.kind !== 'SHIOHAKU_CRYSTAL_OR_SALT_STATUE' && r.cycle === state.cycleCount && Math.hypot(r.x - a.x, r.y - a.y) <= near
      );
      if (i >= 0) {
        state.infoRecords.splice(i, 1);
        state.beliefStats.recordsBurned++;
        done = true;
      } else if (a.larder.tools >= 1) {
        // 記録がなければ自分の道具を壊して誓いを示す（倉庫はない）
        a.larder.tools -= 1;
        dispose(state, a, 'tools', 1, 'self');
        done = true;
      }
      break;
    }
    case 'vanguard':
      // 自分がまだ踏み込んだことのない深さまで境を越えた
      done = a.discoveryPeak > m.startValue;
      break;
  }
  const s = singularityOfOrg(state, org.id);
  if (done) {
    a.beliefMission = null;
    a.zeal = Math.min(1, a.zeal + ZEAL_ON_SUCCESS);
    state.beliefStats.missionsDone++;
    if (s) s.missionsDone++;
    if (m.kind !== 'preach' || s) reportDeed(state, a, 'belief', s ? 2 : 1, `#${a.id}が『${org.name}』の信念のために動いた`);
    return;
  }
  if (state.tick < m.deadline) return;
  a.beliefMission = null;
  a.zeal = Math.max(0, a.zeal - ZEAL_ON_FAILURE);
  addGrievance(a, FAILURE_GRIEVANCE);
  state.beliefStats.missionsFailed++;
  if (s) {
    s.missionsFailed++;
    if (leader) addGrievance(leader, LEADER_FAILURE_GRIEVANCE);
  }
}

/** 改宗を種族別に数える（説いた組織の長と種族が違えば、種族を越えた改宗） */
function noteConvert(state: SimulationWorldState, convert: WorldAgent, leader: WorldAgent): void {
  const ss = state.speciesSociety;
  ss.converts[convert.species]++;
  if (convert.species !== leader.species) ss.crossConverts++;
}

function nearestNonMember(state: SimulationWorldState, a: WorldAgent, org: Organization, near: number, poorest = false): WorldAgent | undefined {
  let best: WorldAgent | undefined;
  let bestKey = Infinity;
  // 候補は説く本人の近く（既存の空間の区切り nearbyAgents）だけ。全個体の配列は走査しない
  for (const o of nearbyAgents(state, a.x, a.y, near)) {
    if (o === a || !isSocialBeing(o) || o.orgId === org.id) continue;
    if (Math.abs(o.x - a.x) > near || Math.abs(o.y - a.y) > near) continue;
    const d = Math.hypot(o.x - a.x, o.y - a.y);
    if (d > near) continue;
    // 説く・買う相手は、説く本人がいま知覚している人だけ（距離だけで選ばない。2026-12-20 社会・組織の塊）
    if (!perceivesPerson(state, a, o)) {
      bumpFamily(state, '社会組織:説法の相手:見送った（距離の内だが説く本人が知覚していない）');
      continue;
    }
    const key = poorest ? o.wealth : d;
    if (key < bestKey) {
      bestKey = key;
      best = o;
    }
  }
  return best;
}
