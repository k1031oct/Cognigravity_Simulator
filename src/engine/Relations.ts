/**
 * 関係値の正の入口と W の非対称な関係（docs/necessities-commerce-spec-2026-12-11.md 4章）
 *
 * 乱数は使わない。
 *  - 会話で聞いた側・記録で読んだ側は、送り手ごとの記憶（ContactMemory）に、受けた時の近似率 S と非対称の重みを残す
 *  - 非対称の重み：受け手の各軸 × 重み行列 × 送り手の各軸の総和（同じ軸どうしは0）。負の軸どうしでは符号が反転する
 *      W1 能力第一 : W3 に−・W4 に＋　　W2 権力第一 : W1 に＋・W4 に−
 *      W3 財力第一 : W2 に＋・W4 に−　　W4 継承第一 : W1 に＋・W3 に＋
 *  - 個体どうしの関係は、その人についての記憶の集計：重み × 記憶の強さ × 話し手への信頼（S は掛けない。2026-12-14 第1段階の追加指示）。聞き直せば強まり、思い出さなければ薄れ、
 *    器（8人分）から押し出されれば消える。亡くなった人の記憶も、記録で読み直される間は残る
 *  - W の寄りも同じ重みで決まる：正なら送り手へ寄り、負なら離れる。接近（近似率の高いペアが近づく）とは別系統
 *  - 領域どうしの関係へは、住人が相手の領域の住人について持つ記憶の集計を下から積む（協定の発生条件にはしない）
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { CONTACT_STRENGTH_CAP, type ContactMemory, type SeenPending } from '../models/RelationTypes';
import type { CognitionVector } from '../models/types';
import { calcAffinity, clamp } from '../utils/math';
import { wForce } from './WForces';
import { noteCausal } from './EmergenceMeter';
import { moveGuess, type WCue } from './WInference';
import { noteWI } from './WInferenceMeter';
import { noteW4Input } from './Upbringing';
import { notePendingCleared, notePerceivedWrite, spOf } from './CopresenceMeter';

/** 受け手（行）× 送り手（列）の重み */
export const ASYMMETRIC_W: readonly (readonly number[])[] = [
  [0, 0, -1, 1],
  [1, 0, 0, -1],
  [0, 1, 0, -1],
  [1, 0, 1, 0],
];

/** 記憶の器（送り手の人数） */
const CAPACITY = 8;
/** 記憶の強さの上限と、思い出さない間に薄れる速さ（短期の記憶と同じ尺：約 600tick で 1/e） */
const STRENGTH_CAP = CONTACT_STRENGTH_CAP;
const FADE_TICKS = 600;
const FADE_FLOOR = 0.05;
/** 一度の接触で W が寄る・離れる速さ */
const CONTACT_W_RATE = 0.004;

/** 非対称の重み（−1〜1）：受け手 r の各軸 × 重み × 送り手 s の各軸の総和を2で割って丸める */
export function asymmetricInfluence(r: CognitionVector, s: CognitionVector): number {
  let sum = 0;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) sum += r[i] * ASYMMETRIC_W[i][j] * s[j];
  return clamp(sum / 2, -1, 1);
}

const contactsOf = (a: WorldAgent): ContactMemory[] => a.contacts;

/** 記憶の強さを今の時点に薄めて読む（器の外の積み SeenPending も同じ規則で薄める） */
function liveStrength(state: SimulationWorldState, c: { strength: number; refreshed: number }): number {
  return c.strength * Math.exp(-(state.tick - c.refreshed) / FADE_TICKS);
}

/** placeContact の結果：書いた記憶、新しく器に入れたか、器から押し出された記憶（無ければ null。書いた記憶自身のこともある） */
interface Placed {
  c: ContactMemory;
  fresh: boolean;
  evicted: ContactMemory | null;
}

/**
 * 器の既存の規則で、id の人の記憶を一回書く（会話・記録・知覚した居合わせで共通）。
 * あれば今の強さに add を積んで上限で止め、受け取った時刻と受け取り方を書き換える。なければ add の強さで新しく入れ、
 * 器（8人分）を超えたら、いちばん薄れた記憶を押し出す（入れたばかりの記憶がいちばん薄ければ、それが押し出される）
 */
