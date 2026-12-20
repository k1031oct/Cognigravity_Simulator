/**
 * 持ち主と場所のある在庫（docs/human-emergence-causal-repair-spec-2026-12-14.md 第1段階「世界倉庫の廃止」、
 * docs/human-emergence-stage1-fix-spec-2026-12-14.md 2・4章）
 *
 * 原料・食料・製品・塩貨は、採取者・保管者・住まい・工房の本人の手元（WorldAgent.larder）にだけある。
 * 作り手は手元の原料を使う。足りなければ仕事は止まり、本人が原料の買い付け（Carrying の supply）に出る。
 * 止まった仕事は、一定の間（WAIT_TICKS）同じ不足のまま試し直さない。遠くの持ち主から手元へ即時に移す道はない。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { RawKind } from '../models/CommerceTypes';
import { noteCausal } from './EmergenceMeter';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { dispose } from './WorkRounds';
import { noteUsedGood } from './OwnGoods';

export type RawField = RawKind;

/** 原料が足りずに止まった仕事を試し直すまでの間（2生活日） */
const WAIT_TICKS = FOOD_DAY_TICKS * 2;

/** 原料が足りずに止まっている間か（止まっている間は仕事を試さない） */
export function waitingForSupply(state: SimulationWorldState, a: WorldAgent): boolean {
  return state.tick < a.workWaitUntil;
}

/**
 * 手元の原料を使う。足りなければ使えるだけ使い、残りを買い付けの望みにして、仕事をしばらく止める。使えた量を返す
 */
export function useOwn(state: SimulationWorldState, a: WorldAgent, field: RawField, want: number, route: string): number {
  if (want <= 1e-9) return 0;
  const use = Math.min(a.larder[field], want);
  a.larder[field] -= use;
  noteFlow(state, field, 'consumed', use);
  // 自分で採った・掘った原料を自分の仕事で使った（一巡りの結末：自己消費。WorkRounds）
  dispose(state, a, field, use, 'self');
  // 本人の仕事で使った原料の履歴（OwnGoods の used。判断14：その原料を「使う人」かは本人のこの履歴で決まる）
  if (use > 1e-9) noteUsedGood(state, a, field, use);
  if (use < want - 1e-6) {
    noteCausal(state, `work:${route}:原料不足で停止`);
    a.workWaitUntil = state.tick + WAIT_TICKS;
    if (!a.supplyWant) a.supplyWant = { kind: field, qty: (want - use) * 4, since: state.tick };
  }
  return use;
}

/**
 * いま仕事場にいるか（HumanBehavior.markWork が今のティックか直前に記録した）。
 * 海・山の民も、職へ向かって（NativeSocialLife）仕事場に着いて働いたティックだけ。生理の引き・移動・休息・越境・残留の間は働いたことにしない
 */
export function atWorkNow(state: SimulationWorldState, a: WorldAgent): boolean {
  return state.tick - a.atWorkTick <= 1;
}

/** 前の MacroTick から仕事場で働いた割合（0〜1）。1生活日の働く時間（約16ティック）を40ティックに割った分を満とする（種族を問わない） */
export function workShare(a: WorldAgent, macroTicks: number): number {
  return Math.min(1, a.workedTicks / Math.max(1, macroTicks * 0.4));
}

/** 持ち主のいなくなった塩貨・品（組織の解散など）：持ち主不在の在庫は残さず、失われた件数を数える */
export function lostWithoutOwner(state: SimulationWorldState, what: string, amount: number): void {
  if (amount > 1e-6) noteCausal(state, `stock:持ち主なく失われた:${what}`, 1);
}

/** 原料の流れ（生産・消費・売却・買い付け）。量を数える（測定器のみ） */
export function noteFlow(state: SimulationWorldState, field: string, what: 'produced' | 'consumed' | 'sold' | 'minted_coin' | 'traded_coin', qty: number): void {
  if (Math.abs(qty) > 1e-9) noteCausal(state, `flow:${field}:${what}`, qty);
}
