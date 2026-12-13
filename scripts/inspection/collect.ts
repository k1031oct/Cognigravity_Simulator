/**
 * 目視用の書き出し：人口・住まい・施設の推移と、終了時の世界の写し
 *
 * 外から読むだけで、世界には触らない。1シード1つの JSON にし、描画は shoot.cjs（Electron）で行う。
 */

import { GROUND_COLS, GROUND_ROWS } from '../../src/models/SpaceTypes';
import type { SimulationWorldState } from '../../src/models/WorldState';
import type { Dwelling } from '../../src/models/NecessityTypes';
import type { Species } from '../../src/models/types';
import { FACILITIES } from '../../src/data/worldConstants';
import { FACILITY_HALF_M, HOME_HALF_M } from '../../src/data/occlusion';
import { atmosphereOf, buildScene3D } from '../../src/engine/render3d/Scene3D';
import { computeEnvClocks } from '../../src/models/WorldState';
// @ts-expect-error Node の型は入れていない
import { writeFileSync } from 'node:fs';

/** 推移を記す間隔（Tick） */
const SERIES_TICKS = 1000;

export interface SeriesRow {
  tick: number;
  people: Record<Species, number>;
  homes: number;
  facilities: number;
}

/** 住まい：家族で分け合うので、1軒を1度だけ数える（住む人のいる住まいだけ） */
const homesOf = (st: SimulationWorldState): Dwelling[] => [...new Set(st.agents.flatMap((a) => (a.dwelling ? [a.dwelling] : [])))];

function rowOf(st: SimulationWorldState): SeriesRow {
  const people: Record<Species, number> = { human: 0, highlander: 0, abyssal: 0 };
  for (const a of st.agents) people[a.species]++;
  return { tick: st.tick, people, homes: homesOf(st).length, facilities: st.buildings.length };
}

/** 濃霧とみなす霧の濃さ（知覚の段のいちばん上。space/Perception の MIST_STEPS と同じ） */
const DENSE_MIST = 0.7;

/** 撮影条件（docs/3d-perception-and-inspection-fix-2026-12-13.md）：シミュレーション中に実際にその条件になった tick の空・霧・潮 */
interface Conditions {
  tick: number;
  moonAltitude: number;
  moonlight: number;
  minVisibilityM: number;
  maxMist: number;
  meanMist: number;
  tideLevel: number;
  seaLevel: number;
}

interface Candidate {
  cond: Conditions;
  scene: unknown;
  sceneMs: number;
}

function conditionsOf(st: SimulationWorldState): Conditions {
  const env = computeEnvClocks(st, false);
  const { sky, sea, fog } = atmosphereOf(st, env);
  const m = st.space.field.mist;
  return {
    tick: st.tick,
    moonAltitude: sky.moonAltitude,
    moonlight: sky.moonlight,
    minVisibilityM: fog.minVisibilityM,
    maxMist: m.reduce((a, v) => Math.max(a, v), 0),
    meanMist: m.reduce((a, v) => a + v, 0) / m.length,
    tideLevel: env.tideLevel,
    seaLevel: sea.level,
  };
}

const now = (): number => (globalThis as unknown as { performance: { now(): number } }).performance.now();

function capture(st: SimulationWorldState, cond: Conditions): Candidate {
  const t0 = now();
  const scene = buildScene3D(st);
  return { cond, scene, sceneMs: now() - t0 };
}

export function createInspection(dir: string) {
  const series = new Map<number, SeriesRow[]>();
  const rows = (seed: number): SeriesRow[] => series.get(seed) ?? series.set(seed, []).get(seed)!;
  // 月夜（月が地平より上・月の光 > 0・濃霧でない中で月の光が最も強い tick）と、濃霧（見通しが最も短い tick）の場面
  const moonlit = new Map<number, Candidate>();
  const fog = new Map<number, Candidate>();
  return {
    onStep(seed: number, st: SimulationWorldState): void {
      if (st.tick % SERIES_TICKS === 0) rows(seed).push(rowOf(st));
      const c = conditionsOf(st);
      const m = moonlit.get(seed);
      if (c.moonAltitude > 0 && c.moonlight > 0 && c.maxMist < DENSE_MIST && (!m || c.moonlight > m.cond.moonlight)) moonlit.set(seed, capture(st, c));
      const f = fog.get(seed);
      if (!f || c.minVisibilityM < f.cond.minVisibilityM || (c.minVisibilityM === f.cond.minVisibilityM && c.meanMist > f.cond.meanMist + 0.02)) fog.set(seed, capture(st, c));
    },
    onSeedEnd(seed: number, st: SimulationWorldState): void {
      const list = rows(seed);
      if (list[list.length - 1]?.tick !== st.tick) list.push(rowOf(st));
      const snapshot = {
        seed,
        tick: st.tick,
        series: list,
        sizeM: st.scale.sizeM,
        cols: GROUND_COLS,
        rows: GROUND_ROWS,
        height: st.space.terrain.height,
        seaLevel: st.space.terrain.seaLevel,
        facilityHalfM: FACILITY_HALF_M,
        homeHalfM: HOME_HALF_M,
        kinds: FACILITIES.map((f) => ({ id: f.id, name: f.name, color: f.color })),
        facilities: st.buildings.map((b) => ({ x: b.x, y: b.y, kind: b.kind })),
        homes: homesOf(st).map((d) => ({ x: d.x, y: d.y, species: d.species })),
        people: st.agents.map((a) => ({ x: a.x, y: a.y, species: a.species })),
        caves: st.space.places.filter((p) => p.kind === 'cave').map((p) => ({ x: p.x, y: p.y, natural: p.origin === 'natural', blocked: p.blocked > 0.2 })),
        dens: st.space.places.filter((p) => p.nest !== null).map((p) => ({ x: p.x, y: p.y, kind: p.nest!.kind, ruin: p.kind === 'ruin' })),
      };
      writeFileSync(`${dir}/${seed}.json`, JSON.stringify(snapshot));
      // 3D の撮影用：終了時の場面（読むだけ。描画の組み立ては撮影の側で行う）
      try {
        const end = capture(st, conditionsOf(st));
        const shots = [
          { view: 'world', ...end },
          { view: 'town', ...end },
          ...(['moonlit', 'fog'] as const).map((view) => {
            const c = (view === 'moonlit' ? moonlit : fog).get(seed);
            return c ? { view, ...c } : { view, missing: true };
          }),
        ];
        writeFileSync(`${dir}/${seed}.scene3d.json`, JSON.stringify({ seed, tick: st.tick, worldSeed: st.worldSeed, shots }));
      } catch (e) {
        writeFileSync(`${dir}/${seed}.scene3d.json`, JSON.stringify({ seed, tick: st.tick, error: String(e) }));
      }
      moonlit.delete(seed);
      fog.delete(seed);
    },
  };
}
