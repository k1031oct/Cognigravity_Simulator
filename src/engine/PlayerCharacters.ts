/**
 * プレイヤーキャラクターの投入と行い（docs/necessities-commerce-spec-2026-12-11.md 8章）。型は models/PlayerTypes.ts
 *
 * 投入：選んだ方針の W を持つ大人の人間を、指定の場所（なければ人のいちばん多い領域の集まり場）に生む。生む時の揺らぎは
 * 世界のシード乱数を使わず（投入の tick と方針から作る別の乱数列）、投入しなかった世界と同じ乱数の流れを保つ。
 * 投入された人は年を取らず（盛りの年に留まる）、倒れても立ち上がり、職の見直しで職を変えず、毎ティック方針の W を保ち、方針に沿って行動し続ける：
 *   伝道者：いちばん人の多い集まり場へ行き、300m 以内の S≥0.6 の人の W を 0.03×S だけ自分へ寄せる（S が低い人は寄らない）
 *   調停者：三言語を実用水準で話す（会話・交渉の仲介に選ばれ、通訳・外交官的役割に育つ）。妨害の多い領域の組を行き来し、
 *           300m 以内の S≥0.5 の人の恨みを鎮める
 *   守護者：住む領域の集まり場にいて、300m 以内にいる S≥0.5 の人の売り買いを締め出しから守る（TradeLedger.crossDealBlocked）
 *   開拓者：人の住む所から1.5km 以上離れた土地に住まいを構えて畑を拓き、2km 以内の領域に住まない S≥0.6 の人を1日1人呼び寄せる
 *   商人：食料の余っている領域で買い（buyToLarder）、飢えている領域の集まり場へ運んで売る。運ぶ担い手として隊商も率いる
 *   記録者：領域の集まり場を順に巡り、覚えている大事なことを毎日書き残す
 *   隠者：人から離れた稜線のそばで暮らし、150m 以内に来た S≥0.7 の人の心の濁りを10鎮める
 *   冒険者：世界の端の8地点を決まった順に巡る（着くまで同じ地点を目指す）（鉱脈や脅威は通りがかりに見る）
 * NPC との信頼は S=(1+cos)/2 で、毎日 1km 以内の人間との S の平均と S≥0.9 の人の数、入った組織を記録する。
 * 介入なしのベースラインとの比較は interventionMetrics を同じシード・同じ tick の世界どうしで比べる（scripts/playerComparison.ts・画面の比較）。
 */

import type { SimulationWorldState } from '../models/WorldState';
import { agentsChanged, appendWorldLog } from '../models/WorldState';
import { WorldAgent } from '../models/WorldAgent';
import { SeededRandom } from '../utils/prng';
import { calcAffinity, clamp } from '../utils/math';
import { drawnBy, wForce } from './WForces';
import { POLICIES, type PlayerPolicy, type PlayerRecord } from '../models/PlayerTypes';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { metersToNorm, clampWorld } from '../data/worldScale';
import { addFood, preservedFoodTotal, rawFoodTotal } from '../models/EcosystemGrid';
import { gatherPlace } from './Venues';
import { buyToLarder } from './Trade';
import { writeWhatIKnow } from './RecordedMedia';
import { personalDailyFoodNeed } from './PopulationCarryingCapacity';
import { nearestInLevels, homelandX, homelandAtLevel } from '../models/Geography';

const DAY_PHASE = 23;
const m = (state: SimulationWorldState, meters: number): number => metersToNorm(state.scale, meters);

function liveTerritories(state: SimulationWorldState) {
  return state.territories.filter((t) => t.ruinTick === null && t.memberIds.length > 0);
}

/** 人のいちばん多い領域の集まり場（領域がなければ人間の重心） */
function busiestPlace(state: SimulationWorldState): { x: number; y: number } {
  let best = null as (typeof state.territories)[number] | null;
  for (const t of liveTerritories(state)) if (!best || t.memberIds.length > best.memberIds.length) best = t;
  if (best) return { x: best.x, y: best.y };
  const hs = state.agents.filter((a) => a.species === 'human' && !a.player);
  if (hs.length === 0) return homelandAtLevel(homelandX(0.5), 0.47);
  return { x: hs.reduce((s, a) => s + a.x, 0) / hs.length, y: hs.reduce((s, a) => s + a.y, 0) / hs.length };
}

