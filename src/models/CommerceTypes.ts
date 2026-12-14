/**
 * 売り買いと運搬の型（docs/necessities-commerce-spec-2026-12-11.md 2〜4章）
 *
 * 値段はシステムが決めない。一人ひとりが「この品はこのくらいで売り買いされる」と覚えている値（priceSeen）を持ち、
 * 売り手と買い手が出会ったときの言い値と付け値の釣り合いで売り買いが成り、成った値段がお互いの覚えを動かす。
 * 世界の側に置くのは外から数えるための累計だけ（市場価格のような集計値を世界の内側に持たない）。
 */

import { createLedgerState, type LedgerState } from './LedgerTypes';
import { createTradeTrace, type TradeTrace } from './TradeTraceTypes';

export type GoodKind = 'gloves' | 'tool' | 'weapon' | 'mistWater' | 'gear';
export const GOOD_KINDS: readonly GoodKind[] = ['gloves', 'tool', 'weapon', 'mistWater', 'gear'];
/**
 * 原料（docs/human-emergence-stage1-fix-spec-2026-12-14.md 4章）：採った人・掘った人の手元にあり、作り手は売り買いで手に入れる。
 * 品物と同じ売り買い（言葉・交渉・値段の覚え・運搬）を通る。欄の名は手元の在庫（WarehouseInventory）と同じ
 */
export type RawKind = 'materials' | 'rawShiohaku' | 'mistMoss' | 'herbs' | 'reeds';
export const RAW_KINDS: readonly RawKind[] = ['materials', 'rawShiohaku', 'mistMoss', 'herbs', 'reeds'];
export type TradeKind = 'food' | GoodKind | RawKind;
export const TRADE_KINDS: readonly TradeKind[] = ['food', ...GOOD_KINDS, ...RAW_KINDS];
export const isRawKind = (k: TradeKind): k is RawKind => (RAW_KINDS as readonly string[]).includes(k);

/**
 * 生まれたばかりの世界で人が覚えている値段（塩貨。食料は1ユニット）。以後は売り買いの記録だけが動かす。
 * 原料の値は正解ではなく、取引で上書きされる弱い出発点（仮）
 */
export const FIRST_PRICES: Record<TradeKind, number> = {
  food: 0.5,
  gloves: 4,
  tool: 2,
  weapon: 3,
  mistWater: 2,
  gear: 3,
  materials: 0.6,
  rawShiohaku: 1.2,
  mistMoss: 0.4,
  herbs: 0.5,
  reeds: 0.3,
};

export const createPriceMemory = (from?: Record<TradeKind, number>): Record<TradeKind, number> => ({ ...(from ?? FIRST_PRICES) });

/** 値段の分布を数える区分（最初の値段に対する比） */
export const PRICE_BINS: readonly number[] = [0.5, 0.8, 1.25, 2, 4];

export interface PriceTally {
  n: number;
  sum: number;
  sumSq: number;
  min: number;
  max: number;
  /** PRICE_BINS で区切った件数（区分数＋1） */
  bins: number[];
}

/** 同じ区画どうしを結ぶ道中がこの回数繰り返されると、踏み固められて足の街道になる（Carrying） */
export const FOOT_ROAD_TRIPS = 6;

/** 運ぶ道中：買い出し（fetch：売り手のいる所へ買いに行き持ち帰る）と運び売り（carry：余りを足りない所へ運んで売る） */
export interface CarryTrip {
  kind: 'fetch' | 'carry' | 'market' | 'supply';
  /** 原料の買い付け（supply）の品 */
  rawKind?: RawKind;
  /** 原料の買い付けの相手（知っていた供給者。いなければ見えた持ち主） */
  supplierId?: number;
  phase: 'go' | 'stay' | 'back';
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  startTick: number;
  /** 着いた先に留まる最後のティック（運び売り） */
  stayUntil: number;
  /** 出る時に持っていた売れる分（運び売り）・買えた量（買い出し） */
  carried: number;
  /** 出る時の塩貨（運び売りで得た分を見る） */
  coinStart: number;
  /** 買い出しの先を何で知ったか（自分の覚え・聞き伝え・見えた所） */
  basis?: 'own' | 'heard' | 'seen';
  /** 運ぶ食料1ユニットの重さ（kg。出る時の蓄えの取り合わせ。space/Load） */
  unitKg?: number;
  /** 重いほうの道のりの荷の、持てる上限に対する割合（重い道のりの覚えに使う。space/Load） */
  loadRatio?: number;
}

