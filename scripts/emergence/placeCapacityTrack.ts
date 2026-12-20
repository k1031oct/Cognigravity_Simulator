/**
 * 砂絵・潮珀結節の場所ごとの数の測定（2026-12-20。測定のみ・判断へ戻さない）。runOne.ts から毎 Tick 呼ばれる。
 * 場所は粗い場の区画（coarseIndex。engine/PlaceCapacity の容量の単位と同じ）。
 */
import type { SimulationWorldState } from '../../src/models/WorldState';
import { coarseIndex } from '../../src/models/SpaceTypes';
import { scaleCount } from '../../src/data/worldScale';
import { NODES_PER_PLACE, SAND_ARTS_PER_PLACE } from '../../src/engine/PlaceCapacity';

type Counts = Record<number, number>;

/** 場所ごとの砂絵・結節の数 */
export function placeCountsOf(state: SimulationWorldState): { sand: Counts; nodes: Counts } {
  const sand: Counts = {};
  const nodes: Counts = {};
  for (const s of state.sandArts) {
    const p = coarseIndex(s.x, s.y);
    sand[p] = (sand[p] ?? 0) + 1;
  }
  for (const n of state.shiohakuNodes) {
    const p = coarseIndex(n.x, n.y);
    nodes[p] = (nodes[p] ?? 0) + 1;
  }
  return { sand, nodes };
}

export function newPlaceTrack() {
  return {
    /** 実行中の1区画あたりの最多（全 Tick） */
    sandMaxPerPlace: 0,
    nodesMaxPerPlace: 0,
    /** 実行中の世界の総数の最多（表示・測定のみ） */
    sandWorldMax: 0,
    nodesWorldMax: 0,
    /** 世界の総数が従来の世界の上限（scaleCount(5)・scaleCount(30)。いまは区画ごとの上限と同じ値）以上だった Tick 数（測定のみ） */
    sandWorldOverOldCapTicks: 0,
    nodesWorldOverOldCapTicks: 0,
    /** 100 Tick ごと：区画あたりの数 → 区画の数 */
    samples: [] as { tick: number; sandWorld: number; nodesWorld: number; sandHist: Counts; nodesHist: Counts }[],
  };
}

const hist = (c: Counts): Counts => {
  const h: Counts = {};
  for (const v of Object.values(c)) h[v] = (h[v] ?? 0) + 1;
  return h;
};

export function trackPlaces(t: ReturnType<typeof newPlaceTrack>, state: SimulationWorldState, tick: number): void {
  const { sand, nodes } = placeCountsOf(state);
  for (const v of Object.values(sand)) t.sandMaxPerPlace = Math.max(t.sandMaxPerPlace, v);
  for (const v of Object.values(nodes)) t.nodesMaxPerPlace = Math.max(t.nodesMaxPerPlace, v);
  t.sandWorldMax = Math.max(t.sandWorldMax, state.sandArts.length);
  t.nodesWorldMax = Math.max(t.nodesWorldMax, state.shiohakuNodes.length);
  if (state.sandArts.length >= scaleCount(state.scale, SAND_ARTS_PER_PLACE)) t.sandWorldOverOldCapTicks++;
  if (state.shiohakuNodes.length >= scaleCount(state.scale, NODES_PER_PLACE)) t.nodesWorldOverOldCapTicks++;
  if (tick % 100 === 0) t.samples.push({ tick, sandWorld: state.sandArts.length, nodesWorld: state.shiohakuNodes.length, sandHist: hist(sand), nodesHist: hist(nodes) });
}
