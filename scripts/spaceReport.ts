/**
 * 空間と社会の結合の実測（docs/spatial-social-coupling-spec-2026-12-12.md の検証項目）
 *
 * state.space の累計をシードをまたいで足し、場所・社会の区画の終わりの姿を数える。外から数えるだけ。
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import { OMEN_KINDS, SPATIAL_EVENT_KINDS, createSpaceState, type OmenKind, type SpaceStats, type SpatialEventKind } from '../src/models/SpaceTypes';
import { COUNTER_LABEL } from '../src/engine/LearningCountermeasures';
import type { CountermeasureId } from '../src/models/LearningTypes';
import { FOOT_ROAD_TRIPS } from '../src/models/CommerceTypes';
import { HARD_GROUND, troddenAlong } from '../src/engine/space/Ground';

const LABEL: Record<SpatialEventKind, string> = { astray: '道に迷った', unheard: '声が届かなかった', spill: '荷を落とした', omen: '予兆の出ている穴の崩れる範囲にいた', unseen: '行き先や売り手が見えなかった', misseen: '見誤っていた', trapped: '崩れた穴に閉じ込められた', cavein: '人が埋まるのを見た・自分が埋まった（のちは、深い穴の近くで崩れる範囲にいた）', decay: '住まい・施設・道具の傷みの兆しに気づいた・壊れた', den: '知っている獣の巣の縄張りで襲われた', beast_talk: '脅威に語りかけたが通じなかった' };
/** 閉じ込められた時と、埋まるのを見た時の対策（補強と掘るのをやめるは、予兆からの分も含む） */
const CAVE_COUNTERS: readonly CountermeasureId[] = ['dig_out', 'call_help', 'save_strength', 'avoid_caves', 'shore_up', 'stop_digging'];
const OMEN: Record<OmenKind, string> = { crack: 'ひび', rockfall: '落石', rumble: '地鳴りの音' };

export interface SpaceAgg {
  totals: SpaceStats;
  hypotheses: Record<SpatialEventKind, { held: number; trusted: number }>;
  /** 閉じ込め・埋没の対策：試した・できた・成功に数えた */
  chosen: Record<string, { executed: number; ok: number }>;
  places: Record<string, number>;
  deepest: number;
  hazardCells: number;
  social: Record<string, number>;
  story: string;
  /** 終わりの地面：升の数（固い・いくらか踏まれた・ほとんど踏まれていない）と、足の街道の記録の下の地面（固い・中ほど・戻った） */
  ground: [number, number, number];
  roads: [number, number, number];
  /** 踏み固まった道の升（500tickごと、シードの合計） */
  hardBy: number[];
}

export function createSpaceAgg(): SpaceAgg {
  const h = () => ({ held: 0, trusted: 0 });
  return { totals: createSpaceState(0).stats, hypotheses: { astray: h(), unheard: h(), spill: h(), omen: h(), unseen: h(), misseen: h(), trapped: h(), cavein: h(), decay: h(), den: h(), beast_talk: h() }, chosen: {}, places: {}, deepest: 0, hazardCells: 0, social: {}, story: '', ground: [0, 0, 0], roads: [0, 0, 0], hardBy: [] };
}

/** 走行中の標本（500tick ごと） */
export function sampleSpace(agg: SpaceAgg, st: SimulationWorldState): void {
  const i = Math.floor(st.tick / 500);
  agg.hardBy[i] = (agg.hardBy[i] ?? 0) + st.space.field.hard.reduce((s, v) => s + v, 0);
}

