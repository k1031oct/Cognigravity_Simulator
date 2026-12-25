/**
 * 伴侶形成と継続（docs/human-emergence-causal-repair-spec-2026-12-14.md 第1段階「Wの軸ごとの引力と斥力」）
 *
 *  - 伴侶形成の蓄積は相手ごとに持つ（最大4人。いちばん薄い相手から押し出す）。
 *  - 双方の W4 の絶対値は伴侶形成と継続を押し、W4 の差は摩擦になる。相手選びは w1〜w3 の引力、言葉、接触の履歴、信頼で偏る。
 *  - 新しい硬い適合閾値は置かない。乱数は使わない。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { langOf } from '../models/WorldAgent';
import { type WForce, guessedMateTerms } from './WForces';
import { guessOf } from './WInference';
import { noteWI } from './WInferenceMeter';
import { noteCausal } from './EmergenceMeter';
import { infoDistance } from '../data/informationChannels';
import { noteBondUpdate } from './AttentionMeter';
import { perceivesPerson } from './InterpreterSense';
import { noteSeenUpdate } from './CopresenceMeter';

const BOND_SLOTS = 4;
export const BOND_FADE_TICKS = 1000;
/** 伴侶の摩擦が溜まる・抜ける速さ（1ティック、近くにいる時）と、別れに至る蓄積 */
const STRAIN_RATE = 0.004;
const STRAIN_LIMIT = 1;

/**
 * 相手ごとの蓄積を足し、今の値を返す。会わない相手への蓄積はゆっくり薄れる（約1000Tickで1/e）。
 * その相手を最後に実際に見た場所とティックも持つ：更新するのは、見える距離（deedSee）以内にいて実際に知覚できた時だけ（InterpreterSense.perceivesPerson）。
 * 蓄積は接触の中で足すので、ふつうは見えているが、見えない距離なら最後に見た場所を更新せず前の記録のままにする
 */
export function addBondProgress(state: SimulationWorldState, a: WorldAgent, o: WorldAgent, gain: number): number {
  const live = (x: { v: number; t: number }): number => x.v * Math.exp(-(state.tick - x.t) / BOND_FADE_TICKS);
  // 見えた：見える距離（deedSee）の内で、既存の視界の定義で知覚できた時だけ（霧・遮蔽で知覚できなければ最後に見た場所は前のまま）
  const inDistance = Math.hypot(o.x - a.x, o.y - a.y) <= infoDistance(state.scale, 'deedSee');
  const seen = inDistance && perceivesPerson(state, a, o);
  noteSeenUpdate(state, seen, inDistance);
  let e = a.bondWith.find((x) => x.id === o.id);
  let pushedOut = false;
  if (e) {
    e.v = live(e) + Math.max(0, gain);
    e.t = state.tick;
    if (seen) markSeen(state, e, o);
    noteBondUpdate(state, a, o, gain, e.v, false);
    return e.v;
  }
  e = { id: o.id, v: Math.max(0, gain), t: state.tick, x: 0, y: 0, seen: -1 };
  if (seen) markSeen(state, e, o);
  a.bondWith.push(e);
  if (a.bondWith.length > BOND_SLOTS) {
    let weakest = 0;
    for (let i = 1; i < a.bondWith.length; i++) if (live(a.bondWith[i]) < live(a.bondWith[weakest])) weakest = i;
    a.bondWith.splice(weakest, 1);
    pushedOut = true;
    noteCausal(state, 'mate:蓄積の押し出し');
  }
  noteBondUpdate(state, a, o, gain, e.v, pushedOut);
  return e.v;
}

/** a の id への今の蓄積（会わない間の薄れを含む。足さない。記録がなければ 0） */
export function liveBondOf(state: SimulationWorldState, a: WorldAgent, id: number): number {
  const e = a.bondWith.find((x) => x.id === id);
  return e ? e.v * Math.exp(-(state.tick - e.t) / BOND_FADE_TICKS) : 0;
}

/** 相手を実際に見た：その場所とティックを覚える（見えている時だけ呼ぶ）。前に最後に見た場所に着いて相手がいなかった記録（missed）は消す */
export function markSeen(state: SimulationWorldState, e: { x: number; y: number; seen: number; missed?: number }, o: { x: number; y: number }): void {
  e.x = o.x;
  e.y = o.y;
  e.seen = state.tick;
  delete e.missed;
}

/** 言葉・接触の履歴・信頼による偏り（0.56〜1.2） */
export function bondBias(a: WorldAgent, b: WorldAgent): number {
  const tongue = langOf(a) === langOf(b) ? 1 : 0.7;
  const c = a.contacts.find((x) => x.fromId === b.id);
  const known = c ? 0.8 + 0.4 * (c.trust ?? 0.5) : 0.8;
  return tongue * known;
}

/** 伴侶のそばにいる1ティック：摩擦（W4 の差・斥力）が溜まり、W4 の絶対値と引力で抜ける。溜まり切ると別れる */
export function partnerStrainStep(state: SimulationWorldState, a: WorldAgent, p: WorldAgent, force: WForce): void {
  // W4 の差は摩擦、負の W4 は続ける力を弱める。相手の W は本人の推量で読む（判断24。推量なしは W の項 0。force も呼ぶ側で推量から計算済み）
  const g = guessOf(a, p.id);
  noteWI(state, g ? '摩擦:推量を使った（人間同士の伴侶。Tick×組）' : '摩擦:推量なしで既定（Wの項0。人間同士の伴侶。Tick×組）');
  const t = guessedMateTerms(a.w, g);
  const strain = t.friction + force.push + t.aversion;
  const hold = t.drive + force.pull;
  a.partnerStrain = Math.max(0, a.partnerStrain + STRAIN_RATE * strain - STRAIN_RATE * 0.5 * hold);
  // 身ごもっている間は別れない（胎は伴侶のいる間に育つ仕組みのため。摩擦は溜まり続ける）
  if (a.partnerStrain < STRAIN_LIMIT || a.gestationTimer > 0 || p.gestationTimer > 0) return;
  a.partnerId = null;
  p.partnerId = null;
  a.partnerStrain = 0;
  p.partnerStrain = 0;
  noteCausal(state, 'mate:摩擦で解消');
}
