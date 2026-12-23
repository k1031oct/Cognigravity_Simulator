/**
 * 失敗と改善のサイクル（docs/learning-cycle-spec-2026-12-10.md 1〜5章・7章）
 *
 * 失敗 → 問題ベクトルを記憶 → 似た問題の仮説を照合（S=(1+cos)/2 ≧ 0.75）→ なければ要因候補から仮説を立てる
 * → 対策を実行 → 評価の窓で前後比較（短期・長期）→ 成功パターンとして信頼度が上がる／失敗なら次の要因へ。
 *
 * - 照合はイベント駆動（治療の失敗・治せる人がいない・飢えに直面した時だけ）。まず同じ単位（表層）の中で探し、
 *   構造照合（別の単位の仮説まで探す）は実効の知性が STRUCT_MATCH_INTELLECT 以上の人だけがする
 * - 評価の窓は仮説の属性：問題の時間スケールから初期値が決まり、知性の高い人ほど長く取れ、
 *   短期成功・長期失敗の反転を経験するたびにその単位の窓が倍に延びる
 * - 成否の帰属：対策が当人に直接効くもの（食べる・防護具・住まい）と、自分の手で治した時は 1、
 *   それ以外（祈り・他の治療者が治した）は実行からの経過で減衰（exp(−2×経過/窓)）して数える
 * - 失敗の記録は不満の既存経路（addGrievance）に乗せる。習熟（身体化した実行力）と仮説の信頼度（言葉で渡せる知識）は別物
 * - 二層の評価（提供側の暫定評価と、患者の事後の評価の伝播）は LearningExchange
 */

import { calendarBeats, lifeBeats } from '../data/timeScale';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import {
  UNIT_INDEX,
  VECTOR_DIMS,
  type AgentLearning,
  type FailureRecord,
  type Hypothesis,
  type OpenEvaluation,
  type ProblemUnit,
  type ProblemVector,
} from '../models/LearningTypes';
import {
  GROW_DISCOVERY,
  GROW_FAILURE,
  GROW_SUCCESS,
  MATCH_THRESHOLD,
  STRUCT_MATCH_INTELLECT,
  dominantStruct,
  exposureValue,
  foodPerHead,
  growIntellect,
  learningOf,
  problemSimilarity,
  problemVectorOf,
  type CareContext,
} from './LearningVectors';
import { candidateCount, executeCountermeasure, rankCandidates } from './LearningCountermeasures';
import { addGrievance } from './Grievance';
import { noteFailureNearConcepts } from './ConceptEmergence';
import { isSocialBeing } from '../models/SpeciesSociety';
import { nativeUnitValue, processNativeProblems } from './NativeProblems';
import { isNativeUnit, isSpatialUnit } from '../models/LearningTypes';
import { perceivesPerson } from './InterpreterSense';
import { clearReach } from './space/Sight';
import { bumpInfoLearn } from './InfoLearnMeter';

