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

import { observe } from './EmergenceMeter';
import { tradeUnderstood } from './Languages';
import { crossDealBlocked, recordTrade } from './TradeLedger';
import { notePlayerSale } from './PlayerCharacters';
import { noteSale } from './Skills';
import { noteMiss } from './WorkReturns';
import { dispose, noteOutlet, outKindOf, freshOutlets } from './WorkRounds';
import { noteCausal } from './EmergenceMeter';
import { noteOwnGoods, noteSoldGood, ownWorkFor } from './OwnGoods';
import { seenUsesRaw, usesOwnRaw } from './OwnRawUse';
import { noteFlow } from './OwnedStock';
import { noteDemandLink, noteShortage } from './JobDemand';
import { traceDeal } from './TradeTrace';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { WarehouseInventory } from '../models/EcosystemGrid';
import { preservedFoodTotal, rawFoodTotal, takeFood } from '../models/EcosystemGrid';
import { FOOD_ITEMS } from '../data/foodItems';
import { FIRST_PRICES, RAW_KINDS, isRawKind, notePrice, type GoodKind, type RawKind, type TradeKind } from '../models/CommerceTypes';
import { isSocialBeing, noteTrade } from '../models/SpeciesSociety';
import { metersToNorm } from '../data/worldScale';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { clamp } from '../utils/math';
import { sellerFeel } from './space/SightChoices';
import { nearbyAgents } from './InformationPropagation';
import { noteActivity } from './Venues';
import { isOwnDayBoundary, noteOwnDay } from './OwnDay';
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
/** 子どもに分ける時の割合（子は自分で買わないので、余らせている人はまるごと分ける） */
export const CHILD_CHARITY_SHARE = 1;
/** 付け値が言い値のこの割合まで来ていれば、間を取って売り買いが成る（値切り） */
const HAGGLE_SHARE = 0.8;
/** 断られた付け値を聞いた売り手が、覚えをそちらへ寄せる速さ */
const LEARN_REFUSED = 0.1;
/** 傷みやすい生の食料を抱えた売り手が、傷む前に売ろうと言い値を下げる幅（蓄えがすべて生なら） */
const PERISH_DISCOUNT = 0.25;
/** 売り手にこれだけ（1日分の何倍）残っていれば、その場所を買える場所として覚える */
const SOURCE_LEFT = 0.5;
/** 言葉が通じなかった時に、ほかの売り手を当たる数 */
const SELLER_TRIES = 3;

export const tradeReach = (state: SimulationWorldState): number => metersToNorm(state.scale, TRADE_REACH_M);

export const foodHeld = (a: WorldAgent): number => rawFoodTotal(a.larder) + preservedFoodTotal(a.larder);

/** 食料を食べる量に換えた、その人の1日分（PopulationCarryingCapacity と同じ基準。循環する読み込みでも呼ぶ時に解決する） */
const dailyNeedOf = (a: WorldAgent): number => personalDailyFoodNeed(a);

/** 売りに出せる量（食料は自分の蓄えを残した分） */
export function sellable(a: WorldAgent, kind: TradeKind): number {
  const l = a.larder;
  switch (kind) {
    case 'food':
      // 自分と、養っている子の分と、売り置き（遠くから来る人のための分）は残す
      return Math.max(0, foodHeld(a) - FOOD_RESERVE_DAYS * (dailyNeedOf(a) + a.familyNeed) - a.setAside);
    case 'gloves':
    case 'gear':
      return l.wares;
    case 'tool':
      return l.tools;
    case 'weapon':
      return l.weapons;
    case 'mistWater':
      return l.mistWater;
    default:
      // 原料：自分の仕事で使う原料は売らない。それ以外は少し残して売る（docs/human-emergence-stage1-fix-spec-2026-12-14.md 4章）
      return usesRaw(a, kind) ? 0 : Math.max(0, l[kind] - RAW_KEEP);
  }
}

/** 原料を売るときに手元に残す量 */
const RAW_KEEP = 0.5;
/**
 * 自分の仕事で使う原料（売らない）：本人の履歴（今の職でその原料を使った記録）で決まる。職の名の固定表は使わない
 * （2026-12-21 判断14。OwnRawUse）。履歴がなければ「該当なし」
 */
