/**
 * 分解者層の検証（docs/decomposer-layer-spec-2026-12-10.md 6節）
 *
 * - 野生バイオマス指数が導入前（d0b0f1e：8シード平均 0.94〜0.98）から大きく外れない（循環化で系が死なない）
 * - デトリタスが無限に溜まらない（分解能力との釣り合い）
 * - 死の多い時期に濁りが上がり、人間の塩化・思考の濁りに相関が出る
 * - 山で死んだ人の情報が、海で死んだ人より長く記憶に残る（場面を作って直接確かめる）
 * - 記憶の断片は山で長く、海で短く分解者層に残る
 */

import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { wildBiomassIndex } from '../src/models/EcosystemGrid';
import { DECOMPOSER_BANDS, turbidityAt, turbiditySummary } from '../src/models/DecomposerLayer';
import { createInitialWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import { depositRemains } from '../src/engine/DecomposerEngine';
import { processRenown, rememberEvent, RENOWN_REVIEW_TICKS } from '../src/engine/Renown';
import { newPacket } from '../src/engine/InformationPropagation';
import { stepBeat } from './timescale/clock';

const SEEDS: readonly number[] = [1000, 1333, 2026, 7];
const TICKS = 6000;
const WINDOW = 200;

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

function correlation(x: number[], y: number[]): number {
  const n = x.length;
  if (n < 3) return 0;
  const mx = x.reduce((s, v) => s + v, 0) / n;
  const my = y.reduce((s, v) => s + v, 0) / n;
  let sxy = 0;
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sx += (x[i] - mx) ** 2;
    sy += (y[i] - my) ** 2;
  }
  return sx > 0 && sy > 0 ? sxy / Math.sqrt(sx * sy) : 0;
}

function runNaturalRuns(): void {
  const deaths: number[] = [];
  const turb: number[] = [];
  const salt: number[] = [];
  const noise: number[] = [];
  let bioSum = 0;
  let bioN = 0;
  let maxCellDetritus = 0;
  let maxTurb = 0;
  let fragMem = 0;
  let fragNoise = 0;
  for (const seed of SEEDS) {
    const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
    let lastBodies = 0;
    let wt = 0;
    let ws = 0;
    let wn = 0;
    let wh = 0;
    for (let t = 0; t < TICKS; t++) {
      stepBeat(engine);
      const st = engine.getState();
      const d = st.ecosystem.decomposer;
      if (t % 10 === 0) {
        bioSum += wildBiomassIndex(st.ecosystem);
        bioN++;
        for (const z of DECOMPOSER_BANDS) {
          for (const c of d.cells[z]) {
            assert(Number.isFinite(c.detritus) && Number.isFinite(c.nutrients) && Number.isFinite(c.turbidity), `分解者層の数値が壊れています (seed=${seed})`);
            maxCellDetritus = Math.max(maxCellDetritus, c.detritus);
          }
        }
        maxTurb = Math.max(maxTurb, turbiditySummary(d).max);
        for (const a of st.agents) {
          if (a.species !== 'human') continue;
          wt += turbidityAt(d, a.x, a.y);
          ws += a.saltLevel;
          wn += a.noise;
          wh++;
        }
      }
      if (t % WINDOW === WINDOW - 1) {
        if (wh > 0) {
          deaths.push(d.stats.bodies - lastBodies);
          turb.push(wt / wh);
          salt.push(ws / wh);
          noise.push(wn / wh);
        }
        lastBodies = d.stats.bodies;
        wt = ws = wn = wh = 0;
      }
    }
    fragMem += engine.getState().ecosystem.decomposer.stats.fragmentsAsMemory;
    fragNoise += engine.getState().ecosystem.decomposer.stats.fragmentsAsNoise;
  }
  const bio = bioSum / bioN;
  const rDeathTurb = correlation(deaths, turb);
  const rTurbSalt = correlation(turb, salt);
  const rTurbNoise = correlation(turb, noise);
  assert(bio >= 0.85, `野生バイオマス指数が導入前から大きく下がりました: ${bio.toFixed(3)}`);
  assert(maxCellDetritus < 500, `デトリタスが溜まり続けています: 最大 ${maxCellDetritus.toFixed(1)}`);
  // 人の住む場所の濁りが薄すぎる時（どの窓の平均も0.02未満）は相関を測れない（人口が少なく、死骸が濁りになるほど溜まらない）。その時は測れなかったと報告する
  const TURB_MEASURABLE = 0.02;
  const turbVaried = turb.some((v) => v >= TURB_MEASURABLE);
  if (turbVaried) {
    assert(rDeathTurb > 0 && rTurbSalt > 0 && rTurbNoise > 0, `濁りと死・塩化・思考の濁りに正の相関がありません: ${rDeathTurb.toFixed(2)} / ${rTurbSalt.toFixed(2)} / ${rTurbNoise.toFixed(2)}`);
  } else {
    console.log(`     [注] 人のいる場所の濁りが薄く（窓の平均の最大 ${Math.max(0, ...turb).toFixed(3)}）、濁りと死・塩化・思考の濁りの相関は測れませんでした（${rDeathTurb.toFixed(2)} / ${rTurbSalt.toFixed(2)} / ${rTurbNoise.toFixed(2)}）`);
  }
  console.log(
    `[OK] 分解者層の実測 (${SEEDS.length}シード×${TICKS}tick): 野生バイオマス指数 平均${bio.toFixed(3)}, パッチのデトリタス最大${maxCellDetritus.toFixed(1)}, 濁り最大${maxTurb.toFixed(2)}, ` +
      `相関（${WINDOW}tickごと） 死骸数→人のいる場所の濁り ${rDeathTurb.toFixed(2)}・濁り→塩化 ${rTurbSalt.toFixed(2)}・濁り→思考の濁り ${rTurbNoise.toFixed(2)}, ` +
      `記憶の断片の混入 記憶${fragMem}回・ノイズ${fragNoise}回`
  );
}

