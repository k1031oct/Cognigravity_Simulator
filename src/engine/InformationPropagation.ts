/**
 * 情報の伝播（会話：瞬間・揮発性）と、知った情報が行動に効く入口（統合プロンプト Step 3-2）
 *
 * 毎ティック：
 *   ① 知覚：自然の脅威（感知 0.1 以内）と浮かんだ潮珀鉱脈（0.06 以内）を目撃した者は、その情報を正確さ1で覚える。
 *      道具職人・武具師・工房の職は道具と手袋の作り方（レシピ）を仕事として知っている
 *   ② 会話：各個体は4ティックに1回（id でずらす）、いちばん伝えたい記憶を自分の伝達様式で発する。
 *      届く距離 = 様式の基準距離 × (1 − 霧の減衰 × 霧律) × (水の中なら水の倍率) × (0.7 + 0.3 × max(0, w2))。
 *      聞き手の受け取る正確さ = 話し手の正確さ × 伝聞の劣化 0.92 × 翻訳率（様式 × 聞き手の種族・出自） × (1 − 濁り/250)。
 *      0.3 に満たなければ意味が取れない（ノイズ混じりの断片として捨てる）。
 *      言語の偏差 w2 が −0.3 以下の者は話さない。白霧で失語した人間は骨笛（警告だけ）で伝える
 *   ③ 記録：RecordedMedia が w2 の高い者の外部メモリ化・媒体の劣化・読み取りを扱う
 *
 * 行動への効き方（既存の仕組みを拡張し、二重の仕組みは作らない）：
 *   - 脅威の噂を知る者は、近くの脅威から早めに逃げる（ThreatSystem の逃げる距離 0.08 → 0.14）
 *   - 鉱脈の場所を知る市場の者は、その鉱脈へ向かう（HumanBehavior の採掘）
 *   - 作り方を知る者だけが道具・手袋を自作できる（MissionSystem の手段の選択）
 *   - 助けを求める声は骨笛で発し、聞き取れた者だけが応えられる（MissionSystem の callForHelp）
 */

import type { SimulationWorldState } from '../models/WorldState';
import { computeEnvClocks } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { EnvClocks } from '../models/types';
import type { CommChannel, InfoTopic, InformationPacket, KnownMemory } from '../models/InformationTypes';
import type { JobId } from '../data/ecologyAndIndustries';
import { getJobDefinition } from '../data/ecologyAndIndustries';
import {
  CHANNEL_DEFINITIONS,
  FLOOD_TIDE,
  NATIVE_CHANNEL,
  TOPIC_DEFINITIONS,
  WATER_LINE_Y,
  translationRate,
} from '../data/informationChannels';
import { processRecordedMedia, considerWritingRecord } from './RecordedMedia';

/** 話す・読む間隔（ティック） */
export const SPEAK_INTERVAL = 4;
/** 意味が取れる正確さの下限 */
export const UNDERSTAND_FIDELITY = 0.3;
/** 行動に使える正確さの下限 */
export const ACTIONABLE_FIDELITY = 0.5;
/** 伝聞1回ごとの劣化 */
const RELAY_DECAY = 0.92;
const THREAT_SEE_RADIUS = 0.1;
const VEIN_SEE_RADIUS = 0.06;
/** 脅威の噂を行動に使う範囲（記憶の場所から） */
const THREAT_WARN_RADIUS = 0.2;
/** 脅威が動いて新しい目撃になる距離 */
const THREAT_RESIGHT_DISTANCE = 0.05;
/** 同じ脅威を見続けているとき、新しい目撃として数え直す間隔 */
const THREAT_RESIGHT_TICKS = 6;

const CRAFT_JOBS = new Set<JobId>(['artisan', 'weaponsmith']);

/** 情報をやり取りできる個体か（偉人・不死・遺物は別の仕組みで動く） */
export function isInformationAgent(a: WorldAgent): boolean {
  return !a.isLegend && !a.isImmortal && a.legendState !== 'remnant';
}

/** 水の中か（深い海は常に、浅瀬は満ち潮のとき） */
export function isInWater(y: number, tideLevel: number): boolean {
  return y > 0.84 || (y > WATER_LINE_Y && tideLevel > FLOOD_TIDE);
}

export function newPacket(
  state: SimulationWorldState,
  topic: InfoTopic,
  subject: number,
  x: number,
  y: number,
  detail: string,
  originId: number
): InformationPacket {
  return { id: state.infoStats.nextPacketId++, topic, subject, x, y, detail, originTick: state.tick, originId };
}

/** 情報がまだ古びていないか（いつ聞いたかではなく、いつ起きたことかで決まる。噂が回り続けて新しくなることはない） */
export function isPacketCurrent(state: SimulationWorldState, p: InformationPacket): boolean {
  return state.tick - p.originTick <= TOPIC_DEFINITIONS[p.topic].memoryTicks;
}

