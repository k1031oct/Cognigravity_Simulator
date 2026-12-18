/**
 * 通訳を頼っている者は、通訳のそばへ寄る（反応の力。座標は動かさず、通常移動が押す。ReactionMove）。
 *
 * 寄る先は、いま知覚している通訳の位置、でなければ本人が覚えている最後に見た場所だけ（InterpreterSense）。
 * 知覚していない通訳の今の位置は使わない。保持している場所に着いて通訳が見えなければ、それ以上は寄らず、追尾もしない。
 * 世界に脅威がいるかどうか（全体の門）は使わない：本人に見えている脅威か、本人の記憶に残る脅威の場所があるときだけ寄る
 * （寄る距離・止まる距離は従来のまま：止まる距離 INTERPRETER_NEAR の半分・遠すぎる 0.2）。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { INTERPRETER_NEAR } from './BeastTalk';
import { personFix } from './InterpreterSense';
import { noteFollow, noteFollowArrivedAbsent, noteFollowGate } from './InterpreterMeter';
import { setReaction } from './ReactionMove';

/** 通訳を頼る関係が続いている者の、この Tick の寄る先を置く。aware＝本人に見えている脅威か、記憶に残る脅威の場所があるか */
export function followInterpreter(state: SimulationWorldState, a: WorldAgent, aware: boolean): void {
  const s = a.spatial;
  if (s.interpreterId === null || s.interpreterUntil <= state.tick) return;
  noteFollowGate(state, a, aware);
  if (!aware) {
    noteFollow(state, a, '本人の脅威の情報がなく寄らない（見えている脅威も記録の場所もない）', null, null);
    return;
  }
  const o = state.agents.find((x) => x.id === s.interpreterId);
  const fix = personFix(state, a, s.interpreterId, o);
  if (!fix) {
    noteFollow(state, a, '情報なし非反応（見えず、見た記録もない）', null, null);
    return;
  }
  const d = Math.hypot(fix.x - a.x, fix.y - a.y);
  // 測定のみ：保持している場所と、通訳の今の実際の位置との比較
  const actual = o ? { x: o.x, y: o.y } : null;
  if (d <= INTERPRETER_NEAR * 0.5) {
    noteFollow(state, a, '止まる距離の内（寄らない）', fix, actual);
    if (fix.how === 'held') noteFollowArrivedAbsent(state, a);
    return;
  }
  if (d > 0.2) {
    noteFollow(state, a, '遠すぎて寄らない（既存の0.2超）', fix, actual);
    return;
  }
  noteFollow(state, a, fix.how === 'perceived' ? '知覚中（見えている通訳へ）' : '保持している場所（最後に見た場所へ）', fix, actual);
  setReaction(state, a, {
    x: fix.x, y: fix.y, mode: 'approach', stop: INTERPRETER_NEAR * 0.5,
    kind: fix.how === 'perceived' ? '通訳（見えている）' : '通訳（最後に見た場所）', action: '通訳のそばへ',
  });
}
