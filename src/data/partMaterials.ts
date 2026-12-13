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
}

const m = (color: string, roughness: number, metalness: number, translucency = 0, wetDarken = 0.3, wearRoughen = 0.3, emissive = '#000000', emissiveStrength = 0): RenderMaterial => ({
  color, roughness, metalness, emissive, emissiveStrength, translucency, wetDarken, wearRoughen,
});

/** マテリアルごとの描画の質感 */
export const RENDER_MATERIALS: Record<MaterialId, RenderMaterial> = {
  water: m('#1e4f6b', 0.05, 0, 0.8, 0, 0),
  flesh: m('#8a4b3c', 0.6, 0, 0.3, 0.2, 0.2),
  milk: m('#f1ede4', 0.4, 0, 0.4, 0, 0),
  egg: m('#e8dcc4', 0.35, 0, 0.2, 0.1, 0.2),
  kelp: m('#3f6b3a', 0.5, 0, 0.5, 0.2, 0.3),
  leaf: m('#5f8a3e', 0.6, 0, 0.45, 0.3, 0.4),
  salt: m('#eef2f4', 0.3, 0, 0.35, 0.5, 0.5),
  amber: m('#d9952b', 0.15, 0, 0.6, 0.1, 0.2, '#f2a93b', 0.25),
  blackwood: m('#2a2420', 0.75, 0, 0, 0.4, 0.6),
  bone: m('#e4dbc6', 0.55, 0, 0.1, 0.2, 0.4),
  zinc: m('#a7aeb4', 0.35, 0.9, 0, 0.2, 0.6),
  reed: m('#b9a76a', 0.7, 0, 0.3, 0.3, 0.5),
  coral: m('#e8a798', 0.65, 0, 0.15, 0.2, 0.4),
  moss: m('#2f5d34', 0.9, 0, 0.2, 0.5, 0.3),
  shell: m('#c9b79a', 0.4, 0, 0.05, 0.3, 0.4),
  stone: m('#6b6b6b', 0.85, 0, 0, 0.35, 0.3),
  hide: m('#7a5a3c', 0.7, 0, 0, 0.4, 0.5),
  fur: m('#8f8a82', 0.95, 0, 0.05, 0.6, 0.5),
  horn: m('#5a4632', 0.4, 0, 0.1, 0.2, 0.3),
  hoof: m('#3b3028', 0.5, 0, 0, 0.2, 0.3),
  feather: m('#7b5b3a', 0.8, 0, 0.35, 0.6, 0.5),
  fern: m('#4f7f45', 0.6, 0, 0.45, 0.3, 0.4),
  scale: m('#b8c6cc', 0.2, 0.4, 0.1, 0.1, 0.3),
  chitin: m('#a2552f', 0.45, 0, 0.05, 0.2, 0.3),
  fang: m('#ece6d6', 0.25, 0.1, 0.05, 0.1, 0.3),
};

/** 種によって違う部位（「採取定義 id.モデルの部位 id」） */
export const PART_MATERIAL_OVERRIDES: Record<string, Partial<RenderMaterial>> = {
  // 霧吸い苔：吸った霧が潮珀化した箇所が光る
  'mist_moss.amber_crystal': { emissive: '#ffb347', emissiveStrength: 0.6 },
  // 白翼カモシカ：体毛も羽根も茶色
  'white_serow.body_feather': { color: '#6e4e30' },
  'white_serow.wing': { color: '#6e4e30' },
  'white_serow.body_hide': { color: '#6a4a2e' },
  // 岩羊：灰や白
  'rock_sheep.fur': { color: '#c9c7c2' },
  // 森鹿：茶
  'forest_deer.body_hide': { color: '#7a4f2a' },
  // 塩舐めヤギ
  'salt_goat.fur': { color: '#d8d0c0' },
  // 灯籠海藻・発光小魚：光る
  'lantern_kelp.lantern': { emissive: '#9ff2d0', emissiveStrength: 1.2, translucency: 0.8 },
  'glow_minnow.glow': { emissive: '#7fd8ff', emissiveStrength: 1.0 },
  // 鏡ウロコイワシ：鏡のような鱗
  'mirror_sardine.scale': { roughness: 0.05, metalness: 0.9, color: '#dfe7ea' },
  // 塩晶珊瑚
  'salt_coral.skeleton': { color: '#f0c9c0' },
  // 霧狼
  'mist_wolf.fur': { color: '#9aa3a8' },
  // 鋏鮫：頭部の上下一対の刃（平たく長い刃のつや）
  'scissor_shark.jaw_blade_upper': { color: '#d8d4c8', roughness: 0.15, metalness: 0.35 },
  'scissor_shark.jaw_blade_lower': { color: '#d8d4c8', roughness: 0.15, metalness: 0.35 },
  'scissor_shark.skin': { color: '#4b5a63', roughness: 0.55 },
  // 深淵の海竜・岩喰いの巨獣
  'abyss_wyrm.scale': { color: '#1f3b4d', metalness: 0.5, emissive: '#2b6f8f', emissiveStrength: 0.15 },
  'rock_devourer.rock_hide': { color: '#55524c', roughness: 0.95 },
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