function placeContact(state: SimulationWorldState, list: ContactMemory[], id: number, add: number, via: ContactMemory['via']): Placed {
  let c = list.find((x) => x.fromId === id);
  if (c) {
    c.strength = Math.min(STRENGTH_CAP, liveStrength(state, c) + add);
    c.refreshed = state.tick;
    c.via = via;
    return { c, fresh: false, evicted: null };
  }
  c = { fromId: id, s: 0.5, pull: 0, push: 0, influence: 0, strength: add, refreshed: state.tick, via };
  list.push(c);
  let evicted: ContactMemory | null = null;
  if (list.length > CAPACITY) {
    // 器から押し出されるのは、いちばん薄れた記憶
    let weakest = 0;
    for (let i = 1; i < list.length; i++) if (liveStrength(state, list[i]) < liveStrength(state, list[weakest])) weakest = i;
    evicted = list.splice(weakest, 1)[0];
    state.relationStats.evicted++;
  }
  return { c, fresh: true, evicted };
}

/**
 * 会話・記録で sender から受け取った。2026-12-20（設計判断項目4。WInference）から、送り手の本物の W は受け取らない：
 * cue＝本人が見聞きした言動の手がかり（無ければ null）。本人が送り手を知覚していた（perceived）時だけ、cue で本人の推量（guessW）を動かす。
 * S・引力斥力・非対称の重み・W の寄りは、本人の推量から計算する。推量が無ければ既定（重み0・引力斥力0・W は寄らない）
 */
export function noteContact(
  state: SimulationWorldState,
  listener: WorldAgent,
  senderId: number,
  cue: WCue | null,
  via: 'talk' | 'record',
  alive: boolean,
  clarity = 1,
  perceived = true
): void {
  // clarity：言葉の理解度（三言語。通じにくい相手から受けた記憶ほど弱く残り、W も動きにくい）
  if (senderId === listener.id || senderId < 0) return;
  const rs = state.relationStats;
  const placed = placeContact(state, contactsOf(listener), senderId, clarity, via);
  const c = placed.c;
  // 器に入った（載った）相手の器の外の積みは、その時点で解消する（二重に効かせない。2026-12-21 ユーザー判断）
  if (placed.evicted !== c && dropPending(listener, senderId)) notePendingCleared(state, listener, via);
  // 本人が見聞きした手がかりで推量を動かす（知覚していなければ動かさない）
  if (cue) {
    if (perceived) moveGuess(state, listener, c, cue, clarity, true);
    else noteWI(state, `${via === 'talk' ? '語り' : '記録'}:手がかりはあるが本人が送り手を知覚していない（推量は動かない）`);
  }
  const g = c.guessW;
  if (!g) {
    // 推量なし：W 由来の効果は掛けない（近似率は中立 0.5、重み・引力・斥力は 0。W は寄らない）
    c.s = 0.5;
    c.pull = 0;
    c.push = 0;
    c.influence = 0;
    noteWI(state, `接触:推量なしで既定（重み0・Wは寄らない）:${via}`);
  } else {
    const f = wForce(listener.w, g);
    c.s = calcAffinity(listener.w, g);
    c.pull = f.pull;
    c.push = f.push;
    c.influence = asymmetricInfluence(listener.w, g);
    noteWI(state, `接触:推量を使った:${via}`);
  }
  const influence = c.influence;
  const contrib = influence * clarity;
  if (via === 'talk') {
    rs.talk++;
    if (contrib >= 0) rs.talkGain += contrib;
    else rs.talkLoss -= contrib;
  } else {
    rs.record++;
    if (contrib >= 0) rs.recordGain += contrib;
    else rs.recordLoss -= contrib;
  }
  if (influence >= 0) rs.positive++;
  else rs.negative++;
  if (!alive) rs.fromDead++;
  // W の寄り：正なら本人の推量する送り手の W へ寄り、負なら離れる（推量なしなら重み0で寄らない）
  const k = CONTACT_W_RATE * influence * clarity;
  let moved = 0;
  const w4Before = listener.w[3];
  if (g) {
    for (let i = 0; i < 4; i++) {
      const before = listener.w[i];
      listener.w[i] = clamp(listener.w[i] + (g[i] - listener.w[i]) * k, -1, 1);
      moved += Math.abs(listener.w[i] - before);
    }
  }
  // 出生した子の w4 の蓄積（測定のみ。Upbringing）
  if (listener.upbringing) noteW4Input(state, listener, w4Before, via === 'talk' ? '聞き取れた会話（接触記憶）' : '読んだ記録（接触記憶）', senderId, via === 'talk' ? perceived : null);
  if (influence >= 0) rs.wToward += moved;
  else rs.wAway += moved;
  // 接触ごとの W の動き（測定器のみ）
  noteCausal(state, influence >= 0 ? 'w:接触で寄った' : 'w:接触で離れた');
  noteCausal(state, influence >= 0 ? 'w:寄った量' : 'w:離れた量', moved);
}

