/**
 * 疎な制度予期（docs/emergence-measurement-trust-returns-expectation-spec-2026-12-14.md 4章）
 *
 * 制度をシステム側の選定だけで終わらせず、住民が「誰がその役を担うか」「従わなければ咎められるか」を覚える。
 * - 予期は参加・目撃で触れた担い手についてだけ持つ（1人最大12件。古く弱い予期から押し出す）。全住民×全制度の表は作らない
 * - 薄れは読む時に計算する（毎ティックの減衰走査はしない）
 * - 通訳：仲介が成った時に双方と目撃者の予期が強まり、次に言葉が通じない時は、近くの候補の中で知っている担い手を先に選ぶ。
 *   知っている担い手が届かない所にいても呼び寄せない（届かなかった件数だけを数える）。通訳の成立条件そのものは緩めない
 * - 裁き：裁き手の候補は、争う人々の持つ裁きの予期を先に読む。予期がまだない時だけ W による候補選定を最初の試行として使う。
 *   一人の裁き手に世界全体の権限は与えず、領域の住人の中で閉じる
 * - 免許：守るかは W だけでなく、その組織への正当性と制裁予期を読む。組織が消えた・長が替わった・咎めが起きなければ薄れる
 *
 * 治療・民兵は今回つながない（民兵は測定器で数えるだけ）。乱数は使わない。
 * 制度論の考え方（担い手への予期と正当性）を参照した独自実装で、他者のコード・数値は使っていない。
 */

import { perceivesPerson } from './InterpreterSense';
import { nearbyAgents } from './InformationPropagation';
import { noteExpectationCopresence, noteLicenseMembership } from './CopresenceMeter';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { EXPECTATION_CAP, type ExpectRole, type InstitutionExpectation } from '../models/ExpectationTypes';
import { clamp } from '../utils/math';
import { mechanisms } from './Mechanisms';
import { bump, meterOf } from './EmergenceMeter';

/** 予期が薄れる時定数（ティック） */
const FADE_TICKS = 900;
/** 利用した・目撃した時の強まり */
const USE_GAIN = 0.35;
const WATCH_GAIN = 0.15;
/** 目撃者として数える近くの人の数 */
export const WITNESS_CAP = 4;

export interface Holder {
  kind: 'person' | 'org';
  id: number;
  leaderId?: number;
  x: number;
  y: number;
  territoryId: number | null;
}

/** いまの強さ（薄れを読む時に計算する） */
export function liveStrength(state: SimulationWorldState, e: InstitutionExpectation): number {
  return e.strength * Math.exp(-(state.tick - e.seenTick) / FADE_TICKS);
}

/** その担い手についての予期（なければ undefined） */
export function expectationOf(a: WorldAgent, role: ExpectRole, kind: 'person' | 'org', id: number): InstitutionExpectation | undefined {
  return a.expectations.find((e) => e.role === role && e.holderKind === kind && e.holderId === id);
}

/** 生きている個体の id 引き（ティックごとに一度だけ作る） */
const aliveCache = new WeakMap<SimulationWorldState, { tick: number; ids: Map<number, WorldAgent> }>();
export function aliveById(state: SimulationWorldState): Map<number, WorldAgent> {
  let c = aliveCache.get(state);
  if (!c || c.tick !== state.tick || c.ids.size === 0) {
    c = { tick: state.tick, ids: new Map(state.agents.map((x) => [x.id, x])) };
    aliveCache.set(state, c);
  }
  return c.ids;
}

/** 担い手のいなくなった予期を捨てる（触れた時だけ） */
function sweepGone(state: SimulationWorldState, a: WorldAgent): void {
  const ex = meterOf(state).expectation;
  const alive = aliveById(state);
  for (let i = a.expectations.length - 1; i >= 0; i--) {
    const e = a.expectations[i];
    const gone = e.holderKind === 'person' ? !alive.has(e.holderId) : !state.organizations.some((o) => o.id === e.holderId);
    if (!gone) continue;
    a.expectations.splice(i, 1);
    bump(ex.holderGone, e.role);
    if (e.holderKind === 'org') ex.orgGone++;
  }
}

/**
 * 予期を書き込む（利用・目撃）。legit・sanction は正当性・制裁予期の動き（−1〜1 の差分）
 */
