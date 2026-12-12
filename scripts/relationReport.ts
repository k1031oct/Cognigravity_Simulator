/**
 * 関係値の正の入口と W の非対称な関係の実測（docs/necessities-commerce-spec-2026-12-11.md 4章）
 *
 * 関係値の内訳（会話・記録、正負）、W の分布の広がり（軸ごとの標準偏差）、人間どうしの近似率 S の分布を、
 * シードをまたいで外から数える。
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import { createRelationStats, type RelationStats } from '../src/models/RelationTypes';
import { calcAffinity } from '../src/utils/math';

export interface RelationAgg {
  totals: RelationStats;
  wSd: number[][];
  sSamples: number[];
  contactsHeld: number;
  humans: number;
}

export const createRelationAgg = (): RelationAgg => ({ totals: createRelationStats(), wSd: [], sSamples: [], contactsHeld: 0, humans: 0 });

export function collectRelations(agg: RelationAgg, st: SimulationWorldState): void {
  const t = agg.totals as unknown as Record<string, number>;
  const c = st.relationStats as unknown as Record<string, number>;
  for (const k of Object.keys(c)) t[k] += c[k];
  const hs = st.agents.filter((a) => a.species === 'human');
  if (hs.length < 2) return;
  agg.wSd.push(
    [0, 1, 2, 3].map((k) => {
      const m = hs.reduce((s, a) => s + a.w[k], 0) / hs.length;
      return Math.sqrt(hs.reduce((s, a) => s + (a.w[k] - m) ** 2, 0) / hs.length);
    })
  );
  for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j += 3) agg.sSamples.push(calcAffinity(hs[i].w, hs[j].w));
  agg.contactsHeld += hs.reduce((s, a) => s + a.contacts.length, 0);
  agg.humans += hs.length;
}

export function printRelations(agg: RelationAgg): void {
  const t = agg.totals;
  const sd = [0, 1, 2, 3].map((k) => (agg.wSd.length > 0 ? agg.wSd.reduce((s, v) => s + v[k], 0) / agg.wSd.length : 0));
  const s = [...agg.sSamples].sort((a, b) => a - b);
  const q = (p: number): string => (s.length > 0 ? s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(3) : '—');
  const mean = s.length > 0 ? s.reduce((a, b) => a + b, 0) / s.length : 0;
  const contacts = t.talk + t.record;
  console.log('   [関係値の正の入口と W の非対称な関係]');
  console.log(
    `     受け取った接触 ${contacts}（会話 ${t.talk}・記録 ${t.record}、亡くなった送り手から ${t.fromDead}）・正 ${t.positive}／負 ${t.negative}（正の割合 ${((100 * t.positive) / Math.max(1, contacts)).toFixed(0)}%）、` +
      `関係への寄与 会話 +${t.talkGain.toFixed(0)}／−${t.talkLoss.toFixed(0)}・記録 +${t.recordGain.toFixed(1)}／−${t.recordLoss.toFixed(1)}、器から押し出された ${t.evicted}・薄れて消えた ${t.faded}、終了時の1人あたりの記憶 ${(agg.contactsHeld / Math.max(1, agg.humans)).toFixed(1)}人分`
  );
  console.log(
    `     W の寄り 近づいた ${t.wToward.toFixed(1)}・離れた ${t.wAway.toFixed(1)}、領域どうしの関係へ下から 上げ ${t.territoryUp.toFixed(2)}・下げ ${t.territoryDown.toFixed(2)}。` +
      `終了時の人間の W の標準偏差 ${sd.map((v, i) => `w${i + 1} ${v.toFixed(2)}`).join('・')}、人間どうしの近似率 S 平均 ${mean.toFixed(3)}（10% ${q(0.1)}・中央 ${q(0.5)}・90% ${q(0.9)}、0.98超 ${((100 * s.filter((x) => x > 0.98).length) / Math.max(1, s.length)).toFixed(0)}%）`
  );
}
