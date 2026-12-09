/**
 * 社会を回す仕組み：依頼（クエスト掲示板）・隊商と街道・市（バザール）・祭り・裁き・民兵・徒弟と免許
 *
 * 組織と統治（OrganizationSystem）の金庫と、領域どうしの関係を、人の動きにつなぐ。乱数は使わない。
 *
 * - 依頼：統治のある領域は、近くに現れた脅威の討伐・足りない資材の採取・隊商の護衛を、金庫から報酬を出して掲示する。
 *   手の空いた大人（討伐と護衛は傭兵・武具を持つ者を先に）が引き受け、その場所へ向かう。果たせば報酬を分け合う。
 * - 隊商と街道：交易協定・同盟を結んだ領域どうしの食料は、商人の一行（隊商）が運ぶ。積荷は道中にあり、
 *   脅威に襲われると護衛がいなければ奪われる。着けば買い手の市場が代金を払う。同じ道を2回通ると街道になり、速く進める。
 * - 市：統治のある領域は定期的に市を開き、住人と近くの領域の人が集まる。集まった人どうしで噂が交わされ（会話の場）、
 *   買い物の課題を抱えた者は値切って安く買える（仲立ちした商人が手数料を得る）。
 * - 祭り：食料に余裕があり金庫が満ちた領域は祭りを開き、金庫から宴の食料を買う。集まった者の濁りと反逆心が和らぎ、
 *   抗争の火種が鎮まる。
 * - 裁き：統治は見直しごとに、恨みを抱えた住人の争いを裁き、恨みを晴らす代わりに科料を取る（OrganizationSystem から）。
 * - 民兵：戦のあいだ、統治は住人から民兵を集めて国境へ向かわせ、小競り合いの戦い手にする（OrganizationSystem から）。
 * - 徒弟と免許：ギルドは作り方を知る親方の数だけ、若い住人を弟子にとって作り方を教える。
 *   ギルドのある領域で、ギルドに属さず職人の仕事をする者は、免許料をギルドへ納める（OrganizationSystem から）。
 *
 * 塩貨は増えも減りもしない（報酬・手数料・宴の代金・科料・免許料・隊商の代金は持ち主が移るだけ）。
 * 食料は隊商の積荷として道中にある間も数え、脅威に奪われた分だけ減る。
 */

import { creedOfTerritory } from './BeliefSystem';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Territory } from '../models/TerritoryTypes';
import { territoryLabel } from '../models/TerritoryTypes';
import type { Caravan, Gathering, Quest, SocialTask } from '../models/SocietyTypes';
import type { LocalEconomy } from './LocalEconomy';
import type { FoodItemId } from '../data/foodItems';
import { FOOD_ITEMS } from '../data/foodItems';
import { metersToNorm } from '../data/worldScale';
import { territoryDistance } from '../data/territories';
import { isResident } from './TerritorySystem';
import { addOrgRecord } from './OrganizationSystem';
import { knowsRecipe } from './InformationPropagation';
import { learnRecipeByPractice } from './InformationSituations';
import { clamp } from '../utils/math';

/* ─────────────────────────── 定数 ─────────────────────────── */

const QUEST_REVIEW_INTERVAL = 20;
const QUEST_REVIEW_OFFSET = 7;
const QUEST_TTL = 80;
const HUNT_REWARD = 4;
const GATHER_REWARD = 3;
const ESCORT_REWARD = 3;
const GATHER_AMOUNT = 2;
const GATHER_WORK_TICKS = 6;

const CARAVAN_SPEED = 0.01;
const ROAD_SPEED_BONUS = 1.4;
const ROAD_TRIPS = 2;
const CARAVAN_LOSS_PER_TICK = 0.05;

const BAZAAR_PERIOD = 160;
const BAZAAR_LENGTH = 16;
const BAZAAR_DISCOUNT = 0.85;
const BAZAAR_FEE = 0.3;

const FESTIVAL_PERIOD = 480;
const FESTIVAL_LENGTH = 12;
const FESTIVAL_MIN_TREASURY = 8;
const FESTIVAL_SPEND = 0.3;

const MILITIA_SIZE = 4;
const LICENSE_FEE = 0.5;
const CRAFT_JOBS = new Set(['artisan', 'weaponsmith', 'apothecary']);

/* ─────────────────────────── 共通 ─────────────────────────── */

