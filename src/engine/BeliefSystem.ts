/**
 * 信念の特異点：組織の長が W の臨界を超え、世界を自分の信念で染めようとする（相転移の起点）
 *
 * 乱数は使わない。組織の見直し（100tickごと）と、10tickごとの信念の重力場で動く。
 *
 * 1. 臨界への道（見直しごと）
 *    W は時代とともに世界中でそろって動くので、信念は長の W の成分の世界の平均からの偏差で測る。
 *    長のいる、8人以上の、統治のある領域に本拠を置く組織の長は、組織の類型の向きに「信念の上積み」を溜める。
 *    溜まる速さ＝組織の共鳴（人数と、本拠に住む構成員の割合）×（0.3＋外との摩擦）。摩擦は本拠の食料の欠乏・
 *    同じ領域にいる別の類型の組織・よその領域との敵意・文明の歪みから測る。上積みは見直しごとに少しずつ薄れ、
 *    長が代わると8割が継がれる。長の W の偏差＋上積み（信念）が臨界 W_CRIT を超え、共鳴と摩擦がともに十分で、
 *    ほかに統治のある領域があれば、長は特異点になる（同時に1人まで。崩れてから800tickは次が生まれない）。
 *    類型の向き：神殿は言語・規律（w2）→法典化型、ギルドは貨幣（w3）→全買収型、貴族・珊瑚都市・修道院は
 *    過去への執着（w4）→純化型、拝海結社・傭兵団・採掘団・遊牧氏族は未来への執着（w4）→加速型。
 * 2. 認知重力場（10tickごと）
 *    染まった領域の住人は、自分の W を保つために体力を払い（認知の負荷）、払えない者は特異点の信念へ強く引き寄せられる。
 *    どちらでも改宗の圧が溜まり（払えない者ほど速く、同調性の高い者はやや遅く）、満ちると組織に加わる（改宗）。
 *    構成員はさらに信念へ寄っていく（狂信化）。
 * 3. 公理の書き換え
 *    法典化型：染まった領域では市も祭りも開かれず、反逆心は押さえ込まれるが、濁りが溜まる。
 *    全買収型：組織の金庫で住人を買い、戦では負かした相手の戦い手を寝返らせる。
 *    純化型：新しい道具を打ち壊し、紙と砂の記録を焼き、血筋の違う者を領域の外へ追う。
 *    加速型：構成員の体力を「未来への糧」として削りながら、よその領域へより強く戦を仕掛ける。
 * 4. 戦（非対称な勝利条件）
 *    特異点は染まっていない最も近い領域へ戦を仕掛け、小競り合いに勝つたびに相手の治める者と戦い手を信念へ引き寄せる。
 *    治める者は2度目の敗北で信念に屈し（治める者がいなければ3度で）、その領域は特異点の領域に加わる（同盟になる）。
 * 5. 脆さ
 *    染めた領域の数・信念に抗う住人の割合・反逆者・負け戦・広がりの止まった時間が歪みとして溜まり、1を超えると
 *    相転移が反転して崩れる：組織は砕け、住人の W は世界の平均へ戻り、濁りと反逆心が逆流し、戦は立ち消え、
 *    文明の歪みに衝撃が加わる（衰退期を早めうる）。長が死んで信念が継がれなければ、特異点は静かに解ける。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Territory } from '../models/TerritoryTypes';
import { territoryLabel } from '../models/TerritoryTypes';
import type { Organization, PolityRelation } from '../models/OrganizationTypes';
import type { BeliefSingularity, CreedArchetype } from '../models/BeliefTypes';
import { CREED_LABELS } from '../models/BeliefTypes';
import type { CommunityTypeId } from '../data/conflictsAndCommunities';
import { ORG_MAX_MEMBERS, personName } from '../data/organizations';
import { territoryDistance } from '../data/territories';
import { isResident } from './TerritorySystem';
import { addOrgRecord, engraveStele } from './OrganizationSystem';
import { clamp } from '../utils/math';

/* ─────────────────────────── 定数 ─────────────────────────── */

