/**
 * 状況から生まれる会話と知覚（統合プロンプト Step 3-2「2. 情報共有が創発する連鎖」）
 *
 * 毎ティック（processThreats の後）：
 *   ① 目撃 → その場で警告：脅威を最初に見た者（その目撃の情報を生んだ者）は、すぐに警告を発する
 *      （人間は骨笛「危険」、海・山の民は自分の様式）。自然の脅威 0.1 以内にいる者は目撃を正確さ1で覚える
 *   ② ふだんの会話：各個体は4ティックに1回（id でずらす）、いちばん伝えたい記憶を発する
 *      （新しい脅威1.5・古い脅威0.7・鉱脈1・偉人の結末の噂 新しい0.5/古い0.3・作り方0.6 × 正確さ）。
 *      言語の偏差 w2 が −0.3 以下の者は話さない。強欲な者（w3 > 0.3 かつ w3 > w2）は鉱脈を独り占めして話さない
 *   ③ 人の集まる場所：0.05 以内に3人以上いる者は、2ティックに1回も話す（酒場・市場・浜ですれ違うと会話が生まれる）
 *   ④ 鉱脈の発見：4ティックに1回、鉱脈の 0.06 以内にいる者は覚える。言葉を重んじる者（w2 > w3）は見つけてすぐ広める
 *   ⑤ 作り方を尋ねる：自作したいのに作り方を知らない者は、近くで作り方を知る者に尋ね、いちばん正確に知る者が教える
 *      （MissionSystem の手段の選択から呼ぶ）
 *   ⑥ 偉人の結末の噂：偉人が塩像・深海結晶になった瞬間、0.15 以内の者が目撃し、その場に塩像・結晶の記録が残る
 *   ⑦ 助けを求める声：人間は骨笛「集合」で発する（MissionSystem の ④）
 * 白霧で失語した人間（無言者）は指折り手話で話し、警告と助けを求める声は骨笛で発する。
 */

import type { SimulationWorldState } from '../models/WorldState';
import { computeEnvClocks } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { EnvClocks } from '../models/types';
import type { CommChannel, InfoTopic, InformationPacket, KnownMemory } from '../models/InformationTypes';
import type { JobId } from '../data/ecologyAndIndustries';
import { getJobDefinition } from '../data/ecologyAndIndustries';
import { CHANNEL_DEFINITIONS, NATIVE_CHANNEL, infoDistance } from '../data/informationChannels';
import {
  SPEAK_INTERVAL,
  UNDERSTAND_FIDELITY,
  isInformationAgent,
  nearbyAgents,
  newPacket,
  remember,
  usableMemory,
  utter,
} from './InformationPropagation';
import { considerWritingRecord, engraveLegendFate, processRecordedMedia } from './RecordedMedia';

/** 脅威が動いて新しい目撃になる距離と、見続けているときに数え直す間隔 */
const THREAT_RESIGHT_TICKS = 6;
/** 人の集まりとみなす距離と人数 */
const GATHERING_SIZE = 3;
/** 作り方を尋ねる相手を探す距離 */

const CRAFT_JOBS = new Set<JobId>(['artisan', 'weaponsmith']);
const SHARE_TOPICS: readonly InfoTopic[] = ['threat', 'vein', 'news', 'recipe'];

/** ふだん話す様式（失語した人間は指折り手話） */
function channelFor(a: WorldAgent): CommChannel {
  return a.species === 'human' && a.isMute ? 'finger_sign' : NATIVE_CHANNEL[a.species];
}

/** 緊急時の様式（人間は骨笛） */
function emergencyChannelFor(a: WorldAgent): CommChannel {
  return a.species === 'human' ? 'bone_flute' : NATIVE_CHANNEL[a.species];
}

/** 鉱脈を独り占めする者か */
function hoardsVeins(a: WorldAgent): boolean {
  return a.w[2] > 0.3 && a.w[2] > a.w[1];
}