export const usesRaw = (a: WorldAgent, kind: RawKind): boolean => usesOwnRaw(a, kind);

function takeGood(l: WarehouseInventory, kind: GoodKind | RawKind, n: number): void {
  if (isRawKind(kind)) l[kind] -= n;
  else if (kind === 'gloves' || kind === 'gear') l.wares -= n;
  else if (kind === 'tool') l.tools -= n;
  else if (kind === 'weapon') l.weapons -= n;
  else l.mistWater -= n;
}

/** 売り置きの割合（獲れ高のうち）・上限（自分の1日分の何倍）・遠くの飢えを覚えている長さ */
const SET_ASIDE_SHARE = 0.3;
const SET_ASIDE_DAYS = 3;
const DEMAND_MEMORY = FOOD_DAY_TICKS * 3;
const PROVEN_ROUTE_MEMORY = FOOD_DAY_TICKS * 10;

/**
 * 作り手が獲れ高を蓄えに入れた：遠くで食料が足りないと知っていれば、その一部を売り置きにする。
 * 遠くの飢えの覚えが古くなれば、売り置きはやめて地元に売る
 */
/** 足りない所の知らせが生きているか。運んで売れたことのある道は、聞いた話より長く当てにする */
export function demandFresh(state: SimulationWorldState, a: WorldAgent): boolean {
  if (!a.demandAt) return false;
  return state.tick - a.demandAt.tick < (a.carrySuccess > 0 ? PROVEN_ROUTE_MEMORY : DEMAND_MEMORY);
}

export function noteHarvest(state: SimulationWorldState, a: WorldAgent, delivered: number): void {
  if (!isSocialBeing(a) || delivered <= 0) return;
  if (!demandFresh(state, a)) {
    a.setAside = 0;
    return;
  }
  const add = Math.min(SET_ASIDE_SHARE * delivered, Math.max(0, SET_ASIDE_DAYS * dailyNeedOf(a) - a.setAside));
  a.setAside += add;
  state.commerce.carry.setAsideFood += add;
}

/** 遠くから来た人・運び売りに出せる量（売り置きも含む） */
export function sellableFar(a: WorldAgent): number {
  return Math.max(0, foodHeld(a) - FOOD_RESERVE_DAYS * (dailyNeedOf(a) + a.familyNeed));
}

/** 言い値：手持ちが多いほど安く、少ないほど高く言う */
export function askPrice(s: WorldAgent, kind: TradeKind, stock: number): number {
  const mem = s.priceSeen[kind];
  if (kind === 'food') {
    // 生の食料は傷むので、傷む前に売り切ろうと安く言う
    const held = foodHeld(s);
    const perish = held > 0 ? rawFoodTotal(s.larder) / held : 0;
    return mem * clamp(1.2 - 0.2 * (stock / Math.max(0.1, dailyNeedOf(s))), 0.7, 1.2) * (1 - PERISH_DISCOUNT * perish);
  }
  return mem * clamp(1.2 - 0.1 * stock, 0.8, 1.2);
}

/** 付け値：覚えより安く付けるところから始め、差し迫り（0〜1）が強いほど高く付ける */
export const bidPrice = (b: WorldAgent, kind: TradeKind, urgency: number): number => b.priceSeen[kind] * (0.8 + 1.2 * clamp(urgency, 0, 1));

/** feel：相手を選ぶ時の言い値の感じ方（見えている売り手は少し安く感じる。払う額は ask のまま） */
type Offer = { s: WorldAgent; ask: number; stock: number; feel: number };
const cheaper = (x: Offer, y: Offer): boolean => x.feel < y.feel || (x.feel === y.feel && x.s.id < y.s.id);

/** 近くで品を余らせている人のうち、言い値の安い順に n 人（skip の人は除く） */
function findSellers(state: SimulationWorldState, b: WorldAgent, kind: TradeKind, minQty: number, n: number, skip?: Set<WorldAgent>, far = false, reach?: number): Offer[] {
  const r = reach ?? tradeReach(state);
  const best: Offer[] = [];
  for (const s of nearbyAgents(state, b.x, b.y, r)) {
    if (s === b || !isSocialBeing(s) || skip?.has(s) || s.spatial.trapped) continue;
    if (Math.abs(s.x - b.x) > r || Math.abs(s.y - b.y) > r || Math.hypot(s.x - b.x, s.y - b.y) > r) continue;
    const stock = far && kind === 'food' ? sellableFar(s) : sellable(s, kind);
    if (stock < minQty) continue;
    const ask = askPrice(s, kind, stock);
    const o = { s, ask, stock, feel: ask * sellerFeel(state, b, s.id) };
    let i = best.length;
    while (i > 0 && cheaper(o, best[i - 1])) i--;
    if (i < n) {
      best.splice(i, 0, o);
      if (best.length > n) best.pop();
    }
  }
  return best;
}

