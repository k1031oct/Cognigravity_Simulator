/**
 * 需要と供給で上下する値段（食料と物品）
 *
 * PRICE_UPDATE_TICKS ごとに、その間の需要と供給の釣り合いで値段を少しずつ動かす（模索過程）。
 *  - 食料：その間に食べた量（需要）と納められた量（供給）の比、および倉庫の在庫日数と目標日数の差。
 *          食べる量が納める量を上回る・在庫が目標を割るほど値上がりする
 *  - 物品（手袋・道具・武具・霧水）：その間に「買いたい」と課題を持った人数（需要）と市場の在庫（供給）の差
 * 値段は基準値の FLOOR〜CEILING 倍の範囲で動く。
 *
 * 値上がりした品の作り手は稼ぎが増えるため、職業の割り振り（JobAssignment）で作り手の枠が広がり、
 * 供給が増えて値段が戻る。値下がりすれば作り手が減る。こうして値段は一定の値の周りを行き来する。
 */

import type { SimulationWorldState } from '../models/WorldState';
import { FOOD_BASE_PRICE } from './FoodMarket';
import { clamp } from '../utils/math';

export type GoodKind = 'gloves' | 'tool' | 'weapon' | 'mistWater' | 'gear';
export const GOOD_KINDS: readonly GoodKind[] = ['gloves', 'tool', 'weapon', 'mistWater', 'gear'];

/** 物品の基準値（塩貨） */
export const BASE_ITEM_PRICES: Record<GoodKind, number> = { gloves: 4, tool: 2, weapon: 3, mistWater: 2, gear: 3 };

/** 値段を見直す間隔（ティック） */
export const PRICE_UPDATE_TICKS = 10;
/** 1回の見直しで動く速さ（需給の偏り1あたりの対数変化） */
const FOOD_PRICE_SPEED = 0.12;
const ITEM_PRICE_SPEED = 0.05;
/** 値段が動く範囲（基準値に対する倍率） */
const PRICE_FLOOR = 0.25;
const PRICE_CEILING = 5;
/** 食料市場が目標とする在庫日数 */
const FOOD_TARGET_STOCK_DAYS = 1.5;

export interface MarketState {
  /** 品目ごとの今の値段（塩貨） */
  itemPrices: Record<GoodKind, number>;
  /** 今の見直し期間に食べられた食料と、納められた食料 */
  foodConsumed: number;
  foodProduced: number;
  /** 今の見直し期間に「買いたい」と課題を持った延べ人数 */
  wanted: Record<GoodKind, number>;
}

export function createMarketState(): MarketState {
  return {
    itemPrices: { ...BASE_ITEM_PRICES },
    foodConsumed: 0,
    foodProduced: 0,
    wanted: { gloves: 0, tool: 0, weapon: 0, mistWater: 0, gear: 0 },
  };
}

/** 市場の在庫 */
export function goodStock(state: SimulationWorldState, kind: GoodKind): number {
  switch (kind) {
    case 'gloves':
    case 'gear':
      // 手袋と防護具は、工房の量産品（goodsStock）から作られる
      return state.goodsStock;
    case 'tool':
      return state.warehouse.tools;
    case 'weapon':
      return state.warehouse.weapons;
    case 'mistWater':
      return state.kirimizuStock;
  }
}

/** 値段の基準値に対する比 */
export function priceRatio(state: SimulationWorldState, kind: GoodKind | 'food'): number {
  if (kind === 'food') return state.foodPrice / FOOD_BASE_PRICE;
  return state.market.itemPrices[kind] / BASE_ITEM_PRICES[kind];
}

/**
 * 値段が作り手の稼ぎを通じて職業の割り振りに与える倍率（値上がりで作り手の枠が広がる）。
 * 値段の比の平方根（0.5〜2）。
 */
export function priceJobSignal(state: SimulationWorldState, kind: GoodKind | 'food'): number {
  return clamp(Math.sqrt(priceRatio(state, kind)), 0.5, 2);
}

/** 毎ティック呼ぶ。PRICE_UPDATE_TICKS ごとに需給で値段を動かし、期間の集計を空にする */
export function updateMarketPrices(state: SimulationWorldState, dailyFoodNeed: number): void {
  if (state.tick % PRICE_UPDATE_TICKS !== 0) return;
  const m = state.market;

  // 食料：食べる量と納める量の比（流れ）と、在庫日数の過不足（蓄え）の両方を見る
  if (state.lastFedHumans > 0 && dailyFoodNeed > 0) {
    const flow = Math.log(clamp((m.foodConsumed + 0.01) / (m.foodProduced + 0.01), 0.25, 4));
    const stockGap = clamp((FOOD_TARGET_STOCK_DAYS - state.foodSufficiency) / FOOD_TARGET_STOCK_DAYS, -1, 1);
    const excess = clamp(0.5 * flow + 0.5 * stockGap, -1, 1);
    state.foodPrice = clamp(
      state.foodPrice * Math.exp(FOOD_PRICE_SPEED * excess),
      FOOD_BASE_PRICE * PRICE_FLOOR,
      FOOD_BASE_PRICE * PRICE_CEILING
    );
  }

  // 物品：買いたい人数と在庫の差
  for (const kind of GOOD_KINDS) {
    const wanted = m.wanted[kind];
    const stock = goodStock(state, kind);
    const excess = (wanted - stock) / (wanted + stock + 1);
    m.itemPrices[kind] = clamp(
      m.itemPrices[kind] * Math.exp(ITEM_PRICE_SPEED * excess),
      BASE_ITEM_PRICES[kind] * PRICE_FLOOR,
      BASE_ITEM_PRICES[kind] * PRICE_CEILING
    );
    m.wanted[kind] = 0;
  }
  m.foodConsumed = 0;
  m.foodProduced = 0;
}