/** 運搬・市・隊商・街道の集計（外から数えるだけ） */
export interface CarryStats {
  fetchTrips: number;
  fetchOk: number;
  fetchEmpty: number;
  fetchFood: number;
  carryTrips: number;
  carryOk: number;
  carryFail: number;
  /** 着いた先で地元の売り手に締め出された運び売り（妨害。TradeLedger） */
  carryExcluded: number;
  carrySold: number;
  /** 道中で傷んだ・食べた分は数えず、出た時の量に対して届いて売れた割合を見る */
  tripMeters: number;
  tripEnergy: number;
  /** 途中で倒れた・時間切れで引き返した道中 */
  tripsAbandoned: number;
  /** 聞き伝えで買い出しの先を知った */
  sourceHeard: number;
  /** 運んで売る成功が重なって担い手になった人・その人が率いた隊商 */
  carriersBorn: number;
  patternCaravans: number;
  /** 協定（関係値）から出た隊商 */
  pactCaravans: number;
  /** 繰り返し歩かれて踏み固められた道（足の街道）・街道を通った道中 */
  footRoads: number;
  roadTrips: number;
  /** 市の発火条件の内訳（領域の見直しごと）：買いたい住人が足りない・開く人（商人・仲介屋・余りのある売り手）がいない・開いた */
  bazaarFewBuyers: number;
  bazaarNoOpener: number;
  bazaarOpened: number;
  bazaarBuyersSum: number;
  bazaarReviews: number;
  /** 余りを集まり場へ持って行った売り手の道中・近くに売り手がいなくて集まり場へ買いに行った道中・集まり場で売れた量 */
  marketSellerTrips: number;
  marketBuyerTrips: number;
  marketSold: number;
  /** 付け値が言い値に近く、間を取って成った売り買い */
  haggles: number;
  /** いちばん安い売り手と言葉が通じず、ほかの売り手から買えた */
  otherSeller: number;
  /** 親が子のために買った食料の量 */
  childBought: number;
  /** 買い出しの失敗の内訳：着いた先に誰もいない・人はいるが余りがない・言葉が通じない・締め出された・払えない・その他・着けなかった（時間切れ・倒れた・ほかの務め） */
  fetchNoOne: number;
  fetchNoSurplus: number;
  fetchLanguage: number;
  fetchBlocked: number;
  fetchMoney: number;
  fetchOther: number;
  fetchUnreached: number;
  /** 買い出しの先で作り手に飢えが伝わった・作り手が売り置きした量 */
  demandTold: number;
  setAsideFood: number;
  /** 売れた先を覚えて、同じ道をまた運ぶことにした回数 */
  routeKept: number;
  /** ひとりが重ねた運ぶことの成功の最多・一本の道に積み重なった成功の最多・道の型を継いで担い手になった人 */
  bestCarrySuccess: number;
  bestRouteOk: number;
  carriersFromRoute: number;
  /** 担い手が隊商を出せなかった理由：住まいか行き先が領域でない・住人から買い集める余りがない */
  caravanNoEnds: number;
  caravanNoCargo: number;
}

