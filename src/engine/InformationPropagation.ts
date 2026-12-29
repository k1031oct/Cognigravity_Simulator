/**
 * 情報の伝播の中核：パケット・記憶スロット・一度の発話（会話：瞬間・揮発性）と、知った情報が行動に効く入口
 * （統合プロンプト Step 3-2「1. 情報の2つの形態」「2-3. 情報の断絶・誤伝」）
 *
 * 発話：届く距離 = 様式の基準距離 × (1 − 霧の減衰 × 霧律) × (1 − 風の減衰 × 風) × (水の中なら水の倍率)
 *        × (0.7 + 0.3 × max(0, w2))（骨笛は w2 によらない）。聞き逃した者には、その場で消える。
 * 受け取る正確さ = 話し手の正確さ × 伝聞の劣化 0.92 × 翻訳率（様式 × 聞き手の種族・出自・水に浸かっているか）
 *                × (1 − 濁り/250) × (1 − 霧で言葉が途切れる割合 × 霧律)、様式の上限で頭打ち（骨笛 0.6）。
 *   0.3 に満たなければ意味が取れない。骨笛は「危険・集合」の圧縮コードだけを運び、場所は吹いた者の位置になる。
 * 誤伝：正確さ 0.9 未満で受け取った脅威・鉱脈・偉人の結末の噂は、欠けた分だけ場所がずれ（最大 0.25）、
 *   0.6 未満では中身の文字も欠ける。欠けた情報は新しい id を持ち、元の出来事（rootId）は変わらない。
 *   ずれた噂を信じて向かった者は、そこに何もなければ空振りして記憶を捨てる。
 *
 * 行動への効き方（既存の仕組みを拡張し、二重の仕組みは作らない）：
 *   - 脅威の噂を知る者は、噂の場所の近くで早めに逃げる（ThreatSystem の逃げる距離 0.08 → 0.14）
 *   - 鉱脈の噂を知る市場の者は、噂の場所へ向かい、鉱脈の奪い合いにも加わる（HumanBehavior・ConflictAndCommunityEngine）
 *   - 作り方を知る者だけが道具・手袋を自作できる（MissionSystem の手段の選択）
 *   - 助けを求める声は骨笛で発し、聞き取れた者だけが応えられる（MissionSystem の callForHelp）
 */

import { noteContactSource } from './CopresenceMeter';
import { tellWant } from './JobDemand';
import { LANG_SHORT, highestSkillLang, speaksNoWords, understanding } from '../models/LanguageTypes';
import { bumpUpbringing } from './Upbringing';
import { langOf } from '../models/WorldAgent';
import { hearLanguage, mediateTalk, voiceLang } from './Languages';
import { noteContact } from './Relations';
import { guessOf, hearVoice, seeSign, speechCue } from './WInference';
import { noteWI } from './WInferenceMeter';
import { perceivesPerson } from './InterpreterSense';
import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { EnvClocks } from '../models/types';
import type { CommChannel, InfoTopic, InformationPacket, KnownMemory } from '../models/InformationTypes';
import {
  CHANNEL_DEFINITIONS,
  TOPIC_DEFINITIONS,
  channelBaseRange,
  infoDistance,
  translationRate,
  isLanguageChannel,
} from '../data/informationChannels';
import { clamp } from '../utils/math';
import { onMemoryDisplaced } from './RecordedMedia';
import { garbleText } from './InformationTranslation';
import { rememberEvent } from './Renown';
import { mistOf, windOf } from './space/Climate';
import { isInWater } from './space/Terrain';
import { holdsTongue, noteVoice, someoneBeyond } from './space/SpatialEvents';
import { gridAudit, mechanisms } from './Mechanisms';
import { actionLevel, believe, dropBelief, isBeliefTopic, noteActed, verifyBelief, type HeardFrom } from './SpeakerTrust';
import { bump, meterOf } from './EmergenceMeter';
import { dugTraceAt } from './space/PlacePackets';
import { tellHazards } from './space/WayTelling';
import { bumpInfoLearn } from './InfoLearnMeter';
import { clampWorld } from '../data/worldScale';

