/**
 * 組織化：続いていく組織・長と跡継ぎ・集団の目的・街の統治と外交
 *
 * 共同体の見直し（100tick ごと、CommunityPatterns.detectCommunities）のあとで呼ぶ。乱数は使わない。
 *
 * 1. 組織：見つかった共同体のうち、同じ類型で既存の組織の構成員を ORG_MATCH_OVERLAP 人以上含むものは、
 *    その組織の続きとみなし、まだどこにも属さない人が加わる。重ならない共同体からは新しい組織が生まれる。
 *    構成員は死ぬか、組織の平均 W から離れると（近似率 < ORG_LEAVE_AFFINITY）抜ける。
 *    ORG_MIN_MEMBERS 人未満の見直しが2回続くと解散し、金庫は残った構成員で分ける。
 * 2. 長：長がいなければ、構成員から資質（組織の平均 W との近さ・年長・偉業・類型ごとの資質）で選ぶ。
 *    上位2人の差が SUCCESSION_CONTEST_GAP 未満なら跡継ぎ争いになり、敗れた候補に支持者が
 *    SCHISM_MIN_FOLLOWERS 人以上いれば分派して新しい組織を作る。
 * 3. 目的：構成員は会費を金庫に納め（ギルドは多め）、困窮した構成員は金庫から助けを受ける。
 *    信仰の組織（調停教・拝海結社・霧隠れ修道院）は近くの考えの近い人を引き入れ、調停教は街の抗争の火種を鎮める。
 *    傭兵団は街の統治と守りの契約を結んで報酬を得て、団員に賃金を払い、抗争の鎮圧に加わる。
 *    下層の採掘団の構成員は塩一揆の勢いを強める（ConflictAndCommunityEngine）。
 * 4. 統治：GOVERNMENT_MIN_POP 人以上の領域に、閉鎖血統の貴族の家があれば領主制、なければ長老会が生まれる。
 *    住人から税を集め（領主は重く、領主の家は免れる）、食料難の局面では富の少ない住人を救い、傭兵団を雇う。
 *    外交：国（または国に属さない統治のある領域）どうしの関係は、住人の考え方の近さ・血筋の向き・食料事情・
 *    戦乱の時代で動き、交易協定・同盟・戦争・講和に移る。交易は余った側から足りない側へ食料を売り、
 *    戦争は見直しごとに小競り合いで傷つけ合い、勝った側が食料を奪う。
 *
 * 塩貨と食料は増えも減りもしない（会費・税・報酬・助け・交易の代金・略奪は持ち主が移るだけ）。
 * 出来事は state.orgRecords に記録され、統治の成立・協定・開戦・講和は石碑にも刻まれる（RecordedMedia）。
 */

import { sampleOrganizations } from './EmergenceMeter';
import { memoryDrift } from './Relations';
import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Territory } from '../models/TerritoryTypes';
import type { Government, Organization, PolityRelation, RelationStatus } from '../models/OrganizationTypes';
import type { CognitionVector } from '../models/types';
import { getCommunityDefinition, type CommunityTypeId } from '../data/conflictsAndCommunities';
import {
  ALLIANCE_THRESHOLD,
  CONVERT_PER_REVIEW,
  GOVERNMENT_MIN_POP,
  GUARD_FEE,
  GUILD_DUES,
  LEADER_TITLES,
  MAX_ORG_RECORDS,
  MUTUAL_AID_AMOUNT,
  MUTUAL_AID_BELOW,
  ORG_DUES,
  ORG_MAX_MEMBERS,
  ORG_SWITCH_MARGIN,
  ORG_MATCH_OVERLAP,
  ORG_MIN_MEMBERS,
  PEACE_THRESHOLD,
  RAID_FIGHTERS,
  RAID_LOOT_SHARE,
  RELIEF_SHARE,
  SCHISM_MIN_FOLLOWERS,
  SUCCESSION_CONTEST_GAP,
  TAX_RATE,
  TRADE_FOOD_SHARE,
  WAR_THRESHOLD,
  CIVIL_WAR_THRESHOLD,
  personName,
  type OrgRecordCategory,
} from '../data/organizations';
import { COMMUNITY_MIN_MEMBERS } from '../data/conflictsAndCommunities';
import { groupForces } from './WForces';
import { lostWithoutOwner } from './OwnedStock';
import { clamp } from '../utils/math';
import { isResident } from './TerritorySystem';
import { noteIncidentObstruction, pactBetween, recordObstruction } from './TradeLedger';
import { territoryLabel } from '../models/TerritoryTypes';
import type { LocalEconomy } from './LocalEconomy';
import { FOOD_ITEMS } from '../data/foodItems';
import { preservedFoodTotal, rawFoodTotal } from '../models/EcosystemGrid';
import { newPacket } from './InformationPropagation';
import { inscribe } from './RecordedMedia';
import { territoryDistance } from '../data/territories';
import { dispatchCaravan, draftMilitia, guildCrafts, holdTrials } from './SocietySystem';
import { inheritLineage } from './CivilizationSystem';
import { afterSkirmish, beliefDrift, distinctiveAxis, kindleZeal, noteBeliefWar, reviewBeliefs, unitStats } from './BeliefSystem';
import { creedOfAxis } from '../models/BeliefTypes';

/** 関係の値は見直しごとにこの割合だけ残り、残りは起きた出来事（drift）で決まる */
const RELATION_DECAY = 0.8;

const FAITH_KINDS: ReadonlySet<CommunityTypeId> = new Set(['temple_mediation', 'sea_zealots', 'mist_monastery']);

/* ─────────────────────────── 記録 ─────────────────────────── */

export function addOrgRecord(
  state: SimulationWorldState,
  category: OrgRecordCategory,
  subject: string,
  text: string,
  log?: string
): void {
  state.orgRecords.push({ tick: state.tick, cycle: state.cycleCount, category, subject, text });
  if (state.orgRecords.length > MAX_ORG_RECORDS) state.orgRecords.splice(0, state.orgRecords.length - MAX_ORG_RECORDS);
  if (log) appendWorldLog(state, text, log);
}

