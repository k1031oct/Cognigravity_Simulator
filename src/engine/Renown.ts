/**
 * 出来事の大小と記憶、情報の大きさ（性質定義 2・10-1・11-2）
 *
 * 1. 出来事（topic 'event'）は大小（課題の範囲 scope：1 個人 / 2 家族・共同体 / 3 集落・街 / 4 国 / 5 世界）と影響期間を持つ。
 *    受け取った人が感じる大きさ＝範囲＋語られている人・物の情報の大きさ（log2(1 + 語る人の数 / RENOWN_UNIT)、最大3）。
 *    大きさが LONG_TERM_MAGNITUDE 以上なら長期の記憶、そうでなければ短期の記憶に残る。
 *    短期の記憶は影響期間が過ぎると消え、長期の記憶も長く思い出さなければ（聞き直す・語ることがなければ）薄れて消える。
 * 2. 会話では、その人の持つ記憶のうち大きいものほど語られる（InformationSituations）。比較は個人単位なので、
 *    大きな出来事を知らない人は小さな出来事を語る。
 * 3. 情報の大きさ（renown）：その人・物についての出来事を覚えている人の数（本人を除く）と、読める記録の数。
 *    見直しごとに数え、情報の大きさが閾値を超えて、見直し3回続けて自ら伸び続けたとき（語られるから、さらに語られる）、
 *    年代記が後から「偉人（物の偉人）」として記す（LegendChronicle）。システム側に偉人フラグは持たない。
 *    本人の力は変わらない。行いが大きな出来事として伝わることが偉人の力であり、失敗も同じく大きく伝わる。
 * 4. 目的の大きさ（ambition）：大きな出来事を長期記憶に多く持ち、発見を重ねた人ほど大きい（1〜5）。
 * 5. 物語が本人を追い越すと、周囲の期待が本人への押し付けになる：情報の大きい人が行いをしないでいると不満が溜まる。
 *
 * 乱数は使わない。
 */

import { perceivesPerson } from './InterpreterSense';
import { sightReach } from './space/Sight';
import { bumpInfoLearn } from './InfoLearnMeter';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type {
  CommChannel,
  DeedKind,
  EventMemory,
  EventSubject,
  InformationPacket,
  KnownMemory,
} from '../models/InformationTypes';
import { infoDistance } from '../data/informationChannels';
import { clamp } from '../utils/math';
import { newPacket, nearbyAgents } from './InformationPropagation';
import { onMemoryDisplaced } from './RecordedMedia';
import { crystallizeLegend, noteForgotten } from './LegendChronicle';
import { deathPlaceForgetFactor, noteForgottenAfterDeath } from './DecomposerEngine';
import { homeland, homelandX } from '../models/Geography';

/* ─────────────────────────── 定数 ─────────────────────────── */

/** この大きさ以上の出来事は長期の記憶に残る */
export const LONG_TERM_MAGNITUDE = 3;
const MAX_LONG_MEMORIES = 8;
const MAX_SHORT_MEMORIES = 4;
/** 範囲ごとの影響期間（ティック）。短期の記憶はこの間だけ残る */
const SPAN_BY_SCOPE = [0, 24, 72, 160, 320, 640];
/** 長期の記憶でも、これだけ思い出さなければ薄れて消える（大きさに比例して長く残る） */
const FORGET_TICKS = 600;
/** 情報の大きさの単位（語る人がこの数だけ増えるごとに、出来事の大きさが1上乗せされる手前） */
const RENOWN_UNIT = 4;
const MAX_AMPLIFICATION = 3;
/** 記録1つが語る人何人分にあたるか */
const RECORD_WEIGHT = 2;
export const RENOWN_REVIEW_TICKS = 20;
/** 結晶の閾値：語り継ぐ人の数がこの数か、世界の住人の20%のうち大きいほう */
const CRYSTAL_MIN = 10;
const CRYSTAL_SHARE = 0.2;
/** 結晶とみなす自ら伸び続ける見直しの回数 */
const CRYSTAL_GROWTH_REVIEWS = 3;
/** 物語が本人を追い越すまでの、行いのない期間（ティック） */
const EXPECTATION_IDLE_TICKS = 200;

/* ─────────────────────────── 型 ─────────────────────────── */

export interface RenownEntry {
  kind: EventSubject['kind'];
  id: number;
  /** 今の情報の大きさ（語る人の数＋記録） */
  value: number;
  /** 直近の見直しごとの値 */
  history: number[];
  peak: number;
  /** 年代記に記された項目の id（結晶したら） */
  chronicleId: string | null;
}

export interface RenownStats {
  deeds: number;
  crystallized: number;
  objectsCrystallized: number;
  forgotten: number;
  lastLogTick: number;
}

