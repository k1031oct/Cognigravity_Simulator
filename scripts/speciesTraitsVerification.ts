/**
 * 種族偏差・集合知・風化欲求・欲求の対・食性の場面検証
 * （docs/species-deviation-spec-2026-12-10.md・docs/food-ecology-spec-2026-12-10.md）
 *
 * - 種族の分布：知性は 海 < 人間 < 山、身体（体力の上限）は 山 < 人間 < 海、人間の幅がもっとも広い
 * - 深海の大結晶：確かめた知識を大結晶のそばで預けた海の民から、そばにいる別の（知性の低い）海の民が受け取る。
 *   潮間帯にいる者も、深い所でも大結晶から離れた者も受け取らない
 * - 山の民の風化欲求：欲求が満たされると溜まり、満ちると務めより稜線を選び、潮間帯へ下りる衝動が抑えられる。稜線で霧を吸うと抜ける
 * - 欲求の対：一方が満たされると、対の充足が下がって渇きになり、W の向きによらず目的を生む
 * - 食性：海の民は海のバイオマスを、山の民は霧を食べて食料値を補い、人間の倉庫の食料は減らない。海の民の漁は人間の倉庫へ入らない
 * - 同じ場面は同じ結果になる（決定性）
 */

import { lifeBeats } from '../src/data/timeScale';
import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import { drawInnateIntellect } from '../src/models/IntellectEndowment';
import { drawBody, meanSd, addMoment, type Moments } from '../src/models/SpeciesEndowment';
import { VECTOR_DIMS, type Hypothesis } from '../src/models/LearningTypes';
import { learningOf } from '../src/engine/LearningVectors';
import { atGreatCrystal, processGreatCrystal } from '../src/engine/GreatCrystal';
import { crystalPlace } from '../src/models/GreatCrystalTypes';
import { desireOf, satisfyDesire } from '../src/engine/Desires';
import { nativePurposeTarget } from '../src/models/NativeSocialLife';
import { feelsExcursionUrge } from '../src/models/NativeImpulses';
import { processNativeMetabolism } from '../src/engine/NativeMetabolism';
import { rawFoodTotal } from '../src/models/EcosystemGrid';
import { computeEnvClocks } from '../src/models/WorldState';
import { seaFoodRatio } from '../src/engine/WorldLifecycleProcesses';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../src/repositories/SimulationHistoryRepository';
import { runBeats } from './timescale/clock';

import { homelandAtLevel, homelandX, nearestAtLevel } from '../src/models/Geography';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

/** 始まりの土地の、東西の割合 u・地形の段 level の所に置く（以前は世界が1単位四方で、x・y がそのまま割合と段だった） */
function being(state: SimulationWorldState, rng: SeededRandom, species: 'human' | 'abyssal' | 'highlander', u: number, level: number): WorldAgent {
  const { x, y } = homelandAtLevel(homelandX(u), level);
  const a = new WorldAgent(state.nextId++, species, x, y, state, rng);
  a.age = a.maxAge * 0.4;
  a.energy = 90;
  a.noise = 0;
  a.x = x;
  a.y = y;
  state.agents.push(a);
  return a;
}

function distributions(): string {
  const intel: Record<string, Moments> = {};
  const cap: Record<string, Moments> = {};
  for (const sp of ['human', 'abyssal', 'highlander'] as const) {
    intel[sp] = { n: 0, sum: 0, sumSq: 0 };
    cap[sp] = { n: 0, sum: 0, sumSq: 0 };
    for (let id = 1; id <= 4000; id++) {
      addMoment(intel[sp], drawInnateIntellect(99, id, sp));
      addMoment(cap[sp], drawBody(99, id, sp, id % 2 ? 'male' : 'female').energyCap);
    }
  }
  const i = (sp: string) => meanSd(intel[sp]);
  const c = (sp: string) => meanSd(cap[sp]);
  assert(i('abyssal').mean < i('human').mean && i('human').mean < i('highlander').mean, '知性の中心が 海 < 人間 < 山 になりません');
  assert(i('human').sd > i('abyssal').sd && i('human').sd > i('highlander').sd, '人間の知性の幅がいちばん広くありません');
  assert(c('highlander').mean < c('human').mean && c('human').mean < c('abyssal').mean, '体力の上限が 山 < 人間 < 海 になりません');
  assert(c('human').sd > c('abyssal').sd && c('human').sd > c('highlander').sd, '人間の身体の幅がいちばん広くありません');
  // 人間の知性はこれまでの分布のまま（種族の引数なしと同じ値）
  for (let id = 1; id <= 50; id++) assert(drawInnateIntellect(7, id) === drawInnateIntellect(7, id, 'human'), '人間の知性の抽選が変わっています');
  const f = (m: { mean: number; sd: number }, d = 3) => `${m.mean.toFixed(d)}±${m.sd.toFixed(d)}`;
  return `知性 海${f(i('abyssal'))}・人${f(i('human'))}・山${f(i('highlander'))}、体力の上限 海${f(c('abyssal'), 1)}・人${f(c('human'), 1)}・山${f(c('highlander'), 1)}`;
}