/** 記憶がいま使えるか（古びていない・正確さが足りる） */
export function usableMemory(state: SimulationWorldState, m: KnownMemory | undefined, minFidelity: number): m is KnownMemory {
  if (!m || m.fidelity < minFidelity) return false;
  return isPacketCurrent(state, m.packet);
}

/**
 * 話題ごとに最新1件を覚える。新しい情報（後に生まれたパケット）か、同じ情報をより正確に知ったときに書き換える。
 * 書き換えたら true
 */
export function remember(
  state: SimulationWorldState,
  a: WorldAgent,
  packet: InformationPacket,
  fidelity: number,
  via: KnownMemory['via']
): boolean {
  if (packet.topic === 'sos') return false;
  const old = a.knownMemories[packet.topic];
  const stale = !usableMemory(state, old, 0);
  if (old && !stale) {
    if (old.packet.id === packet.id) {
      if (fidelity <= old.fidelity) return false;
    } else if (packet.originTick < old.packet.originTick) {
      return false;
    }
  }
  a.knownMemories[packet.topic] = { packet, fidelity, heardTick: state.tick, via };
  return true;
}

/** この様式でいま届く距離 */
function transmissionRange(channel: CommChannel, speaker: WorldAgent, env: EnvClocks): number {
  const def = CHANNEL_DEFINITIONS[channel];
  let range = def.baseRange * (1 - def.mistDamping * env.mistLevel) * (1 - def.windDamping * env.windLevel);
  if (isInWater(speaker.y, env.tideLevel)) range *= def.waterFactor;
  if (channel !== 'bone_flute') range *= 0.7 + 0.3 * Math.max(0, speaker.w[1]);
  return Math.max(0, range);
}

/**
 * 一度の発話。届く範囲の聞き手それぞれが翻訳して受け取り、意味が取れた者を返す
 * （sos 以外は記憶にも残る）
 */
export function utter(
  state: SimulationWorldState,
  env: EnvClocks,
  speaker: WorldAgent,
  packet: InformationPacket,
  fidelity: number,
  channel: CommChannel
): WorldAgent[] {
  const range = transmissionRange(channel, speaker, env);
  const stats = state.infoStats;
  stats.utterances++;
  const understood: WorldAgent[] = [];
  if (range <= 0) return understood;
  for (const l of state.agents) {
    if (l === speaker || !isInformationAgent(l)) continue;
    if (Math.abs(l.x - speaker.x) > range || Math.abs(l.y - speaker.y) > range) continue;
    if (Math.hypot(l.x - speaker.x, l.y - speaker.y) > range) continue;
    const got =
      fidelity * RELAY_DECAY * translationRate(channel, l.species, l.heritage) * (1 - Math.min(100, l.noise) / 250);
    if (got < UNDERSTAND_FIDELITY) {
      stats.garbled++;
      continue;
    }
    understood.push(l);
    if (remember(state, l, packet, got, channel)) stats.deliveries++;
  }
  return understood;
}

/** 発する様式（失語した人間は骨笛だけ） */
function channelFor(a: WorldAgent): CommChannel {
  return a.species === 'human' && a.isMute ? 'bone_flute' : NATIVE_CHANNEL[a.species];
}