/** 問題の単位ごとの評価の窓の初期値（拍。傷は3日、毒は5日、飢えは4日：変換前の 1tick=2時間で読む。物の傷み・獣の往来は生活日、霧と潮の一巡りは社会のリズム） */
const BASE_WINDOW: Record<ProblemUnit, number> = {
  wound: calendarBeats(36),
  salt: calendarBeats(60),
  mist: calendarBeats(60),
  hunger: calendarBeats(48),
  // 曝露：衣が擦り切れ、住まいが傷むまでを見る（霧の一巡り）
  exposure: 120,
  // 空間の出来事：同じ霧の続くうちに、危ない機会がまた来る（人の一生は霧の一巡りより少し長いだけ）
  astray: 100,
  unheard: 60,
  spill: 100,
  omen: 60,
  unseen: 60,
  misseen: 100,
  // 閉じ込められた：体力の続くうちに、掘り進んだか・抜け出せたかを見る
  trapped: 12,
  cavein: 100,
  // 物の傷み：直してから兆しが消えるまで（数日）
  decay: lifeBeats(120),
  // 脅威の巣：獣が巣と里を行き来する一巡り（数日）
  den: lifeBeats(120),
  // 脅威との意思疎通：獣が里へ来る一巡り
  beast_talk: lifeBeats(120),
  // 海・山の民の生理：潮の一巡り（120tick＝10日）・霧の一巡り（240tick）を単位にする
  murk: 120,
  shed: 60,
  tide: 120,
  weather: 240,
  overmist: 120,
  vow: 120,
};
export const MAX_WINDOW = 960;
/** 窓の上限は、その単位を読んだ周期で同じ長さにする */
const CALENDAR_UNITS = new Set<ProblemUnit>(['wound', 'salt', 'mist', 'hunger']);
const LIFE_UNITS = new Set<ProblemUnit>(['decay', 'den', 'beast_talk']);
const maxWindowOf = (unit: ProblemUnit): number => (CALENDAR_UNITS.has(unit) ? calendarBeats(MAX_WINDOW) : LIFE_UNITS.has(unit) ? lifeBeats(MAX_WINDOW) : MAX_WINDOW);
/** 器の大きさ */
const MAX_HYPOTHESES = 8;
const MAX_PROBLEMS = 10;
/** 信頼度がこれ未満の仮説は「外れ」とみなし、次の要因へ差し替える */
const REVISE_CONFIDENCE = 0.3;
/** 改善とみなす減り幅・副作用とみなす増え幅 */
const IMPROVE_MARGIN = 0.1;
const SIDE_EFFECT_MARGIN = 0.2;
/** 副作用まで見張れる実効の知性 */
const WATCH_SIDE_INTELLECT = 0.35;
/** 利用者評価を待つ長さ（窓の何倍まで。過ぎれば自己評価で確定） */
const SETTLE_WINDOWS = 3;
/** 自己評価だけで確定した成功の重み（未裏付けの割り引き） */
export const SELF_ONLY_WEIGHT = 0.5;
/** 成功の帰属の減衰（窓の終わりで exp(−2) ≈ 0.14 倍。雨乞い型の偶然の成功を重く数えない） */
const CREDIT_DECAY = 2;
/** 治療の成否の推移を数える区切り（ティック） */
export const CURE_EPOCH_TICKS = 1500;
/** 失敗の記録を残す長さ（概念の効果を測る） */
export const FAILURE_KEEP_TICKS = 1500;

/** 仮説の信頼度：成功率そのもの（伝え聞いた前評判を1回分の重みで足す） */
export function confidenceOf(h: Hypothesis): number {
  const ok = h.userOk + h.directOk + SELF_ONLY_WEIGHT * h.selfOnlyOk;
  return (ok + h.prior) / (h.trials + 1);
}

function initialWindow(L: AgentLearning, unit: ProblemUnit, intellect: number): number {
  return Math.min(maxWindowOf(unit), Math.max(L.windowByUnit[unit] ?? 0, Math.round(BASE_WINDOW[unit] * (1 + intellect))));
}

/**
 * 失敗を覚える。2026-12-20 その11 から、世界の失敗の記録（state.learning.failures）には積まない：
 * 失敗はその人自身の経験として、またその場でその人をいま知覚していた人（既存の人の視界 perceivesPerson）の目撃として、
 * 各人の seenFailures に残る（概念の試しの見届けに使う。ConceptEmergence）。FAILURE_KEEP_TICKS を過ぎたものは薄れる
 */
function rememberProblem(state: SimulationWorldState, L: AgentLearning, vec: ProblemVector, unit: ProblemUnit, subject: WorldAgent): void {
  L.problems.push({ vec, unit, tick: state.tick, x: subject.x, y: subject.y, resolved: false });
  if (L.problems.length > MAX_PROBLEMS) {
    const i = L.problems.findIndex((p) => p.resolved);
    L.problems.splice(i >= 0 ? i : 0, 1);
  }
  const struct = dominantStruct(vec);
  const rec = { tick: state.tick, x: subject.x, y: subject.y, unit, struct };
  const own = learningOf(subject);
  keepSeenFailure(state, own, rec);
  // 失敗を抱えた持ち主（治療者の仮説なら治療者）は、自分の経験として覚える
  if (L !== own) keepSeenFailure(state, L, rec);
  let witnesses = 0;
  for (const o of state.agents) {
    if (o === subject || o.learning === L || !isSocialBeing(o)) continue;
    const d = Math.hypot(o.x - subject.x, o.y - subject.y);
    if (d > clearReach(state, o, 'person') || !perceivesPerson(state, o, subject)) continue;
    keepSeenFailure(state, learningOf(o), rec);
    witnesses++;
  }
  bumpInfoLearn(state, '失敗:本人の経験として覚えた');
  if (witnesses > 0) bumpInfoLearn(state, '失敗:その場で知覚した人が目撃として覚えた（延べ人数）', witnesses);
  const pk = `${subject.species}:${unit}`;
  state.speciesSociety.problems[pk] = (state.speciesSociety.problems[pk] ?? 0) + 1;
  noteFailureNearConcepts(state, subject, struct);
}