/** 届く距離がこの割合より縮む空気を、声の弱まる空気とみなす */
const WEAKENED_AIR = 0.9;
/** 霧や風の中で、相手のそばまで歩いて話すのに使う体力 */
const APPROACH_ENERGY = 0.1;
/** 話す・読む間隔（ティック） */
export const SPEAK_INTERVAL = 4;
/** 意味が取れる正確さの下限 */
export const UNDERSTAND_FIDELITY = 0.3;
/** 行動に使える正確さの下限 */
export const ACTIONABLE_FIDELITY = 0.5;
/** 伝聞1回ごとの劣化 */
const RELAY_DECAY = 0.92;
/** 脅威の噂を行動に使う範囲（記憶の場所から） */
/** 誤伝で場所がずれる最大の距離（正確さ0のとき） */
/** これ以上の正確さなら欠けない */
const INTACT_FIDELITY = 0.9;
/** これ未満では中身の文字も欠ける */
const TEXT_LOSS_FIDELITY = 0.6;
/** 噂の場所に着いたとみなす距離 */
/** 噂の鉱脈が本物の鉱脈と同じ場所とみなす距離 */
/** 骨笛の圧縮コード */
/** 取り持った人を接触記憶に入れる重み（直接の会話の半分） */
const MEDIATOR_CONTACT = 0.5;
const FLUTE_CODE: Partial<Record<InfoTopic, string>> = { threat: '危険', sos: '集合' };

/** 情報をやり取りできる個体か（三種族とも同じ精神・思考のシステムで情報をやり取りする） */
export function isInformationAgent(_a: WorldAgent): boolean {
  return true;
}

/** 個体の位置が1ティックで動きうる距離（空間の区切りは前の位置で作るため、問い合わせに足す） */
const GRID_MARGIN = 0.05;

/**
 * (x, y) から半径 r の近くにいるかもしれない個体（元の配列の順）。空間の区切りがあればその中だけ、なければ全員。
 * 距離の判定は呼び出し側が今の位置で行う
 */
export function nearbyAgents(state: SimulationWorldState, x: number, y: number, r: number): readonly WorldAgent[] {
  if (!state.agentGrid) return state.agents;
  const got = state.agentGrid.candidates(x, y, r + GRID_MARGIN);
  if (mechanisms.gridAudit) auditCandidates(state, x, y, r, GRID_MARGIN, got);
  return got;
}

/**
 * 空間の区切りの監査（測定用。返す候補は変えない）：中心から一辺 2r の正方形の中にいる個体を、
 * 全員を順に調べた結果と、区切りの候補から選んだ結果とで比べる（集合と順序）。食い違えば原因を分けて数える
 */