/** 方針の人を投入する。投入した人を返す */
export function insertPlayer(state: SimulationWorldState, policy: PlayerPolicy, at?: { x: number; y: number }): WorldAgent {
  const def = POLICIES[policy];
  const place = at ?? busiestPlace(state);
  // 世界の乱数の流れを消費しない別の乱数列（投入しなかった世界とのずれを、投入した人の行いだけにする）
  const rng = new SeededRandom((state.worldSeed * 7919 + state.tick * 31 + policy.length * 101) >>> 0);
  const p = nearestInLevels(place.x, place.y, 0.34, 0.6);
  const a = new WorldAgent(state.nextId++, 'human', p.x, p.y, state, rng);
  a.player = policy;
  a.w = [...def.w];
  a.age = Math.round(a.maxAge * 0.3);
  a.newbornChecked = true;
  a.energy = 95;
  a.satiety = 90;
  a.wealth = 20;
  a.job = def.job;
  a.role = `介入者（${def.label}）`;
  addFood(a.larder, 'salted_fish', 3 * personalDailyFoodNeed(a));
  if (policy === 'mediator') for (const l of [1, 2, 3]) a.langSkill[l] = 1;
  if (policy === 'merchant') a.carrier = true;
  state.agents.push(a);
  agentsChanged(state);
  const rec: PlayerRecord = {
    agentId: a.id,
    policy,
    insertedTick: state.tick,
    endedTick: null,
    acts: 0,
    trustSum: 0,
    trustDays: 0,
    closeAllies: 0,
    orgId: null,
    orgType: null,
    territoryId: null,
  };
  state.players.list.push(rec);
  appendWorldLog(state, `🧭【介入】${def.label}の方針を持つ #${a.id} がこの世界に降り立ちました。`, 'text-fuchsia-300');
  return a;
}

/** 守護者のそばにいる、守護者を信頼する人か（締め出しから守られる） */
export function guardedBy(state: SimulationWorldState, a: WorldAgent): boolean {
  if (state.players.list.length === 0) return false;
  const r = m(state, 300);
  for (const p of state.agents) {
    if (p.player !== 'guardian' || p === a) continue;
    if (Math.abs(p.x - a.x) > r || Math.abs(p.y - a.y) > r || Math.hypot(p.x - a.x, p.y - a.y) > r) continue;
    if (drawnBy(a.w, p.w)) {
      const rec = state.players.list.find((x) => x.agentId === p.id);
      if (rec) rec.acts++;
      return true;
    }
  }
  return false;
}

function setTarget(state: SimulationWorldState, a: WorldAgent, x: number, y: number, intent: string): void {
  // ほかの務め（依頼・隊商・民兵など）を負っている間はそちらを優先する
  if (a.task && a.task.kind !== 'player') return;
  a.task = { kind: 'player', refId: a.id, x: clampWorld(x, 0.05), y: clampWorld(y, 0.05), until: state.tick + FOOD_DAY_TICKS, intent };
}

function near(state: SimulationWorldState, a: WorldAgent, meters: number): WorldAgent[] {
  const r = m(state, meters);
  return state.agents.filter((o) => o !== a && o.species === 'human' && !o.player && Math.abs(o.x - a.x) <= r && Math.abs(o.y - a.y) <= r && Math.hypot(o.x - a.x, o.y - a.y) <= r);
}

/** 世界の端の巡り（冒険者） */
const TOUR: [number, number][] = [
  [0.12, 0.36],
  [0.5, 0.2],
  [0.88, 0.36],
  [0.88, 0.6],
  [0.5, 0.7],
  [0.12, 0.6],
  [0.3, 0.45],
  [0.7, 0.45],
];

