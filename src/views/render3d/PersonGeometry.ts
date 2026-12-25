/**
 * 人の形（docs/3d-graphics-2026-12-25.md）
 *
 * コンセプトアート「三種族のキャラクターデザイン」に合わせたローポリの人（顔は描き込まない）。
 * - 山の民：長身痩躯。生成りの麻布をゆるく重ね、銀灰色の長い髪が後ろへなびく。裸足
 * - 人間（タイダルゾーンの民）：濃い色の防水ベストに麻の肩掛け、帯、脚絆と靴。短い髪
 * - 海の民：低く重い体躯。青灰色の肌、海藻のように編んだ髪、魚油防水革、胸に宿る淡く光る潮珀
 * 荷・道具・武具・身に着けた物は、世界の状態に在る人にだけ足す（engine/render3d/PersonPlan）。座標は m（+x 前・+y 上、足元が原点）。
 * 手足は歩みの位相を持ち、歩いている人だけ描画で振る。腕と手の持ち物は印（MeshBuilder.arm）を付け、姿勢で肩から上げる。
 */

import type * as THREE from 'three';
import type { Species } from '../../models/types';
import { PERSON_HEIGHT_M } from '../../engine/render3d/PlanTypes';
import { MeshBuilder, type Ring, type V3 } from './MeshBuilder';

/** 体の割合（m。高さは PERSON_HEIGHT_M に縮める前の値） */
interface Build {
  hip: number;
  waist: number;
  chest: number;
  shoulder: number;
  neck: number;
  top: number;
  /** 肩幅・胸の厚み・腰幅・脚と腕の太さ・頭の半径 */
  wide: number;
  thick: number;
  hipW: number;
  leg: number;
  arm: number;
  head: number;
}
export const BUILDS: Record<Species, Build> = {
  highlander: { hip: 0.98, waist: 1.12, chest: 1.38, shoulder: 1.56, neck: 1.66, top: 1.9, wide: 0.19, thick: 0.1, hipW: 0.12, leg: 0.05, arm: 0.034, head: 0.095 },
  human: { hip: 0.86, waist: 1.0, chest: 1.24, shoulder: 1.41, neck: 1.48, top: 1.7, wide: 0.22, thick: 0.13, hipW: 0.15, leg: 0.075, arm: 0.05, head: 0.1 },
  abyssal: { hip: 0.72, waist: 0.88, chest: 1.12, shoulder: 1.31, neck: 1.37, top: 1.6, wide: 0.32, thick: 0.2, hipW: 0.21, leg: 0.11, arm: 0.085, head: 0.115 },
};

