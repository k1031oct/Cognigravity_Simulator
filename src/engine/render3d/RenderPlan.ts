/**
 * 3D 描画の組み立て（docs/3d-implementation-spec-2026-12-13.md）
 *
 * 3D化準備で作った場面（Scene3D）を、描画器（views/WorldRenderer3D.ts の three.js）がそのまま置ける
 * 「形（球・箱・円錐・円柱・円盤）× マテリアル」ごとのインスタンスの並びに直す。
 * 生物は 21 種のモデルの部位（data/creatureModels）を体の作り（四つ足・魚・くねる体・カメ・カニ・草木）ごとに形へ割り当て、
 * 部位の質感は data/partMaterials（濡れは段に丸めて weatheredMaterial）で決める。場所は data/placeModels の形・材・崩れの段で組む。
 *
 * three.js には依存しない（Node の測定でも同じものを数えられる）。乱数は使わず、群れの中の散らばりはシードと番号のハッシュで決める（決定論）。
 * 世界の状態は変えない。
 */

import type { Scene3D, CreatureInstance, PlaceInstance } from './Scene3D';
import { CREATURE_MODELS, type CreatureModel } from '../../data/creatureModels';
import { RENDER_MATERIALS, resolvePartMaterial, weatheredMaterial, type RenderMaterial } from '../../data/partMaterials';
import {
  CAVE_MODELS, DWELLING_MODELS, FACILITY_MODELS, RUIN_MODEL, SETTLEMENT_MODEL, type PlaceModel,
} from '../../data/placeModels';
import type { MaterialId } from '../../data/materials';
import type { Species } from '../../models/types';

/* ─────────────────────── 型 ─────────────────────── */

export type Prim = 'sphere' | 'box' | 'cone' | 'cylinder' | 'disc';
export const PRIMS: readonly Prim[] = ['sphere', 'box', 'cone', 'cylinder', 'disc'];

/** 1つの形の置き方（世界の m。X 東西・Y 高さ・Z 山→海） */
export interface PrimInstance {
  x: number;
  y: number;
  z: number;
  /** 縦軸まわりの向き（ラジアン）と、前後の傾き（ラジアン。角・ひれ） */
  yaw: number;
  pitch: number;
  /** 大きさ（m。球・円柱・円錐は直径・高さ・奥行き） */
  sx: number;
  sy: number;
  sz: number;
  /** 個体の足元（遠くから見る時に生き物・人を大きく見せる拡大の中心。場所は自分の位置） */
  ax: number;
  ay: number;
  az: number;
  /** 動く個体の印（'p:人の id'・'t:脅威の id'）。描画の Tick 間補間とプレイヤー視点で、足元を中心に動かす・隠すのに使う */
  ref?: string;
}

/** 同じ形・同じ質感でまとめて描くひと束 */
export interface PrimBatch {
  key: string;
  prim: Prim;
  material: RenderMaterial;
  /** 何の部位か（測定・確かめ用） */
  owner: 'creature' | 'place' | 'person' | 'tree';
  instances: PrimInstance[];
}

export interface RenderPlan {
  tick: number;
  sizeM: number;
  batches: PrimBatch[];
  /** 群れが大きくて描くのを省いた個体の数 */
  culledIndividuals: number;
  /** 描いた生き物の個体・場所・人 */
  individuals: number;
  places: number;
  people: number;
}

/** 1つの置き場所に描く個体の上限（魚群は大きいので形の数を抑える） */
export const MAX_DRAWN_PER_GROUP = 36;
/** 濡れの段（質感の束を増やし過ぎないよう 3 段に丸める） */
const WET_STEPS = [0, 0.5, 1];
const wetStep = (w: number): number => (w < 0.25 ? 0 : w < 0.75 ? 1 : 2);

/* ─────────────────────── ハッシュ（決定論） ─────────────────────── */

function hash01(a: number, b: number): number {
  let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul((b | 0) + 0x7f4a7c15, 0x85ebca6b)) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d) >>> 0;
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39) >>> 0;
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/* ─────────────────────── 体の作り（部位 → 形） ─────────────────────── */

