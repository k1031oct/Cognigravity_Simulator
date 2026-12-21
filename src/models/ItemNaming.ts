/**
 * 品物のジャンル判定と命名（docs/necessities-commerce-spec-2026-12-11.md 13章）
 *
 * ジャンルは品物に固定しない。形・置き場所と扱い・できることから後で判定する（同じ棚でも、背負えば運搬具、
 * 住まいに置けば家具、市に据えれば店舗設備）。名前は「素材・由来＋機能＋形」で、末尾の形で何であるかが分かる。
 * 定着した物には土地や作り手の名が付いて固有名へ育ってよいが、表示では一般名・ジャンル・機能を併記する。
 * 判定と命名は表示と記録のためのもので、シミュレーションの値を動かさない。
 */

import type { FacilityId } from './types';
import { bandAt } from './Geography';

/** 置き場所と扱い */
export type Placement = 'worn' | 'held' | 'home' | 'site' | 'shared' | 'consumed';
/** できること */
export type ItemFunction = 'protect' | 'assist' | 'break' | 'carry' | 'store' | 'signal' | 'record' | 'gather' | 'work' | 'nourish' | 'heal' | 'trade' | 'shelter';
export type Genre = 'equipment' | 'tool' | 'furniture' | 'facility' | 'consumable';

export const GENRE_LABEL: Record<Genre, string> = {
  equipment: '装備',
  tool: '道具',
  furniture: '家具・家財',
  facility: '施設・仕組み',
  consumable: '消耗品',
};

export const PLACEMENT_LABEL: Record<Placement, string> = {
  worn: '身に着ける',
  held: '手に持つ',
  home: '住まいに置く',
  site: '場所に据える',
  shared: '皆で使う',
  consumed: '消費して消える',
};

export const FUNCTION_LABEL: Record<ItemFunction, string> = {
  protect: '守る',
  assist: '身体を補う',
  break: '砕く',
  carry: '運ぶ',
  store: '溜める',
  signal: '知らせる',
  record: '記録する',
  gather: '集める',
  work: '作業する',
  nourish: '食べる・飲む',
  heal: '治す',
  trade: '商う',
  shelter: '遮る',
};

/** 品物・実体の形と使い方の記述 */
export interface ItemDescriptor {
  /** 形（外套・鎧・槌・笛・袋・棚・箱・台・場…）。名前の末尾に必ず残る */
  form: string;
  /** 素材または由来（海獣皮・黒木・潮珀・霧樹・地域名・作り手など） */
  material: string;
  /** 機能の言い表し（霧よけの・殻守りの・結晶砕きの…）。名前の中ほど */
  purpose: string;
  placements: Placement[];
  functions: ItemFunction[];
  /** 定着後に付いた固有名（土地・作り手・時代の名など） */
  proper?: string;
}

/**
 * ジャンルを形・置き場所・できることから判定する（主ジャンル＋副ジャンル）。
 * 身に着けて守る・補う＝装備、手に持って作業・運ぶ・知らせる＝道具、住まいに置いて暮らしを支える＝家具・家財、
 * 場所に据えて皆で使う＝施設・仕組み、食べる・飲む・消費して消える＝消耗品
 */
export function classifyItem(d: ItemDescriptor): { main: Genre; sub: Genre[] } {
  const found: Genre[] = [];
  const has = (p: Placement): boolean => d.placements.includes(p);
  const does = (...fs: ItemFunction[]): boolean => fs.some((f) => d.functions.includes(f));
  if (has('consumed') || does('nourish')) found.push('consumable');
  if (has('worn') && does('protect', 'assist', 'shelter')) found.push('equipment');
  if (has('held') && does('work', 'carry', 'signal', 'break', 'record', 'gather')) found.push('tool');
  if (has('home')) found.push('furniture');
  if (has('site') || has('shared')) found.push('facility');
  if (found.length === 0) found.push(has('worn') ? 'equipment' : has('held') ? 'tool' : 'furniture');
  return { main: found[0], sub: found.slice(1) };
}

/** 一般名：素材・由来＋機能＋形（長すぎれば素材か機能を落とすが、形は残す） */
export function genericName(d: ItemDescriptor, maxLength = 14): string {
  const parts = [d.material ? `${d.material}の` : '', d.purpose, d.form];
  let name = parts.join('');
  if (name.length > maxLength && d.purpose) name = `${d.purpose}${d.form}`;
  if (name.length > maxLength && d.material) name = `${d.material}の${d.form}`;
  if (name.length > maxLength) name = d.form;
  return name;
}

/** 表示名：固有名があれば「固有名（一般名・ジャンル・機能）」、なければ「一般名（ジャンル・機能）」 */
export function displayName(d: ItemDescriptor): string {
  const g = classifyItem(d);
  const genre = [g.main, ...g.sub].map((x) => GENRE_LABEL[x]).join('／');
  const fn = d.functions.map((f) => FUNCTION_LABEL[f]).join('・');
  const generic = genericName(d);
  return d.proper ? `${d.proper}（${generic}・${genre}・${fn}）` : `${generic}（${genre}・${fn}）`;
}