const m = (state: SimulationWorldState, meters: number): number => metersToNorm(state.scale, meters);

const isAdult = (a: WorldAgent): boolean => a.age / Math.max(1, a.maxAge) >= 0.2 && a.workCapacity > 0;

function economyOf(state: SimulationWorldState, t: Territory | undefined): LocalEconomy {
  return t?.economy ?? state;
}

function liveTerritory(state: SimulationWorldState, id: number): Territory | undefined {
  const t = state.territories.find((x) => x.id === id);
  return t && t.ruinTick === null ? t : undefined;
}

function assign(a: WorldAgent, task: SocialTask): void {
  a.task = task;
}

/** 手の空いた大人の住人（務めがなく、疲れていない） */
function freeResidents(_state: SimulationWorldState, t: Territory, byId: Map<number, WorldAgent>): WorldAgent[] {
  const out: WorldAgent[] = [];
  for (const id of t.memberIds) {
    const a = byId.get(id);
    if (a && a.task === null && isAdult(a) && a.energy >= 45) out.push(a);
  }
  return out;
}

const fighterRank = (a: WorldAgent): number =>
  (a.job === 'mercenary' ? 2 : 0) + (a.hasWeapon ? 1 : 0) + a.energy / 1000;

function payFrom(state: SimulationWorldState, q: Quest, amount: number): number {
  if (q.payer.kind === 'gov') {
    const gov = liveTerritory(state, q.payer.territoryId)?.government;
    if (!gov) return 0;
    const paid = Math.min(gov.treasury, amount);
    gov.treasury -= paid;
    return paid;
  }
  const orgId = q.payer.orgId;
  const org = state.organizations.find((o) => o.id === orgId);
  if (!org) return 0;
  const paid = Math.min(org.treasury, amount);
  org.treasury -= paid;
  return paid;
}

/** 依頼の金庫に、まだ払っていない報酬の分が残っているか */
function canAfford(state: SimulationWorldState, t: Territory, reward: number): boolean {
  const gov = t.government;
  if (!gov) return false;
  const promised = state.quests
    .filter((q) => q.status !== 'done' && q.status !== 'failed' && q.payer.kind === 'gov' && q.payer.territoryId === t.id)
    .reduce((s, q) => s + q.reward, 0);
  return gov.treasury - promised >= reward;
}

/* ─────────────────────────── 入口（毎ティック） ─────────────────────────── */

export function processSociety(state: SimulationWorldState): void {
  if (state.territories.length === 0 && state.quests.length === 0 && state.caravans.length === 0) return;
  const residents = state.agents.filter(isResident);
  const byId = new Map(residents.map((a) => [a.id, a]));

  if (state.tick % QUEST_REVIEW_INTERVAL === QUEST_REVIEW_OFFSET) reviewQuestBoard(state, byId);
  moveCaravans(state, byId);
  followTasks(state, byId);
  runGatherings(state, byId);
  // 死んだ者・務めの終わった者の務めを解く
  for (const a of residents) if (a.task && state.tick > a.task.until) a.task = null;
}

/* ─────────────────────────── 依頼（クエスト掲示板） ─────────────────────────── */

function postQuest(state: SimulationWorldState, q: Omit<Quest, 'id' | 'takerIds' | 'postedTick' | 'status'>): Quest {
  const quest: Quest = { ...q, id: state.societyStats.nextQuestId++, takerIds: [], postedTick: state.tick, status: 'open' };
  state.quests.push(quest);
  state.societyStats.questsPosted++;
  return quest;
}