/** 統治の成立・協定・開戦・講和を石碑に刻む（その場の人が読めば、噂として広まる） */
export function engraveStele(state: SimulationWorldState, author: WorldAgent | undefined, x: number, y: number, text: string): void {
  if (!author) return;
  const packet = newPacket(state, 'event', author.id, x, y, text, author.id);
  inscribe(state, author, 'SHIOHAKU_CRYSTAL_OR_SALT_STATUE', '石碑', x, y, packet, 1);
}

/* ─────────────────────────── 共通 ─────────────────────────── */

const meanW = (members: WorldAgent[]): CognitionVector => {
  const m: CognitionVector = [0, 0, 0, 0];
  for (const a of members) for (let i = 0; i < 4; i++) m[i] += a.w[i] / members.length;
  return m;
};

function leaderName(state: SimulationWorldState, a: WorldAgent): string {
  return `${personName(state.worldSeed, a.id)}（#${a.id}）`;
}

function economyOfTerritory(state: SimulationWorldState, t: Territory | null | undefined): LocalEconomy {
  return t?.economy ?? state;
}

/** 富を払う（足りる分だけ。払った分は貯蓄の釣り合いの支出に数えない） */
function pay(a: WorldAgent, amount: number): number {
  const paid = Math.max(0, Math.min(a.wealth, amount));
  a.wealth -= paid;
  a.dayExemptLoss += paid;
  return paid;
}

/** 類型ごとの長の資質（0〜1） */
function kindAptitude(kind: CommunityTypeId, a: WorldAgent): number {
  switch (kind) {
    case 'tidal_guild':
      return clamp(a.wealth / 60, 0, 1);
    case 'temple_mediation':
      return a.conformity;
    case 'sea_zealots':
      return clamp((a.w[1] + 1) / 2 + a.saltLevel / 200, 0, 1);
    case 'mist_monastery':
      return clamp(1 - a.noise / 100, 0, 1);
    case 'mercenary_guard':
    case 'hybrid_nomads':
      return clamp(a.energy / 100, 0, 1);
    case 'slum_miners':
      return clamp(a.rebellion / 100, 0, 1);
    case 'abyssal_coral_city':
      return clamp((a.heritage + 1) / 2, 0, 1);
    case 'noble_bloodline':
      return clamp(a.wealth / 80, 0, 1);
    case 'mirror_sterile':
      return clamp(1 - Math.hypot(...a.w), 0, 1);
  }
}

/**
 * 長の資質（性質定義 6-2）。初代は不満と W の傾向（集団の中心に近く、突出した向きを持つ）から立ち、
 * 2代目以降は W ではなく熱量で選ばれる。どちらも働き盛りであることと、行い（越境の蓄積）を少し重んじる
 */
function leaderScore(kind: CommunityTypeId, members: readonly WorldAgent[], stats: { mean: number[]; sd: number[] }, a: WorldAgent, succession: boolean): number {
  const ageRatio = a.age / Math.max(1, a.maxAge);
  const prime = ageRatio < 0.18 ? 0 : clamp(1 - Math.abs(ageRatio - 0.4) / 0.35, 0, 1);
  const deeds = clamp(a.effCharge / 60, 0, 1);
  if (succession) return 0.7 * a.zeal + 0.15 * prime + 0.15 * deeds;
  // W の傾向：仲間の中で考え方が際立っているほど（仲間の広がりで測る）、旗を掲げる人になる
  const z = distinctiveAxis(a, stats).z;
  return 0.3 * clamp(z / 3, 0, 1) + 0.3 * clamp(a.grievance / 50, 0, 1) + 0.1 * (groupForces(a, members)?.pull ?? 0) + 0.15 * prime + 0.15 * kindAptitude(kind, a);
}

function territoryAt(state: SimulationWorldState, x: number, y: number): Territory | null {
  let best: Territory | null = null;
  let bestD = Infinity;
  for (const t of state.territories) {
    if (t.ruinTick !== null) continue;
    const d = Math.hypot(x - t.x, y - t.y);
    if (d <= t.radius && d < bestD) {
      best = t;
      bestD = d;
    }
  }
  return best;
}

function orgName(state: SimulationWorldState, kind: CommunityTypeId, t: Territory | null, suffix = ''): string {
  const label = getCommunityDefinition(kind).label;
  const base = (t ? `${t.baseName}の${label}` : `流れの${label}`) + suffix;
  const used = new Set(state.organizations.map((o) => o.name));
  if (!used.has(base)) return base;
  for (let k = 2; ; k++) if (!used.has(`${base}（${k}）`)) return `${base}（${k}）`;
}

/* ─────────────────────────── 見直しの入口 ─────────────────────────── */

/** 共同体の見直しのあとに呼ぶ（100tick ごと） */
export function reviewOrganizations(state: SimulationWorldState): void {
  const humans = state.agents.filter(isResident);
  const byId = new Map(humans.map((a) => [a.id, a]));
  // 組織に属さなくなった人（死者・偉人・遺物）の印を外す
  for (const a of state.agents) if (a.orgId !== null && !byId.has(a.id)) a.orgId = null;

  pruneMembers(state, byId);
  absorbCommunities(state, byId);
  dissolveSmallOrganizations(state, byId);
  for (const org of [...state.organizations]) ensureLeader(state, org, byId);
  for (const org of state.organizations) pursuePurpose(state, org, byId, humans);
  reviewGovernments(state, byId);
  reviewBeliefs(state);
  reviewRelations(state, byId);
  // 測定器：組織の数・長・職人と、組織と長の持続（読むだけ。EmergenceMeter）
  sampleOrganizations(state, byId);

  state.orgStats.peakOrganizations = Math.max(state.orgStats.peakOrganizations, state.organizations.length);
}

/* ─────────────────────────── 1. 組織の構成員 ─────────────────────────── */

function membersOf(org: Organization, byId: Map<number, WorldAgent>): WorldAgent[] {
  const out: WorldAgent[] = [];
  for (const id of org.memberIds) {
    const a = byId.get(id);
    if (a) out.push(a);
  }
  return out;
}

function pruneMembers(state: SimulationWorldState, byId: Map<number, WorldAgent>): void {
  for (const org of state.organizations) {
    // 死んだ者・ほかの組織へ移った者を外す
    const ms = membersOf(org, byId).filter((a) => a.orgId === org.id);
    if (org.leaderId !== null && !ms.some((a) => a.id === org.leaderId)) org.leaderId = null;
    org.memberIds = ms.map((a) => a.id).sort((x, y) => x - y);
  }
}

