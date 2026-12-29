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

import { isSocialBeing } from '../models/SpeciesSociety';
import type { SimulationWorldState } from '../models/WorldState';
import { computeEnvClocks } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { EnvClocks } from '../models/types';
import type { CommChannel, EventMemory, InfoTopic, InformationPacket, KnownMemory } from '../models/InformationTypes';
import { eventToShare, noteToldEvent } from './Renown';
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
import { considerWritingRecord, processRecordedMedia } from './RecordedMedia';
import { gatherPlace, isAt, noteWatch } from './Venues';
import { metersToNorm } from '../data/worldScale';
import { threatSense, threatSightSearch } from './ThreatPerception';
import { perceivesPerson } from './InterpreterSense';
import { bumpInfoLearn } from './InfoLearnMeter';

/** 脅威が動いて新しい目撃になる距離と、見続けているときに数え直す間隔 */
const THREAT_RESIGHT_TICKS = 6;
/** 人の集まりとみなす距離と人数 */
const GATHERING_SIZE = 3;
/** 作り方を尋ねる相手を探す距離 */

const SHARE_TOPICS: readonly InfoTopic[] = ['threat', 'vein', 'event', 'recipe'];
/** 出来事の語られやすさ（大きさ1あたり） */
const EVENT_TALK_WEIGHT = 0.3;