function reviewQuestBoard(state: SimulationWorldState, byId: Map<number, WorldAgent>): void {
  // 終わった依頼を片づけ（記録は年表に残る）、期限の切れた依頼は果たせなかったことにする
  for (const q of state.quests) {
    if ((q.status === 'open' || q.status === 'taken') && state.tick > q.expiresTick) {
      q.status = 'failed';
      state.societyStats.questsFailed++;
      releaseTakers(q, byId);
    }
  }
  state.quests = state.quests.filter((q) => q.status === 'open' || q.status === 'taken');

  for (const t of state.territories) {
    if (t.ruinTick !== null || !t.government) continue;
    const place = territoryLabel(t);
    const reach = t.radius * 1.5 + m(state, 150);
    // 討伐：境界の近くにいる脅威（同じ脅威に依頼は1つ）
    for (const th of state.threats) {
      if (th.retreating || Math.hypot(th.x - t.x, th.y - t.y) > reach) continue;
      if (state.quests.some((q) => q.kind === 'hunt' && q.targetId === th.id)) continue;
      if (!canAfford(state, t, HUNT_REWARD)) break;
      postQuest(state, {
        kind: 'hunt',
        poster: place,
        payer: { kind: 'gov', territoryId: t.id },
        territoryId: t.id,
        targetId: th.id,
        x: th.x,
        y: th.y,
        reward: HUNT_REWARD,
        slots: 3,
        expiresTick: state.tick + QUEST_TTL,
        text: `『${place}』の${t.government.form === 'lord' ? '領主' : '長老会'}が、近くに出た脅威の討伐を依頼（報酬${HUNT_REWARD}）`,
      });
    }
    // 採取：倉庫の資材が住人の数に比べて足りない
    const econ = economyOf(state, t);
    const needs = econ.warehouse.materials < t.memberIds.length * 0.15;
    if (needs && !state.quests.some((q) => q.kind === 'gather' && q.territoryId === t.id) && canAfford(state, t, GATHER_REWARD)) {
      // 資材（黒木・獣骨）は山寄りの森でとれる
      const fx = clamp(t.x + Math.sin(t.id) * m(state, 300), 0.05, 0.95);
      const fy = clamp(Math.min(t.y, 0.4) - m(state, 250), 0.08, 0.6);
      postQuest(state, {
        kind: 'gather',
        poster: place,
        payer: { kind: 'gov', territoryId: t.id },
        territoryId: t.id,
        targetId: null,
        x: fx,
        y: fy,
        reward: GATHER_REWARD,
        slots: 2,
        expiresTick: state.tick + QUEST_TTL,
        text: `『${place}』が倉庫の資材の採取を依頼（報酬${GATHER_REWARD}）`,
      });
    }
  }

  // 引き受け手：依頼の出た領域の、手の空いた大人
  for (const q of state.quests) {
    if (q.takerIds.length >= q.slots) continue;
    const t = liveTerritory(state, q.territoryId);
    if (!t) continue;
    let pool = freeResidents(state, t, byId);
    if (q.kind === 'hunt' || q.kind === 'escort') {
      pool = pool.filter((a) => a.job === 'mercenary' || a.hasWeapon || a.energy >= 70).sort((x, y) => fighterRank(y) - fighterRank(x) || x.id - y.id);
    } else {
      pool.sort((x, y) => x.wealth - y.wealth || x.id - y.id);
    }
    for (const a of pool.slice(0, q.slots - q.takerIds.length)) {
      q.takerIds.push(a.id);
      assign(a, {
        kind: 'quest',
        refId: q.id,
        x: q.x,
        y: q.y,
        until: q.expiresTick,
        intent: q.kind === 'hunt' ? '依頼を受けて脅威の討伐へ' : q.kind === 'gather' ? '依頼を受けて森へ資材の採取に' : '依頼を受けて隊商の護衛に',
      });
    }
    if (q.takerIds.length > 0) q.status = 'taken';
  }
}

function releaseTakers(q: Quest, byId: Map<number, WorldAgent>): void {
  for (const id of q.takerIds) {
    const a = byId.get(id);
    if (a?.task?.kind === 'quest' && a.task.refId === q.id) a.task = null;
  }
}

function completeQuest(state: SimulationWorldState, q: Quest, byId: Map<number, WorldAgent>, takers: WorldAgent[]): void {
  q.status = 'done';
  state.societyStats.questsDone++;
  const paid = payFrom(state, q, q.reward);
  for (const a of takers) a.wealth += paid / Math.max(1, takers.length);
  state.societyStats.rewardsPaid += paid;
  releaseTakers(q, byId);
  const who = takers.map((a) => `#${a.id}`).join('・');
  const what = q.kind === 'hunt' ? '脅威を退け' : q.kind === 'gather' ? `資材${GATHER_AMOUNT * takers.length}を持ち帰り` : '隊商を送り届け';
  addOrgRecord(state, 'society', q.poster, `『${q.poster}』の依頼で、${who}が${what}、報酬${paid.toFixed(1)}を受け取りました。`);
}

