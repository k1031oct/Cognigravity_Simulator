/**
 * 必需品（衣・住）と商売の実測（docs/necessities-commerce-spec-2026-12-11.md 6章）
 *
 * state.necessities の累計をシードをまたいで足し、必需品の概念（動機が曝露の概念）の試み・命名を数える。
 * 外から数えるだけで、世界の内側の判断には使わない。
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import type { Species } from '../src/models/types';
import { SPECIES_LIST } from '../src/models/SpeciesSociety';
import { type NecessityStats, createNecessityStats } from '../src/models/NecessityTypes';
import { conceptName } from '../src/engine/ConceptEmergence';

const LABEL: Record<Species, string> = { human: '人間', abyssal: '海の民', highlander: '山の民' };

export interface NecessityAgg {
  totals: NecessityStats;
  conceptsTried: number;
  conceptsNamed: number;
  names: Map<string, number>;
  /** 曝露の対策の実行と成功（評価の窓） */
}

export function createNecessityAgg(): NecessityAgg {
  return { totals: createNecessityStats(), conceptsTried: 0, conceptsNamed: 0, names: new Map() };
}

export function collectNecessity(agg: NecessityAgg, st: SimulationWorldState): void {
  const t = agg.totals;
  const n = st.necessities;
  for (const s of SPECIES_LIST) {
    t.exposureDamage[s] += n.exposureDamage[s];
    t.exposureFailures[s] += n.exposureFailures[s];
    t.clothingMade[s] += n.clothingMade[s];
    t.dwellingsBuilt[s] += n.dwellingsBuilt[s];
    t.dwellingsCollapsed[s] += n.dwellingsCollapsed[s];
    t.clothedSamples[s] += n.clothedSamples[s];
    t.housedSamples[s] += n.housedSamples[s];
    t.samples[s] += n.samples[s];
  }
  t.materialShort += n.materialShort;
  t.clothingFromStore += n.clothingFromStore;
  t.shelteredBirths += n.shelteredBirths;
  for (const c of st.learning.concepts) {
    if (c.motiveUnit !== 'exposure') continue;
    agg.conceptsTried++;
    if (!c.named) continue;
    agg.conceptsNamed++;
    const name = conceptName(c);
    agg.names.set(name, (agg.names.get(name) ?? 0) + 1);
  }
}

const pct = (a: number, b: number): string => (b > 0 ? `${((100 * a) / b).toFixed(1)}%` : '—');

export function printNecessity(agg: NecessityAgg): void {
  const t = agg.totals;
  console.log('   [必需品：曝露と衣・住まい]');
  for (const s of SPECIES_LIST) {
    console.log(
      `     ${LABEL[s]}: 曝露の削れ ${t.exposureDamage[s].toFixed(0)}・曝露の失敗 ${t.exposureFailures[s]}・衣を作った ${t.clothingMade[s]}・住まいを建てた ${t.dwellingsBuilt[s]}（崩れた ${t.dwellingsCollapsed[s]}）・衣の保有率 ${pct(t.clothedSamples[s], t.samples[s])}・住まいの保有率 ${pct(t.housedSamples[s], t.samples[s])}`
    );
  }
  console.log(`     材が採れず作れなかった ${t.materialShort}・溜め場で仕立てた衣 ${t.clothingFromStore}・住まいの中のお産 ${t.shelteredBirths}`);
  const names = [...agg.names].map(([k, v]) => `${k}×${v}`).join('・') || 'なし';
  console.log(`     曝露が動機の概念：試み ${agg.conceptsTried}・命名 ${agg.conceptsNamed}（${names}）`);
}