export function createRenownStats(): RenownStats {
  return { deeds: 0, crystallized: 0, objectsCrystallized: 0, forgotten: 0, lastLogTick: -9999 };
}

export const subjectKey = (s: EventSubject): string => `${s.kind === 'person' ? 'p' : 'o'}${s.id}`;

/* ─────────────────────────── 大きさ ─────────────────────────── */

/** 人・物の今の情報の大きさ */
export function renownOf(state: SimulationWorldState, s: EventSubject): number {
  return state.renown[subjectKey(s)]?.value ?? 0;
}

/** 結晶の閾値（いまの世界で） */
export function crystalThreshold(state: SimulationWorldState): number {
  return Math.max(CRYSTAL_MIN, state.agents.length * CRYSTAL_SHARE);
}

/** 受け取る人が感じる出来事の大きさ（範囲＋語られている人・物の情報の大きさ） */
export function perceivedMagnitude(state: SimulationWorldState, p: InformationPacket): number {
  let amp = 0;
  for (const s of p.about ?? []) amp = Math.max(amp, Math.log2(1 + renownOf(state, s) / RENOWN_UNIT));
  return (p.scope ?? 1) + Math.min(MAX_AMPLIFICATION, amp);
}

/** 出来事が語っている人の中に a がいるか */
const isAbout = (p: InformationPacket, kind: EventSubject['kind'], id: number): boolean =>
  (p.about ?? []).some((s) => s.kind === kind && s.id === id);

/* ─────────────────────────── 記憶 ─────────────────────────── */

/**
 * 出来事を覚える。同じ出来事をすでに覚えていれば思い出し直す（正確なほうを残す）。新しく覚えたら true。
 * 長期・短期それぞれの上限を超えたら、小さく古いものから押し出す（押し出された長期の記憶は記録に残すことがある）
 */
export function rememberEvent(
  state: SimulationWorldState,
  a: WorldAgent,
  packet: InformationPacket,
  fidelity: number,
  via: KnownMemory['via']
): boolean {
  const held = a.eventMemories.find((m) => m.packet.rootId === packet.rootId);
  if (held) {
    held.refreshedTick = state.tick;
    if (fidelity > held.fidelity) {
      held.fidelity = fidelity;
      held.packet = packet;
    }
    return false;
  }
  const magnitude = perceivedMagnitude(state, packet);
  const lasting = magnitude >= LONG_TERM_MAGNITUDE;
  const mem: EventMemory = { packet, fidelity, heardTick: state.tick, via, magnitude, lasting, refreshedTick: state.tick };
  a.eventMemories.push(mem);
  const same = a.eventMemories.filter((m) => m.lasting === lasting);
  const cap = lasting ? MAX_LONG_MEMORIES : MAX_SHORT_MEMORIES;
  if (same.length > cap) {
    let weakest = same[0];
    for (const m of same) {
      if (m.magnitude * m.fidelity < weakest.magnitude * weakest.fidelity || (m.magnitude * m.fidelity === weakest.magnitude * weakest.fidelity && m.refreshedTick < weakest.refreshedTick)) weakest = m;
    }
    a.eventMemories.splice(a.eventMemories.indexOf(weakest), 1);
    if (lasting && weakest !== mem) onMemoryDisplaced(state, a, weakest);
  }
  return a.eventMemories.includes(mem);
}

/** 記憶がまだ残っているか（短期は影響期間、長期は思い出さなかった期間で薄れる） */
function stillRemembered(state: SimulationWorldState, m: EventMemory): boolean {
  if (!m.lasting) return state.tick - m.packet.originTick <= (m.packet.span ?? SPAN_BY_SCOPE[1]);
  // 語られている死者が山で死んだなら長く、海で死んだなら早く忘れられる（分解者層の情報の保持）
  return state.tick - m.refreshedTick <= FORGET_TICKS * (m.magnitude / LONG_TERM_MAGNITUDE) * deathPlaceForgetFactor(state, m.packet);
}

/** いちばん語りたい出来事の記憶（大きく正確なもの） */
export function eventToShare(state: SimulationWorldState, a: WorldAgent): EventMemory | null {
  let best: EventMemory | null = null;
  for (const m of a.eventMemories) {
    if (m.fidelity < 0.3 || !stillRemembered(state, m)) continue;
    if (!best || m.magnitude * m.fidelity > best.magnitude * best.fidelity) best = m;
  }
  return best;
}

/** 会話で語ったら、語った本人も思い出し直す */
export function noteToldEvent(state: SimulationWorldState, m: EventMemory): void {
  m.refreshedTick = state.tick;
}

