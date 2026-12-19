/**
 * 測定のみ：共同体の加入・誘い・離脱が、本人の何を根拠にしたかを数える（CommunityPatterns.processCommunities）。判断・移動へは戻さない。
 * 値は state.familyMeter.counts の「共同体:」から始まる欄（FamilyMeter.bumpFamily）。
 *
 * カウンタの定義（増やす場所）：
 *  - 「共同体:加入:<芽を立てた|既存の共同体に加わった>:<相手の出どころ>」：見直しの日の本人が、知覚した相手（既存の視界 perceivesPerson、
 *      既存の距離 deedSee×0.6 の内）と目的が合って加わった・芽を立てた時に1回。相手の出どころ＝その相手が本人の接触の記憶（contacts：会話・記録）にいたか
 *  - 「共同体:誘い:<相手の出どころ>」：帰属を重んじる構成員が、知覚した相手を誘って加えた時に1回
 *  - 「共同体:加入の候補:<知覚できた|距離内だが知覚できず候補にしなかった>」：既存の距離の内にいた候補ごと
 *  - 「共同体:離脱:<根拠>」：抜けた時に1回。根拠＝目的が変わり斥力が上回った（接触の記憶／そばで知覚した仲間）・
 *      知っている仲間の居場所がすべて遠い（知覚・最後に見た場所）・仲間の居場所を一人も知らない
 *  - 「共同体:離脱の判定:<…>」：見直しごと。仲間の居場所の知り方（知覚／最後に見た場所／知らない）の人数の延べ
 *  - 「共同体:比較（測定のみ）:旧（構成員の現在位置の平均）なら…」：比較の測定が on の時だけ、旧の判定と食い違った件数（判断には使わない）
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { bumpFamily } from './FamilyMeter';

const srcOf = (a: WorldAgent, o: WorldAgent): string =>
  a.contacts.some((c) => c.fromId === o.id) ? '知覚した相手（接触の記憶あり）' : '知覚した相手（接触の記憶なし）';

export function noteCommunityJoin(state: SimulationWorldState, a: WorldAgent, o: WorldAgent, bud: boolean): void {
  bumpFamily(state, `共同体:加入:${bud ? '芽を立てた' : '既存の共同体に加わった'}:${srcOf(a, o)}`);
}

export function noteCommunityInvite(state: SimulationWorldState, inviter: WorldAgent, o: WorldAgent): void {
  bumpFamily(state, `共同体:誘い:${srcOf(inviter, o)}`);
}

export function noteJoinCandidate(state: SimulationWorldState, perceived: boolean): void {
  bumpFamily(state, `共同体:加入の候補:${perceived ? '知覚できた' : '距離内だが知覚できず候補にしなかった'}`);
}

export type LeaveBasis =
  | '目的が変わり斥力が上回った（接触の記憶）'
  | '目的が変わり斥力が上回った（そばで知覚した仲間）'
  | '知っている仲間の居場所がすべて遠い（知覚・最後に見た場所）'
  | '仲間の居場所を一人も知らない（知覚も最後に見た場所もない）';

export function noteCommunityLeave(state: SimulationWorldState, basis: LeaveBasis): void {
  bumpFamily(state, `共同体:離脱:${basis}`);
}

export function noteLeaveReview(state: SimulationWorldState, perceived: number, held: number, unknown: number): void {
  bumpFamily(state, '共同体:離脱の判定:見直し');
  bumpFamily(state, '共同体:離脱の判定:仲間の居場所:知覚（延べ人）', perceived);
  bumpFamily(state, '共同体:離脱の判定:仲間の居場所:最後に見た場所（延べ人）', held);
  bumpFamily(state, '共同体:離脱の判定:仲間の居場所:知らない（延べ人）', unknown);
}

/** 比較のためだけ：旧の判定（構成員の現在位置の平均から near×4 より遠いと離れる）と今の判定が食い違った件数 */
export function noteLeaveCompare(state: SimulationWorldState, oldLeave: boolean, nowLeave: boolean): void {
  if (oldLeave === nowLeave) return;
  bumpFamily(state, `共同体:比較（測定のみ）:${oldLeave ? '旧（構成員の現在位置の平均）なら離れていたが今は留まった' : '旧（構成員の現在位置の平均）なら留まっていたが今は離れた'}`);
}