/** 臨界：長の W の成分の、世界の平均からの偏差＋信念の上積み */
export const W_CRIT = 0.38;
const ZEAL_GAIN = 0.15;
const ZEAL_DECAY = 0.97;
export const ZEAL_SUCCESSION_KEEP = 0.8;
const MIN_MEMBERS = 8;
const RESONANCE_MIN = 0.5;
/** この人数で組織の共鳴が満ちる */
const RESONANCE_FULL_MEMBERS = 20;
const FRICTION_MIN = 0.3;
const COOLDOWN = 800;
const FIELD_INTERVAL = 10;
const SINGULARITY_MAX_MEMBERS = ORG_MAX_MEMBERS * 3;
const MAX_SINGULARITIES_KEPT = 30;

const CREED_OF_KIND: Partial<Record<CommunityTypeId, CreedArchetype>> = {
  temple_mediation: 'codifier',
  tidal_guild: 'buyer',
  noble_bloodline: 'purist',
  abyssal_coral_city: 'purist',
  mist_monastery: 'purist',
  sea_zealots: 'accelerationist',
  mercenary_guard: 'accelerationist',
  slum_miners: 'accelerationist',
  hybrid_nomads: 'accelerationist',
};

const AXIS_OF: Record<CreedArchetype, 1 | 2 | 3> = { codifier: 1, buyer: 2, purist: 3, accelerationist: 3 };

/* ─────────────────────────── 共通 ─────────────────────────── */

export function activeSingularity(state: SimulationWorldState): BeliefSingularity | undefined {
  return state.singularities.find((s) => s.endedTick === null);
}

/** 領域が信念の特異点に染まっているか */
export function creedOfTerritory(state: SimulationWorldState, territoryId: number | null): BeliefSingularity | undefined {
  if (territoryId === null) return undefined;
  const s = activeSingularity(state);
  return s && s.domainIds.includes(territoryId) ? s : undefined;
}

function liveTerritory(state: SimulationWorldState, id: number | null): Territory | undefined {
  if (id === null) return undefined;
  const t = state.territories.find((x) => x.id === id);
  return t && t.ruinTick === null ? t : undefined;
}

function residentsOf(t: Territory, byId: Map<number, WorldAgent>): WorldAgent[] {
  return t.memberIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => !!a);
}

function nameOf(state: SimulationWorldState, a: WorldAgent): string {
  return `${personName(state.worldSeed, a.id)}（#${a.id}）`;
}

function isDeclineOrDormant(state: SimulationWorldState): boolean {
  return (
    state.isDormantEra ||
    state.currentPhaseIdx >= 4 ||
    state.activeBranchIds.has('utopia_architect') ||
    state.activeBranchIds.has('bloodline_tyrant')
  );
}

function joinOrg(state: SimulationWorldState, org: Organization, a: WorldAgent): void {
  if (a.orgId === org.id) return;
  if (a.orgId !== null) {
    const old = state.organizations.find((o) => o.id === a.orgId);
    if (old) {
      if (old.leaderId === a.id) return; // よその組織の長は改宗しても長のまま（組織ごと寝返らない）
      old.memberIds = old.memberIds.filter((id) => id !== a.id);
    }
  }
  if (org.memberIds.length >= SINGULARITY_MAX_MEMBERS) return;
  a.orgId = org.id;
  org.memberIds = [...org.memberIds, a.id].sort((x, y) => x - y);
  org.peakMembers = Math.max(org.peakMembers, org.memberIds.length);
}

/* ─────────────────────────── 1. 臨界への道（見直しごと） ─────────────────────────── */

/**
 * 外との摩擦（0〜1）。どの類型も、よその領域との敵意と文明の歪みで高まり、そのうえで類型ごとに違うものに擦れる：
 * 加速型は食料の欠乏と張り合う組織に、法典化型は抗争の火種と反逆心に、全買収型は富の偏りに、
 * 純化型は混じり合う血筋と、前の文明紀の栄光（再興した領域）に
 */
