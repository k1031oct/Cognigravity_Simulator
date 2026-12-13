/**
 * マテリアルの密度と、品物の体積（docs/material-weight-spec-2026-12-13.md）
 *
 * 品物の重さは、マテリアルの体積と密度で決める（重さ＝体積×密度）。マテリアルは物質の側の固定値で、社会の側の値ではない。
 * 品物は「どのマテリアルをどれだけの体積で持つか」（Matter）として書く。いくつかの素材を組み合わせて作る品物（保存食・建材の束・
 * 衣など）は、作る時に使った素材の体積と質量をそのまま引き継ぐ（composeMatter。密度は質量÷体積で決まる）。
 * 重さは空間の側の状態で、社会の側へは数字ではなく「重くて歩みが遅い・疲れる・持ちきれない・落とす」として渡す（engine/space/Load）。
 *
 * マテリアルの疲労（docs/material-fatigue-spec-2026-12-13.md）：マテリアルごとに疲労の溜まりやすさ（経年・霧・潮・濁り・高低差・使う事）と
 * 限界を持つ。物質の側の固定値。品物の疲労の溜まりやすさと限界は、素材の内訳（parts）の体積で重み付けて引く（fatigueOf）。
 */

import type { FoodItemId, RawFoodId } from './foodItems';
import type { Species } from '../models/types';
import type { BandId } from './biomes';

export type MaterialId =
  | 'water'
  | 'flesh'
  | 'milk'
  | 'egg'
  | 'kelp'
  | 'leaf'
  | 'salt'
  | 'amber'
  | 'blackwood'
  | 'bone'
  | 'zinc'
  | 'reed'
  | 'coral'
  | 'moss'
  | 'shell'
  | 'stone'
  // 素材採取定義（docs/harvest-definition-spec-2026-12-13.md）で、生き物のパーツとして加えたマテリアル
  | 'hide'
  | 'fur'
  | 'horn'
  | 'hoof'
  | 'feather'
  | 'fern'
  | 'scale'
  | 'chitin'
  | 'fang';

export interface MaterialDef {
  id: MaterialId;
  label: string;
  /** 密度（kg/L） */
  density: number;
  /** 疲労の限界（これを超えると壊れる） */
  limit: number;
  /** 疲労の溜まりやすさ（1ティックあたり、条件の強さ 1 の時。use は使う1ティックあたり） */
  fatigue: FatigueRates;
}

/** 疲労を溜める条件：経年・霧・潮（水に浸かる）・濁り・高低差（傾いた地面の荷重）・使う事 */
export const FATIGUE_FACTORS = ['time', 'mist', 'tide', 'murk', 'relief', 'use'] as const;
export type FatigueFactor = (typeof FATIGUE_FACTORS)[number];
export type FatigueRates = Record<FatigueFactor, number>;

/** 溜まりやすさ（経年・霧・潮・濁り・高低差・使う） */
const rates = (time: number, mist: number, tide: number, murk: number, relief: number, use: number): FatigueRates => ({ time, mist, tide, murk, relief, use });
/** 建物に使わない（食べ物・水の）マテリアルの疲労：すぐ傷む */
const SOFT = rates(0.002, 0.004, 0.01, 0.006, 0.0005, 0.004);