/** 毎ティック：方針に沿って行動する（行き先と行いは1生活日ごと） */
export function processPlayers(state: SimulationWorldState): void {
  const list = state.players.list;
  if (list.length === 0) return;
  const byId = new Map<number, WorldAgent>();
  for (const a of state.agents) if (a.player) byId.set(a.id, a);
  for (const rec of list) {
    if (rec.endedTick !== null) continue;
    const a = byId.get(rec.agentId);
    if (!a) {
      rec.endedTick = state.tick;
      continue;
    }
    // 倒れても立ち上がる（FateAndMortalityProcessor でも同じく留める）
    a.energy = Math.max(a.energy, 5);
    // 盛りの年に留まり、方針の W に立ち返る
    if (a.age > a.maxAge * 0.5) a.age = Math.round(a.maxAge * 0.3);
    // 方針の W を保ち続ける（周りに染まらない。染めるかどうかは相手の S しだい）
    const pw = POLICIES[rec.policy].w;
    for (let i = 0; i < 4; i++) a.w[i] = pw[i];
    a.job = POLICIES[rec.policy].job;
    // 手動操作中は方針の行い（行き先・務め）を止める
    if (state.players.manualId === a.id) continue;
    if (state.tick % FOOD_DAY_TICKS !== DAY_PHASE) continue;
    act(state, a, rec);
    // 信頼の様子：1km 以内の人間との S
    const around = near(state, a, 1000);
    if (around.length > 0) {
      let s = 0;
      let close = 0;
      for (const o of around) {
        const v = calcAffinity(a.w, o.w);
        s += v;
        if (v >= 0.9) close++;
      }
      rec.trustSum += s / around.length;
      rec.trustDays++;
      rec.closeAllies = close;
    }
    rec.orgId = a.orgId;
    rec.orgType = a.orgId !== null ? (state.organizations.find((o) => o.id === a.orgId)?.name ?? null) : null;
    rec.territoryId = a.territoryId;
  }
}

function act(state: SimulationWorldState, a: WorldAgent, rec: PlayerRecord): void {
  const day = Math.floor(state.tick / FOOD_DAY_TICKS);
  switch (rec.policy) {
    case 'evangelist': {
      const p = busiestPlace(state);
      setTarget(state, a, p.x, p.y, '人の集まる所で語り、信じる人を導く');
      for (const o of near(state, a, 300)) {
        // 聞く側から見た引力（斥力が上回れば聞かない。WForces）。方針ボットの見直しは第3段階
        const f = wForce(o.w, a.w);
        if (f.pull <= 0 || f.push > f.pull) continue;
        const s = f.pull;
        for (let i = 0; i < 4; i++) o.w[i] = clamp(o.w[i] + 0.03 * s * (a.w[i] - o.w[i]), -1, 1);
        rec.acts++;
      }
      break;
    }
    case 'mediator': {
      // 妨害のいちばん多い領域の組の、まだいない側の集まり場へ
      let best: [number, number] | null = null;
      let bestObs = 0;
      for (const [k, v] of Object.entries(state.commerce.ledger.pairs)) {
        if (v.obstructions > bestObs) {
          bestObs = v.obstructions;
          const [x, y] = k.split('-').map(Number);
          best = [x, y];
        }
      }
      const ts = liveTerritories(state);
      const pick = best ? ts.find((t) => t.id === best![day % 2]) ?? ts[day % Math.max(1, ts.length)] : ts[day % Math.max(1, ts.length)];
      const p = pick ? { x: pick.x, y: pick.y } : busiestPlace(state);
      setTarget(state, a, p.x, p.y, '言葉と恨みを取り持ちに、揉める領域を行き来する');
      for (const o of near(state, a, 300)) {
        if (o.grudgeUntil > state.tick && drawnBy(o.w, a.w)) {
          o.grudgeUntil = state.tick;
          rec.acts++;
        }
      }
      break;
    }
    case 'guardian': {
      const p = a.territoryId !== null ? gatherPlace(state, a) : busiestPlace(state);
      setTarget(state, a, p.x, p.y, '集まり場に立ち、信頼する人の売り買いを守る');
      break;
    }
    case 'pioneer': {
      if (rec.acts === 0 && a.homeX === a.x && state.tick - rec.insertedTick < FOOD_DAY_TICKS * 2) {
        // 人の住む所から1.5km 以上離れた、住める帯の土地を探す（決まった候補から）
        const far = m(state, 1500);
        const ts = liveTerritories(state);
        let spot = { x: a.x, y: a.y };
        let bestD = -1;
        for (let i = 0; i < 24; i++) {
          const { x, y } = homelandAtLevel(homelandX(0.1 + ((i * 0.37) % 0.8)), 0.36 + ((i * 0.23) % 0.22));
          const d = ts.reduce((mn, t) => Math.min(mn, Math.hypot(t.x - x, t.y - y)), 9);
          if (d >= far && d > bestD) {
            bestD = d;
            spot = { x, y };
          }
        }
        a.homeX = spot.x;
        a.homeY = spot.y;
      }
      setTarget(state, a, a.homeX, a.homeY, '拓いた土地の畑を耕す');
      // 領域に住まない、信頼する人を1日1人呼び寄せる
      const cand = near(state, a, 2000).filter((o) => o.territoryId === null && o.homeX !== a.homeX && drawnBy(o.w, a.w));
      if (cand.length > 0) {
        const o = cand.reduce((x, y) => (x.id < y.id ? x : y));
        const home = nearestInLevels(clampWorld(a.homeX + 0.01 * Math.cos(o.id), 0.05), a.homeY + 0.01 * Math.sin(o.id), 0.34, 0.6);
        o.homeX = home.x;
        o.homeY = home.y;
        rec.acts++;
      }
      break;
    }
    case 'merchant': {
      const ts = liveTerritories(state);
      if (ts.length === 0) break;
      const food = (t: (typeof ts)[number]): number => {
        let f = 0;
        let n = 0;
        for (const o of state.agents) {
          if (o.territoryId !== t.id) continue;
          f += rawFoodTotal(o.larder) + preservedFoodTotal(o.larder);
          n++;
        }
        return f / Math.max(1, n);
      };
      const sorted = [...ts].sort((x, y) => food(y) - food(x) || x.id - y.id);
      const rich = sorted[0];
      const poor = sorted[sorted.length - 1];
      const holding = rawFoodTotal(a.larder) + preservedFoodTotal(a.larder);
      if (holding < 2 * personalDailyFoodNeed(a)) {
        setTarget(state, a, rich.x, rich.y, '食料の余っている領域へ買い付けに行く');
        if (Math.hypot(a.x - rich.x, a.y - rich.y) < m(state, 300)) buyToLarder(state, a, 4 * personalDailyFoodNeed(a));
      } else {
        setTarget(state, a, poor.x, poor.y, '飢えている領域へ食料を運んで売る');
        rec.acts = Math.max(rec.acts, 0);
      }
      break;
    }
    case 'recorder': {
      const ts = liveTerritories(state);
      const t = ts.length > 0 ? ts[day % ts.length] : null;
      const p = t ? { x: t.x, y: t.y } : busiestPlace(state);
      setTarget(state, a, p.x, p.y, '領域を巡り、見聞きしたことを書き残す');
      if (writeWhatIKnow(state, a)) rec.acts++;
      break;
    }
    case 'hermit': {
      setTarget(state, a, 0.08 + (a.id % 3) * 0.02, 0.33, '人から離れた稜線のそばで暮らす');
      for (const o of near(state, a, 150)) {
        if (drawnBy(o.w, a.w) && o.noise > 10) {
          o.noise -= 10;
          rec.acts++;
        }
      }
      break;
    }
    case 'adventurer': {
      // 着いたら次の地点へ（着くまで同じ地点を目指す）
      let [x, y] = TOUR[(rec.acts + a.id) % TOUR.length];
      if (Math.hypot(a.x - x, a.y - y) < m(state, 300)) {
        rec.acts++;
        [x, y] = TOUR[(rec.acts + a.id) % TOUR.length];
      }
      setTarget(state, a, x, y, '世界の果てを巡り歩く');
      break;
    }
  }
}

