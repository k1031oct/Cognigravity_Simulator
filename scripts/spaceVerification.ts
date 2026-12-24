/**
 * 空間と社会の結合の場面検証（docs/spatial-social-coupling-spec-2026-12-12.md。DATA_FLOW.md 7章）
 *
 * - 粗い層：帯域で流体の性格が違う（谷は平野より霧が残り、水は昼夜で冷えにくい）。値は範囲に収まる
 * - 中区画：建物の中は外より霧と風が弱い。人のいない場所をまとめて更新しても、毎回更新したのと同じ値になる
 * - 掘る：同じ所を掘り続けると穴が深まって洞窟になり、誰が掘ったかが残る
 * - 予兆：崩れる前にひび・落石・地鳴りの順に出て、そばの人の学習の問題になる。崩れるまでの時間は変わらず、補強した穴は長く保つ
 * - 地面：通るほど踏み固まって歩きやすくなり、通らなければ戻る
 * - 迷い：濃霧の遠出で迷い、記憶と学習の問題になる。目印のそばでは迷わない
 * - 荷：落ちた食料の量は、蓄えから減った量と同じ（増えも消えもしない）
 * - 細かい層：平均が粗い値と同じになり、世界の状態を変えない
 */

import { BEAT_SECONDS } from '../src/data/timeScale';
import { createInitialWorldState, computeEnvClocks, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import { COARSE_COLS, OMEN_KINDS, coarseIndex } from '../src/models/SpaceTypes';
import { stepCoarseField } from '../src/engine/space/CoarseField';
import { CAVE_DEPTH, digAt, raiseBuilding, updatePlaces } from '../src/engine/space/PlacePackets';
import { processOmens } from '../src/engine/space/CaveOmens';
import { troddenAlong, wearGround } from '../src/engine/space/Ground';
import { executeSpatialCountermeasure } from '../src/engine/space/SpatialCountermeasures';
import { spatialStep } from '../src/engine/space/SpatialMovement';
import { jostleLoad } from '../src/engine/space/SpatialEvents';
import { runFineWindow, type FineEngine } from '../src/engine/space/FineWindow';
import { addFood } from '../src/models/EcosystemGrid';
import { metersToNorm } from '../src/data/worldScale';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

function human(state: SimulationWorldState, rng: SeededRandom, x: number, y: number): WorldAgent {
  const a = new WorldAgent(state.nextId++, 'human', x, y, state, rng);
  a.age = a.maxAge * 0.4;
  a.energy = 90;
  a.spatial.sensed = true;
  a.spatial.cell = coarseIndex(x, y);
  state.agents.push(a);
  return a;
}

const rowMean = (v: number[], y: number): number => {
  const r = coarseIndex(0, y);
  let s = 0;
  for (let c = 0; c < COARSE_COLS; c++) s += v[r + c];
  return s / COARSE_COLS;
};

function fieldScenario(seed: number): string {
  const state = createInitialWorldState(seed);
  let mistTail = { valley: 0, plain: 0 };
  let swing = { peak: [1, -1], sea: [1, -1] };
  for (let t = 0; t < 960; t++) {
    state.tick++;
    state.calendarSec = state.tick * BEAT_SECONDS; // 環境は暦の時刻から決まる
    const env = computeEnvClocks(state);
    stepCoarseField(state.space, env, seed, state.tick);
    const f = state.space.field;
    for (const v of [f.mist, f.heat, f.windX, f.windY]) for (const x of v) assert(Number.isFinite(x) && Math.abs(x) <= 2, '粗い層の値が壊れています');
    // 霧律が0の間に残っている霧
    if (t > 240 && env.mistLevel === 0) mistTail = { valley: mistTail.valley + rowMean(f.mist, 0.21), plain: mistTail.plain + rowMean(f.mist, 0.4) };
    if (t > 240) {
      const p = rowMean(f.heat, 0.06);
      const s = rowMean(f.heat, 0.92);
      swing = { peak: [Math.min(swing.peak[0], p), Math.max(swing.peak[1], p)], sea: [Math.min(swing.sea[0], s), Math.max(swing.sea[1], s)] };
    }
  }
  assert(mistTail.valley > mistTail.plain * 1.5, `谷に霧が残っていません（谷 ${mistTail.valley.toFixed(2)}・平野 ${mistTail.plain.toFixed(2)}）`);
  assert(swing.peak[1] - swing.peak[0] > 3 * (swing.sea[1] - swing.sea[0]), '深い海の熱の揺れが、山頂より十分小さくありません');
  return JSON.stringify(state.space.field.mist);
}

function placeScenario(): void {
  const build = (): SimulationWorldState => {
    const s = createInitialWorldState(7);
    s.space.field.mist.fill(0.8);
    s.space.field.windX.fill(0.6);
    s.buildings.push({ id: 1, kind: 'clinic', ownerId: 1, builderIds: [1], x: 0.5, y: 0.4, builtTick: 0, wear: 0, fatigue: 0, sign: 0, noticedSign: 0, purpose: '検証' });
    raiseBuilding(s, s.buildings[0], '検証の診療所');
    return s;
  };
  // 毎ティック更新（中に人がいる）と、12ティックごとの更新
  const often = build();
  const seldom = build();
  human(often, new SeededRandom(1), 0.5, 0.4).spatial.placeId = often.space.places[0].id;
  for (let t = 0; t < 120; t++) {
    often.tick++;
    seldom.tick++;
    updatePlaces(often, 0);
    updatePlaces(seldom, 0);
  }
  const p = often.space.places[0];
  const q = seldom.space.places[0];
  assert(p.mist < 0.4 && p.wind < 0.3, '建物の中で霧と風が弱まっていません');
  assert(Math.abs(p.mist - q.mist) < 1e-6 && Math.abs(p.wind - q.wind) < 1e-6, '更新の細かさで場所の値が食い違っています');
}

function digScenario(): void {
  const state = createInitialWorldState(7);
  const a = human(state, new SeededRandom(2), 0.4, 0.7);
  for (let i = 0; i < 5; i++) digAt(state, 0.4 + i * 0.002, 0.7, 1, a, '検証の採掘');
  const p = state.space.places[0];
  assert(state.space.places.length === 1 && p.kind === 'cave' && p.depth >= CAVE_DEPTH, '同じ所を掘り続けても洞窟になりません');
  assert(p.workers[a.id] === 5 && p.history.some((h) => h.who === a.id), '誰が掘ったかが場所に残っていません');
}

/** 潮に浸かる深い穴のそばに人を置き、崩れるまで進める */
function omenScenario(people: boolean, shore: boolean): { ticks: number; kinds: string[]; problems: number; out: boolean } {
  const state = createInitialWorldState(7);
  for (let i = 0; i < 8; i++) digAt(state, 0.4, 0.75, 1, null, '検証の採掘');
  const p = state.space.places[0];
  const a = people ? human(state, new SeededRandom(5), 0.4, 0.75) : null;
  const kinds: string[] = [];
  let shored = false;
  let out = false;
  while (state.space.stats.collapses === 0 && state.tick < 5000) {
    state.tick++;
    updatePlaces(state, 1);
    processOmens(state);
    for (const k of OMEN_KINDS) if (state.space.stats.omens[k] > 0 && !kinds.includes(k)) kinds.push(k);
    if (a && shore && !shored && p.omen > 0) shored = executeSpatialCountermeasure(state, 'shore_up', a, 60) === true;
    if (a && !shore && p.omen === 1 && !out) {
      executeSpatialCountermeasure(state, 'avoid_omen', a, 60);
      const s = spatialStep(state, a, 0.0001, 0, 0.0001);
      out = s.leave === true && s.mul > 0;
    }
  }
  assert(!shore || shored, '予兆のある穴を補強できません');
  return { ticks: state.tick, kinds, problems: a?.learning?.problems.filter((x) => x.unit === 'omen').length ?? 0, out };
}

function groundScenario(): { fresh: number; worn: number; rested: number } {
  const state = createInitialWorldState(7);
  const a = human(state, new SeededRandom(6), 0.3, 0.45);
  const along = (): number => troddenAlong(state, 0.3, 0.45, 0.4, 0.45);
  a.spatial.lastX = a.x;
  a.spatial.lastY = a.y;
  const fresh = along();
  for (let i = 0; i < 1500; i++) {
    // 同じ道を行き来する
    a.x = 0.3 + 0.1 * Math.abs(((i / 5) % 2) - 1);
    wearGround(state);
  }
  const worn = along();
  for (let i = 0; i < 1500; i++) wearGround(state);
  return { fresh, worn, rested: along() };
}

function strayScenario(landmark: boolean): { astray: number; problems: number } {
  const state = createInitialWorldState(7);
  const a = human(state, new SeededRandom(3), 0.3, 0.4);
  a.spatial.mist = 0.95;
  if (landmark) state.space.landmarks.push({ x: 0.3, y: 0.4 });
  for (let t = 0; t < 40; t++) {
    state.tick++;
    const s = spatialStep(state, a, 0.4, 0, 0.4);
    assert(Number.isFinite(s.ux) && s.mul >= 0 && s.mul <= 1.2, '歩みの値が壊れています');
  }
  return { astray: state.space.stats.events.astray, problems: a.learning?.problems.filter((p) => p.unit === 'astray').length ?? 0 };
}

function spillScenario(): void {
  const state = createInitialWorldState(7);
  const a = human(state, new SeededRandom(4), 0.3, 0.4);
  addFood(a.larder, 'fish', 2);
  addFood(a.larder, 'salted_fish', 2);
  a.spatial.wind = 1;
  const total = (): number => Object.values(a.larder.food).reduce((s, v) => s + v, 0);
  const before = total();
  let lost = 0;
  for (let t = 0; t < 40; t++) {
    state.tick++;
    lost += jostleLoad(state, a, 3, 1);
  }
  const dropped = state.space.drops.reduce((s, d) => s + d.amount, 0);
  assert(lost > 0 && Math.abs(before - total() - lost) < 1e-9 && Math.abs(dropped - lost) < 1e-9, '落とした食料の量が合いません');
}

/** エンジンの代わり：隣と混ざるだけの簡単な場 */
function mockEngine(n: number): FineEngine {
  const count = n * n * n;
  const f = (): Float32Array => new Float32Array(count);
  const isBoundary = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const x = i % n;
    const y = Math.floor(i / n) % n;
    const z = Math.floor(i / (n * n));
    if (x === 0 || y === 0 || z === 0 || x === n - 1 || y === n - 1 || z === n - 1) isBoundary[i] = 1;
  }
  const grid = { count, isBoundary, px: f(), py: f(), pz: f(), vibrationEnergy: f(), mediumConcentration: f(), mediumDensity: f(), isSleeping: new Uint8Array(count) };
  return {
    grid,
    resetField: () => undefined,
    step: () => {
      for (let i = 1; i < count; i++) grid.mediumConcentration[i] = 0.5 * (grid.mediumConcentration[i] + grid.mediumConcentration[i - 1]);
    },
  };
}