export function collectSpace(agg: SpaceAgg, st: SimulationWorldState): void {
  const t = agg.totals;
  const s = st.space.stats;
  for (const k of Object.keys(t) as (keyof SpaceStats)[]) {
    const v = s[k];
    if (typeof v === 'number') (t[k] as number) += v;
    else for (const [e, n] of Object.entries(v)) (t[k] as Record<string, number>)[e] += n;
  }
  for (const a of st.agents)
    for (const h of a.learning?.hypotheses ?? []) {
      const u = h.unit as SpatialEventKind;
      if (!SPATIAL_EVENT_KINDS.includes(u)) continue;
      agg.hypotheses[u].held++;
      // 成功パターン：自分の身で1回以上確かめ、成功が試行の半分以上
      if (h.directOk >= 1 && h.directOk >= h.trials / 2) agg.hypotheses[u].trusted++;
    }
  for (const k of CAVE_COUNTERS) {
    const c = st.learning.stats.byCounter[k];
    if (!c) continue;
    const to = (agg.chosen[k] ??= { executed: 0, ok: 0 });
    to.executed += c.executed;
    to.ok += c.ok;
  }
  for (const p of st.space.places) {
    agg.places[p.kind] = (agg.places[p.kind] ?? 0) + 1;
    if (p.depth > agg.deepest) {
      agg.deepest = p.depth;
      agg.story = p.history.slice(0, 4).map((e) => `t${e.tick} ${e.who === null ? '' : `#${e.who} `}${e.what}`).join(' ← ');
    }
  }
  for (const v of st.space.field.trodden) agg.ground[v >= HARD_GROUND ? 0 : v >= 0.1 ? 1 : 2]++;
  for (const r of st.roads) {
    if (r.trips < FOOT_ROAD_TRIPS) continue;
    const v = troddenAlong(st, r.ax, r.ay, r.bx, r.by);
    agg.roads[v >= HARD_GROUND ? 0 : v >= 0.1 ? 1 : 2]++;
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
  const om = (v: Record<OmenKind, number>): string => OMEN_KINDS.map((k) => `${OMEN[k]} ${v[k]}`).join('・');
  console.log(`     崩落の予兆：出た ${om(t.omens)}／気づかれた ${om(t.omensNoticed)}。崩れた ${t.collapses} のうち誰かが予兆に気づいていた ${t.collapsesNoticed}・埋まった人 ${t.buried} のうち気づいていた ${t.buriedNoticed}`);
  console.log(`       予兆からの行動：避けた歩み ${t.omensAvoided}・穴を補強した ${t.shored}・掘るのをやめた決心 ${t.digsStopped}`);
  const c = t.caveIns;
  const out = c.escapedAlone + c.escapedHelped;
  console.log(`     崩落と閉じ込め：一部が塞がった ${c.partial}・ほぼ完全に塞がった ${c.complete}。中にいた人 ${c.pinned + c.shutIn}（土砂がかぶさった ${c.pinned}・閉じ込められただけ ${c.shutIn}）`);
  console.log(`       脱出：自分で ${c.escapedAlone}・外から掘ってもらって ${c.escapedHelped}（かかった長さの平均 ${out > 0 ? (c.escapeTicks / out).toFixed(1) : '—'}tick）・閉じ込められたまま亡くなった ${c.died}・場所が消えて出た ${c.released}。助けに向かった ${c.rescuers}・除けた土砂 中から ${c.rubbleBySelf.toFixed(1)}／外から ${c.rubbleByOthers.toFixed(1)}`);
  console.log(`       見た人：埋まる場面 のべ${c.sawBurial}人・閉じ込められたままの死 のべ${c.sawDeath}人（見た人のいない場面 ${c.unseenScenes}）、うち学習へ ${c.witnessLearned}・抜け出した本人の学習へ ${c.survivorLearned}`);
  console.log(`       その後：深い穴の近くにいた機会 ${c.afterNear} のうち崩れる範囲にいた ${c.afterInside}（${pct(c.afterInside, c.afterNear)}）・深い穴を避けた歩み ${c.avoidedSteps}・掘る先から外した ${c.avoidedDigs}`);
  console.log(`       対策（実行・成功の数）：${CAVE_COUNTERS.map((k) => `${COUNTER_LABEL[k]} ${agg.chosen[k]?.executed ?? 0}・${agg.chosen[k]?.ok ?? 0}`).join('／')}`);
  console.log(`     地面：通って踏んだ升 ${t.treads}・踏み固まった道になった ${t.groundHardened}・元の柔らかさに戻った ${t.groundSoftened}、終わりの升 固い ${agg.ground[0]}・いくらか踏まれた ${agg.ground[1]}・ほとんど踏まれていない ${agg.ground[2]}、足の街道の記録の下の地面 固い ${agg.roads[0]}・中ほど ${agg.roads[1]}・戻った ${agg.roads[2]}`);
  console.log(`       踏み固まった道の升（500tickごと）：${Array.from(agg.hardBy, (v) => v ?? 0).join('・')}`);
  console.log(`     終わりの場所：${Object.entries(agg.places).map(([k, v]) => `${k}×${v}`).join('・') || 'なし'}・いちばん深い穴 ${agg.deepest.toFixed(1)}（${agg.story}）`);
  console.log(`     終わりの社会の区画：${Object.entries(agg.social).map(([k, v]) => `${k}×${v}`).join('・') || 'なし'}・危ないと知られた升 ${agg.hazardCells}`);
}
