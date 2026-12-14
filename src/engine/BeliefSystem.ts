/**
 * 信念（性質定義 6）
 *
 * 1. 熱量は個人の値（WorldAgent.zeal）。組織の結成・加入のとき、長と考え方が近いほど多く宿り、
 *    その後は信念型ミッションの成否で増減する（一律に薄れることはない）。
 * 2. 信念型ミッション：組織の構成員は熱量に応じて、信念を軸に実現したい未来へ向けた課題を自分で起こす。
 *    種類と出る量が信念型ごとに違い、これが「公理の書き換え」の実体になる（社会効果としては持たない）：
 *      説く（全て）／掟を刻む（法典化型）／塩貨で味方につける（全買収型）／記録を焼き道具を壊す（純化型）／境の先を切り拓く（加速型）
 *    説かれた人には、説く人の熱量と二人の考え方の近さだけ改宗の圧が溜まり、近くにいるだけで考え方が少し寄る（伝播）。
 *    圧が満ちると、その人は組織に加わる（改宗は現象として起きる）。
 * 3. 特異点：組織の長の W の突出した軸が、属する国（国がなければ領域）の住人の平均から外れている度合いに、
 *    本人の不満を足した値が臨界を超えたとき、長は特異点になる。冷却期間はなく、同時にいくつ立ってもよい。
 *    特異点のあいだ、構成員の信念型ミッションは倍の勢いで起き、失敗は長の不満になる。
 * 4. 特異点の終わり：長が、自分より熱量の高い構成員に長を継いだとき（継承）。組織は思想として続く。
 *    継げないまま、特異点になってから溜まった不満が臨界（本人の W で決まる）を超えると崩壊し、組織は砕ける。
 *    住人の W を平均へ書き戻す「揺り戻し」はしない。
 * 5. 戦と生存：組織の本拠が戦のさなかにあると、構成員の熱量は冷めていく（熱量が高いほどゆっくり、2次の曲線）。
 *    腹を空かせ、熱量の低い構成員は、組織より生きることを選んで離れる。
 *    戦い・外交への固定効果はない。構成員がよその領域で信念を説いた出来事が、関係を張り詰めさせる（beliefDrift）。
 */

import { isSocialBeing } from '../models/SpeciesSociety';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Territory } from '../models/TerritoryTypes';
import { territoryLabel } from '../models/TerritoryTypes';
import type { Organization, PolityRelation } from '../models/OrganizationTypes';
import type { BeliefMission, BeliefMissionKind, BeliefSingularity } from '../models/BeliefTypes';
import { CREED_LABELS } from '../models/BeliefTypes';
import { ORG_MAX_MEMBERS, personName } from '../data/organizations';
import { infoDistance } from '../data/informationChannels';
import { addOrgRecord, engraveStele } from './OrganizationSystem';
import { addGrievance } from './Grievance';
import { reportDeed } from './Renown';
import { clamp } from '../utils/math';
import { groupForces, wForce } from './WForces';
import { lostWithoutOwner } from './OwnedStock';

/* ─────────────────────────── 定数 ─────────────────────────── */

/** 加わったときに宿る熱量（長と考え方が完全に一致したとき） */
const ZEAL_ON_JOIN = 0.5;
const ZEAL_ON_SUCCESS = 0.06;
const ZEAL_ON_FAILURE = 0.04;
const FAILURE_GRIEVANCE = 3;
/** 特異点の長が、構成員の失敗1つで受ける不満 */
const LEADER_FAILURE_GRIEVANCE = 1.5;
/** 信念型ミッションの間隔：熱量1の人は見直しごとにこれだけ溜まり、1 で次の課題を起こす */
const MISSION_CHARGE = 0.12;
const MISSION_TICKS = 60;
const CODIFY_TICKS = 30;
const REVIEW_TICKS = 10;
/**
 * 特異点の臨界：偏差（単位の人々の広がりで測る）/ Z_SCALE ＋ 不満の重み×不満/100 が 1 を超える。
 * 人々の考え方は暮らしの中で寄り合うので、外れ方は絶対値ではなく、その単位の広がりと比べて測る
 */
