/**
 * 三領域の生態系マスター定義（v3_5.md 第2節）
 *
 * 主要11種の動植物について、生息領域・成長率 r・パッチあたり環境収容上限 K・環境補正・産出物を定義する。
 * 成長率 r は MacroTick（ECOLOGY_MACRO_TICK ティック）あたりのロジスティック成長率。
 * バイオマスの単位は「食料ユニット」（人間1人の1生活日分の食事 = DAILY_FOOD_PER_CAPITA ユニット）と揃えている。
 *
 * 後半に18職業（v3_5.md 第3節）を定義する。10共同体（第5節）は後続の段階で追加する。
 */

import { lifeBeats } from '../data/timeScale';
import type { BandId } from './biomes';

/** 生態系の領域（海・山・汽水=潮間帯） */
export type EcoZone = 'umi' | 'yama' | 'kisui';

/**
 * 生態系の台帳の ID（①一次生産者・②一次消費者。帯域ごとに1台帳。同じ種が複数の帯域に棲むときは群れごとに分ける）
 * ③二次消費者と④頂点脅威は個体として ThreatSystem / WildPredators が持つ
 */
export type EcoSpeciesId =
  | 'lantern_kelp'
  | 'mirror_sardine'
  | 'salt_coral'
  | 'shellback_turtle'
  | 'glow_minnow'
  | 'migratory_shoal'
  | 'mist_moss'
  | 'mist_moss_high'
  | 'white_serow'
  | 'white_serow_high'
  | 'rock_sheep'
  | 'rock_sheep_low'
  | 'forest_deer'
  | 'shadowless_fern'
  | 'tide_grass'
  | 'tide_grass_inland'
  | 'blackwood_tree'
  | 'saltflower_reed'
  | 'salt_goat'
  | 'twobreath_crab';

/** 産出物の種類（都市倉庫のどの在庫に入るか） */
export type EcoProduct = 'rawFood' | 'materials' | 'mistMoss' | 'herbs' | 'reeds' | 'coral';

/** 成長率に掛かる環境補正の種類 */
export type EcoEnvModifier = 'none' | 'mist_double' | 'tide_change';

