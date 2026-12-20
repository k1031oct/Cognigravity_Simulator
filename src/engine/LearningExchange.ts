/**
 * 二層の評価の伝播と、成功パターンの伝播（docs/learning-cycle-spec-2026-12-10.md 3章・5章）
 *
 * - 利用者評価（患者の事後の評価）は、患者が治療者に会えた時だけ届く。届かなければ提供側の自己評価で確定する。
 *   患者は届くまで、自分の今の状態と比べ直し続ける（窓は時間ではなく、利用者評価が届いた時点で本確定する）
 * - 治療者が亡くなっていても、同じ系譜の仮説を持つ人（教わった人）に届けばその人の仮説が修整される（寿命を超えた評価）
 * - 悪い評価は不満として伝わる動機が強いので、人づてに運ばれる（2回まで）。良い評価は本人からしか届かない
 * - 成功パターン（帰属の確かな成功が1回分以上・信頼度0.6以上の仮説）は会話で近くの人に語られる。受け手は自分の問題の記憶と照合してから
 *   取り込む。照合できない人でも、知性が低ければ名の知れた語り手の仮説を鵜呑みにすることがある（誤った仮説も広がる）
 * - 語り手への信頼は、伝え聞いた仮説が当たったか外れたかで受け手ごとに学習される（LearningCycle.noteTrust）
 * 会話の距離・聞き取りの劣化は情報の伝播（InformationPropagation）と同じ値を使う。
 */

import { crossSpeciesFidelity, isSocialBeing } from '../models/SpeciesSociety';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Hypothesis } from '../models/LearningTypes';
import { infoDistance } from '../data/informationChannels';
import { SPEAK_INTERVAL, UNDERSTAND_FIDELITY, nearbyAgents } from './InformationPropagation';
import { knowsStoryOf } from './Renown';
import { perceivesPerson } from './InterpreterSense';
import { bumpInfoLearn } from './InfoLearnMeter';
import { confidenceOf, deliverVerdict, judge, rawVectorOf } from './LearningCycle';
import { GROW_TEACH, MATCH_THRESHOLD, growIntellect, learningOf, problemSimilarity } from './LearningVectors';
import { satisfyDesire } from './Desires';

/**
 * 成功パターンとして語る足切り（迷信の固定化を防ぐ）：帰属の確かな成功（自分の手で治した・自分の身で確かめた・
 * 患者の評価で裏付けられた、経過で減衰していない成功）が SHARE_MIN_CONFIRMED 回分以上あり、信頼度が SHARE_MIN_CONFIDENCE 以上。
 * 祈りのような操作できない要因への対策は、成功が経過で割り引かれるのでここを越えにくい
 */
export const SHARE_MIN_CONFIRMED = 1;
export const SHARE_MIN_CONFIDENCE = 0.6;
/** 照合なしで名の知れた語り手の仮説を鵜呑みにする受け手の実効の知性の上限（名の知れ方は受け手自身の長期の記憶で見る。2026-12-20 その11） */
const AUTHORITY_MAX_INTELLECT = 0.4;
/** 語り手を信じない（話を聞き流す）信頼の下限 */
const DISTRUST = 0.3;
/** 利用者評価が伝わらずに消えるまでの長さ（ティック） */
const VERDICT_LIFETIME = 400;
/** 悪い評価が人づてに運ばれる回数の上限 */
const MAX_HOPS = 2;
/** 伝聞の劣化（InformationPropagation と同じ） */
const RELAY_DECAY = 0.92;

/** 聞き取りの正確さ：聞き手の濁りと、語り手の様式を聞き手の種族が受け取れる割合（同じ種族どうしは 1） */
function hearingFidelity(listener: WorldAgent, speaker: WorldAgent): number {
  return RELAY_DECAY * (1 - Math.min(100, listener.noise) / 250) * crossSpeciesFidelity(speaker, listener);
}