export function noteExpectation(
  state: SimulationWorldState,
  a: WorldAgent,
  role: ExpectRole,
  holder: Holder,
  how: 'used' | 'watched',
  legit = 0,
  sanction = 0
): void {
  if (!mechanisms.expectation || a.id === holder.id && holder.kind === 'person') return;
  const ex = meterOf(state).expectation;
  sweepGone(state, a);
  let e = expectationOf(a, role, holder.kind, holder.id);
  if (e) {
    e.strength = Math.min(1, liveStrength(state, e) + (how === 'used' ? USE_GAIN : WATCH_GAIN));
    ex.strengthened++;
  } else {
    e = {
      role,
      holderKind: holder.kind,
      holderId: holder.id,
      leaderId: holder.leaderId,
      x: holder.x,
      y: holder.y,
      territoryId: holder.territoryId,
      strength: how === 'used' ? USE_GAIN : WATCH_GAIN,
      legitimacy: 0.5,
      sanction: 0,
      seenTick: state.tick,
      used: 0,
      watched: 0,
    };
    a.expectations.push(e);
    ex.formed++;
    if (a.expectations.length > EXPECTATION_CAP) {
      // 押し出されるのは、いちばん薄れた予期
      let weakest = 0;
      for (let i = 1; i < a.expectations.length; i++) {
        if (liveStrength(state, a.expectations[i]) < liveStrength(state, a.expectations[weakest])) weakest = i;
      }
      a.expectations.splice(weakest, 1);
      ex.evicted++;
    }
  }
  e.seenTick = state.tick;
  e.x = holder.x;
  e.y = holder.y;
  e.territoryId = holder.territoryId;
  if (how === 'used') {
    e.used++;
    bump(ex.used, role);
  } else {
    e.watched++;
    bump(ex.watched, role);
  }
  if (legit > 0) bump(ex.legitUp, role);
  else if (legit < 0) bump(ex.legitDown, role);
  if (sanction > 0) bump(ex.sanctionUp, role);
  e.legitimacy = clamp(e.legitimacy + legit, 0, 1);
  e.sanction = clamp(e.sanction + sanction, 0, 1);
}

const personHolder = (p: WorldAgent): Holder => ({ kind: 'person', id: p.id, x: p.x, y: p.y, territoryId: p.territoryId });
export { personHolder };

/* ─────────────── 通訳 ─────────────── */

/** a が担い手 m を通訳として当てにする度合い（強さ×正当性。予期がなければ 0） */
export function interpretTrust(state: SimulationWorldState, a: WorldAgent, m: WorldAgent): number {
  if (!mechanisms.expectation) return 0;
  const e = expectationOf(a, 'interpret', 'person', m.id);
  return e ? liveStrength(state, e) * (0.5 + e.legitimacy) : 0;
}

/**
 * 仲介が成った：双方は利用者として、近くにいた人は目撃者として、その通訳への予期を強める。
 * 手間賃を払えなかった側は正当性が少し下がる（払えないのに取り持たれた負い目ではなく、取引が成らなかった感じとして）
 */
export function noteInterpretation(state: SimulationWorldState, m: WorldAgent, a: WorldAgent, b: WorldAgent, paidA: number, paidB: number, witnesses: readonly WorldAgent[]): void {
  if (!mechanisms.expectation) return;
  const h = personHolder(m);
  // 利用者の予期は、取り持った人をいま実際に知覚できた当人だけに積む（遠くから取り持たれた売買・協定の当人には積まない）
  if (copresentWith(state, a, m, 'interpret', '利用者')) noteExpectation(state, a, 'interpret', h, 'used', paidA > 0 ? 0.04 : -0.06);
  if (copresentWith(state, b, m, 'interpret', '利用者')) noteExpectation(state, b, 'interpret', h, 'used', paidB > 0 ? 0.04 : -0.06);
  for (const w of witnesses) noteExpectation(state, w, 'interpret', h, 'watched', 0.02);
}