/** マテリアルの密度（固定値。ばら積みの隙間は品物の体積の側に含める） */
export const MATERIALS: Record<MaterialId, MaterialDef> = {
  water: { id: 'water', label: '水', density: 1, limit: 5, fatigue: SOFT },
  flesh: { id: 'flesh', label: '肉・魚の身', density: 1.05, limit: 5, fatigue: SOFT },
  milk: { id: 'milk', label: '乳', density: 1.03, limit: 5, fatigue: SOFT },
  egg: { id: 'egg', label: '卵（殻つき・詰めた嵩）', density: 0.65, limit: 5, fatigue: SOFT },
  kelp: { id: 'kelp', label: '濡れた海藻', density: 1.0, limit: 5, fatigue: SOFT },
  leaf: { id: 'leaf', label: '野草の葉（束ねた嵩）', density: 0.35, limit: 5, fatigue: SOFT },
  salt: { id: 'salt', label: '塩', density: 1.2, limit: 20, fatigue: rates(0.0005, 0.006, 0.05, 0.002, 0.0005, 0.002) },
  amber: { id: 'amber', label: '潮珀', density: 1.08, limit: 40, fatigue: rates(0.0006, 0.001, 0.002, 0.004, 0.0005, 0.004) },
  blackwood: { id: 'blackwood', label: '黒木', density: 0.75, limit: 60, fatigue: rates(0.004, 0.01, 0.02, 0.01, 0.003, 0.003) },
  bone: { id: 'bone', label: '獣骨', density: 1.9, limit: 50, fatigue: rates(0.001, 0.002, 0.01, 0.005, 0.001, 0.004) },
  zinc: { id: 'zinc', label: '亜鉛', density: 7.1, limit: 80, fatigue: rates(0.0004, 0.004, 0.04, 0.004, 0.0005, 0.002) },
  reed: { id: 'reed', label: 'アシ', density: 0.3, limit: 15, fatigue: rates(0.0015, 0.002, 0.01, 0.003, 0.0005, 0.003) },
  coral: { id: 'coral', label: '塩晶珊瑚', density: 1.5, limit: 40, fatigue: rates(0.003, 0.004, 0.0005, 0.008, 0.001, 0.003) },
  moss: { id: 'moss', label: '霧吸い苔', density: 0.2, limit: 10, fatigue: rates(0.003, 0, 0.01, 0.004, 0.0005, 0.002) },
  shell: { id: 'shell', label: '貝殻', density: 1.4, limit: 30, fatigue: rates(0.0006, 0.001, 0.002, 0.004, 0.0005, 0.004) },
  stone: { id: 'stone', label: '石', density: 2.6, limit: 100, fatigue: rates(0.0005, 0.001, 0.12, 0.0033, 0.005, 0.002) },
  // 生き物のパーツ（数値は仮。素材採取定義）
  hide: { id: 'hide', label: '革（なめした皮）', density: 0.95, limit: 35, fatigue: rates(0.0015, 0.004, 0.012, 0.004, 0.001, 0.004) },
  fur: { id: 'fur', label: '毛皮', density: 0.4, limit: 25, fatigue: rates(0.0015, 0.005, 0.015, 0.004, 0.001, 0.004) },
  horn: { id: 'horn', label: '角（カルシウム）', density: 1.6, limit: 45, fatigue: rates(0.0008, 0.002, 0.006, 0.004, 0.001, 0.004) },
  hoof: { id: 'hoof', label: '蹄（エナメル質）', density: 2.0, limit: 50, fatigue: rates(0.0006, 0.001, 0.004, 0.004, 0.001, 0.004) },
  feather: { id: 'feather', label: '羽根', density: 0.05, limit: 10, fatigue: rates(0.002, 0.006, 0.02, 0.004, 0.0005, 0.005) },
  fern: { id: 'fern', label: '無影シダの葉と茎', density: 0.3, limit: 5, fatigue: SOFT },
  scale: { id: 'scale', label: '鱗', density: 1.3, limit: 30, fatigue: rates(0.0008, 0.001, 0.003, 0.004, 0.0005, 0.004) },
  chitin: { id: 'chitin', label: '甲殻', density: 1.2, limit: 25, fatigue: rates(0.001, 0.002, 0.004, 0.004, 0.001, 0.005) },
  fang: { id: 'fang', label: '牙・顎刃', density: 2.1, limit: 70, fatigue: rates(0.0005, 0.001, 0.004, 0.003, 0.0005, 0.003) },
};

/** 素材の一片：どのマテリアルを何リットル（負の体積は、作る時に抜けた分。干して抜けた水など） */
export interface MatterPart {
  material: MaterialId;
  volume: number;
}

/** 品物の物としての形：素材の内訳と、合わせた体積（L）・密度（kg/L） */
export interface Matter {
  parts: MatterPart[];
  volume: number;
  density: number;
}

/** 素材を組み合わせて品物にする：体積と質量を足し合わせ、密度は質量÷体積（作る時に使った素材から引き継ぐ） */
export function composeMatter(parts: MatterPart[]): Matter {
  let volume = 0;
  let mass = 0;
  for (const p of parts) {
    volume += p.volume;
    mass += p.volume * MATERIALS[p.material].density;
  }
  return { parts, volume: Math.max(1e-6, volume), density: volume > 1e-6 ? Math.max(0, mass) / volume : 0 };
}

/** 品物の疲労の溜まりやすさと限界：素材の体積で重み付ける（抜けた分＝負の体積は数えない） */
export function fatigueOf(m: Matter): { limit: number; rates: FatigueRates } {
  const out: FatigueRates = rates(0, 0, 0, 0, 0, 0);
  let limit = 0;
  let vol = 0;
  for (const p of m.parts) {
    if (p.volume <= 0) continue;
    const def = MATERIALS[p.material];
    vol += p.volume;
    limit += def.limit * p.volume;
    for (const f of FATIGUE_FACTORS) out[f] += def.fatigue[f] * p.volume;
  }
  if (vol <= 0) return { limit: 1, rates: out };
  for (const f of FATIGUE_FACTORS) out[f] /= vol;
  return { limit: limit / vol, rates: out };
}

/** 重さ（kg）＝体積×密度 */
export const weightOf = (m: Matter): number => m.volume * m.density;

const one = (material: MaterialId, volume: number): Matter => composeMatter([{ material, volume }]);

/** 生食料1ユニット（人間1人の1生活日の食事）の体積 */
const RAW_FOOD_MATTER: Record<RawFoodId, Matter> = {
  fish: one('flesh', 1.4),
  meat: one('flesh', 1.2),
  eggs: one('egg', 1.6),
  kelp: one('kelp', 2.0),
  greens: one('leaf', 3.0),
  milk: one('milk', 1.8),
};

/**
 * 保存食1ユニット：もとの生食料に塩を足し、干して・漬けて抜けた水を引く（作る時に使った素材から引き継ぐ）。
 * [もとの生食料, 足す塩（L）, 抜ける水（L）]
 */
