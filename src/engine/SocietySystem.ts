/**
 * 社会を回す仕組み：依頼と掲示板・隊商と街道・市と祭り・裁き・民兵・徒弟と免許の入口
 *
 * 乱数は使わない。
 * - 依頼と掲示板（QuestBoard）：個人（長を含む）が自分の目的で依頼を出し、報酬を預ける。仲介屋が掲示板を営み手数料を取る。
 *   知った人が自分で引き受け、その場所へ向かう。果たせば報酬を分け合う（統治の自動掲示・自動割当はない）。
 * - 隊商と街道：交易協定・同盟を結んだ領域どうしの食料は、商人の一行（隊商）が運ぶ。積荷は道中にあり、
 *   脅威に襲われると護衛がいなければ奪われる。着けば買い手の市場が代金を払う。同じ道を2回通ると街道になり、速く進める。
 *   守りの契約がなければ、隊商を率いる本人が護衛の依頼を出す。
 * - 市と祭り（Gatherings）：市は商人・仲介屋が商売として、祭りは共同体・組織が目的として開く（暦では開かれない）。
 * - 裁き・民兵・徒弟・免許（SocialInstitutions）：担い手・応じる人・守る人は W の分布から出る。
 *
 * 塩貨は増えも減りもしない（報酬・手数料・宴の代金・科料・免許料・隊商の代金は持ち主が移るだけ）。
 * 食料は隊商の積荷として道中にある間も数え、脅威に奪われた分だけ減る。
 */

import { BEAT_SECONDS, MOTION_SCALE } from '../data/timeScale';
import { followCaravan, noteEscortPay, presentAtCaravan } from './CaravanCompany';
import { isSocialBeing } from '../models/SpeciesSociety';
import { MATERIAL_UNIT_KG, carryCapKg, fitLoad, foodMixKg, foodUnitKg, loadDragAt, noteHaul } from './space/Load';
import { askPrice, foodHeld, noteBulkTrade, sellable, sellableFar } from './Trade';
import { runGatherings } from './Gatherings';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Territory } from '../models/TerritoryTypes';
import { territoryLabel } from '../models/TerritoryTypes';
import type { Caravan, Quest, SocialTask } from '../models/SocietyTypes';
import type { FoodItemId } from '../data/foodItems';
import { FOOD_ITEMS } from '../data/foodItems';
import { metersToNorm } from '../data/worldScale';
import { isResident } from './TerritorySystem';
import { addOrgRecord } from './OrganizationSystem';
import { payQuest, postPersonalQuest, reviewRequests, rewardTakers } from './QuestBoard';
import { onHireDelivered } from './DesireWealth';
import { bumpSocialOrg, huntWitnesses, noteHuntSight, perceivesThreat } from './QuestWitness';

/* ─────────────────────────── 定数 ─────────────────────────── */

const QUEST_REVIEW_INTERVAL = 20;
const QUEST_REVIEW_OFFSET = 7;
const GATHER_AMOUNT = 2;
const GATHER_WORK_TICKS = 6;

const CARAVAN_SPEED = 0.01 * MOTION_SCALE * BEAT_SECONDS;
const ROAD_SPEED_BONUS = 1.4;
const ROAD_TRIPS = 2;
const CARAVAN_LOSS_PER_TICK = 0.05;



/* ─────────────────────────── 共通 ─────────────────────────── */

const m = (state: SimulationWorldState, meters: number): number => metersToNorm(state.scale, meters);

const isAdult = (a: WorldAgent): boolean => a.age / Math.max(1, a.maxAge) >= 0.2 && a.workCapacity > 0;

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

