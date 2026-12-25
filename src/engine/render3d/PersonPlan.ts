/**
 * 人の組み立て：3種族の体・布・髪などの部品と色、姿勢、荷と身に着けた物。
 * 体の色はコンセプトアート（三種族のキャラクターデザイン）の範囲で、id のハッシュで一人ずつ少し変える（色そのものは社会の状態を表さない）。
 * 状態の読み分けは、姿勢（PrimInstance.pose と傾き）・身体の見え（body）・足す部品（荷・持ち物・成り立ち）で表す。
 */

import type { PersonInstance } from './Scene3D';
import { RENDER_MATERIALS, type RenderMaterial, type SurfaceKind } from '../../data/partMaterials';
import type { Species } from '../../models/types';
import { hash01, PERSON_HEIGHT_M, type Batcher, type Prim, type PrimInstance } from './PlanTypes';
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
    { part: 'cloth', material: CLOTH, colors: [0xb5a68e, 0xa89a84, 0xc2b59f, 0x9c8f7c] },
    { part: 'wrap', material: CLOTH, colors: [0xcabfab, 0xb8ab96, 0x9a8468, 0xd3cab9] },
    { part: 'hair', material: HAIR, colors: [0x9fb1bd, 0xb4c0c8, 0x8a9caa, 0xc6ced2] },
  ],
  human: [
    { part: 'skin', material: SKIN, colors: [0xb0795a, 0x9a6446, 0xc48f6e, 0x7d5139] },
    { part: 'cloth', material: CLOTH, colors: [0xd6ccba, 0xc6b9a2, 0xb9b3a6, 0xcdbd9b] },
    { part: 'wrap', material: LEATHER, colors: [0x3a434e, 0x4a4038, 0x34404a, 0x574536, 0x2f3b3c] },
    { part: 'legs', material: CLOTH, colors: [0x6a6256, 0x59554f, 0x766a58] },
    { part: 'boot', material: LEATHER, colors: [0x3d3430, 0x4b3c31] },
    { part: 'hair', material: HAIR, colors: [0x3b2e27, 0x2a2523, 0x5a4130, 0x7a6a58, 0x8c8780] },
  ],
  abyssal: [
    { part: 'skin', material: SKIN, colors: [0x76868c, 0x6a7b82, 0x839296, 0x627379] },
    { part: 'torso', material: SKIN, colors: [0x76868c, 0x6a7b82, 0x839296, 0x627379] },
    { part: 'cloth', material: CLOTH, colors: [0x5a6044, 0x4c5540, 0x67684a] },
    { part: 'wrap', material: LEATHER, colors: [0x4f3f31, 0x5a4a37, 0x433a33] },
    { part: 'hair', material: HAIR, colors: [0x3f4a33, 0x4a5238, 0x343f31] },
    { part: 'amber', material: AMBER, colors: [0xffffff] },
  ],
};

/** 足す部品の質感（色は材質に持たせる） */
const solid = (surface: SurfaceKind, color: string, roughness = 0.8): RenderMaterial => ({ ...RENDER_MATERIALS.hide, color, roughness, surface });
const METAL = solid('plain', '#8d99a3', 0.35);
const WOOD = solid('wood', '#7a5436');
const GEAR: Record<string, RenderMaterial> = {
  // 荷：籠（食料）・材の束・潮珀
  packFood1: solid('thatch', '#c39a55'), packFood2: solid('thatch', '#c39a55'),
  packTimber1: WOOD, packTimber2: WOOD,
  packAmber1: AMBER, packAmber2: AMBER,
  tool: solid('wood', '#a8825a'),
  spearBack: solid('plain', '#c2c8cc', 0.35), spearHand: solid('plain', '#c2c8cc', 0.35),
  armor: METAL,
  coldwear: solid('fur', '#e2d9c6', 0.95),
  mask: solid('cloth', '#d9a62e'),
  shoes: solid('skin', '#8a4a2a', 0.5),
  gloves: solid('skin', '#26262b', 0.5),
  ornament: { ...solid('plain', '#f0bf4a', 0.3), emissive: '#8a6a18', emissiveStrength: 0.35 },
  relic: { ...solid('crystal', '#d7b4ff', 0.3), emissive: '#9a6be0', emissiveStrength: 1.2 },
  crust: solid('crystal', '#eef3f6', 0.3),
  rubble: solid('stone', '#7b6a57', 0.95),
  // 成り立ちの途中の山の民：形を成さない原型・人型・意識の光
  proto: { ...solid('crystal', '#b9cfd6', 0.4), emissive: '#5f9aa8', emissiveStrength: 0.6 },
  smooth: solid('plain', '#c3c6c4', 0.55),
  spark: AMBER,
};
/** 衣（曝露を防ぐ品。Exposure）は肩からの外套。色は仕立てた種族の形 */
const MANTLES: Record<Species, RenderMaterial> = {
  highlander: solid('cloth', '#8f6f52', 0.95),
  human: solid('cloth', '#31597a', 0.95),
  abyssal: solid('cloth', '#4f6b3c', 0.95),
};

