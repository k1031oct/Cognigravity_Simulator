/**
 * 市と祭り（性質定義 8-3）
 *
 * 暦で自動に開かれることはない。
 * - 市は商人・仲介屋が商売として開く：自分の領域に買いたい物を探している人が集まっているのを見て、塩貨を払って場を設ける。
 *   買い手には食料を近くで買えずにいる人も数え、開く人には余りを売りたい人と運ぶ担い手も入る（Carrying）。
 *   集まるのは、買い物の課題を抱えた人・食料を買いたい人・余りを売りたい人と、商い（w3）を好む人。集まった場では、いつもの売り買いが近くで成る。値切りが交わされ、開いた人と居合わせた商人が手数料を得る。
 * - 祭りは共同体・組織が目的として開く：不満を解きたい共同体の構成員、または金庫に余裕のある組織の長が、
 *   仲間と近しい人を集め、宴の食料を自分たちの懐から買う。商人や仲介屋が加われば、祭りの場で市も立つ（祭りと市が同じものになる）。
 * - 効果は、参加して実際に起きたことの結果として個人に残る：近くに仲間がいた分だけ不満と濁りが和らぎ、市では値切れる。
 */

import { buyFeast, sellable } from './Trade';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { DAILY_FOOD_PER_CAPITA } from './PopulationCarryingCapacity';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Territory } from '../models/TerritoryTypes';
import { territoryLabel } from '../models/TerritoryTypes';
import type { Gathering, SocialTask } from '../models/SocietyTypes';
import { metersToNorm } from '../data/worldScale';
import { getCommunityDefinition } from '../data/conflictsAndCommunities';
import { personName } from '../data/organizations';
import { calcAffinity } from '../utils/math';
import { addOrgRecord } from './OrganizationSystem';
import { easeGrievance } from './Grievance';
import { reportDeed } from './Renown';

const REVIEW_TICKS = 20;
const BAZAAR_LENGTH = 16;
const BAZAAR_OPEN_COST = 1;
/** 市を開く気になる、買いたい物を探している住人の数 */
const BAZAAR_MIN_BUYERS = 3;
const BAZAAR_DISCOUNT = 0.85;
const BAZAAR_FEE = 0.3;
const FESTIVAL_LENGTH = 12;
/** 祭りを開く共同体の構成員の平均の不満・組織の金庫 */
const FESTIVAL_GRIEVANCE = 12;
const FESTIVAL_TREASURY = 8;
const FESTIVAL_SPEND = 0.3;
const FESTIVAL_AFFINITY = 0.6;
/** 一度開いた場所で次を開くまでの間（同じ人が続けて開かない） */
const REST_TICKS = 120;

const isAdult = (a: WorldAgent): boolean => a.age / Math.max(1, a.maxAge) >= 0.2 && a.workCapacity > 0;

export function runGatherings(state: SimulationWorldState, byId: Map<number, WorldAgent>): void {
  for (const g of [...state.gatherings]) {
    if (state.tick < g.endTick) tickGathering(state, g, byId);
    else endGathering(state, g, byId);
  }
  if (state.tick % REVIEW_TICKS !== 11) return;
  for (const t of state.territories) {
    if (t.ruinTick !== null || state.gatherings.some((g) => g.territoryId === t.id)) continue;
    if (state.tick - (state.lastGatheringTick[t.id] ?? -9999) < REST_TICKS) continue;
    const residents = t.memberIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => a !== undefined);
    if (tryFestival(state, t, residents, byId) || tryBazaar(state, t, residents)) state.lastGatheringTick[t.id] = state.tick;
  }
}

/** 食料を買えずにいる住人（近くに売り手がいなかったのが1日以内） */
const wantsFood = (state: SimulationWorldState, a: WorldAgent): boolean => state.tick - a.noSellerTick < FOOD_DAY_TICKS;
/** 余りを売りたい住人（自分の1日分の2倍以上の売れる食料） */
const hasSurplus = (a: WorldAgent): boolean => sellable(a, 'food') >= 2 * DAILY_FOOD_PER_CAPITA;

