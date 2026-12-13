/**
 * 素材採取定義（docs/harvest-definition-spec-2026-12-13.md）
 *
 * wiki「生物」カテゴリの21種について、個人がその場で採取・狩りして得るパーツと、そのマテリアルを定義する。
 * 集計・産業レベルの採取（EcosystemGrid の台帳）はそのままに、獲った量（食料ユニット）からパーツを割り出して
 * 獲った本人の手元（WorldAgent.pouch、マテリアルごとの体積 L）に入れる。採取量と回復量は台帳の枯渇・回復に従う。
 *
 * パーツは 3D モデル化後のパーツ別マテリアル設定と、ここでの採取定義を id でつなぐ（HarvestPart.id は固定）。
 * status: 'confirmed' はユーザー設定（確定）、'proposal' はロアからの案（要確認）。
 * perUnit は台帳の1ユニット（人間1人の1生活日の食事に当たる量）を獲った時に得られるパーツの体積（L）。数値は仮。
 */

import type { EcoSpeciesId } from './ecologyAndIndustries';
import type { ThreatKind } from './threats';
import type { MaterialId } from './materials';

/** 採取の仕方 */
export type HarvestMethod =
  | 'hand' // 手で摘む・剥がす・拾う
  | 'deer_hunt' // 鹿猟と同じ狩り（追い込み・弓）
  | 'hunt' // 通常の狩り
  | 'net' // 網・釣り
  | 'dive' // 潜って採る
  | 'fell' // 伐る・刈る
  | 'combat'; // 戦って仕留める（脅威）

export const HARVEST_METHOD_LABEL: Record<HarvestMethod, string> = {
  hand: '手で採る',
  deer_hunt: '鹿猟',
  hunt: '狩り',
  net: '網・釣り',
  dive: '潜り採り',
  fell: '伐採・刈り取り',
  combat: '討伐',
};

/** パーツの使い道 */
export type PartUse =
  | 'armor' // 防具
  | 'shoes' // 靴
  | 'ornament' // 装飾具
  | 'arrowhead' // 矢尻
  | 'arrow' // 矢（矢羽・矢柄）
  | 'coldwear' // 防寒具
  | 'clothing' // 衣服
  | 'weapon' // 武具（刃・槍）
  | 'tool' // 道具
  | 'building' // 建材
  | 'fuel' // 燃料・煙幕
  | 'medicine_salt' // 塩化の治療薬
  | 'medicine_wound' // 怪我の治療薬
  | 'food'; // 食用

/** 食べる者 */
export type Eater = 'herbivore_threat' | 'carnivore_threat' | 'human' | 'highlander' | 'abyssal';

export interface HarvestPart {
  /** パーツの id（3D モデルのパーツ名とつなぐ。固定） */
  id: string;
  label: string;
  material: MaterialId;
  /** 台帳1ユニットを獲った時に得る体積（L）。脅威は1頭あたり（成体） */
  perUnit: number;
  uses: readonly PartUse[];
}

export interface HarvestDefinition {
  id: string;
  label: string;
  status: 'confirmed' | 'proposal';
  method: HarvestMethod;
  /** 台帳の種（同じ種の群れ違いを含む）。脅威は threat に書く */
  eco?: readonly EcoSpeciesId[];
  threat?: ThreatKind;
  parts: readonly HarvestPart[];
  edibleBy: readonly Eater[];
  /** 毒性 */
  toxic: boolean;
  /** 薬効（なければ null） */
  remedy: 'salt' | 'wound' | null;
  /** 加工なしで食べた時の作用 */
  rawEffect?: string;
  /** 牧畜できる種 */
  domesticable?: boolean;
  appearance: string;
}

const part = (id: string, label: string, material: MaterialId, perUnit: number, uses: readonly PartUse[]): HarvestPart => ({ id, label, material, perUnit, uses });

