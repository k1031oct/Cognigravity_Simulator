/**
 * 介入者の行い（コア設計 A「介入者」。手動モードの人へ、プレイヤーが頼む）
 *
 * 行いは、ほかの人と同じ既存の仕組みの入口を呼ぶだけ。ほかの人の W・記憶・身体や、世界の集計はここでは書き換えない：
 *   語る       → InformationPropagation.utter（届く距離・霧・風・言葉の理解・話し手への信頼・接触の記憶・推量は、受け手の側の既存の規則のまま）
 *   書き残す   → RecordedMedia.writeWhatIKnow（その場の記録になり、来て読んだ人だけに伝わる）
 *   掘る       → HumanBehavior.mineVein（人間の採掘と同じ計算。鉱脈が減り、穴・洞窟・粗い場に跡が残る）
 *   食べ物を置く → space/FoodStores.depositHere（その場にいて気づいた人だけが、腹の減った時に食べる）
 *   建てる     → Exposure.buildDwellingAt（いまいる場所に、手の届く帯の材で）
 *
 * いつ：頼まれた行いは待ち行列に入り、次の Tick の初めに、その時の位置で行う（拍まで待つと、相手が歩いて離れてしまう）。
 *       ほかの人の行いが拍ごとに1回なのに合わせて、1拍に1つまで。語る間隔は、ほかの人のふだんの会話と同じ SPEAK_INTERVAL。
 * 乱数：世界のシード乱数は使わない（投入と同じく、拍と本人から作る別の乱数列）。
 * 跡（PlayerAct の reached・chronicle など）は外から読むだけの観測で、判断には戻さない。
 * 行いを一度も頼んでいない世界は、状態にキーを持たない（世界の指紋を変えない）。
 * 新しい距離・確率・効果の値は置いていない。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { EnvClocks } from '../models/types';
import type { EventMemory, KnownMemory } from '../models/InformationTypes';
import { PLAYER_ACT_LABELS, type PlayerAct, type PlayerOrder, type TellTopic } from '../models/PlayerTypes';
import { digTideLimit, mineVein } from '../models/HumanBehavior';
import { SeededRandom } from '../utils/prng';
import { infoDistance } from '../data/informationChannels';
import { appendWorldLog, computeEnvClocks } from '../models/WorldState';
import { SPEAK_INTERVAL, UNDERSTAND_FIDELITY, confirmVeinRumor, recalledVeinTarget, transmissionRange, usableMemory, utter } from './InformationPropagation';
import { channelFor } from './InformationSituations';
import { eventToShare, noteToldEvent } from './Renown';
import { canWrite, memoryWorthRecording, writeWhatIKnow } from './RecordedMedia';
import { DWELLING_BUILD_MIN_ENERGY, buildDwellingAt } from './Exposure';
import { depositHere } from './space/FoodStores';
import { restsFromDigging } from './space/CaveOmens';
import { personalDailyFoodNeed } from './PopulationCarryingCapacity';
import { foodHeld } from './Trade';
import { startRound } from './WorkRounds';
import { veinsInSight } from './VeinSight';
import { perceivesPerson } from './InterpreterSense';
import { manualAgent } from './PlayerCharacters';

/** 人間が鉱脈に着いたとみなす近さ（HumanBehavior の採掘と同じ） */
const AT_VEIN = 0.04;

/* ─────────────── 頼む ─────────────── */

/** 手動の人へ行いを頼む（次の Tick に行う。1拍に1つまで）。手動の人がいなければ false */
export function orderAct(state: SimulationWorldState, order: PlayerOrder): boolean {
  if (!manualAgent(state)) return false;
  (state.players.orders ??= []).push({ ...order });
  return true;
}

/** 本人がいま語れる、その話題の記憶（古びておらず、意味の取れるもの） */
export function tellable(state: SimulationWorldState, a: WorldAgent, topic: TellTopic): KnownMemory | null {
  if (topic === 'event') return eventToShare(state, a);
  const m = a.knownMemories[topic];
  return usableMemory(state, m, UNDERSTAND_FIDELITY) ? m : null;
}