const PRESERVE_RECIPE: Record<Exclude<FoodItemId, RawFoodId>, [RawFoodId, number, number]> = {
  salted_fish: ['fish', 0.12, 0.75],
  cured_meat: ['meat', 0.08, 0.75],
  salted_eggs: ['eggs', 0.15, 0.1],
  fermented_kelp: ['kelp', 0.1, 1.1],
  pickled_greens: ['greens', 0.12, 0],
  goat_cheese: ['milk', 0.04, 1.2],
};

function preserved(id: Exclude<FoodItemId, RawFoodId>): Matter {
  const [raw, salt, water] = PRESERVE_RECIPE[id];
  // 塩漬け野草は葉を詰めて漬けるので、嵩はもとの葉の 1/3 に縮み、漬け水が入る
  if (id === 'pickled_greens') return composeMatter([{ material: 'leaf', volume: 1.0 }, { material: 'water', volume: 0.35 }, { material: 'salt', volume: salt }]);
  return composeMatter([...RAW_FOOD_MATTER[raw].parts, { material: 'salt', volume: salt }, { material: 'water', volume: -water }]);
}

export const FOOD_MATTER: Record<FoodItemId, Matter> = {
  ...RAW_FOOD_MATTER,
  salted_fish: preserved('salted_fish'),
  cured_meat: preserved('cured_meat'),
  salted_eggs: preserved('salted_eggs'),
  fermented_kelp: preserved('fermented_kelp'),
  pickled_greens: preserved('pickled_greens'),
  goat_cheese: preserved('goat_cheese'),
};

/** 食料1ユニットの重さ（kg） */
export const FOOD_UNIT_KG: Record<FoodItemId, number> = Object.fromEntries(
  Object.entries(FOOD_MATTER).map(([k, v]) => [k, weightOf(v)])
) as Record<FoodItemId, number>;

/** 掘った潮珀1単位（掘り出した値の1）の物としての形 */
export const AMBER_UNIT: Matter = one('amber', 0.7);
/** 建材・武具材1単位（黒木・獣骨・亜鉛の束） */
export const BUILDING_MATERIAL_UNIT: Matter = composeMatter([
  { material: 'blackwood', volume: 12 },
  { material: 'bone', volume: 1 },
  { material: 'zinc', volume: 0.1 },
]);

/** 着ている衣（種族の形で、種族の材から作る） */
export const CLOTHING_MATTER: Record<Species, Matter> = {
  human: one('reed', 5),
  abyssal: one('coral', 1.2),
  highlander: one('moss', 6),
};

/** 施設の建物（建材の束を MATERIALS_NEEDED＝6 単位） */
export const FACILITY_MATTER: Matter = composeMatter(BUILDING_MATERIAL_UNIT.parts.map((p) => ({ material: p.material, volume: p.volume * 6 })));
/** 住まい（種族の形で、種族の材から建てる。Exposure.DWELLING_MATERIAL） */
export const DWELLING_MATTER: Record<Species, Matter> = {
  human: composeMatter(BUILDING_MATERIAL_UNIT.parts.map((p) => ({ material: p.material, volume: p.volume * 2 }))),
  abyssal: composeMatter([{ material: 'coral', volume: 40 }, { material: 'shell', volume: 8 }]),
  highlander: composeMatter([{ material: 'moss', volume: 60 }, { material: 'stone', volume: 20 }]),
};
/** 洞窟・穴の壁（掘り抜いた岩） */
export const CAVE_MATTER: Matter = one('stone', 1);
/**
 * 自然洞窟の壁（帯域ごと。docs/natural-caves-spec-2026-12-13.md）。山と潮間帯は岩、海は塩晶珊瑚に覆われた洞窟。
 * 数値は仮：海中の岩は常に潮に浸かる扱いで数百ティックで崩れるため、海の帯域は珊瑚の壁にしている
 */
export const NATURAL_CAVE_MATTER: Record<BandId, Matter> = {
  1: one('stone', 1),
  2: one('stone', 1),
  3: one('stone', 1),
  4: one('stone', 1),
  5: one('coral', 1),
  6: one('coral', 1),
};

/** 品物の一覧（ItemNaming の ITEM_CATALOG の、手で運べる物）の物としての形 */
export const ITEM_MATTER: Record<string, Matter> = {
  clothing_human: CLOTHING_MATTER.human,
  clothing_abyssal: CLOTHING_MATTER.abyssal,
  clothing_highlander: CLOTHING_MATTER.highlander,
  gloves: composeMatter([{ material: 'zinc', volume: 0.04 }, { material: 'reed', volume: 0.5 }]),
  gear: composeMatter([{ material: 'shell', volume: 3 }, { material: 'reed', volume: 1 }]),
  tool: composeMatter([{ material: 'blackwood', volume: 1.2 }, { material: 'stone', volume: 0.3 }]),
  weapon: composeMatter([{ material: 'blackwood', volume: 2.0 }, { material: 'bone', volume: 0.1 }]),
  food_preserved: FOOD_MATTER.salted_fish,
  carry_shelf: one('blackwood', 3),
  bone_flute: one('bone', 0.08),
};