export const HARVEST_DEFINITIONS: readonly HarvestDefinition[] = [
  /* ───────── ユーザー設定（確定） ───────── */
  {
    id: 'mist_moss', label: '霧吸い苔', status: 'confirmed', method: 'hand', eco: ['mist_moss', 'mist_moss_high'],
    parts: [
      part('moss', '苔', 'moss', 0.5, ['medicine_salt']),
      part('amber_crystal', '潮珀の結晶', 'amber', 0.01, ['ornament']),
    ],
    edibleBy: ['herbivore_threat'], toxic: false, remedy: 'salt', rawEffect: '加工なしで食べると攻撃性が上がる',
    appearance: '岩や地面に付着する濃い緑の苔。吸った霧を潮珀化した箇所がところどころにある',
  },
  {
    id: 'shadowless_fern', label: '無影シダ', status: 'confirmed', method: 'hand', eco: ['shadowless_fern'],
    parts: [
      part('leaf', '葉', 'fern', 0.4, ['medicine_wound', 'food']),
      part('stem', '茎', 'fern', 0.2, ['medicine_wound', 'food']),
    ],
    edibleBy: ['herbivore_threat', 'highlander', 'human'], toxic: false, remedy: 'wound',
    appearance: '地面から直接生える群生のシダ',
  },
  {
    id: 'white_serow', label: '白翼カモシカ', status: 'confirmed', method: 'deer_hunt', eco: ['white_serow', 'white_serow_high'],
    parts: [
      part('horn', '角', 'horn', 0.02, ['ornament', 'arrowhead']),
      part('hoof', '蹄', 'hoof', 0.006, ['ornament']),
      part('body_hide', '身体（革）', 'hide', 0.12, ['armor', 'shoes']),
      part('body_bone', '身体（骨）', 'bone', 0.03, ['ornament', 'arrowhead']),
      part('body_feather', '身体（羽根）', 'feather', 0.15, ['coldwear', 'arrow']),
    ],
    edibleBy: ['carnivore_threat', 'highlander', 'human'], toxic: false, remedy: null,
    appearance: '体毛も羽根も茶色で、大きな角を携えた鹿',
  },
  {
    id: 'rock_sheep', label: '岩羊', status: 'confirmed', method: 'hunt', eco: ['rock_sheep', 'rock_sheep_low'], domesticable: true,
    parts: [
      part('fur', '毛皮', 'fur', 0.3, ['armor', 'clothing', 'coldwear']),
      part('hoof', '蹄', 'hoof', 0.006, ['ornament']),
      part('body_bone', '身体（骨）', 'bone', 0.03, ['ornament', 'arrowhead']),
    ],
    edibleBy: ['carnivore_threat', 'highlander', 'human'], toxic: false, remedy: null,
    appearance: '体毛は灰や白。普通の羊',
  },
  {
    id: 'forest_deer', label: '森鹿', status: 'confirmed', method: 'deer_hunt', eco: ['forest_deer'],
    parts: [
      part('horn', '角', 'horn', 0.015, ['ornament', 'arrowhead']),
      part('hoof', '蹄', 'hoof', 0.005, ['ornament']),
      part('body_hide', '身体（革）', 'hide', 0.1, ['armor', 'shoes']),
      part('body_bone', '身体（骨）', 'bone', 0.03, ['ornament', 'arrowhead']),
    ],
    edibleBy: ['carnivore_threat', 'highlander', 'human'], toxic: false, remedy: null,
    appearance: '体毛は茶色で、大きな角を携えた鹿（白翼カモシカより小型）。羽はない',
  },

  /* ───────── 案（要確認、ロアから） ───────── */
  {
    id: 'tide_grass', label: '潮待ち草', status: 'proposal', method: 'hand', eco: ['tide_grass', 'tide_grass_inland'],
    parts: [part('leaf', '葉', 'leaf', 0.5, ['food']), part('stem', '茎', 'leaf', 0.2, ['clothing'])],
    edibleBy: ['herbivore_threat', 'human', 'highlander'], toxic: false, remedy: null,
    appearance: '潮の満ち引きを待って葉を開く汽水の草',
  },
  {
    id: 'blackwood_tree', label: '黒木マングローブ', status: 'proposal', method: 'fell', eco: ['blackwood_tree'],
    parts: [
      part('trunk', '幹', 'blackwood', 3, ['building', 'weapon', 'tool', 'arrow']),
      part('root', '気根', 'blackwood', 0.8, ['building', 'tool']),
    ],
    edibleBy: [], toxic: false, remedy: null,
    appearance: '潮間帯に気根を張る黒い材のマングローブ',
  },
  {
    id: 'saltflower_reed', label: '塩華アシ', status: 'proposal', method: 'fell', eco: ['saltflower_reed'],
    parts: [part('stem', '茎', 'reed', 3, ['fuel', 'arrow', 'clothing']), part('flower', '塩華', 'salt', 0.05, ['fuel'])],
    edibleBy: [], toxic: false, remedy: null,
    appearance: '塩の結晶を花のように付ける可燃性のアシ',
  },
  {
    id: 'salt_goat', label: '塩舐めヤギ', status: 'proposal', method: 'hunt', eco: ['salt_goat'], domesticable: true,
    parts: [
      part('fur', '毛皮', 'fur', 0.15, ['clothing', 'coldwear']),
      part('horn', '角', 'horn', 0.01, ['ornament', 'arrowhead']),
      part('hoof', '蹄', 'hoof', 0.004, ['ornament']),
    ],
    edibleBy: ['carnivore_threat', 'human', 'highlander'], toxic: false, remedy: null,
    appearance: '塩を舐めて暮らす平野のヤギ',
  },
  {
    id: 'twobreath_crab', label: '二息ガニ', status: 'proposal', method: 'hand', eco: ['twobreath_crab'],
    parts: [part('shell', '甲殻', 'chitin', 0.1, ['armor', 'ornament']), part('claw', '鋏', 'chitin', 0.04, ['tool', 'arrowhead'])],
    edibleBy: ['carnivore_threat', 'human', 'abyssal'], toxic: false, remedy: null,
    appearance: '水と空気の二つの息をする潮間帯のカニ',
  },
  {
    id: 'lantern_kelp', label: '灯籠海藻', status: 'proposal', method: 'dive', eco: ['lantern_kelp'],
    parts: [part('blade', '葉状体', 'kelp', 1.5, ['food']), part('lantern', '発光器', 'kelp', 0.05, ['ornament'])],
    edibleBy: ['herbivore_threat', 'human', 'abyssal'], toxic: false, remedy: null,
    appearance: '灯籠のように光る珊瑚棚の海藻',
  },
  {
    id: 'salt_coral', label: '塩晶珊瑚', status: 'proposal', method: 'dive', eco: ['salt_coral'],
    parts: [part('skeleton', '骨格', 'coral', 0.6, ['building', 'ornament', 'armor'])],
    edibleBy: [], toxic: false, remedy: null,
    appearance: '塩の結晶が育つ珊瑚',
  },
  {
    id: 'mirror_sardine', label: '鏡ウロコイワシ', status: 'proposal', method: 'net', eco: ['mirror_sardine'],
    parts: [part('scale', '鱗', 'scale', 0.03, ['ornament'])],
    edibleBy: ['carnivore_threat', 'human', 'abyssal'], toxic: false, remedy: null,
    appearance: '鏡のような鱗のイワシ',
  },
  {
    id: 'glow_minnow', label: '発光小魚', status: 'proposal', method: 'net', eco: ['glow_minnow'],
    parts: [part('glow', '発光器', 'scale', 0.01, ['ornament'])],
    edibleBy: ['carnivore_threat', 'human', 'abyssal'], toxic: false, remedy: null,
    appearance: '藻場に群れる光る小魚',
  },
  {
    id: 'migratory_shoal', label: '回遊魚群', status: 'proposal', method: 'net', eco: ['migratory_shoal'],
    parts: [part('scale', '鱗', 'scale', 0.02, ['ornament']), part('bone', '骨', 'bone', 0.02, ['arrowhead', 'tool'])],
    edibleBy: ['carnivore_threat', 'human', 'abyssal'], toxic: false, remedy: null,
    appearance: '外洋を巡る大きな魚の群れ',
  },
  {
    id: 'shellback_turtle', label: '殻背カメ', status: 'proposal', method: 'dive', eco: ['shellback_turtle'],
    parts: [part('carapace', '甲羅', 'shell', 0.3, ['armor', 'ornament'])],
    edibleBy: ['carnivore_threat', 'human', 'abyssal'], toxic: false, remedy: null,
    appearance: '殻を背負う珊瑚棚のカメ',
  },
  {
    id: 'mist_wolf', label: '霧狼', status: 'proposal', method: 'combat', threat: 'mist_wolf',
    parts: [
      part('fur', '毛皮', 'fur', 6, ['armor', 'coldwear']),
      part('fang', '牙', 'fang', 0.08, ['arrowhead', 'weapon', 'ornament']),
      part('bone', '骨', 'bone', 0.6, ['arrowhead', 'tool']),
    ],
    edibleBy: ['human', 'highlander', 'abyssal'], toxic: false, remedy: null,
    appearance: '霧樹林に棲む狼',
  },
  {
    id: 'salt_eel', label: '塩食いウツボ', status: 'proposal', method: 'combat', threat: 'salt_eel',
    parts: [part('skin', '皮', 'hide', 4, ['armor', 'shoes']), part('fang', '牙', 'fang', 0.1, ['arrowhead', 'weapon'])],
    edibleBy: ['human', 'abyssal'], toxic: false, remedy: null,
    appearance: '塩を食う大きなウツボ',
  },
  {
    id: 'scissor_shark', label: '鋏鮫', status: 'proposal', method: 'combat', threat: 'scissor_shark',
    parts: [
      part('jaw_blade', '顎刃（上下一対）', 'fang', 1.2, ['weapon', 'tool']),
      part('skin', '鮫皮', 'hide', 5, ['armor', 'shoes']),
    ],
    edibleBy: ['human', 'abyssal'], toxic: false, remedy: null,
    appearance: '頭部全体が上下一対の長く平たい刃状の顎そのものになった鮫（見た目は確定）',
  },
  {
    id: 'abyss_wyrm', label: '深淵の海竜', status: 'proposal', method: 'combat', threat: 'abyss_wyrm',
    parts: [
      part('scale', '鱗', 'scale', 30, ['armor', 'ornament']),
      part('fang', '牙', 'fang', 3, ['weapon']),
      part('bone', '骨', 'bone', 40, ['building', 'weapon']),
    ],
    edibleBy: ['human', 'abyssal'], toxic: false, remedy: null,
    appearance: '外洋の深みに棲む特異点獣',
  },
  {
    id: 'rock_devourer', label: '岩喰いの巨獣', status: 'proposal', method: 'combat', threat: 'rock_devourer',
    parts: [
      part('rock_hide', '岩殻', 'stone', 40, ['building', 'armor']),
      part('fang', '牙', 'fang', 3, ['weapon']),
      part('bone', '骨', 'bone', 35, ['building', 'weapon']),
    ],
    edibleBy: ['human', 'highlander'], toxic: false, remedy: null,
    appearance: '結晶峰の岩を喰らう特異点獣',
  },
];

