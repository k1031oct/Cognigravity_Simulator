/**
 * 地形の高さと海の深さの測定（docs/terrain-height-spec-2026-12-12.md 測定と報告）
 *
 * 移動の負担（登り・下りの差）、見え方（高所・低所の差）、海の深さと潮の関係。外から数えるだけで、世界の内側の判断には使わない。
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import type { Species } from '../src/models/types';
import { GROUND_COLS, GROUND_ROWS } from '../src/models/SpaceTypes';
import { TERRAIN_SPECIES, createTerrainStats, tally, type Tally, type TerrainStats } from '../src/models/TerrainTypes';
import { BANDS, BAND_DEFINITIONS } from '../src/data/biomes';
import { bandAt } from '../src/models/Geography';
import { DEEP_WATER_M, IMMERSED_M, SWIM_M, seaLevelOf } from '../src/data/terrain';

const NAME: Record<Species, string> = { human: '人間', highlander: '山の民', abyssal: '海の民' };
/** 海面の高さごとの水没を見る潮律 */
const TIDES: readonly [number, string][] = [[0, '干潮'], [0.5, '中ほど'], [1, '満潮']];

export interface TerrainAgg {
  totals: TerrainStats;
  /** 帯域ごとの高さ：升の数・合計・最小・最大と、潮ごとの水没した升 */
  bands: Record<number, { n: number; sum: number; min: number; max: number; wet: number[] }>;
}

export const createTerrainAgg = (): TerrainAgg => ({ totals: createTerrainStats(), bands: {} });

export function collectTerrain(agg: TerrainAgg, st: SimulationWorldState): void {
  const t = st.space.terrain;
  for (const k of Object.keys(agg.totals) as (keyof TerrainStats)[]) {
    const v = t.stats[k];
    if (typeof v === 'number') (agg.totals[k] as number) += v;
    else for (const [e, n] of Object.entries(v)) tally(agg.totals[k] as Tally, e, n);
  }
  t.height.forEach((h, i) => {
    const b = (agg.bands[bandAt(((i % GROUND_COLS) + 0.5) / GROUND_COLS, (Math.floor(i / GROUND_COLS) + 0.5) / GROUND_ROWS)] ??= { n: 0, sum: 0, min: Infinity, max: -Infinity, wet: TIDES.map(() => 0) });
    b.n++;
    b.sum += h;
    b.min = Math.min(b.min, h);
    b.max = Math.max(b.max, h);
    TIDES.forEach(([tide], j) => (b.wet[j] += seaLevelOf(tide) > h ? 1 : 0));
  });
}

const per = (a: number | undefined, b: number | undefined, digits = 2): string => (b ? ((a ?? 0) / b).toFixed(digits) : '−');
const pct = (a: number, b: number): string => (b > 0 ? `${((100 * a) / b).toFixed(1)}%` : '−');

export function printTerrain(agg: TerrainAgg): void {
  const t = agg.totals;
  console.log('   [地形の高さと海の深さ]');
  console.log(`     帯域ごとの高さ（m。平均・最小〜最大）と水没している升（${TIDES.map(([, l]) => l).join('／')}）：`);
  for (const b of BANDS) {
    const v = agg.bands[b];
    if (v) console.log(`       ${BAND_DEFINITIONS[b].label} ${per(v.sum, v.n, 1)}・${v.min.toFixed(1)}〜${v.max.toFixed(1)}・${v.wet.map((w) => pct(w, v.n)).join('／')}`);
  }
  console.log('     歩み（進みやすさは平らでほかの妨げがない時が 1。疲れは1歩みあたりの体力）：');
  for (const s of TERRAIN_SPECIES) {
    const side = (k: string, label: string): string => `${label} ${t.steps[`${s}:${k}`] ?? 0}・進みやすさ ${per(t.stepMul[`${s}:${k}`], t.steps[`${s}:${k}`], 3)}・疲れ ${per(t.stepFatigue[`${s}:${k}`], t.steps[`${s}:${k}`], 4)}`;
    console.log(`       ${NAME[s]}：${side('up', '登り')}／${side('flat', '平ら')}／${side('down', '下り')}、のべ登った ${((t.climbed[s] ?? 0) / 1000).toFixed(1)}km・下った ${((t.descended[s] ?? 0) / 1000).toFixed(1)}km`);
  }
  console.log(`       荷運び・買い出しの道中 ${t.trips}回：体力の費え 平均 ${per(t.tripCost, t.trips)}（登り下りがなければ ${per(t.tripFlat, t.trips)}）`);
  console.log('     見晴らし（立っている所ごと。受け取る数には種族ごとの上限がある）：');
  for (const s of TERRAIN_SPECIES) {
    const at = (k: string, label: string): string => {
      const key = `${s}:${k}`;
      const n = t.looks[key];
      return `${label} 見回し ${n ?? 0}・晴れた日に目の届く距離 ${per(t.reach[key], n, 0)}m・1回に受け取ったもの ${per(t.noticed[key], n)}・1回に地面に遮られたもの ${per(t.blocked[key], n)}`;
    };
    console.log(`       ${NAME[s]}：${at('high', '高所')}／${at('mid', 'ふつう')}／${at('low', '低所')}、行き先が地面の陰だった ${t.aimsBlocked[s] ?? 0}`);
  }
  console.log(`     海の深さと潮（居たティックの割合と足元の重さの平均。浅瀬は深さ${SWIM_M}m未満、泳ぐ深さは${DEEP_WATER_M}m未満）：`);
  for (const s of TERRAIN_SPECIES) {
    const at = (tide: string, label: string): string => {
      const keys = [['dry', '水の外'], ['wade', '浅瀬'], ['swim', '泳ぐ深さ'], ['deep', '深い海']] as const;
      const all = keys.reduce((n, [k]) => n + (t.water[`${s}:${k}:${tide}`] ?? 0), 0);
      return `${label} ${keys.map(([k, l]) => `${l} ${pct(t.water[`${s}:${k}:${tide}`] ?? 0, all)}（重さ ${per(t.waterDrag[`${s}:${k}:${tide}`], t.water[`${s}:${k}:${tide}`])}）`).join('・')}`;
    };
    console.log(`       ${NAME[s]}：${at('low', '潮の低い時')}／${at('high', '潮の高い時')}`);
  }
  console.log(`       深さ${IMMERSED_M}m以上の水に浸かった人間 のべ${t.humanImmersed}ティック・水に浸かった記録 のべ${t.recordsFlooded}・水に浸かった穴 のべ${t.pitsFlooded}`);
}