export function personGeometry(sp: Species, part: string, hi: boolean): THREE.BufferGeometry {
  const b = new MeshBuilder(hi);
  const m = BUILDS[sp];
  const zArm = m.wide + m.arm * 0.7;
  const zLeg = m.hipW * 0.6;
  const seg = b.seg(8, 5);
  const headC: V3 = [0.015, m.top - m.head * 1.15, 0];
  switch (part) {
    case 'skin': {
      // 頭：額から顎へ細る面（顔は描かない）
      b.loft([{ c: [0, m.shoulder, 0], a: m.head * 0.55, shade: 0.75 }, { c: [0.008, m.neck + 0.02, 0], a: m.head * 0.5, shade: 0.8 }], b.seg(6, 4));
      b.loft(
        [
          { c: [headC[0] + 0.02, headC[1] - m.head * 1.05, 0], a: m.head * 0.45, b: m.head * 0.5, shade: 0.85 },
          { c: [headC[0] + 0.012, headC[1] - m.head * 0.55, 0], a: m.head * 0.74, b: m.head * 0.86 },
          { c: [headC[0], headC[1] + m.head * 0.25, 0], a: m.head * 0.86, b: m.head * 0.98 },
          { c: [headC[0] - 0.01, headC[1] + m.head * 0.95, 0], a: m.head * 0.5, b: m.head * 0.6 },
        ],
        seg
      );
      if (hi) b.box([headC[0] + m.head * 0.95, headC[1] - m.head * 0.12, 0], [m.head * 0.3, m.head * 0.5, m.head * 0.2], 0, 0, 0.5);
      // 腕（袖から先）と手
      for (const z of [1, -1]) {
        b.gait = -z;
        b.arm = 1;
        const sh: V3 = [0, m.shoulder - 0.05, z * m.wide];
        const el: V3 = [-0.015, m.chest - 0.14, z * zArm * 1.06];
        const ha: V3 = [0.06, m.hip - 0.03, z * zArm * 1.04];
        b.loft([{ c: sh, a: m.arm * 1.25 }, { c: el, a: m.arm }, { c: ha, a: m.arm * 0.72, shade: 0.9 }], b.seg(6, 4));
        b.blob([ha[0] + 0.012, ha[1] - 0.045, ha[2]], [m.arm * 0.95, 0.065, m.arm * 0.65], 0.1, 2, 0);
        b.arm = 0;
      }
      if (sp !== 'human') legs(b, m, zLeg, sp === 'highlander' ? 1 : 1.05, true);
      b.gait = 0;
      return b.build();
    }
    case 'cloth':
      if (sp === 'highlander') {
        // 生麻の長衣：裾は不揃いに広がる
        robe(b, [[m.shoulder - 0.02, m.wide * 0.86, m.thick * 0.95], [m.chest, m.wide * 0.88, m.thick * 1.12], [m.waist, m.wide * 0.74, m.thick * 1.02], [m.hip - 0.1, m.wide * 0.98, m.thick * 1.45], [0.6, m.wide * 1.12, m.thick * 1.85]], seg, 0.13);
      } else if (sp === 'human') {
        // 麻の肩掛けと上衣の裾・袖
        robe(b, [[m.waist - 0.02, m.hipW * 1.08, m.thick * 1.02], [m.hip - 0.12, m.hipW * 1.28, m.thick * 1.3], [0.58, m.hipW * 1.38, m.thick * 1.42]], seg, 0.04);
        b.loft([{ c: [0.0, m.shoulder + 0.035, 0], a: m.wide * 0.55, b: m.thick * 0.95, shade: 0.8 }, { c: [0.005, m.shoulder - 0.02, 0], a: m.wide * 1.08, b: m.thick * 1.18 }, { c: [0.012, m.shoulder - 0.12, 0], a: m.wide * 1.13, b: m.thick * 1.28, shade: 0.9 }], seg);
        for (const z of [1, -1]) {
          b.gait = -z;
          b.arm = 1;
          b.loft([{ c: [0, m.shoulder - 0.03, z * m.wide * 0.98], a: m.arm * 1.7 }, { c: [-0.01, m.chest - 0.08, z * zArm * 1.04], a: m.arm * 1.5, shade: 0.85 }], b.seg(6, 4));
        }
        b.arm = 0;
        b.gait = 0;
      } else {
        // 海藻色の腰布
        robe(b, [[m.waist, m.hipW * 1.12, m.thick * 0.95], [m.hip - 0.06, m.hipW * 1.3, m.thick * 1.2], [0.42, m.hipW * 1.25, m.thick * 1.28]], seg, 0.14);
      }
      return b.build();
    case 'wrap':
      if (sp === 'highlander') {
        // 重ねた肩布（粗い毛羽の縁）
        robe(b, [[m.neck + 0.03, m.head * 0.95, m.head * 0.95], [m.shoulder + 0.02, m.wide * 0.8, m.thick * 1.15], [m.chest + 0.02, m.wide * 1.3, m.thick * 1.7], [m.waist + 0.08, m.wide * 1.25, m.thick * 1.75]], seg, 0.12);
      } else if (sp === 'human') {
        // 濃い防水ベストと立ち襟・帯
        b.loft([{ c: [0, m.waist - 0.06, 0], a: m.hipW * 1.18, b: m.thick * 1.05, shade: 0.8 }, { c: [0, m.waist + 0.04, 0], a: m.hipW * 1.1, b: m.thick * 0.98 }, { c: [0.01, m.chest, 0], a: m.wide * 0.98, b: m.thick * 1.12 }, { c: [0, m.shoulder - 0.03, 0], a: m.wide * 0.86, b: m.thick * 0.95 }], seg);
        b.loft([{ c: [0, m.shoulder, 0], a: m.head * 0.85, shade: 0.8 }, { c: [-0.005, m.neck + 0.055, 0], a: m.head * 0.98 }], seg);
      } else {
        // 魚油防水革の胸当て・肩帯・腰縄
        b.loft([{ c: [0, m.waist - 0.04, 0], a: m.hipW * 1.2, b: m.thick * 1.02, shade: 0.8 }, { c: [0, m.waist + 0.06, 0], a: m.hipW * 1.22, b: m.thick * 1.02 }, { c: [0.012, m.chest - 0.02, 0], a: m.wide * 0.9, b: m.thick * 1.12 }, { c: [0.0, m.chest + 0.08, 0], a: m.wide * 0.82, b: m.thick * 1.0 }], seg);
        for (const z of [1, -1]) {
          b.gait = -z;
          b.arm = 1;
          b.loft([{ c: [0.01, m.waist - 0.02, z * zArm * 1.06], a: m.arm * 1.08 }, { c: [0.045, m.hip + 0.03, z * zArm * 1.05], a: m.arm * 1.0, shade: 0.85 }], b.seg(6, 4));
        }
        b.arm = 0;
        b.gait = 0;
      }
      return b.build();
    case 'torso':
      // 海の民の肌の上体（革の上に見える肩と胸）
      b.loft([{ c: [0, m.waist, 0], a: m.hipW * 1.05, b: m.thick * 0.9, shade: 0.8 }, { c: [0.01, m.chest, 0], a: m.wide * 0.96, b: m.thick * 1.05 }, { c: [0, m.shoulder - 0.02, 0], a: m.wide * 0.98, b: m.thick * 0.88 }, { c: [0, m.shoulder + 0.05, 0], a: m.head * 0.75, b: m.head * 0.75, shade: 0.9 }], seg);
      for (const z of [1, -1]) b.blob([0, m.shoulder - 0.07, z * m.wide * 1.02], [0.105, 0.115, 0.1], 0.06, 4, b.seg(1, 0), 0.8);
      return b.build();
    case 'legs':
      legs(b, m, zLeg, 1.05, false);
      return b.build();
    case 'boot':
      for (const z of [1, -1]) {
        b.gait = z;
        b.loft([{ c: [-0.005, 0.24, z * zLeg], a: m.leg * 0.98 }, { c: [-0.005, 0.06, z * zLeg], a: m.leg * 0.8, shade: 0.85 }], b.seg(6, 4));
        b.box([0.035, 0.04, z * zLeg], [0.24, 0.08, 0.1], 0, 0, 0.8);
      }
      return b.build();
    case 'hair':
      hair(b, sp, m, headC);
      return b.build();
    case 'amber':
      // 胸に宿る潮珀
      for (const [y, z, k] of [[0, 0, 1], [0.07, 0.1, 0.62], [0.07, -0.1, 0.62], [-0.09, 0.12, 0.5], [-0.09, -0.12, 0.5]] as const) b.crystal([m.thick * 1.08 + 0.01, m.chest + y - 0.05 * k, z], [0.12, 1, 0], 0.13 * k, 0.026 * k);
      return b.build();
  }
  if (extraPart(b, m, part)) return b.build();
  b.blob([0, PERSON_HEIGHT_M[sp] / 2, 0], [0.2, 0.8, 0.2]);
  return b.build();
}

