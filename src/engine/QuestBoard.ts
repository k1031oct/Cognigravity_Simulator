/**
 * 依頼と掲示板（性質定義 8-1・8-2）
 *
 * - 依頼は個人（長を含む）が自分の目的・課題として出し、報酬は出す側が決めて預ける：
 *     脅威を見た人が討伐を、材が要る大工・職人が資材の採取を、隊商を率いる商人が護衛を頼む。
 *     長は自分の組織の金庫から出せる。統治が自動で依頼を出すことはない。
 * - 掲示板は仲介屋が営む商売：仲介屋は塩貨を払って掲示板を構え、見直しごとに維持の費用を払い、
 *   掲示板を通して果たされた依頼の報酬から手数料を取る（手数料の割合は仲介屋の w3 で決まる）。払えなくなれば畳む。
 * - 掲示板のある領域の依頼は、その領域の住人みなが知る。掲示板がなければ、依頼主の近くにいる人だけが知る（口伝え）。
 * - 引き受けは自動では割り当てない。知った人が、自分の目的・不満・懐と照らして自分で引き受ける。
 *   果たせば不満が和らぎ熱量が増し、果たせなければ不満が残る。誰も引き受けないまま期限が来た依頼は消え、出した人に不満が残る。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Territory } from '../models/TerritoryTypes';
import type { NoticeBoard } from '../models/SocialTypes';
import type { Quest } from '../models/SocietyTypes';
import { personName } from '../data/organizations';
import { clamp } from '../utils/math';
import { noteDemand } from './JobDemand';
import { lostWithoutOwner } from './OwnedStock';
import { noteCausal } from './EmergenceMeter';
import { addGrievance, easeGrievance } from './Grievance';
import { purposeOf } from './CommunityPatterns';
import { reportDeed } from './Renown';
import { addOrgRecord } from './OrganizationSystem';
import { satisfyDesire } from './Desires';
import { bumpSocialOrg, knowsQuest, threatWitness, type QuestKnow } from './QuestWitness';

/* ─────────────────────────── 定数 ─────────────────────────── */

export const QUEST_TTL = 80;
/** 依頼主が報酬に出す割合（手持ちに対して）と、帰属（w3）による上乗せ */
const REWARD_SHARE = 0.15;
const REWARD_MIN = 1;
const REWARD_MAX = 8;
/** 引き受ける気になる値（報酬の魅力＋目的の一致） */
const ACCEPT_THRESHOLD = 0.45;
/** 依頼主・引き受け手の不満 */
const EXPIRED_POSTER_GRIEVANCE = 5;
const FAILED_TAKER_GRIEVANCE = 4;
const DONE_EASE = 3;
const DONE_ZEAL = 0.02;
/** 掲示板を構える費用・見直しごとの維持費（仲介屋が払う）と手数料の割合 */
const BOARD_OPEN_COST = 3;
const BOARD_UPKEEP = 0.15;
const FEE_BASE = 0.05;
const FEE_W3 = 0.15;

const isAdult = (a: WorldAgent): boolean => a.age / Math.max(1, a.maxAge) >= 0.2 && a.workCapacity > 0;

/** 依頼主が決める報酬（手持ちから。帰属を重んじる人ほど多く出す） */
export function rewardOffer(a: WorldAgent): number {
  return clamp(a.wealth * REWARD_SHARE * (0.5 + Math.max(0, a.w[2])), REWARD_MIN, REWARD_MAX);
}

/** 本人が報酬を預けて依頼を出す（払えなければ出さない） */
export function postPersonalQuest(
  state: SimulationWorldState,
  poster: WorldAgent,
  q: Omit<Quest, 'id' | 'takerIds' | 'postedTick' | 'status' | 'payer' | 'poster' | 'reward' | 'boardId'>
): Quest | null {
  const reward = rewardOffer(poster);
  if (poster.wealth < reward) return null;
  poster.wealth -= reward;
  poster.dayExemptLoss += reward;
  const board = boardOf(state, q.territoryId);
  const quest: Quest = {
    ...q,
    id: state.societyStats.nextQuestId++,
    poster: `${personName(state.worldSeed, poster.id)}（#${poster.id}）`,
    payer: { kind: 'person', agentId: poster.id, escrow: reward },
    reward,
    boardId: board?.id ?? null,
    takerIds: [],
    postedTick: state.tick,
    status: 'open',
  };
  if (board) board.posted++;
  state.quests.push(quest);
  state.societyStats.questsPosted++;
  return quest;
}