/** 商人の介入者が売った食料を数える（Trade.noteDeal から） */
export function notePlayerSale(state: SimulationWorldState, seller: WorldAgent, qty: number): void {
  if (seller.player !== 'merchant') return;
  const rec = state.players.list.find((x) => x.agentId === seller.id);
  if (rec) rec.acts += qty;
}

/** 介入なしの世界と比べる指標（同じシード・同じ tick の世界どうしで比べる） */
export interface InterventionMetrics {
  tick: number;
  humans: number;
  highlanders: number;
  abyssals: number;
  /** 年代記に記された人・物（過去の文明紀を含む） */
  chronicled: number;
  hungerShare: number;
  territories: number;
  governed: number;
  organizations: number;
  wSd: number[];
  meanSToPlayers: number | null;
  trades: number;
  obstructions: number;
  pacts: number;
  records: number;
  interpreters: number;
  carriers: number;
}

export function interventionMetrics(state: SimulationWorldState): InterventionMetrics {
  const hs = state.agents.filter((a) => a.species === 'human' && !a.player);
  const sd = [0, 1, 2, 3].map((k) => {
    if (hs.length === 0) return 0;
    const mean = hs.reduce((s, a) => s + a.w[k], 0) / hs.length;
    return Math.sqrt(hs.reduce((s, a) => s + (a.w[k] - mean) ** 2, 0) / hs.length);
  });
  const players = state.agents.filter((a) => a.player);
  let sSum = 0;
  let sN = 0;
  for (const p of players) {
    for (const o of hs) {
      sSum += calcAffinity(p.w, o.w);
      sN++;
    }
  }
  const live = state.territories.filter((t) => t.ruinTick === null);
  return {
    tick: state.tick,
    humans: hs.length,
    highlanders: state.agents.filter((a) => a.species === 'highlander').length,
    abyssals: state.agents.filter((a) => a.species === 'abyssal').length,
    chronicled: state.archivedChronicles.length + state.chronicleEntries.length,
    hungerShare: hs.length > 0 ? hs.filter((a) => a.satiety < 15).length / hs.length : 0,
    territories: live.length,
    governed: live.filter((t) => t.government).length,
    organizations: state.organizations.length,
    wSd: sd,
    meanSToPlayers: sN > 0 ? sSum / sN : null,
    trades: state.commerce.ledger.stats.ok,
    obstructions: state.commerce.ledger.stats.obstruction,
    pacts: state.commerce.ledger.stats.pactsFormed,
    records: Object.values(state.infoStats.recordsWritten).reduce((x, y) => x + y, 0),
    interpreters: state.languages.interpreters,
    carriers: state.commerce.carry.carriersBorn,
  };
}