export const W_CRIT = 1;
const Z_SCALE = 4;
const GRIEVANCE_WEIGHT = 0.4;
const MIN_SPREAD = 0.01;
const MIN_MEMBERS = 5;
/** 崩壊の臨界：特異点になってから溜まった不満がこれを超える（w4 の高い＝待てる人ほど高い） */
const COLLAPSE_BASE = 25;
const COLLAPSE_PATIENCE = 40;
/** 戦のあいだの熱量の冷め方（見直しごと、熱量0のとき） */
const WAR_COOL = 0.08;
/** 生きることを選ぶ：食料値と熱量の境 */
const SURVIVAL_SATIETY = 30;
const SURVIVAL_ZEAL = 0.3;
const MAX_SINGULARITIES_KEPT = 40;
/** 外交の関係を張り詰めさせる、よその領域で説いた出来事1回の重さ */
const INCURSION_DRIFT = 0.03;

/* ─────────────────────────── 共通 ─────────────────────────── */

export function activeSingularities(state: SimulationWorldState): BeliefSingularity[] {
  return state.singularities.filter((s) => s.endedTick === null);
}

/** 後方互換（観測用）：最も新しく立った、続いている特異点 */
export function activeSingularity(state: SimulationWorldState): BeliefSingularity | undefined {
  const xs = activeSingularities(state);
  return xs[xs.length - 1];
}

/** その領域を本拠にする、続いている特異点（観測用） */
export function creedOfTerritory(state: SimulationWorldState, territoryId: number | null): BeliefSingularity | undefined {
  if (territoryId === null) return undefined;
  return activeSingularities(state).find((s) => s.seatId === territoryId);
}

export function singularityOfOrg(state: SimulationWorldState, orgId: number): BeliefSingularity | undefined {
  return state.singularities.find((s) => s.endedTick === null && s.orgId === orgId);
}

const nameOf = (state: SimulationWorldState, a: WorldAgent): string => `${personName(state.worldSeed, a.id)}（#${a.id}）`;

function liveTerritory(state: SimulationWorldState, id: number | null): Territory | undefined {
  return id === null ? undefined : state.territories.find((t) => t.id === id && t.ruinTick === null);
}

/**
 * 組織に加わったとき（結成・加入・改宗）に熱量が宿る：実際に接触した構成員から感じる引力が強いほど多い。
 * 構成員と接触の記憶がなければ、引き入れた本人（via）からの引力。集団の平均 W は使わない（WForces）
 */
export function kindleZeal(a: WorldAgent, members: readonly WorldAgent[], via?: WorldAgent | null): void {
  const f = groupForces(a, members) ?? (via && via !== a ? wForce(a.w, via.w) : null);
  a.zeal = Math.max(a.zeal, ZEAL_ON_JOIN * (f?.pull ?? 0));
}

export function joinOrg(state: SimulationWorldState, org: Organization, a: WorldAgent, via: WorldAgent | null): boolean {
  if (a.orgId === org.id || org.memberIds.length >= ORG_MAX_MEMBERS * 3) return false;
  if (a.orgId !== null) {
    const old = state.organizations.find((o) => o.id === a.orgId);
    if (old) {
      if (old.leaderId === a.id) return false;
      old.memberIds = old.memberIds.filter((id) => id !== a.id);
    }
  }
  a.orgId = org.id;
  org.memberIds = [...org.memberIds, a.id].sort((x, y) => x - y);
  org.peakMembers = Math.max(org.peakMembers, org.memberIds.length);
  const byId = new Map(state.agents.map((x) => [x.id, x]));
  kindleZeal(a, org.memberIds.map((id) => byId.get(id)).filter((x): x is WorldAgent => x !== undefined), via);
  return true;
}

function leaveOrg(org: Organization, a: WorldAgent): void {
  org.memberIds = org.memberIds.filter((id) => id !== a.id);
  a.orgId = null;
  a.beliefMission = null;
}

