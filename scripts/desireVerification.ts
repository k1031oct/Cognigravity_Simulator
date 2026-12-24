/**
 * 欲求の層・知性の分布と遺伝・身体の性差の検証（docs/desire-intellect-scale-spec-2026-12-10.md）
 *
 * 固定シナリオの単体チェック：
 * - 生まれつきの知性：大多数は低く、外れ値（≥0.3）が数%出る。異性の親からだけ弱く（25%）寄る。年齢の頭打ちは生まれつきの値を下回らない
 * - 実効の知性は飢えで下がらず、思考の濁り・塩化・霧化でだけ下がる
 * - 欲求：W が 0 の人は目的を生まない。w3 の高い人は必要を超えて溜め、見る者がいなければ見栄は満たされず、
 *   見る者の前で見せると名声の出来事になる。満たされても慣れて、また目的が生まれる。期限切れは不満を残さない
 * - 貸し借り：行き詰まった人に利付きで貸し、返させる。自立欲の人は借りを断る
 * - 雇用：余裕のある w3 高の人が採取の依頼を出して人を雇う
 * - 決定性：同じシードの自然の実行で欲求の集計が一致する
 */

import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import { WORLD_SCALE } from '../src/data/worldScale';
import { SEX_TRAITS } from '../src/data/sexTraits';
import { drawInnateIntellect, HEREDITY_PULL, INNATE_OUTLIER_LINE } from '../src/models/IntellectEndowment';
import { growIntellect } from '../src/engine/LearningVectors';
import { DESIRE_REVIEW_TICKS, desireOf, processDesires } from '../src/engine/Desires';
import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { runBeats } from './timescale/clock';

const M = (meters: number): number => meters / WORLD_SCALE.sizeM;

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

function adult(state: SimulationWorldState, rng: SeededRandom, w: [number, number, number, number], x = 0.5, y = 0.45): WorldAgent {
  const a = new WorldAgent(state.nextId++, 'human', x, y, state, rng);
  a.age = a.maxAge * 0.4;
  a.w = [...w];
  a.energy = 90;
  a.satiety = 70;
  a.noise = 0;
  state.agents.push(a);
  return a;
}

const idMap = (state: SimulationWorldState): Map<number, WorldAgent> => new Map(state.agents.map((a) => [a.id, a]));

/** 欲求だけを進める */
function advance(state: SimulationWorldState, ticks: number): void {
  for (let i = 0; i < ticks; i++) {
    state.tick++;
    processDesires(state, idMap(state));
  }
}

function runIntellect(): string {
  // 分布
  const N = 20000;
  const vals: number[] = [];
  for (let id = 1; id <= N; id++) vals.push(drawInnateIntellect(777, id));
  vals.sort((a, b) => a - b);
  const outliers = vals.filter((v) => v >= INNATE_OUTLIER_LINE).length / N;
  const med = vals[N / 2];
  assert(outliers > 0.02 && outliers < 0.07, `外れ値の割合が数%になっていません: ${(outliers * 100).toFixed(1)}%`);
  assert(med < 0.15, `大多数が低い分布になっていません（中央値 ${med.toFixed(3)}）`);

  // 遺伝：父は高く母は低い。娘は父へ寄り、息子は母へ寄る（同性の親からは継がない）
  const state = createInitialWorldState(41);
  const rng = new SeededRandom(41);
  const father = adult(state, rng, [0, 0, 0, 0.3]);
  father.sex = 'male';
  father.innateIntellect = 0.7;
  const mother = adult(state, rng, [0, 0, 0, 0.3]);
  mother.sex = 'female';
  mother.innateIntellect = 0.05;
  const sons: number[] = [];
  const daughters: number[] = [];
  for (let i = 0; i < 600; i++) {
    const c = new WorldAgent(state.nextId++, 'human', 0.5, 0.45, state, rng, father, mother);
    (c.sex === 'male' ? sons : daughters).push(c.innateIntellect);
    assert(c.motherId === mother.id && c.fatherId === father.id, '子の両親の記録が違います');
  }
  const avg = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
  const gap = avg(daughters) - avg(sons);
  const expected = HEREDITY_PULL * (0.7 - 0.05);
  assert(Math.abs(gap - expected) < 0.03, `娘と息子の差が異性の親への寄せ（${expected.toFixed(3)}）になっていません: ${gap.toFixed(3)}`);

  // 年齢の頭打ちは生まれつきの値を下回らない（天才は若くして天才）
  const genius = adult(state, rng, [0, 0, 0, 0.3]);
  genius.age = 1;
  genius.innateIntellect = 0.6;
  genius.intellect = 0.6;
  growIntellect(genius, 0.2);
  assert(genius.intellect >= 0.6, `若い天才の知性が頭打ちで削られました: ${genius.intellect}`);

  // 実効の知性は飢えで下がらず、濁り・塩化・霧化で下がる
  const p = adult(state, rng, [0, 0, 0, 0.3]);
  p.intellect = 0.5;
  p.noise = 0;
  p.satiety = 100;
  const fed = p.effectiveIntellect;
  p.satiety = 0;
  assert(p.effectiveIntellect === fed, '飢えで実効の知性が下がっています');
  p.saltLevel = 60;
  const salted = p.effectiveIntellect;
  p.saltLevel = 0;
  p.etherealness = 60;
  assert(salted < fed && p.effectiveIntellect < fed, '塩化・霧化で実効の知性が下がりません');

  assert(SEX_TRAITS.male.energyCap > SEX_TRAITS.female.energyCap && SEX_TRAITS.male.satietyUse > SEX_TRAITS.female.satietyUse, '男性の体力の上限・食料の消費が高くなっていません');
  assert(SEX_TRAITS.female.vigorDecay < SEX_TRAITS.male.vigorDecay && SEX_TRAITS.female.saltIntake < SEX_TRAITS.male.saltIntake, '女性の滋養の保持・塩化への耐性が高くなっていません');
  return `外れ値 ${(outliers * 100).toFixed(1)}%・中央値 ${med.toFixed(3)}、娘−息子 ${gap.toFixed(3)}（父0.7・母0.05）`;
}