/** 近くで品を余らせている人のうち、言い値のいちばん安い人 */
function findSeller(state: SimulationWorldState, b: WorldAgent, kind: TradeKind, minQty: number): Offer | null {
  return findSellers(state, b, kind, minQty, 1)[0] ?? null;
}

/** 最後に選んだ売り手の見え方（観測用。取引の内訳に使う） */
let lastPick: 'seenFirst' | 'seen' | 'unseen' = 'unseen';

/** 言葉の通じる売り手を、安い順に SELLER_TRIES 人まで当たる（いちばん安い人と通じなくても、ほかの人から買える） */
function reachableSeller(state: SimulationWorldState, b: WorldAgent, kind: TradeKind, minQty: number, skip?: Set<WorldAgent>, far = false): Offer | null | 'none' {
  // 崩れた穴に閉じ込められた人は、誰からも買えない
  if (b.spatial.trapped) return 'none';
  const offers = findSellers(state, b, kind, minQty, SELLER_TRIES, skip, far);
  if (offers.length === 0) return 'none';
  for (let i = 0; i < offers.length; i++) {
    if (!negotiable(state, b, offers[i].s, kind)) continue;
    if (i > 0) state.commerce.carry.otherSeller++;
    lastPick = 'unseen';
    if (offers[i].feel < offers[i].ask) {
      lastPick = 'seen';
      state.space.sight.stats.sellerSeen++;
      // 見えていたことで、もっと安い売り手より先に選んだ
      if (offers.some((o, j) => j > i && o.ask < offers[i].ask)) {
        state.space.sight.stats.sellerSwayed++;
        lastPick = 'seenFirst';
      }
    }
    return offers[i];
  }
  return null;
}

/**
 * 付け値と言い値の折り合い：届けば言い値で、届かなくても近ければ間を取って成る（値切り）。成らなければ null。
 * 成らなかった時は、買い手は言い値の方へ、売り手は断られた付け値の方へ覚えを寄せる（両方から歩み寄る）
 */
export function settlePrice(state: SimulationWorldState, b: WorldAgent, s: WorldAgent, kind: TradeKind, bid: number, ask: number): number | null {
  if (bid >= ask) return ask;
  if (bid >= ask * HAGGLE_SHARE) {
    const price = (bid + ask) / 2;
    state.commerce.carry.haggles++;
    s.priceSeen[kind] += LEARN_DEAL * (price - s.priceSeen[kind]);
    return price;
  }
  state.commerce.priceGap[kind]++;
  noteCompetitionLoss(state, b, s, kind);
  b.priceSeen[kind] += LEARN_GAP * (ask - b.priceSeen[kind]);
  s.priceSeen[kind] += LEARN_REFUSED * (bid - s.priceSeen[kind]);
  return null;
}

/**
 * 交渉の入口：言葉が通じ（三言語。通じなければ言葉の失敗として記録）、違う領域の住人どうしなら地元の側が受け付けるか
 * （受け付けなければ妨害として記録。TradeLedger）
 */
/** 最後の買い付けが成らなかった理由（観測用。買い出しの失敗の内訳に使う） */
export type BuyFail = 'noOne' | 'noSurplus' | 'language' | 'blocked' | 'money';
export let lastBuyFail: BuyFail | null = null;

function negotiable(state: SimulationWorldState, b: WorldAgent, s: WorldAgent, kind: TradeKind): boolean {
  if (!tradeUnderstood(state, b, s)) {
    lastBuyFail = 'language';
    // 同じ相手との言葉の行き違いは1生活日に1度だけ記録する
    const key = s.territoryId !== null ? s.territoryId : -(s.id + 1);
    const e = b.ledger.find((x) => x.key === key);
    if (!e || state.tick - e.lastTick >= FOOD_DAY_TICKS || e.commFail === 0) recordTrade(state, b, s, 'comm', kind, 0);
    return false;
  }
  if (crossDealBlocked(state, b, s, kind)) {
    lastBuyFail = 'blocked';
    return false;
  }
  return true;
}

