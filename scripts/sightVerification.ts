/**
 * 視覚の場面検証（docs/vision-coupling-spec-2026-12-12.md。DATA_FLOW.md 7章）
 *
 * - 霧が濃いほど遠くが見えなくなる。海の民は霧にほとんど曇らず、山の民は晴れていればいちばん多くを受け取る
 * - 見えた市は買い出しの先になり、見えない市はならない
 * - 行き先が続けて見えないと学習の問題になり、道しるべがあれば見える
 * - ぼんやり見えたものは見誤ることがあり、「近寄って確かめる」人は見誤らない
 */

import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import type { Species } from '../src/models/types';
import { SeededRandom } from '../src/utils/prng';
import { coarseIndex } from '../src/models/SpaceTypes';
import { metersToNorm } from '../src/data/worldScale';
import { processSight, seesAim } from '../src/engine/space/Sight';
import { seenSource } from '../src/engine/space/SightChoices';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

const X = 0.4;
const Y = 0.45;

function scene(species: Species, mist: number): { state: SimulationWorldState; a: WorldAgent; m: (v: number) => number } {
  const state = createInitialWorldState(7);
  state.agents.length = 0;
  state.space.running = true;
  state.space.field.mist.fill(mist);
  // 霧だけの効きを見るため、地形は平らにする
  state.space.terrain.height.fill(10);
  state.space.terrain.vantage.fill(1);
  const a = new WorldAgent(state.nextId++, species, X, Y, state, new SeededRandom(3));
  a.tongue = species === 'human' ? 2 : a.tongue;
  a.spatial.sensed = true;
  a.spatial.mist = mist;
  a.spatial.cell = coarseIndex(X, Y);
  state.agents.push(a);
  return { state, a, m: (v) => metersToNorm(state.scale, v) };
}

/** 見回しが一巡するまで進める */
function lookAround(state: SimulationWorldState, ticks = 6): void {
  for (let i = 0; i < ticks; i++) {
    state.tick++;
    processSight(state);
  }
}

/** 100m おきに並んだ音のする場所（集落）のうち、一度に受け取れた数と、晴れていれば届いたのに隠れた数 */
function noticed(species: Species, mist: number): { seen: number; hidden: number } {
  const { state, m } = scene(species, mist);
  for (let i = 1; i <= 18; i++) state.space.sight.scene.push({ key: 2e8 + i, kind: 'settlement', x: X + m(100 * i), y: Y });
  lookAround(state);
  const st = state.space.sight.stats;
  return { seen: st.noticed[species], hidden: st.obscured[species] };
}

function sourceScenario(mist: number): boolean {
  const { state, a, m } = scene('human', mist);
  state.space.sight.scene.push({ key: 1e8 + 1, kind: 'market', x: X + m(600), y: Y });
  lookAround(state);
  return seenSource(state, a, 0) !== null;
}

function aimScenario(waymark: boolean): { lost: number; problems: number } {
  const { state, a, m } = scene('human', 0.9);
  const d = m(500);
  if (waymark) state.space.waymarks.push({ x: X + d, y: Y, authorId: 0, tick: 0, wear: 0 });
  for (let i = 0; i < 24; i++) {
    state.tick++;
    seesAim(state, a, X + d, Y, d);
  }
  return { lost: state.space.sight.stats.aimsLost.human, problems: a.learning?.problems.filter((p) => p.unit === 'unseen').length ?? 0 };
}

function blurScenario(careful: boolean): { misread: number; unsure: number; confirmed: number } {
  const { state, a, m } = scene('human', 0.5);
  if (careful) a.spatial.lookTwiceUntil = 1e9;
  // 霧の向こうの、見えるか見えないかの所に、次々に違う住まいがある
  for (let i = 1; i <= 60; i++) {
    state.space.sight.scene = [{ key: 3e8 + 1000 + i, kind: 'home', x: X + m(270), y: Y }];
    lookAround(state);
  }
  const s = state.space.sight.stats;
  return { misread: s.misread, unsure: s.unsure, confirmed: s.confirmed };
}

export function runSightVerification(): void {
  const human = { clear: noticed('human', 0), fog: noticed('human', 0.9) };
  const mountain = { clear: noticed('highlander', 0), fog: noticed('highlander', 0.9) };
  const sea = { clear: noticed('abyssal', 0), fog: noticed('abyssal', 0.9) };
  const all = JSON.stringify({ human, mountain, sea });
  assert(human.clear.hidden === 0 && human.fog.hidden > 0, `霧で遠くが見えなくなりません（${all}）`);
  assert(mountain.clear.seen > human.clear.seen && mountain.fog.hidden > human.fog.hidden, `山の民が、多くを受け取り霧に弱い形になっていません（${all}）`);
  assert(sea.fog.hidden < human.fog.hidden && sea.fog.seen >= human.fog.seen, `海の民が霧に曇っています（${all}）`);
  assert(sourceScenario(0) && !sourceScenario(0.9), '見えた市だけが買い出しの先になっていません');
  const lost = aimScenario(false);
  const marked = aimScenario(true);
  assert(lost.lost >= 3 && lost.problems > 0, `行き先が見えないことが学習の問題になりません（${JSON.stringify(lost)}）`);
  assert(marked.lost === 0, '道しるべがあっても行き先が見えません');
  const hasty = blurScenario(false);
  const careful = blurScenario(true);
  assert(hasty.misread > 0 && hasty.misread < hasty.unsure, `霧越しの見誤りが起きない、またはいつも見誤ります（${JSON.stringify(hasty)}）`);
  assert(careful.misread === 0 && careful.confirmed > 0, `近寄って確かめても見誤っています（${JSON.stringify(careful)}）`);
  assert(JSON.stringify(hasty) === JSON.stringify(blurScenario(false)), '同じ場面で見え方が一致しません');
  console.log('[OK] 視覚の場面検証完了（霧の曇り・種族の違い・見えた市への買い出し・見えない行き先の学習と道しるべ・見誤りと確かめ）');
}
