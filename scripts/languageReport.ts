/**
 * 三言語の実測（docs/necessities-commerce-spec-2026-12-11.md 5章）
 *
 * 母語別人口、統治のある領域の母語構成（住人の母語を後から数える。言語圏を置かない）、言語間の理解度（素＋学習）、
 * 学習バイリンガル・トリリンガル、通訳・外交官的役割、翻訳記録を、シードをまたいで外から数える。
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import { createLanguageStats, LANG_SHORT, understanding, type LangId, type LanguageStats } from '../src/models/LanguageTypes';

export interface LanguageAgg {
  totals: LanguageStats;
  /** 標本ごとの人間の母語の人数（山寄り・独自・海寄り） */
  tongueSamples: number[];
  /** 統治のある領域で、住人の母語がいちばん多い言語ごとの領域（シード×領域 id を一度ずつ） */
  majority: Record<number, Set<string>>;
  /** 終了時の、母語ごとの人間の各言語の理解の合計と人数 */
  matrix: number[][];
  matrixN: number[];
  bilingualNow: number;
  trilingualNow: number;
  interpretersNow: number;
  diplomatsNow: number;
  humansNow: number;
}

export const createLanguageAgg = (): LanguageAgg => ({
  totals: createLanguageStats(),
  tongueSamples: [0, 0, 0, 0, 0],
  majority: { 1: new Set(), 2: new Set(), 3: new Set() },
  matrix: [0, 1, 2, 3, 4].map(() => [0, 0, 0, 0, 0]),
  matrixN: [0, 0, 0, 0, 0],
  bilingualNow: 0,
  trilingualNow: 0,
  interpretersNow: 0,
  diplomatsNow: 0,
  humansNow: 0,
});

/** 走行中の標本（500tick ごと） */
export function sampleLanguages(agg: LanguageAgg, st: SimulationWorldState, seed: number): void {
  const byTerritory = new Map<number, number[]>();
  for (const a of st.agents) {
    if (a.species !== 'human') continue;
    agg.tongueSamples[a.tongue]++;
    if (a.territoryId === null) continue;
    let c = byTerritory.get(a.territoryId);
    if (!c) byTerritory.set(a.territoryId, (c = [0, 0, 0, 0, 0]));
    c[a.tongue]++;
  }
  for (const t of st.territories) {
    if (!t.government) continue;
    const c = byTerritory.get(t.id);
    if (!c) continue;
    let best = 1;
    for (const l of [2, 3]) if (c[l] > c[best]) best = l;
    if (c[best] > 0) agg.majority[best].add(`${seed}:${t.id}`);
  }
}

/** 終了時の集計 */
export function collectLanguages(agg: LanguageAgg, st: SimulationWorldState): void {
  const t = agg.totals as unknown as Record<string, number | number[]>;
  const c = st.languages as unknown as Record<string, number | number[]>;
  for (const k of Object.keys(c)) {
    const v = c[k];
    if (Array.isArray(v)) (t[k] as number[]).forEach((_, i, arr) => (arr[i] += v[i]));
    else (t[k] as number) += v;
  }
  for (const a of st.agents) {
    if (a.species !== 'human') continue;
    agg.humansNow++;
    if (a.langPeak >= 1) agg.bilingualNow++;
    if (a.langPeak >= 2) agg.trilingualNow++;
    if (a.interpreter) agg.interpretersNow++;
    if (a.diplomat) agg.diplomatsNow++;
    agg.matrixN[a.tongue]++;
    for (let l = 0; l < 5; l++) agg.matrix[a.tongue][l] += understanding(a, l as LangId);
  }
}

export function printLanguages(agg: LanguageAgg): void {
  const t = agg.totals;
  const ts = agg.tongueSamples;
  const tsum = Math.max(1, ts[1] + ts[2] + ts[3]);
  console.log('   [三言語：母語・理解・学習・仲介・翻訳]');
  console.log(
    `     母語別の出生 山寄り ${t.births[1]}・独自 ${t.births[2]}・海寄り ${t.births[3]}（両親のどちらとも違う母語 ${t.shiftedBirths}）、` +
      `標本の人口の割合 山寄り ${((100 * ts[1]) / tsum).toFixed(0)}%・独自 ${((100 * ts[2]) / tsum).toFixed(0)}%・海寄り ${((100 * ts[3]) / tsum).toFixed(0)}%。` +
      `統治のある領域の母語の最多（累計） 山寄り ${agg.majority[1].size}・独自 ${agg.majority[2].size}・海寄り ${agg.majority[3].size}`
  );
  const row = (m: number): string =>
    agg.matrixN[m] > 0 ? [0, 1, 2, 3, 4].map((l) => `${LANG_SHORT[l as LangId]} ${(agg.matrix[m][l] / agg.matrixN[m]).toFixed(2)}`).join('・') : '—';
  console.log(`     終了時の言語間の理解（母語ごとの平均。素＋学習）：山寄り母語 ${row(1)}／独自母語 ${row(2)}／海寄り母語 ${row(3)}`);
  console.log(
    `     会話 隔たりのある言葉が通じた ${t.talkForeign}・言葉で取れなかった ${t.talkLost}（仲介で伝わった ${t.mediatedTalk}）、売り買いの交渉 通じた ${t.tradeForeignOk}・通じなかった ${t.tradeCommFail}（仲介 ${t.mediatedTrade}）、` +
      `記録 違う言葉の記録を読めた ${t.recordForeignRead}・読めなかった ${t.recordForeignLost}・翻訳記録 ${t.translatedRecords}`
  );
  console.log(
    `     学習：実用水準に達した ${t.practicalReached}回、学習バイリンガル ${t.bilingualPeople}人・トリリンガル ${t.trilingualPeople}人（終了時の人間 ${agg.humansNow}人のうち ${agg.bilingualNow}・${agg.trilingualNow}）、` +
      `通訳 ${t.interpreters}人・外交官的役割 ${t.diplomats}人（終了時 ${agg.interpretersNow}・${agg.diplomatsNow}）`
  );
}
