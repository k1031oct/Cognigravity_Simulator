/**
 * 個体同士の売り買いと施し（docs/necessities-commerce-spec-2026-12-11.md 2章）
 *
 * 最初から置かれた市場と倉庫はない。物は作った人・買った人が自分の蓄え（agent.larder）に持つ。
 *  - 値段：売り手は自分の覚えている値段（priceSeen）に手持ちの多さを掛けて言い値を出し、
 *    買い手は自分の覚えに差し迫り（空腹・欲しさ）を掛けて付け値を出す。付け値が言い値に届けば、その間で売り買いが成る。
 *    成った値段は二人の覚えを動かし、届かなければ買い手は「もっと高いものだ」と覚え直す。売れ残った売り手は言い値を下げる
 *  - 相手：買い手の近く（TRADE_REACH）にいて、その品を余らせている人の中で言い値のいちばん安い人
 *  - 施し：払えずに食べられない人には、売り手が払えなかった分の半分を分ける
 * 世界の内側に市場価格は持たない。数えるのは外からの累計（state.commerce）だけ。乱数は使わない。
 */

import { tradeUnderstood } from './Languages';
import { crossDealBlocked, recordTrade } from './TradeLedger';
import { notePlayerSale } from './PlayerCharacters';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { WarehouseInventory } from '../models/EcosystemGrid';
import { preservedFoodTotal, rawFoodTotal, takeFood } from '../models/EcosystemGrid';
import { FOOD_ITEMS } from '../data/foodItems';
import { FIRST_PRICES, notePrice, type GoodKind, type TradeKind } from '../models/CommerceTypes';
import { isSocialBeing, noteTrade } from '../models/SpeciesSociety';
import { metersToNorm } from '../data/worldScale';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { clamp } from '../utils/math';
import { nearbyAgents } from './InformationPropagation';
import { noteActivity } from './Venues';
import { personalDailyFoodNeed } from './PopulationCarryingCapacity';

/** 売り買いの相手を探す範囲（m）。声と足の届く、暮らしの範囲 */
export const TRADE_REACH_M = 2000;
/** 売り手が自分のために残しておく食料（自分の1日分の何倍か） */
export const FOOD_RESERVE_DAYS = 0.5;
/** 覚えた値段が、成った値段へ寄る速さ／合わなかった言い値へ寄る速さ */
const LEARN_DEAL = 0.3;
const LEARN_GAP = 0.15;
/** 売れ残った売り手が1日ごとに言い値を下げる割合 */
const UNSOLD_DROP = 0.95;
/** その日のうちに売り切れた売り手が1日ごとに言い値を上げる割合（成った値段は自分の言い値なので、覚えは売れ残りと売り切れでだけ動く） */
const SOLD_OUT_RISE = 1.03;
/** 払えなかった分のうち、売り手が施しで分ける割合 */
export const CHARITY_SHARE = 0.5;

export const tradeReach = (state: SimulationWorldState): number => metersToNorm(state.scale, TRADE_REACH_M);

export const foodHeld = (a: WorldAgent): number => rawFoodTotal(a.larder) + preservedFoodTotal(a.larder);

/** 食料を食べる量に換えた、その人の1日分（PopulationCarryingCapacity と同じ基準。循環する読み込みでも呼ぶ時に解決する） */
const dailyNeedOf = (a: WorldAgent): number => personalDailyFoodNeed(a);

/** 売りに出せる量（食料は自分の蓄えを残した分） */
export function sellable(a: WorldAgent, kind: TradeKind): number {
  const l = a.larder;
  switch (kind) {
    case 'food':
      return Math.max(0, foodHeld(a) - FOOD_RESERVE_DAYS * dailyNeedOf(a));
    case 'gloves':
    case 'gear':
      return l.wares;
    case 'tool':
      return l.tools;
    case 'weapon':
      return l.weapons;
    case 'mistWater':
      return l.mistWater;
  }
}

function takeGood(l: WarehouseInventory, kind: GoodKind, n: number): void {
  if (kind === 'gloves' || kind === 'gear') l.wares -= n;
  else if (kind === 'tool') l.tools -= n;
  else if (kind === 'weapon') l.weapons -= n;
  else l.mistWater -= n;
}