/** 依頼を引き受けた者の行き先を、脅威・隊商の今の位置に合わせ、果たしたかを確かめる */
function followTasks(state: SimulationWorldState, byId: Map<number, WorldAgent>): void {
  if (state.quests.length === 0) return;
  const threats = new Map(state.threats.map((th) => [th.id, th]));
  const caravans = new Map(state.caravans.map((c) => [c.id, c]));
  for (const q of state.quests) {
    if (q.status !== 'taken') continue;
    const takers = q.takerIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => a?.task?.refId === q.id && a.task.kind === 'quest');
    if (takers.length === 0) continue;
    if (q.kind === 'hunt') {
      const th = threats.get(q.targetId ?? -1);
      if (!th || th.retreating) {
        // 仕留めたか追い払った。引き受け手が近くまで来ていれば果たしたことにする
        const near = takers.some((a) => Math.hypot(a.x - q.x, a.y - q.y) < m(state, 250));
        if (near) {
          state.societyStats.threatsHunted++;
          completeQuest(state, q, byId, takers);
        } else {
          q.status = 'failed';
          state.societyStats.questsFailed++;
          releaseTakers(q, byId);
        }
        continue;
      }
      q.x = th.x;
      q.y = th.y;
      for (const a of takers) {
        a.task!.x = th.x;
        a.task!.y = th.y;
      }
    } else if (q.kind === 'gather') {
      const arrived = takers.filter((a) => Math.hypot(a.x - q.x, a.y - q.y) < m(state, 60));
      for (const a of arrived) if (a.task!.until > state.tick + GATHER_WORK_TICKS) a.task!.until = state.tick + GATHER_WORK_TICKS;
      if (arrived.length > 0 && arrived.some((a) => a.task!.until <= state.tick)) {
        const t = liveTerritory(state, q.territoryId);
        economyOf(state, t).warehouse.materials += GATHER_AMOUNT * arrived.length;
        state.societyStats.materialsGathered += GATHER_AMOUNT * arrived.length;
        completeQuest(state, q, byId, arrived);
      }
    } else if (q.kind === 'escort') {
      const c = caravans.get(q.targetId ?? -1);
      if (!c) continue;
      for (const a of takers) {
        a.task!.x = c.x;
        a.task!.y = c.y;
      }
    }
  }
}

/** 討伐の依頼を受けた者は、武具がなくても脅威に立ち向かう（ThreatSystem） */
export function isHunter(a: WorldAgent): boolean {
  return a.task?.kind === 'quest' && a.intent.startsWith('依頼を受けて脅威');
}

/* ─────────────────────────── 隊商と街道 ─────────────────────────── */

function roadBetween(state: SimulationWorldState, a: number, b: number) {
  const [x, y] = a < b ? [a, b] : [b, a];
  return state.roads.find((r) => r.aId === x && r.bId === y);
}

/**
 * 交易協定・同盟の食料を隊商で送る（OrganizationSystem の交易から）。同じ2つの領域の間に隊商が出ている間は送らない。
 * 積荷は送り手の倉庫から降ろし、着いたら買い手の倉庫へ入れて、買い手の市場が代金を払う
 */