export function createCarryStats(): CarryStats {
  return {
    fetchTrips: 0, fetchOk: 0, fetchEmpty: 0, fetchFood: 0,
    carryTrips: 0, carryOk: 0, carryFail: 0, carryExcluded: 0, carrySold: 0,
    tripMeters: 0, tripEnergy: 0, tripsAbandoned: 0, sourceHeard: 0,
    carriersBorn: 0, patternCaravans: 0, pactCaravans: 0, footRoads: 0, roadTrips: 0,
    bazaarFewBuyers: 0, bazaarNoOpener: 0, bazaarOpened: 0, bazaarBuyersSum: 0, bazaarReviews: 0,
    marketSellerTrips: 0, marketBuyerTrips: 0, marketSold: 0, haggles: 0, otherSeller: 0, childBought: 0,
    fetchNoOne: 0, fetchNoSurplus: 0, fetchLanguage: 0, fetchBlocked: 0, fetchMoney: 0, fetchOther: 0, fetchUnreached: 0, demandTold: 0, setAsideFood: 0, routeKept: 0, bestCarrySuccess: 0, bestRouteOk: 0, carriersFromRoute: 0, caravanNoEnds: 0, caravanNoCargo: 0,
  };
}

const tally = (): PriceTally => ({ n: 0, sum: 0, sumSq: 0, min: Infinity, max: 0, bins: new Array(PRICE_BINS.length + 1).fill(0) });

export interface CommerceStats {
  /** 成った売り買い（品目別）・動いた量・動いた塩貨 */
  trades: Record<TradeKind, number>;
  volume: Record<TradeKind, number>;
  coin: Record<TradeKind, number>;
  prices: Record<TradeKind, PriceTally>;
  /** 成らなかった理由：近くに売り手がいない・言い値と付け値が合わない・払えない */
  noSeller: Record<TradeKind, number>;
  priceGap: Record<TradeKind, number>;
  noMoney: Record<TradeKind, number>;
  /** 種族を越えた売り買い */
  crossSpecies: number;
  /** 食料の入手の内訳（量）：自分の蓄え・親の蓄え・買った・施し・溜め場（概念） */
  foodOwn: number;
  foodFromParent: number;
  foodBought: number;
  foodCharity: number;
  charityGifts: number;
  /** 食べたいのに、どこからも食べられなかった回数 */
  foodUnmet: number;
  /** 蓄えの傷みで失われた食料 */
  foodRotted: number;
  /** 貨幣相続：相続した死・子へ渡った塩貨・子がいなくて消えた塩貨・蓄え（食料と品物）が子へ渡った死 */
  inheritances: number;
  inheritedCoin: number;
  vanishedCoin: number;
  larderPassed: number;
  carry: CarryStats;
  /** 道（住まいと行き先の500m区画の組）ごとの、運んで売れた回数。誰が運んでも積み重なる成功の型 */
  routeOk: Record<string, number>;
  /** 取引記録と経済不戦協定（TradeLedger） */
  ledger: LedgerState;
  /** 取引の内訳（外から数えるだけ。TradeTrace） */
  trace: TradeTrace;
}

export function createCommerceStats(): CommerceStats {
  const per = <T>(f: () => T): Record<TradeKind, T> =>
    Object.fromEntries(TRADE_KINDS.map((k) => [k, f()])) as Record<TradeKind, T>;
  return {
    trades: per(() => 0),
    volume: per(() => 0),
    coin: per(() => 0),
    prices: per(tally),
    noSeller: per(() => 0),
    priceGap: per(() => 0),
    noMoney: per(() => 0),
    crossSpecies: 0,
    foodOwn: 0,
    foodFromParent: 0,
    foodBought: 0,
    foodCharity: 0,
    charityGifts: 0,
    foodUnmet: 0,
    foodRotted: 0,
    inheritances: 0,
    inheritedCoin: 0,
    vanishedCoin: 0,
    larderPassed: 0,
    carry: createCarryStats(),
    routeOk: {},
    ledger: createLedgerState(),
    trace: createTradeTrace(),
  };
}

export function notePrice(t: PriceTally, price: number, first: number): void {
  t.n++;
  t.sum += price;
  t.sumSq += price * price;
  t.min = Math.min(t.min, price);
  t.max = Math.max(t.max, price);
  const r = price / first;
  let i = 0;
  while (i < PRICE_BINS.length && r >= PRICE_BINS[i]) i++;
  t.bins[i]++;
}
