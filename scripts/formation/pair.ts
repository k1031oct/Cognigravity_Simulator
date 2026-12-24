/**
 * 形成・拠点の切り分けの共通部品：組だけを同じ所に置く（birthChainVerification の place と同じ入口。強制した状態で、実走の事例ではない）。
 * 変換前の版（0c5d320）でも走るよう、版の違いは存在する関数・欄だけで分ける。src は読むだけ
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { WorldAgent } from '../../src/models/WorldAgent';
import { SeededRandom } from '../../src/utils/prng';
import * as Geo from '../../src/models/Geography';
import type { SimulationWorldState } from '../../src/models/WorldState';

export interface World { engine: SimulationEngine; state: SimulationWorldState }
export interface Pair extends World { f: WorldAgent; m: WorldAgent }

export const newWorld = (seed: number): World => {
  const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
  return { engine, state: engine.getState() };
};

/** 変換後の版か（動作の時計がある） */
export const converted = (s: SimulationWorldState): boolean => typeof (s as unknown as { calendarSec?: number }).calendarSec === 'number';

/** 拍を1つ進める（変換前は step() 1回）。hold は動作の Tick ごと。keep 以外の個体と脅威は取り除く */
export function beat(w: World, keep: readonly WorldAgent[], hold?: () => void): void {
  const from = w.state.tick;
  while (w.state.tick === from) {
    hold?.();
    w.engine.step();
  }
  w.state.agents = w.state.agents.filter((a) => keep.includes(a)) as typeof w.state.agents;
  w.state.agentGrid = null;
  w.state.threats = [];
}

/** 人のいない世界を n 拍まで進めてから組を置く（潮の相だけを選ぶ） */
export function place(w: World, startBeat: number, species: readonly [WorldAgent['species'], WorldAgent['species']], level: number, agentSeed: number): Pair {
  const s = w.state;
  s.agents = [] as unknown as typeof s.agents;
  while (s.tick < startBeat) beat(w, []);
  const g = Geo as unknown as {
    nearestInLevels?: (x: number, y: number, lo: number, hi: number) => { x: number; y: number };
    clampToLevels?: (x: number, y: number, lo: number, hi: number) => number;
  };
  const p = g.nearestInLevels ? g.nearestInLevels(0.5, 0.45, level - 0.01, level + 0.01) : { x: 0.5, y: g.clampToLevels!(0.5, 0.45, level - 0.01, level + 0.01) };
  const rng = new SeededRandom(agentSeed);
  const f = new WorldAgent(s.nextId++, species[0], p.x, p.y, s, rng);
  const m = new WorldAgent(s.nextId++, species[1], p.x, p.y, s, rng);
  f.sex = 'female';
  m.sex = 'male';
  for (const x of [f, m]) {
    x.x = p.x;
    x.y = p.y;
    x.age = x.maxAge * 0.3;
    x.energy = 90;
    x.satiety = 90;
    x.cooldown = 0;
    x.gestationTimer = 0;
  }
  m.x += 0.0005;
  s.agents = [f, m] as unknown as typeof s.agents;
  s.agentGrid = null;
  s.threats = [];
  s.quests = [];
  return { ...w, f, m };
}

export const metres = (p: Pair): number => Math.hypot(p.f.x - p.m.x, p.f.y - p.m.y) * p.state.scale.sizeM;