export function dispatchCaravan(
  state: SimulationWorldState,
  from: Territory,
  to: Territory,
  share: number,
  byId: Map<number, WorldAgent>
): number {
  if (state.caravans.some((c) => (c.fromId === from.id && c.toId === to.id) || (c.fromId === to.id && c.toId === from.id))) return 0;
  const econ = economyOf(state, from);
  const cargo: Partial<Record<FoodItemId, number>> = {};
  let loaded = 0;
  for (const f of FOOD_ITEMS) {
    const amount = econ.warehouse.food[f.id] * share;
    if (amount <= 0) continue;
    econ.warehouse.food[f.id] -= amount;
    cargo[f.id] = amount;
    loaded += amount;
  }
  if (loaded <= 0) return 0;
  const free = freeResidents(state, from, byId);
  const leader = free.filter((a) => a.job === 'merchant').sort((x, y) => x.id - y.id)[0] ?? free.sort((x, y) => y.energy - x.energy || x.id - y.id)[0];
  const caravan: Caravan = {
    id: state.societyStats.nextCaravanId++,
    fromId: from.id,
    toId: to.id,
    fromName: territoryLabel(from),
    toName: territoryLabel(to),
    x: from.x,
    y: from.y,
    cargo,
    leaderId: leader?.id ?? null,
    escortIds: [],
    departedTick: state.tick,
    attacks: 0,
    lost: 0,
  };
  state.caravans.push(caravan);
  state.societyStats.caravansSent++;
  if (leader) assign(leader, { kind: 'caravan', refId: caravan.id, x: from.x, y: from.y, until: state.tick + 400, intent: `隊商を率いて『${caravan.toName}』へ` });
  // 護衛：守りの契約を結んだ傭兵団がいればその団員、いなければ護衛の依頼を掲示する
  const guardOrg = from.government?.guardOrgId != null ? state.organizations.find((o) => o.id === from.government!.guardOrgId) : undefined;
  const guards = guardOrg ? guardOrg.memberIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => !!a && a.task === null && isAdult(a)).slice(0, 2) : [];
  for (const g of guards) {
    caravan.escortIds.push(g.id);
    assign(g, { kind: 'caravan', refId: caravan.id, x: from.x, y: from.y, until: state.tick + 400, intent: `守りの契約で隊商を護衛（『${caravan.toName}』へ）` });
  }
  if (guards.length === 0 && from.government && canAfford(state, from, ESCORT_REWARD)) {
    const q = postQuest(state, {
      kind: 'escort',
      poster: territoryLabel(from),
      payer: { kind: 'gov', territoryId: from.id },
      territoryId: from.id,
      targetId: caravan.id,
      x: from.x,
      y: from.y,
      reward: ESCORT_REWARD,
      slots: 2,
      expiresTick: state.tick + 400,
      text: `『${territoryLabel(from)}』が『${caravan.toName}』行きの隊商の護衛を依頼（報酬${ESCORT_REWARD}）`,
    });
    caravan.escortIds = q.takerIds; // 引き受け手が決まれば護衛になる（同じ配列を共有）
  }
  return loaded;
}

const cargoTotal = (c: Caravan): number => Object.values(c.cargo).reduce((s, v) => s + (v ?? 0), 0);

/** 道中の隊商の積荷の合計（食料の保存の検証用） */
export function foodInTransit(state: SimulationWorldState): number {
  return state.caravans.reduce((s, c) => s + cargoTotal(c), 0);
}

function moveCaravans(state: SimulationWorldState, byId: Map<number, WorldAgent>): void {
  for (const c of [...state.caravans]) {
    const from = liveTerritory(state, c.fromId);
    const to = liveTerritory(state, c.toId);
    const dest = to ?? from;
    if (!dest) {
      // 行き先も出発地も廃墟になった隊商は、積荷を都市の倉庫へ納めて解散する
      finishCaravan(state, c, null, byId);
      continue;
    }
    const speed = CARAVAN_SPEED * (roadBetween(state, c.fromId, c.toId) ? ROAD_SPEED_BONUS : 1);
    const dx = dest.x - c.x;
    const dy = dest.y - c.y;
    const d = Math.hypot(dx, dy);
    if (d <= speed) {
      finishCaravan(state, c, to ?? null, byId);
      continue;
    }
    c.x += (dx / d) * speed;
    c.y += (dy / d) * speed;
    // 隊の者は隊商について歩く
    for (const id of [c.leaderId, ...c.escortIds]) {
      const a = id !== null ? byId.get(id) : undefined;
      if (a?.task && (a.task.kind === 'caravan' || a.task.kind === 'quest') && (a.task.refId === c.id || a.task.kind === 'quest')) {
        a.task.x = c.x;
        a.task.y = c.y;
      }
    }
    // 道中の脅威：近くに護衛がいれば追い払い、いなければ積荷を奪われる
    const danger = m(state, 120);
    for (const th of state.threats) {
      if (th.retreating || Math.abs(th.x - c.x) > danger || Math.abs(th.y - c.y) > danger) continue;
      if (Math.hypot(th.x - c.x, th.y - c.y) > danger) continue;
      const escorts = c.escortIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => !!a && Math.hypot(a.x - c.x, a.y - c.y) < m(state, 200));
      if (escorts.length > 0) {
        for (const e of escorts) th.hp -= 0.8 * e.combatPower * (e.hasWeapon ? 1.5 : 1);
        continue;
      }
      if (c.attacks === 0) state.societyStats.caravansRaided++;
      c.attacks++;
      for (const f of FOOD_ITEMS) {
        const v = c.cargo[f.id];
        if (!v) continue;
        const loss = v * CARAVAN_LOSS_PER_TICK;
        c.cargo[f.id] = v - loss;
        c.lost += loss;
        th.fed += loss;
        state.societyStats.foodLostOnRoad += loss;
      }
      break;
    }
  }
}