/** ふだん話す様式（失語した人間は指折り手話） */
export function channelFor(a: WorldAgent): CommChannel {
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

/**
 * いちばん伝えたい記憶。脅威・鉱脈・作り方に加えて、出来事は大きいものほど語られる
 * （大きさ × 0.3 × 正確さ。大きな出来事を知らない人は、小さな出来事を語る。性質定義 2）
 */
function memoryToShare(state: SimulationWorldState, a: WorldAgent, channel: CommChannel): KnownMemory | null {
  const allowed = CHANNEL_DEFINITIONS[channel].topics;
  let best: KnownMemory | null = null;
  let bestScore = 0;
  for (const topic of SHARE_TOPICS) {
    if (!allowed.includes(topic)) continue;
    if (topic === 'event') {
      const e = eventToShare(state, a);
      const score = e ? EVENT_TALK_WEIGHT * e.magnitude * e.fidelity : 0;
      if (e && score > bestScore) {
        bestScore = score;
        best = e;
      }
      continue;
    }
    const m = a.knownMemories[topic];
    if (!usableMemory(state, m, UNDERSTAND_FIDELITY)) continue;
    if (topic === 'vein' && hoardsVeins(a)) continue;
    const age = state.tick - m.packet.originTick;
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
    state.recipePacket = newPacket(state, 'recipe', 0, a.x, a.y, '道具・亜鉛手袋', a.id);
    state.recipeCycle = state.cycleCount;
  }
  return state.recipePacket;
}

/**
 * 作り方を体で覚える（実際に作った時：職人の工房で道具・手袋を作った・自作の成功・徒弟として手ほどきを受けた）。
 * 2026-12-20 その11 から、職に就いているだけで（会話の番ごとに）正確さ1で覚える経路はない。
 * 作り方の中身（「道具・亜鉛手袋」の一つの情報。文明紀ごとに新しくなる）は世界の側の内容の定義として残し、
 * 誰の手から最初に出たか（originId・場所）は、最初に実際に作った人になる
 */
export function learnRecipeByPractice(state: SimulationWorldState, a: WorldAgent, how = '自作の成功'): void {
  bumpInfoLearn(state, `作り方:実際に作って覚えた（${how}）`);
  remember(state, a, recipePacket(state, a), 1, 'witness');
}

/** ① 脅威の目撃と、その場の警告 */
function perceiveThreats(state: SimulationWorldState, env: EnvClocks): void {
  // 見える範囲は、直接反応（ThreatPerception）と同じ定義：threatSee を土台に、見晴らしと霧だけが既存の視界の定義から掛かる
  const see = threatSightSearch(state);
  const resight = infoDistance(state.scale, 'threatResight');
  for (const t of state.threats) {
    if (t.retreating) continue;
    for (const a of nearbyAgents(state, t.x, t.y, see)) {
      if (!isInformationAgent(a)) continue;
      if (Math.abs(a.x - t.x) > see || Math.abs(a.y - t.y) > see) continue;
      const d = Math.hypot(a.x - t.x, a.y - t.y);
      if (d > see || !threatSense(state, a, t, d).by) continue;
      // 同じ脅威の目撃はひとつの情報を共有する。動いたか時間が経てば、新しい目撃になる
      const p = t.infoPacket;
      if (!p || state.tick - p.originTick >= THREAT_RESIGHT_TICKS || Math.hypot(p.x - t.x, p.y - t.y) >= resight) {
        t.infoPacket = newPacket(state, 'threat', t.id, t.x, t.y, t.kind, a.id);
        remember(state, a, t.infoPacket, 1, 'witness');
        // 最初に見た者は、その場で警告を発する
        utter(state, env, a, t.infoPacket, 1, emergencyChannelFor(a));
        state.infoStats.warnings++;
        noteWatch(state, a);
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

/** 集まり場（領域の中心・近所の空き地・結晶化した施設）に居合わせた人の輪（固定の酒場がなくなったので、場に居合わせた人どうしで数える） */
const PLACE_CIRCLE_M = 30;
export function isInGathering(state: SimulationWorldState, a: WorldAgent): boolean {
  const atPlace = isSocialBeing(a) && isAt(state, a, gatherPlace(state, a));
  const r = atPlace ? metersToNorm(state.scale, PLACE_CIRCLE_M) : infoDistance(state.scale, 'gathering');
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
  // 記録を残す衝動は、本人の言語の偏差 w2 から生まれる（RecordedMedia.considerWritingRecord）。
  // 2026-12-20 その11 から、社会的存在の全員の w2 の平均（世界の集計）とは比べない
  const phase = state.tick % SPEAK_INTERVAL;
  const half = state.tick % 2;
  for (const a of state.agents) {
    if (!isInformationAgent(a)) continue;
    const regular = a.id % SPEAK_INTERVAL === phase;
    // 人の集まる場所では、ふだんの番でなくても会話が生まれる
    const gathering = !regular && a.id % 2 === half && isInGathering(state, a);
    if (!regular && !gathering) continue;
    if (regular) perceiveVeins(state, env, a);
    if (a.w[1] <= -0.3 && !a.isMute) continue;
    const channel = channelFor(a);
    const m = memoryToShare(state, a, channel);
    if (!m) continue;
    utter(state, env, a, m.packet, m.fidelity, channel);
    if (m.packet.topic === 'event') noteToldEvent(state, m as EventMemory);
    if (gathering) state.infoStats.gatheringTalks++;
    considerWritingRecord(state, a, m);
  }
  processRecordedMedia(state, env);
}

/** 本人のいちばん伝えたい記憶を、いま一度だけ語る（介入者の伝道者。ふだんの会話と同じ選び方・同じ発話）。意味が取れた者を返す */
export function speakOwn(state: SimulationWorldState, a: WorldAgent): WorldAgent[] {
  const channel = channelFor(a);
  const m = memoryToShare(state, a, channel);
  if (!m) return [];
  const heard = utter(state, computeEnvClocks(state), a, m.packet, m.fidelity, channel);
  if (m.packet.topic === 'event') noteToldEvent(state, m as EventMemory);
  return heard;
}

/** ⑦ 助けを求める声（MissionSystem の ④）。意味が取れた者を返す */
export function broadcastSos(state: SimulationWorldState, a: WorldAgent, detail: string): WorldAgent[] {
  const env = computeEnvClocks(state);
  const packet = newPacket(state, 'sos', a.id, a.x, a.y, detail, a.id);
  return utter(state, env, a, packet, 1, emergencyChannelFor(a));
}

/**
 * ⑤ 作り方を近くの者に尋ねる。教わって知ったら true。
 * 2026-12-20 その11：尋ねる人は相手の覚え（作り方の正確さ）を読んで教え手を選ばない。尋ねる声の届く距離（ask）の内で、
 * 尋ねた人をいま知覚している（既存の人の視界）者のうち、自分の覚えで作り方を知っている者が答える。答える者が複数いれば、
 * 尋ねた人にいちばん近い者の声が先に届く（同じ近さなら id の小さい者）
 */
export function askForRecipe(state: SimulationWorldState, a: WorldAgent): boolean {
  state.infoStats.questions++;
  const r = infoDistance(state.scale, 'ask');
  let teacher: WorldAgent | null = null;
  let bestD = Infinity;
  let unheard = false;
  for (const o of nearbyAgents(state, a.x, a.y, r)) {
    if (o === a || !isInformationAgent(o) || o.w[1] <= -0.3) continue;
    if (Math.abs(o.x - a.x) > r || Math.abs(o.y - a.y) > r) continue;
    const d = Math.hypot(o.x - a.x, o.y - a.y);
    if (d > r) continue;
    // 答えるかは答える本人の覚え（自分の作り方の記憶）で決まる
    if (!usableMemory(state, o.knownMemories.recipe, UNDERSTAND_FIDELITY)) continue;
    if (!perceivesPerson(state, o, a)) {
      unheard = true;
      continue;
    }
    if (d < bestD || (d === bestD && teacher !== null && o.id < teacher.id)) {
      bestD = d;
      teacher = o;
    }
  }
  if (!teacher) {
    bumpInfoLearn(state, unheard ? '作り方を尋ねる:知る人はいたが尋ねた人を知覚していなかった（答えなかった）' : '作り方を尋ねる:答える人がいなかった');
    return false;
  }
  const m = teacher.knownMemories.recipe!;
  // 教える声は、尋ねた者のそばにいる者にも聞こえる
  if (!utter(state, computeEnvClocks(state), teacher, m.packet, m.fidelity, channelFor(teacher)).includes(a)) {
    bumpInfoLearn(state, '作り方を尋ねる:答えたが聞き取れなかった');
    return false;
  }
  bumpInfoLearn(state, '作り方を尋ねる:尋ねた人を知覚した知る人が答えた');
  state.infoStats.answered++;
  return true;
}