/** 体の中の部位（骨など）は見えないので描かない */
const INTERNAL = new Set(['body_bone', 'bone', 'root_inner']);

/** 部位の形：体の長さ L・高さ H・幅 W に対する割合での置き方 */
interface PartShape {
  part: string;
  prim: Prim;
  /** 中心の位置（前 +x・上 +y・右 +z。L・H・W に対する割合） */
  at: [number, number, number];
  /** 大きさ（L・H・W に対する割合） */
  size: [number, number, number];
  pitch?: number;
  /** 左右に対で置く（z を反転した写しも置く） */
  pair?: boolean;
}

type Plan = 'quadruped' | 'fish' | 'serpent' | 'turtle' | 'crab' | 'moss' | 'fern' | 'tree' | 'reed' | 'kelp' | 'coral';

function planOf(m: CreatureModel): Plan {
  switch (m.id) {
    case 'mist_moss':
      return 'moss';
    case 'shadowless_fern':
    case 'tide_grass':
      return 'fern';
    case 'blackwood_tree':
      return 'tree';
    case 'saltflower_reed':
      return 'reed';
    case 'lantern_kelp':
      return 'kelp';
    case 'salt_coral':
      return 'coral';
    case 'twobreath_crab':
      return 'crab';
    case 'shellback_turtle':
      return 'turtle';
  }
  if (m.locomotion === 'serpentine') return 'serpent';
  if (m.locomotion === 'swim' || m.locomotion === 'school') return 'fish';
  return 'quadruped';
}

/** 外皮（毛・皮・鱗・羽根）に当たる部位：胴と脚をこの質感で包む */
const COAT = ['fur', 'body_hide', 'rock_hide', 'body_feather', 'skin', 'scale'];