function finishCaravan(state: SimulationWorldState, c: Caravan, to: Territory | null, byId: Map<number, WorldAgent>): void {
  const buyer = to ? economyOf(state, to) : state;
  const seller = economyOf(state, liveTerritory(state, c.fromId));
  let delivered = 0;
  for (const f of FOOD_ITEMS) {
    const v = c.cargo[f.id] ?? 0;
    buyer.warehouse.food[f.id] += v;
    delivered += v;
  }
  if (to && buyer !== seller) {
    const price = Math.min(buyer.foodMarketCoin, delivered * buyer.foodPrice);
    buyer.foodMarketCoin -= price;
    seller.foodMarketCoin += price;
  }
  state.caravans = state.caravans.filter((x) => x !== c);
  for (const id of [c.leaderId, ...c.escortIds]) {
    const a = id !== null ? byId.get(id) : undefined;
    if (a?.task?.kind === 'caravan' && a.task.refId === c.id) a.task = null;
  }
  // 護衛の依頼を果たした
  const q = state.quests.find((x) => x.kind === 'escort' && x.targetId === c.id && x.status === 'taken');
  if (q) {
    const takers = q.takerIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => !!a);
    if (to && takers.length > 0) completeQuest(state, q, byId, takers);
    else {
      q.status = 'failed';
      releaseTakers(q, byId);
    }
  }
  if (!to) return;
  state.societyStats.caravansArrived++;
  state.societyStats.foodCarried += delivered;
  const [x, y] = c.fromId < c.toId ? [c.fromId, c.toId] : [c.toId, c.fromId];
  let road = roadBetween(state, x, y);
  if (!road) {
    const ta = liveTerritory(state, x);
    const tb = liveTerritory(state, y);
    road = {
      aId: x,
      bId: y,
      aName: ta?.baseName ?? '',
      bName: tb?.baseName ?? '',
      ax: ta?.x ?? c.x,
      ay: ta?.y ?? c.y,
      bx: tb?.x ?? c.x,
      by: tb?.y ?? c.y,
      trips: 0,
      cycle: state.cycleCount,
    };
    state.roads.push(road);
    // 古道は2つ前の文明紀のものまで残す
    state.roads = state.roads.filter((r) => r.cycle >= state.cycleCount - 2);
  }
  road.cycle = state.cycleCount;
  road.trips++;
  if (road.trips === ROAD_TRIPS) {
    state.societyStats.roadsBuilt++;
    addOrgRecord(state, 'society', `${c.fromName}・${c.toName}`, `『${c.fromName}』と『${c.toName}』を結ぶ道が、隊商に踏み固められて街道になりました。`, 'text-amber-200');
  }
  addOrgRecord(
    state,
    'society',
    c.fromName,
    `『${c.fromName}』の隊商が『${c.toName}』に着き、食料${delivered.toFixed(1)}を届けました（${state.tick - c.departedTick}tick${c.lost > 0 ? `・道中で${c.lost.toFixed(1)}を奪われた` : ''}）。`
  );
}

/* ─────────────────────────── 市と祭り ─────────────────────────── */

function runGatherings(state: SimulationWorldState, byId: Map<number, WorldAgent>): void {
  // 終わった市・祭り
  for (const g of [...state.gatherings]) {
    if (state.tick < g.endTick) {
      tickGathering(state, g, byId);
      continue;
    }
    endGathering(state, g, byId);
  }
  // 始まる市・祭り
  for (const t of state.territories) {
    if (t.ruinTick !== null || !t.government) continue;
    if (state.gatherings.some((g) => g.territoryId === t.id)) continue;
    // 法典化型の信念の特異点に染まった領域では、市も祭りも開かれない（BeliefSystem）
    if (creedOfTerritory(state, t.id)?.archetype === 'codifier') continue;
    if ((state.tick + t.id * 37) % BAZAAR_PERIOD === 0) startGathering(state, t, 'bazaar', byId);
    else if ((state.tick + t.id * 53) % FESTIVAL_PERIOD === 0) {
      const econ = economyOf(state, t);
      if (econ.foodRegime !== 'famine' && t.government.treasury >= FESTIVAL_MIN_TREASURY) startGathering(state, t, 'festival', byId);
    }
  }
}