/* ─────────────────────────── 行い ─────────────────────────── */

export interface DeedOptions {
  x?: number;
  y?: number;
  /** 語られる人・物（省略時は行いの主。持ち物があれば物も語られる） */
  about?: EventSubject[];
  /** 行いの主の他に語られる人 */
  alsoAbout?: EventSubject[];
  channel?: CommChannel;
}

/**
 * 人の行い・起きたことを出来事として世界に出す。行いの主とその場で見ていた人が覚え、そこから会話で広まる。
 * 行いの主の持ち物は行いとともに語られ、持ち主は物の情報の大きさを借りる（物→人の経路）
 */
export function reportDeed(
  state: SimulationWorldState,
  actor: WorldAgent | null,
  deed: DeedKind,
  scope: number,
  text: string,
  opts: DeedOptions = {}
): InformationPacket {
  const x = opts.x ?? actor?.x ?? homelandX(0.5);
  const y = opts.y ?? actor?.y ?? homeland().y + 0.5;
  const about: EventSubject[] = opts.about ? [...opts.about] : actor ? [{ kind: 'person', id: actor.id }] : [];
  if (!opts.about && actor && actor.heldObjectId !== null) about.push({ kind: 'object', id: actor.heldObjectId });
  for (const s of opts.alsoAbout ?? []) if (!about.some((t) => t.kind === s.kind && t.id === s.id)) about.push(s);
  const packet = newPacket(state, 'event', actor?.id ?? 0, x, y, text, actor?.id ?? 0);
  packet.scope = clamp(Math.round(scope), 1, 5);
  packet.span = SPAN_BY_SCOPE[packet.scope];
  packet.about = about;
  packet.deed = deed;
  if (actor) packet.tone = [...actor.w];
  state.renownStats.deeds++;
  if (actor) {
    actor.lastDeedTick = state.tick;
    rememberEvent(state, actor, packet, 1, 'witness');
  }
  // その場で見届けた人だけが目撃として覚える（2026-12-20 その11）：行い手がいれば行い手を、いなければその場所を、
  // いま知覚している人（既存の人の視界 sightReach 'person'。霧で縮み、遮られれば耳だけ）。deedSee の内にいるだけでは覚えない
  const r = infoDistance(state.scale, 'deedSee');
  for (const o of nearbyAgents(state, x, y, r)) {
    if (o === actor) continue;
    if (Math.abs(o.x - x) > r || Math.abs(o.y - y) > r) continue;
    const d = Math.hypot(o.x - x, o.y - y);
    if (d > r) continue;
    const seen = actor ? perceivesPerson(state, o, actor) : d <= sightReach(state, o, 'person', x, y);
    if (!seen) {
      bumpInfoLearn(state, '行いの語られ方:その場にいたが見届けていない（目撃にならない。延べ）');
      continue;
    }
    bumpInfoLearn(state, '行いの語られ方:その場で見届けた人が目撃として覚えた（延べ）');
    rememberEvent(state, o, packet, 1, 'witness');
  }
  return packet;
}

/* ─────────────────────────── 見直し ─────────────────────────── */