function keepSeenFailure(state: SimulationWorldState, L: AgentLearning, rec: FailureRecord): void {
  const f = L.seenFailures;
  f.push(rec);
  if (state.tick - f[0].tick > FAILURE_KEEP_TICKS) {
    let k = 0;
    while (k < f.length && state.tick - f[k].tick > FAILURE_KEEP_TICKS) k++;
    f.splice(0, k);
  }
}

export function addHypothesis(L: AgentLearning, h: Hypothesis): void {
  L.hypotheses.push(h);
  if (L.hypotheses.length <= MAX_HYPOTHESES) return;
  // 器があふれたら、いちばん信頼度の低い・長く使っていない仮説から忘れる
  let worst = 0;
  for (let i = 1; i < L.hypotheses.length; i++) {
    const a = L.hypotheses[i];
    const b = L.hypotheses[worst];
    const ca = confidenceOf(a);
    const cb = confidenceOf(b);
    if (ca < cb || (ca === cb && a.lastUsedTick < b.lastUsedTick)) worst = i;
  }
  L.hypotheses.splice(worst, 1);
}

/** 似た問題の仮説（閾値を越えたもの）を、信頼度の高い順・類似の高い順・id 順で */
export function matchHypotheses(
  L: AgentLearning,
  vec: ProblemVector,
  unit: ProblemUnit,
  provider: boolean,
  intellect: number
): { h: Hypothesis; s: number }[] {
  const out: { h: Hypothesis; s: number }[] = [];
  const structural = intellect >= STRUCT_MATCH_INTELLECT;
  for (const h of L.hypotheses) {
    if (h.provider !== provider) continue;
    if (h.unit !== unit && !structural) continue;
    const s = problemSimilarity(vec, h.problem, intellect);
    if (s >= MATCH_THRESHOLD) out.push({ h, s });
  }
  return out.sort((p, q) => confidenceOf(q.h) - confidenceOf(p.h) || q.s - p.s || p.h.id - q.h.id);
}

export interface ProblemSeen {
  noSupply?: boolean;
  untreated?: boolean;
  /** 患者の数 ÷ (治療者の数 + 1) */
  load?: number;
}

/**
 * 問題に出くわした（失敗した・直面した）。owner は仮説を持つ人、subject は問題を抱える当人。
 * 似た問題の仮説があれば引き出して実行し、なければ要因候補から新しい仮説を立てて実行する
 */
