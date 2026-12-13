/**
 * 生物21種の3Dモデル配置の定義（docs/3d-preparation-spec-2026-12-13.md「準備すること」1・2）
 *
 * wiki「生物」カテゴリ21種の設定（data/harvestDefinitions.ts の appearance・status）と画像（Drive の「生物_<名前>.jpg」）を基本に、
 * 3D 配置に要るもの（生息域・大きさ・向き・移動の形・群れ）と、モデルのパーツの並びを定義する。
 * パーツの id は採取定義のパーツ id（HarvestPart.id）と同じ名前を使い、採取で得るパーツとモデルの部位をつなぐ。
 * 採取で得ない部位（胴・目・ひれなど）は harvest: false で置く。マテリアルは data/partMaterials.ts で解決する。
 *
 * 物質の側の固定値。社会の側の判断には使わない（描画・ゲーム側が読む）。数値は仮。
 * 鋏鮫は「頭部全体が上下一対の刃状の顎」で確定（パーツ jaw_blade_upper / jaw_blade_lower が頭そのもの）。
 */

import type { BandId } from './biomes';
import type { MaterialId } from './materials';
import { HARVEST_DEFINITIONS, type HarvestDefinition } from './harvestDefinitions';
import { ECO_SPECIES } from './ecologyAndIndustries';
import { HABITAT_BANDS, isApexKind, isPredatorKind } from './threats';

/** 生息する面・層：地形の高さ（data/terrain）と海面のどちらに付けて置くか */
export type HabitatLayer =
  | 'rock_surface' // 岩肌・地面に張り付く（苔）
  | 'ground' // 地面に立つ
  | 'tidal_flat' // 潮間帯の泥・砂（満ちれば水の中、引けば陸）
  | 'water_column' // 海中（海面と海底の間）
  | 'seabed' // 海底に付く
  | 'deep_water'; // 深い海の中層（外洋）

export const HABITAT_LAYER_LABEL: Record<HabitatLayer, string> = {
  rock_surface: '岩肌・地面に付着',
  ground: '地面',
  tidal_flat: '潮間帯の泥・砂',
  water_column: '海中',
  seabed: '海底',
  deep_water: '外洋の中層',
};

/** 向きの決め方 */
export type FacingRule =
  | 'surface_normal' // 付いた面の法線に沿う（苔・珊瑚）
  | 'up' // 真上に伸びる（草・木）。揺れは sway で
  | 'heading' // 進む向き
  | 'upslope' // 斜面の上を向く（岩場の草食獣は止まると上を向く）
  | 'into_current' // 流れ（粗い層の風・流れ）に向かう
  | 'toward_sea' // 海の方を向く（潮を待つ）
  | 'hashed_yaw'; // 止まっている時はハッシュで決まった向き（決定論）

export const FACING_LABEL: Record<FacingRule, string> = {
  surface_normal: '付いた面の法線',
  up: '真上',
  heading: '進む向き',
  upslope: '斜面の上',
  into_current: '流れに向かう',
  toward_sea: '海の方',
  hashed_yaw: '固定のばらつき',
};

/** 移動の形（アニメーションの型） */
export type Locomotion =
  | 'sessile' // 動かない
  | 'sway' // 根を張り、風・流れで揺れる
  | 'tide_open' // 潮に合わせて葉を開閉（潮待ち草）
  | 'walk' // 歩く
  | 'bound' // 跳ねて走る（鹿）
  | 'glide_leap' // 跳び、羽根で滑空する（白翼カモシカ）
  | 'climb' // 岩場を登る（岩羊・ヤギ）
  | 'scuttle' // 横歩き（カニ）
  | 'swim' // 泳ぐ（1個体）
  | 'school' // 群れで泳ぐ（魚群。群れ全体が1つの形で動く）
  | 'paddle' // ひれ足でかく（カメ）
  | 'serpentine' // 体をくねらせて進む（ウツボ・海竜）
  | 'lope' // 群れで駆ける（狼）
  | 'lumber'; // 重く歩む（巨獣）

