/**
 * 食料の分配の摩擦の実測（市場と倉庫のない経済で、余りがどこにあり、なぜ食べたい人に届かないか）
 *
 * 使い方: tsx scripts/foodFrictionReport.ts [シード数] [Tick数]（既定 4×3000）
 * 外から数えるだけ。1生活日ごとに標本を取る。
 */
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../src/repositories/SimulationHistoryRepository';
import { sellable, tradeReach, foodHeld } from '../src/engine/Trade';
import { gestationRate, personalDailyFoodNeed, APPETITE_SATIETY, STARVING_SATIETY } from '../src/engine/PopulationCarryingCapacity';
import { purchasedFoodShare } from '../src/engine/FoodMarket';
import { isInGathering } from '../src/engine/InformationSituations';
import { gatherPlace, isAt } from '../src/engine/Venues';
import { FOOD_DAY_TICKS } from '../src/data/ecologyAndIndustries';
import { FOOD_JOBS } from '../src/engine/JobAssignment';
import type { SimulationWorldState } from '../src/models/WorldState';
import type { WorldAgent } from '../src/models/WorldAgent';
import { lifeBeats } from '../src/data/timeScale';
import { stepBeat } from './timescale/clock';

declare const process: { argv: string[] };
const ALL = [1000, 1148, 1296, 1333, 1703, 2026, 4242, 7, 4446];
const n = Math.max(1, Math.min(ALL.length, Number(process.argv[2] ?? 4)));
const ticks = Math.max(100, Number(process.argv[3] ?? 3000));

interface Acc {
  [k: string]: number;
}
const acc: Acc = {};
const add = (k: string, v: number): void => {
  acc[k] = (acc[k] ?? 0) + v;
};
const pct = (a: number, b: number): string => `${Math.round((100 * a) / Math.max(1e-9, b))}%`;
const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[s.length >> 1] : 0;
};

function sample(st: SimulationWorldState): void {
  const humans = st.agents.filter((a) => a.species === 'human');
  if (humans.length === 0) return;
  const r = tradeReach(st);
  const sellers = humans.filter((a) => sellable(a, 'food') > 0.05);
  add('samples', 1);
  add('humans', humans.length);
  add('sellers', sellers.length);
  let held = 0;
  let surplus = 0;
  let hoard = 0;
  const prices: number[] = [];
  for (const a of humans) {
    const need = personalDailyFoodNeed(a);
    const f = foodHeld(a);
    held += f / need;
    surplus += sellable(a, 'food') / need;
    if (f > 3 * need) hoard += f / need;
    prices.push(a.priceSeen.food);
    const child = purchasedFoodShare(st, a) === 0;
    add(child ? 'childN' : 'adultN', 1);
    if (a.satiety < STARVING_SATIETY) add(child ? 'childStarve' : 'adultStarve', 1);
    if (a.satiety < APPETITE_SATIETY) {
      add('hungry', 1);
      const near = sellers.some((s) => s !== a && Math.hypot(s.x - a.x, s.y - a.y) <= r);
      if (near) add('hungryNearSeller', 1);
      if (sellers.some((s) => s !== a && Math.hypot(s.x - a.x, s.y - a.y) <= r * 3)) add('hungryWithin3', 1);
    }
    if (isAt(st, a, gatherPlace(st, a))) add('atPlace', 1);
    if (isInGathering(st, a)) add('inGathering', 1);
  }
  add('heldDays', held);
  const byId = new Map(st.agents.map((a) => [a.id, a]));
  for (const a of humans) {
    if (a.sex !== 'female' || !a.isFertile) continue;
    add('fw', 1);
    const p = a.partnerId !== null ? byId.get(a.partnerId) : undefined;
    if (!p) {
      if (a.cooldown > 0) add('fwCool', 1);
      if (a.satiety < 60) add('fwSingleHungry', 1);
      if (a.w[3] <= 0) add('fwW4', 1);
      const man = humans.some((o) => o.sex === 'male' && o.partnerId === null && o.isFertile && Math.hypot(o.x - a.x, o.y - a.y) < 0.085);
      if (man) add('fwManNear', 1);
      continue;
    }
    add('fwPartner', 1);
    if (a.gestationTimer > 0) {
      add('fwPregnant', 1);
      if (gestationRate(st, a, p) === 0) add('fwStalled', 1);
      continue;
    }
    if (Math.hypot(a.x - p.x, a.y - p.y) >= 0.085) {
      add('fwApart', 1);
      continue;
    }
    if (a.satiety < 60) add('fwHungry', 1);
    else if (gestationRate(st, a, p) === 0) add('fwPoor', 1);
    else add('fwCan', 1);
  }
  let need = 0;
  let foodJobs = 0;
  let jobs = 0;
  for (const a of humans) {
    need += personalDailyFoodNeed(a);
    if (a.job) {
      jobs++;
      if (FOOD_JOBS.has(a.job)) foodJobs++;
    }
  }
  add('inflowRatio', st.foodInflowDaily / Math.max(1e-9, need));
  add('foodJobShare', foodJobs / Math.max(1, jobs));
  add('surplusDays', surplus);
  add('hoardDays', hoard);
  const med = median(prices);
  const mean = prices.reduce((x, y) => x + y, 0) / prices.length;
  const sd = Math.sqrt(prices.reduce((x, y) => x + (y - mean) ** 2, 0) / prices.length);
  add('priceMed', med);
  add('priceCv', sd / Math.max(1e-9, mean));
  const spread = median(prices.map((p) => Math.abs(Math.log(p / med))));
  add('priceSpread', spread);
}

