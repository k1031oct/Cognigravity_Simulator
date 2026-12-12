/**
 * 自然洞窟の分布の測定（docs/natural-caves-spec-2026-12-13.md 測定と報告）
 *
 * シードごとの人口（最大・終了時）、自然洞窟の数と帯域別の分布、洞窟に入った件数、崩れた件数。評価はせず、数字をそのまま出す。
 * 終了時点の画像は writeReport.mjs が書く（inspection/）。外から数えるだけで、世界の内側の判断には使わない。
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import type { CaveStats } from '../src/models/SpaceTypes';
import { BAND_DEFINITIONS, BANDS, type BandId } from '../src/data/biomes';
import { isSocialBeing } from '../src/models/SpeciesSociety';

interface SeedCaves {
  seed: number;
  peopleMax: number;
  peopleEnd: number;
  stats: CaveStats;
  naturalEnd: Record<BandId, number>;
  dugCavesEnd: number;
  dugPitsEnd: number;
  visitedNatural: number;
  blockedNatural: number;
  depthByBand: Record<BandId, number>;
}

export interface CaveAgg {
  seeds: SeedCaves[];
  peopleMax: number;
}

export const createCaveAgg = (): CaveAgg => ({ seeds: [], peopleMax: 0 });

const people = (st: SimulationWorldState): number => st.agents.filter((a) => isSocialBeing(a)).length;
const byBand = (): Record<BandId, number> => ({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 });

export function sampleCaves(agg: CaveAgg, st: SimulationWorldState): void {
  agg.peopleMax = Math.max(agg.peopleMax, people(st));
}

export function collectCaves(agg: CaveAgg, st: SimulationWorldState, seed: number): void {
  const naturalEnd = byBand();
  const depth = byBand();
  let visited = 0;
  let blocked = 0;
  for (const p of st.space.places) {
    if (p.origin !== 'natural' || p.band === null) continue;
    naturalEnd[p.band]++;
    depth[p.band] += p.depth;
    if (p.visits > 0) visited++;
    if (p.blocked > 0.2) blocked++;
  }
  for (const b of BANDS) depth[b] = naturalEnd[b] > 0 ? depth[b] / naturalEnd[b] : 0;
  agg.seeds.push({
    seed,
    peopleMax: agg.peopleMax,
    peopleEnd: people(st),
    stats: structuredClone(st.space.stats.caves),
    naturalEnd,
    dugCavesEnd: st.space.places.filter((p) => p.origin === 'dug' && p.kind === 'cave').length,
    dugPitsEnd: st.space.places.filter((p) => p.origin === 'dug' && p.kind === 'pit').length,
    visitedNatural: visited,
    blockedNatural: blocked,
    depthByBand: depth,
  });
  agg.peopleMax = 0;
}

const bands = (v: Record<BandId, number>, f = (n: number): string => String(n)): string => BANDS.map((b) => `${BAND_DEFINITIONS[b].label} ${f(v[b])}`).join('・');

export function printCaves(agg: CaveAgg): void {
  console.log('   [自然洞窟]');
  for (const s of agg.seeds) {
    const t = s.stats;
    const total = BANDS.reduce((n, b) => n + t.naturalByBand[b], 0);
    console.log(`     シード ${s.seed}：`);
    console.log(`       人口（3種族の社会的な個体）：最大 ${s.peopleMax}・終了時 ${s.peopleEnd}`);
    console.log(`       自然洞窟：${total}（帯域別 ${bands(t.naturalByBand)}）`);
    console.log(`       終了時の自然洞窟：帯域別 ${bands(s.naturalEnd)}、平均の深さ ${bands(s.depthByBand, (n) => n.toFixed(1))}`);
    console.log(`       人の入った自然洞窟 ${s.visitedNatural}（初めて人が入った ${t.found}）・終了時に土砂で塞がっている自然洞窟 ${s.blockedNatural}`);
    console.log(`       洞窟に入った件数：自然洞窟 ${t.entries.natural}・掘った洞窟 ${t.entries.dug}、自然洞窟の帯域別 ${bands(t.entriesByBand)}`);
    console.log(`       崩れた件数：自然洞窟 ${t.collapses.natural}・掘った穴と洞窟 ${t.collapses.dug}、自然洞窟の帯域別 ${bands(t.collapsesByBand)}`);
    console.log(`       自然洞窟を掘り広げた仕事 ${t.dugIntoNatural.toFixed(1)}、終了時の掘った洞窟 ${s.dugCavesEnd}・穴 ${s.dugPitsEnd}`);
  }
}
