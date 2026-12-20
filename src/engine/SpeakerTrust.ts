/**
 * 話し手への信頼と矛盾する二説（docs/emergence-measurement-trust-returns-expectation-spec-2026-12-14.md 2章）
 *
 * - 記憶（KnownMemory）に、直接の話し手（記録なら作者）・仲介者・本人が感じた明瞭さ・主観の確信・裏付けと反証の数を持たせる。
 *   客観的な fidelity は世界の側の劣化（場所のずれ・中身の欠け・作り方の実際の成否）として残し、
 *   行動するかどうかは本人の確信で決める（actionLevel）。
 * - 確信 = 感じた明瞭さ・話し手への信頼・W の近さ（目撃は1）から始まり、独立した裏付けで上がる。同じ話し手からの反復では上げない。
 * - 信頼は接触記憶（ContactMemory.trust）の中に置き、別の全住民表を作らない。検証できる出来事（鉱脈があった・なかった、
 *   脅威の場所が裏付けられた・外れた、作り方を試して成功・失敗、記録の内容）でだけ動く。話し手と仲介者は分けて動かす。
 *   一回の失敗で関係記憶そのものは消さない。
 * - 脅威・鉱脈・作り方は話題ごとに最大2説を持つ。knownMemories が今信じている説（確信の高い方）、altMemories がもう一つ。
 *   三つ目の説が来たら、確信・古さ・目撃かどうかで残す二説を決める。
 * - 全住民の信念を毎ティック比べない。受け取った時・目撃した時・検証した時・忘れた時だけ書き換える。
 *
 * 嘘をつく意図や話し手の内面の推定は入れない（誤伝・古い情報・矛盾・信頼の変化まで）。乱数は使わない。
 * 研究の考え方（情報源の信頼性と信念の更新）を参照した独自実装で、他者のコード・数値は使っていない。
 */

import { threatSense } from './ThreatPerception';
import { noteTrustThreatCheck } from './CopresenceMeter';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { InfoTopic, InformationPacket, KnownMemory } from '../models/InformationTypes';
import type { CognitionVector } from '../models/types';
import { TOPIC_DEFINITIONS, infoDistance } from '../data/informationChannels';
import { clamp } from '../utils/math';
import { wForce } from './WForces';
import { mechanisms } from './Mechanisms';
import { bump, checkStoryCap, meterOf } from './EmergenceMeter';
import { onMemoryDisplaced } from './RecordedMedia';
import { noteWI } from './WInferenceMeter';

/** 二説を持つ話題 */
export type BeliefTopic = 'threat' | 'vein' | 'recipe';
export const isBeliefTopic = (t: InfoTopic): t is BeliefTopic => t === 'threat' || t === 'vein' || t === 'recipe';

/** 信頼の範囲と中立 */
const TRUST_MIN = 0.05;
const TRUST_MAX = 0.95;
export const TRUST_NEUTRAL = 0.5;
/** 確信の範囲（目撃は1） */
const CONF_MIN = 0.02;
const CONF_HEARD_MAX = 0.95;
/** 確信がこれを下回った説は捨てる */
const CONF_DROP = 0.12;
/** 裏付け・反証での確信の動き */
const SUPPORT_GAIN = 0.15;
const CONFIRM_GAIN = 0.3;
const REFUTE_KEEP = 0.4;
/** 検証での信頼の動き（話し手と仲介者で分ける） */
const TRUST_UP = 0.1;
const TRUST_DOWN = 0.2;
const MEDIATOR_SHARE = 0.5;
/** 裏付けた話し手を覚える数 */
const BACKERS_CAP = 4;
/** 脅威の噂を確かめる間隔（ティック。id の位相でずらす） */
const CHECK_INTERVAL = 4;

export interface HeardFrom {
  /** 直接の話し手、または記録の作者 */
  speaker: number;
  /**
   * 聞き手本人が推し量っていた話し手の W（接触の記憶の推量。WInference）。本物の W ではない。
   * 無ければ推量なし（確信に W 由来の項を掛けない）。記録の読みでは渡さない（従来から記録の確信に W の項はない）
   */
  guessW?: CognitionVector;
  /** 測定のみ：会話で聞いたか（推量の有無を数える対象。判断には使わない） */
  talk?: boolean;
  mediator?: number;
  /** 本人が感じた明瞭さ（0〜1） */
  clarity: number;
}

