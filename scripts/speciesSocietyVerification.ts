/**
 * 3種族の社会形成の場面検証（docs/three-species-society-spec-2026-12-10.md）
 *
 * - 海の民の生理の失敗（濁りの蓄積）が、人間の問題ベクトルを流用しない成分で記憶され、種族の対策の仮説として試される
 *   （霧水を買う：種族を越えた売り買いとして数えられる。窓の終わりに濁りが減っていれば成功として残る）
 * - 山の民の戒律との摩擦（塩貨を持ってしまう）は「持ち物を手放す」で解け、近くの者へ渡る
 * - 人間の問題ベクトルは、海・山の民の成分が常に0（人間どうしの照合はこれまでと同じ）
 * - 種族を越えた聞き取り：同じ種族どうしは 1、海の民の共鳴は山の民にはほとんど届かない、人間の声は海の民に届きにくい
 * - 海の民の濁りの溜め場（概念の実体）：近くの海の民の濁りを溜め、担い手が潮珀として人の倉庫へ運ぶ
 * - 同じ場面は同じ結果になる（決定性）
 */

import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import { encounterProblem, processLearningCycle } from '../src/engine/LearningCycle';
import { problemVectorOf } from '../src/engine/LearningVectors';
import { NATIVE_SURFACE_START, VECTOR_DIMS, type Concept } from '../src/models/LearningTypes';
import { crossSpeciesFidelity } from '../src/models/SpeciesSociety';
import { conceptName, foundInstance, processConcepts } from '../src/engine/ConceptEmergence';
import { nativeFailureOf } from '../src/engine/NativeProblems';
import { STRUCT_DEPLETION } from '../src/models/LearningTypes';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

function being(state: SimulationWorldState, rng: SeededRandom, species: 'human' | 'abyssal' | 'highlander', x: number, y: number): WorldAgent {
  const a = new WorldAgent(state.nextId++, species, x, y, state, rng);
  a.age = a.maxAge * 0.4;
  a.energy = 90;
  a.noise = 0;
  a.x = x;
  a.y = y;
  state.agents.push(a);
  return a;
}

function murkScenario(seed: number): string {
  const state = createInitialWorldState(seed);
  const rng = new SeededRandom(seed);
  const sea = being(state, rng, 'abyssal', 0.5, 0.88);
  sea.intellect = 0.6;
  sea.noise = 70;
  sea.wealth = 30;
  // 霧水の在庫は場所ごと（engine/KirimizuPlaces）。どの場所も10にしておく
  state.kirimizuPlaces.fill(10);
  const st = state.speciesSociety;
  assert(nativeFailureOf(state, sea) === 'murk', `濁り70の海の民の失敗が濁りの蓄積になりません: ${nativeFailureOf(state, sea)}`);
  const vec = problemVectorOf(state, sea, 'murk', false, { load: 0 });
  assert(vec.length === VECTOR_DIMS && vec[NATIVE_SURFACE_START] > 0, '海の民の問題ベクトルに濁りの成分が立ちません');
  assert(vec[1] === 0 && vec[2] === 0 && vec[3] === 0, '海の民の問題ベクトルに人間の毒・飢えの成分が流用されています');
  encounterProblem(state, sea, sea, 'murk', false);
  const h = sea.learning?.hypotheses[0];
  assert(h !== undefined && h.unit === 'murk', '海の民が濁りの仮説を立てません');
  assert(st.learnGenerated.abyssal === 1 && st.learnExecuted.abyssal === 1, `海の民の学習が種族別に数えられません: ${JSON.stringify(st.learnGenerated)}`);
  assert(h!.counter === 'drink_mist_water', `塩貨を持つ海の民の最初の対策が霧水になりません: ${h!.counter}`);
  assert(sea.noise < 70 - 40 && state.kirimizuPlaces.filter((v) => v === 9).length === 1 && state.kirimizuPlaces.filter((v) => v === 10).length === state.kirimizuPlaces.length - 1, '霧水で濁りが晴れていません');
  assert(st.crossTrades.abyssal === 1, '霧水の売り買いが種族を越えた売り買いとして数えられません');
  // 窓の終わりまで進めて、成功として残るか
  const byId = new Map(state.agents.map((a) => [a.id, a]));
  for (let t = 0; t < 400; t++) {
    state.tick++;
    processLearningCycle(state, byId);
    sea.noise = Math.min(sea.noise, 20);
  }
  assert(h!.directOk > 0 && st.learnOk.abyssal > 0, `霧水の仮説が成功として残りません: ${JSON.stringify(h)}`);
  return `濁り70→${sea.noise.toFixed(0)}、仮説「${h!.counter}」成功 ${h!.directOk.toFixed(2)}`;
}

function vowScenario(seed: number): string {
  const state = createInitialWorldState(seed);
  const rng = new SeededRandom(seed);
  const ridge = being(state, rng, 'highlander', 0.4, 0.45);
  const poor = being(state, rng, 'human', 0.4 + 0.002, 0.45);
  ridge.wealth = 12;
  ridge.intellect = 0.5;
  poor.wealth = 0;
  assert(nativeFailureOf(state, ridge) === 'vow', `塩貨を持った山の民の失敗が戒律との摩擦になりません: ${nativeFailureOf(state, ridge)}`);
  encounterProblem(state, ridge, ridge, 'vow', false);
  const h = ridge.learning?.hypotheses[0];
  assert(h?.counter === 'give_away', `山の民の最初の対策が手放すことになりません: ${h?.counter}`);
  assert(ridge.wealth === 0 && poor.wealth === 12, '手放した塩貨が近くの貧しい者へ渡っていません');
  return `山の民の塩貨12→0、近くの人間へ12`;
}

