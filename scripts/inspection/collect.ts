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
import { buildScene3D } from '../../src/engine/render3d/Scene3D';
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

export function createInspection(dir: string) {
  const series = new Map<number, SeriesRow[]>();
  const rows = (seed: number): SeriesRow[] => series.get(seed) ?? series.set(seed, []).get(seed)!;
  return {
    onStep(seed: number, st: SimulationWorldState): void {
      if (st.tick % SERIES_TICKS === 0) rows(seed).push(rowOf(st));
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
        writeFileSync(`${dir}/${seed}.scene3d.json`, JSON.stringify({ seed, tick: st.tick, worldSeed: st.worldSeed, scene: buildScene3D(st) }));
      } catch (e) {
        writeFileSync(`${dir}/${seed}.scene3d.json`, JSON.stringify({ seed, tick: st.tick, error: String(e) }));
      }
    },
  };
}