const BY_ECO = new Map<EcoSpeciesId, HarvestDefinition>();
const BY_THREAT = new Map<ThreatKind, HarvestDefinition>();
for (const d of HARVEST_DEFINITIONS) {
  for (const e of d.eco ?? []) BY_ECO.set(e, d);
  if (d.threat) BY_THREAT.set(d.threat, d);
}
export const harvestDefOfEco = (id: EcoSpeciesId): HarvestDefinition | undefined => BY_ECO.get(id);
export const harvestDefOfThreat = (k: ThreatKind): HarvestDefinition | undefined => BY_THREAT.get(k);

/** 狩り（獣を追う）かどうか。狩りは体力を使い、武具があると仕留めやすい */
export const isHuntMethod = (m: HarvestMethod): boolean => m === 'deer_hunt' || m === 'hunt' || m === 'combat';

/* ─────────────────────── 作る品（武具・防具・道具の開発） ─────────────────────── */

export type CraftKind = 'weapon' | 'armor' | 'shoes' | 'coldwear' | 'ornament' | 'tool';

export const CRAFT_KIND_LABEL: Record<CraftKind, string> = {
  weapon: '武具',
  armor: '防具',
  shoes: '靴',
  coldwear: '防寒具',
  ornament: '装飾具',
  tool: '道具',
};