export const LOCOMOTION_LABEL: Record<Locomotion, string> = {
  sessile: '動かない',
  sway: '揺れる',
  tide_open: '潮で開閉',
  walk: '歩く',
  bound: '跳ねて走る',
  glide_leap: '跳んで滑空',
  climb: '岩場を登る',
  scuttle: '横歩き',
  swim: '泳ぐ',
  school: '群れで泳ぐ',
  paddle: 'ひれでかく',
  serpentine: 'くねって進む',
  lope: '群れで駆ける',
  lumber: '重く歩む',
};

/** モデルの部位（採取で得るパーツは harvest: true、id は HarvestPart.id と同じ） */
export interface ModelPart {
  id: string;
  label: string;
  /** 採取定義のパーツか（false はモデルだけの部位） */
  harvest: boolean;
  /** 採取しない部位のマテリアル（採取パーツは採取定義の material を使う） */
  material?: MaterialId;
}

export interface CreatureModel {
  /** 採取定義の id（HarvestDefinition.id） */
  id: string;
  label: string;
  /** 設定の状態（採取定義の status をそのまま） */
  status: HarvestDefinition['status'];
  /** 生息域：帯域と、付く面・層 */
  bands: readonly BandId[];
  layer: HabitatLayer;
  /** 海面からの高さの範囲（m。陸は地面から、海は海面から下を負で）。null は地面・海底に付ける */
  depthM: [number, number] | null;
  /** 大きさ（成体、m）：長さ・高さ・幅 */
  size: { length: number; height: number; width: number };
  /** 幼体の大きさの倍率（脅威の size に合わせる。草木は芽吹きの大きさ） */
  juvenileScale: number;
  facing: FacingRule;
  locomotion: Locomotion;
  /** 1か所に置く個体の数（群れ・群生）[最小, 最大] */
  group: [number, number];
  /** 帯域の満ちた状態（台帳のバイオマス＝上限）で1つのパッチに置く群れの数。脅威（個体）は 0 */
  clustersAtCapacity: number;
  parts: readonly ModelPart[];
  /** 画像（Drive の wiki「生物」カテゴリの画像の名前） */
  image: string;
}

const harvested = (def: HarvestDefinition): ModelPart[] => def.parts.map((p) => ({ id: p.id, label: p.label, harvest: true }));
const extra = (id: string, label: string, material: MaterialId): ModelPart => ({ id, label, harvest: false, material });

interface Spec {
  layer: HabitatLayer;
  depthM: [number, number] | null;
  size: [number, number, number];
  juvenileScale?: number;
  facing: FacingRule;
  locomotion: Locomotion;
  group: [number, number];
  clusters: number;
  /** モデルだけの部位（採取パーツの前後に置く） */
  extras?: ModelPart[];
  /** 採取パーツの代わりに置く部位の並び（鋏鮫の顎刃のように、採取の1パーツがモデルでは2部位になる時） */
  override?: ModelPart[];
}