function absorbCommunities(state: SimulationWorldState, byId: Map<number, WorldAgent>): void {
  for (const c of state.communities) {
    const members = c.memberIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => a !== undefined);
    // 別の類型の組織にいる者は、こちらの類型のほうが向いていれば（長でなければ）移っていく
    for (const a of members) {
      const old = a.orgId !== null ? state.organizations.find((o) => o.id === a.orgId) : undefined;
      if (!old || old.kind === c.type || old.leaderId === a.id) continue;
      if (kindAptitude(c.type, a) <= kindAptitude(old.kind, a) + ORG_SWITCH_MARGIN) continue;
      old.memberIds = old.memberIds.filter((id) => id !== a.id);
      a.orgId = null;
      state.orgStats.left++;
    }
    // 同じ類型で、構成員が重なる組織の続きか
    let match: Organization | null = null;
    let overlap = 0;
    for (const org of state.organizations) {
      if (org.kind !== c.type) continue;
      const n = members.filter((a) => a.orgId === org.id).length;
      if (n > overlap) {
        match = org;
        overlap = n;
      }
    }
    let free = members.filter((a) => a.orgId === null);
    if (match && overlap >= ORG_MATCH_OVERLAP) {
      free = free.slice(0, Math.max(0, ORG_MAX_MEMBERS - match.memberIds.length));
      for (const a of free) {
        a.orgId = match.id;
        kindleZeal(a, membersOf(match, byId));
      }
      match.memberIds = [...match.memberIds, ...free.map((a) => a.id)].sort((x, y) => x - y);
      match.peakMembers = Math.max(match.peakMembers, match.memberIds.length);
      state.orgStats.joined += free.length;
      continue;
    }
    if (free.length === 0) continue;
    // 同じ領域に同じ類型の組織があれば、新しく立てずにそこへ加わる（分派で生まれた組織も含め、大きいほうへ）
    const seatX = free.reduce((s, a) => s + a.homeX, 0) / free.length;
    const seatY = free.reduce((s, a) => s + a.homeY, 0) / free.length;
    const t = territoryAt(state, seatX, seatY);
    const sibling = state.organizations
      .filter((o) => o.kind === c.type && o.territoryId === (t?.id ?? null) && (t !== null || Math.hypot(o.seatX - seatX, o.seatY - seatY) <= territoryDistance(state.scale, 'settlementRadius')))
      .sort((a, b) => b.memberIds.length - a.memberIds.length || a.id - b.id)[0];
    if (sibling) {
      free = free.slice(0, Math.max(0, ORG_MAX_MEMBERS - sibling.memberIds.length));
      for (const a of free) {
        a.orgId = sibling.id;
        kindleZeal(a, membersOf(sibling, byId));
      }
      sibling.memberIds = [...sibling.memberIds, ...free.map((a) => a.id)].sort((x, y) => x - y);
      sibling.peakMembers = Math.max(sibling.peakMembers, sibling.memberIds.length);
      state.orgStats.joined += free.length;
      continue;
    }
    if (free.length < COMMUNITY_MIN_MEMBERS) continue;
    foundOrganization(state, c.type, free, null);
  }
}

function foundOrganization(
  state: SimulationWorldState,
  kind: CommunityTypeId,
  founders: WorldAgent[],
  parent: Organization | null,
  suffix = ''
): Organization {
  const seatX = founders.reduce((s, a) => s + a.homeX, 0) / founders.length;
  const seatY = founders.reduce((s, a) => s + a.homeY, 0) / founders.length;
  const t = territoryAt(state, seatX, seatY);
  const org: Organization = {
    id: state.orgStats.nextOrgId++,
    name: orgName(state, kind, t, suffix),
    kind,
    territoryId: t?.id ?? null,
    seatX,
    seatY,
    foundedTick: state.tick,
    foundedCycle: state.cycleCount,
    memberIds: founders.map((a) => a.id).sort((x, y) => x - y),
    leaderId: null,
    leaderName: '',
    generations: 0,
    treasury: 0,
    lowReviews: 0,
    contractTerritoryId: null,
    parentId: parent?.id ?? null,
    peakMembers: founders.length,
  };
  for (const a of founders) a.orgId = org.id;
  // 結成のとき、実際に接触した仲間から感じる引力が強い人ほど熱量が宿る（集団平均 W は使わない）
  for (const a of founders) kindleZeal(a, founders);
  state.organizations.push(org);
  state.orgStats.founded++;
  // 再興した領域では、前の文明紀の同じ類型の組織の系譜を継ぐ（CivilizationSystem）
  const lineage = parent ? null : inheritLineage(state, org, t);
  addOrgRecord(
    state,
    'organization',
    org.name,
    parent
      ? `『${parent.name}』から${founders.length}人が分かれ、『${org.name}』を立てました。`
      : lineage
        ? `${founders.length}人が、第${org.lineageCycle}文明紀の『${lineage.name}』（${lineage.generations}代・最後の長 ${lineage.lastLeader}）の系譜を継いで『${org.name}』を結び直しました。`
        : `${founders.length}人が『${org.name}』を結成しました（${getCommunityDefinition(kind).buffLabel}）。`,
    lineage ? 'text-amber-200' : undefined
  );
  return org;
}

function dissolveSmallOrganizations(state: SimulationWorldState, byId: Map<number, WorldAgent>): void {
  for (const org of [...state.organizations]) {
    const ms = membersOf(org, byId);
    if (ms.length >= ORG_MIN_MEMBERS) {
      org.lowReviews = 0;
      continue;
    }
    org.lowReviews++;
    if (org.lowReviews < 2) continue;
    // 金庫は残った構成員で分け、誰もいなければ失われる（倉庫はない。OwnedStock）
    if (ms.length > 0) for (const a of ms) a.wealth += org.treasury / ms.length;
    else lostWithoutOwner(state, '組織の金庫', org.treasury);
    org.treasury = 0;
    for (const a of ms) a.orgId = null;
    state.organizations = state.organizations.filter((o) => o !== org);
    for (const t of state.territories) {
      if (t.government?.guardOrgId === org.id) t.government.guardOrgId = null;
      if (t.government?.houseOrgId === org.id) t.government.houseOrgId = null;
    }
    state.orgStats.dissolved++;
    addOrgRecord(
      state,
      'organization',
      org.name,
      `『${org.name}』は${ms.length}人に減り、解散しました（${org.generations}代・最盛期${org.peakMembers}人）。`
    );
  }
}