/** 言い値：手持ちが多いほど安く、少ないほど高く言う */
export function askPrice(s: WorldAgent, kind: TradeKind, stock: number): number {
  const mem = s.priceSeen[kind];
  if (kind === 'food') return mem * clamp(1.2 - 0.2 * (stock / Math.max(0.1, dailyNeedOf(s))), 0.7, 1.2);
  return mem * clamp(1.2 - 0.1 * stock, 0.8, 1.2);
}

/** 付け値：覚えより安く付けるところから始め、差し迫り（0〜1）が強いほど高く付ける */
export const bidPrice = (b: WorldAgent, kind: TradeKind, urgency: number): number => b.priceSeen[kind] * (0.8 + 1.2 * clamp(urgency, 0, 1));

/** 近くで品を余らせている人のうち、言い値のいちばん安い人 */
function findSeller(state: SimulationWorldState, b: WorldAgent, kind: TradeKind, minQty: number): { s: WorldAgent; ask: number; stock: number } | null {
  const r = tradeReach(state);
  let best: { s: WorldAgent; ask: number; stock: number } | null = null;
  for (const s of nearbyAgents(state, b.x, b.y, r)) {
    if (s === b || !isSocialBeing(s)) continue;
    if (Math.abs(s.x - b.x) > r || Math.abs(s.y - b.y) > r || Math.hypot(s.x - b.x, s.y - b.y) > r) continue;
    const stock = sellable(s, kind);
    if (stock < minQty) continue;
    const ask = askPrice(s, kind, stock);
    if (!best || ask < best.ask || (ask === best.ask && s.id < best.s.id)) best = { s, ask, stock };
  }
  return best;
}

/**
 * 交渉の入口：言葉が通じ（三言語。通じなければ言葉の失敗として記録）、違う領域の住人どうしなら地元の側が受け付けるか
 * （受け付けなければ妨害として記録。TradeLedger）
 */
function negotiable(state: SimulationWorldState, b: WorldAgent, s: WorldAgent, kind: TradeKind): boolean {
  if (!tradeUnderstood(state, b, s)) {
    // 同じ相手との言葉の行き違いは1生活日に1度だけ記録する
    const key = s.territoryId !== null ? s.territoryId : -(s.id + 1);
    const e = b.ledger.find((x) => x.key === key);
    if (!e || state.tick - e.lastTick >= FOOD_DAY_TICKS || e.commFail === 0) recordTrade(state, b, s, 'comm', kind, 0);
    return false;
  }
  return !crossDealBlocked(state, b, s, kind);
}

/** 値が合わずに買えなかった（ふつうの競争の負け）。同じ相手には1生活日に1度だけ記録する */
function noteCompetitionLoss(state: SimulationWorldState, b: WorldAgent, s: WorldAgent, kind: TradeKind): void {
  const key = s.territoryId !== null ? s.territoryId : -(s.id + 1);
  const e = b.ledger.find((x) => x.key === key);
  if (e && state.tick - e.lastTick < FOOD_DAY_TICKS && e.lost > 0) return;
  recordTrade(state, b, s, 'competition', kind, 0, 'price');
}

/** まとめ買い・まとめ売り（隊商）の記録。b が買い手、s が売り手 */
export function noteBulkTrade(state: SimulationWorldState, b: WorldAgent, s: WorldAgent, qty: number, price: number, coin: number): void {
  noteDeal(state, b, s, 'food', qty, price, coin);
}

function noteDeal(state: SimulationWorldState, b: WorldAgent, s: WorldAgent, kind: TradeKind, qty: number, price: number, coin: number): void {
  const cs = state.commerce;
  cs.trades[kind]++;
  cs.volume[kind] += qty;
  cs.coin[kind] += coin;
  notePrice(cs.prices[kind], price, FIRST_PRICES[kind]);
  if (b.species !== s.species) cs.crossSpecies++;
  noteTrade(state.speciesSociety, b, s.species, coin);
  b.priceSeen[kind] += LEARN_DEAL * (price - b.priceSeen[kind]);
  s.lastSoldTick = state.tick;
  // 取引記録：買い手と売り手がそれぞれ、相手との成った売り買いを覚える（TradeLedger）
  recordTrade(state, b, s, 'ok', kind, coin);
  recordTrade(state, s, b, 'ok', kind, coin, '', false);
  if (kind === 'food') notePlayerSale(state, s, qty);
  // 商いの営みは売り手のいる場所で起きる（繰り返されれば市に、作り手の品の売り買いは工房にも数える。Venues）
  noteActivity(state, 'market', s, s.x, s.y);
  if (kind !== 'food' && kind !== 'mistWater') noteActivity(state, 'workshop', s, s.x, s.y);
  if (kind === 'food') {
    // 買えた場所を覚える（近くで買えない時の買い出しの先）。遠くに住む買い手が来れば、売り手はそこで食料が足りないと知る
    b.foodSource = { x: s.homeX, y: s.homeY, tick: state.tick };
    if (Math.hypot(b.homeX - s.homeX, b.homeY - s.homeY) > tradeReach(state) * 0.6) s.demandAt = { x: b.homeX, y: b.homeY, tick: state.tick };
  }
}