const SPECS: Record<string, Spec> = {
  mist_moss: { layer: 'rock_surface', depthM: null, size: [0.6, 0.05, 0.6], facing: 'surface_normal', locomotion: 'sessile', group: [3, 8], clusters: 6, extras: [] },
  shadowless_fern: { layer: 'ground', depthM: null, size: [0.6, 0.8, 0.6], juvenileScale: 0.3, facing: 'up', locomotion: 'sway', group: [5, 12], clusters: 5 },
  white_serow: {
    layer: 'ground', depthM: null, size: [1.6, 1.1, 0.5], juvenileScale: 0.45, facing: 'upslope', locomotion: 'glide_leap', group: [2, 6], clusters: 2,
    extras: [extra('body', '胴', 'flesh'), extra('wing', '翼（羽根の面）', 'feather'), extra('eye', '目', 'water')],
  },
  rock_sheep: { layer: 'ground', depthM: null, size: [1.3, 0.8, 0.45], juvenileScale: 0.45, facing: 'upslope', locomotion: 'climb', group: [4, 10], clusters: 2, extras: [extra('body', '胴', 'flesh'), extra('eye', '目', 'water')] },
  forest_deer: { layer: 'ground', depthM: null, size: [1.5, 1.0, 0.45], juvenileScale: 0.45, facing: 'heading', locomotion: 'bound', group: [2, 5], clusters: 2, extras: [extra('body', '胴', 'flesh'), extra('eye', '目', 'water')] },
  tide_grass: { layer: 'tidal_flat', depthM: null, size: [0.3, 0.5, 0.3], juvenileScale: 0.3, facing: 'toward_sea', locomotion: 'tide_open', group: [8, 20], clusters: 6 },
  blackwood_tree: { layer: 'tidal_flat', depthM: null, size: [6, 8, 6], juvenileScale: 0.2, facing: 'up', locomotion: 'sway', group: [3, 9], clusters: 4, extras: [extra('canopy', '葉の茂み', 'leaf')] },
  saltflower_reed: { layer: 'tidal_flat', depthM: null, size: [0.2, 2.2, 0.2], juvenileScale: 0.3, facing: 'up', locomotion: 'sway', group: [15, 40], clusters: 4 },
  salt_goat: { layer: 'ground', depthM: null, size: [1.2, 0.75, 0.4], juvenileScale: 0.45, facing: 'hashed_yaw', locomotion: 'climb', group: [3, 8], clusters: 2, extras: [extra('body', '胴', 'flesh'), extra('eye', '目', 'water')] },
  twobreath_crab: { layer: 'tidal_flat', depthM: null, size: [0.25, 0.12, 0.35], juvenileScale: 0.4, facing: 'toward_sea', locomotion: 'scuttle', group: [6, 14], clusters: 4, extras: [extra('leg', '脚', 'chitin'), extra('eye', '目', 'water')] },
  lantern_kelp: { layer: 'seabed', depthM: [-12, -2], size: [0.4, 3, 0.4], juvenileScale: 0.25, facing: 'up', locomotion: 'sway', group: [4, 10], clusters: 5, extras: [extra('holdfast', '付着根', 'kelp')] },
  salt_coral: { layer: 'seabed', depthM: [-15, -1], size: [1.2, 0.8, 1.2], juvenileScale: 0.2, facing: 'surface_normal', locomotion: 'sessile', group: [2, 6], clusters: 4, extras: [extra('salt_crystal', '塩の結晶', 'salt')] },
  mirror_sardine: { layer: 'water_column', depthM: [-12, -1], size: [0.2, 0.05, 0.03], juvenileScale: 0.5, facing: 'into_current', locomotion: 'school', group: [40, 120], clusters: 3, extras: [extra('body', '身', 'flesh'), extra('fin', 'ひれ', 'scale')] },
  glow_minnow: { layer: 'water_column', depthM: [-8, -1], size: [0.06, 0.02, 0.01], juvenileScale: 0.5, facing: 'into_current', locomotion: 'school', group: [60, 200], clusters: 3, extras: [extra('body', '身', 'flesh')] },
  migratory_shoal: { layer: 'deep_water', depthM: [-120, -5], size: [1.2, 0.3, 0.15], juvenileScale: 0.5, facing: 'heading', locomotion: 'school', group: [20, 60], clusters: 2, extras: [extra('body', '身', 'flesh'), extra('fin', 'ひれ', 'scale')] },
  shellback_turtle: { layer: 'seabed', depthM: [-15, -1], size: [1.0, 0.4, 0.8], juvenileScale: 0.15, facing: 'heading', locomotion: 'paddle', group: [1, 3], clusters: 2, extras: [extra('body', '頭と脚', 'flesh'), extra('flipper', 'ひれ足', 'hide')] },
  mist_wolf: { layer: 'ground', depthM: null, size: [1.6, 0.85, 0.4], juvenileScale: 0.35, facing: 'heading', locomotion: 'lope', group: [2, 4], clusters: 0, extras: [extra('body', '胴', 'flesh'), extra('eye', '目', 'water')] },
  salt_eel: { layer: 'water_column', depthM: [-10, -1], size: [3.0, 0.35, 0.3], juvenileScale: 0.35, facing: 'heading', locomotion: 'serpentine', group: [1, 1], clusters: 0, extras: [extra('body', '身', 'flesh'), extra('eye', '目', 'water')] },
  scissor_shark: {
    layer: 'water_column', depthM: [-40, -1], size: [4.0, 0.9, 0.8], juvenileScale: 0.35, facing: 'heading', locomotion: 'swim', group: [1, 2], clusters: 0,
    // 頭部全体が上下一対の刃状の顎（確定）。採取パーツ jaw_blade はモデルでは上下の2部位で、どちらも採取の jaw_blade に当たる
    override: [
      { id: 'jaw_blade_upper', label: '顎刃（上）＝頭部', harvest: true },
      { id: 'jaw_blade_lower', label: '顎刃（下）＝頭部', harvest: true },
      { id: 'skin', label: '鮫皮', harvest: true },
      extra('body', '身', 'flesh'),
      extra('fin', 'ひれ', 'hide'),
    ],
  },
  abyss_wyrm: { layer: 'deep_water', depthM: [-500, -20], size: [30, 3, 2.5], juvenileScale: 1, facing: 'heading', locomotion: 'serpentine', group: [1, 1], clusters: 0, extras: [extra('body', '身', 'flesh'), extra('eye', '目', 'water')] },
  rock_devourer: { layer: 'ground', depthM: null, size: [12, 6, 5], juvenileScale: 1, facing: 'heading', locomotion: 'lumber', group: [1, 1], clusters: 0, extras: [extra('body', '身', 'flesh'), extra('eye', '目', 'amber')] },
};