function fineScenario(): void {
  const state = createInitialWorldState(7);
  state.space.field.mist.fill(0.6);
  const before = JSON.stringify(state.space);
  const e = mockEngine(8);
  const w = runFineWindow(state, e, 0.5, 0.2, 5);
  let sum = 0;
  let n = 0;
  for (let i = 0; i < w.mist.length; i++) if (!e.grid.isBoundary[i]) { sum += w.mist[i]; n++; }
  assert(Math.abs(sum / n - 0.6) < 1e-4, '細かい層の平均が粗い値と合いません');
  assert(new Set(w.mist).size > 10, '細かい層に濃淡がありません');
  assert(JSON.stringify(state.space) === before, '細かい層が世界の状態を変えています');
}

export function runSpaceVerification(): void {
  const a = fieldScenario(1000);
  assert(a === fieldScenario(1000), '同じシードの粗い層が一致しません');
  assert(a !== fieldScenario(1148), '違うシードの粗い層が同じです');
  placeScenario();
  digScenario();
  const alone = omenScenario(false, false);
  const near = omenScenario(true, false);
  const shored = omenScenario(true, true);
  assert(alone.kinds.join() === OMEN_KINDS.join(), `予兆がひび・落石・地鳴りの順に出ません（${alone.kinds.join()}）`);
  assert(near.problems > 0 && near.out, '予兆が学習の問題にならない、または避けると決めた人が穴から出ません');
  assert(alone.ticks === near.ticks, `予兆に気づく人がいるだけで、崩れる時期が変わっています（${alone.ticks}・${near.ticks}）`);
  assert(shored.ticks > alone.ticks, '補強した穴が長く保ちません');
  const g = groundScenario();
  assert(g.fresh === 0 && g.worn > 0.3 && g.rested < g.worn * 0.2, `地面が踏み固まらない、または戻りません（${JSON.stringify(g)}）`);
  const lost = strayScenario(false);
  assert(lost.astray > 0 && lost.problems > 0, `濃霧の遠出で迷わない、または学習に渡っていません（${JSON.stringify(lost)}）`);
  assert(strayScenario(true).astray === 0, '目印のそばで迷っています');
  spillScenario();
  fineScenario();
  assert(metersToNorm(createInitialWorldState(1).scale, 6100) === 1, 'ワールドの広さの前提が変わっています');
  console.log('[OK] 空間と社会の結合の場面検証完了（流体の違い・区画の更新の一致・掘ると洞窟・崩落の予兆と補強・踏み固めと戻り・迷いと目印・荷の量・細かい層の平均）');
}