function friction(state: SimulationWorldState, org: Organization, t: Territory, creed: CreedArchetype, res: WorldAgent[]): number {
  const econ = t.economy ?? state;
  const key = `t${t.id}`;
  const hostility = state.relations
    .filter((r) => r.a === key || r.b === key)
    .reduce((m, r) => Math.max(m, -r.value), 0);
  const common = 0.2 * clamp(hostility, 0, 1) + 0.2 * clamp(state.civ.strain * 2, 0, 1);
  const n = Math.max(1, res.length);
  switch (creed) {
    case 'accelerationist': {
      const scarcity = econ.foodRegime === 'famine' ? 1 : econ.foodRegime === 'austerity' ? 0.5 : 0;
      const rivals = state.organizations.filter((o) => o !== org && o.territoryId === t.id && o.kind !== org.kind && o.memberIds.length >= 5).length;
      return clamp(common + 0.25 * scarcity + 0.2 * clamp(rivals / 3, 0, 1), 0, 1);
    }
    case 'codifier': {
      const fuse = Object.values(econ.conflictFuse).reduce((x, v) => x + v, 0);
      const rebellion = res.reduce((x, a) => x + a.rebellion, 0) / n;
      return clamp(common + 0.35 * clamp(fuse / 100, 0, 1) + 0.35 * clamp(rebellion / 25, 0, 1), 0, 1);
    }
    case 'buyer': {
      const sorted = res.map((a) => a.wealth).sort((x, y) => y - x);
      const total = sorted.reduce((x, v) => x + v, 0);
      const top = sorted.slice(0, Math.max(1, Math.ceil(n * 0.1))).reduce((x, v) => x + v, 0);
      return clamp(common + 0.6 * clamp((top / Math.max(1e-9, total) - 0.2) / 0.4, 0, 1), 0, 1);
    }
    case 'purist': {
      const mh = res.reduce((x, a) => x + a.heritage, 0) / n;
      const spread = Math.sqrt(res.reduce((x, a) => x + (a.heritage - mh) ** 2, 0) / n);
      return clamp(common + 0.35 * clamp(spread / 0.25, 0, 1) + (t.revival ? 0.25 : 0), 0, 1);
    }
  }
}

/** 世界の人間の W の平均 */
function worldMeanW(state: SimulationWorldState): number[] {
  const hs = state.agents.filter(isResident);
  const m = [0, 0, 0, 0];
  for (const a of hs) for (let i = 0; i < 4; i++) m[i] += a.w[i] / Math.max(1, hs.length);
  return m;
}

/** 組織の長の信念（W の成分の、世界の平均からの偏差＋上積み） */
export function beliefOf(org: Organization, leader: WorldAgent, mean: number[]): number {
  const creed = CREED_OF_KIND[org.kind];
  if (!creed) return 0;
  const axis = AXIS_OF[creed];
  return leader.w[axis] - mean[axis] + (org.zeal ?? 0);
}

/** 組織の見直しから呼ぶ（長が決まり、統治が見直されたあと、外交の前） */
export function reviewBeliefs(state: SimulationWorldState): void {
  const residents = state.agents.filter(isResident);
  const byId = new Map(residents.map((a) => [a.id, a]));
  const mean = worldMeanW(state);
  const active = activeSingularity(state);
  if (active) upkeep(state, active, byId, mean);

  const governed = state.territories.filter((t) => t.ruinTick === null && t.government).length;
  const canRise =
    !activeSingularity(state) &&
    governed >= 2 &&
    !isDeclineOrDormant(state) &&
    state.tick - state.lastSingularityEndTick >= COOLDOWN;

  for (const org of state.organizations) {
    const creed = CREED_OF_KIND[org.kind];
    org.zeal = (org.zeal ?? 0) * ZEAL_DECAY;
    if (!creed || org.leaderId === null) continue;
    const leader = byId.get(org.leaderId);
    const seat = liveTerritory(state, org.territoryId);
    if (!leader || !seat?.government) continue;
    const ms = org.memberIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => !!a);
    if (ms.length < MIN_MEMBERS) continue;
    // 組織の共鳴：人数と、本拠に住む構成員の割合
    const resonance = clamp(ms.length / RESONANCE_FULL_MEMBERS, 0, 1) * (ms.filter((a) => a.territoryId === seat.id).length / ms.length);
    const f = friction(state, org, seat, creed, residentsOf(seat, byId));
    org.zeal += ZEAL_GAIN * resonance * (0.3 + f);
    if (canRise && !activeSingularity(state) && beliefOf(org, leader, mean) >= W_CRIT && resonance >= RESONANCE_MIN && f >= FRICTION_MIN) {
      rise(state, org, leader, seat, creed, mean);
    }
  }
}

