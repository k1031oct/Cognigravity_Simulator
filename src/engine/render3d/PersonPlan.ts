/**
 * 人の組み立て：3種族の体・布・髪などの部品と色、姿勢、荷と身に着けた物。
 * 体の色はコンセプトアート（三種族のキャラクターデザイン）の範囲で、id のハッシュで一人ずつ少し変える（色そのものは社会の状態を表さない）。
 * 状態の読み分けは、姿勢（PrimInstance.stance）・身体の見え（cond）・足す部品（荷・持ち物・成り立ち）で表す。
 */

import type { PersonInstance } from './Scene3D';
import { RENDER_MATERIALS, type RenderMaterial, type SurfaceKind } from '../../data/partMaterials';
import type { Species } from '../../models/types';
import { hash01, rot, type Stance, type Batcher, type Prim, type PrimInstance } from './PlanTypes';
import type { Activity } from './PersonState';

/** 種族の印になる色（凡例・測定用） */
export const PERSON_COLORS: Record<Species, string> = { human: '#c9b79a', highlander: '#c8d0d6', abyssal: '#5d8a94' };

const white = (surface: SurfaceKind, roughness: number): RenderMaterial => ({ ...RENDER_MATERIALS.hide, color: '#ffffff', roughness, surface });
const SKIN = white('skin', 0.62);
const CLOTH = white('cloth', 0.95);
const LEATHER = white('skin', 0.5);
const HAIR = white('fur', 0.6);
/** 胸の潮珀：淡い青白光 */
const AMBER: RenderMaterial = { ...RENDER_MATERIALS.amber, color: '#a6ecf2', emissive: '#6fdff0', emissiveStrength: 1.5, surface: 'crystal' };

interface Piece {
  part: string;
  material: RenderMaterial;
  colors: readonly number[];
}
const PIECES: Record<Species, readonly Piece[]> = {
  highlander: [
    { part: 'skin', material: SKIN, colors: [0x9a9793, 0xa8a49e, 0x8d8b8a, 0xb0a79d] },
    { part: 'cloth', material: CLOTH, colors: [0x94866f, 0x877a66, 0x9f927c, 0x7d715f] },
    { part: 'wrap', material: CLOTH, colors: [0xa89c87, 0x968a75, 0x7d6b54, 0xb3a997] },
    { part: 'hair', material: HAIR, colors: [0x9fb1bd, 0xb4c0c8, 0x8a9caa, 0xc6ced2] },
  ],
  human: [
    { part: 'skin', material: SKIN, colors: [0xb0795a, 0x9a6446, 0xc48f6e, 0x7d5139] },
    { part: 'cloth', material: CLOTH, colors: [0xb1a692, 0xa1957f, 0x958f82, 0xa89a7b] },
    { part: 'wrap', material: LEATHER, colors: [0x3a434e, 0x4a4038, 0x34404a, 0x574536, 0x2f3b3c] },
    { part: 'legs', material: CLOTH, colors: [0x6a6256, 0x59554f, 0x766a58] },
    { part: 'boot', material: LEATHER, colors: [0x3d3430, 0x4b3c31] },
    { part: 'hair', material: HAIR, colors: [0x3b2e27, 0x2a2523, 0x5a4130, 0x7a6a58, 0x8c8780] },
  ],
  abyssal: [
    { part: 'skin', material: SKIN, colors: [0x78858a, 0x6d7a80, 0x848f92, 0x657278] },
    { part: 'torso', material: SKIN, colors: [0x78858a, 0x6d7a80, 0x848f92, 0x657278] },
    { part: 'cloth', material: CLOTH, colors: [0x5a6044, 0x4c5540, 0x67684a] },
    { part: 'wrap', material: LEATHER, colors: [0x4f3f31, 0x5a4a37, 0x433a33] },
    { part: 'hair', material: HAIR, colors: [0x3f4a33, 0x4a5238, 0x343f31] },
    { part: 'amber', material: AMBER, colors: [0xffffff] },
  ],
};

/** 向きが決まらない人の向き（id で決まる） */
export const restYaw = (id: number): number => hash01(0x7a02, id) * Math.PI * 2;

/** 股・腰の高さ（m。形は PersonGeometry の BUILDS） */
const LEG_M: Record<Species, number> = { highlander: 0.98, human: 0.86, abyssal: 0.72 };
const WAIST_M: Record<Species, number> = { highlander: 1.12, human: 1.0, abyssal: 0.88 };