/** 荷・持ち物・身に着けた物・成り立ちの途中の形。組めたら true */
function extraPart(b: MeshBuilder, m: Build, part: string): boolean {
  const zArm = m.wide + m.arm * 0.7;
  const zLeg = m.hipW * 0.6;
  const seg = b.seg(7, 5);
  const back = -m.thick * 1.5;
  /** 手の位置（z = 1 右・−1 左） */
  const hand = (z: number): V3 => [0.07, m.hip - 0.08, z * zArm * 1.05];
  /** 腕と一緒に振れる・上がる部品 */
  const onArm = (z: number, draw: () => void): void => {
    b.gait = -z;
    b.arm = 1;
    draw();
    b.arm = 0;
    b.gait = 0;
  };
  const size = part.endsWith('2') ? 1.4 : 1;
  switch (part.replace(/[12]$/, '')) {
    case 'packFood': {
      // 背負い籠（口に獲れた物が盛り上がる）
      const r = 0.15 * size;
      const x = back - r * 0.7;
      b.loft([{ c: [x + 0.04, m.waist, 0], a: r * 0.7, shade: 0.7 }, { c: [x, m.shoulder, 0], a: r }, { c: [x, m.shoulder + 0.03, 0], a: r * 1.08, shade: 1.15 }], seg);
      b.blob([x, m.shoulder + 0.04, 0], [r * 0.85, r * 0.55 * size, r * 0.85], 0.3, 11, 0);
      return true;
    }
    case 'packTimber': {
      // 肩の上に横たえた材の束
      const n = size > 1 ? 5 : 3;
      for (let i = 0; i < n; i++) {
        const x = back - 0.02 - 0.09 * (i % 2);
        const y = m.shoulder - 0.08 + 0.085 * i;
        b.limb([x, y, -0.45 * size], [x, y + 0.03, 0.45 * size], 0.055, 0.05, b.seg(6, 4));
      }
      return true;
    }
    case 'packAmber': {
      // 掘った潮珀の塊
      const x = back - 0.08 * size;
      b.blob([x, m.chest - 0.06, 0], [0.09 * size, 0.1 * size, 0.12 * size], 0.35, 7, 0);
      for (const [y, z] of [[0.05, 0], [-0.02, 0.09], [-0.02, -0.09], [0.1, 0.05]] as const) b.crystal([x, m.chest + y * size, z * size], [-0.35, 1, z * 3], 0.17 * size, 0.035 * size);
      return true;
    }
    case 'tool':
      // 手に持つ鍬・つるはしの形の道具
      onArm(1, () => {
        const h = hand(1);
        b.limb([h[0] - 0.08, h[1] - 0.12, h[2] + 0.02], [h[0] + 0.32, h[1] + 0.42, h[2] + 0.02], 0.02, 0.018, 4);
        b.box([h[0] + 0.34, h[1] + 0.4, h[2] + 0.02], [0.3, 0.07, 0.05], 0, -0.9, 0.6);
      });
      return true;
    case 'spearHand':
      onArm(1, () => {
        const h = hand(1);
        b.limb([h[0] - 0.05, h[1] - 0.7, h[2]], [h[0] + 0.02, h[1] + 0.9, h[2]], 0.02, 0.018, 4);
        b.crystal([h[0] + 0.02, h[1] + 0.9, h[2]], [0.05, 1, 0], 0.3, 0.05);
      });
      return true;
    case 'spearBack': {
      const x = back - 0.03;
      b.limb([x, m.hip - 0.25, m.wide * 0.9], [x, m.top + 0.2, -m.wide * 0.8], 0.02, 0.018, 4);
      b.crystal([x, m.top + 0.2, -m.wide * 0.8], [0, 0.85, -0.5], 0.26, 0.048);
      return true;
    }
    case 'armor':
      // 胸当てと肩当て
      b.loft([{ c: [0, m.waist, 0], a: m.wide * 0.85, b: m.thick * 1.35, shade: 0.75 }, { c: [0.01, m.chest, 0], a: m.wide * 1.08, b: m.thick * 1.55 }, { c: [0, m.shoulder - 0.04, 0], a: m.wide * 0.98, b: m.thick * 1.25 }], seg);
      for (const z of [1, -1]) b.blob([0, m.shoulder + 0.01, z * m.wide * 1.12], [0.12, 0.08, 0.11], 0, 0, 0);
      return true;
    case 'coldwear':
      // 厚い毛皮の襟と頭巾
      b.loft([{ c: [-0.02, m.shoulder - 0.1, 0], a: m.wide * 1.2, b: m.thick * 1.6, shade: 0.8 }, { c: [-0.02, m.shoulder + 0.05, 0], a: m.wide * 0.85, b: m.thick * 1.25 }, { c: [-0.02, m.neck + 0.05, 0], a: m.head * 1.15 }], seg);
      b.blob([-m.head * 0.45, m.top - m.head * 0.8, 0], [m.head * 1.15, m.head * 1.25, m.head * 1.25], 0.18, 5, 0);
      return true;
    case 'mask': {
      // 濁りと霧の毒を防ぐ覆面と濾し筒
      const y = m.top - m.head * 1.6;
      b.box([m.head * 0.85, y, 0], [m.head * 0.6, m.head * 0.85, m.head * 1.5], 0, 0, 0.85);
      b.limb([m.head, y - 0.01, 0], [m.head * 1.75, y - 0.04, 0], m.head * 0.38, m.head * 0.34, b.seg(6, 4));
      return true;
    }
    case 'shoes':
      for (const z of [1, -1]) {
        b.gait = z;
        b.box([0.05, 0.05, z * zLeg], [0.28, 0.11, Math.max(0.12, m.leg * 1.9)], 0, 0, 0.8);
        b.loft([{ c: [0, 0.2, z * zLeg], a: m.leg * 1.05 }, { c: [0, 0.07, z * zLeg], a: m.leg * 0.95, shade: 0.8 }], b.seg(6, 4));
      }
      b.gait = 0;
      return true;
    case 'gloves':
      for (const z of [1, -1]) onArm(z, () => {
        const h: V3 = [0.072, m.hip - 0.075, z * zArm * 1.04];
        b.blob(h, [m.arm * 1.35, 0.085, m.arm * 1.05], 0, 0, 0);
        b.limb([0.055, m.hip + 0.07, h[2]], [0.065, m.hip - 0.02, h[2]], m.arm * 1.15, m.arm * 0.95, b.seg(5, 4));
      });
      return true;
    case 'ornament': {
      // 首飾りと額の輪（光る粒）
      const n = b.seg(9, 5);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        b.blob([Math.cos(a) * m.thick * 1.45, m.shoulder - 0.03 - 0.06 * Math.max(0, Math.cos(a)), Math.sin(a) * m.wide * 0.75], [0.028, 0.028, 0.028], 0, 0, 0);
        b.blob([0.01 + Math.cos(a) * m.head * 1.05, m.top - m.head * 0.6, Math.sin(a) * m.head * 1.1], [0.022, 0.022, 0.022], 0, 0, 0);
      }
      return true;
    }
    case 'mantle':
      // 肩から膝裏へ垂れる外套（背の側）
      for (const z of [1, -1]) b.quad([back * 0.75, m.shoulder + 0.03, 0], [-m.thick, m.shoulder, z * m.wide * 1.15], [back - 0.12, 0.45, z * m.wide * 1.35], [back - 0.17, 0.5, 0], 1, 0.9, 0.7, 0.8);
      return true;
    case 'relic':
      onArm(-1, () => {
        const h = hand(-1);
        b.blob([h[0] + 0.04, h[1] - 0.02, h[2]], [0.07, 0.07, 0.07], 0.2, 9, 0);
        b.crystal([h[0] + 0.04, h[1] - 0.02, h[2]], [0.2, 1, 0], 0.18, 0.04);
      });
      return true;
    case 'belly':
      b.blob([m.thick * 0.85, m.waist + 0.01, 0], [m.thick * 1.05, 0.17, m.hipW * 1.05], 0, 0, b.seg(1, 0), 0.85);
      return true;
    case 'crust':
      // 肩・背・頭に生えた塩の結晶
      for (const [x, y, z, len] of [
        [-0.04, m.shoulder, m.wide, 0.22], [0, m.shoulder + 0.02, -m.wide * 0.9, 0.17], [-m.thick * 1.3, m.chest, 0.05, 0.19], [-m.head, m.top - m.head, -0.04, 0.13],
        [-m.thick, m.waist, -m.wide * 0.6, 0.14], [m.thick * 0.6, m.chest + 0.05, m.wide * 0.6, 0.1], [0.02, m.hip * 0.54, zLeg + m.leg, 0.12],
      ] as const) b.crystal([x, y, z], [x * 2 - 0.05, 0.7, z * 1.5], len, len * 0.22);
      return true;
    case 'rubble':
      // 体にかぶさる土くれと石
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4;
        const d = 0.08 + 0.07 * i;
        const r = 0.3 - 0.017 * i;
        b.blob([Math.cos(a) * d, r * 0.45, Math.sin(a) * d], [r, r * 0.7, r], 0.35, 20 + i, 0);
      }
      return true;
    case 'proto':
      // 霧と潮珀の原型：人の形を成さない淡い塊
      b.blob([0, 0.42, 0], [0.34, 0.42, 0.32], 0.28, 3, b.seg(1, 0), 0.75);
      b.blob([0.08, 0.82, 0.05], [0.19, 0.22, 0.18], 0.3, 4, 0, 0.8);
      for (const [x, z] of [[0.3, 0.18], [-0.22, -0.26], [-0.05, 0.34]] as const) b.blob([x, 0.14, z], [0.13, 0.13, 0.13], 0.3, 6, 0);
      return true;
    case 'smooth': {
      // 人型：顔も髪も衣もない滑らかな形
      const headY = m.top - m.head * 1.15;
      b.blob([0.015, headY, 0], [m.head * 0.95, m.head * 1.15, m.head * 0.95], 0, 0, b.seg(1, 0), 0.85);
      b.loft([{ c: [0, m.hip - 0.05, 0], a: m.hipW * 0.85, b: m.thick * 0.85 }, { c: [0, m.waist, 0], a: m.hipW * 0.75, b: m.thick * 0.75 }, { c: [0.01, m.chest, 0], a: m.wide * 0.9, b: m.thick }, { c: [0, m.shoulder, 0], a: m.wide * 0.85, b: m.thick * 0.7 }, { c: [0, m.neck + 0.03, 0], a: m.head * 0.45 }], seg);
      for (const z of [1, -1]) onArm(z, () => b.loft([{ c: [0, m.shoulder - 0.04, z * m.wide], a: m.arm * 1.3 }, { c: [-0.01, m.chest - 0.14, z * zArm * 1.06], a: m.arm }, { c: [0.06, m.hip - 0.08, z * zArm * 1.04], a: m.arm * 0.7 }], b.seg(6, 4)));
      legs(b, m, zLeg, 1.1, true);
      return true;
    }
    case 'spark':
      // 得たばかりの意識：胸の淡い光
      b.blob([m.thick * 1.02, m.chest, 0], [0.05, 0.08, 0.08], 0, 0, b.seg(1, 0), 1);
      return true;
  }
  return false;
}