function startGathering(state: SimulationWorldState, t: Territory, kind: 'bazaar' | 'festival', byId: Map<number, WorldAgent>): void {
  const length = kind === 'bazaar' ? BAZAAR_LENGTH : FESTIVAL_LENGTH;
  const name = territoryLabel(t);
  const g: Gathering = { kind, territoryId: t.id, name, startTick: state.tick, endTick: state.tick + length, attendeeIds: [], volume: 0 };
  const round = Math.floor(state.tick / BAZAAR_PERIOD);
  const invite = (a: WorldAgent, share: number): void => {
    if ((a.id + round) % share !== 0) return;
    g.attendeeIds.push(a.id);
    const jx = Math.cos(a.id * 2.399) * t.radius * 0.3;
    const jy = Math.sin(a.id * 2.399) * t.radius * 0.3;
    assign(a, {
      kind,
      refId: t.id,
      x: t.x + jx,
      y: t.y + jy,
      until: g.endTick,
      intent: kind === 'bazaar' ? `『${name}』の市へ` : `『${name}』の祭りに加わる`,
    });
  };
  // 住人（市は半分、祭りは全員）と、市なら近くの領域の人（4人に1人）
  for (const a of freeResidents(state, t, byId)) invite(a, kind === 'bazaar' ? 2 : 1);
  if (kind === 'bazaar') {
    const range = territoryDistance(state.scale, 'nationRange');
    for (const o of state.territories) {
      if (o === t || o.ruinTick !== null || Math.hypot(o.x - t.x, o.y - t.y) > range) continue;
      for (const a of freeResidents(state, o, byId)) invite(a, 4);
    }
  }
  if (g.attendeeIds.length === 0) return;
  if (kind === 'festival') {
    // 宴の食料を、統治の金庫から市場で買う
    const gov = t.government!;
    const spend = gov.treasury * FESTIVAL_SPEND;
    gov.treasury -= spend;
    economyOf(state, t).foodMarketCoin += spend;
    g.volume = spend;
    state.societyStats.festivalSpend += spend;
  }
  state.gatherings.push(g);
}

function tickGathering(state: SimulationWorldState, g: Gathering, byId: Map<number, WorldAgent>): void {
  if ((state.tick - g.startTick) % 4 !== 2) return;
  const t = liveTerritory(state, g.territoryId);
  if (!t) return;
  const near = (a: WorldAgent): boolean => Math.hypot(a.x - t.x, a.y - t.y) <= t.radius * 0.6 + m(state, 40);
  const present = g.attendeeIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => !!a && near(a));
  if (g.kind === 'festival') {
    for (const a of present) {
      a.noise = Math.max(0, a.noise - 2);
      a.rebellion = Math.max(0, a.rebellion - 1.5);
    }
    return;
  }
  // 市：買い物の課題を抱えた者は値切り、居合わせた商人が仲立ちの手数料を得る
  const merchants = present.filter((a) => a.job === 'merchant');
  for (const a of present) {
    const mi = a.mission;
    if (!mi || mi.route !== 'buy' || mi.target <= 0 || mi.bargained) continue;
    mi.target *= BAZAAR_DISCOUNT;
    mi.bargained = true;
    g.volume++;
    state.societyStats.bazaarTrades++;
    const broker = merchants[(a.id + g.volume) % Math.max(1, merchants.length)];
    if (broker && broker !== a) broker.wealth += a.spend(BAZAAR_FEE);
  }
}

function endGathering(state: SimulationWorldState, g: Gathering, byId: Map<number, WorldAgent>): void {
  state.gatherings = state.gatherings.filter((x) => x !== g);
  for (const id of g.attendeeIds) {
    const a = byId.get(id);
    if (a?.task && a.task.kind === g.kind && a.task.refId === g.territoryId) a.task = null;
  }
  const t = liveTerritory(state, g.territoryId);
  if (g.kind === 'bazaar') {
    state.societyStats.bazaars++;
    const visitors = g.attendeeIds.filter((id) => byId.get(id)?.territoryId !== g.territoryId).length;
    addOrgRecord(state, 'society', g.name, `『${g.name}』に市が立ち、${g.attendeeIds.length}人（よその領域から${visitors}人）が集まって、${g.volume}件の値切りが交わされました。`);
    return;
  }
  state.societyStats.festivals++;
  if (t) {
    const fuse = economyOf(state, t).conflictFuse;
    for (const k of Object.keys(fuse) as (keyof typeof fuse)[]) fuse[k] *= 0.6;
  }
  addOrgRecord(state, 'society', g.name, `『${g.name}』で祭りが開かれ、${g.attendeeIds.length}人が宴を囲みました（宴の費え${g.volume.toFixed(1)}）。`, 'text-pink-200');
}