/** 会話の距離にいる人間（近い順・同じ距離なら id 順） */
function talkPartners(state: SimulationWorldState, a: WorldAgent): WorldAgent[] {
  const r = infoDistance(state.scale, 'ask');
  const out: { o: WorldAgent; d: number }[] = [];
  for (const o of nearbyAgents(state, a.x, a.y, r)) {
    if (o === a || !isSocialBeing(o)) continue;
    const d = Math.hypot(o.x - a.x, o.y - a.y);
    if (d <= r) out.push({ o, d });
  }
  return out.sort((p, q) => p.d - q.d || p.o.id - q.o.id).map((x) => x.o);
}

/**
 * 患者が持っている利用者評価を届ける。2026-12-20 その11：
 * - 届ける相手は、患者がいま知覚している会話の相手のうち、自分を治した治療者本人（患者が覚えている宛先）。治療者が生きているか（世界の名簿）は見ない
 * - 治療者がいなければ、いちばん近い聞き手に語る。聞き手が自分の仮説に同じ系譜を持っていれば（聞き手自身の覚え）、聞き手が自分の仮説を修整する。
 *   患者は相手の仮説（相手の内側）を読んで届け先を選ばない
 * - 悪い評価は、その聞き手が愚痴として預かり、治療者に会えば伝える（同じ評価をもう持っているかは預かる本人が見る）
 */
function passVerdicts(state: SimulationWorldState, a: WorldAgent, partners: WorldAgent[], byId: Map<number, WorldAgent>): void {
  const L = a.learning;
  if (!L || L.verdicts.length === 0) return;
  const st = state.learning.stats;
  const seen = partners.filter((p) => perceivesPerson(state, a, p));
  const keep = [];
  for (const v of L.verdicts) {
    if (state.tick - v.tick > VERDICT_LIFETIME) {
      st.verdictsLost++;
      continue;
    }
    // 患者本人は、届くまで自分の今の状態と比べ直す（後から出た再発・副作用も評価に入る）
    if (v.patientId === a.id && v.hops === 0) {
      const r = judge(v.before, rawVectorOf(state, a, v.unit, true, v.before), v.unit, true);
      v.ok = r.improved && !r.side;
    }
    const healer = seen.find((p) => p.id === v.healerId);
    if (healer && hearingFidelity(healer, a) >= UNDERSTAND_FIDELITY && deliverVerdict(state, healer, v.ok, v.evalId, v.lineage, byId)) {
      bumpInfoLearn(state, '利用者評価:知覚した治療者本人に届けた');
      continue;
    }
    const listener = seen.find((p) => p.id !== v.healerId);
    if (!listener || hearingFidelity(listener, a) < UNDERSTAND_FIDELITY) {
      keep.push(v);
      continue;
    }
    // 聞き手が自分の仮説に同じ系譜を持っていれば、聞き手が自分の仮説を修整する（聞き手自身の覚えで決まる）
    if (listener.learning?.hypotheses.some((h) => h.lineage === v.lineage) && deliverVerdict(state, listener, v.ok, v.evalId, v.lineage, byId)) {
      bumpInfoLearn(state, '利用者評価:聞き手が自分の仮説の系譜と分かって受け取った');
      continue;
    }
    if (!v.ok && v.hops < MAX_HOPS) {
      // 不満は伝わりやすい：聞き手に愚痴として語り、聞き手も治療者に会えば伝える（もう預かっていれば預からない：預かる本人の覚え）
      const C = learningOf(listener);
      if (!C.verdicts.some((x) => x.evalId === v.evalId) && C.verdicts.length < 6) {
        C.verdicts.push({ ...v, hops: v.hops + 1 });
        st.verdictsRelayed++;
        bumpInfoLearn(state, '利用者評価:悪い評価を聞き手が預かった');
      }
    }
    keep.push(v);
  }
  L.verdicts = keep;
}

/** 語れる成功パターン（いちばん信頼度の高いもの） */
function patternToShare(a: WorldAgent): Hypothesis | null {
  let best: Hypothesis | null = null;
  for (const h of a.learning?.hypotheses ?? []) {
    if (h.userOk + h.directOk < SHARE_MIN_CONFIRMED) continue;
    const c = confidenceOf(h);
    if (c < SHARE_MIN_CONFIDENCE) continue;
    if (!best || c > confidenceOf(best) || (c === confidenceOf(best) && h.id < best.id)) best = h;
  }
  return best;
}