/** いちばん伝えたい記憶 */
function memoryToShare(state: SimulationWorldState, a: WorldAgent, channel: CommChannel): KnownMemory | null {
  const allowed = CHANNEL_DEFINITIONS[channel].topics;
  let best: KnownMemory | null = null;
  let bestScore = 0;
  for (const topic of SHARE_TOPICS) {
    const m = a.knownMemories[topic];
    if (!usableMemory(state, m, UNDERSTAND_FIDELITY) || !allowed.includes(topic)) continue;
    if (topic === 'vein' && hoardsVeins(a)) continue;
    const age = state.tick - m.packet.originTick;
    const urgency =
      topic === 'threat' ? (age <= 12 ? 1.5 : 0.7) : topic === 'vein' ? 1 : topic === 'news' ? (age <= 40 ? 0.5 : 0.3) : 0.6;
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

function isCraftsman(a: WorldAgent): boolean {
  if (a.species !== 'human' || a.job === null) return false;
  return CRAFT_JOBS.has(a.job) || getJobDefinition(a.job).behavior === 'workshop';
}

/** ① 脅威の目撃と、その場の警告 */
function perceiveThreats(state: SimulationWorldState, env: EnvClocks): void {
  const see = infoDistance(state.scale, 'threatSee');
  const resight = infoDistance(state.scale, 'threatResight');
  for (const t of state.threats) {
    if (t.retreating) continue;
    for (const a of nearbyAgents(state, t.x, t.y, see)) {
      if (!isInformationAgent(a)) continue;
      if (Math.abs(a.x - t.x) > see || Math.abs(a.y - t.y) > see) continue;
      if (Math.hypot(a.x - t.x, a.y - t.y) > see) continue;
      // 同じ脅威の目撃はひとつの情報を共有する。動いたか時間が経てば、新しい目撃になる
      const p = t.infoPacket;
      if (!p || state.tick - p.originTick >= THREAT_RESIGHT_TICKS || Math.hypot(p.x - t.x, p.y - t.y) >= resight) {
        t.infoPacket = newPacket(state, 'threat', t.id, t.x, t.y, t.kind, a.id);
        remember(state, a, t.infoPacket, 1, 'witness');
        // 最初に見た者は、その場で警告を発する
        utter(state, env, a, t.infoPacket, 1, emergencyChannelFor(a));
        state.infoStats.warnings++;
        continue;
      }
      remember(state, a, p, 1, 'witness');
    }
  }
}

/** ④ 鉱脈の発見（言葉を重んじる者は見つけてすぐ広める） */
function perceiveVeins(state: SimulationWorldState, env: EnvClocks, a: WorldAgent): void {
  const see = infoDistance(state.scale, 'veinSee');
  for (const node of state.shiohakuNodes) {
    const dx = a.x - node.x;
    const dy = a.y - node.y;
    if (dx > see || dx < -see || dy > see || dy < -see || Math.hypot(dx, dy) > see) continue;
    if (!node.infoPacket) node.infoPacket = newPacket(state, 'vein', state.infoStats.nextPacketId, node.x, node.y, '潮珀鉱脈', a.id);
    if (a.knownMemories.vein?.packet.rootId === node.infoPacket.rootId) continue;
    remember(state, a, node.infoPacket, 1, 'witness');
    if (a.w[1] > a.w[2] && a.w[1] > -0.3) utter(state, env, a, node.infoPacket, 1, channelFor(a));
    return;
  }
}

function isInGathering(state: SimulationWorldState, a: WorldAgent): boolean {
  const r = infoDistance(state.scale, 'gathering');
  let n = 0;
  for (const o of nearbyAgents(state, a.x, a.y, r)) {
    if (o === a || Math.abs(o.x - a.x) > r || Math.abs(o.y - a.y) > r) continue;
    if (Math.hypot(o.x - a.x, o.y - a.y) <= r && ++n >= GATHERING_SIZE) return true;
  }
  return false;
}

/** 毎ティック呼ぶ（processThreats の後） */
export function processInformation(state: SimulationWorldState, env: EnvClocks): void {
  perceiveThreats(state, env);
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
  const half = state.tick % 2;
  for (const a of state.agents) {
    if (!isInformationAgent(a)) continue;
    const regular = a.id % SPEAK_INTERVAL === phase;
    // 人の集まる場所では、ふだんの番でなくても会話が生まれる
    const gathering = !regular && a.id % 2 === half && isInGathering(state, a);
    if (!regular && !gathering) continue;
    if (regular) {
      if (isCraftsman(a)) learnRecipeByPractice(state, a);
      perceiveVeins(state, env, a);
    }
    if (a.w[1] <= -0.3 && !a.isMute) continue;
    const channel = channelFor(a);
    const m = memoryToShare(state, a, channel);
    if (!m) continue;
    utter(state, env, a, m.packet, m.fidelity, channel);
    if (gathering) state.infoStats.gatheringTalks++;
    considerWritingRecord(state, a, m, avgHumanW2);
  }
  processRecordedMedia(state, env);
}

/** ⑦ 助けを求める声（MissionSystem の ④）。意味が取れた者を返す */
export function broadcastSos(state: SimulationWorldState, a: WorldAgent, detail: string): WorldAgent[] {
  const env = computeEnvClocks(state);
  const packet = newPacket(state, 'sos', a.id, a.x, a.y, detail, a.id);
  return utter(state, env, a, packet, 1, emergencyChannelFor(a));
}

/** ⑤ 作り方を近くの者に尋ねる。教わって知ったら true */
export function askForRecipe(state: SimulationWorldState, a: WorldAgent): boolean {
  state.infoStats.questions++;
  const r = infoDistance(state.scale, 'ask');
  let teacher: WorldAgent | null = null;
  let best = UNDERSTAND_FIDELITY;
  for (const o of nearbyAgents(state, a.x, a.y, r)) {
    if (o === a || !isInformationAgent(o) || o.w[1] <= -0.3) continue;
    if (Math.abs(o.x - a.x) > r || Math.abs(o.y - a.y) > r) continue;
    const m = o.knownMemories.recipe;
    if (!usableMemory(state, m, best) || Math.hypot(o.x - a.x, o.y - a.y) > r) continue;
    best = m.fidelity;
    teacher = o;
  }
  if (!teacher) return false;
  const m = teacher.knownMemories.recipe!;
  // 教える声は、尋ねた者のそばにいる者にも聞こえる
  if (!utter(state, computeEnvClocks(state), teacher, m.packet, m.fidelity, channelFor(teacher)).includes(a)) return false;
  state.infoStats.answered++;
  return true;
}

/** ⑥ 偉人の結末の噂（FateAndMortalityProcessor から、塩像・深海結晶になった瞬間に呼ぶ） */
export function announceLegendFate(state: SimulationWorldState, legend: WorldAgent, text: string): void {
  const packet = newPacket(state, 'news', legend.id, legend.x, legend.y, text, legend.id);
  const r = infoDistance(state.scale, 'legendSee');
  for (const a of nearbyAgents(state, legend.x, legend.y, r)) {
    if (a === legend || !isInformationAgent(a)) continue;
    if (Math.hypot(a.x - legend.x, a.y - legend.y) <= r) remember(state, a, packet, 1, 'witness');
  }
  engraveLegendFate(state, legend, packet);
}