/* ─────────────────────────── 裁き・民兵・徒弟と免許（OrganizationSystem の見直しから） ─────────────────────────── */

/** 統治が、恨みを抱えた住人の争いを裁く。裁きを受け入れた者は恨みが晴れ、科料を納める */
export function holdTrials(state: SimulationWorldState, t: Territory, residents: WorldAgent[]): void {
  const gov = t.government;
  if (!gov) return;
  let n = 0;
  let fines = 0;
  for (const a of residents) {
    if (a.grudgeUntil <= state.tick || a.conformity < 0.4) continue;
    a.grudgeUntil = state.tick;
    a.rebellion = Math.max(0, a.rebellion - 3);
    const fine = Math.max(0, Math.min(a.wealth, Math.min(2, a.wealth * 0.1)));
    a.wealth -= fine;
    a.dayExemptLoss += fine;
    gov.treasury += fine;
    fines += fine;
    n++;
  }
  if (n === 0) return;
  state.societyStats.trials += n;
  state.societyStats.finesCollected += fines;
  const judge = state.organizations.some((o) => o.kind === 'temple_mediation' && o.territoryId === t.id) ? '神殿' : gov.form === 'lord' ? '領主' : '長老会';
  addOrgRecord(state, 'society', territoryLabel(t), `『${territoryLabel(t)}』の${judge}が${n}件の争いを裁き、科料${fines.toFixed(1)}を取りました。`);
}

/** 戦のあいだ、統治が住人から民兵を集めて国境へ向かわせる（集めてある間は補うだけ） */
export function draftMilitia(state: SimulationWorldState, t: Territory, enemy: Territory, residents: WorldAgent[]): WorldAgent[] {
  const front = { x: t.x + (enemy.x - t.x) * 0.3, y: t.y + (enemy.y - t.y) * 0.3 };
  const current = residents.filter((a) => a.task?.kind === 'militia' && a.task.refId === t.id);
  for (const a of current) a.task!.until = state.tick + 110;
  const need = MILITIA_SIZE - current.length;
  if (need > 0) {
    const recruits = residents
      .filter((a) => a.task === null && isAdult(a) && a.energy >= 50 && a.job !== 'mercenary')
      .sort((x, y) => y.energy - x.energy || x.id - y.id)
      .slice(0, need);
    for (const a of recruits) {
      assign(a, { kind: 'militia', refId: t.id, x: front.x, y: front.y, until: state.tick + 110, intent: `民兵として『${territoryLabel(enemy)}』との国境を守る` });
      current.push(a);
    }
    state.societyStats.militiaDrafted += recruits.length;
  }
  return current;
}

/** ギルドの親方が若い住人を弟子にとって作り方を教え、ギルドに属さない職人から免許料を取る */
export function guildCrafts(
  state: SimulationWorldState,
  orgId: number,
  members: WorldAgent[],
  residents: WorldAgent[]
): { taught: number; fees: number } {
  const org = state.organizations.find((o) => o.id === orgId);
  if (!org) return { taught: 0, fees: 0 };
  const masters = members.filter((a) => knowsRecipe(state, a)).length;
  let taught = 0;
  if (masters > 0) {
    const pupils = residents
      .filter((a) => a.age / Math.max(1, a.maxAge) < 0.35 && a.age / Math.max(1, a.maxAge) >= 0.12 && !knowsRecipe(state, a))
      .sort((x, y) => x.id - y.id)
      .slice(0, masters);
    for (const p of pupils) {
      learnRecipeByPractice(state, p);
      taught++;
    }
  }
  let fees = 0;
  for (const a of residents) {
    if (a.job === null || !CRAFT_JOBS.has(a.job) || a.orgId === org.id) continue;
    const fee = Math.min(a.wealth, LICENSE_FEE);
    a.wealth -= fee;
    a.dayExemptLoss += fee;
    org.treasury += fee;
    fees += fee;
  }
  state.societyStats.apprenticeships += taught;
  state.societyStats.licenseFees += fees;
  return { taught, fees };
}
