/**
 * 視覚の測定（docs/vision-coupling-spec-2026-12-12.md 検証の章）
 *
 * 見えた・見えなかったものの数と種類、判断への影響、種族と母語ごとの見え方の違い。
 * 外から数えるだけで、世界の内側の判断には使わない（学習へ渡った数は spaceReport の出来事の行に出る）。
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import type { Species } from '../src/models/types';
import { SEEN_KINDS, createSightState, type SeenKind, type SightStats } from '../src/models/SightTypes';

const KIND: Record<SeenKind, string> = { market: '市', facility: '施設', settlement: '集落', cave: '穴・洞窟', ruin: '遺構', road: '踏み固まった道', home: '住まい', crowd: '人の集まり', person: '人' };
const SPECIES: [Species, string][] = [['human', '人間'], ['highlander', '山の民'], ['abyssal', '海の民']];
const TONGUES: [1 | 2 | 3, string][] = [[1, '山寄り'], [2, '独自'], [3, '海寄り']];

export interface SightAgg {
  totals: SightStats;
  /** 終わりの知性（種族ごとの合計と人数） */
  intellect: Record<Species, [number, number]>;
}

export function createSightAgg(): SightAgg {
  return { totals: createSightState().stats, intellect: { human: [0, 0], highlander: [0, 0], abyssal: [0, 0] } };
}

export function collectSight(agg: SightAgg, st: SimulationWorldState): void {
  const s = st.space.sight.stats;
  for (const k of Object.keys(agg.totals) as (keyof SightStats)[]) {
    const v = s[k];
    if (typeof v === 'number') (agg.totals[k] as number) += v;
    else for (const [e, n] of Object.entries(v)) (agg.totals[k] as Record<string, number>)[e] += n;
  }
  for (const a of st.agents) {
    agg.intellect[a.species][0] += a.intellect;
    agg.intellect[a.species][1]++;
  }
}

const per = (a: number, b: number): string => (b > 0 ? (a / b).toFixed(2) : '−');
const pct = (a: number, b: number): string => (b > 0 ? `${((a / b) * 100).toFixed(1)}%` : '−');

export function printSight(agg: SightAgg): void {
  const t = agg.totals;
  const kinds = (v: Record<SeenKind, number>): string => SEEN_KINDS.map((k) => `${KIND[k]} ${v[k]}`).join('・');
  console.log('   [視覚（海の民は音と振動）]');
  console.log(`     新しく見えた：${kinds(t.seen)}（人の様子：売る荷 ${t.loads}・衣 ${t.clothes}）`);
  console.log(`     霧で見えなかった（のべ）：${kinds(t.hidden)}`);
  console.log(`     ぼんやり見えた ${t.unsure}（見誤った ${t.misread}）・近づいて間違いに気づいた ${t.corrected}・近寄って確かめた ${t.confirmed}`);
  for (const [s, label] of SPECIES) {
    const clear = t.looks[s] - t.mistLooks[s];
    console.log(
      `     ${label}：見回し ${t.looks[s]}・1回に受け取ったもの ${per(t.noticed[s], t.looks[s])}（薄い霧 ${per(t.noticed[s] - t.mistNoticed[s], clear)}・濃い霧 ${per(t.mistNoticed[s], t.mistLooks[s])}）・うち音や振動で ${pct(t.heard[s], t.noticed[s])}・1回に霧で隠れたもの ${per(t.obscured[s], t.looks[s])}・行き先が見えなかった ${t.aimsLost[s]}/${t.aims[s]}（${pct(t.aimsLost[s], t.aims[s])}）・終わりの知性 ${per(...agg.intellect[s])}`
    );
  }
  console.log(`     人間の母語ごと：${TONGUES.map(([k, l]) => `${l} 1回に ${per(t.tongueNoticed[k], t.tongueLooks[k])}・うち音や振動で ${pct(t.tongueHeard[k], t.tongueNoticed[k])}`).join('／')}`);
  console.log(`     判断：見えた所へ買い出しに出た ${t.fetchBySight}（買えた ${t.fetchBySightOk}）・見えた売り手を当てに集まり場へ行った ${t.marketBySight}・見えた人の集まりへ行き先を変えた ${t.crowdJoined}・見えている売り手から買った ${t.sellerSeen}（もっと安い売り手より先に選んだ ${t.sellerSwayed}）`);
  console.log(`       行き先が見えていて方角を見失わずに済んだ歩み ${t.strayAverted}・見えた衣や住まいが対策の思いつきを後押しした ${t.coverIdeas}`);
}