/** 通訳が見つからなかった時、知っている担い手が生きていて届かない所にいれば数える（呼び寄せない） */
export function noteInterpreterOutOfReach(state: SimulationWorldState, a: WorldAgent, b: WorldAgent): void {
  if (!mechanisms.expectation) return;
  const alive = aliveById(state);
  for (const p of [a, b]) {
    for (const e of p.expectations) {
      if (e.role !== 'interpret' || e.holderKind !== 'person' || liveStrength(state, e) < 0.05) continue;
      if (alive.has(e.holderId)) {
        meterOf(state).expectation.outOfReach++;
        return;
      }
    }
  }
}

/* ─────────────── 裁き ─────────────── */

/** 第三者（争っていない住人）の予期の重み。当人の予期より軽く読む */
const THIRD_PARTY_WEIGHT = 0.5;
/** これより弱い予期の合計では裁き手を選ばない（W の選定へ戻す） */
const WEAK_VOTE = 0.05;

/** 予期による裁き手の選定の結果。judge が null なら W の選定へ戻した理由 */
export interface JudgePick {
  judge: WorldAgent | null;
  reason: 'expectation' | 'no_expectation' | 'holder_gone' | 'not_eligible' | 'weak';
  /** 選んだ裁き手の票のうち、第三者の予期から来た分があったか */
  byThirdParty: boolean;
}

/**
 * 裁き手を予期から選ぶ（docs/emergence-meter-expectation-grid-fix-spec-2026-12-14.md 2章）。
 * 争う人々本人の予期と、同じ領域の住人（争っていない人）の第三者予期を、裁きの見直しの時に一度だけ集計する。
 * 候補は領域の住人の中で裁き手になれる人だけ（一人の裁き手に世界全体の権限は与えない）。
 * 予期が弱い・担い手がいない・候補条件を満たさない時は null と理由を返す（W の選定へ戻す）
 */
export function judgeByExpectation(
  state: SimulationWorldState,
  parties: readonly WorldAgent[],
  eligible: readonly WorldAgent[],
  residents: readonly WorldAgent[]
): JudgePick {
  if (!mechanisms.expectation) return { judge: null, reason: 'no_expectation', byThirdParty: false };
  const ok = new Map(eligible.map((x) => [x.id, x]));
  const partyIds = new Set(parties.map((p) => p.id));
  const alive = aliveById(state);
  const votes = new Map<number, number>();
  const third = new Set<number>();
  let seen = 0;
  let gone = 0;
  let notEligible = 0;
  for (const p of residents) {
    const w = partyIds.has(p.id) ? 1 : THIRD_PARTY_WEIGHT;
    for (const e of p.expectations) {
      if (e.role !== 'trial' || e.holderKind !== 'person') continue;
      seen++;
      if (!alive.has(e.holderId)) {
        gone++;
        continue;
      }
      if (!ok.has(e.holderId)) {
        notEligible++;
        continue;
      }
      votes.set(e.holderId, (votes.get(e.holderId) ?? 0) + w * liveStrength(state, e) * e.legitimacy);
      if (w < 1) third.add(e.holderId);
    }
  }
  let best: WorldAgent | null = null;
  let bestVote = 0;
  for (const [id, v] of votes) {
    const j = ok.get(id)!;
    if (v > bestVote || (v === bestVote && best && j.id < best.id)) {
      best = j;
      bestVote = v;
    }
  }
  if (best && bestVote >= WEAK_VOTE) return { judge: best, reason: 'expectation', byThirdParty: third.has(best.id) };
  const reason = best ? 'weak' : seen === 0 ? 'no_expectation' : gone >= notEligible ? 'holder_gone' : 'not_eligible';
  return { judge: null, reason, byThirdParty: false };
}

/** 裁きの一件の結果を、当人の裁き手への予期に返す */
export function noteTrialOutcome(state: SimulationWorldState, judge: WorldAgent, party: WorldAgent, accepted: boolean, resolved: boolean, fine: number): void {
  if (!mechanisms.expectation) return;
  const h = personHolder(judge);
  // 当人の予期は、裁き手をいま実際に知覚できた当人だけに積む（同じ領域の住人であることだけでは積まない）
  if (!copresentWith(state, party, judge, 'trial', '当人')) return;
  if (!accepted) {
    noteExpectation(state, party, 'trial', h, 'watched', -0.08);
    return;
  }
  noteExpectation(state, party, 'trial', h, 'used', resolved ? 0.08 : -0.08, fine > 0 ? 0.1 : 0);
}

