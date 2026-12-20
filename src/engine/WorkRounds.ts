/**
 * 仕事の一巡りを結末まで閉じる（docs/self-provisioning-work-round-fix-spec-2026-12-14.md 2章）
 *
 * 掘れた・作れた・採れた時点では一巡りを閉じない。一巡りは
 *   始め（startRound）→ 移動・働く（workTick・addMade）→ 作り終え（finishProduction。品を持って結末を待つ WorkLot になる）
 *   → 結末：自分で使う（self）・売る（sold）・交換する（traded）・渡す（given：家族・施し・依頼者）・
 *           売れ残る（unsold：持ち続けて一定の間売れない）・諦める（gave_up：何も得ずにやめた）・失う（lost：傷み・持ち主の死など）
 * のいずれかで閉じ、始めから結末までの時間・収入・交換・自己消費・売れ残りを本人の実収穫（WorkReturns.noteRound）へ入れる。
 *
 * 品の行き先は、品ごとの持ち主の手元の増減の箇所（売り買い・食べる・使う・交換）から dispose で知らせる。
 * 手元の量が結末待ちの量より少なくなっていれば（傷み・盗み・知らせのない出）、その分を失ったとして閉じる（reconcile）。
 * 測定は EmergenceMeter の causal（round:…）へ数えるだけで、判断には戻さない。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { SkillId } from '../models/SkillTypes';
import type { RawKind, TradeKind } from '../models/CommerceTypes';
import { preservedFoodTotal, rawFoodTotal } from '../models/EcosystemGrid';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { noteRound } from './WorkReturns';
import { noteCausal } from './EmergenceMeter';
import { personalDailyFoodNeed } from './PopulationCarryingCapacity';
import { noteMadeGood } from './OwnGoods';

/** 一巡りの品の種類（手元の欄） */
export type OutKind = RawKind | 'food' | 'wares' | 'tools' | 'weapons' | 'mistWater';
export type Outcome = 'self' | 'sold' | 'traded' | 'given' | 'unsold' | 'gave_up' | 'lost';
export const OUTCOME_LABEL: Record<Outcome, string> = {
  self: '自己消費',
  sold: '売却',
  traded: '交換',
  given: '渡した',
  unsold: '売れ残り',
  gave_up: '諦め',
  lost: '失った',
};

export interface OpenRound {
  job: SkillId;
  route: string;
  kind: OutKind;
  start: number;
  x: number;
  y: number;
  /** 仕事場で働いたティック */
  worked: number;
  /** 作った量 */
  made: number;
  /** 最後に働いたティック */
  last: number;
}

export interface WorkLot {
  job: SkillId;
  route: string;
  kind: OutKind;
  start: number;
  /** 作り終えたティック（在庫を抱え始めた時） */
  done: number;
  worked: number;
  made: number;
  left: number;
  coin: number;
  sold: number;
  traded: number;
  self: number;
  given: number;
  lost: number;
}

/** 結末を待つ品の器 */
const LOT_CAP = 6;
/** 同じ品の作り終えを一つの巡りへまとめる間（1生活日の内に始めた巡り） */
const MERGE_TICKS = FOOD_DAY_TICKS;
/** 作り終えてからこれだけ（3生活日）売れも使われもしない残りは、売れ残りとして巡りを閉じる（品は持ち主の手元に残る） */
export const UNSOLD_TICKS = FOOD_DAY_TICKS * 3;
/** 働かないまま開いている巡りは、この間（半日）で作り終えとする */
const IDLE_TICKS = FOOD_DAY_TICKS / 2;
const EPS = 1e-6;
/** 諦めた後に同じ仕事を試し直さない間 */
const GAVE_UP_PAUSE = FOOD_DAY_TICKS / 2;

