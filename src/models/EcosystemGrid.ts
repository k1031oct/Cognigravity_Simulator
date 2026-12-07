/**
 * 三領域の生態系パッチと都市倉庫在庫モデル（v3_5.md 第2節）
 *
 * - 各領域（海・山・汽水）に PATCHES_PER_ZONE 個のパッチが x 方向へ並ぶ。
 * - 各パッチはその領域に棲む種のバイオマス B_k を持ち、MacroTick ごとにロジスティック成長する：
 *     ΔB = r · B · (1 − B/K) · EnvMod(tide, mist) − Harvest
 * - B < 0.15K のパッチは枯渇状態（採取不可・繁殖半減）。隣接パッチに B > 0.5K の群れがあれば微量に再定着する。
 * - 都市倉庫の生食料は1日35%、保存食は1日2%が腐敗する。
 *
 * DOM・Canvas に依存しない純粋 TypeScript。乱数は使わない（決定論的）。
 */

import {
  DEPLETION_RATIO,
  ECO_SPECIES,
  ECOLOGY_MACRO_TICK,
  PATCH_ACCESSIBILITY,
  FOOD_DAY_TICKS,
  PATCHES_PER_ZONE,
  RECOLONIZE_FLOW_RATIO,
  RECOLONIZE_SOURCE_RATIO,
} from '../data/ecologyAndIndustries';
import type { EcoProduct, EcoSpeciesDefinition, EcoSpeciesId } from '../data/ecologyAndIndustries';

/** 1種の全パッチのバイオマス */
export interface SpeciesBiomass {
  speciesId: EcoSpeciesId;
  /** パッチごとのバイオマス B（長さ PATCHES_PER_ZONE） */
  patches: number[];
}

export interface EcosystemState {
  species: SpeciesBiomass[];
  /** 浅瀬の珊瑚棚（養殖）の開発度 0〜1 */
  aquacultureLevel: number;
  /** 段々畑・牧草地の開発度 0〜1 */
  farmlandLevel: number;
}

/** 都市倉庫の資源インベントリ（v3_5.md 2.2） */
export interface WarehouseInventory {
  /** 生食料（鮮魚・生海藻・野草・獣肉・乳）。1日35%腐敗 */
  rawFood: number;
  /** 保存食（塩漬け魚・海藻ペースト・チーズ）。1日2%腐敗 */
  preservedFood: number;
  /** 原石潮珀 */
  rawShiohaku: number;
  /** 鋳造塩貨 */
  saltCurrency: number;
  /** 建材・武具材（黒木・獣骨・亜鉛） */
  materials: number;
  /** 霧水原料（霧吸い苔） */
  mistMoss: number;
  /** 冷却薬草（無影シダ） */
  herbs: number;
  /** 可燃アシ茎 */
  reeds: number;
  /** 原石珊瑚 */
  coral: number;
  /** 道具（亜鉛手袋・骨笛・風鈴） */
  tools: number;
  /** 武具（黒木槍・煙幕筒・共鳴鈴） */
  weapons: number;
}

/** 1回の採取で獲り尽くせる下限（K に対する割合）。枯渇線 DEPLETION_RATIO より低い */
const OVERHARVEST_FLOOR_RATIO = 0.1;

/** 1日あたりの腐敗率 */
export const RAW_FOOD_DAILY_ROT = 0.35;
export const PRESERVED_FOOD_DAILY_ROT = 0.02;

const MACRO_TICKS_PER_DAY = FOOD_DAY_TICKS / ECOLOGY_MACRO_TICK;
const RAW_KEEP_PER_MACRO = Math.pow(1 - RAW_FOOD_DAILY_ROT, 1 / MACRO_TICKS_PER_DAY);
const PRESERVED_KEEP_PER_MACRO = Math.pow(1 - PRESERVED_FOOD_DAILY_ROT, 1 / MACRO_TICKS_PER_DAY);

const SPECIES_BY_ID = new Map<EcoSpeciesId, EcoSpeciesDefinition>(
  ECO_SPECIES.map((d) => [d.id, d])
);

export function getSpeciesDefinition(id: EcoSpeciesId): EcoSpeciesDefinition {
  const def = SPECIES_BY_ID.get(id);
  if (!def) throw new Error(`未定義の生態系種: ${id}`);
  return def;
}

/** 初期生態系（各パッチ K の80%）を生成する */
export function createInitialEcosystem(): EcosystemState {
  return {
    species: ECO_SPECIES.map((d) => ({
      speciesId: d.id,
      patches: Array.from({ length: PATCHES_PER_ZONE }, () => d.carryingCapacity * 0.8),
    })),
    aquacultureLevel: 0,
    farmlandLevel: 0,
  };
}

export function createInitialWarehouse(): WarehouseInventory {
  return {
    rawFood: 0,
    preservedFood: 0,
    rawShiohaku: 0,
    saltCurrency: 0,
    materials: 0,
    mistMoss: 0,
    herbs: 0,
    reeds: 0,
    coral: 0,
    tools: 0,
    weapons: 0,
  };
}

/** 枯渇状態か（採取不可） */
export function isPatchDepleted(def: EcoSpeciesDefinition, biomass: number): boolean {
  return biomass < DEPLETION_RATIO * def.carryingCapacity;
}