export function auditCandidates(state: SimulationWorldState, x: number, y: number, r: number, margin: number, got: readonly WorldAgent[]): void {
  const g = state.agentGrid;
  if (!g) return;
  const A = gridAudit;
  A.queries++;
  A.margin = Math.max(A.margin, margin);
  const inBox = (o: WorldAgent): boolean => Math.abs(o.x - x) <= r && Math.abs(o.y - y) <= r;
  const brute = state.agents.filter(inBox);
  const fromGrid = got.filter(inBox);
  const src = g.source;
  for (let i = 0; i < src.length; i++) if (inBox(src[i])) A.maxMoved = Math.max(A.maxMoved, g.movedSince(i));
  let same = brute.length === fromGrid.length;
  for (let i = 0; same && i < brute.length; i++) same = brute[i] === fromGrid[i];
  if (same) return;
  const have = new Set(fromGrid);
  const live = new Set(brute);
  const missing = brute.filter((o) => !have.has(o));
  const extra = fromGrid.filter((o) => !live.has(o));
  if (missing.length === 0 && extra.length === 0) {
    A.orderMismatch++;
    return;
  }
  A.setMismatch++;
  const known = new Set(src);
  for (const o of missing) {
    if (known.has(o)) A.missingMoved++;
    else A.missingAdded++;
  }
  A.extraGone += extra.filter((o) => !state.agents.includes(o)).length;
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
  const id = state.infoStats.nextPacketId++;
  return { id, topic, subject, x, y, detail, originTick: state.tick, originId, rootId: id, corrupted: false };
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

/** この情報で記憶スロットが書き換わるか（同じ出来事ならより正確なとき、別の出来事なら新しいとき） */
export function wouldRemember(state: SimulationWorldState, a: WorldAgent, packet: InformationPacket, fidelity: number): boolean {
  if (packet.topic === 'sos') return false;
  // 出来事は長期・短期の記憶に積む（同じ出来事なら思い出し直す。Renown）
  if (packet.topic === 'event') return true;
  const old = a.knownMemories[packet.topic];
  if (!old || !usableMemory(state, old, 0)) return true;
  if (old.packet.rootId === packet.rootId) return fidelity > old.fidelity;
  return packet.originTick >= old.packet.originTick;
}

/**
 * 話題ごとに最新1件を覚える。同じ出来事ならより正確に知ったとき、別の出来事なら新しいときに書き換える。
 * 別の出来事で押し出された大事な記憶は、忘れる前に記録に残すことがある（RecordedMedia）。書き換えたら true
 */
export function remember(
  state: SimulationWorldState,
  a: WorldAgent,
  packet: InformationPacket,
  fidelity: number,
  via: KnownMemory['via'],
  from?: HeardFrom
): boolean {
  if (packet.topic === 'event') return rememberEvent(state, a, packet, fidelity, via);
  // 話し手への信頼が有効なら、脅威・鉱脈・作り方は二説まで持ち、確信で並べる（SpeakerTrust）
  if (mechanisms.trust && isBeliefTopic(packet.topic)) return believe(state, a, packet, fidelity, via, from);
  if (!wouldRemember(state, a, packet, fidelity)) return false;
  const old = a.knownMemories[packet.topic];
  const live = usableMemory(state, old, 0);
  a.knownMemories[packet.topic] = { packet, fidelity, heardTick: state.tick, via };
  if (old && live && old.packet.rootId !== packet.rootId) onMemoryDisplaced(state, a, old);
  return true;
}

/** 決定論的な 0〜1 の値（誤伝の向き） */
function hash01(a: number, b: number): number {
  let h = Math.imul(a ^ Math.imul(b, 0x9e3779b1), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 欠けて受け取った情報（誤伝）。正確なら元の情報のまま */
export function corruptOnReceipt(
  state: SimulationWorldState,
  p: InformationPacket,
  fidelity: number,
  listenerId: number
): InformationPacket {
  if (fidelity >= INTACT_FIDELITY || p.topic === 'recipe' || p.topic === 'sos') return p;
  const drift = (1 - fidelity) * infoDistance(state.scale, 'maxDrift');
  const angle = hash01(p.id, listenerId) * Math.PI * 2;
  state.infoStats.corruptions++;
  // 出来事の噂は、欠けて伝わるうちに実際より大きく語られることがある（誇張。性質定義 10-1-4）
  const exaggerated = p.topic === 'event' && p.scope !== undefined && hash01(p.id ^ 0x5bd1, listenerId) < 0.2 ? Math.min(5, p.scope + 1) : p.scope;
  return {
    ...p,
    scope: exaggerated,
    id: state.infoStats.nextPacketId++,
    x: clampWorld(p.x + Math.cos(angle) * drift, 0.02),
    y: clampWorld(p.y + Math.sin(angle) * drift, 0.02),
    detail: fidelity < TEXT_LOSS_FIDELITY ? garbleText(p.detail, fidelity, p.id + listenerId) : p.detail,
    corrupted: true,
  };
}

/** 足元の霧と風で、声（指話・共鳴・骨笛）の届く距離が縮む割合 */
function airDamping(channel: CommChannel, speaker: WorldAgent, env: EnvClocks): number {
  const def = CHANNEL_DEFINITIONS[channel];
  return (1 - def.mistDamping * mistOf(speaker, env)) * (1 - def.windDamping * windOf(speaker, env));
}

/** この様式でいま届く距離 */
export function transmissionRange(state: SimulationWorldState, channel: CommChannel, speaker: WorldAgent, env: EnvClocks): number {
  const def = CHANNEL_DEFINITIONS[channel];
  let range = channelBaseRange(state.scale, channel) * airDamping(channel, speaker, env);
  if (isInWater(state, speaker, env.tideLevel)) range *= def.waterFactor;
  if (channel !== 'bone_flute') range *= 0.7 + 0.3 * Math.max(0, speaker.w[1]);
  return Math.max(0, range);
}

/**
 * 一度の発話。届く範囲の聞き手それぞれが翻訳して受け取り、意味が取れた者を返す（sos 以外は記憶にも残る）。
 * 骨笛は圧縮コード（危険・集合）だけを運ぶ
 */
export function utter(
  state: SimulationWorldState,
  env: EnvClocks,
  speaker: WorldAgent,
  packet: InformationPacket,
  fidelity: number,
  channel: CommChannel
): WorldAgent[] {
  const def = CHANNEL_DEFINITIONS[channel];
  // 2026-12-20 判断2：母語が未定着で、習熟のある言葉が1つもない子は言葉で話さない（発話の試みとして数えない）。骨笛は言葉ではないので止めない
  if (speaksNoWords(speaker)) {
    if (isLanguageChannel(channel)) {
      bumpUpbringing(state, '発話:習熟のある言葉がない未定着の子が話す番になった（話さなかった。発話に数えない）');
      return [];
    }
    bumpUpbringing(state, '発話:習熟のある言葉がない未定着の子の骨笛（言葉ではない。止めていない）');
  }
  let range = transmissionRange(state, channel, speaker, env);
  const stats = state.infoStats;
  // 霧や風で弱まる声：収まるのを待つ人は話さず（急ぎの声は別）、近寄って話す人は晴れた日に届く相手のそばまで歩いて話す
  const air = airDamping(channel, speaker, env);
  const weakened = speaker.spatial.sensed && air < WEAKENED_AIR;
  const urgent = packet.topic === 'sos' || packet.topic === 'threat';
  const close = weakened && speaker.spatial.speakCloseUntil > state.tick;
  if (!urgent && weakened && holdsTongue(state, speaker)) return [];
  if (close && someoneBeyond(state, speaker, range, range / air)) {
    range /= air;
    speaker.energy -= APPROACH_ENERGY;
  }
  stats.utterances++;
  if (speaker.species === 'human' && speaker.tongueSettled === false && isLanguageChannel(channel)) {
    // 測定のみ：未定着の子の発話。習熟0・既定値の言葉の件数は、上の止めが漏れていないかを見る（漏れなければ0）
    const top = highestSkillLang(speaker);
    if (top === null) {
      bumpUpbringing(state, '発話:習熟0の子が話した');
      bumpUpbringing(state, '発話:既定値の言葉で話した');
    } else bumpUpbringing(state, `発話:習熟のある未定着の子が話した:${LANG_SHORT[top]}`);
  }
  const understood: WorldAgent[] = [];
  if (range <= 0 || !def.topics.includes(packet.topic)) return understood;
  const code = channel === 'bone_flute' ? FLUTE_CODE[packet.topic] : undefined;
  const sent: InformationPacket = code ? { ...packet, x: speaker.x, y: speaker.y, detail: code } : packet;
  const mistLoss = 1 - def.mistNoise * mistOf(speaker, env) * (close ? 0.5 : 1);
  const spoken = isLanguageChannel(channel);
  // 民は母語。介入者だけは、覚えて実用水準に達した相手の言葉で、その割合だけ話せる（Languages.voiceLang）
  const { lang, level } = voiceLang(state, speaker, range);
  for (const l of nearbyAgents(state, speaker.x, speaker.y, range)) {
    if (l === speaker || !isInformationAgent(l)) continue;
    if (Math.abs(l.x - speaker.x) > range || Math.abs(l.y - speaker.y) > range) continue;
    if (Math.hypot(l.x - speaker.x, l.y - speaker.y) > range) continue;
    // 様式の受け取りやすさ × 聞き手の言葉の理解（三言語。骨笛のコードは言葉ではない）
    const modality = translationRate(channel, l.species, isInWater(state, l, env.tideLevel));
    const plain = fidelity * RELAY_DECAY * modality * (1 - Math.min(100, l.noise) / 250) * mistLoss;
    let clarity = 1;
    let viaMediator: WorldAgent | null = null;
    if (spoken) {
      clarity = understanding(l, lang);
      if (clarity < 1) hearLanguage(state, l, lang);
      clarity *= level;
    }
    // 2026-12-21 ユーザー判断：ふだんの語り・呼びかけの声が届いた（言葉の理解を掛ける前の正確さが閾値以上。下の talkLost と同じ届き方）こと自体を、
    // 聞き手の推量の手がかりにする（言葉で取れたかは問わない。緊急の声・手話は WInference.voiceCue が除く）。届かなかった聞き手には付かない
    if (Math.min(def.maxFidelity, plain) >= UNDERSTAND_FIDELITY) {
      hearVoice(state, l, speaker, sent.topic, channel, () => perceivesPerson(state, l, speaker));
      // 2026-12-22 ユーザー判断：手話（目で見る様式）が同じ届き方で届いたことを、見る側の推量の手がかり（見た行い）にする。
      // 理解は問わない・知覚と器の前提・緊急の話題を除くことは声と対称（WInference.seeSign）。手話でない様式では何もしない
      seeSign(state, l, speaker, sent.topic, channel, () => perceivesPerson(state, l, speaker));
    }
    let got = Math.min(def.maxFidelity, plain * clarity);
    if (got < UNDERSTAND_FIDELITY) {
      // 言葉の隔たりで取れなかった時は、両方の言葉がわかる人が近くにいれば取り持つ（一段の伝え直しで正確さが落ちる）
      const lost = spoken && Math.min(def.maxFidelity, plain) >= UNDERSTAND_FIDELITY;
      if (lost) state.languages.talkLost++;
      viaMediator = lost ? mediateTalk(state, speaker, l, lang) : null;
      if (!viaMediator) {
        stats.garbled++;
        continue;
      }
      got = Math.min(def.maxFidelity, plain * RELAY_DECAY * understanding(viaMediator, lang) * level);
      // 人づての言葉なので、話し手との関係の記憶は半分の重みで残る
      clarity = 0.5 * understanding(viaMediator, lang) * level;
      if (got < UNDERSTAND_FIDELITY) {
        stats.garbled++;
        bump(meterOf(state).trust.mediatedOutcome, `${sent.topic}:garbled`);
        continue;
      }
    } else if (spoken && clarity < 1) {
      state.languages.talkForeign++;
    }
    understood.push(l);
    // ふだんの会話でも、話し手が近ごろ迷った升（話し手自身の覚え）が言葉で通じた聞き手に伝わる（2026-12-20 その11。道を教わる時と同じ hearHazards）
    if (spoken) {
      const told = tellHazards(state, l, speaker);
      if (told > 0) bumpInfoLearn(state, '危ない升:ふだんの会話で伝わった（迷った所を聞いた件数）', told);
    }
    // 欠けた情報（誤伝）は、記憶に入るときだけ作る
    const fresh = wouldRemember(state, l, sent, got);
    // 話し手への信頼が有効なら、聞き直し（別の話し手からの裏付け・食い違う説）も信念に届く。届いた数と関係の記憶は従来どおり
    const believing = mechanisms.trust && isBeliefTopic(sent.topic);
    // 仲介で届いた情報が信念の層を通らない時の行き先（測定器のみ。信念の層を通る話題は believe が数える）
    if (viaMediator && !believing) bump(meterOf(state).trust.mediatedOutcome, `${sent.topic}:${fresh ? 'out_of_scope' : 'already'}`);
    if (!fresh && !believing) continue;
    // 本人が感じた明瞭さ：言葉の通じ方と、霧で途切れた割合（話し手から本人までの伝聞の劣化は本人には見えない）
    // 確信の W の項は、聞き手本人がこれまでに推し量っていた話し手の W（WInference。本物の W は渡さない）
    const from: HeardFrom = { speaker: speaker.id, guessW: guessOf(l, speaker.id) ?? undefined, talk: true, mediator: viaMediator?.id, clarity: clamp(clarity * mistLoss, 0, 1) };
    remember(state, l, corruptOnReceipt(state, sent, got, l.id), got, channel, from);
    if (!fresh) continue;
    stats.deliveries++;
    // 聞いた側の記憶に、話し手と受けた時の近似率・非対称の重みを残す（関係値の正の入口。言葉の理解で弱まる。Relations）
    // 2026-12-20（WInference）：話し手の本物の W は渡さない。聞き取れた語りの話題・様式から読める手がかりだけで、
    // 聞き手が話し手を知覚していた時に聞き手本人の推量を動かし、S・重み・W の寄りはその推量から
    const cue = speechCue(sent.topic, channel);
    if (!cue) noteWI(state, '語り:聞き取れたが話題・様式にWの手がかりがない（推量は動かない）');
    noteContact(state, l, speaker.id, cue, 'talk', true, clarity, perceivesPerson(state, l, speaker));
    noteContactSource(state, '会話で聞き取れた話し手（声の届く範囲）');
    // 話し手の今の不足（いちばん新しい1件）も、言葉で聞き取れた分だけ聞き手に伝わる（JobDemand.tellWant）
    if (spoken && speaker.ownWants.length > 0) {
      let w = speaker.ownWants[0];
      for (const x of speaker.ownWants) if (x.t > w.t) w = x;
      tellWant(state, speaker, l, w.kind, w.short, '会話', clamp(clarity * mistLoss, 0, 1));
    }
    if (viaMediator && mechanisms.trust) {
      // 取り持った人も接触記憶に入る（docs/emergence-meter-expectation-grid-fix-spec-2026-12-14.md 1章）。
      // 直接の会話と同じ強さにはせず、話し手の人づての重みと同じく半分にする。上限8人は noteContact が守る
      // 取り持つ行いは W から決まらない（Languages.findMediator）ので、取り持った人の推量の手がかりにはしない（本物の W も渡さない）
      noteContact(state, l, viaMediator.id, null, 'talk', true, MEDIATOR_CONTACT * understanding(l, langOf(viaMediator)));
      noteContactSource(state, '会話を取り持った人（そばの仲介者）');
      meterOf(state).trust.mediatorContactNoted++;
    }
  }
  if (weakened) {
    const heard = understood.length > 0;
    noteVoice(state, speaker, heard, !heard && someoneBeyond(state, speaker, range, range / air));
  }
  return understood;
}

/** 作り方を知っているか（自作に使える正確さで） */
export function knowsRecipe(state: SimulationWorldState, a: WorldAgent): boolean {
  return actionable(state, a.knownMemories.recipe);
}

/** 行動に使えるか：古びていない記憶で、本人の確信（信頼が無効なら客観的な正確さ）が足りる */
function actionable(state: SimulationWorldState, m: KnownMemory | undefined): m is KnownMemory {
  return !!m && isPacketCurrent(state, m.packet) && actionLevel(m) >= ACTIONABLE_FIDELITY;
}

/**
 * 本人の記憶に実際に残っている脅威の場所（古びておらず、本人の確信が足りるものだけ。目撃・噂・記録のどれで知ったかは via に残る）。
 * 場所は記録された場所そのもので、脅威が今もそこにいるかは分からない。判断に使うだけで、使ったことは数えない
 */
export function recalledThreatMemory(state: SimulationWorldState, a: WorldAgent): KnownMemory | null {
  const m = a.knownMemories.threat;
  return actionable(state, m) ? m : null;
}

/** 近くの脅威の噂を聞いているか（噂の場所で判断するので、誤伝ならずれた場所を警戒する）。聞いた説を行動に使ったと数える */
export function warnedOfThreatNear(state: SimulationWorldState, a: WorldAgent): boolean {
  const m = recalledThreatMemory(state, a);
  if (!m) return false;
  const near = Math.hypot(m.packet.x - a.x, m.packet.y - a.y) < infoDistance(state.scale, 'threatWarn');
  if (near) noteActed(state, m);
  return near;
}

type ShiohakuNode = SimulationWorldState['shiohakuNodes'][number];

/**
 * 鉱脈の噂の行き先。2026-12-20 その11 から、世界の鉱脈の一覧と照らして「尽きた」と遠くから知ることはしない：
 * - 噂の鉱脈（同じ出来事 rootId）を本人がいま目にしている（HumanBehavior.veinsInSight と同じ「目に入る」距離：deedSee×3）時だけ node を返す
 *   （噂の場所とずれていれば node は null。ずれた噂の場所へ向かう）
 * - 目にしていなければ、噂の場所（node は null）。着いて何もなければ checkMisledByRumor が、その場の跡（掘った穴）を見て
 *   尽きたか（信頼は動かさない）・外れたか（話し手への信頼に返す）を決める
 */
export function recalledVeinTarget(
  state: SimulationWorldState,
  a: WorldAgent
): { x: number; y: number; node: ShiohakuNode | null } | null {
  const m = a.knownMemories.vein;
  if (!actionable(state, m)) return null;
  noteActed(state, m);
  const sight = infoDistance(state.scale, 'deedSee') * 3;
  const node = state.shiohakuNodes.find((n) => n.infoPacket?.rootId === m.packet.rootId && Math.hypot(n.x - a.x, n.y - a.y) <= sight) ?? null;
  if (!node) return { x: m.packet.x, y: m.packet.y, node: null };
  const exact = Math.hypot(node.x - m.packet.x, node.y - m.packet.y) < infoDistance(state.scale, 'veinMatch');
  return { x: m.packet.x, y: m.packet.y, node: exact ? node : null };
}

/** 鉱脈の噂を信じて向かう者か（奪い合いに加わる） */
export function followsVeinRumor(state: SimulationWorldState, a: WorldAgent): boolean {
  return recalledVeinTarget(state, a) !== null;
}

/** ずれた噂の場所に着いたが何もなかった：空振りして記憶を捨てる。捨てたら true */
export function checkMisledByRumor(state: SimulationWorldState, a: WorldAgent, x: number, y: number): boolean {
  const arrive = infoDistance(state.scale, 'arrive');
  if (Math.hypot(a.x - x, a.y - y) > arrive) return false;
  // 着いた場所に掘った跡があれば、噂が外れたのではなく尽きた（信頼は動かさない。2026-12-20 その11：その場で見た跡で分かる）
  if (dugTraceAt(state, x, y, arrive)) {
    bumpInfoLearn(state, '鉱脈の噂:着いて掘った跡を見て尽きたと知った');
    dropBelief(state, a, 'vein', 'exhausted');
    return true;
  }
  bumpInfoLearn(state, '鉱脈の噂:着いて何もなく外れたと知った');
  // 噂は外れた：話し手と仲介者への信頼に返し、その説を捨てる（もう一つの説があればそちらへ移る）
  verifyBelief(state, a, 'vein', false);
  dropBelief(state, a, 'vein');
  state.infoStats.misled++;
  const key = 'misled';
  if (state.tick - (state.infoStats.lastLogTick[key] ?? -9999) >= 200) {
    state.infoStats.lastLogTick[key] = state.tick;
    appendWorldLog(state, `❓【誤伝】#${a.id}は欠けた噂を信じて鉱脈を探しに来ましたが、そこには何もありませんでした。`, 'text-slate-300');
  }
  return true;
}

/** 噂の鉱脈に着いて、本当にあった：話し手への信頼に返す */
export function confirmVeinRumor(state: SimulationWorldState, a: WorldAgent): void {
  bumpInfoLearn(state, '鉱脈の噂:着いて目にした鉱脈で裏付けた');
  verifyBelief(state, a, 'vein', true);
}
