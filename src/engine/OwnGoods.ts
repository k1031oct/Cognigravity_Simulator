/**
 * 本人の作った・売った品の履歴（2026-12-20。設計判断項目6「職→品の固定表を、本人の作った・売った履歴から決まる形へ」）
 *
 * ある人が何を作る人かは、その職の名ではなく、その人自身が実際に作り・売ってきたことから決まる（社会は人物から）。
 * 書くのは三か所だけ（使った：2026-12-21 判断14）：
 *  - 作った：仕事の一巡りが品を持って作り終えた時（WorkRounds.finishProduction・producedLot。作った量が0の巡りは書かない）
 *  - 売った：売り買いが成った時の売り手（Trade.noteDeal）・交換で品を渡した側（Trade.noteBarter）
 *  - 使った（原料の欄だけ）：本人の仕事で手元の原料を使った時（OwnedStock.useOwn・Medicine の治療の薬草）
 * 置き場は本人（WorldAgent.ownGoods）。品（手元の欄＝WorkRounds.OutKind）と、その時の働き方（作った巡りの技能／売った時の本人の職）
 * の組ごとに1件。最後に作った・売った場所と時刻を持つ（rawOutlets・ownWants と同じ持ち方）。
 * 減衰・忘却はしない：技能の習熟（level・uses・earned）と同じく「作った・売ったことがある」は本人の事実として残る。
 * 組の数は品の種類×働き方で閉じるので、件数の上限は置かない。新しい値はない。
 * 世界の集計・他人の履歴・職の名からは決めない。履歴のない人の既定は「作った・売った品なし」。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { TradeKind } from '../models/CommerceTypes';
import type { JobId } from '../data/ecologyAndIndustries';
import { isJobSkill, type SkillId } from '../models/SkillTypes';
import { outKindOf, type OutKind } from './WorkRounds';
import { bumpFamily } from './FamilyMeter';

export interface OwnGood {
  /** 品（手元の欄。手袋と歯車は同じ「細工物」の欄） */
  out: OutKind;
  /** 作った巡りの技能／売った時の本人の職（無職で売ったなら null） */
  job: SkillId | null;
  /** 作った量の累計 */
  made: number;
  /** 売れた回数の累計 */
  sold: number;
  /**
   * 原料の欄だけ：本人の仕事でその原料を使った量の累計（2026-12-21 判断14。作るのに使った履歴。OwnRawUse）。
   * made・sold とは別に数え、作った・売った品の読み手（hasOwnGood・ownWorkFor・ownKindsUnder）には入れない
   */
  used: number;
  /** 売れた時の売り買いの品の名（細工物を手袋として売ったか歯車として売ったか） */
  soldKinds: TradeKind[];
  /** 最後に作った・売った場所と時刻 */
  x: number;
  y: number;
  t: number;
}

/** 測定の欄の接頭辞（FamilyMeter.bumpFamily。判断へは戻さない） */
export const OG = '本人の品:';
export const noteOwnGoods = (state: SimulationWorldState, key: string): void => bumpFamily(state, `${OG}${key}`);

function entryOf(a: WorldAgent, out: OutKind, job: SkillId | null, state: SimulationWorldState): OwnGood {
  let e = a.ownGoods.find((g) => g.out === out && g.job === job);
  if (!e) {
    e = { out, job, made: 0, used: 0, sold: 0, soldKinds: [], x: a.x, y: a.y, t: state.tick };
    a.ownGoods.push(e);
  }
  return e;
}

/** 作り終えた（一巡りの品が結末待ちへ入った時点） */
export function noteMadeGood(state: SimulationWorldState, a: WorldAgent, job: SkillId, out: OutKind, qty: number): void {
  if (qty <= 1e-6) return;
  const e = entryOf(a, out, job, state);
  e.made += qty;
  e.x = a.x;
  e.y = a.y;
  e.t = state.tick;
  noteOwnGoods(state, `記録:作った:${out}`);
}

/** 本人の仕事で原料を使った（OwnedStock.useOwn・Medicine の治療の薬草。使い残して手元へ戻した分は負の qty で戻す） */
export function noteUsedGood(state: SimulationWorldState, a: WorldAgent, out: OutKind, qty: number): void {
  if (Math.abs(qty) <= 1e-9) return;
  const e = entryOf(a, out, a.job, state);
  e.used = Math.max(0, e.used + qty);
  if (qty > 0) {
    e.x = a.x;
    e.y = a.y;
    e.t = state.tick;
    noteOwnGoods(state, `記録:使った:${out}`);
  } else noteOwnGoods(state, `記録:使い残して戻した:${out}`);
}

/** 売れた（売り買いの成った売り手） */
export function noteSoldGood(state: SimulationWorldState, s: WorldAgent, kind: TradeKind): void {
  const e = entryOf(s, outKindOf(kind), s.job, state);
  e.sold++;
  if (!e.soldKinds.includes(kind)) e.soldKinds.push(kind);
  e.x = s.x;
  e.y = s.y;
  e.t = state.tick;
  noteOwnGoods(state, `記録:売った:${kind}`);
}

/** 本人がその品を作った・売った記録（made：作った記録だけ） */
function goodsOf(a: WorldAgent, kind: TradeKind, madeOnly: boolean): OwnGood[] {
  const out = outKindOf(kind);
  return a.ownGoods.filter((g) => g.out === out && (madeOnly ? g.made > 0 : g.made > 0 || g.sold > 0));
}

/** 本人がその品を作った・売ったことがあるか */
export const hasOwnGood = (a: WorldAgent, kind: TradeKind): boolean => goodsOf(a, kind, false).length > 0;

/**
 * 本人の履歴で、その品を作った・売った働き方。今の職で作った・売った記録があれば今の職、なければいちばん最近の記録の働き方。
 * jobsOnly：職の働き方（JobId）だけを見る。madeOnly：作った記録だけを見る。記録がなければ null
 */
export function ownWorkFor(a: WorldAgent, kind: TradeKind, opt: { jobsOnly?: boolean; madeOnly?: boolean } = {}): SkillId | null {
  const gs = goodsOf(a, kind, opt.madeOnly ?? false).filter((g) => g.job !== null && (!opt.jobsOnly || isJobSkill(g.job)));
  if (gs.length === 0) return null;
  if (a.job !== null && gs.some((g) => g.job === a.job)) return a.job;
  let best = gs[0];
  for (const g of gs) if (g.t > best.t) best = g;
  return best.job;
}

/** 手元の欄から売り買いの品の名へ（その欄の品を売る時の名。WorkRounds.outKindOf の逆） */
function tradeKindsOf(out: OutKind): TradeKind[] {
  switch (out) {
    case 'wares':
      return ['gloves', 'gear'];
    case 'tools':
      return ['tool'];
    case 'weapons':
      return ['weapon'];
    default:
      return [out];
  }
}

/** 本人がその働き方で作った・売った品（売り買いの品の名。売れた名があればその名、なければ欄の品の名） */
export function ownKindsUnder(a: WorldAgent, job: JobId): TradeKind[] {
  const ks = new Set<TradeKind>();
  for (const g of a.ownGoods) {
    if (g.job !== job || (g.made <= 0 && g.sold <= 0)) continue;
    for (const k of g.soldKinds.length > 0 ? g.soldKinds : tradeKindsOf(g.out)) ks.add(k);
  }
  return [...ks];
}