/**
 * 知覚した居合わせの一回の書き込みの強さ。既存の経路で記録される一回の最小の強さ（会話・記録で「聞き取れた／読めた」と認める
 * 最小の受け取り UNDERSTAND_FIDELITY 0.3 で書かれる記憶の強さ）と同じ大きさに置く。言葉を介さず姿だけを捉えた一回は、
 * 言葉で受け取った一回より強くはしない。器の上限（3）・薄れ（600 Tick で 1/e）・押し出しは会話・記録と同じ規則
 * （2026-12-21 ユーザー判断。言葉の理解はこの経路の条件にしない）
 */
export const PERCEIVED_PRESENCE_STRENGTH = 0.3;

/**
 * 本人 a が、いま知覚している居合わせの相手 o を、本人の接触の記憶に書く（2026-12-21 ユーザー判断）。
 * 呼ぶ側（AgentInteraction）が、伴侶形成の蓄積と同じ距離（影響圏の内かつ 0.085k の内）で、本人が o を知覚している
 * （InterpreterSense.perceivesPerson）ことを確かめた時だけ呼ぶ。世界の側から一括では書かない。
 * 推量（guessW）は動かさない（推量は会話・記録の手がかりと、見た行い WInference.seeDeed で動く）。W も寄せない（W の伝播は別系統）。
 * S・引力斥力・非対称の重みは、会話・記録と同じく本人の推量から読み直す（推量なしなら既定：0.5・0・0・0）
 */
export function notePerceivedPresence(state: SimulationWorldState, a: WorldAgent, o: WorldAgent): void {
  if (o.id === a.id) return;
  const list = contactsOf(a);
  // 器の外の積み（2026-12-21 ユーザー判断。停止報告 44859f8 の判断1）：相手が器に載っていなければ、器の外に本人ごと・相手ごとの積みを持ち、
  // 居合わせが続く Tick ごとに一回の強さ（0.3）ずつ積む（上限は器の上限 3）。器へはその積んだ強さ（＝0.3 × 続いた Tick 数）で入れる。
  // 途切れた後は接触の記憶と同じ規則（liveStrength。600 Tick で 1/e）で薄れた値から積み直す。載っていれば器の既存の規則（placeContact）だけ
  let pend: SeenPending | null = null;
  let add = PERCEIVED_PRESENCE_STRENGTH;
  if (!list.some((x) => x.fromId === o.id)) {
    pend = a.seenPending.find((x) => x.fromId === o.id) ?? null;
    if (!pend) {
      pend = { fromId: o.id, strength: PERCEIVED_PRESENCE_STRENGTH, refreshed: state.tick };
      a.seenPending.push(pend);
    } else if (pend.refreshed !== state.tick) {
      // 前の Tick から続いていれば薄れさせずに積む（0.3 × 続いた Tick 数）。途切れていれば薄れた値に積む
      const base = pend.refreshed === state.tick - 1 ? pend.strength : liveStrength(state, pend);
      pend.strength = Math.min(STRENGTH_CAP, base + PERCEIVED_PRESENCE_STRENGTH);
      pend.refreshed = state.tick;
    }
    add = pend.strength;
  }
  const r = placeContact(state, list, o.id, add, 'seen');
  const c = r.c;
  // 器に入った（その場で押し出されなかった）なら、器の外の積みは解消する。押し出されたら積みは器の外に残る
  const entered = pend !== null && r.evicted !== c;
  if (entered) dropPending(a, o.id);
  const g = c.guessW;
  if (!g) {
    c.s = 0.5;
    c.pull = 0;
    c.push = 0;
    c.influence = 0;
  } else {
    const f = wForce(a.w, g);
    c.s = calcAffinity(a.w, g);
    c.pull = f.pull;
    c.push = f.push;
    c.influence = asymmetricInfluence(a.w, g);
  }
  let ev: { via: string; guess: boolean; species: string; self: boolean } | null = null;
  if (r.evicted) {
    const e = r.evicted;
    const who = e === c ? o : state.agents.find((x) => x.id === e.fromId);
    ev = { via: e.via, guess: !!e.guessW, species: who ? spOf(who) : '亡くなった人', self: e === c };
  }
  notePerceivedWrite(state, a, o, r.fresh, ev, pend ? { strength: add, entered } : null);
}