/* ─────────────────────────── 2. 長と跡継ぎ ─────────────────────────── */

function ensureLeader(state: SimulationWorldState, org: Organization, byId: Map<number, WorldAgent>): void {
  if (org.leaderId !== null) return;
  const ms = membersOf(org, byId);
  if (ms.length === 0) return;
  const center = meanW(ms);
  const memberStats = {
    mean: [...center],
    sd: [0, 1, 2, 3].map((i) => Math.sqrt(ms.reduce((s, a) => s + (a.w[i] - center[i]) ** 2, 0) / ms.length)),
  };
  const ranked = ms
    .map((a) => ({ a, s: leaderScore(org.kind, ms, memberStats, a, org.generations > 0) }))
    .sort((x, y) => y.s - x.s || x.a.id - y.a.id);
  const title = LEADER_TITLES[org.kind];
  const first = ranked[0];
  const second = ranked[1];
  const isSuccession = org.generations > 0;

  if (isSuccession && second && ms.length >= 8 && (first.s - second.s) / first.s < SUCCESSION_CONTEST_GAP) {
    // 跡継ぎ争い：資質の拮抗した2人が争い、体力と資質で勝敗が決まる
    state.orgStats.contests++;
    const power = (x: { a: WorldAgent; s: number }): number => x.a.energy / 100 + x.s;
    const [winner, loser] = power(first) >= power(second) ? [first.a, second.a] : [second.a, first.a];
    winner.sufferCombatAttrition(8);
    loser.sufferCombatAttrition(16);
    loser.holdGrudge(state.tick);
    setLeader(state, org, winner);
    // 敗れた候補の近くに住む者が、その支持者になる（組織は住む地区で割れる）
    const near = (a: WorldAgent, b: WorldAgent): number => Math.hypot(a.homeX - b.homeX, a.homeY - b.homeY);
    const followers = ms.filter((a) => a !== winner && (a === loser || near(a, loser) < near(a, winner) * 0.6));
    if (
      ms.length >= 12 &&
      followers.length >= Math.max(SCHISM_MIN_FOLLOWERS, Math.ceil(ms.length * 0.3)) &&
      ms.length - followers.length >= ORG_MIN_MEMBERS
    ) {
      state.orgStats.schisms++;
      for (const a of followers) a.orgId = null;
      org.memberIds = org.memberIds.filter((id) => !followers.some((f) => f.id === id));
      const split = foundOrganization(state, org.kind, followers, org, `・${personName(state.worldSeed, loser.id)}派`);
      setLeader(state, split, loser);
      addOrgRecord(
        state,
        'leader',
        org.name,
        `『${org.name}』で跡継ぎ争いが起き、${leaderName(state, winner)}が${title}の座を得ました。敗れた${leaderName(state, loser)}は${followers.length}人を連れて『${split.name}』を立てました。`,
        'text-violet-300'
      );
    } else {
      addOrgRecord(
        state,
        'leader',
        org.name,
        `『${org.name}』で跡継ぎ争いが起き、${leaderName(state, winner)}が${leaderName(state, loser)}を退けて${title}の座を得ました。`
      );
    }
    return;
  }

  setLeader(state, org, first.a);
  addOrgRecord(
    state,
    'leader',
    org.name,
    isSuccession
      ? `『${org.name}』の${title}を${leaderName(state, first.a)}が継ぎました（${org.generations}代目）。`
      : `『${org.name}』の初代${title}に${leaderName(state, first.a)}が就きました。`
  );
}

function setLeader(state: SimulationWorldState, org: Organization, a: WorldAgent): void {
  // 信念型は初代の長の W の突出した軸から決まり、代が替わっても組織の思想として続く（BeliefSystem）
  if (org.generations === 0 || org.creed === undefined) {
    // 初代の長が、属する単位の人々と比べて最も際立っている軸が、その組織の信念型になる
    const { axis } = distinctiveAxis(a, unitStats(state, org.territoryId));
    org.creed = creedOfAxis(axis);
    org.creedAxis = axis;
  }
  org.leaderId = a.id;
  org.leaderName = leaderName(state, a);
  org.generations++;
  if (org.generations > 1) state.orgStats.successions++;
}

/* ─────────────────────────── 3. 集団の目的 ─────────────────────────── */

function pursuePurpose(
  state: SimulationWorldState,
  org: Organization,
  byId: Map<number, WorldAgent>,
  humans: WorldAgent[]
): void {
  const ms = membersOf(org, byId);
  if (ms.length === 0) return;

  // 会費（ギルドは多め）と、困窮した構成員への助け
  const dues = org.kind === 'tidal_guild' ? GUILD_DUES : ORG_DUES;
  for (const a of ms) org.treasury += pay(a, a.wealth * dues);
  for (const a of [...ms].sort((x, y) => x.wealth - y.wealth || x.id - y.id)) {
    if (a.wealth >= MUTUAL_AID_BELOW || org.treasury < MUTUAL_AID_AMOUNT) break;
    org.treasury -= MUTUAL_AID_AMOUNT;
    a.wealth += MUTUAL_AID_AMOUNT;
  }

  // ギルドは徒弟をとって作り方を教え、ギルドの外の職人から免許料を取る（SocietySystem）
  if (org.kind === 'tidal_guild' && org.territoryId !== null) {
    const residents = humans.filter((a) => a.territoryId === org.territoryId);
    guildCrafts(state, org.id, ms, residents);
  }

  // 傭兵団は守りの報酬の半分を団員の賃金にする
  if (org.kind === 'mercenary_guard' && org.treasury > 1) {
    const wage = (org.treasury * 0.5) / ms.length;
    for (const a of ms) a.wealth += wage;
    org.treasury -= wage * ms.length;
  }

  if (FAITH_KINDS.has(org.kind)) {
    // 信仰の組織は、本拠の近くで、接触した構成員に引力を感じる（斥力が上回らない）人を引き入れる（集団平均 W は使わない）
    const reach = territoryDistance(state.scale, 'settlementRadius');
    const t = org.territoryId !== null ? state.territories.find((x) => x.id === org.territoryId) : undefined;
    const converts = humans
      .filter(
        (a) =>
          a.orgId === null &&
          (t ? a.territoryId === t.id : Math.hypot(a.homeX - org.seatX, a.homeY - org.seatY) <= reach) &&
          drawnTo(a, ms)
      )
      .slice(0, CONVERT_PER_REVIEW);
    for (const a of converts) {
      a.orgId = org.id;
      if (org.kind === 'sea_zealots') a.w[1] = clamp(a.w[1] + 0.02, -1, 1);
      if (org.kind === 'mist_monastery') a.noise = Math.max(0, a.noise - 5);
    }
    if (converts.length > 0) {
      org.memberIds = [...org.memberIds, ...converts.map((a) => a.id)].sort((x, y) => x - y);
      org.peakMembers = Math.max(org.peakMembers, org.memberIds.length);
      state.orgStats.converts += converts.length;
    }
    // 調停教は本拠の街の抗争の火種を鎮める
    if (org.kind === 'temple_mediation') {
      const fuse = economyOfTerritory(state, t).conflictFuse;
      for (const k of Object.keys(fuse) as (keyof typeof fuse)[]) fuse[k] *= 0.85;
    }
  }
}

