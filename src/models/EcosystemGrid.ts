/**
 * 三領域の生態系パッチと都市倉庫在庫モデル（v3_5.md 第2節）
 *
 * - 各領域（海・山・汽水）に PATCHES_PER_ZONE 個のパッチが x 方向へ並ぶ。
 * - 各パッチはその領域に棲む種のバイオマス B_k を持ち、MacroTick ごとにロジスティック成長する：
 *     ΔB = r · B · (1 − B/K) · EnvMod(tide, mist) − Harvest
 * - B < 0.15K のパッチは枯渇状態（採取不可・繁殖半減）。隣接パッチに B > 0.5K の群れがあれば微量に再定着する。
 * - 帯5・帯6の食料の種には、獲られない沖・深みから稚魚や胞子が届く（ΔB に SEA_INFLOW_RATIO · K · (1 − B/K) を足す。枯渇していても届く）。
 * - 都市倉庫の食料は品目ごと（data/foodItems.ts）に持ち、毎ティック品目ごとの速さで腐敗する
 *   （生食料は平均1日約35%、保存食は約2%）。
 *
 * DOM・Canvas に依存しない純粋 TypeScript。乱数は使わない（決定論的）。
 */

import {
  DEPLETION_RATIO,
  ECO_SPECIES,
  PATCH_ACCESSIBILITY,
  FOOD_DAY_TICKS,
  PATCHES_PER_ZONE,
  RECOLONIZE_FLOW_RATIO,
  RECOLONIZE_SOURCE_RATIO,
  SEA_INFLOW_BANDS,
  SEA_INFLOW_RATIO,
} from '../data/ecologyAndIndustries';
import type { EcoProduct, EcoSpeciesDefinition, EcoSpeciesId } from '../data/ecologyAndIndustries';
import {
  FOOD_ITEMS,
  PRESERVED_FOOD_ITEMS,
  RAW_FOOD_ITEMS,
  SPECIES_FOOD_ITEM,
  createEmptyFoodStock,
} from '../data/foodItems';
import type { FoodItemId, PreservedFoodId, RawFoodId } from '../data/foodItems';
import { addDetritusToPatch, createDecomposerState, nutrientGrowthFactor } from './DecomposerLayer';
import type { DecomposerState } from './DecomposerLayer';
import type { LandPlots } from '../engine/LandPlots';
import { BAND_DEFINITIONS } from '../data/biomes';
import { HARVEST_RESIDUE, NUTRIENT_UPTAKE, WILD_TURNOVER } from '../data/decomposerConstants';

/** 1種の全パッチのバイオマス */
export interface SpeciesBiomass {
  speciesId: EcoSpeciesId;
  /** パッチごとのバイオマス B（長さ PATCHES_PER_ZONE） */
  patches: number[];
}

export interface EcosystemState {
  species: SpeciesBiomass[];
  /** 区画ごとの土地の状態（珊瑚棚・段々畑・牧草地の開発度と残りの実り。engine/LandPlots）。世界で一つの開発度は持たない */
  plots: LandPlots;
  /** 分解者層（パッチごとのデトリタス・分解者・栄養塩・濁りと、記憶の断片。DecomposerLayer） */
  decomposer: DecomposerState;
}

/** 都市倉庫の資源インベントリ（v3_5.md 2.2） */
export interface WarehouseInventory {
  /** 品目ごとの食料在庫（生食料6品目・保存食6品目、data/foodItems.ts） */
  food: Record<FoodItemId, number>;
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
  /** 工房の量産品（亜鉛手袋・防護具） */
  wares: number;
  /** 精製霧水 */
  mistWater: number;
}

/** 1回の採取で獲り尽くせる下限（K に対する割合）。枯渇線 DEPLETION_RATIO より低い */
const OVERHARVEST_FLOOR_RATIO = 0.1;

/** 品目ごとの1ティックあたりの残存率（1生活日の腐敗率から換算） */
const KEEP_PER_TICK = Object.fromEntries(
  FOOD_ITEMS.map((f) => [f.id, Math.pow(1 - f.dailyRot, 1 / FOOD_DAY_TICKS)])
) as Record<FoodItemId, number>;

const SPECIES_BY_ID = new Map<EcoSpeciesId, EcoSpeciesDefinition>(
  ECO_SPECIES.map((d) => [d.id, d])
);

export function getSpeciesDefinition(id: EcoSpeciesId): EcoSpeciesDefinition {
  const def = SPECIES_BY_ID.get(id);
  if (!def) throw new Error(`未定義の生態系種: ${id}`);
  return def;
}

/** 初期生態系（各パッチ K の80%）を生成する */
/** patchesPerZone：規模が大きいワールドほど、各領域のパッチ（野生の生息地）が多い */
export function createInitialEcosystem(patchesPerZone: number = PATCHES_PER_ZONE): EcosystemState {
  return {
    species: ECO_SPECIES.map((d) => ({
      speciesId: d.id,
      patches: Array.from({ length: patchesPerZone }, () => d.carryingCapacity * 0.8),
    })),
    plots: {},
    decomposer: createDecomposerState(patchesPerZone),
  };
}