function rise(state: SimulationWorldState, org: Organization, leader: WorldAgent, seat: Territory, creed: CreedArchetype, mean: number[]): void {
  const axis = AXIS_OF[creed];
  const belief = beliefOf(org, leader, mean);
  // 染めようとする値は、世界の平均から信念の偏差だけ（少なくとも0.3）ずれたところ
  const target = clamp(mean[axis] + Math.max(0.3, belief), -1, 1);
  leader.w[axis] = Math.max(leader.w[axis], target);
  const label = CREED_LABELS[creed];
  const s: BeliefSingularity = {
    id: state.beliefStats.nextId++,
    archetype: creed,
    axis,
    target,
    leaderId: leader.id,
    leaderName: nameOf(state, leader),
    title: `${label.title}・${personName(state.worldSeed, leader.id)}`,
    bearers: 1,
    orgId: org.id,
    orgName: org.name,
    seatId: seat.id,
    seatName: territoryLabel(seat),
    domainIds: [seat.id],
    victories: {},
    startTick: state.tick,
    cycle: state.cycleCount,
    strain: 0,
    lastExpansionTick: state.tick,
    converts: 0,
    expelled: 0,
    endedTick: null,
    outcome: null,
  };
  state.singularities.push(s);
  if (state.singularities.length > MAX_SINGULARITIES_KEPT) state.singularities.shift();
  state.beliefStats.risen++;
  // 本拠の統治は特異点の手に落ちる
  const gov = seat.government!;
  gov.leaderId = leader.id;
  gov.leaderName = nameOf(state, leader);
  const text = `『${org.name}』の${nameOf(state, leader)}の信念（${label.w}の偏差 +${belief.toFixed(2)}）が臨界を超え、${label.kind}の特異点「${s.title}」となりました。『${s.seatName}』は信念の重力に呑まれ、世界を染める戦が始まろうとしています。`;
  addOrgRecord(state, 'belief', s.title, text, 'text-rose-300');
  engraveStele(state, leader, seat.x, seat.y, text);
}

/* ─────────────────────────── 5. 担い手と脆さ（見直しごと） ─────────────────────────── */

function upkeep(state: SimulationWorldState, s: BeliefSingularity, byId: Map<number, WorldAgent>, mean: number[]): void {
  const org = state.organizations.find((o) => o.id === s.orgId);
  if (state.isDormantEra || state.currentPhaseIdx >= 5) {
    end(state, s, byId, 0.2, `時代の衰えとともに「${s.title}」の信念は人々の心から薄れていきました。`, '時代の終わり');
    return;
  }
  if (!org) {
    end(state, s, byId, 0.4, `『${s.orgName}』が散り散りになり、「${s.title}」の信念は担い手を失いました。`, '担い手の喪失');
    return;
  }
  // 長が代わったか
  if (org.leaderId !== s.leaderId) {
    const heir = org.leaderId !== null ? byId.get(org.leaderId) : undefined;
    if (heir && beliefOf(org, heir, mean) >= W_CRIT * 0.8) {
      s.leaderId = heir.id;
      s.leaderName = nameOf(state, heir);
      s.bearers++;
      heir.w[s.axis] = Math.max(heir.w[s.axis], s.target);
      state.beliefStats.inherited++;
      addOrgRecord(state, 'belief', s.title, `「${s.title}」の信念は${s.leaderName}に継がれました（${s.bearers}人目の担い手）。`, 'text-rose-300');
    } else {
      end(state, s, byId, 0.5, `「${s.title}」の死後、信念を継ぐ者は現れず、『${s.orgName}』の熱は静かに冷めていきました。`, '継がれず');
      return;
    }
  }
  // 領域の喪失（廃墟・合流）
  s.domainIds = s.domainIds.filter((id) => liveTerritory(state, id));
  if (!s.domainIds.includes(s.seatId)) {
    end(state, s, byId, 0.6, `本拠『${s.seatName}』を失い、「${s.title}」の重力場は崩れました。`, '本拠の喪失');
    return;
  }
  // 本拠の統治は特異点のもの
  const seat = liveTerritory(state, s.seatId)!;
  if (seat.government) {
    seat.government.leaderId = s.leaderId;
    seat.government.leaderName = s.leaderName;
  }
  // 公理の書き換え（見直しごと）
  rewriteAxioms(state, s, org, byId);
  // 歪み：染めた領域の数・抗う住人・反逆者・広がりの止まった時間
  const domainRes = s.domainIds.flatMap((id) => residentsOf(liveTerritory(state, id)!, byId));
  const resisting = domainRes.filter((a) => Math.abs(s.target - a.w[s.axis]) > 0.4).length / Math.max(1, domainRes.length);
  const rebels = domainRes.filter((a) => a.rebellion >= 50).length / Math.max(1, domainRes.length);
  s.strain += 0.04 * s.domainIds.length + 0.25 * resisting + 0.3 * rebels + (state.tick - s.lastExpansionTick > 300 ? 0.15 : 0);
  if (s.archetype === 'accelerationist') s.strain += 0.03;
  if (s.strain >= 1) {
    state.beliefStats.reversals++;
    end(
      state,
      s,
      byId,
      0.7,
      `【相転移の反転】「${s.title}」が世界に強いた重力は限界を超えて逆流し、『${s.orgName}』は内側から砕けました。染められていた人々の考えは揺り戻り、濁りと反逆心が噴き出しています（染めた領域${s.domainIds.length}・改宗${s.converts}人）。`,
      '相転移の反転',
      true
    );
  }
}