/** 抗争を鎮める守り手として数える、守りの契約を結んだ傭兵団の構成員か */
export function isContractedGuard(state: SimulationWorldState, a: WorldAgent): boolean {
  if (a.orgId === null) return false;
  const org = state.organizations.find((o) => o.id === a.orgId);
  return org !== undefined && org.kind === 'mercenary_guard' && org.contractTerritoryId !== null;
}

/** 塩一揆の勢いを強める、下層の採掘団の構成員か */
export function isOrganizedPoor(state: SimulationWorldState, a: WorldAgent): boolean {
  if (a.orgId === null) return false;
  return state.organizations.some((o) => o.id === a.orgId && o.kind === 'slum_miners');
}

/* ─────────────────────────── 4. 統治 ─────────────────────────── */

function reviewGovernments(state: SimulationWorldState, byId: Map<number, WorldAgent>): void {
  for (const t of state.territories) {
    const gov = t.government;
    // 廃墟になった領域の統治は終わり、金庫は世界の鋳造庫へ
    if (t.ruinTick !== null || t.memberIds.length < GOVERNMENT_MIN_POP / 2) {
      if (gov) {
        // 金庫は長の手元へ。長がいなければ失われる（倉庫はない。OwnedStock）
        const holder = gov.leaderId !== null ? byId.get(gov.leaderId) : undefined;
        if (holder) holder.wealth += gov.treasury;
        else lostWithoutOwner(state, '統治の金庫', gov.treasury);
        addOrgRecord(state, 'governance', territoryLabel(t), `『${territoryLabel(t)}』の${govLabel(gov)}は、人が減って絶えました。`);
        if (gov.guardOrgId !== null) {
          const g = state.organizations.find((o) => o.id === gov.guardOrgId);
          if (g) g.contractTerritoryId = null;
        }
        t.government = null;
      }
      continue;
    }
    const residents = t.memberIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => a !== undefined);
    if (!gov) {
      if (residents.length >= GOVERNMENT_MIN_POP) establishGovernment(state, t, residents);
      continue;
    }
    refreshRulers(state, t, gov, residents, byId);
    collectTaxes(state, gov, residents);
    holdTrials(state, t, residents);
    payRelief(state, t, gov, residents);
    hireGuards(state, t, gov);
  }
}

function govLabel(gov: Government): string {
  return gov.form === 'lord' ? '領主' : '長老会';
}

/** 領主を出せる家（その領域に本拠のある、長のいる閉鎖血統の貴族領のうち最大のもの） */
function nobleHouse(state: SimulationWorldState, t: Territory): Organization | null {
  const houses = state.organizations
    .filter((o) => o.kind === 'noble_bloodline' && o.territoryId === t.id && o.leaderId !== null && o.memberIds.length >= 4)
    .sort((a, b) => b.memberIds.length - a.memberIds.length || a.id - b.id);
  return houses[0] ?? null;
}

/**
 * 長老会から領主の座を奪う家：力をつけた貴族の家（6人以上）、報酬が払われず契約の切れかけた守りの傭兵団（8人以上）、
 * 長老会の金庫の倍を蓄えた商業ギルド（8人以上）
 */
function seizingHouse(
  state: SimulationWorldState,
  t: Territory,
  gov: Government,
  byId: Map<number, WorldAgent>
): { house: Organization; leader: WorldAgent; how: string } | null {
  const local = state.organizations
    .filter((o) => o.territoryId === t.id && o.leaderId !== null && byId.has(o.leaderId))
    .sort((a, b) => b.memberIds.length - a.memberIds.length || a.id - b.id);
  for (const o of local) {
    const leader = byId.get(o.leaderId!)!;
    if (o.kind === 'noble_bloodline' && o.memberIds.length >= 6) return { house: o, leader, how: '貴族の家が力をつけ' };
    if (o.kind === 'mercenary_guard' && o.memberIds.length >= 8 && gov.guardOrgId === o.id && gov.treasury < GUARD_FEE * 2) {
      return { house: o, leader, how: '報酬の滞った守りの傭兵団が兵を挙げ' };
    }
    if (o.kind === 'tidal_guild' && o.memberIds.length >= 8 && o.treasury > Math.max(15, gov.treasury * 2)) {
      return { house: o, leader, how: '富を蓄えた商業ギルドが長老たちを買収し' };
    }
  }
  return null;
}

function councilOf(residents: WorldAgent[]): WorldAgent[] {
  const score = (a: WorldAgent): number => (a.age / Math.max(1, a.maxAge)) + a.conformity * 0.5 + a.w[1] * 0.3;
  return [...residents]
    .filter((a) => a.age / Math.max(1, a.maxAge) >= 0.2)
    .sort((x, y) => score(y) - score(x) || x.id - y.id)
    .slice(0, 5);
}

