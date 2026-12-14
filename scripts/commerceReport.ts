/**
 * 売り買い・施し・相続の実測（docs/necessities-commerce-spec-2026-12-11.md 2・7・9章）
 *
 * state.commerce の累計をシードをまたいで足し、終了時の富の集中度（ジニ係数）を数える。外から数えるだけ。
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import { type CommerceStats, PRICE_BINS, TRADE_KINDS, createCommerceStats, type TradeKind } from '../src/models/CommerceTypes';

const LABEL: Record<TradeKind, string> = { food: '食料', gloves: '手袋', tool: '道具', weapon: '武具', mistWater: '霧水', gear: '防護具' , materials: '材', rawShiohaku: '原石潮珀', mistMoss: '霧吸い苔', herbs: '薬草', reeds: 'アシ' };

export interface CommerceAgg {
  totals: CommerceStats;
  gini: number[];
  richMax: number;
  caravans: number;
  caravansArrived: number;
  bazaars: number;
  carriersAlive: number;
  venues: { crystallized: Record<string, number>; faded: Record<string, number>; organic: Record<string, number>; inVenue: Record<string, number>; alive: string[]; built: number };
}

export const createCommerceAgg = (): CommerceAgg => ({ totals: createCommerceStats(), gini: [], richMax: 0, caravans: 0, caravansArrived: 0, bazaars: 0, carriersAlive: 0, venues: { crystallized: {}, faded: {}, organic: {}, inVenue: {}, alive: [], built: 0 } });

function gini(values: number[]): number {
  const v = values.filter((x) => x >= 0).sort((a, b) => a - b);
  const n = v.length;
  const sum = v.reduce((s, x) => s + x, 0);
  if (n === 0 || sum <= 0) return 0;
  let acc = 0;
  v.forEach((x, i) => (acc += (2 * (i + 1) - n - 1) * x));
  return acc / (n * sum);
}

export function collectCommerce(agg: CommerceAgg, st: SimulationWorldState): void {
  const t = agg.totals;
  const c = st.commerce;
  for (const k of TRADE_KINDS) {
    t.trades[k] += c.trades[k];
    t.volume[k] += c.volume[k];
    t.coin[k] += c.coin[k];
    t.noSeller[k] += c.noSeller[k];
    t.priceGap[k] += c.priceGap[k];
    t.noMoney[k] += c.noMoney[k];
    const p = t.prices[k];
    const q = c.prices[k];
    p.n += q.n;
    p.sum += q.sum;
    p.sumSq += q.sumSq;
    p.min = Math.min(p.min, q.min);
    p.max = Math.max(p.max, q.max);
    q.bins.forEach((b, i) => (p.bins[i] += b));
  }
  for (const key of ['crossSpecies', 'foodOwn', 'foodFromParent', 'foodBought', 'foodCharity', 'charityGifts', 'foodUnmet', 'foodRotted', 'inheritances', 'inheritedCoin', 'vanishedCoin', 'larderPassed'] as const) {
    (t[key] as number) += c[key];
  }
  for (const key of Object.keys(c.carry) as (keyof typeof c.carry)[]) t.carry[key] += c.carry[key];
  agg.caravans += st.societyStats.caravansSent;
  agg.caravansArrived += st.societyStats.caravansArrived;
  agg.bazaars += st.societyStats.bazaars;
  agg.carriersAlive += st.agents.filter((a) => a.carrier).length;
  const vs = st.venues;
  const add = (to: Record<string, number>, from: Record<string, number>): void => {
    for (const [k, v] of Object.entries(from)) to[k] = (to[k] ?? 0) + v;
  };
  add(agg.venues.crystallized, vs.stats.crystallized);
  add(agg.venues.faded, vs.stats.faded);
  add(agg.venues.organic, vs.stats.organicActs);
  add(agg.venues.inVenue, vs.stats.venueActs);
  for (const v of vs.venues) agg.venues.alive.push(`${v.name}（tick${v.foundedTick}〜・利用${v.uses}${v.built ? '・建物' : ''}）`);
  agg.venues.built += vs.venues.filter((v) => v.built).length;
  const humans = st.agents.filter((a) => a.species === 'human');
  if (humans.length > 1) agg.gini.push(gini(humans.map((a) => a.wealth)));
  for (const a of humans) agg.richMax = Math.max(agg.richMax, a.wealth);
}

export function printCommerce(agg: CommerceAgg): void {
  const t = agg.totals;
  console.log('   [売り買い・施し・相続（市場と倉庫なし）]');
  for (const k of TRADE_KINDS) {
    const p = t.prices[k];
    if (t.trades[k] === 0 && t.noSeller[k] === 0) continue;
    const mean = p.n > 0 ? p.sum / p.n : 0;
    const sd = p.n > 1 ? Math.sqrt(Math.max(0, p.sumSq / p.n - mean * mean)) : 0;
    const edges = ['<' + PRICE_BINS[0], ...PRICE_BINS.slice(0, -1).map((b, i) => `${b}-${PRICE_BINS[i + 1]}`), '≥' + PRICE_BINS[PRICE_BINS.length - 1]];
    const bins = p.bins.map((b, i) => `${edges[i]}:${b}`).join(' ');
    console.log(
      `     ${LABEL[k]}: 成立 ${t.trades[k]}（量 ${t.volume[k].toFixed(0)}・塩貨 ${t.coin[k].toFixed(0)}）・値段 ${mean.toFixed(2)}±${sd.toFixed(2)}（${p.n > 0 ? p.min.toFixed(2) : '—'}〜${p.max.toFixed(2)}、最初の値段に対する比の分布 ${bins}）・不成立 売り手なし ${t.noSeller[k]}／値が合わず ${t.priceGap[k]}／払えず ${t.noMoney[k]}`
    );
  }
  const eaten = t.foodOwn + t.foodFromParent + t.foodBought + t.foodCharity;
  const pct = (v: number): string => (eaten > 0 ? `${((100 * v) / eaten).toFixed(0)}%` : '—');
  console.log(
    `     食料の入手：自分の蓄え ${pct(t.foodOwn)}・家族の蓄え ${pct(t.foodFromParent)}・買った ${pct(t.foodBought)}・施し ${pct(t.foodCharity)}（施し ${t.charityGifts}回）、どこからも食べられなかった ${t.foodUnmet}回、蓄えの傷み ${t.foodRotted.toFixed(0)}（食べた量 ${eaten.toFixed(0)}）、種族を越えた売り買い ${t.crossSpecies}`
  );
  const r = t.carry;
  console.log(
    `     運ぶこと：買い出し ${r.fetchTrips}回（買えた ${r.fetchOk}・売り手がいなかった ${r.fetchEmpty}、持ち帰った食料 ${r.fetchFood.toFixed(0)}、聞き伝えで先を知った ${r.sourceHeard}）・運び売り ${r.carryTrips}回（売れた ${r.carryOk}・売れず ${r.carryFail}、売れた量 ${r.carrySold.toFixed(0)}）・途中で終えた ${r.tripsAbandoned}、歩いた距離 ${(r.tripMeters / 1000).toFixed(0)}km・体力の費え ${r.tripEnergy.toFixed(0)}`
  );
  console.log(
    `     結晶化：運ぶ担い手 ${r.carriersBorn}人（終了時 ${agg.carriersAlive}人）・隊商 ${agg.caravans}（担い手から ${r.patternCaravans}・協定から ${r.pactCaravans}、着いた ${agg.caravansArrived}）・足の街道 ${r.footRoads}（街道を通った道中 ${r.roadTrips}）・市 ${agg.bazaars}。` +
      `市の発火の内訳（領域の見直し ${r.bazaarReviews}回）：買い手が3人未満 ${r.bazaarFewBuyers}・開く人がいない ${r.bazaarNoOpener}・開いた ${r.bazaarOpened}（買い手の平均 ${(r.bazaarBuyersSum / Math.max(1, r.bazaarReviews)).toFixed(1)}人）`
  );
  const V = agg.venues;
  const KL: Record<string, string> = { workshop: '工房', tavern: '酒場', clinic: '診療所', market: '市', shrine: '祈りの場', bellpost: '詰所' };
  const kinds = Object.keys(KL);
  console.log(
    `     施設の結晶化（種類：結晶化/消えた・施設なしの営み/施設での営み）：${kinds.map((k) => `${KL[k]} ${V.crystallized[k] ?? 0}/${V.faded[k] ?? 0}・${V.organic[k] ?? 0}/${V.inVenue[k] ?? 0}`).join('、')}。終了時に残る施設 ${V.alive.length}（建物 ${V.built}）${V.alive.length > 0 ? '：' + V.alive.slice(0, 8).join('・') : ''}`
  );
  const g = agg.gini.length > 0 ? agg.gini.reduce((s, x) => s + x, 0) / agg.gini.length : 0;
  console.log(
    `     貨幣相続：相続 ${t.inheritances}件・移転 ${t.inheritedCoin.toFixed(0)}塩貨・子がいなくて消えた ${t.vanishedCoin.toFixed(0)}塩貨・蓄えが子へ渡った ${t.larderPassed}件、終了時の富のジニ係数 平均 ${g.toFixed(2)}・最大の富 ${agg.richMax.toFixed(0)}`
  );
}