function end(
  state: SimulationWorldState,
  s: BeliefSingularity,
  byId: Map<number, WorldAgent>,
  snapback: number,
  text: string,
  outcome: string,
  shatter = false
): void {
  s.endedTick = state.tick;
  s.outcome = outcome;
  state.lastSingularityEndTick = state.tick;
  if (outcome !== '相転移の反転') state.beliefStats.faded++;
  // 染められていた人々の考えは世界の平均へ揺り戻る
  const humans = state.agents.filter(isResident);
  const mean = humans.reduce((m, a) => m + a.w[s.axis], 0) / Math.max(1, humans.length);
  const domain = s.domainIds.map((id) => liveTerritory(state, id)).filter((t): t is Territory => !!t);
  for (const t of domain) {
    for (const a of residentsOf(t, byId)) {
      a.w[s.axis] = clamp(a.w[s.axis] + (mean - a.w[s.axis]) * snapback, -1, 1);
      if (shatter) {
        a.noise += 15;
        if (a.orgId !== s.orgId) a.rebellion += 15;
      }
    }
  }
  // 戦は立ち消える
  const keys = new Set(domain.map((t) => `t${t.id}`));
  for (const r of state.relations) {
    if (keys.has(r.a) !== keys.has(r.b) && r.status === 'war') {
      r.status = 'neutral';
      r.value = 0;
      r.since = state.tick;
    }
  }
  const org = state.organizations.find((o) => o.id === s.orgId);
  if (org) org.zeal = 0;
  if (shatter && org) {
    // 組織は砕け、金庫は残った者で分ける
    const ms = org.memberIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => !!a);
    for (const a of ms) {
      a.wealth += org.treasury / Math.max(1, ms.length);
      a.orgId = null;
    }
    if (ms.length === 0) state.warehouse.saltCurrency += org.treasury;
    org.treasury = 0;
    state.organizations = state.organizations.filter((o) => o !== org);
    for (const t of state.territories) {
      if (t.government?.guardOrgId === org.id) t.government.guardOrgId = null;
      if (t.government?.houseOrgId === org.id) t.government.houseOrgId = null;
    }
    state.orgStats.dissolved++;
    const leader = byId.get(s.leaderId);
    if (leader) {
      leader.sufferCombatAttrition(30);
      leader.holdGrudge(state.tick);
    }
    state.civ.shock += 0.3;
  } else {
    state.civ.shock += 0.1;
  }
  addOrgRecord(state, 'belief', s.title, text, 'text-rose-300');
  const seat = liveTerritory(state, s.seatId);
  if (seat) engraveStele(state, byId.get(s.leaderId) ?? residentsOf(seat, byId)[0], seat.x, seat.y, text);
}

/* ─────────────────────────── 3. 公理の書き換え（見直しごと） ─────────────────────────── */