/** 近くに人はいるが、売れる余りのある人がいないか（いなければ誰もいない） */
function noOneOrNoSurplus(state: SimulationWorldState, b: WorldAgent): BuyFail {
  const r = tradeReach(state);
  for (const o of nearbyAgents(state, b.x, b.y, r)) {
    if (o !== b && isSocialBeing(o) && Math.hypot(o.x - b.x, o.y - b.y) <= r && foodHeld(o) > 0.05) return 'noSurplus';
  }
  return 'noOne';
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
  noteDeal(state, b, s, 'food', qty, price, coin, true);
}

function noteDeal(state: SimulationWorldState, b: WorldAgent, s: WorldAgent, kind: TradeKind, qty: number, price: number, coin: number, bulk = false): void {
  const cs = state.commerce;
  traceDeal(state, b, s, coin, bulk ? 'bulk' : lastPick);
  cs.trades[kind]++;
  cs.volume[kind] += qty;
  if (s.job) noteDemandLink(state, s, s.job, 'sale', kind, b.id);
  cs.coin[kind] += coin;
  notePrice(cs.prices[kind], price, FIRST_PRICES[kind]);
  if (b.species !== s.species) cs.crossSpecies++;
  noteTrade(state.speciesSociety, b, s.species, coin);
  b.priceSeen[kind] += LEARN_DEAL * (price - b.priceSeen[kind]);
  s.lastSoldTick = state.tick;
  // 取引記録：買い手と売り手がそれぞれ、相手との成った売り買いを覚える（TradeLedger）
  recordTrade(state, b, s, 'ok', kind, coin);
  recordTrade(state, s, b, 'ok', kind, coin, '', false);
  noteSale(state, s, kind, coin);
  // 本人の売った品の履歴（OwnGoods）：売れた時点で、売り手に
  noteSoldGood(state, s, kind);
  // 売り手の仕事の一巡りの品が売れた（売れた代金は noteSale が次に閉じる巡りへ渡す。WorkRounds）
  dispose(state, s, outKindOf(kind), qty, 'sold', coin);
  if (isRawKind(kind)) noteOutlet(state, s, kind, b);
  if (kind === 'food') notePlayerSale(state, s, qty);
  // 測定器：市場（と工房）の反復・利用者・担い手・対価（EmergenceMeter。判断には戻さない）
  observe(state, 'market', s, b, { coin, paid: coin > 0 });
  if (kind !== 'food' && kind !== 'mistWater') observe(state, 'workshop', s, b, { coin, paid: coin > 0 });
  // 商いの営みは売り手のいる場所で起きる（繰り返されれば市に、作り手の品の売り買いは工房にも数える。Venues）
  noteActivity(state, 'market', s, s.x, s.y);
  if (kind !== 'food' && kind !== 'mistWater') noteActivity(state, 'workshop', s, s.x, s.y);
  if (kind === 'food') {
    // 買えた場所を覚える（近くで買えない時の買い出しの先）：売り手がまだ余りを持っていれば、売り買いの成った場所
    // （売り手の住まいか、売り手が持って来た集まり場）。遠くに住む買い手が来れば、売り手はそこで食料が足りないと知る
    // （運び売りの道中の売り手なら、品の出どころの売り手の住まい）
    if (sellable(s, 'food') >= SOURCE_LEFT * dailyNeedOf(s)) {
      const away = s.trip !== null && s.trip.kind === 'carry';
      b.foodSource = { x: away ? s.homeX : s.x, y: away ? s.homeY : s.y, tick: state.tick };
    }
    if (Math.hypot(b.homeX - s.homeX, b.homeY - s.homeY) > tradeReach(state) * 0.6) s.demandAt = { x: b.homeX, y: b.homeY, tick: state.tick };
  }
}

/**
 * 知覚している相手から食料を買った売り買いの記録（商人の交換。MerchantExchange）。
 * 中身は他の売り買いと同じ noteDeal（言い値の覚え・取引の覚え・売上・一巡りの品の行き先）。相手は見えていたので選び方の内訳は seen
 */