/** 重い荷の線（space/Load の HEAVY_SHARE と同じ値：持てる上限の6割） */
const HEAVY_SHARE = 0.6;

type Pose = [number, number, number, number];
/** 立ち止まっている時の姿勢：前傾(rad)・しゃがみ(0〜1)・腕上げ(rad。負なら右手だけ)・腕の作業の振れ(rad) */
const POSES: Record<Activity, Pose> = {
  idle: [0, 0, 0, 0],
  travel: [0, 0, 0, 0],
  rest: [0, 0, 0, 0],
  funeral: [0, 0, 0, 0],
  eat: [0.15, 0.6, 1.5, 0.35],
  social: [0, 0.4, 0.7, 0.45],
  dig: [0.8, 0.25, 0.9, 0.8],
  gather: [0.6, 0.8, 0.8, 0.35],
  build: [0.2, 0.1, 2.0, 0.7],
  craft: [0.35, 0.5, 1.2, 0.35],
  trade: [0.05, 0, 1.15, 0.18],
  heal: [0.55, 0.65, 1.35, 0.1],
  ail: [0.45, 0.8, 0.25, 0],
  watch: [-0.08, 0, -2.5, 0],
  commune: [-0.2, 0, 2.7, 0.08],
  bond: [0.1, 0.65, 0.3, 0],
  flee: [0.5, 0.05, 2.4, 0.7],
  confront: [0.22, 0.3, 1.45, 0.12],
  trapped: [0.25, 0.85, 0.4, 0],
  rescue: [0.8, 0.45, 1.1, 0.9],
};
/** 歩いていても姿勢を付ける行い */
const MOVING_POSE: ReadonlySet<Activity> = new Set(['flee', 'confront']);
/** 水の中で立ち泳ぎのまま行う（うつ伏せにしない）行い */
const UPRIGHT_IN_WATER: ReadonlySet<Activity> = new Set(['commune', 'bond', 'confront', 'trapped', 'social', 'trade']);

/** 体の倒し方：寝る（仰向け）・泳ぐ・土砂の下（うつ伏せ）・立つ */
export function lieOf(p: PersonInstance): 'supine' | 'swim' | 'buried' | null {
  if (p.genesis === 'prototype') return null;
  if (p.trapped && p.trapped.pinned > 0) return 'buried';
  if (p.swimming && (p.moving || !UPRIGHT_IN_WATER.has(p.activity))) return 'swim';
  if (!p.moving && (p.activity === 'rest' || p.activity === 'funeral')) return 'supine';
  return null;
}

export function poseOf(p: PersonInstance): Pose {
  const still = !p.moving || MOVING_POSE.has(p.activity);
  let [lean, crouch, arm, swing] = still ? POSES[p.activity] : POSES.idle;
  // 閉じ込められた人の選んだ振る舞い：呼ぶ（両腕を上げて振る）・掘る
  if (p.trapped?.mode === 'call') [lean, arm, swing] = [0, 2.8, 0.5];
  else if (p.trapped?.mode === 'dig') [lean, arm, swing] = [0.5, 1.2, 0.9];
  const lie = lieOf(p);
  if (lie === 'swim') return [0, 0, 2.5, 1.0];
  if (lie) return [0, 0, lie === 'buried' ? 2.4 : 0, p.trapped?.mode ? 0.35 : 0];
  // 老い・弱り・重い荷は背が前へ曲がる
  lean += 0.3 * p.elder + 0.2 * p.body.weak + 0.35 * Math.min(1, p.carry.food + p.carry.timber + p.carry.amber);
  return [lean, crouch, arm, swing];
}