const live = (state: SimulationWorldState, m: KnownMemory | undefined): m is KnownMemory =>
  !!m && state.tick - m.packet.originTick <= TOPIC_DEFINITIONS[m.packet.topic].memoryTicks;

/** 行動に使う値：確信があれば確信、なければ（機構が無効・確信のない記憶）客観的な正確さ */
export function actionLevel(m: KnownMemory): number {
  return mechanisms.trust && m.confidence !== undefined ? m.confidence : m.fidelity;
}

/** 話し手としての信頼（接触記憶にいなければ中立） */
export function trustOf(a: WorldAgent, id: number): number {
  const c = a.contacts.find((x) => x.fromId === id);
  return c?.trust ?? TRUST_NEUTRAL;
}

/**
 * 同じ説か：同じ出来事（脅威は同じ個体）で、場所が着いたとみなす距離の中。
 * 同じ脅威を自分の目で見た時は、場所が動いていても同じ説（見た場所へ書き換わる）
 */
function sameStory(state: SimulationWorldState, p: InformationPacket, q: InformationPacket, witnessed: boolean): boolean {
  const sameThreat = p.topic === 'threat' && p.subject === q.subject && p.subject > 0;
  if (p.rootId !== q.rootId && !sameThreat) return false;
  if (p.topic === 'recipe' || (sameThreat && witnessed)) return true;
  return Math.hypot(p.x - q.x, p.y - q.y) <= infoDistance(state.scale, 'arrive');
}

/** 受け取った時の確信：目撃は1。それ以外は明瞭さ・話し手への信頼・W の近さから */
function initialConfidence(state: SimulationWorldState, a: WorldAgent, via: KnownMemory['via'], from: HeardFrom | undefined, fidelity: number): number {
  if (via === 'witness') return 1;
  if (!from) return clamp(0.4 * fidelity + 0.3, CONF_MIN, CONF_HEARD_MAX);
  const trust = trustOf(a, from.speaker);
  // 話し手への引力は確信を押し、斥力は別に削る（近似率 S は使わない。WForces）。
  // 2026-12-20（WInference）：話し手の本物の W ではなく、聞き手本人の推量で。推量が無ければ W 由来の項は 0（従来の W なしの既定と同じ）
  if (from.talk) noteWI(state, from.guessW ? '確信:推量を使った' : '確信:推量なしで既定（Wの項0）');
  const f = from.guessW ? wForce(a.w, from.guessW) : { pull: 0, push: 0 };
  return clamp(0.4 * from.clarity + 0.4 * trust + 0.2 * (0.5 + 0.5 * f.pull) - 0.1 * f.push, CONF_MIN, CONF_HEARD_MAX);
}

/** 二説の並べ替え：確信の高い方を今信じている説にする */
function reorder(state: SimulationWorldState, a: WorldAgent, t: BeliefTopic): void {
  const cur = a.knownMemories[t];
  const alt = a.altMemories[t];
  if (!cur || !alt) return;
  if ((alt.confidence ?? alt.fidelity) > (cur.confidence ?? cur.fidelity)) {
    a.knownMemories[t] = alt;
    a.altMemories[t] = cur;
    meterOf(state).trust.switched++;
  }
}

/* ─── 測定器への記録（世界の外。住民の判断には戻さない。docs/emergence-meter-expectation-grid-fix-spec-2026-12-14.md 1章） ─── */

/** 行動に使った説（説ごとに1回だけ数える。状態には書かない） */
const actedOn = new WeakSet<KnownMemory>();

const heardBelief = (m: KnownMemory): boolean => m.via !== 'witness' && m.src !== undefined;

/** 聞いた説を新しい説として持った */
function noteNewHeard(state: SimulationWorldState, m: KnownMemory): void {
  if (!heardBelief(m)) return;
  const tr = meterOf(state).trust;
  bump(tr.heardByTopic, m.packet.topic);
  // 信念を運ぶ仲介は会話の仲介だけ（売買の仲介は情報を運ばない。経路別の件数は Languages の mediatedTalk / mediatedTrade）
  if (m.mediator !== undefined) bump(tr.mediatedHeard, 'talk');
}

/** 聞いた説を行動に使った（脅威を避けた・鉱脈の噂へ向かった・作り方を試した） */
export function noteActed(state: SimulationWorldState, m: KnownMemory | undefined): void {
  if (!m || !heardBelief(m) || actedOn.has(m)) return;
  actedOn.add(m);
  bump(meterOf(state).trust.actedByTopic, m.packet.topic);
}

