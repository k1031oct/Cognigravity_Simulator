/**
 * パーツごとの描画マテリアル（docs/3d-preparation-spec-2026-12-13.md「準備すること」2）
 *
 * マテリアル（data/materials.ts の MaterialId：密度・疲労の物質の側の値）ごとに描画の質感を置き、
 * 生物の部位（data/creatureModels）・採取定義のパーツ（data/harvestDefinitions）を id でつなぐ。
 * 同じマテリアルでも種によって色・光り方が違うものは「採取定義 id.パーツ id」で上書きする。
 * 濡れ（潮・霧）と疲労（傷み）は描画で表す：wetDarken・wearRoughen を、その時の水の深さ・霧・疲労÷限界に掛ける。
 * 数値は仮。社会の側の判断には使わない。
 */

import type { MaterialId } from './materials';
import { HARVEST_DEFINITIONS } from './harvestDefinitions';
import { CREATURE_MODELS, harvestPartOf } from './creatureModels';

/** 質感の柄（描画の筆の跡の粗さと向き、照り返しの付け方を選ぶ） */
export type SurfaceKind = 'plain' | 'skin' | 'cloth' | 'fur' | 'leaf' | 'stone' | 'wood' | 'thatch' | 'scale' | 'crystal';

export interface RenderMaterial {
  /** 基本色（#rrggbb） */
  color: string;
  /** 粗さ（0 鏡面〜1 つや消し）・金属らしさ（0〜1） */
  roughness: number;
  metalness: number;
  /** 自ら光る色と強さ（0 なら光らない） */
  emissive: string;
  emissiveStrength: number;
  /** 光の透けやすさ（0〜1。葉・羽根・クラゲ質） */
  translucency: number;
  /** 濡れた時に暗く・つやが出る度合い（0〜1） */
  wetDarken: number;
  /** 疲労（傷み）で粗く・色褪せる度合い（0〜1） */
  wearRoughen: number;
  /** 質感の柄 */
  surface: SurfaceKind;
  /** 夜だけ光る（灯り。昼は消えている） */
  nightOnly?: boolean;
}

const m = (color: string, roughness: number, metalness: number, translucency = 0, wetDarken = 0.3, wearRoughen = 0.3, emissive = '#000000', emissiveStrength = 0, surface: SurfaceKind = 'plain'): RenderMaterial => ({
  color, roughness, metalness, emissive, emissiveStrength, translucency, wetDarken, wearRoughen, surface,
});

/** マテリアルごとの描画の質感 */
export const RENDER_MATERIALS: Record<MaterialId, RenderMaterial> = {
  water: m('#1e4f6b', 0.05, 0, 0.8, 0, 0),
  flesh: { ...m('#8a5a4c', 0.6, 0, 0.3, 0.2, 0.2), surface: 'skin' },
  milk: { ...m('#f1ede4', 0.4, 0, 0.4, 0, 0), surface: 'plain' },
  egg: m('#e8dcc4', 0.35, 0, 0.2, 0.1, 0.2),
  kelp: { ...m('#4a6244', 0.5, 0, 0.5, 0.2, 0.3), surface: 'leaf' },
  leaf: { ...m('#6b7a4c', 0.6, 0, 0.45, 0.3, 0.4), surface: 'leaf' },
  salt: { ...m('#eef2f4', 0.3, 0, 0.35, 0.5, 0.5), surface: 'crystal' },
  amber: { ...m('#d9952b', 0.15, 0, 0.6, 0.1, 0.2, '#f2a93b', 0.25), surface: 'crystal' },
  blackwood: { ...m('#2a2420', 0.75, 0, 0, 0.4, 0.6), surface: 'wood' },
  bone: { ...m('#e4dbc6', 0.55, 0, 0.1, 0.2, 0.4), surface: 'plain' },
  zinc: m('#a7aeb4', 0.35, 0.9, 0, 0.2, 0.6),
  reed: { ...m('#a3966c', 0.7, 0, 0.3, 0.3, 0.5), surface: 'thatch' },
  coral: { ...m('#bda197', 0.65, 0, 0.15, 0.2, 0.4), surface: 'stone' },
  moss: { ...m('#4a5f40', 0.9, 0, 0.2, 0.5, 0.3), surface: 'leaf' },
  shell: { ...m('#c9b79a', 0.4, 0, 0.05, 0.3, 0.4), surface: 'scale' },
  stone: { ...m('#85847d', 0.85, 0, 0, 0.35, 0.3), surface: 'stone' },
  hide: { ...m('#7a5a3c', 0.7, 0, 0, 0.4, 0.5), surface: 'fur' },
  fur: { ...m('#8f8a82', 0.95, 0, 0.05, 0.6, 0.5), surface: 'fur' },
  horn: { ...m('#7a6650', 0.4, 0, 0.1, 0.2, 0.3), surface: 'wood' },
  hoof: m('#4a4038', 0.5, 0, 0, 0.2, 0.3),
  feather: { ...m('#7b5b3a', 0.8, 0, 0.35, 0.6, 0.5), surface: 'fur' },
  fern: { ...m('#56714f', 0.6, 0, 0.45, 0.3, 0.4), surface: 'leaf' },
  scale: { ...m('#b8c6cc', 0.2, 0.4, 0.1, 0.1, 0.3), surface: 'scale' },
  chitin: { ...m('#8a5a44', 0.45, 0, 0.05, 0.2, 0.3), surface: 'scale' },
  fang: m('#ece6d6', 0.25, 0.1, 0.05, 0.1, 0.3),
};

