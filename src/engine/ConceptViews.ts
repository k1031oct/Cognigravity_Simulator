/**
 * 概念への個人別評価（docs/learning-cycle-spec-2026-12-10.md 11章）
 *
 * - 評価は（個体 × 概念）で持ち、値・根拠（直接経験か伝聞か）・出所・いつ付けたか・何人から聞いたかを持つ
 * - 直接の評価は使ったときの結果に、評価者の w3（社会・貨幣：仕組みを好むか）の傾きが乗る
 * - 伝聞は語り手への信頼と聞き取りの正確さで割り引かれ、正確さが低いと大げさに化ける。悪い評価ほどよく語られる（不満の非対称）
 * - 記憶は器なので評価も枠を争い（6つまで）、伝聞は速く薄れる。有名な概念＝多くの個体の器に残り続けている概念
 * - 世界の内側に評判の値は置かない。外から数えた時だけ見える（分布と密度）
 * 語り手への信頼（AgentLearning.trust）も同じ保存のパターンで扱う。
 */

import { isSocialBeing } from '../models/SpeciesSociety';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { PersonalView } from '../models/LearningTypes';
import { clamp } from '../utils/math';
import { learningOf } from './LearningVectors';
import { bumpInfoLearn } from './InfoLearnMeter';

/** 概念への評価を持てる数 */
const MAX_VIEWS = 6;
/** 見直しごとに薄れる割合（伝聞は速く、直接の経験はゆっくり） */
const HEARSAY_KEEP = 0.9;
const DIRECT_KEEP = 0.98;
/** 直接の経験1回で評価が結果へ寄る割合 */
const EXPERIENCE_STEP = 0.25;
/** 評価者の w3 が評価を傾ける強さ */
const W3_TILT = 0.3;
/** これ未満の正確さで聞くと、評価が大げさに化ける */
const EXAGGERATE_BELOW = 0.6;

function evict(views: Map<number, PersonalView>): void {
  if (views.size <= MAX_VIEWS) return;
  // 伝聞のうち弱い評価から、なければいちばん弱い評価から忘れる（同じなら古いもの）
  let worstKey = -1;
  let worst: PersonalView | null = null;
  for (const [k, v] of views) {
    const rank = (x: PersonalView): number => (x.basis === 'hearsay' ? 0 : 1) * 10 + Math.abs(x.value);
    if (!worst || rank(v) < rank(worst) || (rank(v) === rank(worst) && v.tick < worst.tick)) {
      worst = v;
      worstKey = k;
    }
  }
  views.delete(worstKey);
}

/** 自分で使った・自分の身に起きた結果で評価を付け直す（outcome +1 役に立った／−1 役に立たなかった） */
export function experienceConcept(state: SimulationWorldState, a: WorldAgent, conceptId: number, outcome: number): void {
  if (!isSocialBeing(a)) return;
  const L = learningOf(a);
  const old = L.conceptViews.get(conceptId);
  const target = clamp(outcome + W3_TILT * a.w[2], -1, 1);
  const base = old && old.basis === 'direct' ? old.value : old ? old.value * 0.5 : 0;
  if (!old || old.basis !== 'direct') state.learning.stats.viewsDirect++;
  L.conceptViews.set(conceptId, { value: base + EXPERIENCE_STEP * (target - base), basis: 'direct', sourceId: null, tick: state.tick, sources: 1, named: old?.named });
  evict(L.conceptViews);
}

/** 本人がこの概念を名で呼ぶようになった（定着を見届けた担い手・名で語る人から聞いた人。2026-12-20 その11） */
export function nameConcept(state: SimulationWorldState, a: WorldAgent, conceptId: number): void {
  const v = a.learning?.conceptViews.get(conceptId);
  if (!v || v.named) return;
  v.named = true;
  bumpInfoLearn(state, '概念の名:本人が名で呼ぶようになった（延べ人）');
}

/**
 * 語り手の評価を聞く。直接の経験がある人は伝聞で上書きしない。
 * 新しい出所から聞くたびに出所の数が増える（複数の出所に行き当たること＝評判の密度）
 */
export function hearConcept(state: SimulationWorldState, listener: WorldAgent, speakerId: number, conceptId: number, value: number, fidelity: number, speakerNamed = false): PersonalView | null {
  const L = learningOf(listener);
  const old = L.conceptViews.get(conceptId);
  // 名で語る人から聞けば、聞き手もその名で呼ぶ（直接の経験がある人も名は覚える。評価の値は伝聞で上書きしない）
  if (old?.basis === 'direct') {
    if (speakerNamed) {
      bumpInfoLearn(state, '概念の名:名で語る人から聞いて名を覚えた（直接の経験あり）');
      nameConcept(state, listener, conceptId);
    }
    return null;
  }
  const trust = L.trust.get(speakerId)?.value ?? 0.5;
  let heard = value * fidelity * (0.5 + trust);
  if (fidelity < EXAGGERATE_BELOW) heard *= 1.3;
  heard = clamp(heard, -1, 1);
  const sameSource = old?.sourceId === speakerId;
  const sources = (old?.sources ?? 0) + (sameSource ? 0 : 1);
  const merged = old ? (old.value * (sources - 1) + heard) / sources : heard;
  if (!old) state.learning.stats.viewsHearsay++;
  const named = (old?.named ?? false) || speakerNamed;
  if (speakerNamed && !old?.named) bumpInfoLearn(state, '概念の名:名で語る人から聞いて名を覚えた（伝聞）');
  const view: PersonalView = { value: clamp(merged, -1, 1), basis: 'hearsay', sourceId: speakerId, tick: state.tick, sources, named };
  L.conceptViews.set(conceptId, view);
  evict(L.conceptViews);
  return L.conceptViews.get(conceptId) ?? null;
}

/** 評価が薄れる（見直しごと）。ほとんど残っていない評価は器から落ちる */
export function fadeViews(a: WorldAgent): void {
  const views = a.learning?.conceptViews;
  if (!views || views.size === 0) return;
  for (const [k, v] of [...views]) {
    v.value *= v.basis === 'hearsay' ? HEARSAY_KEEP : DIRECT_KEEP;
    if (Math.abs(v.value) < 0.05) views.delete(k);
  }
}

/**
 * 語りたい評価：悪い評価（不満は伝わりやすい）はいつでも、良い評価は本人が名で呼んでいる概念だけ
 * （2026-12-20 その11 から、世界の登録簿の「名前付き」の印ではなく、語る本人の評価に残る名で決める）
 */
export function viewToTell(a: WorldAgent): { conceptId: number; view: PersonalView } | null {
  let best: { conceptId: number; view: PersonalView } | null = null;
  for (const [conceptId, view] of a.learning?.conceptViews ?? []) {
    const tellable = view.value <= -0.3 || (view.value >= 0.3 && view.named === true);
    if (!tellable) continue;
    if (!best || Math.abs(view.value) > Math.abs(best.view.value) || (Math.abs(view.value) === Math.abs(best.view.value) && conceptId < best.conceptId)) best = { conceptId, view };
  }
  return best;
}
