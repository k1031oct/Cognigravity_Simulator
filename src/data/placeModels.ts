/**
 * 地形・洞窟・遺跡・建物の3D配置の定義（docs/3d-preparation-spec-2026-12-13.md「準備すること」3）
 *
 * 地形は地面の升（space/Terrain の高さ。m）を高さ場として置き、帯域ごとに地表のマテリアルを決める。
 * 洞窟・穴・遺跡・建物・住まい・集落は、場所（PlacePacket）・施設（Building）・住まい（Dwelling）の位置に、
 * ここで決めた形・大きさ・据え方・向きで置く。崩れ具合（integrity・blocked・疲労）は形の壊れとして描く。
 * 物質の側の固定値。社会の側の判断には使わない。数値は仮。
 */

import type { BandId } from './biomes';
import type { MaterialId } from './materials';
import type { FacilityId, Species } from '../models/types';

/** 地表（帯域ごと）：地面のマテリアルと、上に散らす小物 */
export interface GroundSurface {
  band: BandId;
  label: string;
  material: MaterialId;
  /** 上に散らす小物（岩・倒木・貝殻など）の 100m² あたりの数 */
  scatterPer100m2: number;
  scatter: MaterialId;
}

export const GROUND_SURFACES: Record<BandId, GroundSurface> = {
  1: { band: 1, label: '結晶峰の岩肌', material: 'stone', scatterPer100m2: 3, scatter: 'amber' },
  2: { band: 2, label: '霧樹林の苔むす地面', material: 'moss', scatterPer100m2: 2, scatter: 'blackwood' },
  3: { band: 3, label: '沖積平野の草地', material: 'leaf', scatterPer100m2: 0.5, scatter: 'stone' },
  4: { band: 4, label: '潮汐の坩堝の泥と塩', material: 'salt', scatterPer100m2: 1.5, scatter: 'shell' },
  5: { band: 5, label: '珊瑚棚の砂', material: 'coral', scatterPer100m2: 2, scatter: 'shell' },
  6: { band: 6, label: '海溝の泥', material: 'stone', scatterPer100m2: 0.2, scatter: 'bone' },
};

/** 据え方 */
export type Anchor =
  | 'ground' // 地面に置く（斜面に沿って傾けない）
  | 'stilts' // 高床（満ち潮の海面より上に床を上げる）
  | 'sunken' // 地面から下へ（穴・洞窟の口）
  | 'seabed'; // 海底に置く

/** 向きの決め方 */
export type PlaceFacing =
  | 'toward_sea' // 海の方（y が増える向き）
  | 'downslope' // 斜面の下（洞窟の口は谷側に開く）
  | 'leeward' // 風下（粗い層の風を背に）
  | 'toward_center' // 集落の中心を向く
  | 'hashed'; // 固定のばらつき（決定論）

export interface PlaceModel {
  id: string;
  label: string;
  /** 平面の大きさ（m。幅×奥行き）と高さ（m）。場所の radius があればそちらを使う */
  footprintM: [number, number];
  heightM: number;
  anchor: Anchor;
  facing: PlaceFacing;
  /** 壁・屋根・柱の材 */
  materials: readonly MaterialId[];
  /** 崩れの描き方：integrity・疲労が下がると、壁が欠け・屋根が落ち・瓦礫が積もる段 */
  damageStages: readonly string[];
}

const DAMAGE_BUILT = ['無傷', 'ひび・色褪せ', '壁の欠け', '屋根が落ちる', '瓦礫'] as const;
const DAMAGE_CAVE = ['口が開いている', '縁にひび', '落石が散る', '半ば塞がる', '埋まる'] as const;

/** 洞窟（自然：帯域ごとに壁が違う。掘った洞窟・穴） */
export const CAVE_MODELS: Record<'natural_rock' | 'natural_tidal' | 'natural_sea' | 'dug' | 'pit', PlaceModel> = {
  natural_rock: { id: 'cave_natural_rock', label: '岩の洞窟', footprintM: [8, 20], heightM: 4, anchor: 'sunken', facing: 'downslope', materials: ['stone'], damageStages: DAMAGE_CAVE },
  natural_tidal: { id: 'cave_natural_tidal', label: '潮に浸かる洞窟', footprintM: [6, 14], heightM: 3, anchor: 'sunken', facing: 'toward_sea', materials: ['stone', 'salt'], damageStages: DAMAGE_CAVE },
  natural_sea: { id: 'cave_natural_sea', label: '珊瑚の海中洞窟', footprintM: [8, 16], heightM: 4, anchor: 'seabed', facing: 'toward_sea', materials: ['coral', 'salt'], damageStages: DAMAGE_CAVE },
  dug: { id: 'cave_dug', label: '掘った洞窟', footprintM: [4, 10], heightM: 2.2, anchor: 'sunken', facing: 'downslope', materials: ['stone', 'blackwood'], damageStages: DAMAGE_CAVE },
  pit: { id: 'pit', label: '掘った穴', footprintM: [3, 3], heightM: 1.5, anchor: 'sunken', facing: 'hashed', materials: ['stone'], damageStages: DAMAGE_CAVE },
};