/** 足す部品の質感（色は材質に持たせる） */
const solid = (surface: SurfaceKind, color: string, roughness = 0.8): RenderMaterial => ({ ...RENDER_MATERIALS.hide, color, roughness, surface });
const METAL = solid('plain', '#7d8389', 0.42);
const WOOD = solid('wood', '#6b523c', 0.85);
const BASKET = solid('thatch', '#a08457', 0.95);
const RUBBLE = solid('stone', '#7b6a57', 0.95);
const GEAR: Record<string, RenderMaterial> = {
  // 荷：籠（食料）・材の束・潮珀
  packFood1: BASKET, packFood2: BASKET,
  packTimber1: WOOD, packTimber2: WOOD,
  packAmber1: AMBER, packAmber2: AMBER,
  packFrame: solid('wood', '#6b523c', 0.85),
  tool: solid('wood', '#8a7050', 0.8),
  spearBack: solid('wood', '#9c9284', 0.6), spearHand: solid('wood', '#9c9284', 0.6),
  armor: METAL,
  coldwear: solid('fur', '#b3a793', 0.95),
  mask: solid('cloth', '#8d7a4c'),
  shoes: solid('skin', '#5d4030', 0.5),
  gloves: solid('skin', '#33302f', 0.5),
  ornament: { ...solid('plain', '#c9a352', 0.35), emissive: '#6b5216', emissiveStrength: 0.25 },
  relic: { ...solid('crystal', '#d7b4ff', 0.3), emissive: '#9a6be0', emissiveStrength: 1.2 },
  crust: solid('crystal', '#eef3f6', 0.3),
  // 成り立ちの途中の山の民：形を成さない原型・人型・意識の光
  proto: { ...solid('crystal', '#a9bcc3', 0.4), emissive: '#4d7f8c', emissiveStrength: 0.45 },
  smooth: solid('skin', '#aeb2b0', 0.55),
  spark: AMBER,
};
/** 衣（曝露を防ぐ品。Exposure）は肩からの外套。色は仕立てた種族の形 */
const MANTLES: Record<Species, RenderMaterial> = {
  highlander: solid('cloth', '#7a6652', 0.95),
  human: solid('cloth', '#40566a', 0.95),
  abyssal: solid('cloth', '#4e5c42', 0.95),
};

/** 重い荷の線（space/Load の HEAVY_SHARE と同じ値：持てる上限の6割） */
const HEAVY_SHARE = 0.6;

type Pose = readonly [lean: number, crouch: number, arm: number, elbow: number, swing: number];
const UP: Pose = [0, 0, 0, 0, 0];
/** 立ち止まっている時の姿勢（PlanTypes の Stance）。掘る・摘む・手仕事は、動作（PersonAct）が腕を受け持つので、足りない分だけ */
const POSES: Record<Activity, Pose> = {
  idle: UP,
  travel: UP,
  rest: UP,
  funeral: UP,
  dig: UP,
  gather: UP,
  craft: UP,
  rescue: UP,
  eat: [0.12, 0.62, 0.55, 1.75, 0.22],
  social: [0.02, 0.06, 0.3, 1.0, 0.16],
  build: [0.12, 0.08, 1.25, 1.0, 0.5],
  trade: [0.06, 0, 0.5, 1.0, 0.12],
  heal: [0.3, 0.62, 0, 0, 0],
  ail: [0.42, 0.78, 0.5, 1.35, 0.03],
  watch: [-0.05, 0, -1.35, 1.75, 0.02],
  commune: [-0.14, 0, 2.2, 0.35, 0.05],
  bond: [0.1, 0.7, 0.45, 1.0, 0.03],
  flee: [0.2, 0.3, 1.25, 1.5, 0.12],
  confront: [0.16, 0.26, 0.75, 0.6, 0.08],
  trapped: [0.25, 0.85, 0.6, 1.4, 0.04],
};
/** 歩いていても付ける姿勢（歩みの腕の振りはそのままに、前かがみだけ足す） */
const MOVING: Partial<Record<Activity, Pose>> = { flee: [0.2, 0, 0, 0, 0], confront: [0.12, 0.08, 0.75, 0.6, 0.05] };
const stance = ([lean, crouch, arm, elbow, swing]: Pose, bow: number, lie: Stance['lie'] = 0): Stance => ({ lean: lean + bow, crouch, arm, elbow, swing, lie });

/** 人の姿勢：いましていること・閉じ込め・老いから決める（荷と弱りの前かがみは PersonAct.burden） */
export function stanceOf(p: PersonInstance): { still: Stance; go: Stance } {
  // 老いは背が曲がる
  const bow = 0.24 * p.elder;
  const go = stance(p.act.swim ? UP : MOVING[p.activity] ?? UP, p.act.swim ? 0 : bow);
  if (p.trapped) {
    const pinned = p.trapped.pinned > 0;
    const arms: Pose = p.trapped.mode === 'call' ? [0, 0.1, 2.6, 0.35, 0.45] : p.trapped.mode === 'dig' ? [0.1, 0.5, 0, 0, 0] : POSES.trapped;
    if (!pinned) return { still: stance(arms, bow), go };
    // 土砂の下：うつ伏せで、動ければ腕だけを前へ伸ばす
    return { still: stance([0, 0, 2.3, 0.4, p.trapped.mode === 'call' || p.trapped.mode === 'dig' ? 0.3 : 0], 0, -1), go };
  }
  if (p.act.swim) return { still: stance(UP, 0), go };
  if (p.activity === 'rest' || p.activity === 'funeral') return { still: stance(UP, 0, 1), go };
  return { still: stance(POSES[p.activity], bow), go };
}

