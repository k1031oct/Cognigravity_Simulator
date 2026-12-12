/**
 * 空間と社会の結合の実測（docs/spatial-social-coupling-spec-2026-12-12.md の検証項目）
 *
 * state.space の累計をシードをまたいで足し、場所・社会の区画の終わりの姿を数える。外から数えるだけ。
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import { SPATIAL_EVENT_KINDS, createSpaceState, type SpaceStats, type SpatialEventKind } from '../src/models/SpaceTypes';

const LABEL: Record<SpatialEventKind, string> = { astray: '道に迷った', unheard: '声が届かなかった', spill: '荷を落とした' };

export interface SpaceAgg {
  totals: SpaceStats;
  hypotheses: Record<SpatialEventKind, { held: number; trusted: number }>;
  places: Record<string, number>;
  deepest: number;
  hazardCells: number;
  social: Record<string, number>;
  story: string;
}

export function createSpaceAgg(): SpaceAgg {
  const h = () => ({ held: 0, trusted: 0 });
  return { totals: createSpaceState(0).stats, hypotheses: { astray: h(), unheard: h(), spill: h() }, places: {}, deepest: 0, hazardCells: 0, social: {}, story: '' };
}

export function collectSpace(agg: SpaceAgg, st: SimulationWorldState): void {
  const t = agg.totals;
  const s = st.space.stats;
  for (const k of Object.keys(t) as (keyof SpaceStats)[]) {
    const v = s[k];
    if (typeof v === 'number') (t[k] as number) += v;
    else for (const e of SPATIAL_EVENT_KINDS) (t[k] as Record<SpatialEventKind, number>)[e] += v[e];
  }
  for (const a of st.agents)
    for (const h of a.learning?.hypotheses ?? []) {
      const u = h.unit as SpatialEventKind;
      if (!SPATIAL_EVENT_KINDS.includes(u)) continue;
      agg.hypotheses[u].held++;
      // 成功パターン：自分の身で1回以上確かめ、成功が試行の半分以上
      if (h.directOk >= 1 && h.directOk >= h.trials / 2) agg.hypotheses[u].trusted++;
    }
  for (const p of st.space.places) {
    agg.places[p.kind] = (agg.places[p.kind] ?? 0) + 1;
    if (p.depth > agg.deepest) {
      agg.deepest = p.depth;
      agg.story = p.history.slice(0, 4).map((e) => `t${e.tick} ${e.who === null ? '' : `#${e.who} `}${e.what}`).join(' ← ');
    }
  }
  for (const p of st.space.social) agg.social[p.level] = (agg.social[p.level] ?? 0) + 1;
  agg.hazardCells += new Set(Object.values(st.space.hazardsByHome).flat()).size;
}

const pct = (a: number, b: number): string => (b > 0 ? `${((100 * a) / b).toFixed(1)}%` : '—');

export function printSpace(agg: SpaceAgg): void {
  const t = agg.totals;
  console.log('   [空間と社会の結合]');
  console.log(`     人間の足元：霧の平均 ${(t.mistSum / Math.max(1, t.samples)).toFixed(3)}・風の平均 ${(t.windSum / Math.max(1, t.samples)).toFixed(3)}・場所の中にいた割合 ${pct(t.indoorSamples, t.samples)}`);
  for (const k of SPATIAL_EVENT_KINDS) {
    const h = agg.hypotheses[k];
    console.log(`     ${LABEL[k]} ${t.events[k]}（危ない機会 ${t.chances[k]} のうち ${pct(t.events[k], t.chances[k])}）・学習へ ${t.toLearning[k]}・終わりに持たれている仮説 ${h.held}（確かめられた成功パターン ${h.trusted}）`);
  }
  console.log(`     振る舞いの変化：回り道 ${t.detours}・霧が晴れるのを待った ${t.waits}・話すのを控えた ${t.heldTongue}・書き残した ${t.notesLeft}・道を教わった ${t.waysTaught}・荷を縛った ${t.loadsBound}・道しるべ ${t.waymarksSet}（朽ちた ${t.waymarksLost}）・迷っていたティック ${t.astrayTicks}`);
  console.log(`     荷：落ちた食料 ${t.foodSpilled.toFixed(1)}・拾われた ${t.foodFound.toFixed(1)}・傷んだ ${t.foodRotted.toFixed(1)}`);
  console.log(`     空間の変化：掘った仕事 ${t.dugWork.toFixed(0)}・洞窟になった ${t.cavesFormed}・崩れた ${t.collapses}（埋まった人 ${t.buried}）・建物の区画 ${t.placesBuilt}・刻まれた記録 ${t.inscriptions}・掘られた潮珀 ${t.amberMined.toFixed(0)}（住まいへ ${t.amberCarried.toFixed(0)}）`);
  console.log(`     終わりの場所：${Object.entries(agg.places).map(([k, v]) => `${k}×${v}`).join('・') || 'なし'}・いちばん深い穴 ${agg.deepest.toFixed(1)}（${agg.story}）`);
  console.log(`     終わりの社会の区画：${Object.entries(agg.social).map(([k, v]) => `${k}×${v}`).join('・') || 'なし'}・危ないと知られた升 ${agg.hazardCells}`);
}
