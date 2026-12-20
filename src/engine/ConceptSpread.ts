/**
 * 概念の伝播と真似（docs/learning-cycle-spec-2026-12-10.md 10.3・11.2）と、意見箱（書き残す×場所に溜める）
 *
 * - 会話の番（情報の伝播と同じ4tick）に、概念への評価を近くの1人に語る。悪い評価（風評）はいつでも、
 *   良い評価は名前の付いた概念だけが語られる（名前が付いて初めて情報として伝播できる）
 * - 聞き手は、複数の出所から良い評価に行き当たる（出所2つ以上・値0.4以上）か、同じ構造の型の解消されない失敗を抱えていれば、
 *   近くに同じ概念がなければ自分の住まいに真似て立てる（評判の先行：経験より先に伝聞で広がることがある）
 * - 真似の正確さ：聞き取りの正確さが 0.85 を下回るほど、部品が1つ入れ替わった変異になりやすい（集落ごとの変異）
 * - 意見箱：近くの患者は利用者評価を箱に入れ、通りがかった治療者（亡くなっていれば同じ系譜の人）が読む
 */

import { crossSpeciesFidelity, isSocialBeing } from '../models/SpeciesSociety';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Concept, ConceptPrimitive } from '../models/LearningTypes';
import { infoDistance } from '../data/informationChannels';
import { SPEAK_INTERVAL, UNDERSTAND_FIDELITY, nearbyAgents } from './InformationPropagation';
import { hearConcept, experienceConcept, viewToTell } from './ConceptViews';
import { CONCEPT_INTELLECT, conceptOf, foundInstance, instanceNear, unresolvedCluster, useInstance } from './ConceptEmergence';
import { deliverVerdict } from './LearningCycle';
import { learningOf } from './LearningVectors';
import { perceivesPerson } from './InterpreterSense';
import { bumpInfoLearn } from './InfoLearnMeter';

const ADOPT_VALUE = 0.4;
const ADOPT_SOURCES = 2;
/** これ以上の正確さで聞けば、部品を取り違えずに真似られる */
const FAITHFUL_COPY = 0.85;
const BOX_CAP = 20;
const PRIMITIVES: readonly ConceptPrimitive[] = ['store_at_place', 'delegate_role', 'carry_object', 'gather_on_schedule', 'mark', 'record'];

