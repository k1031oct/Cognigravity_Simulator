/**
 * 生き物の形（docs/3d-graphics-2026-12-25.md）
 *
 * 種と部位（data/creatureModels の部位 id）ごとに、体全体の座標で組んだ1つの形を返す。
 * コンセプトアートの「生物_<名前>.jpg」と採取定義の appearance に合わせる。座標は m（+x 前・+y 上・+z 右、足元の中心が原点）。
 * 四つ足は CreatureQuadrupeds、海の生き物は CreatureMarine、草木は Flora に分ける。
 */

import type * as THREE from 'three';
import { creatureModelOf } from '../../data/creatureModels';
import { JELLY_SIZE } from '../../engine/render3d/CreaturePlan';
import { MeshBuilder, type Lod } from './MeshBuilder';
import { quadruped } from './CreatureQuadrupeds';
import { crab, fish, jelly, serpent, shark, turtle } from './CreatureMarine';
import { coral, fern, kelp, mangrove, moss, reed, tideGrass } from './Flora';

export interface Size {
  L: number;
  H: number;
  W: number;
}

export function creatureGeometry(id: string, part: string, lod: Lod): THREE.BufferGeometry {
  const m = creatureModelOf(id);
  const s: Size = m ? { L: m.size.length, H: m.size.height, W: m.size.width } : id === 'memory_jelly' ? JELLY_SIZE : { L: 1, H: 1, W: 1 };
  const b = new MeshBuilder(lod);
  switch (id) {
    case 'white_serow':
    case 'rock_sheep':
    case 'forest_deer':
    case 'salt_goat':
    case 'mist_wolf':
    case 'rock_devourer':
      quadruped(b, id, part, s);
      break;
    case 'mirror_sardine':
    case 'glow_minnow':
    case 'migratory_shoal':
      fish(b, part, s);
      break;
    case 'scissor_shark':
      shark(b, part, s);
      break;
    case 'salt_eel':
    case 'abyss_wyrm':
      serpent(b, id, part, s);
      break;
    case 'shellback_turtle':
      turtle(b, part, s);
      break;
    case 'twobreath_crab':
      crab(b, part, s);
      break;
    case 'memory_jelly':
      jelly(b, part, s);
      break;
    case 'mist_moss':
      moss(b, part, s);
      break;
    case 'shadowless_fern':
      fern(b, part, s);
      break;
    case 'tide_grass':
      tideGrass(b, part, s);
      break;
    case 'blackwood_tree':
      mangrove(b, part, s);
      break;
    case 'saltflower_reed':
      reed(b, part, s);
      break;
    case 'lantern_kelp':
      kelp(b, part, s);
      break;
    case 'salt_coral':
      coral(b, part, s);
      break;
  }
  // 定義にない部位でも空の形を返さない（描画の束が作れるように小さな塊を置く）
  if (b.count() === 0) b.blob([0, s.H / 2, 0], [s.L / 4, s.H / 4, s.W / 4]);
  return b.build(s.L, s.H, s.W);
}
