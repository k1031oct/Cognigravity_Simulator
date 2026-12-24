/**
 * 必需品（衣・住）の場面検証（docs/necessities-commerce-spec-2026-12-11.md 1章）
 *
 * - 曝露：同じ高みの夜に、衣のない人間は衣を着た人間より体が削れ、削れが溜まると曝露の失敗として学習に渡る
 * - 種族の耐え方：深みの冷たさは海の民をほとんど削らず、人間を削る。高みの寒さは山の民をほとんど削らない
 * - 種族の形：他種族の衣は守らない。住まいは中にいる間だけ曝露を遮り、脅威の傷を和らげる
 * - 衣・住まいは対策として作られる（種族の材を採る）。配られない
 * - 同じ場面は同じ結果になる（決定性）
 */

import { lifeBeats } from '../src/data/timeScale';
import { createInitialWorldState, computeEnvClocks, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import { buildDwelling, coverOf, makeClothing, processExposure, rawExposure, shelterDamageFactor, shelterOf } from '../src/engine/Exposure';
import type { Species } from '../src/models/types';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

function being(state: SimulationWorldState, rng: SeededRandom, species: Species, x: number, y: number): WorldAgent {
  const a = new WorldAgent(state.nextId++, species, x, y, state, rng);
  a.age = a.maxAge * 0.4;
  a.energy = 90;
  a.x = x;
  a.y = y;
  a.homeX = x;
  a.homeY = y;
  state.agents.push(a);
  return a;
}

/** 夜の高みに置いて、曝露だけを進める */
function exposureScenario(seed: number): { bare: number; clothed: number; failures: number; covered: boolean } {
  const state = createInitialWorldState(seed);
  const rng = new SeededRandom(seed);
  const bare = being(state, rng, 'human', 0.5, 0.05);
  const clothed = being(state, rng, 'human', 0.52, 0.05);
  // 2体の id の剰余がそろうよう、同じ間隔で見る
  clothed.clothing = 1;
  clothed.clothingSpecies = 'human';
  let failures = 0;
  const before = { bare: 0, clothed: 0 };
  const first = { bare: 0, clothed: 0 };
  for (let i = 0; i < lifeBeats(400); i++) {
    // 削れの比較は、最初の失敗（対策で衣・住まいを作る）より前の 32tick で見る
    if (i === 32) Object.assign(first, before);
    state.tick++;
    const env = { ...computeEnvClocks(state), rhythmProgress: 0.9 };
    bare.energy = 50;
    clothed.energy = 50;
    processExposure(state, env);
    before.bare += 50 - bare.energy;
    before.clothed += 50 - clothed.energy;
  }
  failures = state.necessities.exposureFailures.human;
  // 失敗のあと、衣のなかった人は対策として衣か住まいを作っている（配られていない）
  const covered = (bare.clothing > 0 && bare.clothingSpecies === 'human') || bare.dwelling !== null;
  return { bare: first.bare, clothed: first.clothed, failures, covered };
}

function toleranceScenario(seed: number): string {
  const state = createInitialWorldState(seed);
  const rng = new SeededRandom(seed);
  const env = { ...computeEnvClocks(state), rhythmProgress: 0.4, mistLevel: 0 };
  const deepHuman = being(state, rng, 'human', 0.5, 0.97);
  const deepSea = being(state, rng, 'abyssal', 0.5, 0.97);
  const highHuman = being(state, rng, 'human', 0.5, 0.03);
  const highMountain = being(state, rng, 'highlander', 0.5, 0.03);
  const r = (a: WorldAgent) => rawExposure(state, a, env);
  assert(r(deepSea) < r(deepHuman) * 0.5, '深みの冷たさが海の民を人間と同じように削ります');
  assert(r(highMountain) < r(highHuman) * 0.5, '高みの寒さが山の民を人間と同じように削ります');
  return `深み 人${r(deepHuman).toFixed(2)}・海${r(deepSea).toFixed(2)}、高み 人${r(highHuman).toFixed(2)}・山${r(highMountain).toFixed(2)}`;
}

function formScenario(seed: number): void {
  const state = createInitialWorldState(seed);
  const rng = new SeededRandom(seed);
  const h = being(state, rng, 'human', 0.5, 0.5);
  h.clothing = 1;
  h.clothingSpecies = 'abyssal';
  assert(coverOf(h) === 0, '他種族の衣が人間を守っています');
  h.clothingSpecies = 'human';
  assert(coverOf(h) > 0.4, '自分の種族の衣が守りません');
  h.dwelling = { x: 0.5, y: 0.5, integrity: 1, species: 'human', builtTick: 0, fatigue: 0, sign: 0, noticedSign: 0 };
  assert(shelterOf(h) > 0.8 && shelterDamageFactor(h) < 0.6, '住まいの中で曝露・脅威の傷が和らぎません');
  h.x = 0.7;
  assert(shelterOf(h) === 0 && shelterDamageFactor(h) === 1, '住まいの外でも住まいが守っています');
}

function makeScenario(seed: number): string {
  const state = createInitialWorldState(seed);
  const rng = new SeededRandom(seed);
  const out: string[] = [];
  for (const sp of ['human', 'abyssal', 'highlander'] as const) {
    const a = being(state, rng, sp, 0.5, sp === 'abyssal' ? 0.9 : sp === 'highlander' ? 0.15 : 0.5);
    assert(a.clothing === 0 && a.dwelling === null, '衣・住まいが最初から配られています');
    const madeC = makeClothing(state, a);
    a.energy = 90;
    const madeD = buildDwelling(state, a);
    assert(!madeC || a.clothingSpecies === sp, '作った衣が自分の種族の形ではありません');
    assert(!madeD || a.dwelling?.species === sp, '建てた住まいが自分の種族の形ではありません');
    out.push(`${sp}: 衣${madeC ? '○' : '×'}・住${madeD ? '○' : '×'}`);
  }
  assert(state.necessities.clothingMade.human + state.necessities.clothingMade.abyssal + state.necessities.clothingMade.highlander >= 1, '衣がひとつも作れません');
  return out.join('、');
}

export function runNecessitiesVerification(): void {
  const e = exposureScenario(6101);
  assert(e.bare > e.clothed * 1.5, `衣のない人の削れ（${e.bare.toFixed(1)}）が衣を着た人（${e.clothed.toFixed(1)}）を十分に上回りません`);
  assert(e.failures >= 1, '曝露の削れが溜まっても失敗として学習に渡りません');
  assert(e.covered, '曝露の失敗のあと、衣も住まいも作られていません');
  const again = exposureScenario(6101);
  assert(again.bare === e.bare && again.clothed === e.clothed && again.failures === e.failures, '同じ曝露の場面が同じ結果になりません');
  const tol = toleranceScenario(6102);
  formScenario(6103);
  const made = makeScenario(6104);
  console.log('✅ 必需品（衣・住）の場面検証 OK');
  console.log(`   曝露の削れ（最初の32tick） 衣なし${e.bare.toFixed(1)}・衣あり${e.clothed.toFixed(1)}、400tickの曝露の失敗 ${e.failures}・対策で身を覆った ${e.covered ? 'はい' : 'いいえ'}`);
  console.log(`   種族の耐え方 ${tol}`);
  console.log(`   作る・建てる ${made}`);
}