function tryBazaar(state: SimulationWorldState, t: Territory, residents: WorldAgent[]): boolean {
  const cs = state.commerce.carry;
  cs.bazaarReviews++;
  // 買いたい課題を抱えた人と、食料を買えずにいる人が、市を求める買い手
  const buyers = residents.filter((a) => a.task === null && ((a.mission && a.mission.route === 'buy') || wantsFood(state, a)));
  cs.bazaarBuyersSum += buyers.length;
  if (buyers.length < BAZAAR_MIN_BUYERS) {
    cs.bazaarFewBuyers++;
    return false;
  }
  // 開くのは商売として場を設ける人：商人・仲介屋・運ぶ担い手・余りを売りたい人
  const opener = residents
    .filter((a) => (a.job === 'merchant' || a.job === 'broker' || a.carrier || hasSurplus(a)) && a.task === null && a.wealth >= BAZAAR_OPEN_COST)
    .sort((x, y) => y.w[2] - x.w[2] || x.id - y.id)[0];
  if (!opener) {
    cs.bazaarNoOpener++;
    return false;
  }
  cs.bazaarOpened++;
  opener.wealth -= BAZAAR_OPEN_COST;
  opener.dayExemptLoss += BAZAAR_OPEN_COST;
  state.warehouse.saltCurrency += BAZAAR_OPEN_COST;
  const comers = residents.filter((a) => a.task === null && isAdult(a) && (buyers.includes(a) || a.job === 'merchant' || a.carrier || hasSurplus(a) || a.w[2] > 0.3));
  open(state, t, 'bazaar', opener, `${personName(state.worldSeed, opener.id)}（${opener.job === 'broker' ? '仲介屋' : '商人'}）`, comers, 0);
  return true;
}

function tryFestival(state: SimulationWorldState, t: Territory, residents: WorldAgent[], byId: Map<number, WorldAgent>): boolean {
  const here = new Set(residents.map((a) => a.id));
  // 不満を解きたい共同体：構成員の不満の平均が高く、懐を出し合える
  for (const c of state.communities) {
    const ms = c.memberIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => a !== undefined && here.has(a.id));
    if (ms.length < 3) continue;
    const g = ms.reduce((s, a) => s + a.grievance, 0) / ms.length;
    if (g < FESTIVAL_GRIEVANCE) continue;
    const purse = ms.reduce((s, a) => s + Math.min(1, a.wealth * 0.1), 0);
    if (purse < 1) continue;
    for (const a of ms) {
      const give = Math.min(1, a.wealth * 0.1);
      a.wealth -= give;
      a.dayExemptLoss += give;
    }
    const organizer = ms.sort((x, y) => y.w[2] - x.w[2] || x.id - y.id)[0];
    const comers = residents.filter((a) => a.task === null && isAdult(a) && (ms.includes(a) || calcAffinity(a.w, organizer.w) >= FESTIVAL_AFFINITY || a.job === 'merchant' || a.job === 'broker'));
    open(state, t, 'festival', organizer, `『${getCommunityDefinition(c.type).label}』の人々`, comers, purse);
    return true;
  }
  // 金庫に余裕のある組織の長
  for (const org of state.organizations) {
    if (org.territoryId !== t.id || org.treasury < FESTIVAL_TREASURY || org.leaderId === null) continue;
    const leader = byId.get(org.leaderId);
    if (!leader || leader.task !== null) continue;
    const spend = org.treasury * FESTIVAL_SPEND;
    org.treasury -= spend;
    const comers = residents.filter((a) => a.task === null && isAdult(a) && (a.orgId === org.id || calcAffinity(a.w, leader.w) >= FESTIVAL_AFFINITY || a.job === 'merchant' || a.job === 'broker'));
    open(state, t, 'festival', leader, `『${org.name}』`, comers, spend);
    return true;
  }
  return false;
}

