/**
 * 取引記録と経済不戦協定の実測（docs/necessities-commerce-spec-2026-12-11.md 6章）
 *
 * 取引記録の内訳（成った・競争の負け・妨害・言葉の失敗、妨害の種類）、販売ストレス、交渉の試み・受諾・拒否の理由、
 * 協定の成立・存続・違反・破棄・成功の学び、協定前後の妨害率、関係値だけで交易の協定に届いたものがないことを、シードをまたいで数える。
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import { createLedgerState, OBSTRUCTION_LABELS, type LedgerStats, type ObstructionKind } from '../src/models/LedgerTypes';
import { stressNow } from '../src/engine/TradeLedger';

export interface LedgerAgg {
  totals: LedgerStats;
  perSeedRecords: number[];
  alive: number;
  pre: number[];
  post: number[];
  stressSum: number;
  stressN: number;
  maxRelation: number;
  carryExcluded: number;
}

export const createLedgerAgg = (): LedgerAgg => ({
  totals: createLedgerState().stats,
  perSeedRecords: [],
  alive: 0,
  pre: [],
  post: [],
  stressSum: 0,
  stressN: 0,
  maxRelation: -1,
  carryExcluded: 0,
});

/** 走行中の標本：統治のある領域どうしの関係値の最大 */
export function sampleLedger(agg: LedgerAgg, st: SimulationWorldState): void {
  for (const r of st.relations) agg.maxRelation = Math.max(agg.maxRelation, r.value);
}

export function collectLedger(agg: LedgerAgg, st: SimulationWorldState): void {
  const L = st.commerce.ledger;
  const t = agg.totals as unknown as Record<string, number | Record<string, number>>;
  const c = L.stats as unknown as Record<string, number | Record<string, number>>;
  for (const k of Object.keys(c)) {
    const v = c[k];
    if (typeof v === 'number') (t[k] as number) += v;
    else for (const kk of Object.keys(v)) (t[k] as Record<string, number>)[kk] += v[kk];
  }
  agg.perSeedRecords.push(L.stats.records);
  for (const p of L.pacts) {
    if (p.broken === null) agg.alive++;
    if (p.postRate !== null) {
      agg.pre.push(p.preRate);
      agg.post.push(p.postRate);
    }
  }
  for (const a of st.agents) {
    for (const e of a.ledger) {
      agg.stressSum += stressNow(e, st.tick);
      agg.stressN++;
    }
  }
  agg.carryExcluded += st.commerce.carry.carryExcluded;
}

export function printLedger(agg: LedgerAgg, seeds: number): void {
  const t = agg.totals;
  const obs = (Object.keys(OBSTRUCTION_LABELS) as ObstructionKind[]).map((k) => `${OBSTRUCTION_LABELS[k]} ${t.byObstruction[k]}`).join('・');
  const recs = [...agg.perSeedRecords].sort((a, b) => a - b);
  const mean = (xs: number[]): string => (xs.length > 0 ? ((100 * xs.reduce((a, b) => a + b, 0)) / xs.length).toFixed(1) : '—');
  console.log('   [取引記録と経済不戦協定]');
  console.log(
    `     取引記録 ${t.records}（1シードあたり ${recs[0] ?? 0}〜${recs[recs.length - 1] ?? 0}）：成った ${t.ok}・競争の負け ${t.competition}（値が合わず ${t.competitionPrice}・売れ残り ${t.competitionDemand}）・妨害 ${t.obstruction}・言葉の失敗 ${t.comm}。` +
      `妨害の内訳 ${obs}（運び売りの締め出し ${agg.carryExcluded}）`
  );
  console.log(
    `     販売ストレス 覚えの平均 ${(agg.stressSum / Math.max(1, agg.stressN)).toFixed(3)}（${agg.stressN}件）、台帳の継承 ${t.inherited}。` +
      `交渉 ${t.negotiations}（治める人から ${t.negotiatedByRuler}・言葉の取り持ち ${t.mediatedNegotiations}）・受諾 ${t.accepted}・拒否 ${t.negotiations - t.accepted}（戦 ${t.rejected.war}・利益なし ${t.rejected.benefit}・言葉 ${t.rejected.language}・不信 ${t.rejected.distrust}）`
  );
  console.log(
    `     経済不戦協定 成立 ${t.pactsFormed}（1シードあたり ${(t.pactsFormed / Math.max(1, seeds)).toFixed(1)}）・終了時に存続 ${agg.alive}・違反 ${t.violations}・破棄 ${t.pactsBroken}・成功の学び ${t.learned}。` +
      `協定の二つの領域の間の妨害率 協定前 ${mean(agg.pre)}% → 協定後 ${mean(agg.post)}%（評価した協定 ${agg.post.length}）。統治のある領域どうしの関係値の最大 ${agg.maxRelation.toFixed(3)}（関係値だけで交易の協定に移る道はない）`
  );
}