export function boardOf(state: SimulationWorldState, territoryId: number): NoticeBoard | undefined {
  const t = state.territories.find((x) => x.id === territoryId && x.ruinTick === null);
  if (!t) return undefined;
  return state.noticeBoards.find((b) => Math.hypot(b.x - t.x, b.y - t.y) <= t.radius);
}

/** 報酬を払う：預けた分（本人の依頼）か、組織の金庫から。掲示板を通した依頼は仲介屋が手数料を取る */
export function payQuest(state: SimulationWorldState, q: Quest, byId: Map<number, WorldAgent>): number {
  let paid = 0;
  if (q.payer.kind === 'person') {
    paid = q.payer.escrow;
    q.payer.escrow = 0;
  } else {
    const orgId = q.payer.orgId;
    const org = state.organizations.find((o) => o.id === orgId);
    if (org) {
      paid = Math.min(org.treasury, q.reward);
      org.treasury -= paid;
    }
  }
  const board = q.boardId !== null ? state.noticeBoards.find((b) => b.id === q.boardId) : undefined;
  const broker = board ? byId.get(board.brokerId) : undefined;
  if (board && broker) {
    const fee = paid * board.feeRate;
    broker.wealth += fee;
    paid -= fee;
  }
  return paid;
}

/** 果たせなかった・消えた依頼の預かりを依頼主へ返す */
function refund(state: SimulationWorldState, q: Quest, byId: Map<number, WorldAgent>): void {
  if (q.payer.kind !== 'person' || q.payer.escrow <= 0) return;
  const poster = byId.get(q.payer.agentId);
  if (poster) poster.wealth += q.payer.escrow;
  else lostWithoutOwner(state, '依頼の預かり', q.payer.escrow);
  q.payer.escrow = 0;
}

/** 依頼が果たされた：引き受け手に報酬を分け、不満が和らぎ、熱量が増す */
export function rewardTakers(state: SimulationWorldState, q: Quest, takers: WorldAgent[], paid: number, what: string): void {
  for (const a of takers) {
    a.wealth += paid / Math.max(1, takers.length);
    easeGrievance(a, DONE_EASE);
    if (a.orgId !== null) a.zeal = Math.min(1, a.zeal + DONE_ZEAL);
    satisfyDesire(state, a, 'complete');
  }
  const [first, ...rest] = takers;
  if (first) {
    reportDeed(state, first, 'quest', q.kind === 'hunt' ? 2 : 1, `${q.poster}の依頼で#${first.id}が${what}`, {
      alsoAbout: rest.slice(0, 2).map((o) => ({ kind: 'person' as const, id: o.id })),
    });
  }
}

/* ─────────────────────────── 見直し ─────────────────────────── */

/** 依頼の見直し：期限切れ、本人による依頼の発出、掲示板の開閉、自分での引き受け */
export function reviewRequests(state: SimulationWorldState, byId: Map<number, WorldAgent>, assignQuest: (a: WorldAgent, q: Quest) => void, releaseTakers: (q: Quest) => void): void {
  for (const q of state.quests) {
    if ((q.status === 'open' || q.status === 'taken') && state.tick > q.expiresTick) {
      if (q.status === 'open' && q.payer.kind === 'person') {
        const poster = byId.get(q.payer.agentId);
        if (poster) addGrievance(poster, EXPIRED_POSTER_GRIEVANCE);
      }
      for (const id of q.takerIds) {
        const a = byId.get(id);
        if (a) addGrievance(a, FAILED_TAKER_GRIEVANCE);
      }
      q.status = 'failed';
      state.societyStats.questsFailed++;
      refund(state, q, byId);
      releaseTakers(q);
    }
  }
  state.quests = state.quests.filter((q) => q.status === 'open' || q.status === 'taken');
  postFromWitnesses(state, byId);
  reviewBoards(state, byId);
  acceptByChoice(state, byId, assignQuest);
}