/** 食料を from の蓄えから to の蓄えへ qty まで移す（傷みやすいものから）。移った量を返す */
export function moveFood(from: WarehouseInventory, to: WarehouseInventory, qty: number): number {
  let left = qty;
  for (const f of FOOD_ITEMS) {
    if (left <= 1e-12) break;
    const v = Math.min(from.food[f.id], left);
    if (v <= 0) continue;
    from.food[f.id] -= v;
    to.food[f.id] += v;
    left -= v;
  }
  return qty - left;
}

/**
 * 持ち帰るために食料を買う（買い出し）：近くの売り手から、言い値で want まで、払える分だけ自分の蓄えへ。
 * 何人もの売り手から順に買う。買えた量を返す
 */
export function buyToLarder(state: SimulationWorldState, b: WorldAgent, want: number): number {
  let got = 0;
  for (let k = 0; k < 4 && got < want - 1e-6; k++) {
    const found = findSeller(state, b, 'food', 0.05);
    if (!found) {
      if (k === 0) state.commerce.noSeller.food++;
      break;
    }
    const { s, ask, stock } = found;
    // 言葉が通じなければ交渉が成らない（三言語。身ぶりで半ばは通じ、仲介者が取り持つこともある）
    if (!negotiable(state, b, s, 'food')) break;
    const qty = Math.min(want - got, stock, b.wealth / Math.max(1e-6, ask));
    if (qty <= 0.01) {
      state.commerce.noMoney.food++;
      break;
    }
    const moved = moveFood(s.larder, b.larder, qty);
    const coin = b.spend(moved * ask);
    s.wealth += coin;
    noteDeal(state, b, s, 'food', moved, ask, coin);
    got += moved;
  }
  return got;
}

/**
 * 食料を買う（want ユニットまで）。urgency は空腹の差し迫り（0〜1）。
 * 食べられた量（買った分＋払えなかった分への施し）を返し、食料は売り手の蓄えから直接移る
 */
export function buyFood(state: SimulationWorldState, b: WorldAgent, want: number, urgency: number): number {
  const cs = state.commerce;
  const found = findSeller(state, b, 'food', Math.min(want, 0.05));
  if (!found) {
    cs.noSeller.food++;
    b.noSellerTick = state.tick;
    return 0;
  }
  const { s, ask, stock } = found;
  if (!negotiable(state, b, s, 'food')) return 0;
  const bid = bidPrice(b, 'food', urgency);
  if (bid < ask) {
    cs.priceGap.food++;
    noteCompetitionLoss(state, b, s, 'food');
    b.priceSeen.food += LEARN_GAP * (ask - b.priceSeen.food);
    return 0;
  }
  // 付け値が言い値に届けば、言い値で売り買いが成る（言い値は売り手の手持ちの多さを映す）
  const price = ask;
  const qty = Math.min(want, stock);
  const coin = b.spend(Math.min(b.wealth, qty * price));
  s.wealth += coin;
  const paidQty = coin / price;
  let got = takeFood(s.larder, paidQty);
  if (paidQty > 0) noteDeal(state, b, s, 'food', paidQty, price, coin);
  cs.foodBought += got;
  if (paidQty < qty - 1e-9) {
    // 払えなかった分の半分は、売り手が施しで分ける
    cs.noMoney.food++;
    const gift = takeFood(s.larder, (qty - paidQty) * CHARITY_SHARE);
    if (gift > 0) {
      cs.foodCharity += gift;
      cs.charityGifts++;
      got += gift;
    }
  }
  return got;
}