function reviewQuestBoard(state: SimulationWorldState, byId: Map<number, WorldAgent>): void {
  reviewRequests(
    state,
    byId,
    (a, q) =>
      assign(a, {
        kind: 'quest',
        refId: q.id,
        x: q.x,
        y: q.y,
        until: q.expiresTick,
        intent: q.kind === 'hunt' ? '依頼を引き受けて脅威の討伐へ' : q.kind === 'gather' ? '依頼を引き受けて資材の採取に' : '依頼を引き受けて隊商の護衛に',
      }),
    (q) => releaseTakers(q, byId)
  );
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
  state.socialStats.requestsDone++;
  const paid = payQuest(state, q, byId);
  const what = q.kind === 'hunt' ? '脅威を退け' : q.kind === 'gather' ? `資材${GATHER_AMOUNT * takers.length}を持ち帰り` : '隊商を送り届け';
  rewardTakers(state, q, takers, paid, what);
  state.societyStats.rewardsPaid += paid;
  releaseTakers(q, byId);
  const who = takers.map((a) => `#${a.id}`).join('・');
  addOrgRecord(state, 'society', q.poster, `『${q.poster}』の依頼で、${who}が${what}、報酬${paid.toFixed(1)}を受け取りました。`);
}

/** 依頼を引き受けた者の行き先を、隊商の今の位置に合わせ（討伐は依頼に記された場所のまま）、果たしたかを確かめる */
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
      // 結末を決めるのは引き受け手の知覚だけ（QuestWitness）：狙いの脅威が世界にいる間は、引き受け手が知覚した tick を記す。
      // 退くのを知覚したか、姿が消える直前まで知覚していた引き受け手がいれば果たした。誰も知らない結末なら、依頼の期限まで務めが続く
      // （以前は世界が脅威の生死・退きを見て、依頼の場所の 250m 内に引き受け手がいれば達成、いなければその場で失敗にしていた）
      if (th) noteHuntSight(state, q, takers, th);
      if (th && !th.retreating) continue;
      const knew = huntWitnesses(state, q, takers, th);
      if (knew.length === 0) {
        if (q.targetGoneTick === undefined) {
          q.targetGoneTick = state.tick;
          bumpSocialOrg(state, `討伐達成:結末を知る引き受け手がいない（${th ? '退いたが知覚していない' : '姿が消えたが直前まで知覚していない'}。期限まで務めが続く）`);
        }
        continue;
      }
      bumpSocialOrg(state, `討伐達成:果たした（引き受け手が${th ? '退くのを知覚した' : '消える直前まで知覚していた'}）`);
      state.societyStats.threatsHunted++;
      completeQuest(state, q, byId, knew);
      continue;
    } else if (q.kind === 'gather') {
      const arrived = takers.filter((a) => Math.hypot(a.x - q.x, a.y - q.y) < m(state, 60));
      for (const a of arrived) if (a.task!.until > state.tick + GATHER_WORK_TICKS) a.task!.until = state.tick + GATHER_WORK_TICKS;
      if (arrived.length > 0 && arrived.some((a) => a.task!.until <= state.tick)) {
        // 一人が持ち帰れる建材は背負える重さまで（建材1単位の重さ＝体積×密度。space/Load）
        let brought = 0;
        for (const a of arrived) {
          const got = fitLoad(state, a, 'gather', GATHER_AMOUNT, MATERIAL_UNIT_KG, 0.25);
          noteHaul(state, a, 'gather', got * MATERIAL_UNIT_KG);
          brought += got;
        }
        // 採った材は依頼の行き先へ：建築の現場、雇い主の手元、依頼主の手元（倉庫はない）
        const project = state.buildProjects.find((p) => p.id === q.targetId);
        const receiver = q.employerId !== undefined ? byId.get(q.employerId) : q.payer.kind === 'person' ? byId.get(q.payer.agentId) : byId.get(q.payer.leaderId);
        if (project) project.materials += brought;
        else if (receiver) receiver.larder.materials += brought;
        else for (const a of arrived) a.larder.materials += brought / arrived.length;
        state.societyStats.materialsGathered += brought;
        completeQuest(state, q, byId, arrived);
        // 人を雇った採取なら、雇い主の手元に材が入る（売って利を取るのは売れた時。DesireWealth）
        if (q.employerId !== undefined) onHireDelivered(state, q, byId.get(q.employerId));
      }
    } else if (q.kind === 'escort') {
      // 護衛の依頼を引き受けた者の行き先は、隊商が進んだ時に moveCaravans → CaravanCompany.followCaravan が決める
      // （隊商をいま知覚できていればその位置、できなければ保持している場所のまま。以前はここで毎ティック隊商の今の位置へ書き換えていた）
      if (!caravans.has(q.targetId ?? -1)) continue;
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
 * 隊商で食料を運んで売る（OrganizationSystem の交易から）。同じ2つの領域の間に隊商が出ている間は送らない。
 * 倉庫はないので、隊商を率いる人が送り手の領域の住人から余った食料を言い値で買い集め（share は余りのうち買う割合）、
 * 着いたら行き先の住人に売る（売れ残りは率いる人の蓄えへ）。塩貨と食料は人から人へ移るだけで増えも減りもしない
 */
export function dispatchCaravan(
  state: SimulationWorldState,
  from: Territory,
  to: Territory,
  share: number,
  byId: Map<number, WorldAgent>,
  /** 運んで売る成功から担い手になった人が率いる時（Carrying） */
  leaderPick?: WorldAgent
): number {
  if (state.caravans.some((c) => (c.fromId === from.id && c.toId === to.id) || (c.fromId === to.id && c.toId === from.id))) return 0;
  const free = freeResidents(state, from, byId);
  const leader = leaderPick ?? free.filter((a) => a.job === 'merchant').sort((x, y) => x.id - y.id)[0] ?? [...free].sort((x, y) => y.energy - x.energy || x.id - y.id)[0];
  if (!leader) return 0;
  const cargo: Partial<Record<FoodItemId, number>> = {};
  let loaded = 0;
  // 積めるのは率いる者が背負える重さまで（重さ＝体積×密度。space/Load）
  let room = carryCapKg(leader);
  let wanted = 0;
  const sellers = from.memberIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => !!a && a !== leader && isSocialBeing(a));
  for (const s0 of sellers) {
    // 担い手が率いる時は、遠くへ運ぶために住人が取り置いた売り置きも買い集める
    const avail = leaderPick ? sellableFar(s0) : sellable(s0, 'food');
    const spare = avail * share;
    if (spare <= 0.01) continue;
    const price = askPrice(s0, 'food', avail);
    const afford = Math.min(spare, leader.wealth / Math.max(1e-6, price));
    const held = foodHeld(s0);
    const unitKg = foodUnitKg(s0);
    wanted += afford * unitKg;
    const qty = Math.min(afford, room / unitKg);
    if (qty <= 0.01) break;
    room -= qty * unitKg;
    for (const f of FOOD_ITEMS) {
      const take = (s0.larder.food[f.id] / held) * qty;
      if (take <= 0) continue;
      s0.larder.food[f.id] -= take;
      cargo[f.id] = (cargo[f.id] ?? 0) + take;
    }
    const paid = leader.spend(qty * price);
    s0.wealth += paid;
    if (leaderPick) s0.setAside = Math.max(0, s0.setAside - qty);
    noteBulkTrade(state, leader, s0, qty, price, paid);
    loaded += qty;
  }
  const ls = state.space.load;
  const kg = foodMixKg(cargo);
  if (wanted > kg + 1e-6) {
    if (loaded > 0) ls.split.caravan++;
    else ls.cannot.caravan++;
    ls.leftKg.caravan += wanted - kg;
  }
  if (loaded <= 0) return 0;
  noteHaul(state, leader, 'caravan', kg);
  const caravan: Caravan = {
    id: state.societyStats.nextCaravanId++,
    fromId: from.id,
    toId: to.id,
    fromName: territoryLabel(from),
    toName: territoryLabel(to),
    x: from.x,
    y: from.y,
    cargo,
    leaderId: leader.id,
    escortIds: [],
    departedTick: state.tick,
    attacks: 0,
    lost: 0,
  };
  state.caravans.push(caravan);
  state.societyStats.caravansSent++;
  assign(leader, { kind: 'caravan', refId: caravan.id, x: from.x, y: from.y, until: state.tick + 400, intent: `隊商を率いて『${caravan.toName}』へ` });
  // 護衛：守りの契約を結んだ傭兵団がいればその団員、いなければ護衛の依頼を掲示する
  const guardOrg = from.government?.guardOrgId != null ? state.organizations.find((o) => o.id === from.government!.guardOrgId) : undefined;
  const guards = guardOrg ? guardOrg.memberIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => !!a && a.task === null && isAdult(a)).slice(0, 2) : [];
  for (const g of guards) {
    caravan.escortIds.push(g.id);
    assign(g, { kind: 'caravan', refId: caravan.id, x: from.x, y: from.y, until: state.tick + 400, intent: `守りの契約で隊商を護衛（『${caravan.toName}』へ）` });
  }
  // 守りがいなければ、隊商を率いる本人が護衛を頼む（報酬は本人が決めて預ける）
  if (guards.length === 0) {
    const q = postPersonalQuest(state, leader, {
      kind: 'escort',
      territoryId: from.id,
      targetId: caravan.id,
      x: from.x,
      y: from.y,
      slots: 2,
      expiresTick: state.tick + 400,
      text: `『${caravan.toName}』行きの隊商の護衛を依頼`,
    });
    if (q) caravan.escortIds = q.takerIds; // 引き受け手が決まれば護衛になる（同じ配列を共有）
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
    // 積荷が重いほど隊商の歩みは遅い（率いる者が背負える重さに対する割合。space/Load）
    const leader = c.leaderId !== null ? byId.get(c.leaderId) : undefined;
    const heavy = leader ? loadDragAt(foodMixKg(c.cargo) / Math.max(1, carryCapKg(leader))) : 1;
    state.space.load.caravanTicks++;
    state.space.load.caravanSpeedSum += 1 / heavy;
    const speed = (CARAVAN_SPEED * (roadBetween(state, c.fromId, c.toId) ? ROAD_SPEED_BONUS : 1)) / heavy;
    const dx = dest.x - c.x;
    const dy = dest.y - c.y;
    const d = Math.hypot(dx, dy);
    if (d <= speed) {
      finishCaravan(state, c, to ?? null, byId);
      continue;
    }
    c.x += (dx / d) * speed;
    c.y += (dy / d) * speed;
    // 隊の者は隊商について歩く：隊商をいま知覚できている者だけが行き先をその位置にする（CaravanCompany）
    for (const id of [c.leaderId, ...c.escortIds]) {
      const a = id !== null ? byId.get(id) : undefined;
      if (a?.task && (a.task.kind === 'caravan' || a.task.kind === 'quest') && (a.task.refId === c.id || a.task.kind === 'quest')) followCaravan(state, a, c);
    }
    // 道中の脅威：近くに護衛がいれば追い払い、いなければ積荷を奪われる
    const danger = m(state, 120);
    for (const th of state.threats) {
      if (th.retreating || Math.abs(th.x - c.x) > danger || Math.abs(th.y - c.y) > danger) continue;
      if (Math.hypot(th.x - c.x, th.y - c.y) > danger) continue;
      // 守るのは、隊商のそば（200m）にいて、襲ってきた獣を自分で知覚している護衛だけ（既存の脅威の知覚。QuestWitness.perceivesThreat）
      const near = c.escortIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => !!a && Math.hypot(a.x - c.x, a.y - c.y) < m(state, 200));
      const escorts = near.filter((a) => perceivesThreat(state, a, th));
      if (near.length > escorts.length) bumpSocialOrg(state, '隊商被害:そばの護衛が獣を知覚していない（延べ。基準なら守っていた）', near.length - escorts.length);
      if (escorts.length > 0) {
        bumpSocialOrg(state, '隊商被害:護衛が獣を知覚して守った');
        for (const e of escorts) th.hp -= 0.8 * e.combatPower * (e.hasWeapon ? 1.5 : 1);
        continue;
      }
      // 損害として記録に残るのは、隊の者（率いる者・護衛）が襲った獣を知覚していた間に奪われた分だけ
      const crew = [c.leaderId, ...c.escortIds].map((id) => (id !== null ? byId.get(id) : undefined)).filter((a): a is WorldAgent => !!a);
      const seen = crew.some((a) => perceivesThreat(state, a, th));
      bumpSocialOrg(state, `隊商被害:奪われた（${seen ? '隊の者が知覚していた' : '隊の者は誰も知覚していない'}）`);
      if (c.attacks === 0) state.societyStats.caravansRaided++;
      c.attacks++;
      for (const f of FOOD_ITEMS) {
        const v = c.cargo[f.id];
        if (!v) continue;
        const loss = v * CARAVAN_LOSS_PER_TICK;
        c.cargo[f.id] = v - loss;
        c.lost += loss;
        if (seen) c.lostSeen = (c.lostSeen ?? 0) + loss;
        th.fed += loss;
        state.societyStats.foodLostOnRoad += loss;
      }
      break;
    }
  }
}

