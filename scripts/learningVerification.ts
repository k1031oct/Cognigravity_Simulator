/**
 * 失敗と改善のサイクルの検証（docs/learning-cycle-spec-2026-12-10.md 7章6・9章）
 *
 * 固定シナリオの単体チェック（決定性の確認を含む）：
 * - プロトタイプの類似度（表層は違うが構造は同じ枯渇型：知性0.15 で 0.702、0.90 で 0.958）の再現と、世界の問題ベクトルでの構造照合
 * - 知性の高い治療者は「腕が足りない→腕の立つ治療者に教わる」を立て、教わって治し、患者の評価が届いて裏付けられる。
 *   成功パターンは同じ失敗を覚えている人に語られて取り込まれる
 * - 知性の低い治療者は操作できない要因（祈り）を当て、外れると思いつく候補が尽きる
 * - 短期成功・長期失敗の食い違いで、その単位の評価の窓が延びる
 * - 患者を見失うと「治った」と読む（生存者バイアス）。利用者評価が届かなければ自己評価で確定する
 * 自然の実行では、学習あり／なしで治療の成否を比べる（2シード×5000tick）。
 */

import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import { addFood } from '../src/models/EcosystemGrid';
import type { JobId } from '../src/data/ecologyAndIndustries';
import { processMedicine } from '../src/engine/Medicine';
import { encounterProblem, processLearningCycle } from '../src/engine/LearningCycle';
import { processLearningExchange } from '../src/engine/LearningExchange';
import { MATCH_THRESHOLD, learningOf, problemSimilarity, problemVectorOf } from '../src/engine/LearningVectors';
import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { WORLD_SCALE } from '../src/data/worldScale';
import { runBeats } from './timescale/clock';

/** メートルを正規化座標に */
const M = (meters: number): number => meters / WORLD_SCALE.sizeM;

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

function person(state: SimulationWorldState, rng: SeededRandom, job: JobId | null, opts: { mastery?: number; intellect?: number; x?: number; y?: number } = {}): WorldAgent {
  const a = new WorldAgent(state.nextId++, 'human', opts.x ?? 0.5, opts.y ?? 0.45, state, rng);
  a.age = a.maxAge * 0.4;
  a.job = job;
  a.mastery = opts.mastery ?? 0;
  a.intellect = opts.intellect ?? 0.2;
  a.energy = 90;
  a.satiety = 70;
  a.noise = 0;
  state.agents.push(a);
  return a;
}

const idMap = (state: SimulationWorldState): Map<number, WorldAgent> => new Map(state.agents.map((a) => [a.id, a]));

/** 学習だけを進める（医療の習熟の蓄積は進めない） */
function advance(state: SimulationWorldState, to: number): void {
  while (state.tick < to) {
    state.tick++;
    const byId = idMap(state);
    processLearningCycle(state, byId);
    processLearningExchange(state, byId);
  }
}

function runSimilarity(): void {
  // プロトタイプの問題ベクトル（表層4：食料低下・塩化上昇・体力欠損・脅威圧／構造4：枯渇・閾値超過・競合・連鎖）
  const warehouse = [0.9, 0.0, 0.2, 0.0, 0.85, 0.1, 0.2, 0.1];
  const biomass = [0.05, 0.65, 0.1, 0.75, 0.9, 0.15, 0.25, 0.1];
  const low = problemSimilarity(warehouse, biomass, 0.15, 4);
  const high = problemSimilarity(warehouse, biomass, 0.9, 4);
  assert(low.toFixed(3) === '0.702' && high.toFixed(3) === '0.958', `プロトタイプの類似度が再現しません: ${low} / ${high}`);
  assert(low < MATCH_THRESHOLD && high >= MATCH_THRESHOLD, '閾値0.75で、知性の低い個体は届かず高い個体は転用できる、になっていません');

  // 世界の問題ベクトル：海で塩化が溜まった人と、山で霧の毒が溜まった人（表層は違うが、どちらも閾値超過型）
  const state = createInitialWorldState(31);
  const rng = new SeededRandom(31);
  const salted = person(state, rng, null, { y: 0.8 });
  salted.saltLevel = 60;
  const misted = person(state, rng, null, { y: 0.2 });
  misted.etherealness = 60;
  const a = problemVectorOf(state, salted, 'salt', false, { load: 0 });
  const b = problemVectorOf(state, misted, 'mist', false, { load: 0 });
  const sLow = problemSimilarity(a, b, 0.15);
  const sHigh = problemSimilarity(a, b, 0.9);
  assert(sLow < MATCH_THRESHOLD && sHigh >= MATCH_THRESHOLD, `塩化と霧の毒（同じ閾値超過型）の類似が知性で分かれません: ${sLow.toFixed(3)} / ${sHigh.toFixed(3)}`);
  console.log(
    `[OK] 類似検知 S=(1+cos)/2：プロトタイプの枯渇型どうし 知性0.15→${low.toFixed(3)}（届かず）・0.90→${high.toFixed(3)}（転用）を再現。` +
      `世界の問題ベクトルでも、海の塩化と山の霧の毒（閾値超過型）は 知性0.15→${sLow.toFixed(3)}・0.90→${sHigh.toFixed(3)}`
  );
}