/**
 * 脅威を実際に知覚している人が討伐を頼む（QuestWitness.threatWitness：既存の脅威の知覚で見えている・聞こえている大人のうち最も近い人）。
 * 同じ脅威の依頼がすでにあるかは、その人が知っている依頼（QuestWitness.knowsQuest）だけで見る。知らなければ重ねて頼む
 */
function postFromWitnesses(state: SimulationWorldState, byId: Map<number, WorldAgent>): void {
  for (const th of state.threats) {
    if (th.retreating) continue;
    const witness = threatWitness(state, th, (a) => byId.get(a.id) === a && a.territoryId !== null && isAdult(a));
    if (!witness || witness.territoryId === null) continue;
    const same = state.quests.filter((q) => q.kind === 'hunt' && q.targetId === th.id);
    if (same.some((q) => knowsQuest(state, witness, q, byId) !== null)) {
      bumpSocialOrg(state, '討伐発出:見送った（目撃者が同じ脅威の依頼を知っている）');
      continue;
    }
    const posted = same.length > 0 ? '討伐発出:頼んだ（同じ脅威の依頼があるが目撃者は知らない）' : '討伐発出:頼んだ（脅威を知覚した目撃者から）';
    // 長は自分の組織の金庫から頼める
    const org = witness.orgId !== null ? state.organizations.find((o) => o.id === witness!.orgId && o.leaderId === witness!.id) : undefined;
    if (org && org.treasury >= REWARD_MAX / 2) {
      const reward = clamp(org.treasury * REWARD_SHARE, REWARD_MIN, REWARD_MAX);
      const board = boardOf(state, witness.territoryId);
      state.quests.push({
        id: state.societyStats.nextQuestId++,
        kind: 'hunt',
        poster: org.name,
        payer: { kind: 'org', orgId: org.id, leaderId: witness.id },
        boardId: board?.id ?? null,
        territoryId: witness.territoryId,
        targetId: th.id,
        x: th.x,
        y: th.y,
        reward,
        slots: 3,
        takerIds: [],
        postedTick: state.tick,
        expiresTick: state.tick + QUEST_TTL,
        status: 'open',
        text: `『${org.name}』の長が、近くに出た脅威の討伐を依頼（報酬${reward.toFixed(1)}）`,
      });
      if (board) board.posted++;
      state.societyStats.questsPosted++;
      bumpSocialOrg(state, posted);
      continue;
    }
    const q = postPersonalQuest(state, witness, {
      kind: 'hunt',
      territoryId: witness.territoryId,
      targetId: th.id,
      x: th.x,
      y: th.y,
      slots: 3,
      expiresTick: state.tick + QUEST_TTL,
      text: `脅威を見た人が討伐を依頼`,
    });
    bumpSocialOrg(state, q ? posted : '討伐発出:頼めなかった（目撃者が報酬を預けられない）');
  }
}