export function createInitialWarehouse(): WarehouseInventory {
  return {
    food: createEmptyFoodStock(),
    rawShiohaku: 0,
    saltCurrency: 0,
    materials: 0,
    mistMoss: 0,
    herbs: 0,
    reeds: 0,
    coral: 0,
    tools: 0,
    weapons: 0,
    wares: 0,
    mistWater: 0,
  };
}

/** 枯渇状態か（採取不可） */
export function isPatchDepleted(def: EcoSpeciesDefinition, biomass: number): boolean {
  return biomass < DEPLETION_RATIO * def.carryingCapacity;
}

/** 沖・深みからの流れ込みの割合。帯5・帯6の食料の種だけに届き、ほかの種は0 */
function seaInflowRatio(def: EcoSpeciesDefinition): number {
  return def.product === 'rawFood' && SEA_INFLOW_BANDS.includes(def.band) ? SEA_INFLOW_RATIO : 0;
}

function envModifier(def: EcoSpeciesDefinition, tideLevel: number, mistLevel: number): number {
  if (def.envModifier === 'mist_double') return mistLevel > 0.65 ? 2 : 1;
  if (def.envModifier === 'tide_change') {
    // 潮位が中間（満ち引きが最も速い時）ほど成長が促進される
    return 1 + 0.5 * (1 - Math.abs(tideLevel - 0.5) * 2);
  }
  return 1;
}

/**
 * MacroTick 1回分の自然繁殖と再定着を進める。
 * 成長は同じ帯域・パッチの分解者層の栄養塩に応じた倍率で押し上げられ、伸びたぶんだけ栄養塩を吸い上げる
 * （栄養塩が尽きれば基礎率まで落ちる＝回復が循環に置き換わる）。野生の入れ替わりで出る死骸・落ち葉はデトリタスへ。
 * 沖・深みからの流れ込みは外から届く分なので、この場の栄養塩は吸い上げない。沖の元は減らない前提。
 */
export function growEcosystem(eco: EcosystemState, tideLevel: number, mistLevel: number): void {
  const dec = eco.decomposer;
  for (const sp of eco.species) {
    const def = getSpeciesDefinition(sp.speciesId);
    const K = def.carryingCapacity;
    const mod = envModifier(def, tideLevel, mistLevel);
    const inflow = seaInflowRatio(def);
    const row = dec.cells[def.band];
    const before = [...sp.patches];
    for (let p = 0; p < sp.patches.length; p++) {
      const B = before[p];
      const cell = row[Math.min(p, row.length - 1)];
      const depletedFactor = isPatchDepleted(def, B) ? 0.5 : 1;
      const growth = def.growthRate * B * (1 - B / K) * mod * depletedFactor * nutrientGrowthFactor(cell);
      let next = B + growth;
      if (inflow > 0) next += inflow * K * (1 - B / K);
      if (isPatchDepleted(def, B)) {
        const neighbors = [before[p - 1], before[p + 1]].filter((v) => v !== undefined);
        if (neighbors.some((v) => v > RECOLONIZE_SOURCE_RATIO * K)) {
          next += RECOLONIZE_FLOW_RATIO * K;
        }
      }
      sp.patches[p] = Math.max(0, Math.min(K, next));
      if (growth > 0) cell.nutrients = Math.max(0, cell.nutrients - growth * NUTRIENT_UPTAKE);
      const turnover = WILD_TURNOVER * def.growthRate * sp.patches[p];
      cell.detritus += turnover;
      dec.stats.fromWild += turnover;
    }
  }
}

/**
 * 指定した産出物を持つ種から、合計 effort ユニットぶんの採取を試みる。
 * 枯渇していないパッチから、バイオマス × 種の狙われやすさ × パッチの行きやすさ に比例して配分する。
 * 1回で取れるのはパッチの K の一部まで（群れが減るほど取りにくい = 単位努力あたり漁獲の低下）。
 * 戻り値は実際に採取できたユニット数。
 */
export function harvestProduct(
  eco: EcosystemState,
  product: EcoProduct,
  effort: number,
  onTake?: (speciesId: EcoSpeciesId, amount: number) => void,
  bands: readonly number[] | null = null,
  only: readonly EcoSpeciesId[] | null = null
): number {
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
    if (only ? !only.includes(def.id) : def.product !== product) continue;
    if (bands && !bands.includes(def.band)) continue;
    for (let p = 0; p < sp.patches.length; p++) {
      const B = sp.patches[p];
      if (isPatchDepleted(def, B)) continue;
      // 枯渇線を少し割り込むまで獲り尽くせる（乱獲）。割り込んだパッチは次から枯渇状態になる
      const avail = Math.max(0, B - OVERHARVEST_FLOOR_RATIO * def.carryingCapacity);
      // 帯域の遠さ（山頂・外洋は手が届きにくい）も配分に掛かる
      const pull = B * (def.harvestPreference ?? 1) * (PATCH_ACCESSIBILITY[p] ?? 1) * BAND_DEFINITIONS[def.band].access;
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
    // 採取・狩猟の残渣はその場の分解者層へ
    addDetritusToPatch(eco.decomposer, t.def.band, t.p, amount * HARVEST_RESIDUE);
    eco.decomposer.stats.fromResidue += amount * HARVEST_RESIDUE;
    if (onTake && amount > 0) onTake(t.sp.speciesId, amount);
  }
  return taken;
}

