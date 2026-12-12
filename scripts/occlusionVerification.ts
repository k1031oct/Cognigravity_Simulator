/**
 * 視界の遮蔽の場面検証（docs/vision-occlusion-spec-2026-12-12.md。DATA_FLOW.md 7章）
 *
 * - 間に建物か丘があれば、その先は見えない。線から外れた建物・背の低い手前の家の先の高いものは遮られない
 * - 見る人や対象に重なる建物は遮らない
 * - 山の民は遮られて気づけず、海の民は音で気づく
 * - 遮られた行き先は、霧で見えなかった機会（unseen）には数えない
 */

import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import type { Species } from '../src/models/types';
import { SeededRandom } from '../src/utils/prng';
import { GROUND_COLS, GROUND_ROWS, coarseIndex, groundIndex } from '../src/models/SpaceTypes';
import { metersToNorm } from '../src/data/worldScale';
import { refreshBlockers, shadeOf } from '../src/engine/space/Occlusion';
import { processSight, seesAim } from '../src/engine/space/Sight';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

const X = 0.4;
const Y = 0.45;

function scene(species: Species): { state: SimulationWorldState; a: WorldAgent; m: (v: number) => number } {
  const state = createInitialWorldState(7);
  state.agents.length = 0;
  state.buildings.length = 0;
  state.space.running = true;
  state.space.field.mist.fill(0);
  state.space.terrain.height.fill(10);
  state.space.terrain.vantage.fill(1);
  const a = new WorldAgent(state.nextId++, species, X, Y, state, new SeededRandom(3));
  a.spatial.sensed = true;
  a.spatial.mist = 0;
  a.spatial.cell = coarseIndex(X, Y);
  a.dwelling = null;
  state.agents.push(a);
  return { state, a, m: (v) => metersToNorm(state.scale, v) };
}

function build(state: SimulationWorldState, x: number, y: number): void {
  state.buildings.push({ id: state.nextId++, kind: 'clinic', ownerId: 0, builderIds: [], x, y, builtTick: 0, wear: 0, fatigue: 0, sign: 0, noticedSign: 0, purpose: '' });
  refreshBlockers(state);
}

function lineScenario(): void {
  // 向きによらず、線の上の建物だけが遮る（升のたどり方の確認も兼ねる）
  for (let i = 0; i < 32; i++) {
    const { state, a, m } = scene('human');
    const c = Math.cos((i * Math.PI) / 16);
    const s = Math.sin((i * Math.PI) / 16);
    const at = (along: number, side: number): [number, number] => [X + m(along) * c - m(side) * s, Y + m(along) * s + m(side) * c];
    const [tx, ty] = at(500, 0);
    build(state, ...at(230, 40));
    assert(shadeOf(state, a, tx, ty, 2) === null, `線から外れた建物が遮っています（向き${i}）`);
    build(state, ...at(500, 0));
    build(state, ...at(0, 0));
    assert(shadeOf(state, a, tx, ty, 2) === null, `見る人か対象に重なる建物が遮っています（向き${i}）`);
    build(state, ...at(230, 5));
    assert(shadeOf(state, a, tx, ty, 2) === 'building', `線の上の建物が遮りません（向き${i}）`);
    assert(shadeOf(state, a, tx, ty, 40) === null, `建物より高く見えているものまで遮られています（向き${i}）`);
  }
  // 住まいも遮る
  const { state, a, m } = scene('human');
  a.dwelling = { x: X + m(100), y: Y, integrity: 1, species: 'human', builtTick: 0, fatigue: 0, sign: 0, noticedSign: 0 };
  refreshBlockers(state);
  assert(shadeOf(state, a, X + m(300), Y, 2) === 'building', '住まいが視線を遮りません');
  // 丘は地面として数える
  const hill = scene('human');
  for (let r = 0; r < GROUND_ROWS; r++) hill.state.space.terrain.height[r * GROUND_COLS + (groundIndex(X + hill.m(200), 0) % GROUND_COLS)] = 60;
  assert(shadeOf(hill.state, hill.a, X + hill.m(400), Y, 6) === 'ground', '丘が視線を遮りません');
}

/** 建物の向こうの集落に気づくか */
function noticeScenario(species: Species, wall: boolean): { seen: number; blocked: number; lost: number; heard: number; fog: number } {
  const { state, a, m } = scene(species);
  if (wall) build(state, X + m(20), Y);
  state.space.sight.scene = [{ key: 1e8 + 1, kind: 'facility', x: X + m(150), y: Y }];
  for (let i = 0; i < 6; i++) {
    state.tick++;
    processSight(state);
  }
  const o = state.space.occlusion.stats;
  return { seen: a.spatial.seen.size, blocked: o.blocked[`${species}:building`] ?? 0, lost: o.lost[`${species}:building`] ?? 0, heard: state.space.sight.stats.heard[species], fog: state.space.sight.stats.obscured[species] };
}

function aimScenario(): void {
  const { state, a, m } = scene('human');
  build(state, X + m(60), Y);
  for (let i = 0; i < 24; i++) {
    state.tick++;
    assert(!seesAim(state, a, X + m(400), Y, m(400)), '建物の陰の行き先が見えています');
  }
  assert((state.space.occlusion.stats.aimsShaded['human:building'] ?? 0) === 4, '建物の陰だった行き先が数えられていません');
  assert(state.space.sight.stats.aims.human === 0 && (a.learning?.problems.filter((p) => p.unit === 'unseen').length ?? 0) === 0, '建物の陰だった行き先が、霧で見えなかったことになっています');
}

export function runOcclusionVerification(): void {
  lineScenario();
  const open = noticeScenario('highlander', false);
  const mountain = noticeScenario('highlander', true);
  const human = noticeScenario('human', true);
  const sea = noticeScenario('abyssal', true);
  const all = JSON.stringify({ open, mountain, human, sea });
  assert(open.seen === 1 && open.blocked === 0, `遮るものがないのに見えません（${all}）`);
  assert(mountain.seen === 0 && mountain.lost === 1 && human.seen === 0 && human.lost === 1, `建物の向こうのものに、目で気づいています（${all}）`);
  assert(sea.seen === 1 && sea.blocked === 1 && sea.lost === 0 && sea.heard === 1, `海の民が、建物の向こうのものに音で気づいていません（${all}）`);
  assert(mountain.fog === 0 && human.fog === 0, `遮られたものが、霧で隠れたものに数えられています（${all}）`);
  aimScenario();
  console.log('[OK] 視界の遮蔽の場面検証完了（建物と丘の陰・線から外れた建物・種族の違い・霧との区別・陰の行き先）');
}