const EYE: Partial<RenderMaterial> = { color: '#17110d', roughness: 0.12, surface: 'plain' };
/** 種によって違う部位（「採取定義 id.モデルの部位 id」） */
export const PART_MATERIAL_OVERRIDES: Record<string, Partial<RenderMaterial>> = {
  // 霧吸い苔：吸った霧が潮珀化した箇所が光る
  'mist_moss.amber_crystal': { emissive: '#ffb347', emissiveStrength: 0.6 },
  // 白翼カモシカ：体毛も羽根も茶色
  'white_serow.body_feather': { color: '#9a7a5a' },
  'white_serow.wing': { color: '#a98a6a' },
  'white_serow.body_hide': { color: '#8a6a4c' },
  // 岩羊：灰や白
  'rock_sheep.fur': { color: '#c9c7c2' },
  // 森鹿：茶
  'forest_deer.body_hide': { color: '#8f6a48' },
  // 塩舐めヤギ
  'salt_goat.fur': { color: '#d8d0c0' },
  // 灯籠海藻・発光小魚：光る
  'lantern_kelp.lantern': { emissive: '#9ff2d0', emissiveStrength: 1.2, translucency: 0.8 },
  'glow_minnow.glow': { emissive: '#7fd8ff', emissiveStrength: 1.0 },
  // 鏡ウロコイワシ：鏡のような鱗
  'mirror_sardine.scale': { roughness: 0.05, metalness: 0.9, color: '#dfe7ea' },
  // 塩晶珊瑚
  // 塩華アシ：綿毛の穂（毛の質感で描く）
  'saltflower_reed.flower': { surface: 'fur', color: '#dcdfe0', roughness: 0.8 },
  'salt_coral.skeleton': { color: '#f0c9c0' },
  // 霧狼
  'mist_wolf.fur': { color: '#9aa3a8' },
  // 鋏鮫：頭部の上下一対の刃（平たく長い刃のつや）
  'scissor_shark.jaw_blade_upper': { color: '#d8d4c8', roughness: 0.15, metalness: 0.35 },
  'scissor_shark.jaw_blade_lower': { color: '#d8d4c8', roughness: 0.15, metalness: 0.35 },
  'scissor_shark.skin': { color: '#4b5a63', roughness: 0.5, surface: 'skin' },
  // 腹側や体の色（コンセプトアートの生物画）
  'scissor_shark.body': { color: '#9fa8a8', roughness: 0.6, surface: 'skin' },
  'scissor_shark.fin': { color: '#41505a', surface: 'skin' },
  'mirror_sardine.body': { color: '#8f9ca2', surface: 'scale' },
  'mirror_sardine.fin': { color: '#a9b5b8' },
  'glow_minnow.body': { color: '#4e6472', surface: 'scale' },
  'migratory_shoal.body': { color: '#6f7f88', surface: 'scale' },
  'migratory_shoal.fin': { color: '#8b979c' },
  'shellback_turtle.body': { color: '#6d7258', surface: 'scale' },
  'shellback_turtle.flipper': { color: '#5d6552', surface: 'scale' },
  'shellback_turtle.carapace': { color: '#6b6450' },
  'salt_eel.skin': { color: '#56635f', surface: 'skin' },
  'salt_eel.body': { color: '#8c9085', surface: 'skin' },
  'white_serow.body': { color: '#9a7f62', surface: 'fur' },
  'rock_sheep.body': { color: '#8f8a84', surface: 'fur' },
  'forest_deer.body': { color: '#a5866a', surface: 'fur' },
  'salt_goat.body': { color: '#b8ad9a', surface: 'fur' },
  'mist_wolf.body': { color: '#828b91', surface: 'fur' },
  'rock_devourer.body': { color: '#5f6d78', surface: 'fur' },
  'abyss_wyrm.body': { color: '#39434a', surface: 'scale' },
  'abyss_wyrm.bone': { color: '#b9cfd4', roughness: 0.3, translucency: 0.3, emissive: '#7fb6c4', emissiveStrength: 0.25, surface: 'crystal' },
  // 深淵の海竜・岩喰いの巨獣
  'abyss_wyrm.scale': { color: '#2c363c', metalness: 0.2, roughness: 0.55, emissive: '#2b6f8f', emissiveStrength: 0.06 },
  'rock_devourer.rock_hide': { color: '#66655c', roughness: 0.95, surface: 'stone' },
  // 目：暗い瞳のつや
  'white_serow.eye': EYE, 'rock_sheep.eye': EYE, 'forest_deer.eye': EYE, 'salt_goat.eye': EYE, 'mist_wolf.eye': { ...EYE, color: '#4a3b1c' }, 'salt_eel.eye': EYE, 'twobreath_crab.eye': EYE, 'abyss_wyrm.eye': { ...EYE, color: '#3d5a5c' },
  'rock_devourer.eye': { emissive: '#ffb347', emissiveStrength: 0.8 },
};

