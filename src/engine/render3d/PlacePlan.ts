/**
 * 場所の組み立て：洞窟・穴・遺跡・集落の広場・施設・住まいを、材ごとの部品に分けて置く。
 * 形は views/render3d/PlaceGeometry が崩れの段ごとに組み、ここは材（data/placeModels の materials）と据え方を決める。
 */

import type { GoodsInstance, PlaceInstance, Scene3D } from './Scene3D';
import { CAVE_MODELS, DWELLING_MODELS, FACILITY_MODELS, RUIN_MODEL, SETTLEMENT_MODEL, type PlaceModel } from '../../data/placeModels';
import { RENDER_MATERIALS, weatheredMaterial, type RenderMaterial } from '../../data/partMaterials';
import type { MaterialId } from '../../data/materials';
import { groundSampler } from './Ground';
import { greyTint, hash01, rot, wetStep, WET_STEPS, type Batcher, type Prim } from './PlanTypes';

const PLACE_MODELS: ReadonlyMap<string, PlaceModel> = new Map(
  [...Object.values(CAVE_MODELS), RUIN_MODEL, SETTLEMENT_MODEL, ...Object.values(FACILITY_MODELS), ...Object.values(DWELLING_MODELS)].map((m) => [m.id, m])
);

type Look =
  | MaterialId | 'plank' | 'beam' | 'thatch' | 'canvas' | 'dark' | 'lamp' | 'tide_amber' | 'paving' | 'moss_roof'
  | 'new_wood' | 'dust' | 'violet_amber' | 'warm_amber' | 'shard1' | 'shard2' | 'shard3' | 'mark' | 'sand' | 'paper' | 'paper_blurred'
  | 'cloth_red' | 'cloth_worn' | 'cloth_faded' | 'cloth_torn' | 'cloth_blue' | 'cloth_pink' | 'fire';
const base = RENDER_MATERIALS;
const LOOKS: Partial<Record<Look, RenderMaterial>> = {
  /** 風雨にさらされた黒木の板（芯の黒木より明るい） */
  plank: { ...base.blackwood, color: '#6d5b49', roughness: 0.85 },
  /** 柱・棟木の黒木（板より暗い） */
  beam: { ...base.blackwood, color: '#40362d', roughness: 0.82 },
  thatch: { ...base.reed, color: '#8d7c5c', roughness: 0.95, surface: 'thatch' },
  canvas: { ...base.fur, color: '#b9ab91', roughness: 0.95, surface: 'cloth' },
  dark: { color: '#07090b', roughness: 1, metalness: 0, emissive: '#000000', emissiveStrength: 0, translucency: 0, wetDarken: 0, wearRoughen: 0, surface: 'plain' },
  lamp: { ...base.amber, color: '#d8b98a', emissive: '#ffa850', emissiveStrength: 2.4, translucency: 0, nightOnly: true },
  tide_amber: { ...base.amber, color: '#a6ecf2', emissive: '#6fdff0', emissiveStrength: 1.1, translucency: 0 },
  paving: { ...base.stone, color: '#7d7a72' },
  moss_roof: { ...base.moss, color: '#61664c', surface: 'leaf' },
  /** 削りたての木（補強の突っかい。古い石と坑木から浮く明るさ） */
  new_wood: { ...base.blackwood, color: '#b89060', roughness: 0.8 },
  /** 地鳴りの土煙 */
  dust: { ...base.stone, color: '#b7a688', roughness: 1, emissive: '#6d6250', emissiveStrength: 0.35, surface: 'plain' },
  violet_amber: { ...base.amber, color: '#c7b8f4', emissive: '#9d86ee', emissiveStrength: 1.1, translucency: 0 },
  warm_amber: { ...base.amber, color: '#f0c27a', emissive: '#e59a3c', emissiveStrength: 0.8, translucency: 0 },
  shard1: { ...base.amber, color: '#e8fbff', emissive: '#bdf2ff', emissiveStrength: 1.4, translucency: 0 },
  shard2: { ...base.amber, color: '#eefcff', emissive: '#c8f5ff', emissiveStrength: 2.1, translucency: 0 },
  shard3: { ...base.amber, color: '#f6feff', emissive: '#d8f8ff', emissiveStrength: 2.9, translucency: 0 },
  /** 語られる物の印 */
  mark: { ...base.amber, color: '#ffe6a8', emissive: '#ffc85a', emissiveStrength: 1.8, translucency: 0 },
  sand: { ...base.stone, color: '#d9b36c', roughness: 1, surface: 'plain' },
  paper: { ...base.reed, color: '#e0cf9c', surface: 'plain' },
  paper_blurred: { ...base.reed, color: '#85837b', surface: 'plain' },
  cloth_red: { ...base.fur, color: '#c1503f', roughness: 0.9, surface: 'cloth' },
  cloth_worn: { ...base.fur, color: '#a27465', roughness: 0.95, surface: 'cloth' },
  cloth_faded: { ...base.fur, color: '#8e8a84', roughness: 0.95, surface: 'cloth' },
  cloth_torn: { ...base.fur, color: '#6e4038', roughness: 0.95, surface: 'cloth' },
  cloth_blue: { ...base.fur, color: '#4f7a8c', roughness: 0.9, surface: 'cloth' },
  cloth_pink: { ...base.fur, color: '#d9799c', roughness: 0.9, surface: 'cloth' },
  fire: { ...base.amber, color: '#ffc36b', emissive: '#ff7a1e', emissiveStrength: 2.6, translucency: 0 },
};