function establishGovernment(state: SimulationWorldState, t: Territory, residents: WorldAgent[]): void {
  const house = nobleHouse(state, t);
  const council = councilOf(residents);
  const leader = house ? residents.find((a) => a.id === house.leaderId) ?? null : council[0] ?? null;
  if (!leader) return;
  const gov: Government = {
    form: house ? 'lord' : 'council',
    leaderId: leader.id,
    leaderName: leaderName(state, leader),
    houseOrgId: house?.id ?? null,
    councilIds: house ? [] : council.map((a) => a.id),
    treasury: 0,
    foundedTick: state.tick,
    guardOrgId: null,
    taxCollected: 0,
    reliefPaid: 0,
  };
  t.government = gov;
  state.orgStats.governments++;
  if (house) state.orgStats.lordships++;
  const text = house
    ? `『${territoryLabel(t)}』に『${house.name}』の${gov.leaderName}が領主として立ちました（${residents.length}人）。`
    : `『${territoryLabel(t)}』に長老会が開かれ、${gov.leaderName}が長老の長に選ばれました（${residents.length}人）。`;
  addOrgRecord(state, 'governance', territoryLabel(t), text, 'text-yellow-200');
  engraveStele(state, leader, t.x, t.y, text);
}

function refreshRulers(
  state: SimulationWorldState,
  t: Territory,
  gov: Government,
  residents: WorldAgent[],
  byId: Map<number, WorldAgent>
): void {
  const place = territoryLabel(t);
  const ruler = gov.leaderId !== null ? byId.get(gov.leaderId) : undefined;
  const house = gov.houseOrgId !== null ? state.organizations.find((o) => o.id === gov.houseOrgId) : undefined;

  if (gov.form === 'lord') {
    // 領主の座は家の長が継ぐ。家が絶えれば長老会に戻る
    if (house && house.leaderId !== null && house.leaderId !== gov.leaderId) {
      const heir = byId.get(house.leaderId);
      if (heir) {
        gov.leaderId = heir.id;
        gov.leaderName = leaderName(state, heir);
        addOrgRecord(state, 'governance', place, `『${place}』の領主の座を、『${house.name}』の${gov.leaderName}が継ぎました。`);
      }
    } else if (!house || !ruler) {
      gov.form = 'council';
      gov.houseOrgId = null;
      const council = councilOf(residents);
      gov.councilIds = council.map((a) => a.id);
      gov.leaderId = council[0]?.id ?? null;
      gov.leaderName = council[0] ? leaderName(state, council[0]) : '';
      addOrgRecord(state, 'governance', place, `『${place}』で領主の家が絶え、長老会が治めるようになりました。`, 'text-yellow-200');
    }
    return;
  }

  // 長老会：欠けた長老を補い、長が欠ければ選び直す。力をつけた家が現れれば、長老会は退けられ領主が立つ
  const takeover = seizingHouse(state, t, gov, byId);
  if (takeover) {
    const { house: newHouse, leader: houseLeader, how } = takeover;
    gov.form = 'lord';
    gov.houseOrgId = newHouse.id;
    gov.councilIds = [];
    gov.leaderId = houseLeader.id;
    gov.leaderName = leaderName(state, houseLeader);
    state.orgStats.lordships++;
    const text = `『${place}』で${how}、『${newHouse.name}』の${gov.leaderName}が長老会を退けて領主になりました。`;
    addOrgRecord(state, 'governance', place, text, 'text-yellow-200');
    engraveStele(state, houseLeader, t.x, t.y, text);
    return;
  }
  const council = councilOf(residents);
  gov.councilIds = council.map((a) => a.id);
  if (!ruler || !residents.includes(ruler)) {
    gov.leaderId = council[0]?.id ?? null;
    gov.leaderName = council[0] ? leaderName(state, council[0]) : '';
    if (council[0]) addOrgRecord(state, 'governance', place, `『${place}』の長老会が、新しい長に${gov.leaderName}を選びました。`);
  }
}

function collectTaxes(state: SimulationWorldState, gov: Government, residents: WorldAgent[]): void {
  const rate = TAX_RATE[gov.form];
  let total = 0;
  for (const a of residents) {
    if (gov.form === 'lord' && a.orgId !== null && a.orgId === gov.houseOrgId) continue;
    total += pay(a, a.wealth * rate);
    // 領主の重い税は、家の外の者の反逆心を溜める
    if (gov.form === 'lord') a.rebellion += 2 * (1 - a.conformity);
  }
  gov.treasury += total;
  gov.taxCollected += total;
  state.orgStats.taxCollected += total;
}

function payRelief(state: SimulationWorldState, _t: Territory, gov: Government, residents: WorldAgent[]): void {
  // 治める者は、腹を空かせた住人を目にしたときに金庫から施す（社会の食料局面ではなく、住人一人ひとりの食料値）
  if (gov.treasury < 1 || residents.length === 0) return;
  const hungry = residents.filter((a) => a.satiety < 30);
  if (hungry.length === 0) return;
  const poorest = [...hungry].sort((x, y) => x.wealth - y.wealth || x.id - y.id).slice(0, Math.max(1, Math.ceil(residents.length * 0.2)));
  const pool = gov.treasury * RELIEF_SHARE;
  for (const a of poorest) a.wealth += pool / poorest.length;
  gov.treasury -= pool;
  gov.reliefPaid += pool;
  state.orgStats.reliefPaid += pool;
}

function hireGuards(state: SimulationWorldState, t: Territory, gov: Government): void {
  let guard = gov.guardOrgId !== null ? state.organizations.find((o) => o.id === gov.guardOrgId) : undefined;
  if (!guard) {
    guard = state.organizations
      .filter((o) => o.kind === 'mercenary_guard' && o.contractTerritoryId === null && (o.territoryId === t.id || o.territoryId === null))
      .sort((a, b) => b.memberIds.length - a.memberIds.length || a.id - b.id)[0];
    if (!guard || gov.treasury < GUARD_FEE) return;
    gov.guardOrgId = guard.id;
    guard.contractTerritoryId = t.id;
    state.orgStats.contracts++;
    addOrgRecord(state, 'governance', territoryLabel(t), `『${territoryLabel(t)}』の${govLabel(gov)}が『${guard.name}』と守りの契約を結びました。`);
  }
  if (gov.treasury < GUARD_FEE) {
    // 報酬を払えなくなれば、契約は切れる
    addOrgRecord(state, 'governance', territoryLabel(t), `『${territoryLabel(t)}』は報酬を払えず、『${guard.name}』との守りの契約が切れました。`);
    guard.contractTerritoryId = null;
    gov.guardOrgId = null;
    return;
  }
  gov.treasury -= GUARD_FEE;
  guard.treasury += GUARD_FEE;
}