/* ─────────── 手動確認モード（docs/player-manual-inspection-and-screenshot-spec-2026-12-13.md） ─────────── */

/** 手動操作で動かせる範囲（通常の移動 AgentInteraction と同じ） */
const MANUAL_MIN = 0.04;

/** 手動操作の対象（いなければ null。対象がいなくなっていれば解除する） */
export function manualAgent(state: SimulationWorldState): WorldAgent | null {
  const id = state.players.manualId;
  if (id === undefined) return null;
  const a = state.agents.find((x) => x.id === id) ?? null;
  if (!a) delete state.players.manualId;
  return a;
}

/** 務め・用事・速度を解く（手動操作の開始時と、Tick ごと） */
function holdStill(a: WorldAgent): void {
  a.task = null;
  a.trip = null;
  a.vx = 0;
  a.vy = 0;
  a.foodSource = null;
  a.demandAt = null;
}

/** 手動操作を始める（id=null で解除）。別の人へ切り替えると前の対象は解除され、方針 AI へ戻る */
export function setManual(state: SimulationWorldState, id: number | null): WorldAgent | null {
  // 待っている行い（PlayerActs）は、頼んだ人だけのもの。対象を替える・解く時は取りやめる
  if (id !== state.players.manualId && state.players.orders) state.players.orders = [];
  if (id === null) {
    delete state.players.manualId;
    return null;
  }
  const a = state.agents.find((x) => x.id === id && x.player);
  if (!a) {
    delete state.players.manualId;
    return null;
  }
  state.players.manualId = a.id;
  holdStill(a);
  return a;
}

/** 手動操作の対象を正規化座標へ置く（世界の範囲へ制限）。置いた座標を返す */
export function placeManual(state: SimulationWorldState, x: number, y: number): { x: number; y: number } | null {
  const a = manualAgent(state);
  if (!a) return null;
  a.x = clampWorld(x, MANUAL_MIN);
  a.y = clampWorld(y, MANUAL_MIN);
  holdStill(a);
  return { x: a.x, y: a.y };
}

/** 手動操作の対象を m 単位で動かす（dx：x の正、dy：y の正＝海の方） */
export function moveManual(state: SimulationWorldState, dxM: number, dyM: number): { x: number; y: number } | null {
  const a = manualAgent(state);
  if (!a) return null;
  return placeManual(state, a.x + metersToNorm(state.scale, dxM), a.y + metersToNorm(state.scale, dyM));
}

/** Tick の初めに手動対象の位置を覚え、終わりに戻す（入力がなければ Tick が進んでも座標を変えない。務めや用事でも動かさない） */
export function holdManualBegin(state: SimulationWorldState): { a: WorldAgent; x: number; y: number } | null {
  const a = manualAgent(state);
  if (!a) return null;
  holdStill(a);
  return { a, x: a.x, y: a.y };
}

export function holdManualEnd(state: SimulationWorldState, held: { a: WorldAgent; x: number; y: number } | null): void {
  if (!held) return;
  if (!state.agents.includes(held.a)) {
    // 対象がいなくなったら解除
    if (state.players.manualId === held.a.id) delete state.players.manualId;
    return;
  }
  held.a.x = held.x;
  held.a.y = held.y;
  holdStill(held.a);
}