function shapesOf(m: CreatureModel): PartShape[] {
  const has = (id: string): boolean => m.parts.some((p) => p.id === id);
  const coat = COAT.find(has) ?? 'body';
  const out: PartShape[] = [];
  switch (planOf(m)) {
    case 'quadruped': {
      out.push({ part: 'body', prim: 'sphere', at: [0, 0.62, 0], size: [0.72, 0.42, 0.9] });
      if (coat !== 'body') out.push({ part: coat, prim: 'sphere', at: [-0.02, 0.64, 0], size: [0.76, 0.46, 0.95] });
      // 頭と首（外皮で包む）
      out.push({ part: coat, prim: 'sphere', at: [0.42, 0.86, 0], size: [0.24, 0.26, 0.55] });
      // 脚 4 本
      for (const fx of [0.24, -0.24]) out.push({ part: coat, prim: 'cylinder', at: [fx, 0.22, 0.28], size: [0.07, 0.44, 0.18], pair: true });
      if (has('hoof')) for (const fx of [0.24, -0.24]) out.push({ part: 'hoof', prim: 'box', at: [fx, 0.02, 0.28], size: [0.08, 0.05, 0.2], pair: true });
      if (has('horn')) out.push({ part: 'horn', prim: 'cone', at: [0.4, 1.06, 0.15], size: [0.05, 0.26, 0.12], pitch: -0.5, pair: true });
      if (has('eye')) out.push({ part: 'eye', prim: 'sphere', at: [0.52, 0.9, 0.18], size: [0.03, 0.05, 0.1], pair: true });
      if (has('fang')) out.push({ part: 'fang', prim: 'cone', at: [0.55, 0.74, 0.08], size: [0.03, 0.1, 0.06], pitch: Math.PI, pair: true });
      if (has('body_feather') && coat !== 'body_feather') out.push({ part: 'body_feather', prim: 'sphere', at: [-0.06, 0.8, 0], size: [0.5, 0.18, 0.8] });
      if (has('wing')) out.push({ part: 'wing', prim: 'box', at: [-0.05, 0.86, 0.55], size: [0.5, 0.03, 0.9], pair: true });
      return out;
    }
    case 'fish': {
      out.push({ part: 'body', prim: 'sphere', at: [0, 0.5, 0], size: [0.82, 0.8, 0.9] });
      if (coat !== 'body') out.push({ part: coat, prim: 'sphere', at: [-0.02, 0.5, 0], size: [0.86, 0.84, 0.95] });
      if (has('fin')) {
        out.push({ part: 'fin', prim: 'cone', at: [-0.5, 0.5, 0], size: [0.22, 0.9, 0.12], pitch: Math.PI / 2 });
        out.push({ part: 'fin', prim: 'cone', at: [0.02, 0.95, 0], size: [0.18, 0.45, 0.1] });
      }
      if (has('glow')) out.push({ part: 'glow', prim: 'sphere', at: [0.05, 0.3, 0], size: [0.3, 0.3, 0.6] });
      // 鋏鮫：頭部全体が上下一対の刃状の顎（確定）
      if (has('jaw_blade_upper')) {
        out.push({ part: 'jaw_blade_upper', prim: 'box', at: [0.52, 0.62, 0], size: [0.32, 0.16, 0.7], pitch: -0.12 });
        out.push({ part: 'jaw_blade_lower', prim: 'box', at: [0.52, 0.36, 0], size: [0.32, 0.16, 0.7], pitch: 0.12 });
      }
      return out;
    }
    case 'serpent': {
      const segs = 7;
      for (let i = 0; i < segs; i++) {
        const t = i / (segs - 1);
        const at: [number, number, number] = [0.45 - t * 0.9, 0.5, 0.35 * Math.sin(t * Math.PI * 2)];
        const s = 1 - 0.55 * t;
        out.push({ part: 'body', prim: 'sphere', at, size: [0.16, 0.9 * s, 0.9 * s] });
        if (coat !== 'body') out.push({ part: coat, prim: 'sphere', at, size: [0.17, 0.95 * s, 0.95 * s] });
      }
      if (has('eye')) out.push({ part: 'eye', prim: 'sphere', at: [0.5, 0.72, 0.25], size: [0.012, 0.15, 0.15], pair: true });
      if (has('fang')) out.push({ part: 'fang', prim: 'cone', at: [0.54, 0.35, 0.12], size: [0.012, 0.3, 0.1], pitch: Math.PI, pair: true });
      return out;
    }
    case 'turtle':
      out.push({ part: 'carapace', prim: 'sphere', at: [0, 0.6, 0], size: [0.85, 0.75, 0.95] });
      out.push({ part: 'body', prim: 'sphere', at: [0.48, 0.45, 0], size: [0.2, 0.35, 0.25] });
      out.push({ part: 'flipper', prim: 'box', at: [0.22, 0.32, 0.5], size: [0.3, 0.06, 0.35], pair: true });
      out.push({ part: 'flipper', prim: 'box', at: [-0.3, 0.32, 0.42], size: [0.2, 0.06, 0.25], pair: true });
      return out;
    case 'crab':
      out.push({ part: 'shell', prim: 'sphere', at: [0, 0.55, 0], size: [0.75, 0.6, 0.85] });
      out.push({ part: 'claw', prim: 'sphere', at: [0.45, 0.45, 0.32], size: [0.3, 0.4, 0.22], pair: true });
      for (const fx of [0.15, -0.05, -0.25]) out.push({ part: 'leg', prim: 'cylinder', at: [fx, 0.25, 0.5], size: [0.04, 0.5, 0.06], pitch: 0.6, pair: true });
      out.push({ part: 'eye', prim: 'sphere', at: [0.3, 0.95, 0.1], size: [0.06, 0.2, 0.08], pair: true });
      return out;
    case 'moss':
      out.push({ part: 'moss', prim: 'disc', at: [0, 0.3, 0], size: [1, 0.6, 1] });
      out.push({ part: 'amber_crystal', prim: 'cone', at: [0.18, 0.8, 0.12], size: [0.12, 1.6, 0.12] });
      return out;
    case 'fern':
      out.push({ part: 'stem', prim: 'cylinder', at: [0, 0.35, 0], size: [0.06, 0.7, 0.06] });
      for (let i = 0; i < 4; i++) out.push({ part: 'leaf', prim: 'cone', at: [0.18 * Math.cos(i * 1.57), 0.6, 0.18 * Math.sin(i * 1.57)], size: [0.35, 0.7, 0.35], pitch: 0.25 });
      return out;
    case 'tree':
      out.push({ part: 'trunk', prim: 'cylinder', at: [0, 0.35, 0], size: [0.09, 0.7, 0.09] });
      out.push({ part: 'root', prim: 'cone', at: [0, 0.06, 0], size: [0.3, 0.12, 0.3] });
      out.push({ part: 'canopy', prim: 'sphere', at: [0, 0.78, 0], size: [0.9, 0.45, 0.9] });
      return out;
    case 'reed':
      out.push({ part: 'stem', prim: 'cylinder', at: [0, 0.45, 0], size: [0.1, 0.9, 0.1] });
      out.push({ part: 'flower', prim: 'sphere', at: [0, 0.95, 0], size: [0.6, 0.1, 0.6] });
      return out;
    case 'kelp':
      out.push({ part: 'holdfast', prim: 'disc', at: [0, 0.02, 0], size: [1.2, 0.04, 1.2] });
      out.push({ part: 'blade', prim: 'box', at: [0, 0.5, 0], size: [0.6, 1, 0.12] });
      for (const fy of [0.35, 0.6, 0.85]) out.push({ part: 'lantern', prim: 'sphere', at: [0.2, fy, 0], size: [0.35, 0.06, 0.35] });
      return out;
    case 'coral':
      out.push({ part: 'skeleton', prim: 'cone', at: [0, 0.45, 0], size: [0.5, 0.9, 0.5] });
      out.push({ part: 'skeleton', prim: 'cone', at: [0.25, 0.35, 0.2], size: [0.3, 0.7, 0.3], pitch: 0.4 });
      out.push({ part: 'skeleton', prim: 'cone', at: [-0.25, 0.3, -0.15], size: [0.3, 0.6, 0.3], pitch: -0.4 });
      out.push({ part: 'salt_crystal', prim: 'box', at: [0.1, 0.85, 0.05], size: [0.12, 0.15, 0.12] });
      return out;
  }
}