export function encounterProblem(
  state: SimulationWorldState,
  owner: WorldAgent,
  subject: WorldAgent,
  unit: ProblemUnit,
  provider: boolean,
  seen: ProblemSeen = {}
): void {
  const lw = state.learning;
  if (!lw.enabled || !isSocialBeing(owner)) return; // （静寂期は観測ラベル。人間が0でも止めない。docs/human-emergence-causal-repair-spec-2026-12-14.md）
  const L = learningOf(owner);
  // 食料の手当て：当人の蓄え（倉庫はない）
  const ctx: CareContext = { load: seen.load ?? 0, untreated: seen.untreated, noSupply: seen.noSupply, foodPerHead: foodPerHead(subject.larder, 1) };
  const vec = problemVectorOf(state, subject, unit, provider, ctx);
  rememberProblem(state, L, vec, unit, subject);
  if (state.tick < (L.nextTrialTick[unit] ?? -1)) return;
  for (const ev of lw.openEvals) if (ev.ownerId === owner.id && ev.subjectId === subject.id && ev.unit === unit) return;

  const st = lw.stats;
  const ss = state.speciesSociety;
  const intellect = owner.effectiveIntellect;
  const matches = matchHypotheses(L, vec, unit, provider, intellect);
  let h: Hypothesis | null = null;
  if (matches.length > 0) {
    st.matchHits++;
    ss.learnMatched[owner.species]++;
    if (matches[0].h.unit !== unit) {
      st.crossHits++;
      ss.learnCross[owner.species]++;
    }
    if (confidenceOf(matches[0].h) >= REVISE_CONFIDENCE) h = matches[0].h;
  }
  if (!h) {
    // 外れた仮説の要因は除き、思いつける数の候補から次の要因を当てる
    const failed = new Set(matches.filter((m) => confidenceOf(m.h) < REVISE_CONFIDENCE).map((m) => m.h.counter));
    const ranked = rankCandidates(state, owner, unit, provider, vec, { noSupply: Boolean(seen.noSupply), untreated: Boolean(seen.untreated) }, intellect).slice(0, candidateCount(intellect));
    const next = ranked.find((c) => !failed.has(c.counter));
    if (!next) {
      // 思いつく要因が尽きた：解消されない失敗として不満に溜まる（概念の需要の源）
      st.unresolved++;
      addGrievance(owner, 1);
      L.nextTrialTick[unit] = state.tick + BASE_WINDOW[unit];
      return;
    }
    const id = lw.nextId++;
    h = {
      id,
      lineage: id,
      problem: vec,
      unit,
      provider,
      factor: next.factor,
      counter: next.counter,
      trials: 0,
      userOk: 0,
      userNg: 0,
      directOk: 0,
      selfOnlyOk: 0,
      window: initialWindow(L, unit, intellect),
      prior: 0.5,
      heardFrom: null,
      formedTick: state.tick,
      lastUsedTick: state.tick,
    };
    addHypothesis(L, h);
    st.generated++;
    ss.learnGenerated[owner.species]++;
  }
  runHypothesis(state, owner, subject, h, vec);
}

/** 仮説を実行して評価を開く（実行できなければその場で失敗として確定） */
export function runHypothesis(state: SimulationWorldState, owner: WorldAgent, subject: WorldAgent, h: Hypothesis, vec: ProblemVector): void {
  const lw = state.learning;
  const st = lw.stats;
  const L = learningOf(owner);
  h.trials++;
  h.lastUsedTick = state.tick;
  L.nextTrialTick[h.unit] = state.tick + Math.max(10, Math.round(h.window / 4));
  const by = (st.byCounter[h.counter] ??= { executed: 0, ok: 0 });
  // 実行前の状態（前後比較の「前」）
  const before = rawVectorOf(state, subject, h.unit, h.provider, vec);
  const done = executeCountermeasure(state, h.counter, owner, subject, h.unit, h.window);
  if (done === 'deferred') {
    // 身体が対策を実行できる状態にない（海の民の生理の線）：試みに数えず、評価も開かず、仮説は捨てずに持ち越す
    h.trials--;
    return;
  }
  if (h.unit === 'exposure' && owner.species === 'human') (state.necessities.cloth.chosen[h.counter] ??= { executed: 0, failed: 0 })[done ? 'executed' : 'failed']++;
  if (!done) {
    st.unexecutable++;
    settleHypothesis(state, owner, h, false, 'direct', 1);
    return;
  }
  st.executed++;
  state.speciesSociety.learnExecuted[owner.species]++;
  if (h.fromCrystal) state.speciesTraits.crystalUsed++;
  by.executed++;
  const ev: OpenEvaluation = {
    id: lw.nextId++,
    hypothesisId: h.id,
    lineage: h.lineage,
    ownerId: owner.id,
    subjectId: subject.id,
    unit: h.unit,
    before,
    startTick: state.tick,
    window: h.window,
    watchSide: owner.effectiveIntellect >= WATCH_SIDE_INTELLECT,
    shortChecked: false,
    shortOk: false,
    selfResult: null,
    lostReadAsCured: false,
    settleBy: state.tick + h.window * SETTLE_WINDOWS,
  };
  lw.openEvals.push(ev);
}