/** 持ち主の手元の量 */
export function heldOf(a: WorldAgent, kind: OutKind): number {
  const l = a.larder;
  if (kind === 'food') return rawFoodTotal(l) + preservedFoodTotal(l);
  if (kind === 'rawShiohaku') return l.rawShiohaku + a.spatial.amber;
  return l[kind];
}

/** 売り買いの品の種類から手元の欄へ */
export function outKindOf(kind: TradeKind): OutKind {
  switch (kind) {
    case 'gloves':
    case 'gear':
      return 'wares';
    case 'tool':
      return 'tools';
    case 'weapon':
      return 'weapons';
    default:
      return kind;
  }
}

const c = (state: SimulationWorldState, key: string, n = 1): void => noteCausal(state, `round:${key}`, n);

/** 仕事の一巡りを始める（開いていて同じ仕事・品なら続ける。違えば前の巡りを作り終える） */
export function startRound(state: SimulationWorldState, a: WorldAgent, job: SkillId, route: string, kind: OutKind): void {
  const r = a.workRound;
  if (r && r.job === job && r.kind === kind && r.route === route) return;
  if (r) finishProduction(state, a);
  a.workRound = { job, route, kind, start: state.tick, x: a.x, y: a.y, worked: 0, made: 0, last: state.tick };
  c(state, `開始:${job}`);
  // 需要の記憶にあった働き方を始めた（測定：需要の記憶が仕事につながった）
  if (a.demandNotes.some((n) => n.job === job)) noteCausal(state, 'demand:記憶が仕事につながった');
  for (const src of new Set(a.demandNotes.filter((n) => n.job === job).map((n) => n.src))) noteCausal(state, `demand:記憶が仕事の開始につながった:${src}`);
}

export function workTick(state: SimulationWorldState, a: WorldAgent): void {
  const r = a.workRound;
  if (!r) return;
  r.worked++;
  r.last = state.tick;
}

export function addMade(a: WorldAgent, qty: number): void {
  if (a.workRound && qty > 0) a.workRound.made += qty;
}

/** 作り終えた：作った品を結末待ちへ移す。何も作れなかった巡りは諦めとして閉じる */
export function finishProduction(state: SimulationWorldState, a: WorldAgent): void {
  const r = a.workRound;
  if (!r) return;
  a.workRound = null;
  if (r.made <= EPS) {
    closeEmpty(state, a, r);
    return;
  }
  // 本人の作った品の履歴（OwnGoods）：作り終えた時点で
  noteMadeGood(state, a, r.job, r.kind, r.made);
  const last = a.workLots[a.workLots.length - 1];
  if (last && last.job === r.job && last.kind === r.kind && last.route === r.route && r.start - last.start < MERGE_TICKS) {
    last.made += r.made;
    last.left += r.made;
    last.worked += r.worked;
    last.done = state.tick;
    return;
  }
  a.workLots.push({ job: r.job, route: r.route, kind: r.kind, start: r.start, done: state.tick, worked: r.worked, made: r.made, left: r.made, coin: 0, sold: 0, traded: 0, self: 0, given: 0, lost: 0 });
  while (a.workLots.length > LOT_CAP) closeLot(state, a, a.workLots[0], 'unsold');
}

/** 何も得ずにやめた巡り（諦め） */
function closeEmpty(state: SimulationWorldState, a: WorldAgent, r: OpenRound): void {
  const ticks = Math.max(1, state.tick - r.start);
  noteRound(state, a, r.job, { ok: false, ticks, miss: true, route: `${r.route}:${OUTCOME_LABEL.gave_up}` });
  // 何も得られなかった働き方は、半日は同じように試し直さない（同じ失敗を無制限に繰り返さない）
  a.workWaitUntil = Math.max(a.workWaitUntil, state.tick + GAVE_UP_PAUSE);
  c(state, `結末:${r.job}:${OUTCOME_LABEL.gave_up}`);
  c(state, `時間:${r.job}`, ticks);
}