/** 検証へ進まずに手放した説（理由別） */
function noteUnverified(state: SimulationWorldState, m: KnownMemory | undefined, reason: string): void {
  if (!m || m.checked || !heardBelief(m)) return;
  const tr = meterOf(state).trust;
  bump(tr.unverified, `${m.packet.topic}:${reason}${actedOn.has(m) ? ':acted' : ''}`);
}

/** もう一つの説を手放した（二説を持っていた期間を数える） */
function endAlt(state: SimulationWorldState, a: WorldAgent, t: BeliefTopic, reason: string): void {
  const alt = a.altMemories[t];
  if (!alt) return;
  noteUnverified(state, alt, reason);
  const tr = meterOf(state).trust;
  tr.twoHeldTicks += state.tick - alt.heardTick;
  tr.twoHeldEnded++;
  delete a.altMemories[t];
}

/** 同じ説を聞き直した：別の話し手からなら独立した裏付け、同じ話し手からなら反復（確信は上げない） */
function reinforce(state: SimulationWorldState, a: WorldAgent, old: KnownMemory, fresh: KnownMemory): void {
  const tr = meterOf(state).trust;
  if (fresh.via === 'witness') {
    // 噂の説を自分の目で確かめた（見直しなら、見た場所へ書き換わる）
    if (old.via !== 'witness') confirm(state, a, old, true);
    else tr.witnessRepeat++;
    old.via = 'witness';
    old.confidence = 1;
    old.packet = fresh.packet;
    old.fidelity = fresh.fidelity;
    old.heardTick = state.tick;
    return;
  } else if (fresh.src !== undefined && fresh.src !== old.src && !(old.backers ?? []).includes(fresh.src)) {
    old.support = (old.support ?? 0) + 1;
    old.confidence = Math.min(old.via === 'witness' ? 1 : CONF_HEARD_MAX, (old.confidence ?? old.fidelity) + SUPPORT_GAIN * (1 - (old.confidence ?? old.fidelity)) * (fresh.confidence ?? 0.5) * 2);
    old.backers = [...(old.backers ?? []), fresh.src].slice(-BACKERS_CAP);
    tr.independentSupport++;
  } else tr.sameSourceRepeat++;
  // 客観的な正確さは、より正確に聞き直せた時だけ上がる（従来どおり）
  if (fresh.fidelity > old.fidelity) {
    old.packet = fresh.packet;
    old.fidelity = fresh.fidelity;
  }
  old.heardTick = state.tick;
}

/** 残す二説を選ぶ点：確信＋目撃の重み−古さ */
function keepScore(state: SimulationWorldState, m: KnownMemory): number {
  const span = TOPIC_DEFINITIONS[m.packet.topic].memoryTicks;
  const age = Number.isFinite(span) ? (state.tick - m.packet.originTick) / span : 0;
  return (m.confidence ?? m.fidelity) + (m.via === 'witness' ? 0.2 : 0) - 0.3 * age;
}

/**
 * 脅威・鉱脈・作り方を受け取った（話し手への信頼が有効な時の remember）。書き換えたら true
 */
