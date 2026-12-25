/**
 * 生き物の組み立て：21 種のモデルの部位（data/creatureModels）を、種・部位ごとの形と質感の束に置く。
 * 群れの中の散らばりはシードと番号のハッシュで決める（決定論）。
 */

import type { CreatureInstance } from './Scene3D';
import { CREATURE_MODELS, type CreatureModel } from '../../data/creatureModels';
import { RENDER_MATERIALS, resolvePartMaterial, weatheredMaterial, type RenderMaterial } from '../../data/partMaterials';
import { greyTint, hash01, wetStep, WET_STEPS, type Batcher, type BodyKind, type BoostClass, type Prim, type Wander } from './PlanTypes';

/** 1つの置き場所に描く個体の上限（魚群は大きいので形の数を抑える） */
export const MAX_DRAWN_PER_GROUP = 36;

/** 体の中の部位（骨など）は見えないので描かない。海竜の骨は体に育った結晶とひれの張りとして外に見える */
const INTERNAL = new Set(['body_bone', 'bone']);
const isInternal = (creature: string, part: string): boolean => INTERNAL.has(part) && creature !== 'abyss_wyrm';

export interface PartShape {
  part: string;
  prim: Prim;
}

/** 脅威だけの形（生物21種には数えない）：記憶クラゲの大きさ（m。表現の値）と部位の材（色は WorldGlyphs の #c4b5fd） */
export const JELLY_SIZE = { L: 0.6, H: 0.9, W: 0.6 };
const jellyBase: RenderMaterial = { ...RENDER_MATERIALS.flesh, color: '#c4b5fd', roughness: 0.35, emissive: '#8f7ae0', emissiveStrength: 0.8, surface: 'plain' };
const JELLY_LOOKS: Record<string, RenderMaterial> = {
  bell: jellyBase,
  tentacle: { ...jellyBase, color: '#a996ee', emissiveStrength: 0.45 },
  glow: { ...jellyBase, color: '#f1ecff', emissive: '#d9ceff', emissiveStrength: 2.2 },
};
/** 二息ガニが抱えた食料の包み（藁色。甲の黒っぽさから浮く色） */
const LOOT_LOOK: RenderMaterial = { ...RENDER_MATERIALS.reed, color: '#d8b66a' };

/** 種ごとの部位の形（体の中の部位は除く）。記憶クラゲは脅威だけの形 */
export const CREATURE_SHAPES: ReadonlyMap<string, PartShape[]> = new Map([
  ...CREATURE_MODELS.map((m): [string, PartShape[]] => [m.id, m.parts.filter((p) => !isInternal(m.id, p.id)).map((p): PartShape => ({ part: p.id, prim: `c:${m.id}.${p.id}` }))]),
  ['memory_jelly', Object.keys(JELLY_LOOKS).map((part): PartShape => ({ part, prim: `c:memory_jelly.${part}` }))],
]);

/** 描く部位の抜け：モデルの部位のうち、どの形にも割り当てていない（体の中の部位を除く）もの */
export function checkCreatureShapes(): string[] {
  const out: string[] = [];
  for (const m of CREATURE_MODELS) {
    const shapes = CREATURE_SHAPES.get(m.id) ?? [];
    for (const p of m.parts) if (!isInternal(m.id, p.id) && !shapes.some((s) => s.part === p.id)) out.push(`${m.label}.${p.id}`);
  }
  return out;
}

const materialCache = new Map<string, RenderMaterial>();
function creatureMaterial(creature: string, part: string, wet: number): RenderMaterial {
  const key = `${creature}.${part}|${wet}`;
  let m = materialCache.get(key);
  if (!m) {
    const r = creature === 'memory_jelly' ? JELLY_LOOKS[part] : resolvePartMaterial(creature, part)?.render ?? RENDER_MATERIALS.flesh;
    materialCache.set(key, (m = weatheredMaterial(r, WET_STEPS[wet], 0)));
  }
  return m;
}

const MODEL_BY_ID = new Map(CREATURE_MODELS.map((m) => [m.id, m]));
const isPlant = (m: CreatureModel): boolean => m.locomotion === 'sessile' || m.locomotion === 'sway' || m.locomotion === 'tide_open';

/** 体の動かし方 */
function kindOf(m: CreatureModel): BodyKind['kind'] {
  if (m.locomotion === 'scuttle') return 'crab';
  if (m.locomotion === 'paddle') return 'turtle';
  return m.layer === 'ground' ? 'quad' : 'swim';
}
const GRAZERS = new Set(['white_serow', 'rock_sheep', 'forest_deer', 'salt_goat']);

/** 群れの動き方：草食獣は数 m ずつ歩いては草を食み、魚は群れで輪をめぐる */
function wanderOf(m: CreatureModel, kind: BodyKind['kind'], seed: number, index: number, i: number, L: number, H: number, spread: number, stay: boolean): Wander {
  const own = Math.floor(hash01(seed ^ 0x5a21, index * 977 + i) * 1e9);
  const group = Math.floor(hash01(seed ^ 0x5a22, index) * 1e9);
  const base = { kind, seed: own, group, run: 0, graze: 0, height: m.size.height };
  if (kind === 'swim') return { ...base, range: stay ? 0 : Math.max(2, 5 * L, spread * 0.9), speed: 0.35 + 0.9 * Math.sqrt(L), stride: 0.75 * L };
  if (kind === 'turtle') return { ...base, range: stay ? 0 : 7, speed: 0.4, stride: 1.1 };
  if (kind === 'crab') return { ...base, range: stay ? 0 : 1.6, speed: 0.22, stride: 0.45 * m.size.width };
  return { ...base, range: stay ? 0 : 3.5 + 3 * L, speed: 0.75 * Math.sqrt(H), stride: 0.85 * H, run: m.locomotion === 'bound' ? 0.35 : 0.12, graze: GRAZERS.has(m.id) ? 0.7 : 0 };
}