/** 単位（属する国、なければ領域。どこにも属さなければ人間全体）の住人の W の平均と広がり */
export function unitStats(state: SimulationWorldState, territoryId: number | null): { mean: number[]; sd: number[] } {
  const t = liveTerritory(state, territoryId);
  const nation = t && t.nationId !== null ? state.nations.find((n) => n.id === t.nationId) : undefined;
  const ids = new Set(nation ? nation.territoryIds : t ? [t.id] : []);
  const res = state.agents.filter((a) => isSocialBeing(a) && (ids.size === 0 || (a.territoryId !== null && ids.has(a.territoryId))));
  const n = Math.max(1, res.length);
  const mean = [0, 1, 2, 3].map((i) => res.reduce((s, a) => s + a.w[i], 0) / n);
  const sd = [0, 1, 2, 3].map((i) => Math.sqrt(res.reduce((s, a) => s + (a.w[i] - mean[i]) ** 2, 0) / n));
  return { mean, sd };
}

/** 単位の人々と比べて、その人の W がどの軸でどれだけ外れているか（広がりで測った偏差） */
export function distinctiveAxis(a: WorldAgent, stats: { mean: number[]; sd: number[] }): { axis: 0 | 1 | 2 | 3; z: number } {
  let axis: 0 | 1 | 2 | 3 = 0;
  let z = -1;
  for (let i = 0; i < 4; i++) {
    const zi = Math.abs(a.w[i] - stats.mean[i]) / Math.max(stats.sd[i], MIN_SPREAD);
    if (zi > z) {
      z = zi;
      axis = i as 0 | 1 | 2 | 3;
    }
  }
  return { axis, z };
}

/* ─────────────────────────── 組織の見直しごと ─────────────────────────── */

/** 組織の見直しから呼ぶ（長が決まったあと、外交の前）：特異点の成立・継承・崩壊、戦の冷め、生存の天秤 */
export function reviewBeliefs(state: SimulationWorldState): void {
  const byId = new Map(state.agents.filter(isSocialBeing).map((a) => [a.id, a]));
  const atWar = new Set<number>();
  for (const r of state.relations) {
    if (r.status !== 'war') continue;
    for (const key of [r.a, r.b]) {
      if (key.startsWith('t')) atWar.add(Number(key.slice(1)));
      else for (const id of state.nations.find((n) => `n${n.id}` === key)?.territoryIds ?? []) atWar.add(id);
    }
  }

  for (const org of [...state.organizations]) {
    const ms = org.memberIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => a !== undefined);
    // 戦のさなかの組織では熱量が冷めていく（高いほどゆっくり）。冷めきった人と、生きることを選んだ人は離れる
    const warring = org.territoryId !== null && atWar.has(org.territoryId);
    for (const a of ms) {
      if (a.id === org.leaderId) continue;
      if (warring) {
        a.zeal = Math.max(0, a.zeal - WAR_COOL * (1 - a.zeal) * (1 - a.zeal));
        if (a.zeal < 0.05) {
          leaveOrg(org, a);
          state.beliefStats.cooledInWar++;
          continue;
        }
      }
      if (a.satiety < SURVIVAL_SATIETY && a.zeal < SURVIVAL_ZEAL) {
        leaveOrg(org, a);
        state.beliefStats.leftToSurvive++;
      }
    }

    const s = singularityOfOrg(state, org.id);
    const leader = org.leaderId !== null ? byId.get(org.leaderId) : undefined;
    if (s) {
      upkeep(state, s, org, leader, byId);
      continue;
    }
    if (!leader || org.creedAxis === undefined || ms.length < MIN_MEMBERS) continue;
    const seat = liveTerritory(state, org.territoryId);
    if (!seat) continue;
    const stats = unitStats(state, seat.id);
    const z = Math.abs(leader.w[org.creedAxis] - stats.mean[org.creedAxis]) / Math.max(stats.sd[org.creedAxis], MIN_SPREAD);
    if (z / Z_SCALE + GRIEVANCE_WEIGHT * (leader.grievance / 100) >= W_CRIT) rise(state, org, leader, seat, z);
  }
}