/**
 * いまの世界にある品物・実体の記述。新しい品物を大量に足すのではなく、既存の衣・住まい・量産品・道具・
 * 武具・霧水・食料・概念の実体・結晶化した施設を、同じ規則で分類・命名する土台
 */
export const ITEM_CATALOG: Record<string, ItemDescriptor> = {
  clothing_human: { form: '外套', material: 'アシ', purpose: '霧よけの', placements: ['worn'], functions: ['protect'] },
  clothing_abyssal: { form: '衣', material: '塩晶珊瑚', purpose: '殻守りの', placements: ['worn'], functions: ['protect'] },
  clothing_highlander: { form: '外套', material: '霧吸い苔', purpose: '風よけの', placements: ['worn'], functions: ['protect'] },
  dwelling_human: { form: '住まい', material: '黒木', purpose: '高床の', placements: ['site'], functions: ['shelter', 'store'] },
  gloves: { form: '手袋', material: '亜鉛', purpose: '塩貨の減り止めの', placements: ['worn'], functions: ['protect'] },
  gear: { form: '鎧', material: '貝殻', purpose: '殻守りの', placements: ['worn'], functions: ['protect'] },
  tool: { form: '槌', material: '黒木', purpose: '結晶砕きの', placements: ['held'], functions: ['work', 'break'] },
  weapon: { form: '槍', material: '黒木', purpose: '打ち払いの', placements: ['held'], functions: ['protect', 'break'] },
  mistWater: { form: '水', material: '白霧', purpose: '濁り晴らしの', placements: ['consumed'], functions: ['nourish', 'heal'] },
  food_preserved: { form: '保存食', material: '塩', purpose: '漬けた', placements: ['consumed'], functions: ['nourish'] },
  larder: { form: '箱', material: '黒木', purpose: '蓄えを溜める', placements: ['home'], functions: ['store'] },
  shelf: { form: '棚', material: '黒木', purpose: '濁り置きの', placements: ['home'], functions: ['store'] },
  carry_shelf: { form: '棚', material: '黒木', purpose: '背負いの', placements: ['held', 'worn'], functions: ['carry'] },
  bone_flute: { form: '骨笛', material: '', purpose: '潮見の', placements: ['held'], functions: ['signal'] },
  // 概念の実体（ConceptEmergence）は、場所に据えて皆で使う仕組み
  concept_food_store: { form: '溜め場', material: '食料', purpose: '', placements: ['site', 'shared'], functions: ['store'] },
  concept_herb_store: { form: '蓄え場', material: '薬草', purpose: '', placements: ['site', 'shared'], functions: ['store', 'heal'] },
  concept_opinion_box: { form: '意見箱', material: '治療', purpose: '', placements: ['site', 'shared'], functions: ['record'] },
  concept_poison_mark: { form: '印', material: '毒場', purpose: '', placements: ['site'], functions: ['signal'] },
  concept_duty: { form: '仕組み', material: '当番と印', purpose: '', placements: ['shared'], functions: ['gather', 'heal'] },
  concept_murk_shed: { form: '吐き場', material: '濁り', purpose: '', placements: ['site', 'shared'], functions: ['store'] },
  concept_cloth_store: { form: '溜め場', material: '衣の材', purpose: '', placements: ['site', 'shared'], functions: ['store'] },
};

/* 結晶化した施設（Venues）の形と機能 */

const BAND_MATERIAL: Record<number, string> = { 1: '結晶', 2: '霧樹', 3: '黒木', 4: '潮珀', 5: '珊瑚', 6: '深淵' };

/** 施設の形と機能の記述（素材・由来は場所の帯域から） */
export function venueDescriptor(kind: FacilityId, x: number, y: number): ItemDescriptor {
  const band = bandAt(x, y);
  const material = BAND_MATERIAL[band];
  const shore = band >= 4;
  switch (kind) {
    case 'workshop':
      return { form: '工房', material, purpose: '道具', placements: ['site', 'shared'], functions: ['work'] };
    case 'tavern':
      return { form: '酒場', material: '', purpose: shore ? '潮待ちの' : band <= 2 ? '霧宿りの' : '炉端の', placements: ['site', 'shared'], functions: ['nourish', 'gather'] };
    case 'clinic':
      return { form: '診療所', material: '', purpose: shore ? '塩剥ぎの' : '薬草を干す', placements: ['site', 'shared'], functions: ['heal'] };
    case 'market':
      return { form: '市', material: '', purpose: shore ? '干潮の' : '辻の', placements: ['site', 'shared'], functions: ['trade', 'gather'] };
    case 'shrine':
      return { form: '祈りの場', material: '白霧', purpose: '鎮めの', placements: ['site', 'shared'], functions: ['heal'] };
    case 'bellpost':
      return { form: '詰所', material: '', purpose: '鈴守りの', placements: ['site', 'shared'], functions: ['signal'] };
  }
}