export function noteSeenFoodDeal(state: SimulationWorldState, b: WorldAgent, s: WorldAgent, qty: number, price: number, coin: number): void {
  lastPick = 'seen';
  noteDeal(state, b, s, 'food', qty, price, coin);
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
export function buyToLarder(state: SimulationWorldState, b: WorldAgent, want: number, far = false): number {
  let got = 0;
  const tried = new Set<WorldAgent>();
  lastBuyFail = null;
  for (let k = 0; k < 4 && got < want - 1e-6; k++) {
    // 言葉が通じなければ交渉が成らない（三言語。身ぶりで半ばは通じ、仲介者が取り持つこともある）。通じる売り手を当たる
    // 遠くから買い出しに来た人には、作り手は売り置きからも売る
    const found = reachableSeller(state, b, 'food', 0.05, tried, far);
    if (found === 'none') {
      if (k === 0) {
        state.commerce.noSeller.food++;
        noteShortage(state, b, 'food', want);
        lastBuyFail = noOneOrNoSurplus(state, b);
      }
      break;
    }
    if (!found) break;
    const { s, ask, stock } = found;
    tried.add(s);
    const qty = Math.min(want - got, stock, b.wealth / Math.max(1e-6, ask));
    if (qty <= 0.01) {
      state.commerce.noMoney.food++;
      lastBuyFail = 'money';
      break;
    }
    const moved = moveFood(s.larder, b.larder, qty);
    if (far) s.setAside = Math.max(0, s.setAside - moved);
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
  const found = reachableSeller(state, b, 'food', Math.min(want, 0.05));
  if (found === 'none') {
    cs.noSeller.food++;
    b.noSellerTick = state.tick;
    noteShortage(state, b, 'food', want);
    return 0;
  }
  if (!found) return 0;
  const { s, ask, stock } = found;
  // 付け値が言い値に届けば言い値で、近ければ間を取って成る（言い値は売り手の手持ちの多さと傷みやすさを映す）
  const price = settlePrice(state, b, s, 'food', bidPrice(b, 'food', urgency), ask);
  if (price === null) return 0;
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
      dispose(state, s, 'food', gift, 'given');
      cs.foodCharity += gift;
      cs.charityGifts++;
      got += gift;
    }
  }
  return got;
}