const peaks: string[] = [];
let humanTicks = 0;
const t0 = Date.now();
for (const seed of ALL.slice(0, n)) {
  const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
  let peak = 0;
  let first = -1;
  let min = Infinity;
  for (let t = 0; t < ticks; t++) {
    stepBeat(engine);
    const st = engine.getState();
    const h = st.agents.reduce((x, a) => x + (a.species === 'human' ? 1 : 0), 0);
    peak = Math.max(peak, h);
    humanTicks += h;
    let needNow = 0;
    for (const a of st.agents) if (a.species === 'human') needNow += personalDailyFoodNeed(a);
    add('needUnits', needNow / FOOD_DAY_TICKS);
    add('inflowUnits', st.foodInflowDaily / FOOD_DAY_TICKS);
    if (h > 0 && first < 0) first = st.tick;
    if (first >= 0 && st.tick >= first + lifeBeats(400)) min = Math.min(min, h);
    if (st.tick % FOOD_DAY_TICKS === 0) sample(st);
  }
  const st = engine.getState();
  const c = st.commerce;
  add('noSeller', c.noSeller.food);
  add('priceGap', c.priceGap.food);
  add('noMoney', c.noMoney.food);
  add('trades', c.trades.food);
  add('unmet', c.foodUnmet);
  add('rotted', c.foodRotted);
  add('eatOwn', c.foodOwn);
  add('eatKin', c.foodFromParent);
  add('eatBought', c.foodBought);
  add('eatCharity', c.foodCharity);
  add('ledgerOk', c.ledger.stats.ok);
  add('ledgerComm', c.ledger.stats.comm);
  add('ledgerComp', c.ledger.stats.competition);
  add('talks', st.infoStats.gatheringTalks);
  add('fetch', c.carry.fetchTrips);
  add('mSell', c.carry.marketSellerTrips ?? 0);
  add('mBuy', c.carry.marketBuyerTrips ?? 0);
  add('mSold', c.carry.marketSold ?? 0);
  add('haggles', c.carry.haggles ?? 0);
  add('other', c.carry.otherSeller ?? 0);
  add('childBought', c.carry.childBought ?? 0);
  const v = st.venues;
  add('venuesAlive', v.venues.length);
  peaks.push(`${seed}: ピーク${peak}・最小${Number.isFinite(min) ? min : 0}・終了${st.agents.filter((a: WorldAgent) => a.species === 'human').length}`);
}
const S = acc.samples || 1;
const eaten = acc.eatOwn + acc.eatKin + acc.eatBought + acc.eatCharity;
console.log(`[食料の分配の摩擦] ${n}シード×${ticks}Tick（${((Date.now() - t0) / 1000).toFixed(0)}秒）`);
console.log(`  人間: 平均 ${(humanTicks / (n * ticks)).toFixed(1)}、${peaks.join('、')}`);
console.log(`  飢え（15未満）: 大人 ${pct(acc.adultStarve, acc.adultN)}・子ども ${pct(acc.childStarve ?? 0, acc.childN ?? 1)}（子どもの標本 ${acc.childN ?? 0}）`);
console.log(`  不成立: 売り手なし ${acc.noSeller}・値が合わず ${acc.priceGap}・払えず ${acc.noMoney}、成立 ${acc.trades}、どこからも食べられず ${acc.unmet}`);
console.log(`  食べた量の内訳: 自分 ${pct(acc.eatOwn, eaten)}・家族 ${pct(acc.eatKin, eaten)}・買った ${pct(acc.eatBought, eaten)}・施し ${pct(acc.eatCharity, eaten)}、傷んだ量 ${acc.rotted.toFixed(0)}（食べた量の ${pct(acc.rotted, eaten)}）`);
console.log(`  蓄え（1人あたり日数）: 平均 ${(acc.heldDays / acc.humans).toFixed(2)}・売りに出せる余り ${(acc.surplusDays / acc.humans).toFixed(2)}、3日分を超えて抱える人の蓄えが全体の ${pct(acc.hoardDays, acc.heldDays)}、売り手の割合 ${pct(acc.sellers, acc.humans)}`);
console.log(`  空腹の人のうち 2km以内に売り手がいる ${pct(acc.hungryNearSeller ?? 0, acc.hungry ?? 1)}・6km以内 ${pct(acc.hungryWithin3 ?? 0, acc.hungry ?? 1)}`);
console.log(`  値段の覚え: 中央 ${(acc.priceMed / S).toFixed(2)}・人どうしのばらつき（変動係数）${(acc.priceCv / S).toFixed(2)}・中央からの対数のずれ ${(acc.priceSpread / S).toFixed(2)}`);
console.log(`  集まり: 集まり場にいる ${pct(acc.atPlace ?? 0, acc.humans)}・人の輪の中 ${pct(acc.inGathering ?? 0, acc.humans)}、集まりの会話 ${acc.talks}、終了時の施設 ${acc.venuesAlive}`);
console.log(`  言葉: 取引記録 成った ${acc.ledgerOk}・言葉の失敗 ${acc.ledgerComm}（成った＋言葉の失敗のうち ${pct(acc.ledgerComm, acc.ledgerOk + acc.ledgerComm)}）・値の競争負け ${acc.ledgerComp}`);
console.log(`  集まり場へ: 売り手 ${acc.mSell}回（売れた量 ${(acc.mSold ?? 0).toFixed(0)}）・買い手 ${acc.mBuy}回、値切りで成った ${acc.haggles}、言葉の通じるほかの売り手から ${acc.other}、親が子に買った量 ${(acc.childBought ?? 0).toFixed(0)}`);
console.log(`  生産: 1日の納品÷1日の必要 ${(acc.inflowRatio / S).toFixed(2)}・職のある人のうち食料の職 ${Math.round((100 * acc.foodJobShare) / S)}%`);
console.log(`  子を持てる女性 ${acc.fw}（標本）: 伴侶あり ${pct(acc.fwPartner ?? 0, acc.fw)}・身ごもっている ${pct(acc.fwPregnant ?? 0, acc.fw)}（胎が育たない ${pct(acc.fwStalled ?? 0, acc.fwPregnant ?? 1)}）・伴侶と離れている ${pct(acc.fwApart ?? 0, acc.fw)}・食料値60未満 ${pct(acc.fwHungry ?? 0, acc.fw)}・懐の見込み不足 ${pct(acc.fwPoor ?? 0, acc.fw)}・身ごもれる ${pct(acc.fwCan ?? 0, acc.fw)}`);
console.log(`    伴侶なしの女性のうち（女性全体比）: 食料値60未満 ${pct(acc.fwSingleHungry ?? 0, acc.fw)}・W4≦0 ${pct(acc.fwW4 ?? 0, acc.fw)}・休み中 ${pct(acc.fwCool ?? 0, acc.fw)}・近く（約500m）に独りの男性 ${pct(acc.fwManNear ?? 0, acc.fw)}`);
console.log(`  量の釣り合い（1日分の必要を1として）: 納品 ${(acc.inflowUnits / acc.needUnits).toFixed(2)}・食べた ${(eaten / acc.needUnits).toFixed(2)}・傷んだ ${(acc.rotted / acc.needUnits).toFixed(2)}`);