interface ClinicScenario {
  state: SimulationWorldState;
  healer: WorldAgent;
  master: WorldAgent;
  patient: WorldAgent;
}

/** 塩化55（重症度0.5）の患者と、習熟0.3の塩剥ぎ師、習熟1.0だが疲れて診られない調合師（教えることはできる） */
function clinic(healerIntellect: number): ClinicScenario {
  const state = createInitialWorldState(21);
  const rng = new SeededRandom(21);
  addFood(state.warehouse, 'fish', 20);
  state.warehouse.herbs = 5;
  const healer = person(state, rng, 'salt_scraper', { mastery: 0.3, intellect: healerIntellect, x: 0.5 });
  const master = person(state, rng, 'apothecary', { mastery: 1, intellect: 0.5, x: 0.5 + M(5) });
  master.energy = 20;
  const patient = person(state, rng, null, { x: 0.5 + M(3), intellect: 0.05 });
  patient.saltLevel = 55;
  state.tick = 5;
  processMedicine(state);
  return { state, healer, master, patient };
}

function runLoopCloses(print: boolean): string {
  const { state, healer, patient } = clinic(0.9);
  const ls = state.learning.stats;
  const h = learningOf(healer).hypotheses[0];
  assert(h && h.counter === 'learn_from_master', `知性の高い治療者が「腕の立つ治療者に教わる」を立てません: ${h?.counter}`);
  assert(healer.mastery >= 0.5 && ls.apprenticeships === 1, `教わって習熟が重症度に届きません: ${healer.mastery.toFixed(3)}`);
  state.tick = 10;
  processMedicine(state);
  assert(patient.saltLevel < 50 && patient.learning?.lastCuredBy === healer.id, '教わった治療者が治せません');
  advance(state, 5 + h.window + 8);
  assert(h.userOk === 1 && ls.verdictsDelivered >= 1, `患者の評価が届いて裏付けられません（userOk=${h.userOk}, 届いた=${ls.verdictsDelivered}）`);

  // 同じ失敗を覚えている治療者に、成功パターンとして語られて取り込まれる
  const rng = new SeededRandom(22);
  const peer = person(state, rng, 'salt_scraper', { mastery: 0.2, intellect: 0.5, x: 0.5 + M(4) });
  learningOf(peer).problems.push({ vec: h.problem.slice(), unit: 'salt', tick: state.tick, x: peer.x, y: peer.y, resolved: false });
  advance(state, state.tick + 8);
  const adopted = peer.learning?.hypotheses.find((x) => x.lineage === h.lineage);
  assert(adopted !== undefined && ls.adopted >= 1, '成功パターンが同じ失敗を覚えている人に取り込まれません');
  if (print) console.log(
    `[OK] ループが閉じる：知性0.9の塩剥ぎ師（習熟0.30）が塩化0.5を治せず →「腕が足りない→腕の立つ治療者に教わる」→ 習熟${healer.mastery.toFixed(2)}で治す → ` +
      `窓${h.window}tickの後に患者の評価が届いて裏付け（利用者評価の成功 ${h.userOk}）→ 同じ失敗を覚えている治療者が取り込む（前評判 ${adopted?.prior.toFixed(2)}）`
  );
  return JSON.stringify({ hyp: learningOf(healer).hypotheses, stats: ls, mastery: healer.mastery, salt: patient.saltLevel });
}

function runLowIntellect(): void {
  const { state, healer } = clinic(0.1);
  const ls = state.learning.stats;
  const h = learningOf(healer).hypotheses[0];
  assert(h && h.counter === 'pray', `知性の低い治療者が操作できない要因（祈り）を当てません: ${h?.counter}`);
  advance(state, 5 + h.window * 4);
  assert(h.trials === 1 && h.userOk + h.directOk + h.selfOnlyOk === 0, '祈りで治らなかったのに成功に数えられました');
  const grown = healer.intellect;
  const before = ls.unresolved;
  // 知性が伸びていなければ、思いつける候補は1つ（祈り）だけで、それが外れたので尽きる
  healer.intellect = 0.1;
  state.tick += 1;
  encounterProblem(state, healer, state.agents[2], 'salt', true, {});
  assert(ls.unresolved === before + 1, '思いつく候補が尽きた失敗が「解消されない失敗」に数えられません');
  // 失敗でも知性は少し伸びる：伸びた知性では祈りより「教わる」が上に来て、次の要因へ差し替えてループが回る
  healer.intellect = grown;
  state.tick += 61;
  encounterProblem(state, healer, state.agents[2], 'salt', true, {});
  const next = learningOf(healer).hypotheses.find((x) => x !== h);
  assert(grown > 0.1 && next?.counter === 'learn_from_master', `外れた祈りの次の要因へ差し替わりません: ${next?.counter}`);
  console.log(
    `[OK] 知性0.1の塩剥ぎ師は「巡り合わせ→祈る」を当てて外れる。知性がそのままなら思いつく候補が尽きて解消されない失敗になり、` +
      `失敗で知性が ${grown.toFixed(3)} に伸びると次の要因「腕が足りない→教わる」へ差し替える`
  );
}

