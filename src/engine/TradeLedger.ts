/**
 * 取引記録と経済不戦協定（docs/necessities-commerce-spec-2026-12-11.md 6章）。型は models/LedgerTypes.ts
 *
 * - 取引記録：売り買いのたびに成否と理由を数え、記録者は相手ごとに覚える（相手の領域、領域に住まない人なら個人）。
 *   成った（Trade.noteDeal）／ふつうの競争に負けた（値が合わない・売れ残り・運び売りの売れず）／言葉が通じなかった（三言語の交渉）／
 *   妨害された、を分ける。妨害として数えるのは次の既存の出来事と、敵意による締め出しだけで、売れなかったことを妨害にしない：
 *     締め出し・市場参加拒否：違う領域の住人どうしの売り買いで、地元の側（自分の住まいに近い側）が、W の非対称な重みで相手を
 *       受け付けない（負の重み）か、相手の領域と張り詰めている（領域どうしの関係が負）か、恨みを抱えている時、その強さに応じて
 *       （決定的なハッシュで）受け付けない。運び売りで着いた先でも、地元の売り手が同じように締め出す
 *     通行妨害：取引のあった相手の領域の住人との抗争・決闘・襲撃（noteCrossIncident）
 *     略奪：戦の小競り合いで食料を奪われた（OrganizationSystem.raid）
 *     債務不履行：貸した相手が返さずに終わった（DesireWealth）
 * - 交渉：相手の領域との売り買いは成り立つ（3回以上成った）のに、妨害が繰り返し（これまでに2度以上、近ごろにも）、販売ストレスが溜まり、
 *   損失が交渉の費え（塩貨1）を上回った人が、相手の領域の治める人（いなければいちばん取引のある人）と交渉する。
 *   領域の住人の覚えを合わせて、成った売り買い8・妨害3を超え近ごろも妨害があれば、治める人（いなければいちばん販売ストレスの高い住人）が
 *   領域として交渉する。ふつうの競争の負けは
 *   交渉の理由にしない（値下げ・撤退で適応する）。受け入れは、相手側の損失回避・販路の安定の利益、双方の記録の評価（過去の協定破り）、
 *   言葉の理解（通じなければ両方の言葉がわかる人が取り持つ）、W の関係、領域どうしの関係値（補助）で決まる。戦のさなかは結ばない。
 * - 協定：二つの領域の間の締め出し・市場参加拒否・通行妨害は起きにくくなり（0.1倍）、統治のある領域どうしなら交易の協定にもなって
 *   隊商が通う。それでも妨害が起きれば協定破りとして記録・関係（−0.1）に残り、強さが削れ、3度で破棄される。
 *   10生活日たつと協定前後の妨害率を比べ、下がっていれば交渉した人が成功として学ぶ（次の交渉の引き金が軽くなる）。
 * - 台帳の継承：亡くなった人の覚えは、書いた言葉の理解に応じて子へ受け継がれる（Inheritance）。
 *
 * 乱数は使わない。値段（社会の集計値）は持たない。CSV の35列は不変
 */

import { meterOf, observe, observeLabel, observeReaction } from './EmergenceMeter';
import { isSocialBeing } from '../models/SpeciesSociety';
import { noteOwnDay, takeOwnDays } from './OwnDay';
import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';
import { langOf, type WorldAgent } from '../models/WorldAgent';
import {
  OBSTRUCTION_LABELS,
  pairKey,
  type EconomicPact,
  type LedgerEntry,
  type LedgerOutcome,
  type ObstructionKind,
} from '../models/LedgerTypes';
import { understanding } from '../models/LanguageTypes';
import { territoryLabel } from '../models/TerritoryTypes';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { asymmetricInfluence, relationTo } from './Relations';
import { findMediator, noteMediation } from './Languages';
import { addOrgRecord, engraveStele } from './OrganizationSystem';
import { guardedBy } from './PlayerCharacters';
import { traceTrigger } from './TradeTrace';
import { noteLeak } from './LeakMeter';

