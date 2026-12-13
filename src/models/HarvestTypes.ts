/**
 * 素材採取の世界の状態（docs/harvest-definition-spec-2026-12-13.md）
 *
 * 素材と作った品の時価（売り買いで動く）と、外から数えるための記録（採取件数・取引・開発・枯渇と回復）を持つ。
 * 記録は世界の内側の判断には使わない。
 */

import type { MaterialId } from '../data/materials';
import { BASE_GOOD_PRICE, BASE_MATERIAL_PRICE, type CraftKind } from '../data/harvestDefinitions';
import type { EcoSpeciesId } from '../data/ecologyAndIndustries';
import type { Species } from './types';

/** 素材を得た道筋：その場の採取・狩り／職の仕事（漁師・猟師）／自分の食べる分を採る／脅威を仕留める */
export type HarvestRoute = 'trip' | 'work' | 'forage' | 'threat';
export const HARVEST_ROUTES: readonly HarvestRoute[] = ['trip', 'work', 'forage', 'threat'];
export const HARVEST_ROUTE_LABEL: Record<HarvestRoute, string> = { trip: 'その場の採取・狩り', work: '漁師・猟師の仕事', forage: '自分の食べる分', threat: '脅威の討伐' };

export interface HarvestStats {
  /** 素材を得た件数（道筋別・種族別） */
  acquisitions: Record<HarvestRoute, number>;
  acquisitionsBySpecies: Record<Species, number>;
  /** 得た素材の体積（L、マテリアル別） */
  materials: Partial<Record<MaterialId, number>>;
  /** 採取定義ごとの件数と台帳から獲った量 */
  byDef: Record<string, { count: number; taken: number }>;
  /** その場の採取・狩りに出た回数と、狩りで仕留め損ねた回数 */
  trips: number;
  huntsMissed: number;
  /** 素材の売り買い（現物）：成立・塩貨・売り手が見つからない */
  materialSales: number;
  materialCoins: number;
  materialNoSeller: number;
  /** 作った数（作り方別）と、作った品の売れた数（種類別） */
  made: Record<string, number>;
  madeBySpecies: Record<Species, number>;
  goodsSold: Partial<Record<CraftKind, number>>;
  /** 開発（作り方が初めて作られた時） */
  developed: { recipe: string; tick: number; by: number; species: Species }[];
  /** 薬として使った回数 */
  remedies: { salt: number; wound: number };
  /** 台帳のパッチが枯渇線を割った回数・枯渇から戻った回数（種別） */
  depleted: Partial<Record<EcoSpeciesId, number>>;
  recovered: Partial<Record<EcoSpeciesId, number>>;
  /** 個人の採取（すべての道筋）で台帳から獲った量（種別） */
  personalTaken: Partial<Record<EcoSpeciesId, number>>;
}

export interface HarvestWorld {
  /** 素材の時価（塩貨 / L） */
  prices: Partial<Record<MaterialId, number>>;
  /** 作った品の時価（塩貨 / 個） */
  goodPrices: Record<Exclude<CraftKind, 'weapon' | 'tool'>, number>;
  /** 前回見た時に枯渇していたパッチ（種別） */
  depletedPrev: Partial<Record<EcoSpeciesId, boolean[]>>;
  stats: HarvestStats;
}

export function createHarvestWorld(): HarvestWorld {
  return {
    prices: { ...BASE_MATERIAL_PRICE },
    goodPrices: { ...BASE_GOOD_PRICE },
    depletedPrev: {},
    stats: {
      acquisitions: { trip: 0, work: 0, forage: 0, threat: 0 },
      acquisitionsBySpecies: { human: 0, abyssal: 0, highlander: 0 },
      materials: {},
      byDef: {},
      trips: 0,
      huntsMissed: 0,
      materialSales: 0,
      materialCoins: 0,
      materialNoSeller: 0,
      made: {},
      madeBySpecies: { human: 0, abyssal: 0, highlander: 0 },
      goodsSold: {},
      developed: [],
      remedies: { salt: 0, wound: 0 },
      depleted: {},
      recovered: {},
      personalTaken: {},
    },
  };
}