/** 1つの置き場所の群れを置く。描くのを省いた個体の数を返す */
export function placeCreature(b: Batcher, c: CreatureInstance, seed: number, index: number, sizeM: number): number {
  const jelly = c.creature === 'memory_jelly';
  const model = MODEL_BY_ID.get(c.creature);
  const shapes = CREATURE_SHAPES.get(c.creature);
  if ((!model && !jelly) || !shapes) return 0;
  const L = (model ? model.size.length : JELLY_SIZE.L) * c.scale;
  const H = (model ? model.size.height : JELLY_SIZE.H) * c.scale;
  const W = (model ? model.size.width : JELLY_SIZE.W) * c.scale;
  const height = model?.size.height ?? JELLY_SIZE.H;
  const locomotion = model?.locomotion ?? 'swim';
  const drawn = Math.min(c.count, MAX_DRAWN_PER_GROUP);
  const school = locomotion === 'school';
  const plant = !!model && isPlant(model);
  // 群れの広がり（m）：個体の大きさと数で決まる
  const spread = Math.max(L, W) * (school ? 0.9 : 1.6) * Math.sqrt(drawn);
  const wet = wetStep(c.wet);
  // 漂うクラゲの高さは場面で決める（群れの上下の散らばりは付けない）
  const swimming = model?.layer === 'water_column' || model?.layer === 'deep_water';
  const kind = model ? kindOf(model) : 'swim';
  // 脅威の状態：傷は赤みと頭を下げた傾き、巣へ帰されたものは青白く、帰るだけのものは沈んだ色
  const state = c.wounded ? 0xe8877a : c.guided ? 0xb4e2f2 : c.retreating ? 0xa0a0a8 : null;
  const loot = c.load && c.load > 0 ? Math.min(3, 1 + Math.floor(c.load * 3)) : 0;
  const boost: BoostClass = plant ? 'none' : c.source === 'ledger' ? 'animal' : 'person';
  for (let i = 0; i < drawn; i++) {
    const h1 = hash01(seed ^ 0x5a11, index * 977 + i);
    const h2 = hash01(seed ^ 0x5a12, index * 977 + i);
    const h3 = hash01(seed ^ 0x5a13, index * 977 + i);
    const r = i === 0 ? 0 : spread * Math.sqrt(h1) * 0.5;
    const ang = h2 * Math.PI * 2;
    const px = c.x * sizeM + Math.cos(ang) * r;
    const pz = c.y * sizeM + Math.sin(ang) * r;
    // 泳ぐものは群れの中で上下にも散らばる（海面より上には出さない）
    const py = swimming ? Math.min(c.seaM - H, c.z + (h3 - 0.5) * (school ? spread * 0.3 : 0)) : c.z;
    // 群れは同じ向き、群生（草木）はばらつく
    // 脅威は行き先の向きのまま（個体は1つずつなのでばらつかせない）
    const yaw = c.yaw + (c.source === 'threat' ? 0 : school || locomotion === 'lope' ? (h3 - 0.5) * 0.3 : locomotion === 'sessile' || locomotion === 'sway' ? h3 * Math.PI * 2 : (h3 - 0.5) * 1.2);
    const k = 0.85 + 0.3 * h1;
    const tint = greyTint(0.84 + 0.16 * h2, (h3 - 0.5) * 0.05);
    const inst = {
      x: px, y: py, z: pz, yaw, pitch: c.wounded ? -0.2 : 0, sx: L * k, sy: H * k, sz: W * k, ax: px, ay: py, az: pz, tint: state ?? tint,
      ...(plant ? {} : { body: { kind, leg: height * 0.6, scale: c.scale * k } }),
      ...(c.source === 'threat' && c.id !== undefined ? { ref: `t:${c.id}` } : {}),
      // 台帳の群れは置き場所のまわりを動く。カメは一部だけが泳ぐ。巣にいる個体は巣を離れない
      ...(model && !plant && c.source !== 'threat' ? { wander: wanderOf(model, kind, seed, index, i, L, H * k, spread, c.source === 'den' || (kind === 'turtle' && h2 <= 0.65)) } : {}),
    };
    // 部位どうしは同じ置き方（形が体全体の座標で組んである）なので、1つの置き方を共有する
    for (const s of shapes) b.add(`${wet}`, s.prim, creatureMaterial(c.creature, s.part, wet), 'creature', boost, inst);
    // 抱えた食料は甲の上の包み（量の段は3つ）
    if (loot) b.add('loot', `c:twobreath_crab.loot${loot}`, LOOT_LOOK, 'creature', boost, { ...inst, tint });
  }
  return c.count - drawn;
}