/** 品の行き先を知らせる（古い巡りの品から）。coin は売れた代金 */
export function dispose(state: SimulationWorldState, a: WorldAgent, kind: OutKind, qty: number, how: 'sold' | 'traded' | 'self' | 'given', coin = 0): void {
  if (qty <= EPS) return;
  // 開いている巡りの品を手放したなら、そこまでで作り終えとする
  if (a.workRound && a.workRound.kind === kind && a.workRound.made > EPS && !a.workLots.some((l) => l.kind === kind)) finishProduction(state, a);
  let left = qty;
  for (let i = 0; i < a.workLots.length && left > EPS; i++) {
    const lot = a.workLots[i];
    if (lot.kind !== kind || lot.left <= EPS) continue;
    const take = Math.min(lot.left, left);
    lot.left -= take;
    lot[how] += take;
    if (coin > 0) lot.coin += (coin * take) / qty;
    left -= take;
    if (lot.left <= EPS) {
      closeLot(state, a, lot, null);
      i--;
    }
  }
}

/** 結末待ちの品を閉じる。forced を渡さなければ、いちばん多かった行き先を結末とする */
function closeLot(state: SimulationWorldState, a: WorldAgent, lot: WorkLot, forced: Outcome | null): void {
  const i = a.workLots.indexOf(lot);
  if (i >= 0) a.workLots.splice(i, 1);
  let outcome: Outcome = forced ?? 'lost';
  if (!forced) {
    let best = lot.lost;
    for (const k of ['sold', 'traded', 'self', 'given'] as const) {
      if (lot[k] > best + EPS) {
        best = lot[k];
        outcome = k;
      }
    }
  }
  const ticks = Math.max(1, state.tick - lot.start);
  const used = lot.sold + lot.traded + lot.self + lot.given;
  const food = lot.kind === 'food' ? used / Math.max(1e-6, personalDailyFoodNeed(a)) : 0;
  const ok = outcome === 'sold' || outcome === 'traded' || outcome === 'self' || outcome === 'given';
  noteRound(state, a, lot.job, {
    ok,
    // 売れた代金は売れた時に Skills.noteSale がその技能の次の巡りへ積んでいる（ここで足すと二重になる）
    coin: 0,
    food,
    mat: lot.kind === 'food' ? 0 : used,
    ticks,
    miss: !ok || lot.left > EPS,
    route: `${lot.route}:${OUTCOME_LABEL[outcome]}`,
  });
  c(state, `結末:${lot.job}:${OUTCOME_LABEL[outcome]}`);
  c(state, `時間:${lot.job}`, ticks);
  c(state, `在庫を抱えた期間:${lot.job}`, Math.max(0, state.tick - lot.done));
  if (lot.coin > 0) c(state, `収入:${lot.job}`, lot.coin);
  if (lot.sold > 0) c(state, `売却量:${lot.job}`, lot.sold);
  if (lot.traded > 0) c(state, `交換量:${lot.job}`, lot.traded);
  if (lot.self > 0) c(state, `自己消費量:${lot.job}`, lot.self);
  if (lot.given > 0) c(state, `渡した量:${lot.job}`, lot.given);
  if (lot.lost > 0) c(state, `失った量:${lot.job}`, lot.lost);
  if (lot.left > EPS) c(state, `売れ残り量:${lot.job}`, lot.left);
}

/**
 * 1生活日に一度（人ごとにずらす）：手元の量と結末待ちの量を突き合わせ、足りない分は失った（傷み・盗み・知らせのない出）とする。
 * 作り終えてから UNSOLD_TICKS の間、売れも使われもしない残りは売れ残りとして閉じる。働かないまま開いている巡りは作り終える
 */
