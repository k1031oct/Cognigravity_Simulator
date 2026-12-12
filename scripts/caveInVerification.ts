/**
 * 崩落の閉じ込めと、見た人の学習の場面検証（docs/fix-plan-2-2026-12-12.md 3章。DATA_FLOW.md 7章）
 *
 * - 崩れ方：穴ごとに塞がる割合が違い、深さがいくらか残る。中にいた人は動けず、働けない
 * - 脱出：放っておいても掘って出られる。掘ると決めた人は早く、外から掘られればさらに早い。体力が尽きれば出られずに亡くなる
 * - 学習：閉じ込められたこと・見たことが学習の問題になり、抜け出せば対策は成功、避けると決めた人は深い穴から出る
 * - 見えない遠さの人は、見たことにならない。同じ場面は同じ結果になる
 */

import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import { digAt, updatePlaces } from '../src/engine/space/PlacePackets';
import { processCaveIns, shunsSpot } from '../src/engine/space/CaveIns';
import { executeSpatialCountermeasure } from '../src/engine/space/SpatialCountermeasures';
import { spatialStep } from '../src/engine/space/SpatialMovement';
import { processLearningCycle } from '../src/engine/LearningCycle';
import { metersToNorm } from '../src/data/worldScale';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

const X = 0.4;
const Y = 0.75;

function human(state: SimulationWorldState, rng: SeededRandom, meters: number): WorldAgent {
  const a = new WorldAgent(state.nextId++, 'human', X + metersToNorm(state.scale, meters), Y, state, rng);
  a.age = a.maxAge * 0.4;
  a.energy = 90;
  a.satiety = 90;
  a.spatial.sensed = true;
  state.agents.push(a);
  return a;
}

type Help = 'none' | 'dig' | 'rescue';

/** 深さ6の穴を一気に崩す。中に1人、140m と 2,500m 先に1人ずつ */
function scene(help: Help, energy = 90): { ticks: number; died: boolean; state: SimulationWorldState; inner: WorldAgent; witness: WorldAgent; far: WorldAgent } {
  const state = createInitialWorldState(7);
  state.tick = 100;
  for (let i = 0; i < 6; i++) digAt(state, X, Y, 1, null, '検証の採掘');
  const p = state.space.places[0];
  const rng = new SeededRandom(5);
  const inner = human(state, rng, 5);
  inner.energy = energy;
  const witness = human(state, rng, 140);
  const far = human(state, rng, 2500);
  if (help === 'rescue') witness.partnerId = inner.id;
  inner.spatial.placeId = p.id;
  p.integrity = 0;
  updatePlaces(state, 0);
  assert(p.blocked > 0.2 && p.blocked <= 1 && p.depth > 0, `崩れた穴の塞がり方が壊れています（${p.blocked}・${p.depth}）`);
  assert(inner.spatial.trapped !== null && inner.workCapacity === 0, '中にいた人が閉じ込められていません');
  assert(spatialStep(state, inner, 0.1, 0, 0.1).mul === 0, '閉じ込められた人が歩けています');
  if (help === 'rescue') {
    assert(witness.spatial.rescue !== null && spatialStep(state, witness, 0, 0, 0.001).leave === true, '伴侶が埋まるのを見た人が助けに向かいません');
    witness.x = p.x;
  }
  const from = state.tick;
  let died = false;
  while (inner.spatial.trapped && state.tick < from + 400) {
    state.tick++;
    if (help === 'dig' && inner.spatial.trapped.mode !== 'dig') executeSpatialCountermeasure(state, 'dig_out', inner, 400);
    processCaveIns(state);
    if (inner.energy <= 0) {
      state.agents = state.agents.filter((a) => a !== inner);
      state.tick++;
      processCaveIns(state);
      died = true;
      break;
    }
  }
  return { ticks: state.tick - from, died, state, inner, witness, far };
}

const units = (a: WorldAgent): string[] => (a.learning?.problems ?? []).map((p) => p.unit);

export function runCaveInVerification(): void {
  const alone = scene('none');
  assert(!alone.died && alone.inner.spatial.trapped === null, '放っておくと抜け出せません');
  assert(units(alone.inner).includes('trapped') && units(alone.inner).includes('cavein'), '閉じ込めと脱出が、本人の学習の問題になっていません');
  assert(units(alone.witness).includes('cavein') && !units(alone.far).includes('cavein'), '見た人の学習の問題になっていない、または見えない人が見たことになっています');
  const st = alone.state.space.stats.caveIns;
  assert(st.pinned + st.shutIn === 1 && st.escapedAlone === 1 && st.sawBurial === 1 && st.witnessLearned === 1, `数え方が合いません（${JSON.stringify(st)}）`);
  assert(scene('none').ticks === alone.ticks, '同じ場面で結果が変わります');

  const dug = scene('dig');
  const aided = scene('rescue');
  assert(dug.ticks < alone.ticks, `掘ると決めた人が早く出られません（${dug.ticks}・${alone.ticks}）`);
  assert(aided.ticks < alone.ticks && aided.state.space.stats.caveIns.escapedHelped === 1, `外から掘られても早く出られません（${aided.ticks}・${alone.ticks}）`);
  const weak = scene('none', 8);
  assert(weak.died && weak.state.space.stats.caveIns.died === 1 && weak.state.space.stats.caveIns.sawDeath === 1, '力尽きた人の死が、見た人に数えられていません');

  // 掘って抜け出せば、その対策は成功に数えられる
  const state = alone.state;
  const a = human(state, new SeededRandom(9), 3);
  a.intellect = 0.9;
  const p = state.space.places[0];
  for (let i = 0; i < 12; i++) digAt(state, X, Y, 1, null, '検証の採掘');
  state.learning.enabled = true;
  a.spatial.placeId = p.id;
  p.integrity = 0;
  updatePlaces(state, 0);
  for (let i = 0; i < 200; i++) {
    state.tick++;
    processCaveIns(state);
    a.energy = Math.max(a.energy, 60);
    processLearningCycle(state, new Map(state.agents.map((x) => [x.id, x])));
  }
  const tried = (a.learning?.hypotheses ?? []).filter((h) => h.unit === 'trapped');
  assert(a.spatial.trapped === null && tried.some((h) => h.directOk + h.selfOnlyOk > 0), `抜け出せた対策が成功に数えられていません（${JSON.stringify(tried.map((h) => [h.counter, h.trials, h.directOk]))}）`);

  // 深い穴に近づかないと決めた人は、崩れる範囲から出て、その中の鉱脈を掘らない
  const w = alone.witness;
  w.x = p.x;
  w.spatial.rescue = null;
  executeSpatialCountermeasure(state, 'avoid_caves', w, 60);
  for (let i = 0; i < 6; i++) digAt(state, X, Y, 1, null, '検証の採掘');
  processCaveIns(state);
  const step = spatialStep(state, w, 0.0001, 0, 0.0001);
  assert(step.leave === true && step.mul > 0 && shunsSpot(state, w, p.x, p.y), '深い穴を避けると決めた人が、穴から出ない、または穴の中を掘ります');
  console.log(`[OK] 崩落の閉じ込めの場面検証完了：もがくだけ ${alone.ticks}tick・掘ると決めて ${dug.ticks}tick・外から掘られて ${aided.ticks}tick で脱出、力の弱い人は ${weak.ticks}tick で力尽きる。見た人と本人の学習に渡り、対策の成否が数えられる`);
}