const LEDGER_CAP = 8;
const LOG_CAP = 400;
/** 敵意から締め出す割合の係数と上限 */
const OBSTRUCT_GAIN = 1.5;
const OBSTRUCT_MAX = 0.5;
const GRUDGE_HOSTILITY = 0.15;
/** 協定のある領域どうしで妨害が起きる割合の倍率 */
const PACT_DAMPING = 0.1;
/** 交渉の引き金 */
const TRIGGER_OK = 3;
/** 妨害の反復：これまでに2度以上、近ごろ（薄れる数で0.5以上）にも受けている */
const TRIGGER_OBS_TOTAL = 2;
const TRIGGER_OBS = 0.5;
const TRIGGER_STRESS = 0.4;
/** 領域の住人の覚えを合わせた引き金（成った売り買い・妨害の累計） */
const TERRITORY_OK = 8;
const TERRITORY_OBS = 3;
const NEGOTIATION_COST = 1;
const NEGOTIATION_COOLDOWN = FOOD_DAY_TICKS * 10;
/** 受け入れの線 */
const ACCEPT_SCORE = 0.25;
const PACT_EVAL = FOOD_DAY_TICKS * 10;
/** 協定破り1度で削れる強さ（妨害の重さで違う）と、破られずに過ぎた1生活日ごとの持ち直し */
const VIOLATION_HIT: Record<ObstructionKind, number> = { exclude: 0.25, refuse: 0.25, harass: 0.2, loot: 0.5, default: 0.3, violation: 0.25 };
const PACT_RECOVERY = 0.03;
/** 協定のある間柄の住人どうしの揉め事が、協定に従って当人どうしで収められる割合 */
const PACT_SETTLE = 0.8;
const VIOLATION_RELATION = 0.1;