function rise(state: SimulationWorldState, org: Organization, leader: WorldAgent, seat: Territory, deviation: number): void {
  const creed = org.creed ?? 'purist';
  const label = CREED_LABELS[creed];
  const s: BeliefSingularity = {
    id: state.beliefStats.nextId++,
    archetype: creed,
    axis: org.creedAxis ?? 3,
    leaderId: leader.id,
    leaderName: nameOf(state, leader),
    title: `${label.title}・${personName(state.worldSeed, leader.id)}`,
    orgId: org.id,
    orgName: org.name,
    seatId: seat.id,
    seatName: territoryLabel(seat),
    deviation,
    riseGrievance: leader.grievance,
    startTick: state.tick,
    cycle: state.cycleCount,
    missionsDone: 0,
    missionsFailed: 0,
    converts: 0,
    incursions: {},
    endedTick: null,
    outcome: null,
    heirName: null,
    leaderSpecies: leader.species,
  };
  s.accumulated = 0;
  state.speciesSociety.beliefRisen[leader.species]++;
  state.singularities.push(s);
  if (state.singularities.length > MAX_SINGULARITIES_KEPT) {
    const i = state.singularities.findIndex((x) => x.endedTick !== null);
    if (i >= 0) state.singularities.splice(i, 1);
  }
  state.beliefStats.risen++;
  const text = `『${org.name}』の${nameOf(state, leader)}の信念（${label.w}が『${territoryLabel(seat)}』の人々の広がりの ${deviation.toFixed(1)} 倍外れ、不満 ${Math.round(leader.grievance)}）が臨界を超え、${label.kind}の特異点「${s.title}」となりました。`;
  addOrgRecord(state, 'belief', s.title, text, 'text-rose-300');
  reportDeed(state, leader, 'belief', 3, text);
}

function upkeep(state: SimulationWorldState, s: BeliefSingularity, org: Organization, leader: WorldAgent | undefined, byId: Map<number, WorldAgent>): void {
  if (!leader || leader.id !== s.leaderId) {
    // 担い手が世を去った・長が代わった：長の座が熱量で選ばれた次の長に移っていれば、それも継承
    const heir = org.leaderId !== null ? byId.get(org.leaderId) : undefined;
    end(state, s, heir ? '継承' : '担い手の喪失', heir ? `「${s.title}」の長の座は${nameOf(state, heir)}に移り、特異点は終わりました。『${org.name}』は思想として続きます。` : `「${s.title}」の担い手が失われ、特異点は終わりました。`, heir);
    return;
  }
  // 特異点になってから溜まった不満
  const acc = (s.accumulated ?? 0) + Math.max(0, leader.grievance - s.riseGrievance);
  s.accumulated = acc;
  s.riseGrievance = leader.grievance;
  // 自分より熱量の高い構成員がいれば、長を継ぐ（継承で特異点は終わる）
  const ms = org.memberIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => a !== undefined && a !== leader);
  const heir = ms.sort((x, y) => y.zeal - x.zeal || x.id - y.id)[0];
  if (heir && heir.zeal > leader.zeal) {
    org.leaderId = heir.id;
    org.leaderName = nameOf(state, heir);
    org.generations++;
    state.orgStats.successions++;
    end(state, s, '継承', `「${s.title}」は、自分より熱い信念を持つ${nameOf(state, heir)}に『${org.name}』の長を継ぎました。特異点は終わり、組織は思想として続きます。`, heir);
    return;
  }
  const critical = COLLAPSE_BASE + COLLAPSE_PATIENCE * clamp((leader.w[3] + 1) / 2, 0, 1);
  if (acc >= critical) collapse(state, s, org, leader, byId);
}

function end(state: SimulationWorldState, s: BeliefSingularity, outcome: string, text: string, heir?: WorldAgent): void {
  s.endedTick = state.tick;
  s.outcome = outcome;
  s.heirName = heir ? nameOf(state, heir) : null;
  if (outcome === '継承') {
    state.beliefStats.inherited++;
    if (heir && s.leaderSpecies && heir.species !== s.leaderSpecies) state.speciesSociety.crossInherited++;
  }
  else state.beliefStats.faded++;
  addOrgRecord(state, 'belief', s.title, text, 'text-rose-300');
}