/** 判定用のベクトル（問題の単位の成分を最低値で立てない、今の値そのもの） */
export function rawVectorOf(state: SimulationWorldState, subject: WorldAgent, unit: ProblemUnit, provider: boolean, like: ProblemVector): ProblemVector {
  const v = problemVectorOf(state, subject, unit, provider, { load: 0 });
  const t = UNIT_INDEX[unit];
  const raw = v.slice();
  // 単位の成分は、立てた最低値を外して今の本当の値に戻す
  raw[t] = unit === 'hunger' ? Math.max(0, (40 - subject.satiety) / 40) : isNativeUnit(unit) ? nativeUnitValue(state, subject, unit) : rawUnitValue(state, subject, unit);
  // 競合の文脈は実行時の値を引き継ぐ（判定は身体の成分と構造の悪化で見る）
  raw[11] = like[11];
  return raw.slice(0, VECTOR_DIMS);
}

function rawUnitValue(state: SimulationWorldState, a: WorldAgent, unit: ProblemUnit): number {
  const band = (v: number): number => Math.min(0.75, Math.floor(Math.min(99.9, Math.max(0, v)) / 25) * 0.25);
  if (unit === 'salt') return band(a.saltLevel);
  if (unit === 'mist') return band(a.etherealness);
  if (unit === 'exposure') return exposureValue(a);
  if (unit === 'astray') return a.spatial.strayLevel;
  if (unit === 'unheard') return a.spatial.unheardLevel;
  if (unit === 'spill') return a.spatial.spillLevel;
  if (unit === 'omen') return a.spatial.omenLevel;
  if (unit === 'unseen') return a.spatial.unseenLevel;
  if (unit === 'misseen') return a.spatial.misseenLevel;
  if (unit === 'trapped') return a.spatial.trappedLevel;
  if (unit === 'cavein') return a.spatial.caveinLevel;
  if (unit === 'decay') return a.spatial.decayLevel;
  if (unit === 'den') return a.spatial.denLevel;
  if (unit === 'beast_talk') return a.spatial.talkLevel;
  const hurt = state.tick - Math.max(a.lastWoundTick, a.lastThreatHitTick) <= 60;
  return hurt ? band(100 - a.energy) : 0;
}

/** 前後比較：狙った成分が改善したか、ほかの成分（身体と構造）が悪化していないか */
export function judge(before: ProblemVector, now: ProblemVector, unit: ProblemUnit, watchSide: boolean): { improved: boolean; side: boolean } {
  const t = UNIT_INDEX[unit];
  const improved = now[t] <= before[t] - IMPROVE_MARGIN;
  let side = false;
  if (watchSide) {
    for (const i of [0, 1, 2, 3, 9, 10, 12, 13, 14, 15, 16, 17, 18, 19]) {
      if (i === t) continue;
      if (now[i] - before[i] > SIDE_EFFECT_MARGIN) side = true;
    }
  }
  return { improved, side };
}

/**
 * 仮説の成否を確定する。kind：user＝患者の評価で裏付け、direct＝自分の身で確かめた、self＝自己評価のみ。
 * credit は成功の帰属（0〜1）
 */
export function settleHypothesis(
  state: SimulationWorldState,
  owner: WorldAgent | null,
  h: Hypothesis,
  ok: boolean,
  kind: 'user' | 'direct' | 'self',
  credit: number
): void {
  const st = state.learning.stats;
  if (ok && credit > 0) {
    if (kind === 'user') h.userOk += credit;
    else if (kind === 'direct') h.directOk += credit;
    else h.selfOnlyOk += credit;
    st.longOk++;
    (st.byCounter[h.counter] ??= { executed: 0, ok: 0 }).ok++;
    if (h.counter === 'pray') st.prayerSuccesses++;
    if (owner) state.speciesSociety.learnOk[owner.species]++;
    if (h.fromCrystal) state.speciesTraits.crystalOk++;
  } else {
    if (kind === 'user') h.userNg++;
    st.longNg++;
  }
  if (!owner) return;
  growIntellect(owner, ok ? GROW_SUCCESS : GROW_FAILURE);
  const L = learningOf(owner);
  if (ok) {
    for (let i = L.problems.length - 1; i >= 0; i--) {
      const p = L.problems[i];
      if (!p.resolved && p.unit === h.unit) {
        p.resolved = true;
        break;
      }
    }
  } else {
    // 失敗の記録は不満の既存経路に乗せる
    addGrievance(owner, 0.5);
  }
  if (h.heardFrom !== null) noteTrust(state, L, h.heardFrom, ok);
}