function finishCaravan(state: SimulationWorldState, c: Caravan, to: Territory | null, byId: Map<number, WorldAgent>): void {
  const delivered = FOOD_ITEMS.reduce((s0, f) => s0 + (c.cargo[f.id] ?? 0), 0);
  sellCargo(state, c, to, byId);
  state.caravans = state.caravans.filter((x) => x !== c);
  for (const id of [c.leaderId, ...c.escortIds]) {
    const a = id !== null ? byId.get(id) : undefined;
    if (a?.task?.kind === 'caravan' && a.task.refId === c.id) a.task = null;
  }
  // 護衛の依頼を果たした：報酬は、隊商が着いた時にそのそばに居合わせた（隊商を知覚できている）引き受け手にだけ（CaravanCompany.presentAtCaravan）
  const q = state.quests.find((x) => x.kind === 'escort' && x.targetId === c.id && x.status === 'taken');
  if (q) {
    const takers = q.takerIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => !!a);
    const present = to ? takers.filter((a) => presentAtCaravan(state, a, c)) : [];
    noteEscortPay(state, q.takerIds.length, takers, present, to !== null, c);
    if (to && present.length > 0) completeQuest(state, q, byId, present);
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
    `『${c.fromName}』の隊商が『${c.toName}』に着き、食料${delivered.toFixed(1)}を届けました（${state.tick - c.departedTick}tick${(c.lostSeen ?? 0) > 0 ? `・隊の者が見た道中の損害${(c.lostSeen ?? 0).toFixed(1)}` : ''}）。`
  );
}