/** モデルの部位の描画マテリアル。採取パーツは採取定義の material、それ以外は部位の material から引き、上書きを重ねる */
export function resolvePartMaterial(creatureId: string, modelPartId: string): { material: MaterialId; render: RenderMaterial } | null {
  const model = CREATURE_MODELS.find((c) => c.id === creatureId);
  const part = model?.parts.find((p) => p.id === modelPartId);
  if (!model || !part) return null;
  let material: MaterialId | undefined = part.material;
  if (part.harvest) {
    const def = HARVEST_DEFINITIONS.find((d) => d.id === creatureId);
    material = def?.parts.find((p) => p.id === harvestPartOf(modelPartId))?.material;
  }
  if (!material) return null;
  return { material, render: { ...RENDER_MATERIALS[material], ...(PART_MATERIAL_OVERRIDES[`${creatureId}.${modelPartId}`] ?? {}) } };
}

/** 濡れ（0〜1）と傷み（疲労÷限界、0〜1）を入れた、その時の見え方 */
export function weatheredMaterial(r: RenderMaterial, wet: number, wear: number): RenderMaterial {
  const w = Math.max(0, Math.min(1, wet)) * r.wetDarken;
  const t = Math.max(0, Math.min(1, wear)) * r.wearRoughen;
  const shade = (hex: string, k: number): string => {
    const n = parseInt(hex.slice(1), 16);
    const c = (s: number): string => Math.round(Math.max(0, Math.min(255, ((n >> s) & 255) * k))).toString(16).padStart(2, '0');
    return `#${c(16)}${c(8)}${c(0)}`;
  };
  return { ...r, color: shade(r.color, (1 - 0.45 * w) * (1 - 0.25 * t)), roughness: Math.max(0, Math.min(1, r.roughness * (1 - 0.6 * w) + 0.4 * t)) };
}

/** 抜け：部位のマテリアルが決まらない・上書きの部位がない（測定で数える） */
export function checkPartMaterials(): { parts: number; resolved: number; missing: string[] } {
  let parts = 0;
  let resolved = 0;
  const missing: string[] = [];
  for (const c of CREATURE_MODELS) {
    for (const p of c.parts) {
      parts++;
      if (resolvePartMaterial(c.id, p.id)) resolved++;
      else missing.push(`${c.label}.${p.id}`);
    }
  }
  for (const key of Object.keys(PART_MATERIAL_OVERRIDES)) {
    const [cid, pid] = key.split('.');
    if (!CREATURE_MODELS.find((c) => c.id === cid)?.parts.some((p) => p.id === pid)) missing.push(`上書き ${key} の部位がない`);
  }
  return { parts, resolved, missing };
}
