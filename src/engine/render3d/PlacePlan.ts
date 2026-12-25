/**
 * 場所の組み立て：洞窟・穴・遺跡・集落の広場・施設・住まいを、材ごとの部品に分けて置く。
 * 形は views/render3d/PlaceGeometry が崩れの段ごとに組み、ここは材（data/placeModels の materials）と据え方を決める。
 */

import type { GoodsInstance, PlaceInstance, Scene3D } from './Scene3D';
import { CAVE_MODELS, DWELLING_MODELS, FACILITY_MODELS, RUIN_MODEL, SETTLEMENT_MODEL, type PlaceModel } from '../../data/placeModels';
import { RENDER_MATERIALS, weatheredMaterial, type RenderMaterial } from '../../data/partMaterials';
import type { MaterialId } from '../../data/materials';
import { greyTint, hash01, rot, wetStep, WET_STEPS, type Batcher, type Prim } from './PlanTypes';

const PLACE_MODELS: ReadonlyMap<string, PlaceModel> = new Map(
  [...Object.values(CAVE_MODELS), RUIN_MODEL, SETTLEMENT_MODEL, ...Object.values(FACILITY_MODELS), ...Object.values(DWELLING_MODELS)].map((m) => [m.id, m])
);

type Look = MaterialId | 'plank' | 'thatch' | 'canvas' | 'dark' | 'lamp' | 'tide_amber' | 'paving' | 'moss_roof';
const base = RENDER_MATERIALS;
const LOOKS: Partial<Record<Look, RenderMaterial>> = {
  /** 風雨にさらされた黒木の板（芯の黒木より明るい） */
  plank: { ...base.blackwood, color: '#6d5b49', roughness: 0.85 },
  thatch: { ...base.reed, color: '#8d7c5c', roughness: 0.95, surface: 'thatch' },
  canvas: { ...base.fur, color: '#b9ab91', roughness: 0.95, surface: 'cloth' },
  dark: { color: '#07090b', roughness: 1, metalness: 0, emissive: '#000000', emissiveStrength: 0, translucency: 0, wetDarken: 0, wearRoughen: 0, surface: 'plain' },
  lamp: { ...base.amber, color: '#d8b98a', emissive: '#ffa850', emissiveStrength: 2.4, translucency: 0, nightOnly: true },
  tide_amber: { ...base.amber, color: '#a6ecf2', emissive: '#6fdff0', emissiveStrength: 1.1, translucency: 0 },
  paving: { ...base.stone, color: '#7d7a72' },
  moss_roof: { ...base.moss, color: '#61664c', surface: 'leaf' },
};

/** 場所ごとの部品と材 */
const PARTS: Record<string, readonly [string, Look][]> = {
  shrine: [['wall', 'stone'], ['trim', 'paving'], ['glow', 'tide_amber']],
  tavern: [['wall', 'plank'], ['trim', 'blackwood'], ['roof', 'thatch'], ['stone', 'paving'], ['glow', 'lamp'], ['dark', 'dark']],
  clinic: [['wall', 'plank'], ['trim', 'blackwood'], ['roof', 'thatch'], ['stone', 'stone'], ['glow', 'lamp'], ['dark', 'dark']],
  workshop: [['wall', 'plank'], ['trim', 'blackwood'], ['roof', 'plank'], ['stone', 'stone'], ['glow', 'lamp'], ['dark', 'dark']],
  bellpost: [['wall', 'blackwood'], ['trim', 'plank'], ['roof', 'thatch'], ['bell', 'bone'], ['glow', 'lamp']],
  market: [['wall', 'plank'], ['roof', 'canvas'], ['trim', 'reed'], ['glow', 'lamp']],
  dwelling_human: [['wall', 'plank'], ['trim', 'blackwood'], ['roof', 'thatch'], ['stone', 'paving'], ['glow', 'lamp'], ['dark', 'dark']],
  dwelling_abyssal: [['wall', 'coral'], ['roof', 'shell'], ['glow', 'tide_amber'], ['dark', 'dark']],
  dwelling_highlander: [['wall', 'stone'], ['roof', 'moss_roof'], ['trim', 'blackwood'], ['bell', 'bone'], ['glow', 'lamp'], ['dark', 'dark']],
  cave_natural_rock: [['wall', 'stone'], ['dark', 'dark']],
  cave_natural_tidal: [['wall', 'stone'], ['dark', 'dark']],
  cave_natural_sea: [['wall', 'coral'], ['dark', 'dark']],
  cave_dug: [['wall', 'stone'], ['trim', 'blackwood'], ['dark', 'dark']],
  pit: [['wall', 'stone'], ['dark', 'dark']],
  ruin: [['wall', 'stone'], ['roof', 'blackwood'], ['trim', 'paving']],
  settlement: [],
};
/** 部品の出る崩れの段の上限（これを超えたら描かない） */
const LAST_STAGE: Record<string, number> = { roof: 2, glow: 1, dark: 3, bell: 3 };