export interface EcoSpeciesDefinition {
  id: EcoSpeciesId;
  label: string;
  /** 棲む帯域（data/biomes.ts）。zone はその帯域の属する従来の領域 */
  band: BandId;
  zone: EcoZone;
  /** 食物連鎖の段階（1 一次生産者・2 一次消費者） */
  trophic: 1 | 2;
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

/** 生態系を更新する間隔（拍。生活日の 1/4） */
export const ECOLOGY_MACRO_TICK = lifeBeats(10);

/**
 * 経済・食料の「1日」（生活日）のティック数。v3_5.md の「1日35%腐敗」「1日の1人あたり消費量」はこの単位。
 * 生活日は暦の1日（240拍）と同じ長さ（変換前は 40 Tick で、暦の日・社会のリズムと別の「1日」だった）。
 */
export const FOOD_DAY_TICKS = lifeBeats(40);

/** 1領域あたりのパッチ数（x方向に並ぶ）。隣接パッチ間で再定着が起こる */
export const PATCHES_PER_ZONE = 4;

/** B < この割合 × K で枯渇状態（採取不可・繁殖半減） */
export const DEPLETION_RATIO = 0.15;

/** 隣接パッチがこの割合 × K を超えていれば、枯渇パッチへ群れが再定着する */
export const RECOLONIZE_SOURCE_RATIO = 0.5;

/** 再定着で MacroTick ごとに流れ込むバイオマス（隣接元の K に対する割合） */
export const RECOLONIZE_FLOW_RATIO = 0.01;

/**
 * 獲られない沖・深みから、稚魚や胞子が届く割合 s（2026-12-28 利用者の判断。海は「沖から補われる開いた海」）。
 * 帯5・帯6の食料の種のどのパッチにも、MacroTick ごとに s·K·(1 − B/K) が足される。残量に比例しないので、底をついた所ほど多く届く
 */
export const SEA_INFLOW_RATIO = 0.02;

/** 沖・深みからの流れ込みが届く帯域（珊瑚棚・発光藻場／深淵海溝・外洋） */
export const SEA_INFLOW_BANDS: readonly number[] = [5, 6];

/** パッチの行きやすさ（x方向の並び順）。集落に近い中央のパッチほど採取が集中する */
export const PATCH_ACCESSIBILITY: readonly number[] = [0.6, 1.4, 1.4, 0.6];

/**
 * 帯域ごとの台帳（v3_5.md 2.1 の11種を6帯域へ再配置し、新しい種を加えた。バイオーム仕様 3節）
 * 深淵海溝・外洋（6）には一次生産者を置かず、珊瑚棚から沈む死骸（分解者層）が回遊魚群を養う
 */
export const ECO_SPECIES: readonly EcoSpeciesDefinition[] = [
  // 1. 結晶峰・古岩帯
  { id: 'mist_moss_high', label: '霧吸い苔（高所型）', band: 1, zone: 'yama', trophic: 1, growthRate: 0.06, carryingCapacity: 24, envModifier: 'mist_double', product: 'mistMoss', productLabel: '霧水原料' },
  { id: 'white_serow_high', label: '白翼カモシカ（高所群）', band: 1, zone: 'yama', trophic: 2, growthRate: 0.02, carryingCapacity: 28, envModifier: 'none', product: 'rawFood', productLabel: '獣肉', harvestPreference: 5 },
  { id: 'rock_sheep', label: '岩羊', band: 1, zone: 'yama', trophic: 2, growthRate: 0.03, carryingCapacity: 32, envModifier: 'none', product: 'rawFood', productLabel: '獣肉', harvestPreference: 3 },
  // 2. 霧樹林・渓谷帯（菌糸ネットワークは分解者層が担う）
  { id: 'mist_moss', label: '霧吸い苔', band: 2, zone: 'yama', trophic: 1, growthRate: 0.08, carryingCapacity: 40, envModifier: 'mist_double', product: 'mistMoss', productLabel: '霧水原料' },
  { id: 'shadowless_fern', label: '無影シダ', band: 2, zone: 'yama', trophic: 1, growthRate: 0.04, carryingCapacity: 32, envModifier: 'none', product: 'herbs', productLabel: '冷却薬草' },
  { id: 'forest_deer', label: '森鹿', band: 2, zone: 'yama', trophic: 2, growthRate: 0.03, carryingCapacity: 48, envModifier: 'none', product: 'rawFood', productLabel: '獣肉', harvestPreference: 4 },
  { id: 'white_serow', label: '白翼カモシカ（低所群）', band: 2, zone: 'yama', trophic: 2, growthRate: 0.02, carryingCapacity: 40, envModifier: 'none', product: 'rawFood', productLabel: '獣肉', harvestPreference: 5 },
  // 3. 沖積平野・境界草原
  { id: 'tide_grass_inland', label: '潮待ち草（内陸型）', band: 3, zone: 'kisui', trophic: 1, growthRate: 0.07, carryingCapacity: 40, envModifier: 'none', product: 'rawFood', productLabel: '野草' },
  { id: 'salt_goat', label: '塩舐めヤギ（野生群）', band: 3, zone: 'kisui', trophic: 2, growthRate: 0.04, carryingCapacity: 56, envModifier: 'none', product: 'rawFood', productLabel: 'ヤギ乳' },
  { id: 'rock_sheep_low', label: '岩羊（平野の群れ）', band: 3, zone: 'kisui', trophic: 2, growthRate: 0.03, carryingCapacity: 24, envModifier: 'none', product: 'rawFood', productLabel: '獣肉', harvestPreference: 3 },
  // 4. 潮汐の坩堝
  { id: 'tide_grass', label: '潮待ち草', band: 4, zone: 'kisui', trophic: 1, growthRate: 0.08, carryingCapacity: 56, envModifier: 'tide_change', product: 'rawFood', productLabel: '野草' },
  { id: 'blackwood_tree', label: '黒木マングローブ', band: 4, zone: 'kisui', trophic: 1, growthRate: 0.02, carryingCapacity: 48, envModifier: 'none', product: 'materials', productLabel: '黒木材' },
  { id: 'saltflower_reed', label: '塩華アシ', band: 4, zone: 'kisui', trophic: 1, growthRate: 0.07, carryingCapacity: 32, envModifier: 'none', product: 'reeds', productLabel: '可燃アシ茎' },
  { id: 'twobreath_crab', label: '二息ガニ', band: 4, zone: 'kisui', trophic: 2, growthRate: 0.06, carryingCapacity: 48, envModifier: 'tide_change', product: 'rawFood', productLabel: 'カニ', harvestPreference: 0.5 },
  // 5. 珊瑚棚・発光藻場
  { id: 'lantern_kelp', label: '灯籠海藻', band: 5, zone: 'umi', trophic: 1, growthRate: 0.08, carryingCapacity: 56, envModifier: 'none', product: 'rawFood', productLabel: '生海藻' },
  { id: 'salt_coral', label: '塩晶珊瑚', band: 5, zone: 'umi', trophic: 1, growthRate: 0.02, carryingCapacity: 40, envModifier: 'none', product: 'coral', productLabel: '原石珊瑚' },
  { id: 'mirror_sardine', label: '鏡ウロコイワシ', band: 5, zone: 'umi', trophic: 2, growthRate: 0.05, carryingCapacity: 88, envModifier: 'none', product: 'rawFood', productLabel: '鮮魚', harvestPreference: 2 },
  { id: 'glow_minnow', label: '発光小魚', band: 5, zone: 'umi', trophic: 2, growthRate: 0.07, carryingCapacity: 48, envModifier: 'none', product: 'rawFood', productLabel: '鮮魚' },
  { id: 'shellback_turtle', label: '殻背カメ', band: 5, zone: 'umi', trophic: 2, growthRate: 0.01, carryingCapacity: 40, envModifier: 'none', product: 'rawFood', productLabel: '高級卵', harvestPreference: 8 },
  // 6. 深淵海溝・外洋（①は死骸の沈降で代替）
  { id: 'migratory_shoal', label: '回遊魚群', band: 6, zone: 'umi', trophic: 2, growthRate: 0.04, carryingCapacity: 80, envModifier: 'none', product: 'rawFood', productLabel: '鮮魚', harvestPreference: 1.5 },
];

/* ─────────────────────────── 18職業（v3_5.md 第3節） ─────────────────────────── */

export type JobId =
  | 'miner'
  | 'fisher_hunter'
  | 'aquaculturist'
  | 'farmer'
  | 'herder'
  | 'forester'
  | 'food_preserver'
  | 'minter'
  | 'artisan'
  | 'apothecary'
  | 'weaponsmith'
  | 'merchant'
  | 'banker'
  | 'salt_scraper'
  | 'bell_warden'
  | 'innkeeper'
  | 'storyteller'
  | 'mercenary'
  | 'broker'
  | 'builder';

export type IndustrySector = 'primary' | 'secondary' | 'tertiary';

/**
 * 既存の行動ルーチン（HumanBehavior）の区分。職業ごとに日中どこで何をするかを決める。
 *  - market   : 水没市場で潮珀採掘・塩貨取引（旧「商人・採掘」）
 *  - workshop : 工房で加工・量産（旧「量産職人」）
 *  - tavern   : 神殿・酒場（旧「神殿・酒場」）
 *  - clinic   : 塩剥ぎ診療（旧「塩剥ぎ師」）
 *  - bell     : 白霧の救助（旧「鈴守り」）
 *  - field    : 浜・段々畑・牧草地・黒木林での一次産業
 *  - patrol   : 広場と前線の見回り
 */
export type JobBehavior = 'market' | 'workshop' | 'tavern' | 'clinic' | 'bell' | 'field' | 'patrol';

export interface JobDefinition {
  id: JobId;
  label: string;
  sector: IndustrySector;
  /** 理想の思考偏差 W（コード上の w[0..3] = 仕様書の w1..w4） */
  idealW: readonly [number, number, number, number];
  behavior: JobBehavior;
  /** 一次産業の作業場所（field の場合のみ）。y 座標 */
  workY?: number;
}

/** 全20職業（仕様書の w1..w4 はコード上の w[0..3]） */
export const JOBS: readonly JobDefinition[] = [
  // 一次産業（6職）
  { id: 'miner', label: '潮珀採掘師', sector: 'primary', idealW: [0.3, 0.1, 0.7, 0.0], behavior: 'market' },
  { id: 'fisher_hunter', label: '境界漁師・猟師', sector: 'primary', idealW: [0.5, 0.2, 0.3, 0.1], behavior: 'field', workY: 0.64 },
  { id: 'aquaculturist', label: '潮珀・海藻養殖師', sector: 'primary', idealW: [0.0, 0.3, 0.6, 0.6], behavior: 'field', workY: 0.66 },
  { id: 'farmer', label: '汽水農耕師', sector: 'primary', idealW: [-0.1, -0.1, 0.2, 0.7], behavior: 'field', workY: 0.40 },
  { id: 'herder', label: '塩舐めヤギ牧畜師', sector: 'primary', idealW: [0.1, -0.2, 0.1, 0.5], behavior: 'field', workY: 0.44 },
  { id: 'forester', label: '黒木・葦の伐採管理士', sector: 'primary', idealW: [0.3, -0.3, 0.2, 0.4], behavior: 'field', workY: 0.54 },
  // 二次産業（5職）
  { id: 'food_preserver', label: '塩蔵・発酵加工師', sector: 'secondary', idealW: [0.0, 0.1, 0.3, 0.5], behavior: 'workshop' },
  { id: 'minter', label: '塩貨鋳造師', sector: 'secondary', idealW: [0.0, 0.2, 0.8, 0.3], behavior: 'workshop' },
  { id: 'artisan', label: '境界道具職人', sector: 'secondary', idealW: [0.1, 0.0, 0.4, 0.3], behavior: 'workshop' },
  { id: 'apothecary', label: '霧水・薬草調合師', sector: 'secondary', idealW: [-0.2, -0.3, 0.1, 0.4], behavior: 'workshop' },
  { id: 'weaponsmith', label: '境界武具師', sector: 'secondary', idealW: [0.6, 0.0, 0.3, 0.2], behavior: 'workshop' },
  // 三次産業（7職）
  { id: 'merchant', label: '境界商人', sector: 'tertiary', idealW: [0.2, 0.2, 0.7, -0.1], behavior: 'market' },
  { id: 'banker', label: '氷室銀行の番頭', sector: 'tertiary', idealW: [0.0, 0.1, 0.9, 0.4], behavior: 'tavern' },
  { id: 'salt_scraper', label: '塩剥ぎ師', sector: 'tertiary', idealW: [-0.1, 0.0, 0.1, 0.3], behavior: 'clinic' },
  { id: 'bell_warden', label: '鈴守り', sector: 'tertiary', idealW: [0.0, -0.4, -0.1, 0.4], behavior: 'bell' },
  { id: 'innkeeper', label: '酒場・塩抜き湯屋亭主', sector: 'tertiary', idealW: [-0.2, 0.3, 0.2, 0.5], behavior: 'tavern' },
  { id: 'storyteller', label: '半塩の語り部・楽師', sector: 'tertiary', idealW: [-0.1, 0.4, -0.1, 0.6], behavior: 'tavern' },
  { id: 'mercenary', label: '境界の傭兵・衛兵', sector: 'tertiary', idealW: [0.8, 0.0, 0.1, 0.0], behavior: 'patrol' },
  // 性質定義で新設（8-1 仲介屋、9-1 建築家・大工）
  { id: 'broker', label: '掲示板の仲介屋', sector: 'tertiary', idealW: [0.1, 0.5, 0.6, 0.0], behavior: 'market' },
  { id: 'builder', label: '建築家・大工', sector: 'secondary', idealW: [0.2, -0.2, 0.3, 0.6], behavior: 'workshop' },
];

const JOB_BY_ID = new Map<JobId, JobDefinition>(JOBS.map((j) => [j.id, j]));

export function getJobDefinition(id: JobId): JobDefinition {
  const def = JOB_BY_ID.get(id);
  if (!def) throw new Error(`未定義の職業: ${id}`);
  return def;
}

/** 職業を見直す間隔（ティック、v3_5.md 3.1） */
export const JOB_REVIEW_INTERVAL = lifeBeats(20);