/** 施しだけを受ける（子どもなど買わない人）。近くで食料を余らせている人が分ける */
export function receiveCharity(state: SimulationWorldState, b: WorldAgent, want: number, share = CHARITY_SHARE): number {
  const found = findSeller(state, b, 'food', 0.05);
  if (!found) return 0;
  const gift = takeFood(found.s.larder, Math.min(want, found.stock) * share);
  if (gift > 0) {
    dispose(state, found.s, 'food', gift, 'given');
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
  const found = reachableSeller(state, b, kind, 1);
  if (found === 'none') {
    cs.noSeller[kind]++;
    noteShortage(state, b, kind);
    return -1;
  }
  if (!found) return -1;
  const { s, ask } = found;
  // 付け値が言い値に届けば言い値で、近ければ間を取って成る（言い値は売り手の手持ちの多さを映す）
  const price = settlePrice(state, b, s, kind, bidPrice(b, kind, urgency), ask);
  if (price === null) return -1;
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

/** 原料の売り買いの最後の結末（測定と買い付けの道中が読む） */
export let lastRawFail: 'noOne' | 'soldOut' | 'language' | 'price' | 'money' | null = null;
/** 最後に原料を売ってくれた相手（買い付けの供給者の覚えに使う） */
export let lastRawSeller: WorldAgent | null = null;

/**
 * 原料を want まで買う（docs/human-emergence-stage1-fix-spec-2026-12-14.md 4章）。
 * 品物と同じ売り買い：売り手はそばにいる人（reach。買い付けの道中では着いた先の数十m）、言葉と交渉、双方の値段の覚え。
 * 買えた量を返す。買った物は買い手の手元に入り、買い手が背負って運ぶ（Carrying の supply）
 */
export function buyRawNear(state: SimulationWorldState, b: WorldAgent, kind: RawKind, want: number, urgency: number, reach: number): number {
  const cs = state.commerce;
  lastRawFail = null;
  lastRawSeller = null;
  let got = 0;
  const tried = new Set<WorldAgent>();
  for (let k = 0; k < 4 && got < want - 1e-6; k++) {
    const offers = findSellers(state, b, kind, 0.1, SELLER_TRIES, tried, false, reach);
    if (offers.length === 0) {
      if (k === 0) {
        cs.noSeller[kind]++;
        // そばに人はいるが、誰も売れる分を持っていない（売り切れ）か、誰もいない（不在）
        lastRawFail = nearbyAgents(state, b.x, b.y, reach).some((o) => o !== b && isSocialBeing(o) && Math.hypot(o.x - b.x, o.y - b.y) <= reach) ? 'soldOut' : 'noOne';
      }
      break;
    }
    const o = offers.find((x) => negotiable(state, b, x.s, kind));
    if (!o) {
      lastRawFail = 'language';
      for (const x of offers) tried.add(x.s);
      continue;
    }
    tried.add(o.s);
    const price = settlePrice(state, b, o.s, kind, bidPrice(b, kind, urgency), o.ask);
    if (price === null) {
      lastRawFail = 'price';
      continue;
    }
    const qty = Math.min(want - got, o.stock, b.wealth / Math.max(1e-6, price));
    if (qty <= 1e-6) {
      cs.noMoney[kind]++;
      lastRawFail = 'money';
      break;
    }
    const paid = b.spend(qty * price);
    o.s.wealth += paid;
    takeGood(o.s.larder, kind, qty);
    b.larder[kind] += qty;
    noteDeal(state, b, o.s, kind, qty, price, paid);
    noteFlow(state, kind, 'sold', qty);
    noteFlow(state, kind, 'traded_coin', paid);
    lastRawSeller = o.s;
    got += qty;
  }
  if (got > 0) lastRawFail = null;
  return got;
}

/**
 * 本人の1生活日ごと：売れ残っている売り手は言い値の覚えを下げ、売り切れた売り手は上げる。
 * 区切りは本人が生きてきたティック（OwnDay.isOwnDayBoundary）。世界の tick%40 で全員一斉には進めない（2026-12-20 その3）
 */
export function processUnsold(state: SimulationWorldState): void {
  for (const a of state.agents) {
    if (!isOwnDayBoundary(a)) continue;
    const soldToday = state.tick - a.lastSoldTick < FOOD_DAY_TICKS;
    for (const k of ['food', 'gloves', 'tool', 'weapon', 'mistWater', ...RAW_KINDS] as const) {
      const left = sellable(a, k) >= (k === 'food' ? 0.25 : 1);
      if (!soldToday && left) {
        a.priceSeen[k] *= UNSOLD_DROP;
        noteOwnDay(state, '言い値の覚え:本人の日の区切りで下げた（売れ残り）');
        // 売れ残り：本人がその品を作った・売った働き方の実績（売れ残り・相手不在の割合）に残る（WorkReturns）。
        // 働き方は本人の履歴で決まる（今の職で作った・売った記録があれば今の職、なければ最近の記録。OwnGoods）。履歴がなければどこへも返さない
        const work = ownWorkFor(a, k);
        if (work !== null) {
          noteMiss(state, a, work, 'unsold');
          noteOwnGoods(state, `売れ残り:履歴の働き方の実績へ返した${work === a.job ? '' : '（今の職と違う働き方）'}`);
        } else noteOwnGoods(state, '売れ残り:履歴なし（どの働き方の実績へも返さない）');
      } else if (soldToday && !left) {
        a.priceSeen[k] *= SOLD_OUT_RISE;
        noteOwnDay(state, '言い値の覚え:本人の日の区切りで上げた（売り切れ）');
      }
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
    dispose(state, s, 'food', got, 'sold', paid);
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

/** 原料を買い取ってもらう相手が持っていてほしい量（これを超えて買わない） */
const RAW_BUY_UPTO = 6;

/** 食料1ユニットに対する品1ユニットの値打ち（双方の覚えている値段の比の平均） */
function barterRate(s: WorldAgent, b: WorldAgent, kind: TradeKind): number {
  const r = (x: WorldAgent): number => x.priceSeen[kind] / Math.max(1e-6, x.priceSeen.food);
  return (r(s) + r(b)) / 2;
}

/** 交換の記録（測定器）と、双方の一巡りの品の行き先 */
function noteBarter(state: SimulationWorldState, giver: WorldAgent, taker: WorldAgent, kind: TradeKind, qty: number, food: number, why: string): void {
  dispose(state, giver, outKindOf(kind), qty, 'traded');
  dispose(state, taker, 'food', food, 'traded');
  // 交換で相手に渡した品は、渡した側の本人の履歴で「売った」に数える（対価が塩貨か品かで区別しない。2026-12-20 判断7。OwnGoods）。
  // 品を渡した giver と、食料を渡した taker の両方
  noteSoldGood(state, giver, kind);
  noteOwnGoods(state, `記録:交換で渡した:${kind}`);
  if (food > 1e-9) {
    noteSoldGood(state, taker, 'food');
    noteOwnGoods(state, '記録:交換で渡した:food');
  } else noteOwnGoods(state, '記録:交換で食料が0（食料の側は数えない）');
  noteCausal(state, `barter:${why}`);
  // 交換が、渡した側・受けた側の需要の記憶（相手まで）にあったか（測定のみ）
  noteDemandLink(state, taker, null, 'trade', kind, giver.id);
  noteDemandLink(state, giver, null, 'trade', 'food', taker.id);
  noteCausal(state, `barter:${kind}と食料:件`);
  noteCausal(state, `barter:${kind}の量`, qty);
  noteCausal(state, 'barter:食料の量', food);
  if (isRawKind(kind)) noteFlow(state, kind, 'sold', qty);
  observe(state, 'market', giver, taker, { coin: 0, paid: false });
  noteActivity(state, 'market', giver, giver.x, giver.y);
}

/** その品を受け取ってくれるか：自分の仕事で使う原料、売り先を知っている原料、持っていない道具・手袋 */
function accepts(state: SimulationWorldState, b: WorldAgent, o: WorldAgent, kind: TradeKind): boolean {
  // 原料：相手がその原料を仕事で使う人かは、持ちかける b が相手をいま知覚している時だけ読める（判断14。OwnRawUse.seenUsesRaw）
  if (isRawKind(kind)) return seenUsesRaw(state, b, o, kind, '交換の相手') || freshOutlets(state, o, kind) > 0;
  if (kind === 'tool') return !o.hasTool && o.larder.tools < 1;
  if (kind === 'gloves') return !o.hasGloves && o.larder.wares < 1;
  return false;
}

/**
 * 手元の原料を、その原料を使う人へ売り込む（docs/self-provisioning-work-round-fix-spec-2026-12-14.md 2章）。
 * 相手は売り手のそば（売り買いの届く範囲）にいて、その原料を仕事で使う人だけ。塩貨で折り合えば売り、相手に塩貨がなく
 * 売り手が食料を要るなら、相手の余りの食料と交換する。売れた・交換した量を返す。
 * 介入者の「売り込む」（PlayerActs）も同じ計算を通る。kinds は売り込む品（民はすべての原料）、onDeal は成った売り買いを呼び手へ知らせるだけ
 */
export function offerHeldRaw(state: SimulationWorldState, s: WorldAgent, kinds: readonly RawKind[] = RAW_KINDS, onDeal?: (b: WorldAgent, qty: number, coin: number, food: number) => void): number {
  if (s.spatial.trapped) return 0;
  const r = tradeReach(state);
  let moved = 0;
  for (const kind of kinds) {
    let stock = sellable(s, kind);
    if (stock < 0.5) continue;
    const buyers: WorldAgent[] = [];
    for (const o of nearbyAgents(state, s.x, s.y, r)) {
      if (o === s || !isSocialBeing(o) || o.spatial.trapped || Math.hypot(o.x - s.x, o.y - s.y) > r) continue;
      // その原料を使う人かは、売り込む s が知覚している相手だけ読める（判断14。OwnRawUse.seenUsesRaw）
      if (!seenUsesRaw(state, s, o, kind, '売り込みの相手')) continue;
      buyers.push(o);
    }
    buyers.sort((x, y) => Math.hypot(x.x - s.x, x.y - s.y) - Math.hypot(y.x - s.x, y.y - s.y) || x.id - y.id);
    if (buyers.length === 0) noteCausal(state, `barter:${kind}:売り込む相手なし`);
    for (const b of buyers.slice(0, SELLER_TRIES)) {
      if (stock < 0.1) break;
      noteOutlet(state, s, kind, b);
      const want = Math.max(0, RAW_BUY_UPTO - b.larder[kind]);
      if (want <= 0.1) {
        noteCausal(state, `barter:${kind}:相手が足りている`);
        continue;
      }
      if (!negotiable(state, b, s, kind)) continue;
      const qty0 = Math.min(stock, want);
      if (b.wealth > 0.05) {
        const price = settlePrice(state, b, s, kind, bidPrice(b, kind, clamp(1 - b.larder[kind] / RAW_BUY_UPTO, 0, 1)), askPrice(s, kind, stock));
        if (price !== null) {
          const qty = Math.min(qty0, b.wealth / Math.max(1e-6, price));
          if (qty > 0.05) {
            const paid = b.spend(qty * price);
            s.wealth += paid;
            takeGood(s.larder, kind, qty);
            b.larder[kind] += qty;
            noteDeal(state, b, s, kind, qty, price, paid);
            noteFlow(state, kind, 'sold', qty);
            noteFlow(state, kind, 'traded_coin', paid);
            noteCausal(state, `barter:${kind}:売り込んで売れた`);
            onDeal?.(b, qty, paid, 0);
            stock -= qty;
            moved += qty;
            continue;
          }
        }
      }
      // 塩貨で折り合わない：売り手が食料を要り、相手が食料を余らせていれば交換する
      const spare = sellable(b, 'food');
      if (spare > 0.05 && foodHeld(s) < 2 * (dailyNeedOf(s) + s.familyNeed)) {
        const rate = barterRate(s, b, kind);
        const qty = Math.min(qty0, spare / Math.max(1e-6, rate));
        if (qty > 0.05) {
          const food = moveFood(b.larder, s.larder, qty * rate);
          takeGood(s.larder, kind, qty);
          b.larder[kind] += qty;
          noteBarter(state, s, b, kind, qty, food, '原料を食料と交換した');
          onDeal?.(b, qty, 0, food);
          stock -= qty;
          moved += qty;
          continue;
        }
      }
      noteCausal(state, `barter:${kind}:折り合わなかった`);
    }
  }
  return moved;
}

/**
 * 塩貨で食料を買えなかった人が、手元の品（原料・道具・手袋）と食料を交換する。
 * 相手は近くで食料を余らせ、その品を受け取ってくれる人（accepts）。得た食料は手元に入る。得た量を返す
 */
export function barterForFood(state: SimulationWorldState, b: WorldAgent, want: number): number {
  if (b.spatial.trapped || want <= 1e-6) return 0;
  const goods: TradeKind[] = [...RAW_KINDS.filter((k) => sellable(b, k) >= 0.1), ...(sellable(b, 'tool') >= 1 ? (['tool'] as const) : []), ...(sellable(b, 'gloves') >= 1 ? (['gloves'] as const) : [])];
  if (goods.length === 0) return 0;
  const offers = findSellers(state, b, 'food', 0.05, SELLER_TRIES);
  let got = 0;
  for (const o of offers) {
    if (got >= want - 1e-6) break;
    for (const kind of goods) {
      if (!accepts(state, b, o.s, kind) || !negotiable(state, b, o.s, kind)) continue;
      const rate = barterRate(b, o.s, kind);
      const have = sellable(b, kind);
      const unit = isRawKind(kind) ? 0.1 : 1;
      let qty = Math.min(have, (want - got) / Math.max(1e-6, rate), sellable(o.s, 'food') / Math.max(1e-6, rate));
      if (!isRawKind(kind)) qty = Math.floor(qty + 0.5) >= 1 ? 1 : 0;
      if (qty < unit) continue;
      const food = moveFood(o.s.larder, b.larder, Math.min(qty * rate, sellable(o.s, 'food')));
      takeGood(b.larder, kind as GoodKind | RawKind, qty);
      if (kind === 'tool') o.s.larder.tools += qty;
      else if (kind === 'gloves') o.s.larder.wares += qty;
      else o.s.larder[kind as RawKind] += qty;
      noteBarter(state, b, o.s, kind, qty, food, '食料が要って品と交換した');
      got += food;
      break;
    }
  }
  if (got <= 1e-6) noteCausal(state, 'barter:食料との交換が成らなかった');
  return got;
}
