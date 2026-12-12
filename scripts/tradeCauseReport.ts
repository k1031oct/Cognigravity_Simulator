/**
 * 取引の内訳・相手の広がり・協定の交渉の引き金の測定（docs/fix-plan-2-2026-12-12.md 1章）
 *
 * 外から数えるだけで、世界の内側の判断には使わない。
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import { DEAL_DISTANCES, DEAL_WAYS, createTradeTrace, type DealWay, type TradeTrace, type TriggerTally } from '../src/models/TradeTraceTypes';

const WAY: Record<DealWay, string> = {
  seenFirst: '近くで、見えている売り手をもっと安い売り手より先に選んだ',
  seen: '近くで、見えている売り手（いちばん安い）',
  unseen: '近くで、見えていない売り手',
  fetchOwn: '買い出しの先で（前に買えた覚え）',
  fetchHeard: '買い出しの先で（聞き伝え）',
  fetchSeen: '買い出しの先で（見えた所）',
  carried: '運び売りに来た人から',
  bulk: '隊商・依頼のまとめ買い',
};

export interface TradeCauseAgg {
  totals: TradeTrace;
  peopleTicks: number;
}
export const createTradeCauseAgg = (): TradeCauseAgg => ({ totals: createTradeTrace(), peopleTicks: 0 });

function add(to: unknown, from: unknown): void {
  const t = to as Record<string, unknown>;
  for (const [k, v] of Object.entries(from as Record<string, unknown>)) {
    if (typeof v === 'number') t[k] = (t[k] as number) + v;
    else add(t[k], v);
  }
}

/** 走行中（500tickごと）：人間の延べ人数の標本（1人あたりの取引の数に使う） */
export function sampleTradeCauses(agg: TradeCauseAgg, st: SimulationWorldState): void {
  agg.peopleTicks += st.agents.filter((a) => a.species === 'human').length * 500;
}
export function collectTradeCauses(agg: TradeCauseAgg, st: SimulationWorldState): void {
  add(agg.totals, st.commerce.trace);
}

const pct = (a: number, b: number): string => (b > 0 ? `${((100 * a) / b).toFixed(1)}%` : '—');
const per = (a: number, b: number, d = 1): string => (b > 0 ? (a / b).toFixed(d) : '—');

function printTrigger(label: string, t: TriggerTally, need: string): void {
  console.log(
    `     ${label} ${t.seen}：条件ごとに満たした数 成った売り買い ${t.ok}（${pct(t.ok, t.seen)}）・妨害の反復 ${t.obstructed}（${pct(t.obstructed, t.seen)}）・近ごろの妨害 ${t.recent}（${pct(t.recent, t.seen)}）・` +
      `重荷 ${t.stress}（${pct(t.stress, t.seen)}）・損 ${t.loss}（${pct(t.loss, t.seen)}）〔${need}〕`
  );
  console.log(`       すべて満たした ${t.all}（売り買いの数だけが足りなかった ${t.onlyOkShort}）：既に協定がある ${t.hasPact}・持ちかけたばかり ${t.cooling}・持ちかける人がいない ${t.noOne}・交渉に出た ${t.went}`);
}

export function printTradeCauses(agg: TradeCauseAgg): void {
  const t = agg.totals;
  const ws = DEAL_WAYS.map((w) => t.ways[w]);
  const sum = (f: (w: (typeof ws)[number]) => number): number => ws.reduce((s, w) => s + f(w), 0);
  const all = sum((w) => w.deals);
  console.log('   [取引の切り分け：相手の選び方・広がり・協定の引き金]');
  console.log(`     成った取引 ${all}（人間1人の1,000tickあたり ${per(all * 1000, agg.peopleTicks)}）。住まいの距離の平均 ${per(sum((w) => w.meters), all, 0)}m・領域を越えた取引 ${sum((w) => w.cross)}（${pct(sum((w) => w.cross), all)}）・どちらかが領域に住んでいない ${sum((w) => w.noLand)}・初めての相手 ${sum((w) => w.fresh)}（${pct(sum((w) => w.fresh), all)}）`);
  for (const k of DEAL_WAYS) {
    const w = t.ways[k];
    console.log(`       ${WAY[k]} ${w.deals}（${pct(w.deals, all)}）：塩貨 ${w.coin.toFixed(0)}・住まいの距離 ${per(w.meters, w.deals, 0)}m・領域を越えた ${w.cross}（${pct(w.cross, w.deals)}）・初めての相手 ${pct(w.fresh, w.deals)}`);
  }
  const edge = ['0', ...DEAL_DISTANCES.map(String)];
  console.log(`     住まいの距離ごとの取引：${t.distance.map((n, i) => `${edge[i]}m〜 ${n}（${pct(n, all)}）`).join('・')}`);
  const people = t.partners[1];
  const pairs = t.partners.reduce((s, n) => s + n, 0);
  console.log(`     取引をしたことのある人 ${people}・1人の一生の相手の数 平均 ${per(pairs, people)}。相手が2人以上 ${pct(t.partners[2], people)}・5人以上 ${pct(t.partners[5], people)}・10人以上 ${pct(t.partners[10], people)}・20人以上 ${pct(t.partners[20], people)}`);
  console.log(`     協定の交渉の見直し（1生活日ごと、のべ）：領域に住んでいない人 ${t.homeless}・塩貨が1に満たない人 ${t.broke}`);
  printTrigger('人の覚え（相手の領域ごと）', t.person, '売り買い3・妨害2・近ごろ0.5・重荷0.4・損1');
  printTrigger('領域の住人を合わせた覚え', t.territory, '売り買い8・妨害3・近ごろ0.5・重荷は見ない・損1');
}