function rewriteAxioms(state: SimulationWorldState, s: BeliefSingularity, org: Organization, byId: Map<number, WorldAgent>): void {
  const leader = byId.get(s.leaderId);
  for (const id of s.domainIds) {
    const t = liveTerritory(state, id);
    if (!t) continue;
    const res = residentsOf(t, byId);
    const econ = t.economy ?? state;
    if (s.archetype === 'purist') {
      // 新しい道具を打ち壊し、紙と砂の記録を焼き、血筋の違う者を追う
      econ.warehouse.tools *= 0.85;
      const before = state.infoRecords.length;
      state.infoRecords = state.infoRecords.filter(
        (r) => r.kind === 'SHIOHAKU_CRYSTAL_OR_SALT_STATUE' || r.cycle !== state.cycleCount || Math.hypot(r.x - t.x, r.y - t.y) > t.radius
      );
      state.beliefStats.recordsBurned += before - state.infoRecords.length;
      if (leader) {
        for (const a of res) {
          if (a.orgId === org.id || Math.abs(a.heritage - leader.heritage) <= 0.35) continue;
          // 境界の外へ住まいを移される
          const dx = a.homeX - t.x || 0.001;
          const dy = a.homeY - t.y || 0.001;
          const d = Math.hypot(dx, dy);
          a.homeX = clamp(t.x + (dx / d) * t.radius * 1.4, 0.05, 0.95);
          a.homeY = clamp(t.y + (dy / d) * t.radius * 1.4, 0.3, 0.65);
          a.holdGrudge(state.tick);
          s.expelled++;
          state.beliefStats.expelled++;
        }
      }
    } else if (s.archetype === 'buyer') {
      // 金庫で住人を買う（1人1枚の塩貨。塩貨は持ち主が移るだけ）
      const targets = res.filter((a) => a.orgId !== org.id).sort((x, y) => x.wealth - y.wealth || x.id - y.id).slice(0, 3);
      for (const a of targets) {
        if (org.treasury < 1) break;
        org.treasury -= 1;
        a.wealth += 1;
        a.w[s.axis] = clamp(a.w[s.axis] + (s.target - a.w[s.axis]) * 0.5, -1, 1);
        joinOrg(state, org, a);
        s.converts++;
        state.beliefStats.converts++;
        state.beliefStats.bribes++;
      }
    }
  }
}

/* ─────────────────────────── 2. 認知重力場（10tickごと） ─────────────────────────── */

export function processBelief(state: SimulationWorldState): void {
  if (state.tick % FIELD_INTERVAL !== 4) return;
  const s = activeSingularity(state);
  if (!s) return;
  const org = state.organizations.find((o) => o.id === s.orgId);
  if (!org) return;
  const byId = new Map(state.agents.filter(isResident).map((a) => [a.id, a]));
  for (const id of s.domainIds) {
    const t = liveTerritory(state, id);
    if (!t) continue;
    for (const a of residentsOf(t, byId)) {
      const gap = s.target - a.w[s.axis];
      if (a.orgId === org.id) {
        // 狂信化。加速型は構成員の体力を未来への糧として削る
        a.w[s.axis] = clamp(a.w[s.axis] + gap * 0.08, -1, 1);
        if (s.archetype === 'accelerationist' && a.id !== s.leaderId) a.energy = Math.max(5, a.energy - 0.6);
        continue;
      }
      if (s.archetype === 'codifier') {
        // 定められた役割しか許されず、反逆心は押さえ込まれ、濁りが溜まる
        a.rebellion *= 0.9;
        a.noise += 0.3;
      }
      // 自分の考えを保つには体力を払う（離れているほど重い）。払えない者は信念へ引き寄せられ、改宗の圧が早く溜まる
      const cost = 1 + 2 * Math.abs(gap);
      if (a.energy - cost > 35) {
        a.energy -= cost;
        a.w[s.axis] = clamp(a.w[s.axis] + gap * 0.01, -1, 1);
        a.creedPressure += 0.04 * (1.2 - a.conformity * 0.4);
      } else {
        a.w[s.axis] = clamp(a.w[s.axis] + gap * 0.2, -1, 1);
        a.creedPressure += 0.12;
      }
      if (a.creedPressure >= 1) {
        a.creedPressure = 0;
        a.w[s.axis] = clamp(a.w[s.axis] + gap * 0.6, -1, 1);
        joinOrg(state, org, a);
        if (a.orgId === org.id) {
          s.converts++;
          state.beliefStats.converts++;
        }
      }
    }
  }
}

/* ─────────────────────────── 4. 戦 ─────────────────────────── */