/** 画面の表示用：いま声の届く所にいる人の数と、本人が姿を捉えているいちばん近い人（読むだけ。聞き取れるかは言葉・霧・濁りで決まる） */
export function aroundPlayer(state: SimulationWorldState, a: WorldAgent): { hearers: number; nearest: { id: number; meters: number } | null } {
  const range = transmissionRange(state, channelFor(a), a, computeEnvClocks(state));
  let hearers = 0;
  let near: WorldAgent | null = null;
  let best = infoDistance(state.scale, 'deedSee');
  for (const o of state.agents) {
    if (o === a) continue;
    const d = Math.hypot(o.x - a.x, o.y - a.y);
    if (d <= range) hearers++;
    if (d <= best && perceivesPerson(state, a, o)) {
      best = d;
      near = o;
    }
  }
  return { hearers, nearest: near ? { id: near.id, meters: best * state.scale.sizeM } : null };
}

/* ─────────────── 行う ─────────────── */

const remembers = (a: WorldAgent, rootId: number): boolean =>
  a.eventMemories.some((m) => m.packet.rootId === rootId) || Object.values(a.knownMemories).some((m) => m?.packet.rootId === rootId);

/** 話の跡を追い始める：いま既に知っている人は、後で知った人に数えない */
function traceTalk(state: SimulationWorldState, a: WorldAgent, act: PlayerAct, m: Pick<KnownMemory, 'packet'>): void {
  act.topic = m.packet.topic as TellTopic;
  act.rootId = m.packet.rootId;
  act.about = (m.packet.about ?? []).map((s) => ({ ...s }));
  act.knewBefore = state.agents.filter((o) => o !== a && remembers(o, m.packet.rootId)).map((o) => o.id);
}

function tell(state: SimulationWorldState, env: EnvClocks, a: WorldAgent, topic: TellTopic, act: PlayerAct): void {
  const m = tellable(state, a, topic);
  if (!m) {
    act.note = '語れる記憶がない（見聞きしていないか、もう古びた）';
    return;
  }
  traceTalk(state, a, act, m);
  const lost = state.infoStats.garbled;
  act.direct = utter(state, env, a, m.packet, m.fidelity, channelFor(a)).map((o) => o.id);
  if (topic === 'event') noteToldEvent(state, m as EventMemory);
  act.ok = act.direct.length > 0;
  act.note = act.ok ? `「${m.packet.detail}」を${act.direct.length}人が聞き取った` : state.infoStats.garbled > lost ? '声は届いたが、言葉が通じなかった' : '声の届く所に、聞く人がいなかった';
}

function write(state: SimulationWorldState, a: WorldAgent, act: PlayerAct): void {
  if (!canWrite(a)) {
    act.note = 'この方針の人は文字に残さない（言葉の偏差 w2 が低い）';
    return;
  }
  if (!memoryWorthRecording(state, a)) {
    act.note = '書き残せるほど確かな記憶がない';
    return;
  }
  if (!writeWhatIKnow(state, a)) {
    act.note = '近くに同じことを記した記録がある';
    return;
  }
  // 数の上限であふれると、書いたばかりの記録がすぐ埋もれることもある
  const r = state.infoRecords[state.infoRecords.length - 1];
  if (r && r.authorId === a.id && r.createdTick === state.tick) {
    traceTalk(state, a, act, r);
    act.note = `「${r.packet.detail}」を${r.material}に残した`;
  } else act.note = '書いたが、すぐに埋もれた';
  act.ok = true;
}

function dig(state: SimulationWorldState, env: EnvClocks, a: WorldAgent, act: PlayerAct): void {
  if (env.tideLevel >= digTideLimit(a)) act.note = '潮が高くて掘れない';
  else if (a.spatial.trapped) act.note = '閉じ込められていて掘れない';
  else if (restsFromDigging(state, a)) act.note = '崩れの前触れに気づいて、掘るのを控えている';
  else {
    const node = veinsInSight(state, a).find((n) => Math.hypot(n.x - a.x, n.y - a.y) < AT_VEIN);
    if (!node) {
      act.note = '近くに鉱脈がない';
      return;
    }
    if (recalledVeinTarget(state, a)?.node === node) confirmVeinRumor(state, a);
    startRound(state, a, 'miner', 'dig', 'rawShiohaku');
    const rng = new SeededRandom((state.worldSeed * 7919 + state.tick * 31 + a.id * 101) >>> 0);
    const got = mineVein(state, a, node, node.value, rng);
    act.qty = got;
    act.x = node.x;
    act.y = node.y;
    act.ok = got > 0;
    act.note = act.ok ? `潮珀を ${got.toFixed(2)} 掘った（鉱脈の残り ${Math.max(0, node.value).toFixed(1)}）` : '荷が重くて、これ以上は背負えない';
  }
}