export function believe(
  state: SimulationWorldState,
  a: WorldAgent,
  packet: InformationPacket,
  fidelity: number,
  via: KnownMemory['via'],
  from?: HeardFrom
): boolean {
  const t = packet.topic as BeliefTopic;
  const tr = meterOf(state).trust;
  if (via === 'witness') tr.witnessed++;
  else if (from && via !== 'decomposer' && !['voice', 'finger_sign', 'resonance', 'bone_flute'].includes(via)) tr.fromRecord++;
  else tr.heard++;
  const fresh: KnownMemory = {
    packet,
    fidelity,
    heardTick: state.tick,
    via,
    src: from?.speaker,
    mediator: from?.mediator,
    clarity: from?.clarity ?? (via === 'witness' ? 1 : fidelity),
    confidence: initialConfidence(state, a, via, from, fidelity),
    support: 0,
    refute: 0,
    backers: from ? [from.speaker] : [],
  };
  let cur = a.knownMemories[t];
  if (cur && !live(state, cur)) {
    noteUnverified(state, cur, 'expired');
    delete a.knownMemories[t];
    cur = undefined;
  }
  if (a.altMemories[t] && !live(state, a.altMemories[t])) endAlt(state, a, t, 'expired');
  const alt = a.altMemories[t];
  const mediated = (outcome: string): void => {
    if (from?.mediator !== undefined) bump(tr.mediatedOutcome, `${t}:${outcome}`);
  };
  if (!cur) {
    mediated('held');
    noteNewHeard(state, fresh);
    a.knownMemories[t] = fresh;
    if (alt) reorder(state, a, t);
    return true;
  }
  if (sameStory(state, cur.packet, packet, via === 'witness')) {
    mediated('known');
    reinforce(state, a, cur, fresh);
    reorder(state, a, t);
    return true;
  }
  if (alt && sameStory(state, alt.packet, packet, via === 'witness')) {
    mediated('known');
    reinforce(state, a, alt, fresh);
    reorder(state, a, t);
    return true;
  }
  // 食い違う説：古い説を即座に捨てず、二説まで持つ
  if (!alt) {
    mediated('held');
    noteNewHeard(state, fresh);
    a.altMemories[t] = fresh;
    tr.secondHeld++;
    reorder(state, a, t);
    checkStoryCap(state, 2);
    return true;
  }
  // 三つ目の説：確信・古さ・目撃かどうかで二説を残す
  const three = [cur, alt, fresh].sort((p, q) => keepScore(state, q) - keepScore(state, p));
  const dropped = three[2];
  tr.thirdEvicted++;
  if (dropped === fresh) {
    mediated('evicted');
    return false;
  }
  mediated('held');
  noteNewHeard(state, fresh);
  if (dropped === alt) endAlt(state, a, t, 'evicted');
  else noteUnverified(state, dropped, 'evicted');
  a.knownMemories[t] = three[0];
  a.altMemories[t] = three[1];
  reorder(state, a, t);
  checkStoryCap(state, (a.knownMemories[t] ? 1 : 0) + (a.altMemories[t] ? 1 : 0));
  onMemoryDisplaced(state, a, dropped);
  return true;
}

/** 信頼を動かす（接触記憶にいない相手は数えるだけ。関係記憶は消さない） */
function moveTrust(state: SimulationWorldState, a: WorldAgent, id: number | undefined, ok: boolean, share: number, role: 'speaker' | 'mediator'): void {
  if (id === undefined || id === a.id) return;
  const tr = meterOf(state).trust;
  const c = a.contacts.find((x) => x.fromId === id);
  if (!c) {
    tr.noContact++;
    if (role === 'speaker') tr.speakerNoContact++;
    else tr.mediatorNoContact++;
    return;
  }
  const t = c.trust ?? TRUST_NEUTRAL;
  c.trust = clamp(ok ? t + TRUST_UP * share * (1 - t) : t - TRUST_DOWN * share * t, TRUST_MIN, TRUST_MAX);
  if (role === 'speaker') {
    if (ok) tr.speakerUp++;
    else tr.speakerDown++;
  } else if (ok) tr.mediatorUp++;
  else tr.mediatorDown++;
}

/** 一つの説の検証の結果を、その説と話し手・仲介者への信頼に返す */
function confirm(state: SimulationWorldState, a: WorldAgent | null, m: KnownMemory, ok: boolean): void {
  const tr = meterOf(state).trust;
  const topic = m.packet.topic;
  m.checked = true;
  bump(tr.verifiedByTopic, topic);
  if (m.mediator !== undefined && m.src !== undefined) {
    tr.mediatedVerified++;
    if (a && a.contacts.some((x) => x.fromId === m.mediator)) tr.mediatorContactAtCheck++;
    else tr.mediatorNoContactAtCheck++;
  }
  if (ok) {
    bump(tr.confirmed, topic);
    m.support = (m.support ?? 0) + 1;
    const c = m.confidence ?? m.fidelity;
    m.confidence = Math.min(1, c + CONFIRM_GAIN * (1 - c));
  } else {
    bump(tr.refuted, topic);
    m.refute = (m.refute ?? 0) + 1;
    m.confidence = (m.confidence ?? m.fidelity) * REFUTE_KEEP;
  }
  if (!a) return;
  moveTrust(state, a, m.src, ok, 1, 'speaker');
  moveTrust(state, a, m.mediator, ok, MEDIATOR_SHARE, 'mediator');
}