/** 外交の関係の動きに足す（OrganizationSystem の外交から） */
export function beliefDrift(state: SimulationWorldState, a: Territory, b: Territory): number {
  const s = activeSingularity(state);
  if (!s) return 0;
  const inA = s.domainIds.includes(a.id);
  const inB = s.domainIds.includes(b.id);
  if (inA && inB) return 0.2;
  if (!inA && !inB) return 0;
  const outside = inA ? b : a;
  // 染まっていない最も近い領域へ戦を仕掛ける（ほかの領域とは張り詰める）
  const domain = s.domainIds.map((id) => liveTerritory(state, id)).filter((t): t is Territory => !!t);
  const dist = (t: Territory): number => Math.min(...domain.map((d) => Math.hypot(d.x - t.x, d.y - t.y)));
  const candidates = state.territories.filter((t) => t.ruinTick === null && t.government && !s.domainIds.includes(t.id));
  const front = candidates.sort((x, y) => dist(x) - dist(y) || x.id - y.id)[0];
  const push = s.archetype === 'accelerationist' ? 0.45 : 0.3;
  return front === outside ? -push : dist(outside) <= territoryDistance(state.scale, 'nationRange') * 1.5 ? -0.08 : 0;
}

/** 戦が始まったとき（OrganizationSystem から） */
export function noteBeliefWar(state: SimulationWorldState, a: Territory, b: Territory): boolean {
  const s = activeSingularity(state);
  if (!s || s.domainIds.includes(a.id) === s.domainIds.includes(b.id)) return false;
  state.beliefStats.wars++;
  return true;
}

/**
 * 小競り合いのあと（OrganizationSystem の戦から）。特異点の側が勝てば、相手の治める者と戦い手を信念へ引き寄せ、
 * 治める者が染まるか3度打ち負かせば、その領域を染める。全買収型は勝ち負けによらず相手の戦い手を買う
 */
export function afterSkirmish(
  state: SimulationWorldState,
  rel: PolityRelation,
  winSeat: Territory,
  loseSeat: Territory,
  winners: WorldAgent[],
  losers: WorldAgent[],
  loserRuler: WorldAgent | undefined
): void {
  const s = activeSingularity(state);
  if (!s) return;
  const winIn = s.domainIds.includes(winSeat.id);
  const loseIn = s.domainIds.includes(loseSeat.id);
  if (winIn === loseIn) return;
  const org = state.organizations.find((o) => o.id === s.orgId);
  if (!org) return;
  const pull = (a: WorldAgent, k: number): void => {
    a.w[s.axis] = clamp(a.w[s.axis] + (s.target - a.w[s.axis]) * k, -1, 1);
  };
  if (s.archetype === 'buyer') {
    const enemies = winIn ? losers : winners;
    for (const a of enemies) {
      if (org.treasury < 2) break;
      org.treasury -= 2;
      a.wealth += 2;
      pull(a, 0.6);
      joinOrg(state, org, a);
      s.converts++;
      state.beliefStats.converts++;
      state.beliefStats.bribes++;
    }
  }
  if (s.archetype === 'accelerationist') for (const a of winIn ? winners : losers) a.sufferCombatAttrition(6);
  if (loseIn) {
    s.strain += 0.12;
    return;
  }
  for (const a of losers) {
    pull(a, 0.3);
    a.creedPressure += 0.3;
  }
  if (loserRuler) pull(loserRuler, 0.35);
  s.victories[loseSeat.id] = (s.victories[loseSeat.id] ?? 0) + 1;
  // 治める者は2度目の敗北で信念に屈する（治める者がいなければ3度で）
  const rulerDyed = loserRuler !== undefined && s.victories[loseSeat.id] >= 2;
  if (!rulerDyed && s.victories[loseSeat.id] < 3) return;
  if (loserRuler) joinOrg(state, org, loserRuler);
  // 領域を染める
  s.domainIds.push(loseSeat.id);
  s.lastExpansionTick = state.tick;
  s.strain = Math.max(0, s.strain - 0.3);
  state.beliefStats.conquests++;
  rel.status = 'alliance';
  rel.value = 0.6;
  rel.since = state.tick;
  const how = rulerDyed
    ? `『${territoryLabel(loseSeat)}』を治める${nameOf(state, loserRuler!)}が2度の敗北の末に信念に屈し`
    : `『${territoryLabel(loseSeat)}』は3度打ち負かされ`;
  const text = `${how}、「${s.title}」の領域に降りました（染めた領域${s.domainIds.length}）。`;
  addOrgRecord(state, 'belief', s.title, text, 'text-rose-300');
  engraveStele(state, loserRuler, loseSeat.x, loseSeat.y, text);
}
