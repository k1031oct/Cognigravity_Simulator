/**
 * 概念の創発と個人別評価の検証（docs/learning-cycle-spec-2026-12-10.md 10.4・11章）
 *
 * 固定シナリオ：飢饉の続く二つの群れ（西と東、会話の距離より遠い）。
 * - 西の群れの知性の高い人が、解消されない飢えの失敗のクラスタから「欠けている機能」を抽象し、溜め場×運び物（食料の溜め場）を試す
 * - 試しの期間に西の飢えの失敗が東（世界全体）より減れば、定着して名前が付く
 * - 名前の付いた概念は使った人の良い評価として語られ、東から来ていた人が同じ失敗を抱えていれば自分の住まいに真似て立てる
 * - 部品を取り違えた概念（溜め場×印）は使われても飢えを減らさず、廃れる
 * - 評価は個体ごとに残り（直接・伝聞）、世界に評判の値はない（外から数えた分布だけ）
 */

import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import type { Concept } from '../src/models/LearningTypes';
import { processLearningCycle } from '../src/engine/LearningCycle';
import { conceptName, foundInstance, processConcepts } from '../src/engine/ConceptEmergence';
import { WORLD_SCALE } from '../src/data/worldScale';

/** メートルを正規化座標に */
const M = (meters: number): number => meters / WORLD_SCALE.sizeM;

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

function villager(state: SimulationWorldState, rng: SeededRandom, x: number, intellect: number): WorldAgent {
  const a = new WorldAgent(state.nextId++, 'human', x, 0.45, state, rng);
  a.age = a.maxAge * 0.4;
  a.intellect = intellect;
  a.satiety = 12;
  a.energy = 90;
  a.noise = 0;
  a.homeX = x;
  a.homeY = 0.45;
  state.agents.push(a);
  return a;
}

interface Famine {
  state: SimulationWorldState;
  inventor: WorldAgent;
  west: WorldAgent[];
  east: WorldAgent[];
  messenger: WorldAgent;
}

function famine(seed: number): Famine {
  const state = createInitialWorldState(seed);
  const rng = new SeededRandom(seed);
  // 倉庫は空（飢饉）
  for (const k of Object.keys(state.warehouse.food) as (keyof typeof state.warehouse.food)[]) state.warehouse.food[k] = 0;
  const west = Array.from({ length: 8 }, (_, i) => villager(state, rng, 0.28 + i * M(2), 0.2));
  const inventor = villager(state, rng, 0.28 + M(5), 1);
  const east = Array.from({ length: 8 }, (_, i) => villager(state, rng, 0.72 + i * M(2), 0.2));
  // 東に住み、西の群れのそばで日を過ごす人（東の失敗を抱えて西の評判を聞く）
  const messenger = villager(state, rng, 0.72 + M(10), 0.25);
  return { state, inventor, west: [...west, inventor], east, messenger };
}

/** 飢饉を進める：倉庫は空で、食料値は毎tick減る（溜め場で食べた分だけ持ち直す） */
function run(f: Famine, to: number, opts: { messengerVisits?: boolean; nobodyInvents?: boolean } = {}): void {
  const { state } = f;
  while (state.tick < to) {
    state.tick++;
    for (const a of state.agents) a.satiety = Math.max(0, a.satiety - 0.25);
    // 場面の条件：発明者のほかは知性が伸びない（自分では思いつかない人たちの中で、一人の発明が広がるかを見る）
    for (const a of state.agents) if (a !== f.inventor || opts.nobodyInvents) a.intellect = Math.min(a.intellect, a === f.messenger ? 0.25 : 0.2);
    f.messenger.x = opts.messengerVisits && state.tick % 40 < 20 ? 0.28 + M(3) : 0.72 + M(10);
    const byId = new Map(state.agents.map((a) => [a.id, a]));
    processLearningCycle(state, byId);
    processConcepts(state, byId);
  }
}