/** モデルの部位 → 採取定義のパーツ id（顎刃の上下は jaw_blade に当たる） */
export const harvestPartOf = (modelPartId: string): string => (modelPartId.startsWith('jaw_blade_') ? 'jaw_blade' : modelPartId);

function bandsOf(def: HarvestDefinition): BandId[] {
  if (def.threat && (isPredatorKind(def.threat) || isApexKind(def.threat))) return [...HABITAT_BANDS[def.threat]];
  const out = new Set<BandId>();
  for (const e of def.eco ?? []) {
    const d = ECO_SPECIES.find((s) => s.id === e);
    if (d) out.add(d.band);
  }
  return [...out].sort((a, b) => a - b);
}

export const CREATURE_MODELS: readonly CreatureModel[] = HARVEST_DEFINITIONS.map((def) => {
  const s = SPECS[def.id];
  const [length, height, width] = s.size;
  return {
    id: def.id,
    label: def.label,
    status: def.status,
    bands: bandsOf(def),
    layer: s.layer,
    depthM: s.depthM,
    size: { length, height, width },
    juvenileScale: s.juvenileScale ?? 1,
    facing: s.facing,
    locomotion: s.locomotion,
    group: s.group,
    clustersAtCapacity: s.clusters,
    parts: s.override ?? [...harvested(def), ...(s.extras ?? [])],
    image: `生物_${def.label}.jpg`,
  };
});

const BY_ID = new Map(CREATURE_MODELS.map((m) => [m.id, m]));
export const creatureModelOf = (id: string): CreatureModel | undefined => BY_ID.get(id);

/** 定義の抜け：採取パーツがモデルの部位になっていない・帯域がない（測定で数える） */
export function checkCreatureModels(): string[] {
  const out: string[] = [];
  for (const def of HARVEST_DEFINITIONS) {
    const m = BY_ID.get(def.id);
    if (!m) {
      out.push(`${def.label}: 3D配置の定義がない`);
      continue;
    }
    if (m.bands.length === 0) out.push(`${def.label}: 生息域の帯域がない`);
    const modelParts = new Set(m.parts.filter((p) => p.harvest).map((p) => harvestPartOf(p.id)));
    for (const p of def.parts) if (!modelParts.has(p.id)) out.push(`${def.label}: 採取パーツ ${p.id} がモデルにない`);
    for (const p of m.parts) if (p.harvest && !def.parts.some((h) => h.id === harvestPartOf(p.id))) out.push(`${def.label}: モデルの部位 ${p.id} が採取定義にない`);
  }
  return out;
}