/** 施しだけを受ける（子どもなど買わない人）。近くで食料を余らせている人が分ける */
export function receiveCharity(state: SimulationWorldState, b: WorldAgent, want: number): number {
  const found = findSeller(state, b, 'food', 0.05);
  if (!found) return 0;
  const gift = takeFood(found.s.larder, Math.min(want, found.stock) * CHARITY_SHARE);
  if (gift > 0) {
    state.commerce.foodCharity += gift;
    state.commerce.charityGifts++;
  }
  return gift;
}

/**
 * 品物を1つ買う。urgency は欲しさ（0〜1）、priceCap は付け値の上限の倍率（見栄で買うなど）。
 * 買えたら払った額（≥0）、買えなければ −1。代金は売り手へ直接渡る
 */
export function buyGood(state: SimulationWorldState, b: WorldAgent, kind: GoodKind, urgency: number): number {
  const cs = state.commerce;
  const found = findSeller(state, b, kind, 1);
  if (!found) {
    cs.noSeller[kind]++;
    return -1;
  }
  const { s, ask } = found;
  if (!negotiable(state, b, s, kind)) return -1;
  const bid = bidPrice(b, kind, urgency);
  if (bid < ask) {
    cs.priceGap[kind]++;
    noteCompetitionLoss(state, b, s, kind);
    b.priceSeen[kind] += LEARN_GAP * (ask - b.priceSeen[kind]);
    return -1;
  }
  // 付け値が言い値に届けば、言い値で売り買いが成る（言い値は売り手の手持ちの多さを映す）
  const price = ask;
  if (b.wealth < price) {
    cs.noMoney[kind]++;
    return -1;
  }
  const paid = b.spend(price);
  s.wealth += paid;
  takeGood(s.larder, kind, 1);
  noteDeal(state, b, s, kind, 1, price, paid);
  return paid;
}

/** 1生活日ごと：売れ残っている売り手は言い値の覚えを下げ、売り切れた売り手は上げる */
export function processUnsold(state: SimulationWorldState): void {
  if (state.tick % FOOD_DAY_TICKS !== 0) return;
  for (const a of state.agents) {
    const soldToday = state.tick - a.lastSoldTick < FOOD_DAY_TICKS;
    for (const k of ['food', 'gloves', 'tool', 'weapon', 'mistWater'] as const) {
      const left = sellable(a, k) >= (k === 'food' ? 0.25 : 1);
      if (!soldToday && left) a.priceSeen[k] *= UNSOLD_DROP;
      else if (soldToday && !left) a.priceSeen[k] *= SOLD_OUT_RISE;
    }
  }
}

/** 本人の覚えている値段から見た、職の稼ぎの見込みの倍率（値上がりを覚えた品の作り手ほど就きたい） */
export function ownPriceSignal(a: WorldAgent, kind: TradeKind): number {
  return clamp(Math.sqrt(a.priceSeen[kind] / FIRST_PRICES[kind]), 0.5, 2);
}

/** 品物が壊される（騒ぎ・略奪）：その品を持つ人の手元から、id の順に n 個まで */
export function destroyHeld(state: SimulationWorldState, kind: GoodKind, n: number): void {
  let left = n;
  for (const a of state.agents) {
    if (left <= 0) break;
    const has = sellable(a, kind);
    if (has <= 0) continue;
    const d = Math.min(has, left);
    takeGood(a.larder, kind, d);
    left -= d;
  }
}

/**
 * 宴の食料をまとめて買う：(x, y) の近くで食料を余らせている人から、言い値で塩貨 coin 分まで買い、その場で振る舞う。
 * 使った塩貨を返す
 */
export function buyFeast(state: SimulationWorldState, x: number, y: number, coin: number): number {
  const r = tradeReach(state);
  let left = coin;
  const sellers = nearbyAgents(state, x, y, r)
    .filter((s) => isSocialBeing(s) && Math.hypot(s.x - x, s.y - y) <= r && sellable(s, 'food') > 0.05)
    .sort((p, q) => p.id - q.id);
  for (const s of sellers) {
    if (left <= 1e-6) break;
    const stock = sellable(s, 'food');
    const price = askPrice(s, 'food', stock);
    const qty = Math.min(stock, left / price);
    const got = takeFood(s.larder, qty);
    const paid = got * price;
    s.wealth += paid;
    left -= paid;
    const cs = state.commerce;
    cs.trades.food++;
    cs.volume.food += got;
    cs.coin.food += paid;
    notePrice(cs.prices.food, price, FIRST_PRICES.food);
    s.lastSoldTick = state.tick;
  }
  return coin - left;
}