/**
 * 裁きを近くで見ていた人（目撃者）を選ぶ：裁き手のそば（既存の空間索引の候補）で、裁き手と当人を除き、
 * 裁き手から出来事を目撃する距離（deedSee）の中にいて、裁き手をいま実際に知覚できた人（InterpreterSense.perceivesPerson）を、
 * 近い順（同じ距離なら id 順）に WITNESS_CAP 人まで。領域の住人であることは条件にしない（居合わせだけ）。乱数は使わない
 */
export function trialWitnesses(state: SimulationWorldState, judge: WorldAgent, party: WorldAgent, see: number): WorldAgent[] {
  if (!mechanisms.expectation) return [];
  const out: { o: WorldAgent; d: number }[] = [];
  for (const o of nearbyAgents(state, judge.x, judge.y, see)) {
    if (o === judge || o === party || o.age < 1 || o.energy <= 0) continue;
    const d = Math.hypot(o.x - judge.x, o.y - judge.y);
    if (d > see) continue;
    if (copresentWith(state, o, judge, 'trial', '目撃者')) out.push({ o, d });
  }
  return out.sort((p, q) => p.d - q.d || p.o.id - q.o.id).slice(0, WITNESS_CAP).map((x) => x.o);
}

/**
 * 目撃者は第三者として、裁き手への予期を正当性と制裁予期に分けて受け取る。
 * 拒否された裁き・恨みの解けなかった裁きは正当性を下げ、科料を取った裁きは制裁予期を上げる
 */
export function noteTrialWitnessed(state: SimulationWorldState, judge: WorldAgent, witnesses: readonly WorldAgent[], accepted: boolean, resolved: boolean, fine: number): void {
  if (!mechanisms.expectation || witnesses.length === 0) return;
  const h = personHolder(judge);
  const legit = accepted && resolved ? 0.04 : -0.04;
  const sanction = accepted && fine > 0 ? 0.05 : 0;
  for (const w of witnesses) noteExpectation(state, w, 'trial', h, 'watched', legit, sanction);
  const ex = meterOf(state).expectation;
  ex.trialWitnesses += witnesses.length;
  ex.trialsWitnessed++;
}

/* ─────────────── 免許 ─────────────── */

/**
 * 免許を守るかの判断に足す値：組織への正当性と制裁予期（予期がなければ 0、W だけで決まる）。
 * 長が替わっていれば正当性が揺らぐ
 */
export function licenseLean(state: SimulationWorldState, a: WorldAgent, orgId: number, leaderId: number): number {
  if (!mechanisms.expectation) return 0;
  const e = expectationOf(a, 'license', 'org', orgId);
  if (!e) return 0;
  if (e.leaderId !== undefined && e.leaderId !== leaderId) {
    e.legitimacy = 0.5 + (e.legitimacy - 0.5) * 0.6;
    e.leaderId = leaderId;
    meterOf(state).expectation.leaderChanged++;
  }
  const s = liveStrength(state, e);
  return s * (1.5 * (e.legitimacy - 0.5) + 1.5 * e.sanction);
}

/** 免許の出来事（払った・無免許で咎められた）を、その人の組織への予期に返す */
export function noteLicense(state: SimulationWorldState, a: WorldAgent, org: { id: number; leaderId: number; x: number; y: number; territoryId: number | null }, paid: boolean): void {
  if (!mechanisms.expectation) return;
  const h: Holder = { kind: 'org', id: org.id, leaderId: org.leaderId, x: org.x, y: org.y, territoryId: org.territoryId };
  noteLicenseMembership(state);
  if (paid) noteExpectation(state, a, 'license', h, 'used', 0.03);
  else noteExpectation(state, a, 'license', h, 'used', -0.05, 0.2);
}

/** 居合わせ：w が担い手 h をいま実際に知覚できているか（既存の視界の定義）。測定（CopresenceMeter）に数える */
function copresentWith(state: SimulationWorldState, w: WorldAgent, h: WorldAgent, role: 'interpret' | 'trial', who: '利用者' | '当人' | '目撃者'): boolean {
  const seen = perceivesPerson(state, w, h);
  noteExpectationCopresence(state, role, who, seen);
  return seen;
}