/**
 * 野生から食料を獲り、獲れた種ごとの品目（鮮魚・獣肉・卵・野草・乳・海藻）で倉庫へ入れる。戻り値は採取量。
 * 帯域 bands を渡せばその帯域の群れだけから採る（渡さなければ従来どおり全帯域）。bands の中に rawFood の種がなければ、生態系も倉庫も動かず0を返す
 */
export function harvestWildFood(
  eco: EcosystemState,
  wh: WarehouseInventory,
  effort: number,
  onTake?: (speciesId: EcoSpeciesId, amount: number) => void,
  bands: readonly number[] | null = null
): number {
  return harvestProduct(
    eco,
    'rawFood',
    effort,
    (speciesId, amount) => {
      const item: RawFoodId = SPECIES_FOOD_ITEM[speciesId] ?? 'greens';
      wh.food[item] += amount;
      onTake?.(speciesId, amount);
    },
    bands
  );
}

/** 決まった種（同じ種の群れ違いを含む）だけから採る（個人がその場で採る。素材採取定義）。帯域を渡せばその帯域の群れだけ */
export function harvestSpecies(
  eco: EcosystemState,
  ids: readonly EcoSpeciesId[],
  effort: number,
  onTake?: (speciesId: EcoSpeciesId, amount: number) => void,
  bands: readonly number[] | null = null
): number {
  return harvestProduct(eco, 'rawFood', effort, onTake, bands, ids);
}

/** 生食料の在庫合計 */
export function rawFoodTotal(wh: WarehouseInventory): number {
  let sum = 0;
  for (const f of RAW_FOOD_ITEMS) sum += wh.food[f.id];
  return sum;
}

/** 保存食の在庫合計 */
export function preservedFoodTotal(wh: WarehouseInventory): number {
  let sum = 0;
  for (const f of PRESERVED_FOOD_ITEMS) sum += wh.food[f.id];
  return sum;
}

export function addFood(wh: WarehouseInventory, item: FoodItemId, amount: number): void {
  if (amount > 0) wh.food[item] += amount;
}

/**
 * 倉庫から amount ユニットを取り出す。傷みやすいものから先に取る（生食料 → 保存食）。
 * kind を指定するとその種類（生食料／保存食）だけから取る。戻り値は実際に取れた量。
 */
export function takeFood(
  wh: WarehouseInventory,
  amount: number,
  kind?: 'raw' | 'preserved'
): number {
  let remaining = amount;
  for (const f of FOOD_ITEMS) {
    if (remaining <= 0) break;
    if (kind && f.kind !== kind) continue;
    const take = Math.min(wh.food[f.id], remaining);
    wh.food[f.id] -= take;
    remaining -= take;
  }
  return amount - remaining;
}

/** 生食料を amount ユニットまで塩蔵・発酵して保存食へ移す（傷みやすい品目から）。戻り値は加工量 */
export function preserveRawFood(wh: WarehouseInventory, amount: number): number {
  let remaining = amount;
  for (const f of RAW_FOOD_ITEMS) {
    if (remaining <= 0) break;
    const move = Math.min(wh.food[f.id], remaining);
    if (move <= 0) continue;
    wh.food[f.id] -= move;
    wh.food[f.preservesInto as PreservedFoodId] += move;
    remaining -= move;
  }
  return amount - remaining;
}

/**
 * 1ティック分の食料の腐敗を進める。preservedRotFactor は保存食の傷みの速さの倍率
 * （大潮律の管理倉庫では保存食が傷みにくい）。
 */
export function decayFoodPerTick(wh: WarehouseInventory, preservedRotFactor = 1): void {
  for (const f of FOOD_ITEMS) {
    const keep = KEEP_PER_TICK[f.id];
    const k = f.kind === 'preserved' ? 1 - (1 - keep) * preservedRotFactor : keep;
    let v = wh.food[f.id] * k;
    if (v < 0.005) v = 0;
    wh.food[f.id] = v;
  }
}

/** 人間不在の廃墟となった都市倉庫が雨風と潮で風化し土へ還る処理（毎ティック） */
export function weatherAbandonedWarehouse(wh: WarehouseInventory): void {
  const weather = (v: number): number => {
    if (v <= 0) return 0;
    const next = v * 0.985 - 0.04;
    return next < 0.05 ? 0 : next;
  };
  for (const k of Object.keys(wh) as (keyof WarehouseInventory)[]) {
    if (k === 'food') continue;
    wh[k] = weather(wh[k]);
  }
  for (const f of FOOD_ITEMS) wh.food[f.id] = weather(wh.food[f.id]);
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