/* ─────────────────────────── 外交 ─────────────────────────── */

interface Polity {
  key: string;
  nationId: number | null;
  name: string;
  /** 代表の領域（国なら都） */
  seat: Territory;
  residents: WorldAgent[];
  econ: LocalEconomy;
  ruler: WorldAgent | undefined;
}

function polities(state: SimulationWorldState, byId: Map<number, WorldAgent>): Polity[] {
  const out: Polity[] = [];
  const live = state.territories.filter((t) => t.ruinTick === null);
  const residentsOf = (ts: Territory[]): WorldAgent[] =>
    ts.flatMap((t) => t.memberIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => a !== undefined));
  // 統治のある領域が外交の主体になる。同じ国の領域どうしは戦をせず、結びつきが強まりやすい
  for (const t of live) {
    if (!t.government) continue;
    out.push({ key: `t${t.id}`, nationId: t.nationId, name: territoryLabel(t), seat: t, residents: residentsOf([t]), econ: economyOfTerritory(state, t), ruler: byId.get(t.government.leaderId ?? -1) });
  }
  return out.filter((p) => p.residents.length > 0).sort((a, b) => (a.key < b.key ? -1 : 1));
}

/** 住人の蓄えの食料の1人あたり（倉庫はない） */
const foodPerHead = (p: Polity): number =>
  p.residents.reduce((s, a) => s + rawFoodTotal(a.larder) + preservedFoodTotal(a.larder), 0) / Math.max(1, p.residents.length);

/** 揉め事1回・運んだ食料1単位・戦に倦んだ住人の割合1が関係を動かす量 */
const INCIDENT_DRIFT = 0.04;
const TRADE_DRIFT = 0.01;
/** 住人が相手の住人について持つ記憶（関係）の集計を、領域どうしの関係へ下から積む重み（Relations） */
const MEMORY_DRIFT = 0.1;
const WEARY_DRIFT = 0.08;
const WEARY_GRIEVANCE = 30;

const wearyShare = (p: Polity): number => p.residents.filter((a) => a.grievance >= WEARY_GRIEVANCE).length / Math.max(1, p.residents.length);

/** 二つの領域の住人どうしの揉め事の数（数えたら消す） */
function takeCrossIncidents(state: SimulationWorldState, a: number, b: number): number {
  const key = a < b ? `${a}-${b}` : `${b}-${a}`;
  const n = state.crossIncidents[key] ?? 0;
  delete state.crossIncidents[key];
  return n;
}

/** 違う領域の住人どうしの揉め事を数える（抗争・襲撃から） */
export function noteCrossIncident(state: SimulationWorldState, x: WorldAgent, y: WorldAgent): void {
  if (x.territoryId === null || y.territoryId === null || x.territoryId === y.territoryId) return;
  const [a, b] = x.territoryId < y.territoryId ? [x.territoryId, y.territoryId] : [y.territoryId, x.territoryId];
  const key = `${a}-${b}`;
  state.crossIncidents[key] = (state.crossIncidents[key] ?? 0) + 1;
  // 取引のあった相手の領域の住人との揉め事は、売り買いへの通行妨害としても記録される（TradeLedger）
  noteIncidentObstruction(state, x, y);
}

function reviewRelations(state: SimulationWorldState, byId: Map<number, WorldAgent>): void {
  const ps = polities(state, byId);
  const keys = new Set(ps.map((p) => p.key));
  // 消えた国・領域との関係は終わる
  state.relations = state.relations.filter((r) => keys.has(r.a) && keys.has(r.b));

  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const A = ps[i];
      const B = ps[j];
      let rel = state.relations.find((r) => r.a === A.key && r.b === B.key);
      if (!rel) {
        rel = { a: A.key, b: B.key, value: 0, status: 'neutral', since: state.tick, raids: 0, traded: 0 };
        state.relations.push(rel);
      }
      // 関係は起きた出来事の結果としてのみ動く（性質定義 6-7・10）：
      //  - 二つの領域の住人どうしの揉め事（抗争・決闘・襲撃）は関係を張り詰めさせる
      //  - 信念の特異点の構成員が相手の住人に信念を説いた出来事も張り詰めさせる（BeliefSystem）
      //  - 隊商が運んだ食料は関係を和らげる
      //  - 戦のさなかは、戦に倦んだ住人（不満の溜まった人）が多いほど講和に傾く
      const incidents = takeCrossIncidents(state, A.seat.id, B.seat.id);
      const tradedNow = rel.traded - (rel.tradedSeen ?? 0);
      rel.tradedSeen = rel.traded;
      let drift = -INCIDENT_DRIFT * incidents + TRADE_DRIFT * Math.min(5, tradedNow);
      drift += beliefDrift(state, A.seat, B.seat);
      // 越境した記憶（相手の領域の住人から聞いた・読んだこと）の集計が、関係を下から動かす
      const up = MEMORY_DRIFT * memoryDrift(state, A.residents, B.residents);
      drift += up;
      if (up >= 0) state.relationStats.territoryUp += up;
      else state.relationStats.territoryDown -= up;
      if (rel.status === 'war') drift += WEARY_DRIFT * (wearyShare(A) + wearyShare(B));
      rel.value = clamp(rel.value * RELATION_DECAY + drift, -1, 1);
      updateStatus(state, rel, A, B);
      if (rel.status === 'trade' || rel.status === 'alliance') trade(state, rel, A, B, byId);
      if (rel.status === 'war') raid(state, rel, A, B);
    }
  }
}