/** いちばん伝えたい記憶（新しい脅威 > 鉱脈 > 作り方） */
function memoryToShare(state: SimulationWorldState, a: WorldAgent, channel: CommChannel): KnownMemory | null {
  const allowed = CHANNEL_DEFINITIONS[channel].topics;
  let best: KnownMemory | null = null;
  let bestScore = 0;
  for (const topic of ['threat', 'vein', 'recipe'] as const) {
    const m = a.knownMemories[topic];
    if (!usableMemory(state, m, UNDERSTAND_FIDELITY) || !allowed.includes(topic)) continue;
    const age = state.tick - m.heardTick;
    const urgency = topic === 'threat' ? (age <= 12 ? 1.5 : 0.7) : topic === 'vein' ? 1 : 0.6;
    const score = urgency * m.fidelity;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

/** 世界にひとつの「道具と手袋の作り方」（文明紀ごとに職人が編み出す） */
function recipePacket(state: SimulationWorldState, a: WorldAgent): InformationPacket {
  if (!state.recipePacket || state.recipeCycle !== state.cycleCount) {
    state.recipePacket = newPacket(state, 'recipe', 0, 0.32, 0.58, '道具・亜鉛手袋', a.id);
    state.recipeCycle = state.cycleCount;
  }
  return state.recipePacket;
}

/** 作り方を体で覚える（職人の仕事・自作の成功） */
export function learnRecipeByPractice(state: SimulationWorldState, a: WorldAgent): void {
  remember(state, a, recipePacket(state, a), 1, 'witness');
}

function perceiveThreats(state: SimulationWorldState): void {
  for (const t of state.threats) {
    if (t.retreating) continue;
    for (const a of state.agents) {
      if (!isInformationAgent(a)) continue;
      if (Math.abs(a.x - t.x) > THREAT_SEE_RADIUS || Math.abs(a.y - t.y) > THREAT_SEE_RADIUS) continue;
      if (Math.hypot(a.x - t.x, a.y - t.y) > THREAT_SEE_RADIUS) continue;
      // 同じ脅威の目撃はひとつの情報を共有する。動いたか時間が経てば、新しい目撃になる
      const p = t.infoPacket;
      if (
        !p ||
        state.tick - p.originTick >= THREAT_RESIGHT_TICKS ||
        Math.hypot(p.x - t.x, p.y - t.y) >= THREAT_RESIGHT_DISTANCE
      ) {
        t.infoPacket = newPacket(state, 'threat', t.id, t.x, t.y, t.kind, a.id);
      }
      remember(state, a, t.infoPacket!, 1, 'witness');
    }
  }
}

function perceiveVeins(state: SimulationWorldState, a: WorldAgent): void {
  for (const node of state.shiohakuNodes) {
    if (Math.hypot(a.x - node.x, a.y - node.y) > VEIN_SEE_RADIUS) continue;
    // 最初に見つけた者がその鉱脈の情報を生み、後の目撃者は同じ情報を共有する
    if (!node.infoPacket) node.infoPacket = newPacket(state, 'vein', state.infoStats.nextPacketId, node.x, node.y, '潮珀鉱脈', a.id);
    if (a.knownMemories.vein?.packet === node.infoPacket) continue;
    remember(state, a, node.infoPacket, 1, 'witness');
    return;
  }
}

function isCraftsman(a: WorldAgent): boolean {
  if (a.species !== 'human' || a.job === null) return false;
  return CRAFT_JOBS.has(a.job) || getJobDefinition(a.job).behavior === 'workshop';
}

/** 毎ティック呼ぶ（processThreats の後） */
export function processInformation(state: SimulationWorldState, env: EnvClocks): void {
  perceiveThreats(state);
  // 記録を残す衝動は、社会の平均より言語の偏差 w2 が高い者に生まれる（W は社会の中で寄り合うため、相対で見る）
  let sumW2 = 0;
  let humans = 0;
  for (const a of state.agents) {
    if (a.species !== 'human' || !isInformationAgent(a)) continue;
    sumW2 += a.w[1];
    humans++;
  }
  const avgHumanW2 = humans > 0 ? sumW2 / humans : 0;
  const phase = state.tick % SPEAK_INTERVAL;
  for (const a of state.agents) {
    if (a.id % SPEAK_INTERVAL !== phase || !isInformationAgent(a)) continue;
    if (isCraftsman(a)) learnRecipeByPractice(state, a);
    perceiveVeins(state, a);
    const channel = channelFor(a);
    if (a.w[1] <= -0.3 && channel !== 'bone_flute') continue;
    const m = memoryToShare(state, a, channel);
    if (!m) continue;
    utter(state, env, a, m.packet, m.fidelity, channel);
    considerWritingRecord(state, a, m, avgHumanW2);
  }
  processRecordedMedia(state, env);
}

/**
 * 助けを求める声（MissionSystem の ④）。人間は骨笛で発する。意味が取れた人間を返す
 */
export function broadcastSos(state: SimulationWorldState, a: WorldAgent, detail: string): WorldAgent[] {
  const env = computeEnvClocks(state);
  const packet = newPacket(state, 'sos', a.id, a.x, a.y, detail, a.id);
  const channel: CommChannel = a.species === 'human' ? 'bone_flute' : NATIVE_CHANNEL[a.species];
  return utter(state, env, a, packet, 1, channel);
}

/** 作り方を知っているか（自作に使える正確さで） */
export function knowsRecipe(state: SimulationWorldState, a: WorldAgent): boolean {
  return usableMemory(state, a.knownMemories.recipe, ACTIONABLE_FIDELITY);
}

/** 近くの脅威の噂を聞いているか */
export function warnedOfThreatNear(state: SimulationWorldState, a: WorldAgent): boolean {
  const m = a.knownMemories.threat;
  if (!usableMemory(state, m, ACTIONABLE_FIDELITY)) return false;
  return Math.hypot(m.packet.x - a.x, m.packet.y - a.y) < THREAT_WARN_RADIUS;
}

/** 覚えている鉱脈がまだあれば返す（なくなっていれば記憶を捨てる） */
export function recalledVeinNode(
  state: SimulationWorldState,
  a: WorldAgent
): SimulationWorldState['shiohakuNodes'][number] | null {
  const m = a.knownMemories.vein;
  if (!usableMemory(state, m, ACTIONABLE_FIDELITY)) return null;
  const node = state.shiohakuNodes.find((n) => n.infoPacket === m.packet);
  if (!node) {
    delete a.knownMemories.vein;
    return null;
  }
  return node;
}