const materialCache = new Map<string, RenderMaterial>();
/** 崩れの段で暗く・粗くする（疲労÷限界の代わりに段の割合を使う） */
function placeMaterial(look: Look, wet: number, wear: number): RenderMaterial {
  const key = `${look}|${wet}|${wear.toFixed(2)}`;
  let m = materialCache.get(key);
  if (!m) materialCache.set(key, (m = weatheredMaterial(LOOKS[look] ?? base[look as MaterialId], WET_STEPS[wet], wear)));
  return m;
}

/** 場面の地面の高さ（m。升の中心の値を双一次でつなぐ。地形の面と同じ） */
export function groundZ(t: Scene3D['terrain'], x: number, y: number): number {
  const fx = Math.max(0, Math.min(t.cols - 1, x * t.cols - 0.5));
  const fy = Math.max(0, Math.min(t.rows - 1, y * t.rows - 0.5));
  const c = Math.min(t.cols - 2, Math.floor(fx));
  const r = Math.min(t.rows - 2, Math.floor(fy));
  const kx = fx - c;
  const ky = fy - r;
  const i = r * t.cols + c;
  const h = t.height;
  return (h[i] * (1 - kx) + h[i + 1] * kx) * (1 - ky) + (h[i + t.cols] * (1 - kx) + h[i + t.cols + 1] * kx) * ky;
}