function store(state: SimulationWorldState, a: WorldAgent, act: PlayerAct): void {
  // 1回に置くのは本人の1日分まで
  const put = depositHere(state, a, Math.min(foodHeld(a), personalDailyFoodNeed(a)));
  if (!put) {
    act.note = '置ける食べ物を持っていない';
    return;
  }
  act.ok = true;
  act.qty = put.put;
  act.storeId = put.store.id;
  act.takesBefore = put.store.takes;
  act.taken = 0;
  act.note = `食べ物を ${put.put.toFixed(2)} 置いた`;
}

function build(state: SimulationWorldState, a: WorldAgent, act: PlayerAct): void {
  if (a.energy < DWELLING_BUILD_MIN_ENERGY) {
    act.note = '体力が足りず建てられない';
    return;
  }
  if (!buildDwellingAt(state, a, a.x, a.y)) {
    act.note = '手の届く所に、住まいの材が足りない';
    return;
  }
  a.homeX = a.x;
  a.homeY = a.y;
  act.ok = true;
  act.note = 'ここに住まいを建てた';
}

/** Tick の初め：待っている行いを1つ行う。頼まれていなければ何もしない */
export function processPlayerActs(state: SimulationWorldState, env: EnvClocks): void {
  const orders = state.players.orders;
  if (!orders || orders.length === 0) return;
  const a = manualAgent(state);
  if (!a) {
    // 手動を解いたら、待っていた行いは取りやめる
    orders.length = 0;
    return;
  }
  const acts = (state.players.acts ??= []);
  const order = orders[0];
  // 1拍に1つまで（掘る量・体力の費えなどは、既存の仕組みが拍1つ分として決めている）
  if (acts.some((x) => x.agentId === a.id && x.tick === state.tick)) return;
  // 声を出す間隔は、ほかの人のふだんの会話と同じ
  if (order.kind === 'tell' && acts.some((x) => x.kind === 'tell' && x.agentId === a.id && state.tick - x.tick < SPEAK_INTERVAL)) return;
  orders.shift();
  const act: PlayerAct = { id: acts.length + 1, tick: state.tick, agentId: a.id, kind: order.kind, x: a.x, y: a.y, ok: false, note: '', direct: [], reached: [], chronicle: [] };
  switch (order.kind) {
    case 'tell':
      tell(state, env, a, order.topic, act);
      break;
    case 'write':
      write(state, a, act);
      break;
    case 'dig':
      dig(state, env, a, act);
      break;
    case 'store':
      store(state, a, act);
      break;
    case 'build':
      build(state, a, act);
      break;
  }
  acts.push(act);
  appendWorldLog(state, `🧭【介入】#${a.id}（${PLAYER_ACT_LABELS[act.kind]}）：${act.note}。`, act.ok ? 'text-fuchsia-300' : 'text-slate-400');
}

/* ─────────────── 跡を読む（観測だけ） ─────────────── */

/**
 * 毎拍の終わり：行いの跡を外から数える。世界の判断には戻さない。
 * - reached：語った・書いた話を、その後に新しく覚えた人（直接聞いた人も、人づて・記録・別の目撃で知った人も含む）
 * - chronicle：その話が語っている人・物のうち、行いの後に年代記へ記されたもの
 * - taken：置いた食べ物が、その場で取られた回数
 * 前後の関係を示すだけで、「介入のせいで起きた」とは言い切らない（介入しなかった世界との比較は画面の「比較」と scripts/intervention）
 */
export function observePlayerActs(state: SimulationWorldState): void {
  const acts = state.players.acts;
  if (!acts || acts.length === 0) return;
  for (const act of acts) {
    if (act.rootId !== undefined) {
      const skip = new Set([...(act.knewBefore ?? []), ...act.reached, act.agentId]);
      for (const o of state.agents) if (!skip.has(o.id) && remembers(o, act.rootId)) act.reached.push(o.id);
      for (const e of state.chronicleEntries) {
        if (e.birthTick <= act.tick || act.chronicle.some((c) => c.entryId === e.entryId)) continue;
        if (act.about?.some((s) => s.kind === e.subjectKind && s.id === e.subjectId)) act.chronicle.push({ entryId: e.entryId, name: e.fullName, tick: e.birthTick });
      }
    }
    if (act.storeId !== undefined) {
      const s = state.space.stores.list.find((x) => x.id === act.storeId);
      if (s) act.taken = s.takes - (act.takesBefore ?? 0);
    }
  }
}