/** 種ごとの部位の形（定義から1度だけ組む）。部位のない形（外皮のない種の胴など）は落とす */
export const CREATURE_SHAPES: ReadonlyMap<string, PartShape[]> = new Map(
  CREATURE_MODELS.map((m) => [m.id, shapesOf(m).filter((s) => m.parts.some((p) => p.id === s.part) && !INTERNAL.has(s.part))])
);

/** 描く部位の抜け：モデルの部位のうち、どの形にも割り当てていない（体の中の部位を除く）もの */
export function checkCreatureShapes(): string[] {
  const out: string[] = [];
  for (const m of CREATURE_MODELS) {
    const shapes = CREATURE_SHAPES.get(m.id) ?? [];
    for (const p of m.parts) if (!INTERNAL.has(p.id) && !shapes.some((s) => s.part === p.id)) out.push(`${m.label}.${p.id}`);
  }
  return out;
}

/* ─────────────────────── 束ね ─────────────────────── */

class Batcher {
  readonly map = new Map<string, PrimBatch>();
  add(key: string, prim: Prim, material: RenderMaterial, owner: PrimBatch['owner'], inst: PrimInstance): void {
    const k = `${prim}|${key}`;
    let b = this.map.get(k);
    if (!b) this.map.set(k, (b = { key: k, prim, material, owner, instances: [] }));
    b.instances.push(inst);
  }
}

const rot = (yaw: number, fx: number, fz: number): [number, number] => {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  // 世界の X 東西・Z 山→海。yaw = 0 で +X を向き、π/2 で +Z（海の方）を向く
  return [fx * c - fz * s, fx * s + fz * c];
};

const materialCache = new Map<string, RenderMaterial>();
function creatureMaterial(creature: string, part: string, wet: number): RenderMaterial {
  const key = `${creature}.${part}|${wet}`;
  let m = materialCache.get(key);
  if (!m) {
    const r = resolvePartMaterial(creature, part)?.render ?? RENDER_MATERIALS.flesh;
    materialCache.set(key, (m = weatheredMaterial(r, WET_STEPS[wet], 0)));
  }
  return m;
}