function envModifier(def: EcoSpeciesDefinition, tideLevel: number, mistLevel: number): number {
  if (def.envModifier === 'mist_double') return mistLevel > 0.65 ? 2 : 1;
  if (def.envModifier === 'tide_change') {
    // 潮位が中間（満ち引きが最も速い時）ほど成長が促進される
    return 1 + 0.5 * (1 - Math.abs(tideLevel - 0.5) * 2);
  }
  return 1;
}

/** MacroTick 1回分の自然繁殖と再定着を進める */
export function growEcosystem(eco: EcosystemState, tideLevel: number, mistLevel: number): void {
  for (const sp of eco.species) {
    const def = getSpeciesDefinition(sp.speciesId);
    const K = def.carryingCapacity;
    const mod = envModifier(def, tideLevel, mistLevel);
    const before = [...sp.patches];
    for (let p = 0; p < sp.patches.length; p++) {
      const B = before[p];
      const depletedFactor = isPatchDepleted(def, B) ? 0.5 : 1;
      let next = B + def.growthRate * B * (1 - B / K) * mod * depletedFactor;
      if (isPatchDepleted(def, B)) {
        const neighbors = [before[p - 1], before[p + 1]].filter((v) => v !== undefined);
        if (neighbors.some((v) => v > RECOLONIZE_SOURCE_RATIO * K)) {
          next += RECOLONIZE_FLOW_RATIO * K;
        }
      }
      sp.patches[p] = Math.max(0, Math.min(K, next));
    }
  }
}

/**
 * 指定した産出物を持つ種から、合計 effort ユニットぶんの採取を試みる。
 * 枯渇していないパッチから、バイオマス × 種の狙われやすさ × パッチの行きやすさ に比例して配分する。
 * 1回で取れるのはパッチの K の一部まで（群れが減るほど取りにくい = 単位努力あたり漁獲の低下）。
 * 戻り値は実際に採取できたユニット数。
 */
export function harvestProduct(eco: EcosystemState, product: EcoProduct, effort: number): number {
  if (effort <= 0) return 0;
  const targets: {
    sp: SpeciesBiomass;
    def: EcoSpeciesDefinition;
    p: number;
    avail: number;
    pull: number;
  }[] = [];
  for (const sp of eco.species) {
    const def = getSpeciesDefinition(sp.speciesId);
    if (def.product !== product) continue;
    for (let p = 0; p < sp.patches.length; p++) {
      const B = sp.patches[p];
      if (isPatchDepleted(def, B)) continue;
      // 枯渇線を少し割り込むまで獲り尽くせる（乱獲）。割り込んだパッチは次から枯渇状態になる
      const avail = Math.max(0, B - OVERHARVEST_FLOOR_RATIO * def.carryingCapacity);
      const pull = B * (def.harvestPreference ?? 1) * (PATCH_ACCESSIBILITY[p] ?? 1);
      targets.push({ sp, def, p, avail, pull });
    }
  }
  const totalPull = targets.reduce((s, t) => s + t.pull, 0);
  if (totalPull <= 0) return 0;

  let taken = 0;
  for (const t of targets) {
    const share = effort * (t.pull / totalPull);
    // 群れの密度が下がるほど同じ努力で取れる量が減る
    const density = t.sp.patches[t.p] / t.def.carryingCapacity;
    const amount = Math.min(t.avail, share * Math.min(1, density / 0.5));
    t.sp.patches[t.p] -= amount;
    taken += amount;
  }
  return taken;
}

/** MacroTick 1回分の倉庫在庫の腐敗を進める */
export function decayWarehouse(wh: WarehouseInventory): void {
  wh.rawFood *= RAW_KEEP_PER_MACRO;
  wh.preservedFood *= PRESERVED_KEEP_PER_MACRO;
  if (wh.rawFood < 0.02) wh.rawFood = 0;
  if (wh.preservedFood < 0.02) wh.preservedFood = 0;
}

/** 人間不在の廃墟となった都市倉庫が雨風と潮で風化し土へ還る処理（毎ティック） */
export function weatherAbandonedWarehouse(wh: WarehouseInventory): void {
  const keys = Object.keys(wh) as (keyof WarehouseInventory)[];
  for (const k of keys) {
    if (wh[k] <= 0) continue;
    wh[k] = wh[k] * 0.985 - 0.04;
    if (wh[k] < 0.05) wh[k] = 0;
  }
}

/** 野生バイオマス残存率（全種・全パッチの B/K 平均、0〜1） */
export function wildBiomassIndex(eco: EcosystemState): number {
  let sum = 0;
  let n = 0;
  for (const sp of eco.species) {
    const K = getSpeciesDefinition(sp.speciesId).carryingCapacity;
    for (const B of sp.patches) {
      sum += B / K;
      n++;
    }
  }
  return n > 0 ? sum / n : 0;
}

/** 枯渇状態のパッチ数 */
export function countDepletedPatches(eco: EcosystemState): number {
  let n = 0;
  for (const sp of eco.species) {
    const def = getSpeciesDefinition(sp.speciesId);
    for (const B of sp.patches) if (isPatchDepleted(def, B)) n++;
  }
  return n;
}