/** 崩壊：継げないまま不満が臨界を超えた。組織は砕け、金庫は残った者で分ける */
function collapse(state: SimulationWorldState, s: BeliefSingularity, org: Organization, leader: WorldAgent, byId: Map<number, WorldAgent>): void {
  state.beliefStats.collapsed++;
  const ms = org.memberIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => a !== undefined);
  for (const a of ms) {
    a.wealth += org.treasury / Math.max(1, ms.length);
    a.orgId = null;
    a.beliefMission = null;
    addGrievance(a, 8);
  }
  // 持ち主のいなくなった金庫は倉庫へ戻さない（OwnedStock）
  if (ms.length === 0) lostWithoutOwner(state, '教団の金庫', org.treasury);
  org.treasury = 0;
  state.organizations = state.organizations.filter((o) => o !== org);
  for (const t of state.territories) {
    if (t.government?.guardOrgId === org.id) t.government.guardOrgId = null;
    if (t.government?.houseOrgId === org.id) t.government.houseOrgId = null;
    if (t.government?.leaderId === leader.id) t.government.leaderId = null;
  }
  state.orgStats.dissolved++;
  leader.sufferCombatAttrition(20);
  leader.holdGrudge(state.tick);
  const text = `【崩壊】「${s.title}」は長を継ぐことができないまま不満が臨界を超え、『${org.name}』は内側から砕けました（信念型ミッション 成功${s.missionsDone}・失敗${s.missionsFailed}、改宗${s.converts}人）。`;
  s.endedTick = state.tick;
  s.outcome = '崩壊';
  addOrgRecord(state, 'belief', s.title, text, 'text-rose-300');
  reportDeed(state, leader, 'belief', 3, text);
  const seat = liveTerritory(state, s.seatId);
  if (seat) engraveStele(state, leader, seat.x, seat.y, text);
}

/* ─────────────────────────── 外交と戦（出来事から） ─────────────────────────── */

/** 外交の関係の動きに足す：構成員がよその領域の住人へ信念を説いた出来事が、関係を張り詰めさせる（数えたら消す） */
export function beliefDrift(state: SimulationWorldState, a: Territory, b: Territory): number {
  let drift = 0;
  for (const s of state.singularities) {
    const org = state.organizations.find((o) => o.id === s.orgId);
    const home = org?.territoryId ?? s.seatId;
    if (home === a.id && s.incursions[b.id]) {
      drift -= INCURSION_DRIFT * s.incursions[b.id];
      delete s.incursions[b.id];
    } else if (home === b.id && s.incursions[a.id]) {
      drift -= INCURSION_DRIFT * s.incursions[a.id];
      delete s.incursions[a.id];
    }
  }
  return drift;
}

/** 戦が始まったとき（OrganizationSystem から）。特異点の本拠が関わっていれば true（記録用） */
export function noteBeliefWar(state: SimulationWorldState, a: Territory, b: Territory): boolean {
  return activeSingularities(state).some((s) => s.seatId === a.id || s.seatId === b.id);
}

/** 小競り合いのあと：負けた側の戦い手に不満が残る（固定の染め効果はない） */
export function afterSkirmish(
  _state: SimulationWorldState,
  _rel: PolityRelation,
  _winSeat: Territory,
  _loseSeat: Territory,
  _winners: WorldAgent[],
  losers: WorldAgent[],
  _loserRuler: WorldAgent | undefined
): void {
  for (const a of losers) addGrievance(a, 4);
}

export { processBelief } from './BeliefMissions';
export type { BeliefMission, BeliefMissionKind };
export { REVIEW_TICKS as BELIEF_REVIEW_TICKS, MISSION_TICKS as BELIEF_MISSION_TICKS, CODIFY_TICKS, MISSION_CHARGE, ZEAL_ON_SUCCESS, ZEAL_ON_FAILURE, FAILURE_GRIEVANCE, LEADER_FAILURE_GRIEVANCE, infoDistance };