function placeCreature(b: Batcher, c: CreatureInstance, seed: number, index: number, sizeM: number, sea: number): number {
  const model = CREATURE_MODELS.find((m) => m.id === c.creature);
  const shapes = CREATURE_SHAPES.get(c.creature);
  if (!model || !shapes) return 0;
  const L = model.size.length * c.scale;
  const H = model.size.height * c.scale;
  const W = model.size.width * c.scale;
  const drawn = Math.min(c.count, MAX_DRAWN_PER_GROUP);
  const school = model.locomotion === 'school';
  // 群れの広がり（m）：個体の大きさと数で決まる
  const spread = Math.max(L, W) * (school ? 0.9 : 1.6) * Math.sqrt(drawn);
  const wet = wetStep(c.wet);
  const swimming = model.layer === 'water_column' || model.layer === 'deep_water';
  for (let i = 0; i < drawn; i++) {
    const h1 = hash01(seed ^ 0x5a11, index * 977 + i);
    const h2 = hash01(seed ^ 0x5a12, index * 977 + i);
    const h3 = hash01(seed ^ 0x5a13, index * 977 + i);
    const r = i === 0 ? 0 : spread * Math.sqrt(h1) * 0.5;
    const ang = h2 * Math.PI * 2;
    const px = c.x * sizeM + Math.cos(ang) * r;
    const pz = c.y * sizeM + Math.sin(ang) * r;
    // 泳ぐものは群れの中で上下にも散らばる（海面より上には出さない）
    const py = swimming ? Math.min(sea - H, c.z + (h3 - 0.5) * (school ? spread * 0.3 : 0)) : c.z;
    // 群れは同じ向き、群生（草木）はばらつく
    const yaw = c.yaw + (school || model.locomotion === 'lope' ? (h3 - 0.5) * 0.3 : model.locomotion === 'sessile' || model.locomotion === 'sway' ? h3 * Math.PI * 2 : (h3 - 0.5) * 1.2);
    const k = 0.85 + 0.3 * h1;
    for (const s of shapes) {
      const sides = s.pair ? [1, -1] : [1];
      for (const side of sides) {
        const [ox, oz] = rot(yaw, s.at[0] * L * k, s.at[2] * W * k * side);
        b.add(`c:${c.creature}.${s.part}|${wet}`, s.prim, creatureMaterial(c.creature, s.part, wet), 'creature', {
          x: px + ox, y: py + s.at[1] * H * k, z: pz + oz, yaw, pitch: s.pitch ?? 0,
          sx: s.size[0] * L * k, sy: s.size[1] * H * k, sz: s.size[2] * W * k, ax: px, ay: py, az: pz,
          ...(c.source === 'threat' && c.id !== undefined ? { ref: `t:${c.id}` } : {}),
        });
      }
    }
  }
  return c.count - drawn;
}

/* ─────────────────────── 場所 ─────────────────────── */

const PLACE_MODELS: ReadonlyMap<string, PlaceModel> = new Map(
  [...Object.values(CAVE_MODELS), RUIN_MODEL, SETTLEMENT_MODEL, ...Object.values(FACILITY_MODELS), ...Object.values(DWELLING_MODELS)].map((m) => [m.id, m])
);

/** 崩れの段で暗く・粗くする（疲労÷限界の代わりに段の割合を使う） */
function placeMaterial(id: MaterialId, wet: number, wear: number): RenderMaterial {
  const key = `place.${id}|${wet}|${wear.toFixed(2)}`;
  let m = materialCache.get(key);
  if (!m) materialCache.set(key, (m = weatheredMaterial(RENDER_MATERIALS[id], WET_STEPS[wet], wear)));
  return m;
}
const HOLLOW: RenderMaterial = { color: '#07090b', roughness: 1, metalness: 0, emissive: '#000000', emissiveStrength: 0, translucency: 0, wetDarken: 0, wearRoughen: 0 };
const BONES = RENDER_MATERIALS.bone;