export function placePerson(b: Batcher, p: PersonInstance, sizeM: number): void {
  const x = p.x * sizeM;
  const z = p.y * sizeM;
  const k = (0.94 + 0.12 * hash01(0x7a01, p.id)) * p.size;
  // 向きが決まらない人は id で決まった向き
  const yaw = p.heading ?? hash01(0x7a02, p.id) * Math.PI * 2;
  const lie = lieOf(p);
  // 倒した体は足元を軸に回るので、体の中ほどがその人の位置に来るようずらす（仰向けは頭が後ろ、うつ伏せは頭が前）
  const half = lie ? (lie === 'supine' ? 0.5 : -0.5) * PERSON_HEIGHT_M[p.species] * k : 0;
  const thick = (p.species === 'abyssal' ? 0.22 : 0.15) * k;
  // 泳ぐ体は描く海面に半ば出る（水の面は下を透かしにくい。頭の側が上がるので足元は少し下。拡大の中心も海面に置く）
  const ay = lie === 'swim' ? p.seaM - 0.15 : p.z;
  const base: PrimInstance = {
    x: x + Math.cos(yaw) * half, y: lie === 'supine' || lie === 'buried' ? p.z + thick : ay, z: z + Math.sin(yaw) * half,
    yaw, pitch: lie === 'supine' ? Math.PI / 2 : lie === 'buried' ? 0.12 - Math.PI / 2 : lie === 'swim' ? -1.3 : 0,
    sx: k, sy: k, sz: k, ax: x, ay, az: z, ref: `p:${p.id}`, moving: p.moving || lie === 'swim',
    pose: poseOf(p), body: [p.body.mist, p.body.salt, p.body.weak, p.body.wound],
  };
  const add = (part: string, material: RenderMaterial, inst: PrimInstance = base): void =>
    b.add(part, `h:${p.species}.${part}` as Prim, material, 'person', 'person', inst);
  const gear = (part: string): void => add(part, GEAR[part]);

  // 成り立ち（性質定義 9-2）：原型は人の形を成さない淡い塊、人型は顔も髪も衣もない滑らかな形、意識を得ると胸に淡い光
  if (p.genesis === 'prototype') {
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
  // 武具はふだん背に、脅威に向かう時は手に
  const armed = g.weapon && p.activity === 'confront';
  if (g.weapon) gear(armed ? 'spearHand' : 'spearBack');
  if (g.tool && !armed) gear('tool');
  const load = (part: 'packFood' | 'packTimber' | 'packAmber', share: number): void => {
    if (share > 0) gear(`${part}${share >= HEAVY_SHARE ? 2 : 1}`);
  };
  load('packFood', p.carry.food);
  load('packTimber', p.carry.timber);
  load('packAmber', p.carry.amber);
  if (p.pregnant) {
    const skin = PIECES[p.species].find((q) => q.part === (p.species === 'highlander' ? 'cloth' : 'wrap'))!;
    add('belly', skin.material, { ...base, tint: skin.colors[Math.floor(hash01(0x7a20, p.id) * skin.colors.length)] });
  }
  // 塩化が深い人は体に結晶が生える（毒の帯域の最も深い段＝75 以上。Medicine.toxinBand。body の値では 0.15+0.85×2/3）
  if (p.body.salt >= 0.71) gear('crust');
  // 土砂のかぶさり：かぶさった量に応じた土くれ（体の傾きや姿勢は受けない）
  if (p.trapped && p.trapped.pinned > 0) {
    const r = k * (0.55 + 0.45 * p.trapped.pinned);
    add('rubble', GEAR.rubble, { x, y: p.z, z, yaw, pitch: 0, sx: r, sy: r, sz: r, ax: x, ay: p.z, az: z, ref: `p:${p.id}` });
  }
}
