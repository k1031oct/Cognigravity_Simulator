/**
 * W の軸ごとの引力と斥力（docs/human-emergence-causal-repair-spec-2026-12-14.md 第1段階「Wの軸ごとの引力と斥力」）
 *
 * W は人の価値観の二面性を4つに分けたもの。受け手 A から見た相手 B との関係を4成分で読む。
 *
 *   q_k = A_k × B_k + λ × A_k × (M B)_k / 2
 *
 * M は Relations.ASYMMETRIC_W（受け手の軸 × 送り手の軸、同じ軸どうしは0）。同軸成分は引力と斥力にだけ使い、
 * W そのものの変化は従来どおり（Relations・AgentInteraction）。乱数は使わない。
 *
 *  - 正の成分の和を引力、負の成分の大きさの和を斥力として別々に返す。両方が高い関係を中立にしない。
 *  - ふだんの接近・回避・相手選びは w1〜w3 の3成分だけ。W4 は特定の相手への引力ではなく「子や関係を残したい力」として
 *    伴侶にだけ使う（mateDrive・mateFriction）。
 *  - 近似率 S = (1 + cos) / 2（utils/math の calcAffinity）は表示と旧結果との比較にだけ残し、行動決定に使わない。
 *  - 集団の平均 W は使わない。集団との関係は、実際に接触した相手ごとの引力・斥力を別々に積む（groupForces）。
 */

import type { CognitionVector } from '../models/types';
import type { WorldAgent } from '../models/WorldAgent';
import { ASYMMETRIC_W } from './Relations';
import { clamp } from '../utils/math';

/** λ：非対称の重みの効き（指示書に値がないので 1。ユーザー承認のおすすめ案、2026-12-14） */
export const W_LAMBDA = 1;
/**
 * 引力・斥力の和を 0〜1 に収める尺度。1成分の最大は 2（同軸 1 ＋ 非対称 1）、3成分で 6 だが、
 * 生きている人の |W| は平均0.33程度（シード1000・1500Tickの実測）で、引力の95%点が和0.26程度なので、和 0.5 を 1 とする（仮）
 */
const FORCE_SCALE = 0.5;

/** 4成分 q_k（受け手 a から見た相手 b） */
export function wComponents(a: CognitionVector, b: CognitionVector, lambda = W_LAMBDA): [number, number, number, number] {
  const q: [number, number, number, number] = [0, 0, 0, 0];
  for (let k = 0; k < 4; k++) {
    let mb = 0;
    for (let j = 0; j < 4; j++) mb += ASYMMETRIC_W[k][j] * b[j];
    q[k] = a[k] * b[k] + (lambda * a[k] * mb) / 2;
  }
  return q;
}

export interface WForce {
  /** 引力（0〜1）：接近・接触の持続・相手や場所の選択 */
  pull: number;
  /** 斥力（0〜1）：回避・摩擦・対立・関係の解消 */
  push: number;
}

/** 受け手 a から見た相手 b への引力と斥力（w1〜w3） */
export function wForce(a: CognitionVector, b: CognitionVector): WForce {
  const q = wComponents(a, b);
  let pull = 0;
  let push = 0;
  for (let k = 0; k < 3; k++) {
    if (q[k] > 0) pull += q[k];
    else push -= q[k];
  }
  return { pull: clamp(pull / FORCE_SCALE, 0, 1), push: clamp(push / FORCE_SCALE, 0, 1) };
}

export const pullOf = (a: CognitionVector, b: CognitionVector): number => wForce(a, b).pull;
export const pushOf = (a: CognitionVector, b: CognitionVector): number => wForce(a, b).push;

/**
 * 実際に接触した相手たちとの引力・斥力を別々に積む（集団平均 W の代わり）。
 * members のうち a が接触の記憶を持つ人だけを数え、記憶の強さで重みを付ける。知らない相手しかいなければ null
 */
export function groupForces(a: WorldAgent, members: readonly WorldAgent[]): WForce | null {
  let pull = 0;
  let push = 0;
  let wsum = 0;
  for (const c of a.contacts) {
    const m = members.find((x) => x.id === c.fromId);
    if (!m || m.id === a.id) continue;
    const f = wForce(a.w, m.w);
    const w = Math.max(0.05, c.strength);
    pull += f.pull * w;
    push += f.push * w;
    wsum += w;
  }
  return wsum > 0 ? { pull: pull / wsum, push: push / wsum } : null;
}

/** その場にいる（見えている）相手たちとの引力・斥力の平均（接触の記憶がない時、実際にそばにいる人から読む） */
export function presentForces(a: WorldAgent, present: readonly WorldAgent[]): WForce | null {
  let pull = 0;
  let push = 0;
  let n = 0;
  for (const m of present) {
    if (m.id === a.id) continue;
    const f = wForce(a.w, m.w);
    pull += f.pull;
    push += f.push;
    n++;
  }
  return n > 0 ? { pull: pull / n, push: push / n } : null;
}

/** W4：子や関係を残したい力。双方の |W4| が伴侶形成と継続を押す（0〜1） */
export function mateDrive(a: CognitionVector, b: CognitionVector): number {
  // 継ぐ欲は正の W4 だけ（負の W4 は駆動にならない。docs/human-emergence-stage1-fix-spec-2026-12-14.md 5章）
  return (Math.max(0, a[3]) + Math.max(0, b[3])) / 2;
}

/** 負の W4（継ぐことへの背き）は、結びつきを続ける力を弱める（0〜1） */
export function mateAversion(a: CognitionVector, b: CognitionVector): number {
  return (Math.max(0, -a[3]) + Math.max(0, -b[3])) / 2;
}

/** W4 の差は摩擦（0〜1） */
export function mateFriction(a: CognitionVector, b: CognitionVector): number {
  return Math.abs(a[3] - b[3]) / 2;
}

/**
 * 相手の W を、本人の推量 guess（WInference.guessOf。本人の接触の記憶の guessW）で読む引力・斥力（2026-12-21 判断24。M-09・M-10）。
 * 推量が無ければ既存の既定の形（Relations.noteContact・SpeakerTrust・BeliefMissions・VoiceResponder と同じ）：W 由来の引力・斥力は 0
 */
export function guessedForce(a: CognitionVector, guess: CognitionVector | null): WForce {
  return guess ? wForce(a, guess) : { pull: 0, push: 0 };
}

/** 伴侶の W4 の項（mateDrive・mateFriction・mateAversion）。相手の W4 は本人の推量で読む。推量が無ければ既定の形（W の項 0） */
export interface MateTerms {
  drive: number;
  friction: number;
  aversion: number;
}
export function guessedMateTerms(a: CognitionVector, guess: CognitionVector | null): MateTerms {
  if (!guess) return { drive: 0, friction: 0, aversion: 0 };
  return { drive: mateDrive(a, guess), friction: mateFriction(a, guess), aversion: mateAversion(a, guess) };
}

/** 斥力が引力を上回る（回避・対立の向き。旧「近似率が低い」の置き換え） */
export function pushOverPull(a: CognitionVector, b: CognitionVector): boolean {
  const f = wForce(a, b);
  return f.push > f.pull;
}

/** 引力があり、斥力が引力を上回らない（接近・受け入れの向き。旧「近似率が高い」の置き換え。硬い閾値は置かない） */
export function drawnBy(a: CognitionVector, b: CognitionVector): boolean {
  const f = wForce(a, b);
  return f.pull > 0 && f.pull >= f.push;
}