function placePlace(b: Batcher, p: PlaceInstance, sizeM: number, seed: number, index: number): void {
  const model = PLACE_MODELS.get(p.model);
  if (!model) return;
  const cx = p.x * sizeM;
  const cz = p.y * sizeM;
  const stages = model.damageStages.length;
  const wear = stages > 1 ? p.damage / (stages - 1) : 0;
  const wet = wetStep(p.wet);
  const [wall, roof = wall] = model.materials;
  const mat = (id: MaterialId): RenderMaterial => placeMaterial(id, wet, wear);
  const put = (key: string, prim: Prim, m: RenderMaterial, fx: number, fy: number, fz: number, sx: number, sy: number, sz: number, pitch = 0): void => {
    const [ox, oz] = rot(p.yaw, fx, fz);
    b.add(key, prim, m, 'place', { x: cx + ox, y: fy, z: cz + oz, yaw: p.yaw, pitch, sx, sy, sz, ax: cx + ox, ay: fy, az: cz + oz });
  };
  const ground = p.z;
  if (model.anchor === 'sunken' || model.id === 'cave_natural_sea') {
    // 洞窟・穴：岩の縁と、塞がり具合で狭まる暗い口
    const open = Math.max(0.1, 1 - p.blocked) * (1 - 0.15 * p.damage);
    put(`p:${wall}|${wet}|${p.damage}`, 'cylinder', mat(wall), 0, ground + model.heightM * 0.25, 0, p.widthM * 1.3, model.heightM * 0.5, p.depthM * 0.6);
    put('p:hollow', model.id === 'pit' ? 'disc' : 'sphere', HOLLOW, model.id === 'pit' ? 0 : p.depthM * 0.25, ground + (model.id === 'pit' ? 0.05 : model.heightM * 0.3), 0, p.widthM * open, model.id === 'pit' ? 0.1 : model.heightM * open, p.widthM * open * 0.8);
    if (p.damage >= 2) for (let i = 0; i < p.damage * 2; i++) {
      const h = hash01(seed ^ 0x6b01, index * 31 + i);
      put(`p:${wall}|${wet}|${p.damage}`, 'box', mat(wall), (h - 0.5) * p.widthM * 1.6, ground + 0.4, (hash01(seed ^ 0x6b02, index * 31 + i) - 0.5) * p.depthM, 0.8, 0.6, 0.7);
    }
  } else if (model.id === 'ruin') {
    // 遺跡：残る柱の数が崩れの段で減る
    const pillars = Math.max(1, 8 - p.damage * 2);
    for (let i = 0; i < pillars; i++) {
      const a = (i / 8) * Math.PI * 2;
      const tall = model.heightM * (1 - 0.25 * p.damage) * (0.6 + 0.4 * hash01(seed ^ 0x6b03, index * 17 + i));
      put(`p:${wall}|${wet}|${p.damage}`, 'box', mat(wall), Math.cos(a) * p.widthM * 0.4, ground + tall / 2, Math.sin(a) * p.depthM * 0.4, 0.8, tall, 0.8);
    }
    put(`p:${roof}|${wet}|${p.damage}`, 'disc', mat(roof), 0, ground + 0.05, 0, p.widthM, 0.1, p.depthM);
  } else if (model.id === 'settlement') {
    put(`p:${wall}|${wet}|${p.damage}`, 'disc', mat(wall), 0, ground + 0.05, 0, p.widthM, 0.1, p.depthM);
  } else {
    // 建物：高床なら柱で床を上げ、壁と屋根。崩れの段で屋根が落ち・壁が欠け・瓦礫になる
    const floor = model.anchor === 'stilts' ? p.z : ground;
    const baseGround = model.anchor === 'stilts' ? Math.min(ground, p.z) : ground;
    if (model.anchor === 'stilts') {
      const postH = Math.max(0.3, floor - (baseGround - 0.5));
      for (const [fx, fz] of [[0.42, 0.42], [-0.42, 0.42], [0.42, -0.42], [-0.42, -0.42]]) {
        put(`p:${wall}|${wet}|${p.damage}`, 'cylinder', mat(wall), fx * p.widthM, floor - postH / 2, fz * p.depthM, 0.25, postH, 0.25);
      }
    }
    if (p.damage >= stages - 1) {
      for (let i = 0; i < 5; i++) {
        const h = hash01(seed ^ 0x6b04, index * 13 + i);
        put(`p:${wall}|${wet}|${p.damage}`, 'box', mat(wall), (h - 0.5) * p.widthM, floor + 0.3, (hash01(seed ^ 0x6b05, index * 13 + i) - 0.5) * p.depthM, p.widthM * 0.25, 0.6, p.depthM * 0.2);
      }
      return;
    }
    const wallH = model.heightM * 0.62 * (p.damage >= 2 ? 0.75 : 1);
    if (model.id === 'dwelling_abyssal') {
      put(`p:${wall}|${wet}|${p.damage}`, 'sphere', mat(wall), 0, floor + wallH * 0.4, 0, p.widthM, wallH * 1.6, p.depthM);
    } else {
      put(`p:${wall}|${wet}|${p.damage}`, 'box', mat(wall), 0, floor + wallH / 2, 0, p.widthM, wallH, p.depthM);
    }
    if (p.damage < 3) {
      const roofH = model.heightM - wallH;
      put(`p:${roof}|${wet}|${p.damage}`, 'cone', mat(roof), 0, floor + wallH + roofH / 2, 0, p.widthM * 1.45, roofH, p.depthM * 1.45);
    }
  }
  // 巣の気配：骨が散る
  if (p.nested) for (let i = 0; i < 4; i++) {
    const h = hash01(seed ^ 0x6b06, index * 7 + i);
    put('p:bones', 'box', BONES, (h - 0.5) * p.widthM * 2, ground + 0.1, (hash01(seed ^ 0x6b07, index * 7 + i) - 0.5) * p.depthM * 1.5, 0.6, 0.12, 0.12);
  }
}