/** 場所ごとの部品と材 */
const PARTS: Record<string, readonly [string, Look][]> = {
  shrine: [['wall', 'stone'], ['trim', 'paving'], ['glow', 'tide_amber']],
  tavern: [['wall', 'plank'], ['trim', 'beam'], ['roof', 'thatch'], ['stone', 'paving'], ['glow', 'lamp'], ['dark', 'dark']],
  clinic: [['wall', 'plank'], ['trim', 'beam'], ['roof', 'thatch'], ['stone', 'stone'], ['glow', 'lamp'], ['dark', 'dark']],
  workshop: [['wall', 'plank'], ['trim', 'beam'], ['roof', 'plank'], ['stone', 'stone'], ['glow', 'lamp'], ['dark', 'dark']],
  bellpost: [['wall', 'beam'], ['trim', 'plank'], ['roof', 'thatch'], ['bell', 'bone'], ['glow', 'lamp']],
  market: [['wall', 'plank'], ['roof', 'canvas'], ['trim', 'reed'], ['glow', 'lamp']],
  dwelling_human: [['wall', 'plank'], ['trim', 'beam'], ['roof', 'thatch'], ['stone', 'paving'], ['glow', 'lamp'], ['dark', 'dark']],
  dwelling_abyssal: [['wall', 'coral'], ['roof', 'shell'], ['glow', 'tide_amber'], ['dark', 'dark']],
  dwelling_highlander: [['wall', 'stone'], ['roof', 'moss_roof'], ['trim', 'beam'], ['bell', 'bone'], ['glow', 'lamp'], ['dark', 'dark']],
  cave_natural_rock: [['wall', 'stone'], ['dark', 'dark']],
  cave_natural_tidal: [['wall', 'stone'], ['dark', 'dark']],
  cave_natural_sea: [['wall', 'coral'], ['dark', 'dark']],
  cave_dug: [['wall', 'stone'], ['trim', 'beam'], ['dark', 'dark']],
  pit: [['wall', 'stone'], ['dark', 'dark']],
  ruin: [['wall', 'stone'], ['roof', 'beam'], ['trim', 'paving']],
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

const samplers = new WeakMap<object, (gx: number, gy: number) => number>();
/** 場面の地面の高さ（m。地形の面と同じ） */
export function groundZ(t: Scene3D['terrain'], x: number, y: number): number {
  let at = samplers.get(t.height);
  if (!at) samplers.set(t.height, (at = groundSampler(t.height, t.cols, t.rows, t.col0, t.row0)));
  return at(x * t.cols, y * t.rows);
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
      // 坂では、石の面を坂の向きに寝かせる
      const gx = groundZ(terrain, (x + 1) / sizeM, z / sizeM) + 0.02 - y;
      const gz = groundZ(terrain, x / sizeM, (z + 1) / sizeM) + 0.02 - y;
      const slope = Math.hypot(gx, gz);
      const s = 0.75 + 0.55 * h;
      b.add(key, 'g:slab', placeMaterial('paving', wet, wear), 'place', 'none', { x, y, z, yaw: slope > 0.03 ? Math.atan2(gz, gx) : h * 6.3, pitch: slope > 0.03 ? Math.atan(slope) : 0, sx: s, sy: s, sz: s, ax: x, ay: y, az: z, tint: greyTint(0.8 + 0.2 * h) });
    }
  }
  // 崩落の予兆と補強（穴と洞窟。口は +x。CaveOmens の段：1 ひび・2 落石・3 地鳴り）
  if (p.omen || p.shored) {
    const half = Math.min(p.widthM, p.depthM) * 0.5;
    const isPit = p.model === 'pit';
    const k = Math.max(0.8, Math.min(2, half / 2.5));
    const put = (prim: Prim, look: Look, fx: number, fz: number, yaw: number, sx: number, sy: number, sz: number, lift = 0): void => {
      const [ox, oz] = rot(p.yaw, fx, fz);
      const x = cx + ox;
      const z = cz + oz;
      const y = groundZ(terrain, x / sizeM, z / sizeM) + lift;
      // ひびは足元の坂に寝かせる
      const pitch = prim === 'g:crack' ? Math.atan2(groundZ(terrain, (x + Math.cos(yaw) * 2 * sx) / sizeM, (z + Math.sin(yaw) * 2 * sx) / sizeM) - y, 2 * sx) : 0;
      b.add(`omen|${look}`, prim, placeMaterial(look, 0, 0), 'place', 'none', { x, y, z, yaw, pitch, sx, sy, sz, ax: x, ay: y, az: z });
    };
    /** 口の手前（穴は周り全部）の放射状の点 */
    const around = (i: number, n: number, reach: number): [number, number, number] => {
      const a = isPit ? (i / n) * Math.PI * 2 + 0.3 : ((i + 0.5) / n - 0.5) * Math.PI * 1.2;
      return [Math.cos(a) * reach, Math.sin(a) * reach, a];
    };
    const omen = p.omen ?? 0;
    for (let i = 0; i < omen * 3; i++) {
      const [fx, fz, a] = around(i, omen * 3, half + 0.4);
      put('g:crack', 'dark', fx, fz, p.yaw + a, k, 1, k);
    }
    if (omen >= 2)
      for (let i = 0; i < (omen - 1) * 4; i++) {
        const h = hash01(seed ^ 0x6b41, index * 31 + i);
        const [fx, fz] = around(i, (omen - 1) * 4, half * (0.9 + 0.7 * h) + 0.8);
        put('g:fallrock', 'stone', fx, fz, h * 6.3, k, k, k);
      }
    if (omen >= 3)
      for (let i = 0; i < 5; i++) {
        const [fx, fz] = around(i, 5, half * 0.8);
        const d = k * (0.8 + 0.5 * hash01(seed ^ 0x6b42, index * 13 + i));
        put('g:dust', 'dust', fx, fz, i, d, d, d, p.heightM * 0.3);
      }
    if (p.shored) {
      const at = isPit ? 0 : p.widthM * 0.3;
      const [ox, oz] = rot(p.yaw, at, 0);
      const x = cx + ox;
      const z = cz + oz;
      // 形は幅 3 m・高さ 2 m（GoodsGeometry の shore）
      const sz = (half * 2 * 0.9) / 3;
      const sy = Math.max(0.8, (p.heightM * 0.95) / 2);
      for (const turn of isPit ? [0, Math.PI / 2] : [0]) b.add('shore', 'g:shore', placeMaterial('new_wood', 0, 0), 'place', 'none', { x, y: y0, z, yaw: p.yaw + turn, pitch: 0, sx: Math.max(1, sz), sy, sz, ax: x, ay: y0, az: z });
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

/** 地面に置かれた物の1部品：形・材・（あれば）傾き */
type Piece = readonly [Prim, Look, number?];

const SHIOHAKU: Record<string, Piece> = { initial: ['g:amber_node', 'tide_amber'], crystal: ['g:amber_spire', 'violet_amber'], shed: ['g:amber_drop', 'warm_amber'] };
const RECORD: Record<string, Piece[]> = { stele: [['g:stele', 'stone'], ['g:stele_mark', 'tide_amber']], salt: [['g:salt_slab', 'salt'], ['g:stele_mark', 'tide_amber']], gem: [['g:record_gem', 'tide_amber']] };
const WAYMARK_CLOTH: readonly Look[] = ['cloth_red', 'cloth_worn', 'cloth_faded'];
const CONCEPT: Record<string, Piece[]> = {
  trial: [['g:concept_trial', 'new_wood']],
  established: [['g:concept_post', 'blackwood'], ['g:concept_banner', 'cloth_blue']],
  abandoned: [['g:concept_fallen', 'blackwood']],
};

/** 置かれた物の部品（食料の蓄え・荷・現場・記録・隊商・市と祭りなど。種類と段は level と variant。SceneObjects の goodsOf） */
function piecesOf(g: GoodsInstance): readonly Piece[] {
  const v = g.variant ?? '';
  switch (g.kind) {
    case 'store':
      return [[`g:basket.${v || 1}`, 'reed'], [`g:jar.${v || 1}`, 'shell']];
    case 'drop':
      return [[`g:bundle.${v || 1}`, 'canvas']];
    case 'carcass':
      return [['g:carcass', 'hide']];
    case 'project': {
      // 骨組みは手間の段、積んだ丸太は集まった材の割合（0〜3 山）
      const logs = Math.ceil((g.level ?? 0) * 3);
      return [[`g:frame.${v || 'stakes'}`, 'plank'], ...(logs > 0 ? [[`g:lumber.${Math.min(3, logs)}`, 'blackwood'] as Piece] : [])];
    }
    case 'relic':
      return v === 'told' ? [['g:relic', 'bone'], ['g:relic_mark', 'mark']] : [['g:relic', 'bone']];
    case 'cornerstone':
      return [['g:cornerstone', 'salt']];
    case 'crystal':
      return [['g:great_crystal', 'tide_amber'], ['g:crystal_base', 'stone'], ...(v && v !== '0' ? [[`g:crystal_shards.${v}`, `shard${v}` as Look] as Piece] : [])];
    case 'shiohaku':
      return [SHIOHAKU[v] ?? SHIOHAKU.initial];
    case 'reef':
      return [['g:reef', 'coral']];
    case 'sand_art':
      return [[`g:mandala.${v || 1}`, 'sand']];
    case 'record_paper':
      return [['g:tag_post', 'blackwood'], ['g:tag_face', v === 'blurred' ? 'paper_blurred' : 'paper']];
    case 'record_crystal':
      return RECORD[v] ?? RECORD.gem;
    case 'waymark': {
      // 傷みで傾く
      const lean = (g.level ?? 0) * 0.65;
      return [['g:waymark', 'new_wood', lean], ['g:waymark_cloth', WAYMARK_CLOTH[Number(v) || 0], lean]];
    }
    case 'caravan': {
      const load = Number(v[0]) || 0;
      const hurt = v.endsWith('x');
      const tilt = hurt ? -0.12 : 0;
      const cart: Piece[] = [[hurt ? 'g:cart_broken' : 'g:cart', 'new_wood', tilt], ['g:cart_wheels', 'blackwood', tilt]];
      if (load > 0) cart.push([`g:cargo.${load}`, hurt ? 'cloth_torn' : 'canvas', tilt]);
      return cart;
    }
    case 'board':
      return v && v !== '0' ? [['g:board', 'blackwood'], [`g:board_tags.${v}`, 'paper']] : [['g:board', 'blackwood']];
    case 'base_timber':
      return [[`g:timber.${v || 1}`, 'new_wood']];
    case 'estate':
      return [['g:estate_box', 'plank'], ['g:estate_bundle', 'cloth_faded']];
    case 'concept':
      return CONCEPT[v] ?? CONCEPT.trial;
    case 'stall':
      return [['g:stall_frame', 'blackwood'], ['g:stall_cloth', 'cloth_red'], ['g:stall_goods', 'reed']];
    case 'festival':
      return [['g:flag_poles', 'blackwood'], ['g:flags', 'cloth_pink'], ['g:fire_logs', 'blackwood'], ['g:fire', 'fire']];
  }
}

export function placeGoods(b: Batcher, g: GoodsInstance, terrain: Scene3D['terrain'], sizeM: number): void {
  const x = g.x * sizeM;
  const z = g.y * sizeM;
  let yaw = g.yaw ?? hash01(0x6c01, Math.round(x * 7 + z * 13)) * 6.28;
  let lay = 0;
  if (g.kind === 'sand_art' || g.kind === 'caravan') {
    // 平たい砂絵は坂の向きに、荷車は進む向きの坂に沿わせる
    const at = (dx: number, dz: number): number => groundZ(terrain, (x + dx) / sizeM, (z + dz) / sizeM);
    if (g.kind === 'sand_art') yaw = Math.atan2(at(0, 1) - at(0, -1), at(1, 0) - at(-1, 0));
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    lay = Math.atan2(at(c, s) - at(-c, -s), 2);
  }
  for (const [prim, look, pitch = 0] of piecesOf(g))
    b.add(`goods|${look}`, prim, placeMaterial(look, 0, 0), 'place', 'none', { x, y: g.z, z, yaw, pitch: pitch + lay, sx: g.scale, sy: g.scale, sz: g.scale, ax: x, ay: g.z, az: z });
}