function runEstablishAndSpread(): string {
  const f = famine(51);
  const { state } = f;
  const ls = state.learning.stats;
  run(f, 400);
  assert(ls.clustersDetected >= 1 && ls.conceptsTried >= 1, '解消されない飢えの失敗のクラスタが検知されず、概念が試されません');
  const c = state.learning.concepts[0];
  assert(c.inventorId === f.inventor.id && c.primitives.includes('store_at_place') && c.primitives.includes('carry_object'), `飢え（枯渇型）に溜め場×運び物が選ばれません: ${c.primitives.join('+')}`);
  run(f, c.bornTick + 300 + 2);
  const inst = state.learning.instances.find((i) => i.conceptId === c.id);
  assert(c.named && inst?.status === 'established', `飢えを減らした概念が定着せず、名前が付きません（使われた ${inst?.uses}・前 ${inst?.failuresBefore}・後 ${inst?.failuresAfter}）`);
  const users = f.west.filter((a) => (a.learning?.conceptViews.get(c.id)?.value ?? 0) > 0 && a.learning?.conceptViews.get(c.id)?.basis === 'direct').length;
  // 名前の付いた概念は語られ、同じ失敗を抱えた東の人が真似て立てる
  run(f, state.tick + 400, { messengerVisits: true });
  const copy = state.learning.instances.find((i) => i.keeperId === f.messenger.id);
  assert(ls.conceptTold > 0 && copy !== undefined, `名前の付いた概念が語られて東で真似られません（語られた ${ls.conceptTold}）`);
  const heard = copy ? f.messenger.learning?.conceptViews.get(copy.conceptId) : undefined;
  assert(heard !== undefined, '真似た人が概念への評価を持っていません');
  console.log(
    `[OK] 概念の創発：西の飢饉で知性1.0の人が解消されない飢えの失敗のクラスタ（${ls.clustersDetected}回検知）から「${conceptName(c)}」（${c.primitives.join('×')}）を試し、` +
      `使われた${inst?.uses}回、西の人数あたりの飢えの失敗は ${inst?.nearChange?.toFixed(2)}倍（世界全体 ${inst?.worldChange?.toFixed(2)}倍）で定着して名前が付く。直接の良い評価を持つ人 ${users}人、` +
      `評価が語られ（${ls.conceptTold}回）、東の人が真似て自分の住まいに立てた（写し ${ls.conceptCopies}・変異 ${ls.conceptMutants}）`
  );
  return JSON.stringify({ concepts: state.learning.concepts, instances: state.learning.instances.map((i) => ({ ...i, box: i.box.length })), stats: ls });
}

function runAbandon(): void {
  const f = famine(52);
  const { state } = f;
  // この場面では誰も自分では思いつかない（知性の高い人はいない）
  f.inventor.intellect = 0.2;
  // 部品を取り違えた概念：溜め場×印（印は毒には効くが、飢えは減らさない）
  const wrong: Concept = {
    id: state.learning.nextId++,
    primitives: ['store_at_place', 'mark'],
    motiveUnit: 'hunger',
    motiveStruct: 9,
    inventorId: f.inventor.id,
    inventor: { intellect: 0.2, innate: f.inventor.innateIntellect, sex: f.inventor.sex, generation: 0, motherId: -1, fatherId: -1 },
    parentId: null,
    name: null,
    bornTick: 0,
    instances: 0,
    named: false,
    abandoned: 0,
  };
  state.learning.concepts.push(wrong);
  run(f, 300, { nobodyInvents: true });
  const inst = foundInstance(state, f.inventor, wrong);
  run(f, 300 + 300 + 2, { nobodyInvents: true });
  assert(inst.status === 'abandoned' && !wrong.named && inst.uses >= 3, `飢えを減らさない概念が廃れません（${inst.status}、使われた ${inst.uses}）`);
  const v = f.inventor.learning?.conceptViews.get(wrong.id)?.value ?? 0;
  assert(v < 0.5, `廃れた概念への担い手の評価が下がりません: ${v.toFixed(2)}`);
  console.log(`[OK] 淘汰：部品を取り違えた「${conceptName(wrong)}」は使われても（${inst.uses}回）飢えの失敗を減らさず（人数あたり ${inst.nearChange?.toFixed(2)}倍、世界全体 ${inst.worldChange?.toFixed(2)}倍）、名前が付かずに廃れる。担い手の評価 ${v.toFixed(2)}`);
}

export function runConceptVerification(): void {
  const first = runEstablishAndSpread();
  runAbandon();
  // 決定性：同じ場面をもう一度
  const f = famine(51);
  run(f, 400);
  const c = f.state.learning.concepts[0];
  run(f, c.bornTick + 300 + 2);
  run(f, f.state.tick + 400, { messengerVisits: true });
  const again = JSON.stringify({ concepts: f.state.learning.concepts, instances: f.state.learning.instances.map((i) => ({ ...i, box: i.box.length })), stats: f.state.learning.stats });
  assert(first === again, '同じ場面で概念の発明・定着・伝播が変わりました（決定的になっていません）');
  console.log('[OK] 同じ場面を2回実行して、概念・実体・集計が完全に一致（決定的）');
}
