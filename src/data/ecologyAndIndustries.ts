/**
 * 三領域の生態系マスター定義（v3_5.md 第2節）
 *
 * 主要11種の動植物について、生息領域・成長率 r・パッチあたり環境収容上限 K・環境補正・産出物を定義する。
 * 成長率 r は MacroTick（ECOLOGY_MACRO_TICK ティック）あたりのロジスティック成長率。
 * バイオマスの単位は「食料ユニット」（人間1人の1生活日分の食事 = DAILY_FOOD_PER_CAPITA ユニット）と揃えている。
 *
 * 18職業・10共同体の定義は後続の段階（v3_5.md 第3節・第5節）でこのファイルへ追加する。
 */

/** 生態系の領域（海・山・汽水=潮間帯） */
export type EcoZone = 'umi' | 'yama' | 'kisui';

/** 主要11種のID */
export type EcoSpeciesId =
  | 'lantern_kelp'
  | 'mirror_sardine'
  | 'salt_coral'
  | 'shellback_turtle'
  | 'mist_moss'
  | 'white_serow'
  | 'shadowless_fern'
  | 'tide_grass'
  | 'blackwood_tree'
  | 'saltflower_reed'
  | 'salt_goat';

/** 産出物の種類（都市倉庫のどの在庫に入るか） */
export type EcoProduct = 'rawFood' | 'materials' | 'mistMoss' | 'herbs' | 'reeds' | 'coral';

/** 成長率に掛かる環境補正の種類 */
export type EcoEnvModifier = 'none' | 'mist_double' | 'tide_change';

export interface EcoSpeciesDefinition {
  id: EcoSpeciesId;
  label: string;
  zone: EcoZone;
  /** MacroTick あたりのロジスティック成長率 r */
  growthRate: number;
  /** パッチあたりの環境収容上限 K（食料ユニット） */
  carryingCapacity: number;
  envModifier: EcoEnvModifier;
  product: EcoProduct;
  productLabel: string;
  /** 採取の狙われやすさ（省略時 1）。高級品ほど狙われ、成長の遅い種は乱獲で枯渇しやすい */
  harvestPreference?: number;
}

/** 生態系を更新する間隔（ティック） */
export const ECOLOGY_MACRO_TICK = 10;

/**
 * 経済・食料の「1日」（生活日）のティック数。v3_5.md の「1日35%腐敗」「1日の1人あたり消費量」はこの単位。
 * 人間の寿命は 280〜400 ティックしかないため、暦の1日（DAY_TICKS = 240）を使うと一生が1〜2日になり、
 * 食料と出生の釣り合いが働かない。寿命が約7〜10生活日になるよう 40 ティックとする。
 */
export const FOOD_DAY_TICKS = 40;

/** 1領域あたりのパッチ数（x方向に並ぶ）。隣接パッチ間で再定着が起こる */
export const PATCHES_PER_ZONE = 4;

/** B < この割合 × K で枯渇状態（採取不可・繁殖半減） */
export const DEPLETION_RATIO = 0.15;

/** 隣接パッチがこの割合 × K を超えていれば、枯渇パッチへ群れが再定着する */
export const RECOLONIZE_SOURCE_RATIO = 0.5;

/** 再定着で MacroTick ごとに流れ込むバイオマス（隣接元の K に対する割合） */
export const RECOLONIZE_FLOW_RATIO = 0.01;

/** パッチの行きやすさ（x方向の並び順）。集落に近い中央のパッチほど採取が集中する */
export const PATCH_ACCESSIBILITY: readonly number[] = [0.6, 1.4, 1.4, 0.6];

/** 主要11種の基準パラメータ（v3_5.md 2.1） */
export const ECO_SPECIES: readonly EcoSpeciesDefinition[] = [
  { id: 'lantern_kelp', label: '灯籠海藻', zone: 'umi', growthRate: 0.08, carryingCapacity: 56, envModifier: 'none', product: 'rawFood', productLabel: '生海藻' },
  { id: 'mirror_sardine', label: '鏡ウロコイワシ', zone: 'umi', growthRate: 0.05, carryingCapacity: 88, envModifier: 'none', product: 'rawFood', productLabel: '鮮魚', harvestPreference: 2 },
  { id: 'salt_coral', label: '塩晶珊瑚', zone: 'umi', growthRate: 0.02, carryingCapacity: 40, envModifier: 'none', product: 'coral', productLabel: '原石珊瑚' },
  { id: 'shellback_turtle', label: '殻背カメ', zone: 'umi', growthRate: 0.01, carryingCapacity: 40, envModifier: 'none', product: 'rawFood', productLabel: '高級卵', harvestPreference: 8 },
  { id: 'mist_moss', label: '霧吸い苔', zone: 'yama', growthRate: 0.08, carryingCapacity: 40, envModifier: 'mist_double', product: 'mistMoss', productLabel: '霧水原料' },
  { id: 'white_serow', label: '白翼カモシカ', zone: 'yama', growthRate: 0.02, carryingCapacity: 64, envModifier: 'none', product: 'rawFood', productLabel: '獣肉', harvestPreference: 5 },
  { id: 'shadowless_fern', label: '無影シダ', zone: 'yama', growthRate: 0.04, carryingCapacity: 32, envModifier: 'none', product: 'herbs', productLabel: '冷却薬草' },
  { id: 'tide_grass', label: '潮待ち草', zone: 'kisui', growthRate: 0.08, carryingCapacity: 56, envModifier: 'tide_change', product: 'rawFood', productLabel: '野草' },
  { id: 'blackwood_tree', label: '黒木マングローブ', zone: 'kisui', growthRate: 0.02, carryingCapacity: 48, envModifier: 'none', product: 'materials', productLabel: '黒木材' },
  { id: 'saltflower_reed', label: '塩華アシ', zone: 'kisui', growthRate: 0.07, carryingCapacity: 32, envModifier: 'none', product: 'reeds', productLabel: '可燃アシ茎' },
  { id: 'salt_goat', label: '塩舐めヤギ', zone: 'kisui', growthRate: 0.04, carryingCapacity: 56, envModifier: 'none', product: 'rawFood', productLabel: 'ヤギ乳' },
];