function humanVectorUnchanged(seed: number): void {
  const state = createInitialWorldState(seed);
  const rng = new SeededRandom(seed);
  const h = being(state, rng, 'human', 0.5, 0.45);
  h.noise = 90;
  h.etherealness = 60;
  h.wealth = 50;
  const v = problemVectorOf(state, h, 'mist', false, { load: 0 });
  for (let i = NATIVE_SURFACE_START; i < VECTOR_DIMS; i++) assert(v[i] === 0, `人間の問題ベクトルに海・山の民の成分 ${i} が立っています`);
}

function fidelity(seed: number): string {
  const state = createInitialWorldState(seed);
  const rng = new SeededRandom(seed);
  const h1 = being(state, rng, 'human', 0.5, 0.45);
  const h2 = being(state, rng, 'human', 0.5, 0.45);
  const sea = being(state, rng, 'abyssal', 0.5, 0.6);
  const ridge = being(state, rng, 'highlander', 0.5, 0.4);
  h1.tongue = 2;
  h2.tongue = 2;
  assert(crossSpeciesFidelity(h1, h2) === 1, '同じ母語の人間どうしの聞き取りが変わっています');
  h2.tongue = 1;
  assert(crossSpeciesFidelity(h1, h2) < 1, '母語の違う人間どうしが完全に伝わっています（三言語）');
  h2.tongue = 2;
  const seaToRidge = crossSpeciesFidelity(sea, ridge);
  const humanToSea = crossSpeciesFidelity(h1, sea);
  assert(seaToRidge < 0.3, `海の民の共鳴が山の民に届きすぎます: ${seaToRidge}`);
  assert(humanToSea < 1 && humanToSea > 0, `人間の声の海の民への届き方がおかしい: ${humanToSea}`);
  return `海→山 ${seaToRidge.toFixed(2)}、人→海 ${humanToSea.toFixed(2)}、山→人 ${crossSpeciesFidelity(ridge, h1).toFixed(2)}`;
}

function murkStore(seed: number): { text: string; key: string } {
  const state = createInitialWorldState(seed);
  const rng = new SeededRandom(seed);
  const keeper = being(state, rng, 'abyssal', 0.5, 0.88);
  keeper.homeX = 0.5;
  keeper.homeY = 0.88;
  const kin = Array.from({ length: 4 }, (_, i) => being(state, rng, 'abyssal', 0.5 + i * 0.001, 0.88));
  for (const k of kin) k.noise = 60;
  const c: Concept = {
    id: state.learning.nextId++,
    primitives: ['store_at_place', 'carry_object'],
    motiveUnit: 'shed',
    motiveStruct: STRUCT_DEPLETION,
    inventorId: keeper.id,
    inventor: { intellect: 0.5, innate: 0.5, sex: keeper.sex, generation: 0, motherId: -1, fatherId: -1 },
    inventorSpecies: 'abyssal',
    parentId: null,
    name: null,
    bornTick: 0,
    instances: 0,
    named: false,
    abandoned: 0,
  };
  state.learning.concepts.push(c);
  const inst = foundInstance(state, keeper, c);
  const before = state.warehouse.rawShiohaku;
  const byId = new Map(state.agents.map((a) => [a.id, a]));
  for (let t = 0; t < 60; t++) {
    state.tick++;
    processConcepts(state, byId);
  }
  const shed = kin.reduce((s, k) => s + (60 - k.noise), 0);
  assert(shed > 0 && inst.uses > 0, '濁りの溜め場に近くの海の民が濁りを置いていきません');
  assert(state.warehouse.rawShiohaku > before, '担い手が溜まった潮珀を人の倉庫へ運びません');
  assert(conceptName(c) === '濁りの溜め場', `名前が濁りの溜め場になりません: ${conceptName(c)}`);
  return {
    text: `近くの海の民が置いた濁り ${shed}、人の倉庫へ運ばれた潮珀 ${(state.warehouse.rawShiohaku - before).toFixed(1)}`,
    key: `${shed}|${inst.uses}|${inst.stock}|${state.warehouse.rawShiohaku}`,
  };
}

export function runSpeciesSocietyVerification(): void {
  const murk = murkScenario(71);
  const vow = vowScenario(72);
  humanVectorUnchanged(73);
  const fid = fidelity(74);
  const store = murkStore(75);
  assert(murkStore(75).key === store.key, '濁りの溜め場の場面が同じ結果になりません（決定性）');
  assert(murkScenario(71) === murk, '海の民の学習の場面が同じ結果になりません（決定性）');
  console.log(`[OK] 3種族の社会形成：海の民の濁り（${murk}）、山の民の戒律（${vow}）、人間の問題ベクトルは不変、聞き取り（${fid}）`);
  console.log(`     海の民の濁りの溜め場：${store.text}、決定性 OK`);
}