/** 脚（bare なら足先まで） */
function legs(b: MeshBuilder, m: Build, zLeg: number, k: number, bare: boolean): void {
  for (const z of [1, -1]) {
    b.gait = z;
    const r = m.leg * k;
    const rings: Ring[] = [
      { c: [0, m.hip, z * zLeg * 0.9], a: r * 1.25, shade: 0.7 },
      { c: [0.018, m.hip * 0.54, z * zLeg], a: r * 0.92 },
      { c: [-0.012, m.hip * 0.3, z * zLeg], a: r * 0.88 },
      { c: [0, 0.07, z * zLeg], a: r * 0.55, shade: 0.8 },
    ];
    b.loft(rings, b.seg(6, 4));
    if (bare) b.box([0.045, 0.028, z * zLeg], [0.2, 0.056, r * 1.5], 0, 0, 0.75);
  }
  b.gait = 0;
}

/** 布：高さ・横・前後の半径の輪をつなぎ、いちばん下の縁を不揃いにする */
function robe(b: MeshBuilder, rows: readonly (readonly [number, number, number])[], seg: number, ragged: number): void {
  const n = rows.length;
  const ring = (i: number): V3[] => {
    const [y, w, t] = rows[i];
    return Array.from({ length: seg * 2 }, (_, k) => {
      const a = (k / (seg * 2)) * Math.PI * 2;
      const fold = i >= n - 2 ? 1 + (k % 2 ? -0.09 : 0.05) * (i === n - 1 ? 1 : 0.5) : 1;
      const cut = i === n - 1 ? ragged * ((k * 37) % 11) / 11 : 0;
      return [Math.cos(a) * t * fold, y + cut, Math.sin(a) * w * fold] as V3;
    });
  };
  const low = rows[n - 1][0];
  const high = rows[0][0];
  b.swayAt = (p) => 0.3 * Math.max(0, 1 - (p[1] - low) / (high - low)) ** 2;
  for (let i = 0; i + 1 < n; i++) {
    const a = ring(i);
    const c = ring(i + 1);
    for (let k = 0; k < a.length; k++) {
      const j = (k + 1) % a.length;
      const s = k % 2 ? 0.86 : 1;
      b.quad(a[k], a[j], c[j], c[k], s, s, s * 0.92, s * 0.92);
    }
  }
  b.swayAt = null;
}