/** 本人 a の器の外の積みから、相手 id の分を消す（器に入った時点。消したら true） */
function dropPending(a: WorldAgent, id: number): boolean {
  const pl = a.seenPending;
  const i = pl.findIndex((x) => x.fromId === id);
  if (i < 0) return false;
  pl.splice(i, 1);
  return true;
}

/** 記憶1件の関係値の重み：非対称の重み × 薄れた強さ × 話し手への信頼（中立0.5で1倍）。S は掛けない */
function contactWeight(state: SimulationWorldState, c: ContactMemory): number {
  return (c.influence * liveStrength(state, c) * (0.5 + (c.trust ?? 0.5))) / STRENGTH_CAP;
}

/** a から見た相手 id への関係値（記憶の集計：S × 重み × 薄れた強さ。−1〜1） */
export function relationTo(state: SimulationWorldState, a: WorldAgent, id: number): number {
  const c = a.contacts?.find((x) => x.fromId === id);
  if (!c) return 0;
  return clamp(contactWeight(state, c) * 3, -1, 1);
}

/** a が ids の人々について持つ関係の総和（領域どうしの関係を下から積むのに使う） */
export function relationToward(state: SimulationWorldState, a: WorldAgent, ids: ReadonlySet<number>): number {
  let sum = 0;
  for (const c of a.contacts ?? []) if (ids.has(c.fromId)) sum += contactWeight(state, c);
  return sum;
}

/** 薄れきった記憶を捨てる（見直しのついでに。id の位相で間引く） */
export function pruneContacts(state: SimulationWorldState): void {
  if (state.tick % 20 !== 9) return;
  for (const a of state.agents) {
    const list = a.contacts;
    if (!list || list.length === 0) continue;
    const kept = list.filter((c) => liveStrength(state, c) >= FADE_FLOOR);
    if (kept.length !== list.length) {
      state.relationStats.faded += list.length - kept.length;
      a.contacts = kept;
    }
  }
  // 器の外の積みも、接触の記憶と同じ薄れの下限で消す（新しい薄れの値は作らない。2026-12-21 ユーザー判断）
  for (const a of state.agents) {
    const pl = a.seenPending;
    if (pl.length === 0) continue;
    const kept = pl.filter((x) => liveStrength(state, x) >= FADE_FLOOR);
    if (kept.length !== pl.length) a.seenPending = kept;
  }
}

/**
 * 領域どうしの関係へ下から積む量：A の住人が B の住人について持つ関係と、その逆の平均（住人1人あたり）
 */
export function memoryDrift(state: SimulationWorldState, aResidents: readonly WorldAgent[], bResidents: readonly WorldAgent[]): number {
  if (aResidents.length === 0 || bResidents.length === 0) return 0;
  const aIds = new Set(aResidents.map((x) => x.id));
  const bIds = new Set(bResidents.map((x) => x.id));
  let ab = 0;
  for (const x of aResidents) ab += relationToward(state, x, bIds);
  let ba = 0;
  for (const y of bResidents) ba += relationToward(state, y, aIds);
  return (ab / aResidents.length + ba / bResidents.length) / 2;
}
