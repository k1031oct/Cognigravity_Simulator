/**
 * 技能の場面検証（docs/fix-plan-2-2026-12-12.md 4章。DATA_FLOW.md 4章）
 *
 * - 習熟は職ごとに残り、職を替えて戻れば続きから。治す技能が身についた人は、ほかの職でも治せる
 * - 治療のたび・取り持つたびに、相手から塩貨を受け取る（動いた塩貨の合計は変わらない）
 * - 呼び名は、使った技能と稼ぎから後で付く
 * - 稼ぐ技のない人は、近くで稼いでいる人から技を教わる
 */

import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import type { JobId } from '../src/data/ecologyAndIndustries';
import { addFood } from '../src/models/EcosystemGrid';
import { processMedicine } from '../src/engine/Medicine';
import { noteMediation } from '../src/engine/Languages';
import { executeCountermeasure } from '../src/engine/LearningCountermeasures';
import { noteEarning, processSkills, skillLevel, skillOf } from '../src/engine/Skills';

import { FOOD_DAY_TICKS } from '../src/data/ecologyAndIndustries';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

function person(state: SimulationWorldState, rng: SeededRandom, job: JobId | null, wealth = 10): WorldAgent {
  const a = new WorldAgent(state.nextId++, 'human', 0.5, 0.45, state, rng);
  a.age = a.maxAge * 0.4;
  a.job = job;
  a.energy = 90;
  a.satiety = 70;
  a.wealth = wealth;
  state.agents.push(a);
  return a;
}

export function runSkillVerification(): void {
  const state = createInitialWorldState(21);
  const rng = new SeededRandom(21);

  // 職を替えても、前の技能は残る
  const a = person(state, rng, 'salt_scraper');
  a.mastery = 0.6;
  a.job = 'farmer';
  assert(a.mastery === 0 && skillLevel(a, 'salt_scraper') === 0.6, '職を替えると、前の技能が残りません');

  // 農耕師のまま、身についた技能で治し、代金を受け取る
  addFood(a.larder, 'fish', 5);
  const patient = person(state, rng, null);
  patient.saltLevel = 55;
  const coin = a.wealth + patient.wealth;
  state.tick = 5;
  processMedicine(state);
  assert(patient.saltLevel < 50 && state.skills.curedOffJob === 1, '治す技能のある人が、ほかの職のままでは治せません');
  assert(a.wealth === 13 && Math.abs(a.wealth + patient.wealth - coin) < 1e-9 && a.skills.salt_scraper!.earned === 3, `治療の代金が患者から渡っていません（${a.wealth}）`);
  // 腕が届かない治療にも手間賃はかかる
  patient.saltLevel = 80;
  state.tick = 10;
  const before = a.wealth;
  processMedicine(state);
  assert(patient.saltLevel === 80 && a.wealth === before + 1, '治せなかった治療の手間賃が渡っていません');

  // 取り持つたびに、双方が払う。腕が上がれば手間賃も上がる
  const m = person(state, rng, 'farmer', 0);
  const p = person(state, rng, null, 5);
  const q = person(state, rng, null, 5);
  for (let i = 0; i < 6; i++) noteMediation(state, m, p, q, 'trade');
  assert(m.interpreter && m.wealth > 6 * 0.2 && m.wealth < 6 * 0.4 && p.wealth === q.wealth && Math.abs(m.wealth + p.wealth + q.wealth - 10) < 1e-9, `仲介の手間賃が双方から渡っていません（${m.wealth}）`);
  assert(skillLevel(m, 'interpret') > 0.4 && state.skills.mediationsAfter === 1, '取り持つたびに通訳の技能が上がりません');
  const poor = person(state, rng, null, 0);
  noteMediation(state, m, poor, poor, 'talk');
  assert((state.skills.unpaid.interpret ?? 0) === 2 && poor.wealth === 0, '持ち合わせのない人から取り立てています');

  // 呼び名：稼ぎと使用から後で付く（この人は農耕師だが、取り持つことで暮らしている）
  for (let i = 0; i < FOOD_DAY_TICKS; i++) {
    state.tick++;
    processSkills(state);
  }
  assert(m.job === 'farmer' && m.label === 'interpret' && m.role === '通訳', `呼び名が使った技能と稼ぎから付きません（${m.role}）`);

  // 稼ぐ技を教わる：近くで近ごろ稼いでいる人から
  const master = person(state, rng, 'artisan');
  skillOf(master, 'artisan').level = 0.8;
  noteEarning(state, master, 'artisan', 50);
  const learner = person(state, rng, 'farmer', 0);
  learner.tongue = master.tongue;
  const ok = executeCountermeasure(state, 'learn_trade', learner, learner, 'hunger', 48);
  assert(ok && skillLevel(learner, 'artisan') > 0.1 && skillLevel(learner, 'artisan') < 0.8, '稼いでいる人から技を教われません');

  console.log(
    `[OK] 技能の場面検証完了：職を替えても残る技能で治療（代金3・失敗1）・6回の仲介で ${m.wealth.toFixed(2)}塩貨（通訳の習熟 ${skillLevel(m, 'interpret').toFixed(2)}）・呼び名『${m.role}』・教わった習熟 ${skillLevel(learner, 'artisan').toFixed(2)}`
  );
}
