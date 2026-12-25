/**
 * 人の組み立て：3種族の体・布・髪などの部品と色。
 * 色はコンセプトアート（三種族のキャラクターデザイン）の範囲で、id のハッシュで一人ずつ少し変える（社会の状態は表さない）。
 */

import type { PersonInstance } from './Scene3D';
import { RENDER_MATERIALS, type RenderMaterial, type SurfaceKind } from '../../data/partMaterials';
import type { Species } from '../../models/types';
import { hash01, type Batcher, type Prim, type PrimInstance } from './PlanTypes';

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

/** 股の高さ（m。形は PersonGeometry の BUILDS） */
const LEG_M: Record<Species, number> = { highlander: 0.98, human: 0.86, abyssal: 0.72 };

export function placePerson(b: Batcher, p: PersonInstance, sizeM: number): void {
  const x = p.x * sizeM;
  const z = p.y * sizeM;
  const k = 0.94 + 0.12 * hash01(0x7a01, p.id);
  // 向きが決まらない人は id で決まった向き
  const yaw = p.heading ?? restYaw(p.id);
  const base: PrimInstance = { x, y: p.z, z, yaw, pitch: 0, sx: k, sy: k, sz: k, ax: x, ay: p.z, az: z, ref: `p:${p.id}`, body: { kind: 'person', leg: LEG_M[p.species], scale: k }, act: p.act };
  PIECES[p.species].forEach((piece, i) => {
    // 肌と上体は同じ色にする
    const slot = piece.part === 'torso' ? 0 : i;
    const tint = piece.colors[Math.floor(hash01(0x7a10 + slot, p.id) * piece.colors.length)];
    b.add(piece.part, `h:${p.species}.${piece.part}` as Prim, piece.material, 'person', 'person', { ...base, tint });
  });
}