/** 毎ティック呼ぶ。見直しの間隔で記憶を薄れさせ、情報の大きさを数え、結晶と忘却を年代記に記す */
export function processRenown(state: SimulationWorldState): void {
  if (state.tick % RENOWN_REVIEW_TICKS !== 7) return;
  reportDiscoveries(state);
  const counts = new Map<string, number>();
  const origins = new Map<string, EventMemory>();
  for (const a of state.agents) {
    if (a.eventMemories.length === 0) {
      a.ambition = 1 + Math.min(1, a.scaleCharge / 40);
      continue;
    }
    a.eventMemories = a.eventMemories.filter((m) => stillRemembered(state, m));
    const seen = new Set<string>();
    let lastingWeight = 0;
    for (const m of a.eventMemories) {
      if (m.lasting) lastingWeight += m.magnitude - 2;
      // 情報の大きさは語り継がれている（長期の記憶に残った）出来事だけで数える。噂話（短期の記憶）はすぐ消える
      if (m.fidelity < 0.3 || !m.lasting) continue;
      for (const s of m.packet.about ?? []) {
        if (s.kind === 'person' && s.id === a.id) continue;
        const key = subjectKey(s);
        if (seen.has(key)) continue;
        seen.add(key);
        counts.set(key, (counts.get(key) ?? 0) + 1);
        const o = origins.get(key);
        if (!o || m.packet.originTick < o.packet.originTick) origins.set(key, m);
      }
    }
    a.ambition = clamp(1 + Math.min(3, lastingWeight / 3) + Math.min(1, a.scaleCharge / 40), 1, 5);
  }
  for (const r of state.infoRecords) {
    if (r.legibility < 0.25) continue;
    for (const s of r.packet.about ?? []) {
      const key = subjectKey(s);
      counts.set(key, (counts.get(key) ?? 0) + RECORD_WEIGHT);
    }
  }

  const threshold = crystalThreshold(state);
  const byId = new Map(state.agents.map((a) => [a.id, a]));
  for (const key of counts.keys()) {
    if (!state.renown[key]) {
      const kind = key[0] === 'p' ? 'person' : 'object';
      state.renown[key] = { kind, id: Number(key.slice(1)), value: 0, history: [], peak: 0, chronicleId: null };
    }
  }
  for (const key of Object.keys(state.renown)) {
    const e = state.renown[key];
    e.value = counts.get(key) ?? 0;
    e.peak = Math.max(e.peak, e.value);
    e.history.push(e.value);
    if (e.history.length > CRYSTAL_GROWTH_REVIEWS + 1) e.history.shift();
    if (!e.chronicleId && e.value >= threshold && isSelfSustaining(e.history)) {
      const origin = origins.get(key);
      if (origin) e.chronicleId = crystallizeLegend(state, e, origin, byId);
    }
    if (e.value === 0) {
      if (e.chronicleId) noteForgotten(state, e);
      if (e.kind === 'person') noteForgottenAfterDeath(state, e.id);
      delete state.renown[key];
    }
  }

  // 物語が本人を追い越す：情報の大きい人が行いをしないでいると、周囲の期待が押し付けとなり不満が溜まる
  for (const e of Object.values(state.renown)) {
    if (e.kind !== 'person' || e.value < threshold) continue;
    const a = byId.get(e.id);
    if (!a || state.tick - a.lastDeedTick < EXPECTATION_IDLE_TICKS) continue;
    a.grievance = Math.min(100, a.grievance + 0.5 * Math.log2(1 + e.value / threshold));
  }
}

/** 発見（越境の蓄積の増分）が一定に達した人は、その発見を出来事として周りに見せる。大きな発見ほど遠くまで語られる */
const DISCOVERY_MIN = 5;
function reportDiscoveries(state: SimulationWorldState): void {
  for (const a of state.agents.slice()) {
    const d = a.unspokenDiscovery;
    if (d < DISCOVERY_MIN) continue;
    a.unspokenDiscovery = 0;
    const scope = d >= 40 ? 4 : d >= 20 ? 3 : d >= 10 ? 2 : 1;
    reportDeed(state, a, 'discovery', scope, `#${a.id}が境の向こうに何かを見つけた`);
  }
}

/** 語られるから、さらに語られる：直近の見直しで値が伸び続けている */
function isSelfSustaining(history: number[]): boolean {
  if (history.length < CRYSTAL_GROWTH_REVIEWS + 1) return false;
  for (let i = 1; i < history.length; i++) if (history[i] <= history[i - 1]) return false;
  return true;
}

/** a についての出来事を覚えている人の数（今の見直しの値） */
export function personRenown(state: SimulationWorldState, a: WorldAgent): number {
  return renownOf(state, { kind: 'person', id: a.id });
}

/** その人の記憶の中に、この人・物についての出来事があるか（物の物語に触れているか） */
/** 本人が覚えている出来事（knowsStoryOf と同じ fidelity の扱い）が語っている人の id（重複なし、記憶の順） */
export function rememberedPersonIds(a: WorldAgent): number[] {
  const out: number[] = [];
  for (const m of a.eventMemories) {
    if (m.fidelity < 0.3) continue;
    for (const s of m.packet.about ?? []) if (s.kind === 'person' && !out.includes(s.id)) out.push(s.id);
  }
  return out;
}

/**
 * 本人が覚えている、id の人が行い手として語られる deed の出来事のうち、いちばん大きく感じたもの（knowsStoryOf と同じ fidelity の扱い）。
 * 他人の内側（技能・習熟）ではなく、本人が見た・聞いた行いの記憶で人を見分ける（2026-12-20 その11）
 */
export function rememberedDeedBy(a: WorldAgent, id: number, deed: DeedKind): EventMemory | null {
  let best: EventMemory | null = null;
  for (const m of a.eventMemories) {
    if (m.fidelity < 0.3 || m.packet.deed !== deed || m.packet.subject !== id) continue;
    if (!best || m.magnitude > best.magnitude) best = m;
  }
  return best;
}

export function knowsStoryOf(a: WorldAgent, kind: EventSubject['kind'], id: number): EventMemory | null {
  for (const m of a.eventMemories) if (m.fidelity >= 0.3 && isAbout(m.packet, kind, id)) return m;
  return null;
}