/** 語り手への信頼（伝え聞いた仮説が当たったか外れたかで、その人の言うことを信じる度合いが動く） */
export function noteTrust(state: SimulationWorldState, L: AgentLearning, speakerId: number, ok: boolean): void {
  const v = L.trust.get(speakerId);
  const value = v ? v.value : 0.5;
  L.trust.set(speakerId, { value: value + 0.3 * ((ok ? 1 : 0) - value), basis: 'direct', sourceId: speakerId, tick: state.tick });
}

/* ─────────────────────── 評価の窓 ─────────────────────── */

/** 直接効く対策（当人の身体に作用する）か。そうでなければ成功の帰属を経過で減衰させる */
const DIRECT_COUNTERS = new Set([
  'eat_from_store',
  'nourish_patient',
  'get_gear',
  'move_home',
  // 衣・住まいは当人の身を直接覆う
  'make_clothing',
  'build_dwelling',
  // 海・山の民の生理の対策は、どれも当人の身体と居場所に直接働く
  'shed_at_tide',
  'drink_mist_water',
  'sink_to_crystal',
  'climb_home',
  'leave_the_mist',
  'give_away',
  // 空間の対策は、当人の歩き方・話し方・荷の持ち方を直接変える
  'set_waymark',
  'learn_way',
  'wait_clear',
  'speak_close',
  'leave_note',
  'bind_load',
  'lighten_load',
  'avoid_omen',
  'shore_up',
  'stop_digging',
  'look_twice',
  'mend',
  'spare_use',
  'avoid_den',
  'clear_den',
  'leave_offering',
  'learn_beast_tongue',
  'ask_interpreter',
  'avoid_beasts',
]);

/**
 * 成功の帰属。治療者の仮説（provider）は、治療者が自分の手でこの当人を治した覚え（ev.ownerCuredTick。Medicine の治療の場で治療者の側に残る）があれば 1。
 * 2026-12-20 その11 から、患者の内側（lastCuredBy）は読まない。自分の身体の仮説（当人＝持ち主）は、自分を治した人の覚え（本人の lastCuredBy）で見る
 */
function creditFor(state: SimulationWorldState, ev: OpenEvaluation, h: Hypothesis, subject: WorldAgent | undefined): number {
  if (DIRECT_COUNTERS.has(h.counter)) return 1;
  if (h.provider && ev.ownerCuredTick !== undefined && ev.ownerCuredTick >= ev.startTick) return 1;
  const own = ev.subjectId === ev.ownerId ? subject?.learning : undefined;
  if (own && own.lastCuredTick >= ev.startTick) {
    if (!h.provider && h.counter === 'seek_skilled_healer' && own.lastCuredBy === own.preferredHealerId) return 1;
  }
  return Math.exp(-CREDIT_DECAY * (state.tick - ev.startTick) / Math.max(1, ev.window));
}

/** 治療者が自分の手で当人を治した：治療者の開いている評価（その当人のもの）に、治した覚えを残す（Medicine から。2026-12-20 その11） */
export function noteOwnerCured(state: SimulationWorldState, healer: WorldAgent, patient: WorldAgent): void {
  for (const ev of state.learning.openEvals) if (ev.ownerId === healer.id && ev.subjectId === patient.id) ev.ownerCuredTick = state.tick;
}

function findHypothesis(owner: WorldAgent | undefined, ev: OpenEvaluation): Hypothesis | null {
  return owner?.learning?.hypotheses.find((x) => x.id === ev.hypothesisId) ?? null;
}