/* ─────────────────────── 人 ─────────────────────── */

export const PERSON_COLORS: Record<Species, string> = { human: '#f0c27a', highlander: '#c8d6e8', abyssal: '#4fb3b0' };
const personMat = (s: Species): RenderMaterial => ({ ...RENDER_MATERIALS.hide, color: PERSON_COLORS[s], roughness: 0.7 });

/* ─────────────────────── 組み立て ─────────────────────── */

/**
 * creatureIndexOffset：場面の生き物の並びの何番目から始まるか（台帳の群れだけを先に組んで使い回す時、
 * 残りを同じ番号のハッシュで組むため。0 なら場面全体を組むのと同じ）
 */
export function buildRenderPlan(scene: Scene3D, seed: number, opts: { creatureIndexOffset?: number } = {}): RenderPlan {
  const b = new Batcher();
  const sizeM = scene.terrain.cellWM * scene.terrain.cols;
  const off = opts.creatureIndexOffset ?? 0;
  let culled = 0;
  let individuals = 0;
  scene.creatures.forEach((c, i) => {
    culled += placeCreature(b, c, seed, off + i, sizeM, scene.sea.level);
    individuals += Math.min(c.count, MAX_DRAWN_PER_GROUP);
  });
  scene.places.forEach((p, i) => placePlace(b, p, sizeM, seed, i));
  for (const t of scene.trees) {
    // 広葉樹は丸い樹冠、高木は長い幹の上に傘のような樹冠
    const at = { ax: t.x * sizeM, ay: t.z, az: t.y * sizeM };
    const H = t.heightM;
    const tall = t.kind === 'tall';
    const crown = tall ? { y: 0.88, h: 0.24, w: 0.55 } : { y: 0.68, h: 0.64, w: 0.7 };
    b.add(`w:${t.kind}.trunk`, 'cylinder', RENDER_MATERIALS.blackwood, 'tree', { x: at.ax, y: t.z + H * 0.4, z: at.az, yaw: 0, pitch: 0, sx: H * 0.05, sy: H * 0.8, sz: H * 0.05, ...at });
    b.add(`w:${t.kind}.crown`, 'sphere', RENDER_MATERIALS.leaf, 'tree', { x: at.ax, y: t.z + H * crown.y, z: at.az, yaw: 0, pitch: 0, sx: H * crown.w, sy: H * crown.h, sz: H * crown.w, ...at });
  }
  for (const p of scene.people) {
    const m = personMat(p.species);
    const tall = p.species === 'highlander' ? 1.9 : p.species === 'abyssal' ? 1.6 : 1.7;
    const at = { ax: p.x * sizeM, ay: p.z, az: p.y * sizeM, ref: `p:${p.id}` };
    b.add(`h:${p.species}`, 'cylinder', m, 'person', { x: at.ax, y: p.z + tall * 0.42, z: at.az, yaw: 0, pitch: 0, sx: 0.45, sy: tall * 0.84, sz: 0.45, ...at });
    b.add(`h:${p.species}`, 'sphere', m, 'person', { x: at.ax, y: p.z + tall * 0.92, z: at.az, yaw: 0, pitch: 0, sx: 0.28, sy: 0.3, sz: 0.28, ...at });
  }
  const batches = [...b.map.values()].sort((x, y) => (x.key < y.key ? -1 : x.key > y.key ? 1 : 0));
  return { tick: scene.tick, sizeM, batches, culledIndividuals: culled, individuals, places: scene.places.length, people: scene.people.length };
}