/**
 * 今信じている説を確かめた（鉱脈があった・なかった、脅威の場所、作り方の成否）。
 * 外れた説は確信が下がり、もう一つの説のほうが確かならそちらへ移る。確信が尽きた説は捨てる
 */
export function verifyBelief(state: SimulationWorldState, a: WorldAgent, t: BeliefTopic, ok: boolean): void {
  if (!mechanisms.trust) return;
  const m = a.knownMemories[t];
  if (!m || m.checked || m.via === 'witness') return;
  confirm(state, a, m, ok);
  if (ok) return;
  reorder(state, a, t);
  const cur = a.knownMemories[t];
  if (cur && (cur.confidence ?? cur.fidelity) < CONF_DROP) dropBelief(state, a, t);
  else {
    const alt = a.altMemories[t];
    if (alt && (alt.confidence ?? alt.fidelity) < CONF_DROP) {
      endAlt(state, a, t, 'refuted');
      meterOf(state).trust.dropped++;
    }
  }
}

/** 今信じている説を捨てる。もう一つの説があれば、そちらを信じる */
export function dropBelief(state: SimulationWorldState, a: WorldAgent, t: BeliefTopic, reason = 'dropped'): void {
  if (mechanisms.trust) noteUnverified(state, a.knownMemories[t], reason);
  delete a.knownMemories[t];
  if (!mechanisms.trust) return;
  meterOf(state).trust.dropped++;
  const alt = a.altMemories[t];
  if (!alt) return;
  // もう一つの説はそのまま信じ直す（手放したのではないので未検証には数えない）
  const tr = meterOf(state).trust;
  tr.twoHeldTicks += state.tick - alt.heardTick;
  tr.twoHeldEnded++;
  delete a.altMemories[t];
  if (live(state, alt)) {
    a.knownMemories[t] = alt;
    meterOf(state).trust.switched++;
  }
}

/**
 * 作り方を試す（自作の仕上げ）。目撃・自分の手で覚えた作り方は必ず成る。聞いた作り方は、客観的な正確さの分だけ成り、
 * 欠けていれば失敗する（世界の側の劣化）。結果は話し手への信頼に返る。機構が無効なら常に成る
 */
export function trialRecipe(state: SimulationWorldState, a: WorldAgent): boolean {
  if (!mechanisms.trust) return true;
  const m = a.knownMemories.recipe;
  if (!m || m.via === 'witness') return true;
  const tr = meterOf(state).trust;
  noteActed(state, m);
  tr.recipeTried++;
  const ok = hash01(a.id, state.tick) < m.fidelity;
  if (!ok) tr.recipeFailed++;
  verifyBelief(state, a, 'recipe', ok);
  return ok;
}

/**
 * 聞いた脅威の場所が見える所まで来た人が確かめる（CHECK_INTERVAL ごと、id の位相で）。
 * 噂の脅威が見える所にいれば裏付け、いなければ外れ
 */
export function processTrustChecks(state: SimulationWorldState): void {
  if (!mechanisms.trust) return;
  const see = infoDistance(state.scale, 'threatSee');
  for (const a of state.agents) {
    if ((state.tick + a.id) % CHECK_INTERVAL !== 0) continue;
    const m = a.knownMemories.threat;
    if (!m || m.checked || m.via === 'witness' || m.src === undefined) continue;
    if (!live(state, m)) continue;
    if (Math.hypot(a.x - m.packet.x, a.y - m.packet.y) > see) continue;
    // 裏付けは、噂の脅威をいま実際に知覚できた時だけ（ThreatPerception.threatSense：目＝threatSee × 見晴らし × 霧・遮蔽、耳＝音・振動）。
    // 知覚できなければ外れ（見えない脅威の今の位置では裏付けない）
    const th = state.threats.find((x) => x.id === m.packet.subject);
    const d = th ? Math.hypot(th.x - a.x, th.y - a.y) : Infinity;
    const perceived = !!th && threatSense(state, a, th, d).by !== null;
    noteTrustThreatCheck(state, perceived, d <= see);
    verifyBelief(state, a, 'threat', perceived);
  }
}

function hash01(a: number, b: number): number {
  let h = Math.imul(a ^ 0x2c1b3c6d, 0x9e3779b1) ^ Math.imul(b + 0x297a2d39, 0x85ebca6b);
  h ^= h >>> 15;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