function updateStatus(state: SimulationWorldState, rel: PolityRelation, A: Polity, B: Polity): void {
  const set = (status: RelationStatus, text: string, stele: boolean): void => {
    rel.status = status;
    rel.since = state.tick;
    addOrgRecord(state, 'diplomacy', `${A.name}・${B.name}`, text, status === 'war' ? 'text-red-300' : 'text-sky-200');
    if (stele) {
      engraveStele(state, A.ruler, A.seat.x, A.seat.y, text);
      engraveStele(state, B.ruler, B.seat.x, B.seat.y, text);
    }
  };
  const v = rel.value;
  switch (rel.status) {
    case 'neutral':
      if (A.nationId !== null && A.nationId === B.nationId ? v <= CIVIL_WAR_THRESHOLD : v <= WAR_THRESHOLD) {
        state.orgStats.wars++;
        const civil = A.nationId !== null && A.nationId === B.nationId;
        const creed = noteBeliefWar(state, A.seat, B.seat);
        set(
          'war',
          creed
            ? `信念に染まった側と染まらぬ側に分かれ、『${A.name}』と『${B.name}』が信念の戦を始めました。`
            : civil
              ? `同じ国の『${A.name}』と『${B.name}』の間で内乱が起きました。`
              : `『${A.name}』と『${B.name}』が戦を始めました。`,
          true
        );
      }
      // 関係値は協定の発生条件にしない（協定は交渉から生まれる。関係値は受け入れやすさ・違反への耐性の補助指標）
      break;
    case 'trade':
      // 交易の協定は経済不戦協定（TradeLedger の交渉で結ばれ、破られて捨てられる）が続く間だけ続く。関係値では途絶えない
      if (!pactBetween(state, A.seat.id, B.seat.id)) {
        set('neutral', `『${A.name}』と『${B.name}』の交易の協定は途絶えました。`, false);
      } else if (v >= ALLIANCE_THRESHOLD) {
        state.orgStats.alliances++;
        set('alliance', `『${A.name}』と『${B.name}』が同盟を結びました。`, true);
      }
      break;
    case 'alliance':
      if (v < ALLIANCE_THRESHOLD / 2) set('trade', `『${A.name}』と『${B.name}』の同盟は解け、交易だけが残りました。`, false);
      break;
    case 'war':
      if (v >= PEACE_THRESHOLD && state.tick - rel.since >= 300) {
        state.orgStats.peaces++;
        set('neutral', `『${A.name}』と『${B.name}』が講和しました（小競り合い${rel.raids}回）。`, true);
      }
      break;
  }
}

/**
 * 交易の協定を結んだ領域どうしで、蓄えの余っている側から足りない側へ食料を送る隊商（率いる人が住人の余りを買い集める）。
 * 隊商の入口はこれだけではない：運んで売る成功が重なった担い手も隊商を率いる（Carrying）
 */
function trade(state: SimulationWorldState, rel: PolityRelation, A: Polity, B: Polity, byId: Map<number, WorldAgent>): void {
  const [seller, buyer] = foodPerHead(A) >= foodPerHead(B) ? [A, B] : [B, A];
  const gap = foodPerHead(seller) - foodPerHead(buyer);
  if (gap < 0.1) return;
  const share = TRADE_FOOD_SHARE * (rel.status === 'alliance' ? 1.5 : 1) * Math.min(1, gap / (foodPerHead(seller) + 1e-9));
  // 食料は隊商が運ぶ。代金は着いたときに買い手の市場が払う（SocietySystem）
  const moved = dispatchCaravan(state, seller.seat, buyer.seat, share, byId);
  if (moved > 0) state.commerce.carry.pactCaravans++;
  rel.traded += moved;
  state.orgStats.foodTraded += moved;
}

/** 戦：見直しごとに双方の戦い手が小競り合い、勝った側が負けた側の蓄えから食料を奪う */
function raid(state: SimulationWorldState, rel: PolityRelation, A: Polity, B: Polity): void {
  // 統治は住人から民兵を集めて国境へ向かわせる（SocietySystem）。傭兵・守りの傭兵団・民兵が先に戦う
  const militia = new Set([...draftMilitia(state, A.seat, B.seat, A.residents), ...draftMilitia(state, B.seat, A.seat, B.residents)]);
  const soldier = (a: WorldAgent): number => (a.job === 'mercenary' || isContractedGuard(state, a) ? 2 : militia.has(a) ? 1 : 0);
  const fighters = (p: Polity): WorldAgent[] =>
    [...p.residents]
      .filter((a) => a.age / Math.max(1, a.maxAge) >= 0.2)
      .sort(
        (x, y) =>
          soldier(y) - soldier(x) ||
          y.energy - x.energy ||
          x.id - y.id
      )
      .slice(0, 3 * RAID_FIGHTERS);
  const fa = fighters(A).slice(0, RAID_FIGHTERS);
  const fb = fighters(B).slice(0, RAID_FIGHTERS);
  if (fa.length === 0 || fb.length === 0) return;
  const power = (fs: WorldAgent[], p: Polity): number =>
    fs.reduce((s, a) => s + a.energy * (a.hasWeapon ? 1.2 : 1), 0) + Math.min(10, p.residents.reduce((s, a) => s + a.larder.weapons, 0)) * 5;
  const aWins = power(fa, A) >= power(fb, B);
  const [winners, losers, winP, loseP] = aWins ? [fa, fb, A, B] : [fb, fa, B, A];
  for (const a of winners) a.sufferCombatAttrition(8);
  for (const a of losers) {
    a.sufferCombatAttrition(16);
    a.holdGrudge(state.tick);
  }
  // 勝った戦い手が、負けた戦い手の蓄えの食料を奪って分ける（倉庫はない）
  for (const f of FOOD_ITEMS) {
    let loot = 0;
    for (const a of losers) {
      const v = a.larder.food[f.id] * RAID_LOOT_SHARE;
      a.larder.food[f.id] -= v;
      loot += v;
    }
    for (const a of winners) a.larder.food[f.id] += loot / winners.length;
  }
  // 奪われた側の戦い手は、売り買いへの略奪として記録する（TradeLedger）
  for (const a of losers) recordObstruction(state, a, winners[0], 'loot', 'food', 1);
  rel.raids++;
  state.orgStats.raids++;
  // 信念の特異点の戦では、勝った側が負けた側を信念へ引き寄せる（BeliefSystem）
  afterSkirmish(state, rel, winP.seat, loseP.seat, winners, losers, loseP.ruler);
  if (rel.status !== 'war') return;
  if (rel.raids % 3 === 1) {
    addOrgRecord(state, 'diplomacy', `${A.name}・${B.name}`, `『${winP.name}』の戦い手が『${loseP.name}』を打ち負かし、倉庫の食料を奪いました。`);
  }
}

/** 実際に接触した構成員から感じる引力が斥力以上で、引力がある（WForces） */
function drawnTo(a: WorldAgent, ms: readonly WorldAgent[]): boolean {
  const f = groupForces(a, ms);
  return f !== null && f.pull > 0 && f.pull >= f.push;
}