function knownHypothesis(state: SimulationWorldState): Hypothesis {
  const id = state.learning.nextId++;
  return {
    id,
    lineage: id,
    problem: new Array(VECTOR_DIMS).fill(0),
    unit: 'murk',
    provider: false,
    factor: 'held_murk',
    counter: 'drink_mist_water',
    trials: 3,
    userOk: 0,
    userNg: 0,
    directOk: 3,
    selfOnlyOk: 0,
    window: 120,
    prior: 0,
    heardFrom: null,
    formedTick: 0,
    lastUsedTick: 0,
  };
}

function crystalScenario(seed: number): string {
  const state = createInitialWorldState(seed);
  const rng = new SeededRandom(seed);
  const teacher = being(state, rng, 'abyssal', 0.4, 0.9);
  const learner = being(state, rng, 'abyssal', 0.6, 0.9);
  const ashore = being(state, rng, 'abyssal', 0.5, 0.5);
  // 同期の条件は大結晶のそばにいること：預ける者と受け取る者は大結晶の所に置く
  for (const a of [teacher, learner]) Object.assign(a, crystalPlace(state.greatCrystal));
  // 深い段（0.88）でも大結晶から離れた海の民
  const apart = being(state, rng, 'abyssal', 0.5, 0.88);
  Object.assign(apart, nearestAtLevel(state.greatCrystal.x + 2, state.greatCrystal.y, 0.88));
  assert(!atGreatCrystal(state, ashore) && !atGreatCrystal(state, apart), '離れた場所に置いたはずの海の民が大結晶のそばにいます');
  learner.intellect = 0.03;
  learningOf(teacher).hypotheses.push(knownHypothesis(state));
  for (const a of [learner, ashore, apart]) learningOf(a).problems.push({ vec: new Array(VECTOR_DIMS).fill(0), unit: 'murk', tick: 0, x: a.x, y: a.y, resolved: false });
  ashore.cycleState = 'excursion';
  // 預ける番 → 受け取る番（id でずれる番を一巡させる）
  for (let k = 0; k < 40; k++) {
    processGreatCrystal(state);
    state.tick++;
  }
  const st = state.speciesTraits;
  assert(state.greatCrystal.records.length === 1, `大結晶に知識が刻まれません: ${state.greatCrystal.records.length}`);
  const got = learner.learning!.hypotheses.find((h) => h.fromCrystal);
  assert(got !== undefined && got.counter === 'drink_mist_water', '深みの海の民が大結晶から知識を受け取りません');
  assert(!ashore.learning!.hypotheses.some((h) => h.fromCrystal), '潮間帯にいる海の民が大結晶から受け取っています（大結晶のそばにいることが条件）');
  assert(!apart.learning!.hypotheses.some((h) => h.fromCrystal), '深い所でも大結晶から離れた海の民が受け取っています（大結晶のそばにいることが条件）');
  assert(learner.intellect < 0.1, '受け取った海の民の知性が上がっています（記録で補うだけ）');
  return `預け入れ ${st.crystalDeposits}・受け取り ${st.crystalReceipts}、受け取った海の民の知性 ${learner.intellect.toFixed(2)}・前評判 ${got!.prior.toFixed(2)}`;
}

