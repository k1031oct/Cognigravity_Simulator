/**
 * 都市倉庫の食料品目（v3.6 食料の細分化）
 *
 * 生食料6品目と、それぞれを塩蔵・発酵した保存食6品目を持つ。品目ごとに傷みやすさが違い、
 * 生食料は平均すると1生活日に約35%、保存食は約2%が腐敗する（v3_5.md 2.2 の値を品目平均として保つ）。
 *
 * 1ユニット = 人間1人の1生活日の食事（DAILY_FOOD_PER_CAPITA）。
 */

import type { EcoSpeciesId } from './ecologyAndIndustries';

export type RawFoodId = 'fish' | 'meat' | 'eggs' | 'kelp' | 'greens' | 'milk';
export type PreservedFoodId =
  | 'salted_fish'
  | 'cured_meat'
  | 'salted_eggs'
  | 'fermented_kelp'
  | 'pickled_greens'
  | 'goat_cheese';
export type FoodItemId = RawFoodId | PreservedFoodId;

export interface FoodItemDefinition {
  id: FoodItemId;
  label: string;
  kind: 'raw' | 'preserved';
  /** 1生活日あたりの腐敗率 */
  dailyRot: number;
  /** 生食料の場合：塩蔵・発酵した先の保存食 */
  preservesInto?: PreservedFoodId;
}

export const FOOD_ITEMS: readonly FoodItemDefinition[] = [
  // 生食料（傷みやすい順に食べ、傷みやすい順に塩蔵へ回す）
  { id: 'milk', label: 'ヤギ乳', kind: 'raw', dailyRot: 0.5, preservesInto: 'goat_cheese' },
  { id: 'fish', label: '鮮魚', kind: 'raw', dailyRot: 0.45, preservesInto: 'salted_fish' },
  { id: 'meat', label: '獣肉', kind: 'raw', dailyRot: 0.35, preservesInto: 'cured_meat' },
  { id: 'kelp', label: '生海藻', kind: 'raw', dailyRot: 0.35, preservesInto: 'fermented_kelp' },
  { id: 'greens', label: '野草・潮待ち草', kind: 'raw', dailyRot: 0.3, preservesInto: 'pickled_greens' },
  { id: 'eggs', label: '高級卵', kind: 'raw', dailyRot: 0.15, preservesInto: 'salted_eggs' },
  // 保存食
  { id: 'pickled_greens', label: '塩漬け野草', kind: 'preserved', dailyRot: 0.03 },
  { id: 'fermented_kelp', label: '海藻ペースト', kind: 'preserved', dailyRot: 0.025 },
  { id: 'salted_fish', label: '塩漬け魚', kind: 'preserved', dailyRot: 0.02 },
  { id: 'goat_cheese', label: 'ヤギのチーズ', kind: 'preserved', dailyRot: 0.02 },
  { id: 'cured_meat', label: '干し肉', kind: 'preserved', dailyRot: 0.015 },
  { id: 'salted_eggs', label: '塩卵', kind: 'preserved', dailyRot: 0.01 },
];

export const RAW_FOOD_ITEMS = FOOD_ITEMS.filter((f) => f.kind === 'raw');
export const PRESERVED_FOOD_ITEMS = FOOD_ITEMS.filter((f) => f.kind === 'preserved');

/** 野生の生態系種から獲れる生食料 */
export const SPECIES_FOOD_ITEM: Partial<Record<EcoSpeciesId, RawFoodId>> = {
  mirror_sardine: 'fish',
  glow_minnow: 'fish',
  migratory_shoal: 'fish',
  twobreath_crab: 'fish',
  shellback_turtle: 'eggs',
  lantern_kelp: 'kelp',
  white_serow: 'meat',
  white_serow_high: 'meat',
  rock_sheep: 'meat',
  rock_sheep_low: 'meat',
  forest_deer: 'meat',
  tide_grass: 'greens',
  tide_grass_inland: 'greens',
  salt_goat: 'milk',
};

export function createEmptyFoodStock(): Record<FoodItemId, number> {
  return Object.fromEntries(FOOD_ITEMS.map((f) => [f.id, 0])) as Record<FoodItemId, number>;
}