export function processWorkRounds(state: SimulationWorldState): void {
  const phase = state.tick % FOOD_DAY_TICKS;
  for (const a of state.agents) {
    const r = a.workRound;
    if (r && state.tick - r.last > IDLE_TICKS) finishProduction(state, a);
    if (a.workLots.length === 0 || a.id % FOOD_DAY_TICKS !== phase) continue;
    const kinds = new Set(a.workLots.map((l) => l.kind));
    for (const kind of kinds) {
      let short = a.workLots.filter((l) => l.kind === kind).reduce((s, l) => s + l.left, 0) - heldOf(a, kind);
      for (let i = 0; i < a.workLots.length && short > EPS; i++) {
        const lot = a.workLots[i];
        if (lot.kind !== kind || lot.left <= EPS) continue;
        const take = Math.min(lot.left, short);
        lot.left -= take;
        lot.lost += take;
        short -= take;
        if (lot.left <= EPS) {
          closeLot(state, a, lot, null);
          i--;
        }
      }
    }
    for (const lot of a.workLots.slice()) if (state.tick - lot.done >= UNSOLD_TICKS) closeLot(state, a, lot, lot.left > EPS ? 'unsold' : null);
  }
}

/** 持ち主の死：開いている巡りを作り終え、結末待ちの品は持ち主の死で失ったとして閉じる（品そのものは相続・遺物で追う。Inheritance） */
export function closeRoundsOnDeath(state: SimulationWorldState, a: WorldAgent): void {
  finishProduction(state, a);
  for (const lot of a.workLots.slice()) {
    lot.lost += lot.left;
    c(state, `持ち主の死で閉じた量:${lot.job}`, lot.left);
    lot.left = 0;
    closeLot(state, a, lot, 'lost');
  }
}

/** 原料の売り先を覚える（売れた相手・その原料を使う人を見た） */
export function noteOutlet(state: SimulationWorldState, a: WorldAgent, kind: RawKind, o: WorldAgent): void {
  const e = a.rawOutlets.find((x) => x.kind === kind && x.id === o.id);
  if (e) {
    e.x = o.x;
    e.y = o.y;
    e.t = state.tick;
    return;
  }
  a.rawOutlets.push({ kind, id: o.id, x: o.x, y: o.y, t: state.tick });
  if (a.rawOutlets.length > 4) {
    let oldest = 0;
    for (let i = 1; i < a.rawOutlets.length; i++) if (a.rawOutlets[i].t < a.rawOutlets[oldest].t) oldest = i;
    a.rawOutlets.splice(oldest, 1);
  }
}

/** 売り先の覚えが生きている間（5生活日） */
export const OUTLET_FRESH_TICKS = FOOD_DAY_TICKS * 5;

/** 生きている売り先の数 */
export function freshOutlets(state: SimulationWorldState, a: WorldAgent, kind: RawKind): number {
  let n = 0;
  for (const o of a.rawOutlets) if (o.kind === kind && state.tick - o.t <= OUTLET_FRESH_TICKS) n++;
  return n;
}

/**
 * 一度に作り終えた品（MacroTick ごとの原料・二次産業の品）：始めのティックを付けて結末待ちへ入れる。
 * 同じ仕事・品・経路で1生活日の内に始めた巡りにまとめる
 */
export function producedLot(state: SimulationWorldState, a: WorldAgent, job: SkillId, route: string, kind: OutKind, qty: number, start: number, worked: number): void {
  if (qty <= EPS) return;
  // 本人の作った品の履歴（OwnGoods）：作り終えた時点で
  noteMadeGood(state, a, job, kind, qty);
  const last = [...a.workLots].reverse().find((l) => l.job === job && l.kind === kind && l.route === route);
  if (last && start - last.start < MERGE_TICKS) {
    last.made += qty;
    last.left += qty;
    last.worked += worked;
    last.done = state.tick;
    return;
  }
  c(state, `開始:${job}`);
  a.workLots.push({ job, route, kind, start, done: state.tick, worked, made: qty, left: qty, coin: 0, sold: 0, traded: 0, self: 0, given: 0, lost: 0 });
  while (a.workLots.length > LOT_CAP) closeLot(state, a, a.workLots[0], 'unsold');
}