function runWindowExtension(): void {
  const state = createInitialWorldState(41);
  const rng = new SeededRandom(41);
  const a = person(state, rng, null, { intellect: 0.9 });
  addFood(a.larder, 'fish', 20); // 倉庫はない：食料は本人の蓄えにある
  a.satiety = 10;
  state.tick = 1;
  encounterProblem(state, a, a, 'hunger', false);
  const h = learningOf(a).hypotheses[0];
  assert(h && h.counter === 'eat_from_store', `飢えに「蓄えから多めに食べる」を立てません: ${h?.counter}`);
  const w0 = h.window;
  advance(state, 1 + Math.ceil(w0 / 4));
  assert(state.learning.stats.shortOk === 1, '短期判定で改善が見えません');
  // 蓄えから食べた分は続かない：窓の終わりまでに飢えがぶり返す
  a.satiety = 8;
  advance(state, 1 + w0);
  const ls = state.learning.stats;
  assert(ls.mismatches === 1 && h.window === w0 * 2 && learningOf(a).windowByUnit.hunger === w0 * 2, `短期成功・長期失敗で窓が延びません: ${h.window}`);
  console.log(`[OK] 評価の窓：飢えに「蓄えから多めに食べる」→ 短期判定で改善、長期判定でぶり返し → 食い違いを検出し、飢えの評価の窓が ${w0}→${h.window}tick に延長`);
}

function runSurvivorshipAndSelfSettle(): void {
  // 患者を見失う：窓の終わりに患者がいなければ、治療者は「来なくなった＝治った」と読む
  const { state, healer, patient } = clinic(0.9);
  const h = learningOf(healer).hypotheses[0];
  state.agents.splice(state.agents.indexOf(patient), 1);
  advance(state, 5 + h.window + 1);
  const ls = state.learning.stats;
  assert(ls.lostReadAsCured === 1 && h.selfOnlyOk > 0 && h.userOk === 0, '患者を見失ったのを治ったと読む自己評価になりません');

  // 利用者評価が届かない（患者が遠くへ行った）：窓の3倍で自己評価のまま確定する
  const s2 = clinic(0.9);
  s2.state.tick = 10;
  processMedicine(s2.state);
  s2.patient.x = 0.05;
  s2.patient.y = 0.9;
  const h2 = learningOf(s2.healer).hypotheses[0];
  advance(s2.state, 5 + h2.window * 3 + 1);
  assert(s2.state.learning.stats.verdictsDelivered === 0 && h2.selfOnlyOk > 0 && h2.userOk === 0, '届かない利用者評価が自己評価の確定になりません');
  console.log('[OK] 二層の評価：患者を見失った治療者は「治った」と読み（生存者バイアス）、患者に会えなければ自己評価のまま（未裏付けとして割り引いて）確定する');
}

function naturalComparison(): void {
  const config = new WorldConfigRepository();
  const run = (seed: number, enabled: boolean): { treated: number; cured: number; adopted: number } => {
    const e = new SimulationEngine(config, new SimulationHistoryRepository(), seed);
    e.getState().learning.enabled = enabled;
    runBeats(e, 5000);
    const m = e.getState().medicalStats;
    return { treated: m.treated, cured: m.cured, adopted: e.getState().learning.stats.adopted };
  };
  const on = { treated: 0, cured: 0, adopted: 0 };
  const off = { treated: 0, cured: 0, adopted: 0 };
  for (const seed of [4242, 7]) {
    const a = run(seed, true);
    const b = run(seed, false);
    on.treated += a.treated;
    on.cured += a.cured;
    on.adopted += a.adopted;
    off.treated += b.treated;
    off.cured += b.cured;
  }
  const rate = (x: { treated: number; cured: number }): number => x.cured / Math.max(1, x.treated);
  assert(rate(on) > rate(off), `学習ありで治療の成功率が上がりません: あり ${rate(on).toFixed(3)} / なし ${rate(off).toFixed(3)}`);
  console.log(
    `[OK] 自然の実行（2シード×5000tick）：治療の成功率 学習あり ${(rate(on) * 100).toFixed(1)}%（${on.cured}/${on.treated}、取り込み ${on.adopted}）／なし ${(rate(off) * 100).toFixed(1)}%（${off.cured}/${off.treated}）`
  );
}

export function runLearningVerification(): void {
  runSimilarity();
  const first = runLoopCloses(true);
  const again = runLoopCloses(false);
  assert(first === again, '同じ場面で仮説・評価・集計が変わりました（決定的になっていません）');
  console.log('[OK] 同じ場面を2回実行して、仮説・評価・集計カウンタが完全に一致（決定的）');
  runLowIntellect();
  runWindowExtension();
  runSurvivorshipAndSelfSettle();
  naturalComparison();
}