function runDesires(): string {
  const state = createInitialWorldState(43);
  const rng = new SeededRandom(43);
  const st = state.desires.stats;
  // W が 0 の人は欲求も弱く、目的を生まない
  const flat = adult(state, rng, [0, 0, 0, 0], 0.2, 0.45);
  advance(state, DESIRE_REVIEW_TICKS * 5);
  assert(Object.values(st.generated).every((n) => n === 0), 'W が 0 の人が欲求から目的を生みました');
  assert(flat.desire !== null, '欲求の器が作られていません');

  // w3 の高い人：必要を超えて溜め、見る者がいなければ見栄は満たされない
  const rich = adult(state, rng, [0, 0, 0.8, 0], 0.8, 0.45);
  rich.wealth = 200;
  const firstTarget = desireOf(rich).hoardTarget;
  advance(state, DESIRE_REVIEW_TICKS * 3);
  assert(st.generated.wealth >= 1 && st.hoardReached >= 1, '蓄財の欲が目的を生んで溜めていません');
  assert(st.displays === 0 && st.displaysNoAudience >= 1, '見る者がいないのに見栄を張りました');
  assert(rich.grievance === 0, '欲求の目的が不満を残しました');
  // 見る者の前では見せて、名声の出来事になる
  for (let i = 0; i < 4; i++) adult(state, rng, [0, 0, 0, 0], 0.8 + M(20 + i * 10), 0.45);
  const deeds = state.renownStats.deeds;
  advance(state, DESIRE_REVIEW_TICKS * 3);
  assert(st.displays >= 1 && st.satisfied.wealth >= 1 && state.renownStats.deeds > deeds, `見る者の前で見栄を張って名声の出来事になっていません（見栄${st.displays}）`);
  assert(desireOf(rich).hoardTarget > firstTarget * 1.5, `届いた蓄財の目標が引き上がっていません（慣れ）: ${firstTarget.toFixed(1)} → ${desireOf(rich).hoardTarget.toFixed(1)}`);
  // 満たされても慣れて、また湧く
  const before = st.generated.wealth;
  advance(state, DESIRE_REVIEW_TICKS * 40);
  assert(st.generated.wealth > before, '満たされた欲求が慣れて再び目的を生みません');
  return `蓄積 ${st.hoardReached}回・見栄 ${st.displays}回（見送り ${st.displaysNoAudience}）・蓄財の目的 ${st.generated.wealth}（充足 ${st.satisfied.wealth}）`;
}

function runLending(): string {
  const state = createInitialWorldState(47);
  const rng = new SeededRandom(47);
  const st = state.desires.stats;
  const lender = adult(state, rng, [0, 0, 0.9, 0], 0.4, 0.45);
  lender.wealth = 60;
  desireOf(lender).hoardTarget = 40;
  const borrower = adult(state, rng, [0, 0, 0, 0], 0.4 + M(15), 0.45);
  borrower.wealth = 1;
  borrower.mission = { kind: 'gloves', route: 'buy', target: 9, since: 0, progress: 0, urgency: 0.5, deadline: 999 };
  const proud = adult(state, rng, [0, 0, -0.7, 0], 0.4 - M(15), 0.45);
  proud.wealth = 1;
  proud.mission = { kind: 'tool', route: 'buy', target: 9, since: 0, progress: 0, urgency: 0.5, deadline: 999 };
  advance(state, DESIRE_REVIEW_TICKS * 2);
  assert(st.loans === 1 && borrower.wealth >= 9, `行き詰まった人に貸していません（貸し ${st.loans}）`);
  assert(st.loansRefused >= 1 && proud.wealth === 1, '自立欲の人が借りを断っていません');
  borrower.mission = null;
  borrower.wealth = 40;
  const lenderBefore = lender.wealth;
  advance(state, DESIRE_REVIEW_TICKS * 2);
  assert(st.repaid === 1 && st.interestEarned > 0 && lender.wealth > lenderBefore, '利付きで返されていません');

  // 雇う：余裕のある w3 高の人が採取の依頼を出す
  lender.territoryId = 1;
  lender.wealth = 200;
  advance(state, DESIRE_REVIEW_TICKS * 2);
  assert(st.hires >= 1 && state.quests.some((q) => q.employerId === lender.id && q.kind === 'gather'), '人を雇う採取の依頼が出ていません');
  return `貸し ${st.loans}・返済 ${st.repaid}（利 ${st.interestEarned.toFixed(2)}）・断った ${st.loansRefused}・雇用 ${st.hires}`;
}

function runDeterminism(): void {
  const run = (): string => {
    const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 2026);
    runBeats(e, 1500);
    const s = e.getState();
    return JSON.stringify([s.desires.stats, s.learning.stats.intellectBirths.hist, s.desires.loans.length]);
  };
  assert(run() === run(), '同じシードで欲求・知性の集計が一致しません');
}

export function runDesireVerification(): void {
  const intellect = runIntellect();
  const desires = runDesires();
  const lending = runLending();
  runDeterminism();
  console.log(`[OK] 知性の分布と遺伝：${intellect}。頭打ちは生まれつきの値を下回らず、実効の知性は飢えで下がらない`);
  console.log(`[OK] 欲求の層：W が 0 の人は目的を生まない。${desires}。${lending}。同じシードで集計が一致`);
}