/**
 * 2つの計画を合わせる（先に組んだ台帳の群れの計画 + 残りの計画）。同じ束は a の後ろに b を続けるので、
 * 場面全体を一度に組んだ時と同じ並びになる（台帳の群れは場面の生き物の並びの先頭）
 */
export function mergeRenderPlans(a: RenderPlan, b: RenderPlan): RenderPlan {
  const map = new Map<string, PrimBatch>();
  for (const bt of a.batches) map.set(bt.key, { ...bt, instances: [...bt.instances] });
  for (const bt of b.batches) {
    const e = map.get(bt.key);
    if (e) e.instances.push(...bt.instances);
    else map.set(bt.key, { ...bt, instances: [...bt.instances] });
  }
  const batches = [...map.values()].sort((x, y) => (x.key < y.key ? -1 : x.key > y.key ? 1 : 0));
  return {
    tick: b.tick, sizeM: b.sizeM, batches,
    culledIndividuals: a.culledIndividuals + b.culledIndividuals,
    individuals: a.individuals + b.individuals,
    places: a.places + b.places,
    people: a.people + b.people,
  };
}

/** 測定用の要約（数字だけ）と、同じ場面から同じ並びが出るかを確かめる指紋 */
export function summarizePlan(p: RenderPlan): Record<string, number | string> {
  const byPrim: Record<string, number> = Object.fromEntries(PRIMS.map((k) => [k, 0]));
  const byOwner: Record<string, number> = { creature: 0, place: 0, person: 0, tree: 0 };
  let fp = 0x811c9dc5;
  const mix = (v: number): void => {
    fp = Math.imul(fp ^ (Math.round(v * 100) | 0), 16777619) >>> 0;
  };
  for (const bt of p.batches) {
    byPrim[bt.prim] += bt.instances.length;
    byOwner[bt.owner] += bt.instances.length;
    for (let i = 0; i < bt.key.length; i++) mix(bt.key.charCodeAt(i));
    for (const n of bt.instances) {
      mix(n.x);
      mix(n.y);
      mix(n.z);
      mix(n.sx);
    }
  }
  return {
    batches: p.batches.length,
    prims: p.batches.reduce((a, bt) => a + bt.instances.length, 0),
    creaturePrims: byOwner.creature,
    placePrims: byOwner.place,
    personPrims: byOwner.person,
    treePrims: byOwner.tree,
    individuals: p.individuals,
    culled: p.culledIndividuals,
    people: p.people,
    ...Object.fromEntries(PRIMS.map((k) => [`prim:${k}`, byPrim[k]])),
    fingerprint: fp.toString(16).padStart(8, '0'),
  };
}