function hair(b: MeshBuilder, sp: Species, m: Build, c: V3): void {
  const r = m.head;
  // 頭を覆う髪
  b.loft([{ c: [c[0] - r * 0.55, c[1] - r * 0.35, 0], a: r * 0.72, b: r * 0.5, shade: 0.8 }, { c: [c[0] - r * 0.22, c[1] + r * 0.45, 0], a: r * 0.98, b: r * 0.95 }, { c: [c[0] - r * 0.05, c[1] + r * 1.12, 0], a: r * 0.55, b: r * 0.68, shade: 1.1 }], b.seg(8, 5));
  if (sp === 'human') return;
  const long = sp === 'highlander';
  const n = b.seg(long ? 13 : 12, 5);
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1) - 0.5) * Math.PI * (long ? 1.15 : 1.5);
    const from: V3 = [c[0] - Math.cos(a) * r * 0.75, c[1] + r * (0.45 - 0.2 * (i % 2)), Math.sin(a) * r * 0.9];
    if (long) b.blade(from, [-1, -0.45 - 0.25 * (i % 3), Math.sin(a) * 0.45], 0.34 + 0.07 * (i % 3), 0.085, [0, 0.8, Math.cos(a)], 0.35, b.seg(4, 2), 0.8);
    else {
      // 海藻のように編んだ太い房
      const l = 0.3 + 0.05 * (i % 3);
      b.sway = 0.12;
      b.loft([{ c: from, a: 0.024 }, { c: [from[0] - 0.05, from[1] - l * 0.45, from[2] * 1.3], a: 0.028, shade: 0.85 }, { c: [from[0] - 0.045, from[1] - l, from[2] * 1.4], a: 0.012, shade: 0.7 }], b.seg(5, 3));
      b.sway = 0;
    }
  }
}