/** 仲介屋が掲示板を構え・維持し・畳む */
function reviewBoards(state: SimulationWorldState, byId: Map<number, WorldAgent>): void {
  state.noticeBoards = state.noticeBoards.filter((b) => {
    const broker = byId.get(b.brokerId);
    if (!broker || broker.job !== 'broker' || broker.wealth < BOARD_UPKEEP) {
      state.socialStats.boardsClosed++;
      for (const q of state.quests) if (q.boardId === b.id) q.boardId = null;
      return false;
    }
    broker.wealth -= BOARD_UPKEEP;
    broker.dayExemptLoss += BOARD_UPKEEP;
    // 掲示板の手入れの費え（受け手のいない支払い。倉庫へは入れない）
    noteCausal(state, 'stock:受け手のない支払い:掲示板');
    return true;
  });
  for (const broker of byId.values()) {
    if (broker.job !== 'broker' || broker.territoryId === null || broker.wealth < BOARD_OPEN_COST) continue;
    if (state.noticeBoards.some((b) => b.brokerId === broker.id) || boardOf(state, broker.territoryId)) continue;
    const t = state.territories.find((x) => x.id === broker.territoryId) as Territory;
    broker.wealth -= BOARD_OPEN_COST;
    broker.dayExemptLoss += BOARD_OPEN_COST;
    noteCausal(state, 'stock:受け手のない支払い:掲示板');
    const board: NoticeBoard = {
      id: state.nextSocialId++,
      brokerId: broker.id,
      x: t.x,
      y: t.y,
      feeRate: clamp(FEE_BASE + FEE_W3 * Math.max(0, broker.w[2]), FEE_BASE, FEE_BASE + FEE_W3),
      posted: 0,
      openedTick: state.tick,
    };
    state.noticeBoards.push(board);
    state.socialStats.boardsOpened++;
    for (const q of state.quests) if (q.territoryId === broker.territoryId && q.boardId === null) q.boardId = board.id;
    addOrgRecord(state, 'society', `${personName(state.worldSeed, broker.id)}の掲示板`, `仲介屋の${personName(state.worldSeed, broker.id)}（#${broker.id}）が掲示板を構えました（手数料${Math.round(board.feeRate * 100)}%）。`);
  }
}

/** 知っている依頼を、自分の目的・不満・懐と照らして自分で引き受ける */
function acceptByChoice(state: SimulationWorldState, byId: Map<number, WorldAgent>, assignQuest: (a: WorldAgent, q: Quest) => void): void {
  const open = state.quests.filter((q) => q.takerIds.length < q.slots);
  if (open.length === 0) return;
  for (const a of byId.values()) {
    if (a.task !== null || !isAdult(a) || a.energy < 45) continue;
    let best: Quest | null = null;
    let bestScore = ACCEPT_THRESHOLD;
    const purpose = purposeOf(state, a);
    const knew = new Map<Quest, QuestKnow>();
    for (const q of open) {
      if (q.takerIds.length >= q.slots) continue;
      if (q.payer.kind === 'person' && q.payer.agentId === a.id) continue;
      // 依頼を知るのは、いま掲示板の前にいる人と、依頼主を知覚していて声の届く内の人だけ（QuestWitness.knowsQuest）
      const know = knowsQuest(state, a, q, byId);
      if (know === null) {
        if (q.boardId !== null && a.territoryId === q.territoryId) bumpSocialOrg(state, '引き受け:知らなかった（基準なら掲示板の領域の住人として知っていた）');
        continue;
      }
      knew.set(q, know);
      const fighter = a.job === 'mercenary' || a.hasWeapon || a.energy >= 70;
      if ((q.kind === 'hunt' || q.kind === 'escort') && !fighter) continue;
      const appeal = q.reward / (q.reward + a.wealth * 0.2 + 1);
      const fits =
        (q.kind === 'hunt' && (purpose === 'relieve_threat' || purpose === 'future_strength')) ||
        (q.kind === 'gather' && (purpose === 'relieve_poverty' || purpose === 'relieve_hunger')) ||
        (q.kind === 'escort' && purpose === 'future_trade')
          ? 0.3
          : 0;
      const score = appeal + fits + 0.1 * Math.max(0, a.w[2]);
      if (score > bestScore) {
        bestScore = score;
        best = q;
      }
    }
    if (!best) continue;
    bumpSocialOrg(state, `引き受け:引き受けた（${knew.get(best) === 'board' ? '掲示板の前で読んだ' : knew.get(best) === 'poster' ? '依頼主から聞いた' : '自分の依頼'}）`);
    best.takerIds.push(a.id);
    best.status = 'taken';
    // 引き受けた依頼の種類は、その働き方の需要として本人が覚える（JobDemand）
    noteDemand(state, a, best.kind === 'gather' ? 'forester' : 'mercenary', 1, '受けた依頼', {
      x: best.x,
      y: best.y,
      partner: best.payer.kind === 'person' ? best.payer.agentId : best.payer.leaderId,
      kind: best.kind === 'gather' ? 'materials' : undefined,
    });
    state.socialStats.requestsTaken++;
    assignQuest(a, best);
  }
}