/** 素材の一口：いずれかのマテリアルを volume L（左から先に使う） */
export interface RecipeInput {
  anyOf: readonly MaterialId[];
  volume: number;
}

export interface CraftRecipe {
  id: string;
  label: string;
  kind: CraftKind;
  /** 作り手の職（身を守りたい者は手元の素材で自分の分も作れる。Harvesting） */
  maker: 'weaponsmith' | 'artisan';
  inputs: readonly RecipeInput[];
}

/** 作り方（開発の単位）。初めて作られた時を「開発」として数える */
export const CRAFT_RECIPES: readonly CraftRecipe[] = [
  { id: 'bone_arrows', label: '骨角の矢尻と羽根の矢', kind: 'weapon', maker: 'weaponsmith', inputs: [{ anyOf: ['horn', 'bone', 'fang', 'chitin'], volume: 0.08 }, { anyOf: ['blackwood', 'reed'], volume: 0.4 }, { anyOf: ['feather'], volume: 0.05 }] },
  { id: 'horn_spear', label: '角の穂先の槍', kind: 'weapon', maker: 'weaponsmith', inputs: [{ anyOf: ['horn', 'fang'], volume: 0.15 }, { anyOf: ['blackwood'], volume: 1.0 }] },
  { id: 'jaw_blade', label: '鋏鮫の顎刃の剣', kind: 'weapon', maker: 'weaponsmith', inputs: [{ anyOf: ['fang'], volume: 0.6 }, { anyOf: ['blackwood', 'bone'], volume: 0.2 }] },
  { id: 'hide_armor', label: '革の防具', kind: 'armor', maker: 'weaponsmith', inputs: [{ anyOf: ['hide'], volume: 1.2 }] },
  { id: 'fur_armor', label: '毛皮の防具', kind: 'armor', maker: 'weaponsmith', inputs: [{ anyOf: ['fur'], volume: 1.8 }, { anyOf: ['bone', 'hoof', 'chitin'], volume: 0.05 }] },
  { id: 'shell_armor', label: '甲羅・甲殻・鱗の防具', kind: 'armor', maker: 'weaponsmith', inputs: [{ anyOf: ['shell', 'chitin', 'scale', 'coral'], volume: 0.8 }, { anyOf: ['hide', 'fur', 'reed'], volume: 0.3 }] },
  { id: 'hide_shoes', label: '革の靴', kind: 'shoes', maker: 'artisan', inputs: [{ anyOf: ['hide'], volume: 0.3 }] },
  { id: 'feather_coldwear', label: '羽根の防寒具', kind: 'coldwear', maker: 'artisan', inputs: [{ anyOf: ['feather'], volume: 1.2 }, { anyOf: ['hide', 'fur'], volume: 0.2 }] },
  { id: 'fur_coldwear', label: '毛皮の防寒具', kind: 'coldwear', maker: 'artisan', inputs: [{ anyOf: ['fur'], volume: 1.5 }] },
  { id: 'horn_ornament', label: '角・骨・蹄の装飾具', kind: 'ornament', maker: 'artisan', inputs: [{ anyOf: ['horn', 'hoof', 'bone', 'fang'], volume: 0.04 }] },
  { id: 'shine_ornament', label: '鱗・発光器・潮珀の装飾具', kind: 'ornament', maker: 'artisan', inputs: [{ anyOf: ['scale', 'amber', 'coral', 'shell'], volume: 0.05 }] },
  { id: 'bone_tool', label: '骨角の刃と黒木の柄の道具', kind: 'tool', maker: 'artisan', inputs: [{ anyOf: ['bone', 'horn', 'fang', 'chitin', 'hoof'], volume: 0.1 }, { anyOf: ['blackwood'], volume: 0.6 }] },
];

/** 素材の時価のもと（塩貨 / L。数値は仮） */
export const BASE_MATERIAL_PRICE: Partial<Record<MaterialId, number>> = {
  hide: 1.5,
  fur: 1.2,
  horn: 6,
  hoof: 5,
  bone: 3,
  feather: 2,
  fern: 1,
  moss: 0.8,
  scale: 4,
  chitin: 2,
  fang: 8,
  amber: 8,
  blackwood: 0.15,
  reed: 0.1,
  coral: 2,
  shell: 1.5,
};

/** 作った品の時価のもと（塩貨。武具・道具は既存の値段 FIRST_PRICES を使う） */
export const BASE_GOOD_PRICE: Record<Exclude<CraftKind, 'weapon' | 'tool'>, number> = {
  armor: 10,
  shoes: 3,
  coldwear: 6,
  ornament: 5,
};
