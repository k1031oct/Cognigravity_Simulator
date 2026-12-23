/**
 * 社会の者の脅威への反応（逃げる・向かう・通訳のそばへ寄る）を、既存の通常移動（AgentInteraction.applyAgentInteractionsAndMovement）へ通す。
 *
 * 反応を決める側（ThreatReaction・InterpreterFollow）は、座標を動かさず「向かう点・離れる点」だけをこの Tick の終わりに置く（setReaction）。
 * 次の Tick の通常移動が、その点へ（離れる点からは離れる向きへ）押す力を速度へ足す。力の大きさは目標へ押す力と同じ
 * ＝ 身体の速さ（bodySpeed）× 足元・勾配・荷・風・霧による歩みの倍率（bodyPace。疲れも同じ）。
 * 速度の減衰（0.84）と世界の物理境界（0.04〜0.96）・崩れた穴に閉じ込められていれば動けないことも、通常移動のまま。
 * 目標（本人の判断の行き先）は書き換えない：身体・生理・環境の既存の優先は、そのまま効く（反応の力は目標へ押す力へ足されるだけ）。
 * 置く点は、見えている脅威のその Tick の位置、本人の記憶に残る場所、通訳の見えている位置か最後に見た場所だけ。見えていない相手の今の位置は置かない。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { BODY_PUSH, BODY_PUSH_SALTED } from '../data/timeScale';
import { bodyPace } from './space/SpatialMovement';

export type ReactionMode = 'flee' | 'approach';
export type ReactionKind = '見えている脅威' | '記録の場所' | '通訳（見えている）' | '通訳（最後に見た場所）';

export interface ReactionGoal {
  /** 向かう点・離れる点 */
  x: number;
  y: number;
  mode: ReactionMode;
  /** 向かう時、この距離の内では押さない（目標へ押す力の止まる距離と同じ働き） */
  stop: number;
  kind: ReactionKind;
  action: string;
  /** 置いた Tick（次の拍で置き直されるまで通常移動が読む） */
  tick: number;
}

/** 身体の速さ（動作 1 Tick に速度へ足す押し。目標へ押す力と反応の力で共通）。塩化が進むと遅い */
export const bodySpeed = (a: WorldAgent): number => (a.saltLevel > 30 ? BODY_PUSH_SALTED : BODY_PUSH) * (a.speedFactor || 1);

/** 前の Tick に置いた点を消す（反応を決める側が Tick の初めに呼ぶ。通常移動はそれより前に読み終えている） */
export function beginReactions(state: SimulationWorldState): void {
  state.reactionGoals.clear();
}

export function setReaction(state: SimulationWorldState, a: WorldAgent, g: Omit<ReactionGoal, 'tick'>): void {
  const list = state.reactionGoals.get(a.id);
  const goal: ReactionGoal = { ...g, tick: state.tick };
  if (list) list.push(goal);
  else state.reactionGoals.set(a.id, [goal]);
}

/** 置かれた点が効くのは、置いた拍の残りと、次の拍の判断が置き直すまでの間だけ */
const isLive = (state: SimulationWorldState, g: ReactionGoal): boolean => g.tick >= state.tick - 1;

/** これからの移動が読む点が、誰かに置かれているか（早送りの静けさ。FastForward） */
export function hasPendingReactions(state: SimulationWorldState): boolean {
  for (const list of state.reactionGoals.values()) if (list.some((g) => isLive(state, g))) return true;
  return false;
}

export interface ReactionPush {
  /** 速度へ足した分 */
  dx: number;
  dy: number;
  goals: ReactionGoal[];
  /** 閉じ込められていて動けなかった点の数 */
  trapped: number;
}

/** 通常移動の中で呼ぶ：前の Tick に置かれた点の分だけ、速度へ足す量を返す（なければ null） */
export function reactionPush(state: SimulationWorldState, a: WorldAgent, dtBeats = 1): ReactionPush | null {
  const list = state.reactionGoals.get(a.id);
  if (!list) return null;
  const out: ReactionPush = { dx: 0, dy: 0, goals: [], trapped: 0 };
  for (const g of list) {
    if (!isLive(state, g)) continue;
    const dx = g.x - a.x;
    const dy = g.y - a.y;
    const d = Math.hypot(dx, dy);
    if (d < 1e-6 || (g.mode === 'approach' && d <= g.stop)) continue;
    out.goals.push(g);
    if (a.spatial.trapped) {
      out.trapped++;
      continue;
    }
    const sign = g.mode === 'approach' ? 1 : -1;
    const ux = (sign * dx) / d;
    const uy = (sign * dy) / d;
    const mul = bodyPace(state, a, ux, uy, d, dtBeats, false);
    out.dx += ux * bodySpeed(a) * mul;
    out.dy += uy * bodySpeed(a) * mul;
  }
  return out.goals.length > 0 ? out : null;
}