/** 自然洞窟の帯域 → 形 */
export const naturalCaveModelOf = (band: BandId): PlaceModel =>
  band <= 3 ? CAVE_MODELS.natural_rock : band === 4 ? CAVE_MODELS.natural_tidal : CAVE_MODELS.natural_sea;

/** 遺跡（廃れた集落の跡・刻まれた記録の残る遺構） */
export const RUIN_MODEL: PlaceModel = {
  id: 'ruin', label: '遺跡', footprintM: [24, 24], heightM: 3, anchor: 'ground', facing: 'hashed', materials: ['stone', 'blackwood', 'salt'], damageStages: ['柱が残る', '壁の基礎だけ', '石が散る', '土に埋もれる'],
};

/** 施設（営みから結晶化した建物） */
export const FACILITY_MODELS: Record<FacilityId, PlaceModel> = {
  shrine: { id: 'shrine', label: '祈りの場', footprintM: [6, 6], heightM: 5, anchor: 'ground', facing: 'toward_sea', materials: ['stone', 'amber'], damageStages: DAMAGE_BUILT },
  tavern: { id: 'tavern', label: '酒場', footprintM: [10, 8], heightM: 4, anchor: 'stilts', facing: 'toward_center', materials: ['blackwood', 'reed'], damageStages: DAMAGE_BUILT },
  clinic: { id: 'clinic', label: '診療所', footprintM: [8, 6], heightM: 3.5, anchor: 'stilts', facing: 'toward_center', materials: ['blackwood', 'reed'], damageStages: DAMAGE_BUILT },
  workshop: { id: 'workshop', label: '工房', footprintM: [10, 8], heightM: 4, anchor: 'ground', facing: 'leeward', materials: ['blackwood', 'stone'], damageStages: DAMAGE_BUILT },
  bellpost: { id: 'bellpost', label: '詰所', footprintM: [4, 4], heightM: 7, anchor: 'ground', facing: 'toward_sea', materials: ['blackwood', 'bone'], damageStages: DAMAGE_BUILT },
  market: { id: 'market', label: '市', footprintM: [16, 12], heightM: 3, anchor: 'stilts', facing: 'toward_center', materials: ['blackwood', 'reed'], damageStages: DAMAGE_BUILT },
};

/** 住まい（種族ごとの材：人間は黒木の高床、海の民は珊瑚、山の民は苔と石） */
export const DWELLING_MODELS: Record<Species, PlaceModel> = {
  human: { id: 'dwelling_human', label: '黒木の高床の住まい', footprintM: [6, 5], heightM: 4, anchor: 'stilts', facing: 'toward_center', materials: ['blackwood', 'reed'], damageStages: DAMAGE_BUILT },
  abyssal: { id: 'dwelling_abyssal', label: '珊瑚の住まい', footprintM: [5, 5], heightM: 3, anchor: 'seabed', facing: 'hashed', materials: ['coral', 'shell'], damageStages: DAMAGE_BUILT },
  highlander: { id: 'dwelling_highlander', label: '苔と石の住まい', footprintM: [5, 5], heightM: 2.5, anchor: 'ground', facing: 'leeward', materials: ['stone', 'moss'], damageStages: DAMAGE_BUILT },
};

/** 集落（場所の広がりの中心に広場の輪を置く。中の建物は施設・住まいとして別に置く） */
export const SETTLEMENT_MODEL: PlaceModel = {
  id: 'settlement', label: '集落の広場', footprintM: [30, 30], heightM: 0.2, anchor: 'ground', facing: 'hashed', materials: ['stone'], damageStages: ['人の通う広場', '草が伸びる', '跡だけ'],
};

/** 高床の床の高さ：満ち潮の海面より FLOOR_ABOVE_HIGH_TIDE_M だけ上（地面がそれより高ければ地面から STILT_MIN_M） */
export const FLOOR_ABOVE_HIGH_TIDE_M = 1;
export const STILT_MIN_M = 0.8;

/** 崩れ具合（1 無傷〜0 崩れた）→ 段の番号 */
export const damageStageOf = (model: PlaceModel, integrity: number): number =>
  Math.min(model.damageStages.length - 1, Math.max(0, Math.floor((1 - Math.max(0, Math.min(1, integrity))) * model.damageStages.length)));