function open(state: SimulationWorldState, t: Territory, kind: 'bazaar' | 'festival', organizer: WorldAgent, host: string, comers: WorldAgent[], spend: number): void {
  const length = kind === 'bazaar' ? BAZAAR_LENGTH : FESTIVAL_LENGTH;
  const name = territoryLabel(t);
  const g: Gathering = { kind, territoryId: t.id, name, startTick: state.tick, endTick: state.tick + length, attendeeIds: [], volume: spend, organizerId: organizer.id, host };
  const all = comers.includes(organizer) ? comers : [organizer, ...comers];
  for (const a of all) {
    g.attendeeIds.push(a.id);
    const jx = Math.cos(a.id * 2.399) * t.radius * 0.3;
    const jy = Math.sin(a.id * 2.399) * t.radius * 0.3;
    const task: SocialTask = {
      kind,
      refId: t.id,
      x: t.x + jx,
      y: t.y + jy,
      until: g.endTick,
      intent: kind === 'bazaar' ? `${host}が開いた『${name}』の市へ` : `${host}が開いた『${name}』の祭りに加わる`,
    };
    a.task = task;
  }
  // 宴の食料は開いた側の懐から、近くで食料を余らせている人に買う（市場はない。使い残しは開いた人の懐へ戻る）
  if (kind === 'festival' && spend > 0) {
    const used = buyFeast(state, t.x, t.y, spend);
    organizer.wealth += spend - used;
    state.societyStats.festivalSpend += used;
  }
  state.gatherings.push(g);
}

function tickGathering(state: SimulationWorldState, g: Gathering, byId: Map<number, WorldAgent>): void {
  if ((state.tick - g.startTick) % 4 !== 2) return;
  const t = state.territories.find((x) => x.id === g.territoryId && x.ruinTick === null);
  if (!t) return;
  const reach = t.radius * 0.6 + metersToNorm(state.scale, 40);
  const present = g.attendeeIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => !!a && Math.hypot(a.x - t.x, a.y - t.y) <= reach);
  if (g.kind === 'festival') {
    // 実際にその場に居合わせた人の数だけ、不満と濁りが和らぐ
    const k = Math.min(1, present.length / 10);
    for (const a of present) {
      a.noise = Math.max(0, a.noise - 2 * k);
      easeGrievance(a, 1.5 * k);
    }
  }
  // 市（祭りの場に商人・仲介屋がいれば、そこでも市が立つ）：買い物の課題を抱えた者は値切り、商人が手数料を得る
  const merchants = present.filter((a) => a.job === 'merchant' || a.job === 'broker');
  if (merchants.length === 0) return;
  for (const a of present) {
    const mi = a.mission;
    if (!mi || mi.route !== 'buy' || mi.target <= 0 || mi.bargained) continue;
    mi.target *= BAZAAR_DISCOUNT;
    mi.bargained = true;
    if (g.kind === 'bazaar') g.volume++;
    state.societyStats.bazaarTrades++;
    const broker = merchants[(a.id + state.societyStats.bazaarTrades) % merchants.length];
    if (broker !== a) broker.wealth += a.spend(BAZAAR_FEE);
  }
}

function endGathering(state: SimulationWorldState, g: Gathering, byId: Map<number, WorldAgent>): void {
  state.gatherings = state.gatherings.filter((x) => x !== g);
  for (const id of g.attendeeIds) {
    const a = byId.get(id);
    if (a?.task && a.task.kind === g.kind && a.task.refId === g.territoryId) a.task = null;
  }
  const organizer = byId.get(g.organizerId);
  if (g.kind === 'bazaar') {
    state.societyStats.bazaars++;
    addOrgRecord(state, 'society', g.name, `${g.host}が『${g.name}』に市を開き、${g.attendeeIds.length}人が集まって${g.volume}件の値切りが交わされました。`);
    return;
  }
  state.societyStats.festivals++;
  addOrgRecord(state, 'society', g.name, `${g.host}が『${g.name}』で祭りを開き、${g.attendeeIds.length}人が宴を囲みました（宴の費え${g.volume.toFixed(1)}）。`, 'text-pink-200');
  if (organizer) reportDeed(state, organizer, 'festival', g.attendeeIds.length >= 15 ? 2 : 1, `${g.host}が『${g.name}』で祭りを開いた`);
}