function weatherScenario(seed: number): string {
  const state = createInitialWorldState(seed);
  const rng = new SeededRandom(seed);
  const hl = being(state, rng, 'highlander', 0.5, 0.2);
  hl.satiety = 80;
  hl.task = { kind: 'desire', refId: -1, x: 0.5, y: 0.5, until: 999, intent: 'test' };
  const env = computeEnvClocks(state);
  assert(nativePurposeTarget(hl, env, state, rng) !== null, '風化欲求のない山の民が務めへ向かいません');
  desireOf(hl);
  satisfyDesire(state, hl, 'autonomy', 1);
  assert(hl.weatherUrge >= 0.5, `欲求が満たされても風化欲求が溜まりません: ${hl.weatherUrge}`);
  assert(nativePurposeTarget(hl, env, state, rng) === null, '風化欲求の満ちた山の民が務めより稜線を選びません');
  // 越境の衝動の溜まり方
  const calm = being(state, rng, 'highlander', 0.4, 0.2);
  calm.curiosity = hl.curiosity;
  calm.satiety = hl.satiety;
  calm.excursionUrge = 0;
  hl.excursionUrge = 0;
  feelsExcursionUrge(calm);
  feelsExcursionUrge(hl);
  assert(hl.excursionUrge < calm.excursionUrge * 0.5, '風化欲求が潮間帯へ下りる衝動を抑えません');
  const urge = hl.weatherUrge;
  const eth = hl.etherealness;
  hl.satiety = 20;
  for (let t = 0; t < lifeBeats(40); t++) {
    processNativeMetabolism(state, 0.8);
    state.tick++;
  }
  assert(hl.weatherUrge < urge && hl.etherealness > eth, '稜線で霧を吸っても風化欲求が霧化へ抜けません');
  assert(hl.satiety > 20, '稜線の霧で山の民の食料値が補われません');
  return `風化欲求 ${urge.toFixed(2)} → ${hl.weatherUrge.toFixed(2)}（霧化 +${(hl.etherealness - eth).toFixed(1)}）、食料値 20 → ${hl.satiety.toFixed(0)}`;
}

function pairScenario(seed: number): string {
  const state = createInitialWorldState(seed);
  const rng = new SeededRandom(seed);
  const h = being(state, rng, 'human', 0.5, 0.45);
  h.w = [0.1, 0.1, 0.1, 0.6];
  const d = desireOf(h);
  satisfyDesire(state, h, 'remain', 1);
  assert(d.satisfaction.release < 0, `残存欲が満たされても解放欲の充足が下がりません: ${d.satisfaction.release}`);
  assert(state.speciesTraits.pairDrops === 1, '欲求の対の変化が数えられません');
  return `残存欲の充足 1.0 → 解放欲の充足 ${d.satisfaction.release.toFixed(2)}（W は解放の向きに偏っていない）`;
}

function foodScenario(seed: number): string {
  const state = createInitialWorldState(seed);
  const rng = new SeededRandom(seed);
  const sea = being(state, rng, 'abyssal', 0.5, 0.88);
  sea.satiety = 20;
  const hl = being(state, rng, 'highlander', 0.5, 0.2);
  hl.satiety = 20;
  state.warehouse.food.fish = 50;
  const whBefore = rawFoodTotal(state.warehouse);
  const seaBefore = seaFoodRatio(state);
  for (let t = 0; t < lifeBeats(40); t++) {
    processNativeMetabolism(state, 0.7);
    state.tick++;
  }
  assert(sea.satiety > 40, `海の民が海のバイオマスで食料値を補いません: ${sea.satiety}`);
  assert(seaFoodRatio(state) < seaBefore, '海の民が食べても海のバイオマスが減りません');
  assert(hl.satiety > 20, '山の民が霧で食料値を補いません');
  assert(rawFoodTotal(state.warehouse) === whBefore, '海・山の民が人間の倉庫の食料を食べています');
  // 食べられない時は減り、飢えで体が削れる
  const starving = being(state, rng, 'abyssal', 0.5, 0.5);
  starving.satiety = 5;
  const e0 = starving.energy;
  processNativeMetabolism(state, 0);
  assert(starving.energy < e0, '飢えた海の民の体が削れません');
  return `海の民の食料値 20 → ${sea.satiety.toFixed(0)}（海のバイオマス ${(seaBefore * 100).toFixed(1)}% → ${(seaFoodRatio(state) * 100).toFixed(1)}%）、山の民 20 → ${hl.satiety.toFixed(0)}、人間の倉庫は不変`;
}

function determinism(): void {
  const run = (): string => {
    const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 3131);
    runBeats(e, 1200);
    const st = e.getState();
    return JSON.stringify([st.speciesTraits, st.greatCrystal.records.map((r) => [r.hypothesis.lineage, r.deposits])]);
  };
  assert(run() === run(), '同じシードで種族偏差・集合知・食性の集計が一致しません');
}

export function runSpeciesTraitsVerification(): void {
  const dist = distributions();
  const crystal = crystalScenario(5101);
  const weather = weatherScenario(5102);
  const pair = pairScenario(5103);
  const food = foodScenario(5104);
  assert(crystalScenario(5101) === crystal && foodScenario(5104) === food, '同じ場面が同じ結果になりません');
  determinism();
  console.log(`[OK] 種族偏差：${dist}`);
  console.log(`     深海の大結晶：${crystal}`);
  console.log(`     山の民の風化欲求：${weather}`);
  console.log(`     欲求の対：${pair}`);
  console.log(`     食性：${food}。同じシードで集計が一致（決定性 OK）`);
}

