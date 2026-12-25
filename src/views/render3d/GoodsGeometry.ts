/**
 * 地面に置かれた物の形（docs/3d-graphics-2026-12-25.md）：食料の蓄え（籠と壺）・落ちた荷・獣の体・建築中の現場・置かれた物・塩化礎石・大結晶・骨。
 * どれも世界の状態に在る物だけ（engine/render3d/Scene3D の goodsOf）。座標は m（足元の中心が原点）。
 */

import type * as THREE from 'three';
import { jitter, MeshBuilder, type Lod } from './MeshBuilder';

const TAU = Math.PI * 2;

export function goodsGeometry(kind: string, lod: Lod): THREE.BufferGeometry {
  const b = new MeshBuilder(lod);
  const seg = b.seg(9, 5);
  switch (kind) {
    case 'basket':
      for (const [x, z, r] of [[0, 0, 0.42], [0.75, 0.35, 0.34], [-0.25, 0.8, 0.3]] as const) {
        b.loft([{ c: [x, 0, z], a: r * 0.7, shade: 0.6 }, { c: [x, r * 0.8, z], a: r, shade: 0.9 }, { c: [x, r * 1.25, z], a: r * 0.92 }, { c: [x, r * 1.1, z], a: r * 0.75, shade: 0.45 }], seg);
        b.blob([x, r * 1.15, z], [r * 0.72, r * 0.28, r * 0.72], 0.25, 3, b.pick(3, 2, 0));
      }
      break;
    case 'jar':
      for (const [x, z, k] of [[-0.8, 0.1, 1], [-0.65, -0.6, 0.8], [0.15, -0.8, 0.9]] as const)
        b.loft([{ c: [x, 0, z], a: 0.16 * k, shade: 0.6 }, { c: [x, 0.28 * k, z], a: 0.29 * k, shade: 0.9 }, { c: [x, 0.52 * k, z], a: 0.22 * k }, { c: [x, 0.6 * k, z], a: 0.12 * k, shade: 0.85 }, { c: [x, 0.68 * k, z], a: 0.16 * k }], seg);
      break;
    case 'bundle':
      b.blob([0, 0.2, 0], [0.36, 0.24, 0.28], 0.18, 5);
      b.blob([0.02, 0.46, 0.02], [0.1, 0.1, 0.09], 0.2, 6, b.pick(3, 2, 0));
      b.blob([0.42, 0.12, 0.26], [0.18, 0.14, 0.16], 0.2, 7, b.pick(3, 2, 0));
      break;
    case 'carcass':
      // 横たわる獣の体
      b.loft([{ c: [-0.75, 0.2, 0], a: 0.14, shade: 0.7 }, { c: [-0.45, 0.26, 0.03], a: 0.3, b: 0.24 }, { c: [0.1, 0.27, 0], a: 0.32, b: 0.26 }, { c: [0.45, 0.22, -0.04], a: 0.2, b: 0.19 }, { c: [0.72, 0.12, -0.12], a: 0.12, shade: 0.85 }, { c: [0.98, 0.07, -0.2], a: 0.06, shade: 0.8 }], b.seg(8, 5));
      for (const x of [-0.5, -0.32, 0.3, 0.44]) b.limb([x, 0.16, 0.2], [x + 0.12, 0.05, 0.85], 0.06, 0.03);
      break;
    case 'frame':
      // 建築中の現場：四隅の柱と渡した梁、縄張りの杭
      for (const x of [-2.2, 2.2]) for (const z of [-1.8, 1.8]) b.limb([x, -0.3, z], [x, 2.6 - (x > 0 && z > 0 ? 1.1 : 0), z], 0.12, 0.1);
      b.box([0, 2.55, -1.8], [4.9, 0.18, 0.18]);
      b.box([-2.2, 2.5, 0], [0.18, 0.18, 4]);
      b.box([0, 0.22, 0], [4.6, 0.12, 3.8]);
      b.limb([-2.2, 1.3, -1.8], [-0.7, 2.5, -1.8], 0.07, 0.07, 4);
      break;
    case 'lumber':
      for (let i = 0; i < 6; i++) b.limb([-1.6 + 0.1 * jitter(3, i), 0.16 + (i > 3 ? 0.27 : 0), 2.8 + (i % 4) * 0.32 + (i > 3 ? 0.16 : 0)], [1.5, 0.16 + (i > 3 ? 0.27 : 0), 2.8 + (i % 4) * 0.32 + (i > 3 ? 0.16 : 0)], 0.15, 0.13, 6);
      break;
    case 'slab':
      // 踏み石：角の取れた平たい石
      b.loft([{ c: [0, -0.35, 0], a: 0.62, shade: 0.6 }, { c: [0, 0.05, 0], a: 0.66, b: 0.56, shade: 0.9 }, { c: [0, 0.09, 0], a: 0.58, b: 0.49 }], b.seg(7, 5));
      break;
    case 'relic':
      b.box([0, 0.12, 0], [0.7, 0.24, 0.5], 0.2, 0, 0.85);
      b.box([0, 0.45, 0], [0.32, 0.44, 0.1], 0.3, 0.08, 0.7);
      break;
    case 'cornerstone':
      // 塩化礎石：塩に還った人の跡。人の丈ほどの塩の柱と、根元の結晶
      b.loft([{ c: [0, -0.1, 0], a: 0.42, shade: 0.6 }, { c: [0, 0.5, 0.02], a: 0.3, shade: 0.85 }, { c: [0.03, 1.15, 0], a: 0.24 }, { c: [0, 1.5, 0], a: 0.13 }, { c: [0.02, 1.72, 0], a: 0.15 }, { c: [0, 1.9, 0], a: 0.05, shade: 1.1 }], b.seg(7, 5));
      for (let i = 0; i < b.seg(7, 3); i++) {
        const a = (i / 7) * TAU;
        b.crystal([Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35], [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5], 0.35 + 0.4 * jitter(9, i), 0.07);
      }
      break;
    case 'great_crystal':
      // 大結晶：海の底から立つ結晶の束（大きさは表現の値）
      b.crystal([0, -2, 0], [0.06, 1, 0.03], 34, 4.2);
      for (let i = 0; i < b.seg(11, 7); i++) {
        const a = (i / 11) * TAU + jitter(4, i);
        const r = 3 + 4 * jitter(5, i);
        b.crystal([Math.cos(a) * r, -1.5, Math.sin(a) * r], [Math.cos(a) * (0.25 + 0.5 * jitter(6, i)), 1, Math.sin(a) * (0.25 + 0.5 * jitter(6, i))], 9 + 13 * jitter(7, i), 1 + 1.3 * jitter(8, i));
      }
      break;
    case 'crystal_base':
      for (let i = 0; i < b.seg(10, 6); i++) {
        const a = (i / 10) * TAU;
        const r = 6 + 4 * jitter(14, i);
        b.blob([Math.cos(a) * r, 0, Math.sin(a) * r], [2.2 + 2 * jitter(15, i), 1.4 + jitter(16, i), 2.2], 0.35, i, b.pick(3, 2, 0));
      }
      break;
    default:
      // 骨
      b.limb([-0.32, 0.05, 0], [0.32, 0.06, 0.04], 0.035, 0.03, 4);
      b.blob([-0.34, 0.06, 0], [0.07, 0.05, 0.07], 0.2, 1, b.pick(3, 2, 0));
      b.blob([0.34, 0.06, 0.04], [0.07, 0.05, 0.07], 0.2, 2, b.pick(3, 2, 0));
      break;
  }
  return b.build();
}
