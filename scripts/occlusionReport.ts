/**
 * 視界の遮蔽の測定（docs/vision-occlusion-spec-2026-12-12.md 測定と報告）
 *
 * シードごとの人口、遮蔽で見えなかった件数、行き先が陰だった件数、種族ごとの差。外から数えるだけで、世界の内側の判断には使わない。
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import type { Species } from '../src/models/types';
import { createOcclusionStats, type OcclusionStats } from '../src/models/OcclusionTypes';
import { TERRAIN_SPECIES, tally } from '../src/models/TerrainTypes';

const NAME: Record<Species, string> = { human: '人間', highlander: '山の民', abyssal: '海の民' };

interface SeedRow {
  seed: number;
  maxHumans: number;
  end: Record<Species, number>;
  buildings: number;
  homes: number;
  stats: OcclusionStats;
}

export interface OcclusionAgg {
  rows: SeedRow[];
  totals: OcclusionStats;
}

export const createOcclusionAgg = (): OcclusionAgg => ({ rows: [], totals: createOcclusionStats() });

export function collectOcclusion(agg: OcclusionAgg, st: SimulationWorldState, seed: number, maxHumans: number): void {
  const stats = st.space.occlusion.stats;
  const end: Record<Species, number> = { human: 0, highlander: 0, abyssal: 0 };
  for (const a of st.agents) end[a.species]++;
  agg.rows.push({ seed, maxHumans, end, buildings: st.buildings.length, homes: new Set(st.agents.flatMap((a) => (a.dwelling ? [a.dwelling] : []))).size, stats });
  for (const k of Object.keys(stats) as (keyof OcclusionStats)[]) for (const [e, n] of Object.entries(stats[k])) tally(agg.totals[k], e, n);
}

const pct = (a: number, b: number): string => (b > 0 ? `${((100 * a) / b).toFixed(2)}%` : '−');

function speciesLine(t: OcclusionStats, s: Species): string {
  const g = `${s}:ground`;
  const b = `${s}:building`;
  const reach = t.inReach[s] ?? 0;
  const aims = t.aims[s] ?? 0;
  const part = (v: Record<string, number>, of: number): string => `${(v[g] ?? 0) + (v[b] ?? 0)}（${pct((v[g] ?? 0) + (v[b] ?? 0), of)}。地面 ${v[g] ?? 0}・建物 ${v[b] ?? 0}）`;
  return `${NAME[s]}：目の届く距離にあったもの ${reach}・目を遮られた ${part(t.blocked, reach)}・音でも気づけず見えなかった ${part(t.lost, reach)}・行き先 ${aims}・陰だった ${part(t.aimsShaded, aims)}`;
}

export function printOcclusion(agg: OcclusionAgg): void {
  console.log('   [視界の遮蔽（のべ。霧で見えなかったものは含まない）]');
  for (const r of agg.rows) {
    console.log(`     シード ${r.seed}：人間 最大${r.maxHumans}・終了時${r.end.human}（山の民 ${r.end.highlander}・海の民 ${r.end.abyssal}）、終了時の施設 ${r.buildings}・住まい ${r.homes}軒`);
    for (const s of TERRAIN_SPECIES) console.log(`       ${speciesLine(r.stats, s)}`);
  }
  console.log('     全シードの合計：');
  for (const s of TERRAIN_SPECIES) console.log(`       ${speciesLine(agg.totals, s)}`);
}