function hash01(a: number, b: number): number {
  let h = Math.imul(a ^ Math.imul(b, 0x9e3779b1), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 聞き取りの正確さ：聞き手の濁りと、語り手の様式を聞き手の種族が受け取れる割合（同じ種族どうしは 1） */
const fidelityOf = (listener: WorldAgent, speaker: WorldAgent): number => 0.92 * (1 - Math.min(100, listener.noise) / 250) * crossSpeciesFidelity(speaker, listener);

/** 語りかける相手：声の届く距離（ask）の内の、語り手をいま知覚している（既存の人の視界）いちばん近い人（2026-12-20 その11 から知覚を問う） */
function nearestPartner(state: SimulationWorldState, a: WorldAgent): WorldAgent | null {
  const r = infoDistance(state.scale, 'ask');
  let best: WorldAgent | null = null;
  let bestD = Infinity;
  for (const o of nearbyAgents(state, a.x, a.y, r)) {
    if (o === a || !isSocialBeing(o)) continue;
    if (!perceivesPerson(state, o, a)) continue;
    const d = Math.hypot(o.x - a.x, o.y - a.y);
    if (d <= r && (d < bestD || (d === bestD && best !== null && o.id < best.id))) {
      best = o;
      bestD = d;
    }
  }
  return best;
}

/** 聞いた概念を真似て立てる（正確に聞けなければ部品が1つ入れ替わった変異になる） */
function imitate(state: SimulationWorldState, a: WorldAgent, c: Concept, fidelity: number): void {
  const st = state.learning.stats;
  let target = c;
  if (fidelity < FAITHFUL_COPY && hash01(a.id, c.id) < (FAITHFUL_COPY - fidelity) * 4) {
    const ps = [...c.primitives];
    const others = PRIMITIVES.filter((p) => !ps.includes(p));
    const at = Math.floor(hash01(c.id, a.id) * ps.length);
    ps[at] = others[Math.floor(hash01(a.id ^ 0x2c1b, c.id) * others.length)];
    target = {
      id: state.learning.nextId++,
      primitives: ps,
      motiveUnit: c.motiveUnit,
      motiveStruct: c.motiveStruct,
      inventorId: a.id,
      inventor: { intellect: a.effectiveIntellect, innate: a.innateIntellect, sex: a.sex, generation: a.generation, motherId: a.motherId, fatherId: a.fatherId },
      inventorSpecies: a.species,
      parentId: c.id,
      name: null,
      bornTick: state.tick,
      instances: 0,
      named: false,
      abandoned: 0,
    };
    state.learning.concepts.push(target);
    st.conceptMutants++;
    state.speciesSociety.conceptMutants[a.species]++;
  }
  st.conceptCopies++;
  state.speciesSociety.conceptCopies[a.species]++;
  if (c.inventorSpecies && c.inventorSpecies !== a.species) state.speciesSociety.conceptCrossCopies++;
  foundInstance(state, a, target);
}

/** 聞いた評価で真似るか：複数の出所の良い評価（評判の密度）か、同じ構造の型の解消されない失敗を抱えている */
function considerAdoption(state: SimulationWorldState, a: WorldAgent, c: Concept, value: number, sources: number, fidelity: number): void {
  const L = learningOf(a);
  if (state.tick < L.conceptCooldownUntil || a.workCapacity <= 0 || value <= 0) return;
  if (instanceNear(state, a, a.homeX, a.homeY, c.primitives, 'know')) return;
  const byReputation = value >= ADOPT_VALUE && sources >= ADOPT_SOURCES;
  const intellect = a.effectiveIntellect;
  const cluster = intellect >= CONCEPT_INTELLECT * 0.5 ? unresolvedCluster(a, intellect) : null;
  const byNeed = cluster !== null && cluster.struct === c.motiveStruct;
  if (byReputation || byNeed) imitate(state, a, c, fidelity);
}

/**
 * 意見箱：箱を目にしている患者は利用者評価を入れ、箱を目にしている治療者・同じ系譜の人は読む。
 * 2026-12-20 その11：読む人は、宛先が自分か、自分の仮説の系譜か（読む本人の覚え）だけで決める。宛先の治療者が生きているか（世界の名簿）は見ない
 */
function useBox(state: SimulationWorldState, a: WorldAgent, byId: Map<number, WorldAgent>): void {
  const inst = instanceNear(state, a, a.x, a.y, ['record', 'store_at_place'], 'see');
  if (!inst) return;
  const L = a.learning;
  if (L && L.verdicts.length > 0 && inst.box.length < BOX_CAP) {
    for (const v of L.verdicts) if (!inst.box.some((x) => x.evalId === v.evalId)) inst.box.push({ ...v });
    L.verdicts = [];
    useInstance(state, inst, 'box_submit', [a]);
    experienceConcept(state, a, inst.conceptId, 0.5);
  }
  if (inst.box.length === 0 || !L) return;
  const keep = [];
  for (const v of inst.box) {
    const mine = v.healerId === a.id || L.hypotheses.some((h) => h.lineage === v.lineage);
    if (mine && deliverVerdict(state, a, v.ok, v.evalId, v.lineage, byId)) {
      bumpInfoLearn(state, v.healerId === a.id ? '意見箱:宛先の治療者本人が読んだ' : '意見箱:同じ系譜の仮説を持つ人が読んだ');
      useInstance(state, inst, 'box_read', [a]);
      experienceConcept(state, a, inst.conceptId, 1);
      continue;
    }
    if (state.tick - v.tick < 800) keep.push(v);
  }
  inst.box = keep;
}

/** 会話の番：意見箱を使い、概念への評価を近くの1人に語り、聞き手が真似るかを決める */
export function processConceptTalk(state: SimulationWorldState, byId: Map<number, WorldAgent>): void {
  if (state.learning.instances.length === 0 && state.learning.concepts.length === 0) return;
  const phase = state.tick % SPEAK_INTERVAL;
  for (const a of state.agents) {
    if (!isSocialBeing(a) || !a.learning || a.id % SPEAK_INTERVAL !== phase) continue;
    useBox(state, a, byId);
    if (a.w[1] <= -0.3 && !a.isMute) continue;
    const told = viewToTell(a);
    if (!told) continue;
    const listener = nearestPartner(state, a);
    if (!listener) continue;
    const fidelity = fidelityOf(listener, a);
    if (fidelity < UNDERSTAND_FIDELITY) continue;
    const view = hearConcept(state, listener, a.id, told.conceptId, told.view.value, fidelity, told.view.named === true);
    state.learning.stats.conceptTold++;
    state.speciesSociety.conceptTold[a.species]++;
    if (listener.species !== a.species) state.speciesSociety.conceptCrossTold++;
    const c = conceptOf(state, told.conceptId);
    // 真似るのは、聞き手が名で呼んでいる（名で語られて聞いた）概念だけ（2026-12-20 その11 から世界の登録簿の named は見ない）
    if (view && c && view.named) {
      bumpInfoLearn(state, '概念の語り:名で語られた良い評価・悪い評価を聞いて真似るかを考えた');
      considerAdoption(state, listener, c, view.value, view.sources ?? 1, fidelity);
    }
  }
}