export function placePlace(b: Batcher, p: PlaceInstance, terrain: Scene3D['terrain'], sizeM: number, seed: number, index: number): void {
  const model = PLACE_MODELS.get(p.model);
  const parts = PARTS[p.model];
  if (!model || !parts) return;
  const cx = p.x * sizeM;
  const cz = p.y * sizeM;
  const stages = model.damageStages.length;
  const wear = stages > 1 ? p.damage / (stages - 1) : 0;
  const wet = wetStep(p.wet);
  const built = p.model in FACILITY_MODELS || p.model.startsWith('dwelling_');
  // 広い遺跡は、斜面で浮かないよう四隅の低い方へ寄せて据える（高い側は土に埋もれる）
  const corners = p.model === 'ruin' ? [[0.45, 0.45], [-0.45, 0.45], [0.45, -0.45], [-0.45, -0.45]].map(([fx, fz]) => groundZ(terrain, (cx + fx * p.widthM) / sizeM, (cz + fz * p.depthM) / sizeM)) : [];
  const y0 = Math.min(p.z, ...corners);
  const at = { x: cx, y: y0, z: cz, ax: cx, ay: y0, az: cz, yaw: p.yaw, pitch: 0 };
  const key = `${wet}|${p.damage}`;
  const tint = greyTint(0.86 + 0.14 * hash01(seed ^ 0x6b21, index), (hash01(seed ^ 0x6b22, index) - 0.5) * 0.05);

  if (built) {
    // 斜面や高床の下：四隅と中ほどの柱を、それぞれの足元の地面まで下ろす
    const stone = p.model === 'shrine' || p.model === 'dwelling_highlander' || p.model === 'dwelling_abyssal';
    const legs = stone ? [[0.36, 0.36], [-0.36, 0.36], [0.36, -0.36], [-0.36, -0.36]] : [[0.44, 0.44], [0.44, 0], [0.44, -0.44], [-0.44, 0.44], [-0.44, 0], [-0.44, -0.44], [0, 0.44], [0, -0.44]];
    for (const [fx, fz] of legs) {
      const [ox, oz] = rot(p.yaw, fx * p.widthM, fz * p.depthM);
      const g = groundZ(terrain, (cx + ox) / sizeM, (cz + oz) / sizeM);
      const len = p.z - g + 0.5;
      if (len < (stone ? 0.75 : 0.55)) continue;
      const w = stone ? Math.min(p.widthM, p.depthM) * 0.3 : 0.24;
      const y = p.z + 0.02 - len / 2;
      b.add(`leg|${key}`, 'post', placeMaterial(stone ? (p.model === 'dwelling_abyssal' ? 'coral' : 'stone') : 'blackwood', wet, wear), 'place', 'none', { x: cx + ox, y, z: cz + oz, yaw: p.yaw, pitch: 0, sx: w, sy: len, sz: w, ax: cx + ox, ay: y, az: cz + oz, tint });
    }
  }
  for (const [part, look] of parts) {
    if (built && p.damage > (LAST_STAGE[part] ?? 4)) continue;
    // 塞がった洞窟・穴は、口の闇が狭まる
    const open = part === 'dark' && !built ? Math.max(0.12, 1 - p.blocked) * (1 - 0.15 * p.damage) : 1;
    b.add(key, `b:${p.model}.${part}.${p.damage}` as Prim, placeMaterial(look, wet, wear), 'place', 'none', { ...at, sx: p.widthM * open, sy: p.heightM * open, sz: p.depthM * open, tint: look === 'lamp' || look === 'tide_amber' ? undefined : tint });
  }
  // 集落の広場：踏み石を1枚ずつ、足元の地面に沿わせて敷く（人が通わなくなるほど減る）
  if (p.model === 'settlement') {
    const n = Math.round(90 * (1 - 0.35 * p.damage));
    const reach = Math.min(16, p.widthM / 2);
    for (let i = 0; i < n; i++) {
      const r = reach * Math.sqrt((i + 0.5) / 90);
      const a = i * 2.39996;
      const h = hash01(seed ^ 0x6b31, index * 101 + i);
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r;
      const y = groundZ(terrain, x / sizeM, z / sizeM) + 0.02;
      const s = 0.75 + 0.55 * h;
      b.add(key, 'g:slab', placeMaterial('paving', wet, wear), 'place', 'none', { x, y, z, yaw: h * 6.3, pitch: 0, sx: s, sy: s, sz: s, ax: x, ay: y, az: z, tint: greyTint(0.8 + 0.2 * h) });
    }
  }
  // 巣の気配：骨が散る
  if (p.nested)
    for (let i = 0; i < 6; i++) {
      const h = hash01(seed ^ 0x6b06, index * 7 + i);
      const [ox, oz] = rot(p.yaw, (0.25 + 0.5 * h) * p.widthM, (hash01(seed ^ 0x6b07, index * 7 + i) - 0.5) * p.depthM * 0.9);
      const y = groundZ(terrain, (cx + ox) / sizeM, (cz + oz) / sizeM);
      b.add('bones', 'g:bone', base.bone, 'place', 'none', { x: cx + ox, y, z: cz + oz, yaw: h * 6.3, pitch: 0, sx: 0.8, sy: 0.8, sz: 0.8, ax: cx + ox, ay: y, az: cz + oz });
    }
}

/** 地面に置かれた物：食料の蓄え（籠と壺）・落ちた荷・獣の体・建築中の現場・置かれた物・塩化礎石・大結晶 */
const GOODS: Record<GoodsInstance['kind'], readonly [Prim, Look][]> = {
  store: [['g:basket', 'reed'], ['g:jar', 'shell']],
  drop: [['g:bundle', 'canvas']],
  carcass: [['g:carcass', 'hide']],
  project: [['g:frame', 'plank'], ['g:lumber', 'blackwood']],
  relic: [['g:relic', 'bone']],
  cornerstone: [['g:cornerstone', 'salt']],
  crystal: [['g:great_crystal', 'tide_amber'], ['g:crystal_base', 'stone']],
};
export function placeGoods(b: Batcher, g: GoodsInstance, sizeM: number): void {
  const x = g.x * sizeM;
  const z = g.y * sizeM;
  for (const [prim, look] of GOODS[g.kind]) b.add('goods', prim, placeMaterial(look, 0, 0), 'place', 'none', { x, y: g.z, z, yaw: hash01(0x6c01, Math.round(x * 7 + z * 13)) * 6.28, pitch: 0, sx: g.scale, sy: g.scale, sz: g.scale, ax: x, ay: g.z, az: z });
}