/* ─────────────────────────── 市と祭り ─────────────────────────── */

/* 裁き・民兵・徒弟と免許は SocialInstitutions（W の分布から出る制度） */
export { draftMilitia, guildCrafts, holdTrials } from './SocialInstitutions';

/**
 * 着いた積荷を売る：行き先の住人のうち蓄えの薄い人（2日分に満たない人）が、率いる人の言い値で買えるだけ買う。
 * 売れ残りは率いる人の蓄えへ。率いる人がいなければ（倒れた）、積荷は行き先の住人に分けられる
 */
function sellCargo(state: SimulationWorldState, c: Caravan, to: Territory | null, byId: Map<number, WorldAgent>): void {
  const leader = c.leaderId !== null ? byId.get(c.leaderId) : undefined;
  const total = FOOD_ITEMS.reduce((s0, f) => s0 + (c.cargo[f.id] ?? 0), 0);
  if (total <= 0) return;
  const residents = to ? to.memberIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => !!a && isSocialBeing(a) && a !== leader) : [];
  const move = (dst: WorldAgent, qty: number): void => {
    const left = FOOD_ITEMS.reduce((s0, f) => s0 + (c.cargo[f.id] ?? 0), 0);
    if (left <= 0) return;
    for (const f of FOOD_ITEMS) {
      const v = c.cargo[f.id] ?? 0;
      if (v <= 0) continue;
      const take = (v / left) * Math.min(qty, left);
      c.cargo[f.id] = v - take;
      dst.larder.food[f.id] += take;
    }
  };
  if (!leader) {
    for (const r of residents) move(r, total / residents.length);
    return;
  }
  const price = leader.priceSeen.food * 1.2;
  for (const r of residents) {
    const want = 2 - foodHeld(r);
    if (want <= 0) continue;
    const qty = Math.min(want, r.wealth / Math.max(1e-6, price), FOOD_ITEMS.reduce((s0, f) => s0 + (c.cargo[f.id] ?? 0), 0));
    if (qty <= 0.01) continue;
    const paid = r.spend(qty * price);
    leader.wealth += paid;
    move(r, qty);
    noteBulkTrade(state, r, leader, qty, price, paid);
  }
  move(leader, Infinity);
}
