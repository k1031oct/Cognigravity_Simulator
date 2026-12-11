/**
 * 売り買いと運搬の型（docs/necessities-commerce-spec-2026-12-11.md 2〜4章）
 *
 * 値段はシステムが決めない。一人ひとりが「この品はこのくらいで売り買いされる」と覚えている値（priceSeen）を持ち、
 * 売り手と買い手が出会ったときの言い値と付け値の釣り合いで売り買いが成り、成った値段がお互いの覚えを動かす。
 * 世界の側に置くのは外から数えるための累計だけ（市場価格のような集計値を世界の内側に持たない）。
 */

export type GoodKind = 'gloves' | 'tool' | 'weapon' | 'mistWater' | 'gear';
export const GOOD_KINDS: readonly GoodKind[] = ['gloves', 'tool', 'weapon', 'mistWater', 'gear'];
export type TradeKind = 'food' | GoodKind;
export const TRADE_KINDS: readonly TradeKind[] = ['food', ...GOOD_KINDS];

/** 生まれたばかりの世界で人が覚えている値段（塩貨。食料は1ユニット）。以後は売り買いの記録だけが動かす */
export const FIRST_PRICES: Record<TradeKind, number> = { food: 0.5, gloves: 4, tool: 2, weapon: 3, mistWater: 2, gear: 3 };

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