/**
 * 成功パターンを近くの1人に語る。2026-12-20 その11：語り手は、語り手をいま知覚しているいちばん近い聞き手に語る（聞き手の仮説＝相手の内側を見て選ばない）。
 * 聞き手がもう同じ系譜を持っていれば（聞き手自身の覚え）取り込まない
 */
function sharePattern(state: SimulationWorldState, a: WorldAgent, partners: WorldAgent[]): void {
  const h = patternToShare(a);
  if (!h) return;
  const listener = partners.find((p) => perceivesPerson(state, p, a));
  if (!listener) return;
  if (listener.learning?.hypotheses.some((x) => x.lineage === h.lineage)) {
    bumpInfoLearn(state, '成功パターン:聞き手がもう同じ系譜を持っていた（取り込まない）');
    return;
  }
  const st = state.learning.stats;
  const fidelity = hearingFidelity(listener, a);
  if (fidelity < UNDERSTAND_FIDELITY) {
    st.garbled++;
    return;
  }
  st.propagated++;
  state.speciesSociety.learnPropagated[a.species]++;
  // 教えたい欲（秩序と伝達）は、語って伝えることで満たされる
  satisfyDesire(state, a, 'order', 0.5);
  const L = learningOf(listener);
  const trust = L.trust.get(a.id)?.value ?? 0.5;
  if (trust < DISTRUST) return;
  const intellect = listener.effectiveIntellect;
  const recognized = L.problems.some((p) => problemSimilarity(p.vec, h.problem, intellect) >= MATCH_THRESHOLD);
  // 名の知れた語り手か：聞き手自身が、その語り手について長く残る（大きな）出来事を覚えているか（2026-12-20 その11 から、世界の評判の値 renown は読まない）
  const story = knowsStoryOf(listener, 'person', a.id);
  const byAuthority = !recognized && intellect < AUTHORITY_MAX_INTELLECT && !!story && story.lasting;
  if (!recognized && !byAuthority) return;
  bumpInfoLearn(state, recognized ? '成功パターン:聞き手が自分の問題と照合して取り込んだ' : '成功パターン:聞き手が覚えている語り手の大きな出来事から鵜呑みにした');
  const copy: Hypothesis = {
    ...h,
    id: state.learning.nextId++,
    problem: h.problem.slice(),
    trials: 0,
    userOk: 0,
    userNg: 0,
    directOk: 0,
    selfOnlyOk: 0,
    prior: Math.min(1, confidenceOf(h) * fidelity * (0.5 + trust)),
    heardFrom: a.id,
    formedTick: state.tick,
    lastUsedTick: state.tick,
  };
  L.hypotheses.push(copy);
  if (L.hypotheses.length > 8) {
    // 器があふれたら、いちばん長く使っていない仮説を忘れる
    let worst = 0;
    for (let i = 1; i < L.hypotheses.length; i++) if (L.hypotheses[i].lastUsedTick < L.hypotheses[worst].lastUsedTick) worst = i;
    L.hypotheses.splice(worst, 1);
  }
  st.adopted++;
  state.speciesSociety.learnAdopted[listener.species]++;
  if (listener.species !== a.species) state.speciesSociety.learnAdoptedCrossSpecies++;
  if (byAuthority) st.adoptedByAuthority++;
  growIntellect(a, GROW_TEACH);
}

/** 毎ティック呼ぶ：会話の番（情報の伝播と同じ間隔）が来た人が、利用者評価を届け、成功パターンを語る */
export function processLearningExchange(state: SimulationWorldState, byId: Map<number, WorldAgent>): void {
  if (!state.learning.enabled) return;
  const phase = state.tick % SPEAK_INTERVAL;
  for (const a of state.agents) {
    if (!isSocialBeing(a) || !a.learning || a.id % SPEAK_INTERVAL !== phase) continue;
    if (a.learning.verdicts.length === 0 && patternToShare(a) === null) continue;
    const partners = talkPartners(state, a);
    if (partners.length === 0) continue;
    passVerdicts(state, a, partners, byId);
    if (a.w[1] > -0.3 || a.isMute) sharePattern(state, a, partners);
  }
}