export function placePerson(b: Batcher, p: PersonInstance, sizeM: number): void {
  const x = p.x * sizeM;
  const z = p.y * sizeM;
  const k = (0.94 + 0.12 * hash01(0x7a01, p.id)) * p.size;
  // 向きが決まらない人は id で決まった向き
  const yaw = p.heading ?? restYaw(p.id);
  const proto = p.genesis === 'prototype';
  const pose = stanceOf(p);
  const lying = !p.moving && !proto && pose.still.lie !== 0;
  const c = p.body;
  const base: PrimInstance = {
    x, y: p.z, z, yaw, pitch: 0, sx: k, sy: k, sz: k, ax: x, ay: p.z, az: z, ref: `p:${p.id}`,
    body: { kind: 'person', leg: LEG_M[p.species], scale: k }, act: p.act,
    ...(proto ? {} : { stance: pose }),
    ...(c.mist + c.salt + c.weak + c.wound > 0 ? { cond: [c.mist, c.salt, c.weak, c.wound] as const } : {}),
  };
  const add = (part: string, material: RenderMaterial, inst: PrimInstance = base): void =>
    b.add(part, `h:${p.species}.${part}` as Prim, material, 'person', 'person', inst);
  const gear = (part: string, inst?: PrimInstance): void => add(part, GEAR[part], inst);

  // 成り立ち（性質定義 9-2）：原型は人の形を成さない淡い塊、人型は顔も髪も衣もない滑らかな形、意識を得ると胸に淡い光
  if (proto) {
    gear('proto');
    return;
  }
  if (p.genesis !== 'climbed') {
    gear('smooth');
    if (p.genesis === 'conscious') gear('spark');
  } else {
    PIECES[p.species].forEach((piece, i) => {
      // 肌と上体は同じ色にする
      const slot = piece.part === 'torso' ? 0 : i;
      const tint = piece.colors[Math.floor(hash01(0x7a10 + slot, p.id) * piece.colors.length)];
      add(piece.part, piece.material, { ...base, tint });
    });
  }

  const g = p.gear;
  if (g.clothing) add('mantle', MANTLES[g.clothing]);
  if (g.armor) gear('armor');
  if (g.coldwear) gear('coldwear');
  if (g.protective) gear('mask');
  if (g.shoes) gear('shoes');
  if (g.gloves) gear('gloves');
  if (g.ornaments) gear('ornament');
  if (g.held) gear('relic');
  // 背の荷と武具：倒れている間は体のわきに下ろしておく
  const [ox, oz] = rot(yaw, -0.1, 0.75 * k);
  const down = (dy: number): PrimInstance => ({ x: x + ox, y: p.z - dy * k, z: z + oz, yaw, pitch: 0, sx: k, sy: k, sz: k, ax: x, ay: p.z, az: z });
  // 武具はふだん背に、脅威に向かう時は手に
  const armed = g.weapon && p.activity === 'confront' && !lying;
  if (g.weapon) gear(armed ? 'spearHand' : 'spearBack', lying ? down(LEG_M[p.species]) : base);
  if (g.tool && !armed && !lying) gear('tool');
  const load = (part: 'packFood' | 'packTimber' | 'packAmber', share: number): void => {
    if (share <= 0) return;
    const inst = lying ? down(part === 'packTimber' ? WAIST_M[p.species] + 0.3 : WAIST_M[p.species]) : base;
    gear(`${part}${share >= HEAVY_SHARE ? 2 : 1}`, inst);
    if (part === 'packAmber') gear('packFrame', inst);
  };
  load('packFood', p.carry.food);
  load('packTimber', p.carry.timber);
  load('packAmber', p.carry.amber);
  if (p.pregnant) {
    const skin = PIECES[p.species].find((q) => q.part === (p.species === 'highlander' ? 'cloth' : 'wrap'))!;
    const slot = PIECES[p.species].indexOf(skin);
    add('belly', skin.material, { ...base, tint: skin.colors[Math.floor(hash01(0x7a10 + slot, p.id) * skin.colors.length)] });
  }
  // 塩化が深い人は体に結晶が生える（毒の帯域の最も深い段＝75 以上。Medicine.toxinBand。body の値では 0.15+0.85×2/3）
  if (p.body.salt >= 0.71) gear('crust');
  // 土砂のかぶさり：かぶさった量に応じた土くれ
  if (p.trapped && p.trapped.pinned > 0) {
    const r = k * (0.55 + 0.45 * p.trapped.pinned);
    b.add('rubble', 'g:rubble', RUBBLE, 'person', 'person', { x, y: p.z, z, yaw, pitch: 0, sx: r, sy: r, sz: r, ax: x, ay: p.z, az: z });
  }
}