function hash01(a: number, b: number, c: number): number {
  let h = Math.imul(a ^ 0x2f6b9c1d, 0x9e3779b1) ^ Math.imul(b + 0x1b873593, 0x85ebca6b) ^ Math.imul(c + 0x6d2b79f5, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 13;
  h = Math.imul(h, 0x27d4eb2f);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const keyOf = (c: WorldAgent): number => (c.territoryId !== null ? c.territoryId : -(c.id + 1));

/** 近ごろの妨害・販売ストレスが、その覚え自身の1生活日ごとに薄れる割合（値は以前の processLedgers の一斉減衰と同じ） */
const RECENT_OBS_KEEP_PER_DAY = 0.9;
const STRESS_KEEP_PER_DAY = 0.95;

/**
 * 覚えの薄れ：その覚えが置かれてから（fadedTick を起点に）経った丸1生活日の分だけ、読む・書く前に薄れさせる。
 * 世界の tick%40 で全員の覚えを一斉に回す処理はない（2026-12-20 その3。OwnDay）
 */
export function fadeEntry(state: SimulationWorldState, e: LedgerEntry): LedgerEntry {
  e.fadedTick ??= e.lastTick;
  const days = takeOwnDays(e, state.tick);
  if (days > 0 && (e.recentObs !== 0 || e.stress !== 0)) {
    e.recentObs *= RECENT_OBS_KEEP_PER_DAY ** days;
    e.stress *= STRESS_KEEP_PER_DAY ** days;
    noteOwnDay(state, '取引の覚え:覚え自身の経過で薄れた（読む・書く時）', 1, 17);
    noteOwnDay(state, '取引の覚え:薄れた1生活日の数（計）', days, 17);
  }
  return e;
}

/** 測定用（状態を変えない）：今の tick で読んだ時の販売ストレス */
export function stressNow(e: LedgerEntry, tick: number): number {
  const days = Math.floor((tick - (e.fadedTick ?? e.lastTick)) / FOOD_DAY_TICKS);
  return days > 0 ? e.stress * STRESS_KEEP_PER_DAY ** days : e.stress;
}

function entryOf(state: SimulationWorldState, a: WorldAgent, key: number, c: WorldAgent | null): LedgerEntry {
  const tick = state.tick;
  let e = a.ledger.find((x) => x.key === key);
  if (e) fadeEntry(state, e);
  if (!e) {
    e = { key, ok: 0, lost: 0, obstructed: 0, commFail: 0, loss: 0, recentObs: 0, stress: 0, lang: c ? langOf(c) : 2, lastTick: tick, fadedTick: tick };
    a.ledger.push(e);
    if (a.ledger.length > LEDGER_CAP) {
      // あふれたら、いちばん古く・薄い覚えを手放す
      let worst = 0;
      for (let i = 1; i < a.ledger.length; i++) if (a.ledger[i].lastTick < a.ledger[worst].lastTick) worst = i;
      a.ledger.splice(worst, 1);
    }
  }
  return e;
}

/** 二つの領域の間の、いま生きている協定 */
export function pactBetween(state: SimulationWorldState, ta: number | null, tb: number | null): EconomicPact | null {
  if (ta === null || tb === null || ta === tb) return null;
  for (const p of state.commerce.ledger.pacts) {
    if (p.broken === null && ((p.a === ta && p.b === tb) || (p.a === tb && p.b === ta))) return p;
  }
  return null;
}

/** 統治のある領域どうしの関係（なければ null） */
function polityRelation(state: SimulationWorldState, ta: number, tb: number) {
  const ka = `t${ta}`;
  const kb = `t${tb}`;
  return state.relations.find((r) => (r.a === ka && r.b === kb) || (r.a === kb && r.b === ka)) ?? null;
}

/**
 * 取引記録を1件残す。counterpart が分かれば記録者の覚えも動く。reason は失敗の理由（競争の負け：price・demand、妨害：その種類）
 */
export function recordTrade(
  state: SimulationWorldState,
  recorder: WorldAgent,
  counterpart: WorldAgent | null,
  outcome: LedgerOutcome,
  goods: string,
  amount: number,
  reason = '',
  countPair = true
): void {
  const L = state.commerce.ledger;
  const st = L.stats;
  st.records++;
  st[outcome]++;
  if (outcome === 'competition') {
    if (reason === 'price') st.competitionPrice++;
    else st.competitionDemand++;
  }
  if (outcome === 'obstruction') st.byObstruction[reason as ObstructionKind]++;
  L.log.push({
    tick: state.tick,
    recorderId: recorder.id,
    counterpartId: counterpart?.id ?? -1,
    territoryId: counterpart?.territoryId ?? null,
    lang: counterpart ? langOf(counterpart) : langOf(recorder),
    goods,
    outcome,
    amount,
    reason,
  });
  if (L.log.length > LOG_CAP) L.log.splice(0, L.log.length - LOG_CAP);
  if (!counterpart) return;
  const e = entryOf(state, recorder, keyOf(counterpart), counterpart);
  e.lastTick = state.tick;
  e.lang = langOf(counterpart);
  switch (outcome) {
    case 'ok':
      e.ok++;
      e.stress *= 0.97;
      break;
    case 'competition':
      e.lost++;
      e.stress += 0.05;
      break;
    case 'comm':
      e.commFail++;
      e.stress += 0.05;
      break;
    case 'obstruction':
      e.obstructed++;
      e.recentObs++;
      e.loss += amount;
      e.stress += 0.4 + Math.min(1, amount * 0.2);
      break;
  }
  // 違う領域の間の売り買いと妨害（協定前後の妨害率の比較に使う）
  const ta = recorder.territoryId;
  const tb = counterpart.territoryId;
  if (countPair && ta !== null && tb !== null && ta !== tb && (outcome === 'ok' || outcome === 'obstruction')) {
    const k = pairKey(ta, tb);
    const p = (L.pairs[k] ??= { deals: 0, obstructions: 0 });
    p.deals++;
    // 測定器：協定のある領域どうしの売り買い（協定の反復）と、最初の協定より前の領域をまたぐ売り買い（EmergenceMeter）
    if (outcome === 'ok') {
      if (pactBetween(state, ta, tb)) observe(state, 'pact', null, recorder, { coin: amount, paid: amount > 0 });
      else if (L.stats.pactsFormed === 0) meterOf(state).crossTradesBeforePact++;
    }
    if (outcome === 'obstruction') p.obstructions++;
  }
}

/** 協定のある相手から妨害を受けた：協定破り。記録・関係に残り、強さが削れ、尽きれば破棄 */
function noteViolation(state: SimulationWorldState, pact: EconomicPact, victim: WorldAgent, by: WorldAgent | null, kind: ObstructionKind): void {
  const st = state.commerce.ledger.stats;
  pact.violations++;
  pact.strength -= VIOLATION_HIT[kind];
  observeReaction(state, 'pact', 'violation');
  st.violations++;
  st.byObstruction.violation++;
  if (by) {
    const e = entryOf(state, victim, keyOf(by), by);
    e.stress += 0.3;
  }
  // 協定が生きている間は、破りは記録と強さに残るだけで関係値は下げない（下げると敵意が増えて締め出しが重なる）。
  // 捨てられた時に、重なった破りの分だけ関係が下がる
  const rel = polityRelation(state, pact.a, pact.b);
  if (pact.strength <= 1e-9) {
    if (rel) rel.value = Math.max(-1, rel.value - VIOLATION_RELATION * pact.violations);
    pact.broken = state.tick;
    st.pactsBroken++;
    observeReaction(state, 'pact', 'broken');
    if (rel && (rel.status === 'trade' || rel.status === 'alliance')) {
      rel.status = 'neutral';
      rel.since = state.tick;
    }
    addOrgRecord(state, 'diplomacy', pactName(state, pact), `${pactName(state, pact)}の経済の不戦の約束は、${pact.violations}度破られて捨てられました。`, 'text-orange-300');
  }
}

function pactName(state: SimulationWorldState, p: EconomicPact): string {
  const name = (id: number): string => {
    const t = state.territories.find((x) => x.id === id);
    return t ? `『${territoryLabel(t)}』` : `領域${id}`;
  };
  return `${name(p.a)}と${name(p.b)}`;
}

/**
 * 妨害の記録（被害者の側）。by は妨害した側の人（分からなければ null、その時は領域 id で数える）。
 * 協定のある領域どうしなら協定破りにもなる
 */
export function recordObstruction(state: SimulationWorldState, victim: WorldAgent, by: WorldAgent | null, kind: ObstructionKind, goods: string, loss: number): void {
  recordTrade(state, victim, by, 'obstruction', goods, loss, kind);
  const pact = by ? pactBetween(state, victim.territoryId, by.territoryId) : null;
  if (pact) {
    state.commerce.ledger.stats.underPact[kind]++;
    noteViolation(state, pact, victim, by, kind);
  }
}

/** host が outsider をどれだけ受け付けないか（W の非対称な重み・覚えている関係・領域どうしの関係・恨み） */
function hostility(state: SimulationWorldState, host: WorldAgent, outsider: WorldAgent): number {
  let h = Math.max(0, -asymmetricInfluence(host.w, outsider.w)) + Math.max(0, -relationTo(state, host, outsider.id));
  if (host.territoryId !== null && outsider.territoryId !== null) {
    const rel = polityRelation(state, host.territoryId, outsider.territoryId);
    if (rel) h += Math.max(0, -rel.value) + (rel.status === 'war' ? 0.5 : 0);
  }
  if (host.grudgeUntil > state.tick) h += GRUDGE_HOSTILITY;
  return h;
}

/** host が outsider を締め出すか（決定的なハッシュ。協定があれば起きにくい） */
function obstructs(state: SimulationWorldState, host: WorldAgent, outsider: WorldAgent, salt: number): boolean {
  let p = Math.min(OBSTRUCT_MAX, OBSTRUCT_GAIN * hostility(state, host, outsider));
  if (p <= 0) return false;
  if (pactBetween(state, host.territoryId, outsider.territoryId)) p *= PACT_DAMPING;
  return hash01(host.id * 31 + outsider.id, state.tick, salt) < p;
}

/**
 * 違う領域の住人どうしの売り買いで、地元の側が相手を受け付けないか。受け付けなければ妨害を記録して true。
 * 地元の側＝自分の住まいに近いほう（売り手なら売るのを拒む＝市場参加拒否、買い手なら締め出す）
 */
export function crossDealBlocked(state: SimulationWorldState, b: WorldAgent, s: WorldAgent, goods: string): boolean {
  if (b.territoryId === null || s.territoryId === null || b.territoryId === s.territoryId) return false;
  const dB = Math.hypot(b.x - b.homeX, b.y - b.homeY);
  const dS = Math.hypot(s.x - s.homeX, s.y - s.homeY);
  const [host, outsider] = dS <= dB ? [s, b] : [b, s];
  if (!obstructs(state, host, outsider, 1)) return false;
  // 守護者（プレイヤーキャラクター）のそばの、守護者を信頼する人は締め出されない
  if (guardedBy(state, outsider)) return false;
  recordObstruction(state, outsider, host, host === s ? 'refuse' : 'exclude', goods, 0.5);
  return true;
}

/** 運び売りで着いた先の地元の売り手が、よそ者の売り手を締め出すか（いちばん近い地元の売り手が判断する） */
export function carryExcluded(state: SimulationWorldState, carrier: WorldAgent, locals: readonly WorldAgent[], carried: number): boolean {
  let host: WorldAgent | null = null;
  for (const o of locals) {
    if (o === carrier || o.territoryId === null || o.territoryId === carrier.territoryId) continue;
    if (!host || Math.hypot(o.x - carrier.x, o.y - carrier.y) < Math.hypot(host.x - carrier.x, host.y - carrier.y)) host = o;
  }
  if (!host || carrier.territoryId === null || !obstructs(state, host, carrier, 2)) return false;
  recordObstruction(state, carrier, host, 'exclude', 'food', carried);
  return true;
}

/** 抗争・決闘・襲撃が、取引のあった相手の領域の住人との間で起きた（通行妨害） */
export function noteIncidentObstruction(state: SimulationWorldState, x: WorldAgent, y: WorldAgent): void {
  if (x.territoryId === null || y.territoryId === null || x.territoryId === y.territoryId) return;
  // 協定のある間柄なら、揉め事の多くは協定に従って当人どうしで収められ、売り買いの通行は妨げない
  if (pactBetween(state, x.territoryId, y.territoryId) && hash01(x.id * 31 + y.id, state.tick, 3) < PACT_SETTLE) {
    state.commerce.ledger.stats.settledUnderPact++;
    return;
  }
  for (const [v, by] of [
    [x, y],
    [y, x],
  ] as const) {
    const e = v.ledger.find((q) => q.key === by.territoryId);
    if (e && e.ok > 0) recordObstruction(state, v, by, 'harass', 'passage', 0.5);
  }
}

/** 1生活日ごと：交渉の引き金を見て、協定の前後を評価する（覚えの薄れはここではなく、覚え自身の経過で進む。fadeEntry） */
export function processLedgers(state: SimulationWorldState): void {
  if (state.tick % FOOD_DAY_TICKS !== 17) return;
  const L = state.commerce.ledger;
  const T = state.commerce.trace;
  let byId: Map<number, WorldAgent> | null = null;
  for (const a of state.agents) {
    if (a.ledger.length === 0) continue;
    // 覚えの薄れは世界の合図で一斉に進めない。引き金を見る前に、本人の覚えをそれぞれの経過の分だけ薄れさせる（fadeEntry）
    if (!isSocialBeing(a)) continue;
    if (a.territoryId === null || a.wealth < NEGOTIATION_COST) {
      T[a.territoryId === null ? 'homeless' : 'broke']++;
      continue;
    }
    const trig = a.pactLearned ? 0.6 : 1;
    for (const e of a.ledger) {
      if (e.key < 0 || e.key === a.territoryId) continue;
      fadeEntry(state, e);
      // 引き金は本人の覚え（ledger）から決める。測定（traceTrigger）は数えるだけで、判断はその戻り値を読まない
      const c = {
        ok: e.ok >= TRIGGER_OK,
        obstructed: e.obstructed >= TRIGGER_OBS_TOTAL,
        recent: e.recentObs >= TRIGGER_OBS * trig,
        stress: e.stress >= TRIGGER_STRESS * trig,
        loss: e.loss >= NEGOTIATION_COST,
      };
      const ready = c.ok && c.obstructed && c.recent && c.stress && c.loss;
      traceTrigger(T.person, c, ready);
      if (ready) noteLeak(state, '交渉の引き金:個人', '本人の覚えから引いた');
      if (!ready) continue;
      if (pactBetween(state, a.territoryId, e.key)) {
        T.person.hasPact++;
        continue;
      }
      const k = pairKey(a.territoryId, e.key);
      if (state.tick - (L.lastNegotiation[k] ?? -1e9) < NEGOTIATION_COOLDOWN) {
        T.person.cooling++;
        continue;
      }
      T.person.went++;
      L.lastNegotiation[k] = state.tick;
      byId ??= new Map(state.agents.map((x) => [x.id, x]));
      negotiate(state, a, e.key, byId);
      break;
    }
  }
  // 領域の住人の覚えを合わせた引き金（治める人・いちばん損をしている住人が、領域として交渉する）
  for (const t of state.territories) {
    if (t.ruinTick !== null || t.memberIds.length === 0) continue;
    byId ??= new Map(state.agents.map((x) => [x.id, x]));
    const agg = new Map<number, { ok: number; obs: number; recent: number; loss: number; top: WorldAgent | null; topStress: number }>();
    for (const id of t.memberIds) {
      const m = byId.get(id);
      if (!m || !isSocialBeing(m)) continue;
      for (const e of m.ledger) {
        if (e.key < 0 || e.key === t.id) continue;
        fadeEntry(state, e);
        const g = agg.get(e.key) ?? { ok: 0, obs: 0, recent: 0, loss: 0, top: null, topStress: -1 };
        g.ok += e.ok;
        g.obs += e.obstructed;
        g.recent += e.recentObs;
        g.loss += e.loss;
        if (e.stress > g.topStress) {
          g.top = m;
          g.topStress = e.stress;
        }
        agg.set(e.key, g);
      }
    }
    for (const [other, g] of agg) {
      const c = { ok: g.ok >= TERRITORY_OK, obstructed: g.obs >= TERRITORY_OBS, recent: g.recent >= TRIGGER_OBS, stress: true, loss: g.loss >= NEGOTIATION_COST };
      const ready = c.ok && c.obstructed && c.recent && c.stress && c.loss;
      traceTrigger(T.territory, c, ready);
      if (ready) noteLeak(state, '交渉の引き金:領域', '住人の覚えの合計から引いた（領域の合計は A-経済17。今回は置き換えていない）');
      if (!ready) continue;
      if (pactBetween(state, t.id, other)) {
        T.territory.hasPact++;
        continue;
      }
      const k = pairKey(t.id, other);
      if (state.tick - (L.lastNegotiation[k] ?? -1e9) < NEGOTIATION_COOLDOWN) {
        T.territory.cooling++;
        continue;
      }
      const leader = t.government?.leaderId != null ? byId.get(t.government.leaderId) : undefined;
      const who = leader && leader.wealth >= NEGOTIATION_COST ? leader : g.top;
      if (!who || who.wealth < NEGOTIATION_COST || who.territoryId !== t.id) {
        T.territory.noOne++;
        continue;
      }
      T.territory.went++;
      L.lastNegotiation[k] = state.tick;
      negotiate(state, who, other, byId);
    }
  }
  // 破られずに過ぎた日ごとに、協定は持ち直す
  for (const p of L.pacts) if (p.broken === null) p.strength = Math.min(1, p.strength + PACT_RECOVERY);
  for (const p of L.pacts) {
    if (p.postRate !== null) continue;
    // 協定の前後の妨害率は、協定が生きている間で比べる（破棄されたらその時点で）
    if (p.broken === null && state.tick - p.since < PACT_EVAL) continue;
    const ps = L.pairs[pairKey(p.a, p.b)] ?? { deals: 0, obstructions: 0 };
    const deals = ps.deals - p.dealsAt;
    p.postRate = deals > 0 ? (ps.obstructions - p.obsAt) / deals : 0;
    if (p.broken === null && p.postRate < p.preRate) {
      p.learned = true;
      L.stats.learned++;
      byId ??= new Map(state.agents.map((x) => [x.id, x]));
      const n = byId.get(p.negotiatorId);
      if (n) n.pactLearned = true;
    }
  }
}

/** 相手の領域の交渉相手：治める人、いなければ交渉する人の領域といちばん取引のある住人 */
function counterpartIn(state: SimulationWorldState, from: number, territoryId: number, byId: Map<number, WorldAgent>): { c: WorldAgent; ruler: boolean } | null {
  const t = state.territories.find((x) => x.id === territoryId);
  if (!t || t.ruinTick !== null) return null;
  const leader = t.government?.leaderId != null ? byId.get(t.government.leaderId) : undefined;
  if (leader && leader.energy > 0) return { c: leader, ruler: true };
  let best: WorldAgent | null = null;
  let bestOk = -1;
  for (const id of t.memberIds) {
    const m = byId.get(id);
    if (!m || !isSocialBeing(m)) continue;
    const ok = m.ledger.find((e) => e.key === from)?.ok ?? 0;
    if (ok > bestOk || (ok === bestOk && best && m.id < best.id)) {
      best = m;
      bestOk = ok;
    }
  }
  return best ? { c: best, ruler: false } : null;
}

function negotiate(state: SimulationWorldState, a: WorldAgent, other: number, byId: Map<number, WorldAgent>): void {
  const L = state.commerce.ledger;
  const st = L.stats;
  const own = a.territoryId!;
  const found = counterpartIn(state, own, other, byId);
  if (!found) return;
  const { c, ruler } = found;
  st.negotiations++;
  a.wealth -= NEGOTIATION_COST;
  c.wealth += NEGOTIATION_COST;
  if (ruler) st.negotiatedByRuler++;
  const reject = (why: keyof typeof st.rejected, text: string): void => {
    st.rejected[why]++;
    addOrgRecord(state, 'diplomacy', pactName(state, { a: own, b: other } as EconomicPact), text);
  };
  const rel = polityRelation(state, own, other);
  if (rel?.status === 'war') {
    reject('war', `#${a.id}が${pactName(state, { a: own, b: other } as EconomicPact)}の間の売り買いの妨害をやめる約束を持ちかけましたが、戦のさなかで退けられました。`);
    return;
  }
  // 言葉：通じなければ、両方の言葉がわかる人（通訳・外交官的役割）が取り持つ
  const mutual = Math.min(understanding(a, langOf(c)), understanding(c, langOf(a)));
  let mediator: WorldAgent | null = null;
  if (mutual < 0.5) {
    mediator = findMediator(state, a, c, 2000);
    if (!mediator) {
      reject('language', `#${a.id}と#${c.id}は売り買いの妨害をやめる約束を話し合おうとしましたが、言葉が通じず物別れになりました。`);
      return;
    }
  }
  // 相手側の利益：相手の領域の住人の、こちらの領域から受けた妨害（損失回避）と、こちらとの売り買いの多さ（販路の安定）
  let theirObs = 0;
  let theirOk = 0;
  let theirViol = 0;
  const t = state.territories.find((x) => x.id === other);
  for (const id of t?.memberIds ?? []) {
    const m = byId.get(id);
    const e = m?.ledger.find((q) => q.key === own);
    if (!e) continue;
    fadeEntry(state, e);
    theirObs += e.recentObs;
    theirOk += e.ok;
  }
  for (const p of L.pacts) if ((p.a === own && p.b === other) || (p.a === other && p.b === own)) theirViol += p.violations;
  const benefit = 0.5 * Math.min(1, theirObs / 2) + 0.5 * Math.min(1, theirOk / 10);
  // 双方の記録の評価：過去の協定破りは信用を削る。W の関係と領域どうしの関係値は補助
  const distrust = 0.15 * theirViol;
  const wRel = 0.5 * (asymmetricInfluence(c.w, a.w) + relationTo(state, c, a.id));
  const score = benefit - distrust + 0.3 * wRel + 0.3 * (rel?.value ?? 0);
  if (benefit < 0.15) {
    reject('benefit', `#${c.id}は#${a.id}の持ちかけた売り買いの約束に得るものがないと退けました。`);
    return;
  }
  if (score < ACCEPT_SCORE) {
    reject('distrust', `#${c.id}は#${a.id}の持ちかけた売り買いの約束を、これまでの行き違いから信じきれずに退けました。`);
    return;
  }
  st.accepted++;
  if (mediator) {
    st.mediatedNegotiations++;
    noteMediation(state, mediator, a, c, 'pact');
  }
  const ps = L.pairs[pairKey(own, other)] ?? { deals: 0, obstructions: 0 };
  const pact: EconomicPact = {
    id: L.nextPactId++,
    a: own,
    b: other,
    since: state.tick,
    negotiatorId: a.id,
    counterpartId: c.id,
    by: ruler ? 'ruler' : 'merchant',
    violations: 0,
    strength: 1,
    broken: null,
    dealsAt: ps.deals,
    obsAt: ps.obstructions,
    preRate: ps.deals > 0 ? ps.obstructions / ps.deals : 0,
    postRate: null,
    learned: false,
  };
  L.pacts.push(pact);
  st.pactsFormed++;
  observeLabel(state, 'pact');
  // 統治のある領域どうしなら交易の協定にもなり、隊商が通う（OrganizationSystem）
  if (rel && rel.status === 'neutral') {
    rel.status = 'trade';
    rel.since = state.tick;
  }
  const text = `${pactName(state, pact)}が、互いに締め出し・通行の妨げ・略奪・踏み倒し・約束破りをせず、市に加わる道と財と貸し借りを認め合う経済の不戦の約束を結びました（#${a.id}が持ちかけ、${ruler ? '治める' : ''}#${c.id}が受けた${mediator ? `。#${mediator.id}が言葉を取り持った` : ''}）。`;
  addOrgRecord(state, 'diplomacy', pactName(state, pact), text, 'text-sky-200');
  if (st.pactsFormed <= 3) appendWorldLog(state, `🤝【経済不戦協定】${text}`, 'text-sky-200');
  engraveStele(state, c, c.x, c.y, text);
}

/** 台帳の継承：亡くなった人の覚えを、書いた言葉の理解に応じて子が受け継ぐ */
export function inheritLedger(state: SimulationWorldState, dead: WorldAgent, heirs: readonly WorldAgent[]): void {
  if (dead.ledger.length === 0 || heirs.length === 0) return;
  for (const h of heirs) {
    const k = understanding(h, langOf(dead)) / heirs.length;
    for (const e of dead.ledger) {
      fadeEntry(state, e);
      const mine = entryOf(state, h, e.key, null);
      mine.ok += Math.round(e.ok * k);
      mine.lost += Math.round(e.lost * k);
      mine.obstructed += Math.round(e.obstructed * k);
      mine.loss += e.loss * k;
      mine.recentObs += e.recentObs * k;
      mine.stress += e.stress * k;
      mine.lang = e.lang;
    }
  }
  state.commerce.ledger.stats.inherited++;
}

export { OBSTRUCTION_LABELS };
