/**
 * 医療の検証（docs/medicine-system-spec-2026-12-10.md 6節）
 *
 * - 治療の成否は確率で振らず、治療者の習熟 ≧ 重症度 で決まる（同じ場面は何度やっても同じ結果）。習熟の高い治療者ほど重い状態を治せる
 * - お産は母体の健康度の帯域で決まり、医療職の介助者の習熟が帯域を引き上げる（低い → 中ほど → 高い）
 * - 新生児の脆弱期の生死は新生児自身の健康度で決まり、ケアする医療職がいれば引き上げられる
 * - 死因（傷・毒・出産・新生児・天寿・その他）が数えられる
 * 実測（治療の件数・治せた重さ・集落に医療職がいる/いないお産と新生児・死因）は multiSeedVerification で報告する。
 */

import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import { NEWBORN_FRAGILE_TICKS, classifyDeath, healthOf, processMedicine, resolveBirth, severityOf } from '../src/engine/Medicine';
import { addFood } from '../src/models/EcosystemGrid';
import type { JobId } from '../src/data/ecologyAndIndustries';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

function person(state: SimulationWorldState, rng: SeededRandom, job: JobId | null, mastery = 0): WorldAgent {
  const a = new WorldAgent(state.nextId++, 'human', 0.5, 0.45, state, rng);
  a.age = a.maxAge * 0.4;
  a.job = job;
  a.mastery = mastery;
  a.energy = 90;
  a.satiety = 70;
  state.agents.push(a);
  return a;
}

/** 塩化 55（重症度 0.5）の患者を、習熟 m の塩剥ぎ師だけがいる世界で1回診る。治ったら true */
function treatOnce(m: number): boolean {
  const state = createInitialWorldState(11);
  const rng = new SeededRandom(11);
  // 物資は治療者の蓄えにある（倉庫はない）
  const healer = person(state, rng, 'salt_scraper', m);
  addFood(healer.larder, 'fish', 10);
  const patient = person(state, rng, null);
  patient.saltLevel = 55;
  state.tick = 5;
  processMedicine(state);
  return patient.saltLevel < 50;
}

function runDeterministicCare(): void {
  const results = [0.3, 0.45, 0.5, 0.75].map((m) => [treatOnce(m), treatOnce(m), treatOnce(m)]);
  for (const r of results) assert(r[0] === r[1] && r[1] === r[2], '同じ場面で治療の結果が変わりました（確率で振っています）');
  assert(!results[0][0] && !results[1][0], '習熟が重症度に届かない治療者が治しました');
  assert(results[2][0] && results[3][0], '習熟が重症度に届いた治療者が治せません');

  const state = createInitialWorldState(12);
  const rng = new SeededRandom(12);
  const hurt = person(state, rng, null);
  hurt.energy = 30;
  hurt.lastWoundTick = 0;
  state.tick = 10;
  assert(severityOf(state, hurt, 'wound') === 0.5, `傷の重症度が体力の欠けの帯域になっていません: ${severityOf(state, hurt, 'wound')}`);
  console.log(
    `[OK] 治療は決定的：塩化55（重症度0.5）の患者を 習熟0.30・0.45 の塩剥ぎ師は治せず、0.50・0.75 は治す（各3回同じ結果）。体力30の傷は重症度0.5`
  );
}

const OUTCOME_LABEL: Record<string, string> = { normal: '通常の出産', hard: '難産', mother_dies: '母が亡くなる', child_dies: '子が亡くなる', both_die: '母子とも亡くなる' };

function runBirthAndNewborn(): void {
  const outcome = (carerMastery: number | null): string => {
    const state = createInitialWorldState(13);
    const rng = new SeededRandom(13);
    const mother = person(state, rng, null);
    mother.sex = 'female';
    mother.satiety = 30;
    mother.energy = 25;
    mother.vigor = 0;
    if (carerMastery !== null) person(state, rng, 'apothecary', carerMastery);
    return resolveBirth(state, mother, 40);
  };
  const lone = outcome(null);
  const helped = outcome(0.45);
  const skilled = outcome(0.85);
  assert(lone === 'mother_dies' || lone === 'child_dies' || lone === 'both_die', `健康度の低い母が介助なしで無事に産みました: ${lone}`);
  assert(helped === 'hard', `習熟0.45の介助者が帯域を1つ引き上げません: ${helped}`);
  assert(skilled === 'normal', `習熟0.85の介助者が帯域を2つ引き上げません: ${skilled}`);

  const newborn = (carerMastery: number | null): boolean => {
    const state = createInitialWorldState(14);
    const rng = new SeededRandom(14);
    const parentA = person(state, rng, null);
    const parentB = person(state, rng, null);
    const baby = new WorldAgent(state.nextId++, 'human', 0.5, 0.45, state, rng, parentA, parentB);
    baby.age = NEWBORN_FRAGILE_TICKS;
    baby.satiety = 5;
    baby.energy = 20;
    state.agents.push(baby);
    if (carerMastery !== null) person(state, rng, 'bell_warden', carerMastery);
    state.tick = 1;
    processMedicine(state);
    return baby.energy > 0;
  };
  assert(!newborn(null), '弱い新生児がケアなしで脆弱期を越えました');
  assert(newborn(0.45), 'ケアする医療職がいても弱い新生児が脆弱期を越えません');

  const state = createInitialWorldState(15);
  const rng = new SeededRandom(15);
  const a = person(state, rng, null);
  a.energy = 0;
  a.lastWoundTick = 0;
  state.tick = 5;
  assert(classifyDeath(state, a) === 'wound' && state.medicalStats.deathsByCause.wound === 1, '傷による死が数えられません');
  console.log(
    `[OK] お産と新生児：健康度${healthOf((() => { const s = createInitialWorldState(1); const m = person(s, new SeededRandom(1), null); m.satiety = 30; m.energy = 25; m.vigor = 0; return m; })()).toFixed(2)}の母は 介助なし「${OUTCOME_LABEL[lone]}」・習熟0.45の介助「${OUTCOME_LABEL[helped]}」・習熟0.85の介助「${OUTCOME_LABEL[skilled]}」。` +
      `弱い新生児は ケアなしで亡くなり、習熟0.45のケアで脆弱期を越える。死因（傷）を数える`
  );
}

export function runMedicineVerification(): void {
  runDeterministicCare();
  runBirthAndNewborn();
}