/**
 * 評価の窓を見回る（毎ティック。開いている評価だけを見る）。2026-12-20 その11：
 * - 持ち主（治療者）が当人（患者）の今の体を見立てるのは、持ち主が当人をいま知覚している時だけ（既存の人の視界 perceivesPerson。
 *   自分の身体の問題なら自分）。知覚していなければ見立てを待つ。期限（settleBy）まで一度も会えなければ、「来なくなった」として
 *   これまでの見失いと同じ読み（治療者は治ったと読む）で確定する
 * - 見失い（亡くなった・別の種族の身体になった）は、会って見た時の当人の体で分かる。世界の名簿で遠くから知ることはしない
 * - 患者自身の評価（利用者評価）は、窓の終わりに患者が自分の体で下す（治療者の知覚とは別。以前と同じ）
 */
function reviewEvaluations(state: SimulationWorldState, byId: Map<number, WorldAgent>): void {
  const lw = state.learning;
  const st = lw.stats;
  const keep: OpenEvaluation[] = [];
  for (const ev of lw.openEvals) {
    const owner = byId.get(ev.ownerId);
    const h = findHypothesis(owner, ev);
    if (!owner || !h) {
      // 持ち主がいない・仮説を忘れた：台帳に残して利用者評価を待つ（同じ系譜の人が引き継げる）
      if (state.tick < ev.settleBy) keep.push(ev);
      else st.selfSettled++;
      continue;
    }
    // 当人の側（患者自身の体・評価）。持ち主の見立てには、持ち主が当人を知覚している時だけ使う
    const subject = byId.get(ev.subjectId);
    const age = state.tick - ev.startTick;
    const physLost = !subject || !isSocialBeing(subject) || (!isNativeUnit(ev.unit) && !isSpatialUnit(ev.unit) && subject.species !== 'human');
    const self = ev.subjectId === ev.ownerId;
    const sees = self || (!!subject && perceivesPerson(state, owner, subject));
    if (!self && age >= ev.window / 4 && (!ev.shortChecked || ev.selfResult === null)) bumpInfoLearn(state, sees ? '評価の窓:持ち主が当人を知覚して見立てた（延べ）' : '評価の窓:持ち主が当人を知覚しておらず見立てを待った（延べ）');
    if (!ev.shortChecked && age >= ev.window / 4 && sees) {
      ev.shortChecked = true;
      if (physLost) ev.shortOk = h.provider;
      else ev.shortOk = judge(ev.before, rawVectorOf(state, subject!, ev.unit, h.provider, ev.before), ev.unit, false).improved;
      if (ev.shortOk) st.shortOk++;
    }
    // 患者は窓の終わりに自分の評価を持ち、治療者に会えた時に伝える（それまでは暫定の自己評価で回る）
    if (h.provider && !self && !ev.verdictMade && age >= ev.window && !physLost) {
      ev.verdictMade = true;
      const P = learningOf(subject!);
      const r = judge(ev.before, rawVectorOf(state, subject!, ev.unit, h.provider, ev.before), ev.unit, ev.watchSide);
      P.verdicts.push({ evalId: ev.id, before: ev.before, unit: ev.unit, patientId: subject!.id, healerId: owner.id, lineage: ev.lineage, ok: r.improved && !r.side, tick: state.tick, hops: 0 });
      if (P.verdicts.length > 6) {
        P.verdicts.shift();
        st.verdictsLost++;
      }
      st.verdictsMade++;
    }
    if (ev.selfResult === null && age >= ev.window && (sees || state.tick >= ev.settleBy)) {
      // 会えないまま期限が来た：来なくなった（亡くなった・去った）と読む
      const lost = sees ? physLost : true;
      if (!sees) bumpInfoLearn(state, '評価の窓:期限まで当人に会えず来なくなったと読んだ');
      let ok: boolean;
      if (lost) {
        // 患者が来なくなった（亡くなった・去った）のを「治った」と読む：生存者バイアス込みの自己評価
        ok = h.provider;
        ev.lostReadAsCured = h.provider;
        if (h.provider) st.lostReadAsCured++;
      } else {
        const r = judge(ev.before, rawVectorOf(state, subject!, ev.unit, h.provider, ev.before), ev.unit, ev.watchSide);
        ok = r.improved && !r.side;
      }
      ev.selfResult = ok;
      if (ev.shortOk && !ok) {
        // 短期成功・長期失敗の食い違い：仮説を改訂の対象にし、この単位の評価の窓を延ばす
        st.mismatches++;
        st.windowExtensions++;
        h.window = Math.min(maxWindowOf(ev.unit), h.window * 2);
        const L = learningOf(owner);
        L.windowByUnit[ev.unit] = Math.max(L.windowByUnit[ev.unit] ?? 0, h.window);
        st.maxWindow = Math.max(st.maxWindow, h.window);
      }
      if (!h.provider || lost) {
        // 自分の身体の問題は自分の身で確かめた評価。患者を見失った治療者は自己評価で確定するしかない
        st.selfSettled += h.provider ? 1 : 0;
        settleHypothesis(state, owner, h, ok, h.provider ? 'self' : 'direct', ok ? creditFor(state, ev, h, subject) : 0);
        continue;
      }
    }
    if (ev.selfResult !== null && state.tick >= ev.settleBy) {
      // 利用者評価が届かなかった：自己評価のまま確定（未裏付けとして割り引く）
      st.selfSettled++;
      settleHypothesis(state, owner, h, ev.selfResult, 'self', ev.selfResult ? creditFor(state, ev, h, subject) : 0);
      continue;
    }
    keep.push(ev);
  }
  lw.openEvals = keep;
}