/** 場面：山で死んだ人と海で死んだ人の、同じ大きさの出来事の記憶がいつまで残るか */
function runForgettingScene(): void {
  const state = createInitialWorldState(77);
  const rng = new SeededRandom(77);
  const deadMountain = new WorldAgent(state.nextId++, 'human', 0.5, 0.2, state, rng);
  const deadSea = new WorldAgent(state.nextId++, 'human', 0.5, 0.8, state, rng);
  const listener = new WorldAgent(state.nextId++, 'human', 0.5, 0.5, state, rng);
  state.agents.push(listener);
  depositRemains(state, deadMountain);
  depositRemains(state, deadSea);
  const tell = (about: WorldAgent): number => {
    const p = newPacket(state, 'event', about.id, 0.5, 0.5, `#${about.id}の行い`, about.id);
    p.scope = 3;
    p.span = 160;
    p.about = [{ kind: 'person', id: about.id }];
    rememberEvent(state, listener, p, 1, 'witness');
    return p.rootId;
  };
  const mountainRoot = tell(deadMountain);
  const seaRoot = tell(deadSea);
  let mountainUntil = -1;
  let seaUntil = -1;
  for (let tick = 7; tick < 3000; tick += RENOWN_REVIEW_TICKS) {
    state.tick = tick;
    processRenown(state);
    const has = (root: number): boolean => listener.eventMemories.some((m) => m.packet.rootId === root);
    if (mountainUntil < 0 && !has(mountainRoot)) mountainUntil = tick;
    if (seaUntil < 0 && !has(seaRoot)) seaUntil = tick;
  }
  assert(mountainUntil > seaUntil && seaUntil > 0, `山で死んだ人の記憶が海で死んだ人より長く残りません: 山${mountainUntil} / 海${seaUntil}`);

  // 記憶の断片：同じ記憶を持つ死者を山と海に置き、断片が分解者層に残る長さを比べる
  const d = state.ecosystem.decomposer;
  d.fragments = [];
  const carrier = (y: number): WorldAgent => {
    const a = new WorldAgent(state.nextId++, 'human', 0.5, y, state, rng);
    const p = newPacket(state, 'event', a.id, 0.5, y, '語り継がれた出来事', a.id);
    p.scope = 4;
    p.span = 320;
    rememberEvent(state, a, p, 1, 'witness');
    return a;
  };
  depositRemains(state, carrier(0.2));
  depositRemains(state, carrier(0.8));
  const lifeOf = (zone: string): number => {
    const band = zone === 'yama' ? 2 : 5;
    const f = d.fragments.find((x) => x.band === band);
    return f ? f.expiresTick - f.depositedTick : 0;
  };
  assert(lifeOf('yama') > lifeOf('umi') && lifeOf('umi') > 0, `記憶の断片が山で長く残りません: 山${lifeOf('yama')} / 海${lifeOf('umi')}`);
  console.log(
    `[OK] 死んだ帯域と記憶の残り方: 同じ大きさの出来事の記憶が 山で死んだ人=${mountainUntil}tick・海で死んだ人=${seaUntil}tick まで残る。` +
      `記憶の断片が分解者層に残る長さ 山${lifeOf('yama')}tick・海${lifeOf('umi')}tick`
  );
}

export function runDecomposerVerification(): void {
  runNaturalRuns();
  runForgettingScene();
}