/** 利用者評価が届いた：開いている評価を本確定する（自己評価と食い違えば覆す）。届いた先が同じ系譜の別人でもよい */
export function deliverVerdict(state: SimulationWorldState, receiver: WorldAgent, ok: boolean, evalId: number, lineage: number, byId: Map<number, WorldAgent>): boolean {
  const lw = state.learning;
  const st = lw.stats;
  const idx = lw.openEvals.findIndex((e) => e.id === evalId);
  const ev = idx >= 0 ? lw.openEvals[idx] : null;
  // 受け取った人が持ち主なら、その評価を本確定する。同じ系譜の別人なら、自分の仮説だけを修整する（持ち主の開いた評価には触れない。2026-12-20 その11）
  const mine = ev && ev.ownerId === receiver.id ? ev : null;
  const h = mine ? findHypothesis(receiver, mine) : receiver.learning?.hypotheses.find((x) => x.lineage === lineage) ?? null;
  if (!h) return false;
  if (mine && mine.selfResult !== null && mine.selfResult !== ok) st.overturned++;
  const credit = ok ? (mine ? creditFor(state, mine, h, byId.get(mine.subjectId)) : 0.5) : 0;
  settleHypothesis(state, receiver, h, ok, 'user', credit);
  if (mine) lw.openEvals.splice(idx, 1);
  st.verdictsDelivered++;
  if (!ok) st.verdictsDeliveredBad++;
  return true;
}

/* ─────────────────────── 毎ティック ─────────────────────── */

const HUNGER_REVIEW = 10;
const STARVING = 15;

/** 毎ティック呼ぶ（医療の後）：評価の窓を見回り、飢えに直面した人が問題として扱い、発見で知性が伸びる */
export function processLearningCycle(state: SimulationWorldState, byId: Map<number, WorldAgent>): void {
  if (!state.learning.enabled) return;
  if (state.learning.openEvals.length > 0) reviewEvaluations(state, byId);
  const phase = state.tick % HUNGER_REVIEW;
  for (const a of state.agents) {
    if (!isSocialBeing(a) || a.id % HUNGER_REVIEW !== phase) continue;
    if (a.discoveryPeak > 0) {
      const L = learningOf(a);
      if (a.discoveryPeak > L.lastDiscoveryPeak + 5) {
        if (L.lastDiscoveryPeak >= 0) growIntellect(a, GROW_DISCOVERY);
        L.lastDiscoveryPeak = a.discoveryPeak;
      }
    }
    if (a.species === 'human' && a.satiety < STARVING && a.workCapacity > 0) encounterProblem(state, a, a, 'hunger', false);
  }
  // 海・山の民の生理の失敗（種族の問題ドメイン）
  processNativeProblems(state);
}
