/**
 * 人の形（docs/3d-graphics-2026-12-25.md）
 *
 * コンセプトアート「三種族のキャラクターデザイン」に合わせる。頭・手・足・胸は彫り出し（Sculpt）、布は襞のある面、髪は毛束の帯で作る。
 * - 山の民：長身痩躯。生成りの麻布をゆるく重ね、銀灰色の長い髪が後ろへなびく。目鼻は淡い起伏だけで、裸足
 * - 人間（タイダルゾーンの民）：濃い色の防水ベストに麻の肩掛け、帯、脚絆と靴。短い髪
 * - 海の民：低く重い体躯。青灰色の肌、海藻のように編んだ髪、魚油防水革、胸に宿る淡く光る潮珀
 * 荷・道具・身に着けた物・成り立ちの途中の形は、世界の状態にある人にだけ重ねる（engine/render3d/PersonState）。座標は m（+x 前・+y 上、足元が原点）。
 * 手足は歩みの位相を持ち（脚 ±1・腕 ±2・手に持つ物 ±3）、歩いている人だけ描画で振る。背に負う物は 0.3（曲がらずに胸と一緒に動く）。
 */

import type * as THREE from 'three';
import type { Species } from '../../models/types';
import { cellOf } from './FoliageTexture';
import { jitter, MeshBuilder, mix, type Lod, type V3, wobble } from './MeshBuilder';
import { Sculpt } from './Sculpt';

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
const BUILDS: Record<Species, Build> = {
  highlander: { hip: 0.98, waist: 1.12, chest: 1.38, shoulder: 1.56, neck: 1.66, top: 1.9, wide: 0.19, thick: 0.1, hipW: 0.12, leg: 0.05, arm: 0.034, head: 0.095 },
  human: { hip: 0.86, waist: 1.0, chest: 1.24, shoulder: 1.41, neck: 1.48, top: 1.7, wide: 0.22, thick: 0.13, hipW: 0.15, leg: 0.075, arm: 0.05, head: 0.1 },
  abyssal: { hip: 0.72, waist: 0.88, chest: 1.12, shoulder: 1.31, neck: 1.37, top: 1.6, wide: 0.32, thick: 0.2, hipW: 0.21, leg: 0.11, arm: 0.085, head: 0.115 },
};


/** 関節の位置（Motion の uRig）：股・膝・足首の高さ・脚の開き／肩・肘・首の高さ・肩幅／海の民か・胸の高さ・背の高さ・膝の前後 */
export function personRig(sp: Species): number[] {
  const m = BUILDS[sp];
  return [m.hip, m.hip * 0.54, 0.1, m.hipW * 0.6, m.shoulder - 0.045, m.waist + 0.06, m.neck, m.wide * 0.96, sp === 'abyssal' ? 1 : 0, m.chest, m.top, 0.016];
}

/** 腕の道すじ：肩・肘・手首 */
const armOf = (m: Build, z: 1 | -1): { sh: V3; el: V3; wr: V3 } => ({
  sh: [0, m.shoulder - 0.045, z * m.wide * 0.96],
  el: [-0.025, m.waist + 0.06, z * (m.wide + m.arm * 1.05)],
  wr: [0.05, m.hip - 0.01, z * (m.wide + m.arm * 0.95)],
});

export function personGeometry(sp: Species, part: string, lod: Lod): THREE.BufferGeometry {
  const b = new MeshBuilder(lod);
  const m = BUILDS[sp];
  const zLeg = m.hipW * 0.6;
  const headC: V3 = [0.01, m.top - m.head * 1.15, 0];
  switch (part) {
    case 'skin':
      head(b, sp, m, headC);
      for (const z of [1, -1] as const) {
        const { sh, el, wr } = armOf(m, z);
        b.gait = -2 * z;
        const a = m.arm;
        // 肩・上腕・肘・前腕のふくらみ・手首
        b.loft(
          [
            { c: [sh[0], sh[1] + 0.01, sh[2] - z * a * 0.4], a: a * 1.2, b: a * 1.2 },
            { c: [sh[0] - 0.005, sh[1] - 0.09, sh[2] + z * a * 0.25], a: a * 1.18, b: a * 1.25 },
            { c: [el[0], el[1] + 0.03, el[2]], a: a * 0.86, b: a * 0.92, shade: 0.94 },
            { c: [el[0] + 0.012, el[1] - 0.06, el[2]], a: a * 0.95, b: a * 0.92 },
            { c: [wr[0] - 0.008, wr[1] + 0.05, wr[2]], a: a * 0.6, b: a * 0.66 },
            { c: wr, a: a * 0.52, b: a * 0.6 },
          ],
          b.seg(7, 4)
        );
        hand(b, m, wr, z);
      }
      if (sp !== 'human') {
        legs(b, m, zLeg);
        for (const z of [1, -1] as const) foot(b, m, zLeg, z);
      }
      b.gait = 0;
      break;
    case 'torso':
      torso(b, m);
      break;
    case 'cloth':
      if (sp === 'highlander') {
        // 生麻の長衣：裾は不揃いに裂けて広がる。ゆるい袖
        cloth(b, [[m.shoulder, m.wide * 0.8, m.thick * 0.9], [m.chest, m.wide * 0.9, m.thick * 1.15], [m.waist, m.wide * 0.72, m.thick * 1.02], [m.hip - 0.08, m.wide * 0.94, m.thick * 1.4], [0.72, m.wide * 1.06, m.thick * 1.7], [0.52, m.wide * 1.16, m.thick * 1.95]], { folds: 15, depth: 0.12, ragged: 0.16, seed: 1 });
        sleeves(b, m, 1.75, 2.5, 0.92);
        belt(b, m.waist + 0.005, m.wide * 0.755, m.thick * 1.08, 0.055, 0.7);
      } else if (sp === 'human') {
        // 上衣の裾・肩掛け・まくった袖
        cloth(b, [[m.waist - 0.01, m.hipW * 1.06, m.thick * 1.0], [m.hip - 0.02, m.hipW * 1.2, m.thick * 1.24], [m.hip - 0.12, m.hipW * 1.26, m.thick * 1.42], [0.6, m.hipW * 1.34, m.thick * 1.56]], { folds: 13, depth: 0.09, ragged: 0.03, seed: 2 });
        cloth(b, [[m.shoulder + 0.07, m.head * 0.85, m.head * 0.86], [m.shoulder + 0.035, m.wide * 0.72, m.thick * 0.98], [m.shoulder - 0.03, m.wide * 1.1, m.thick * 1.22], [m.shoulder - 0.12, m.wide * 1.2, m.thick * 1.34], [m.shoulder - 0.2, m.wide * 1.18, m.thick * 1.36]], { folds: 11, depth: 0.09, ragged: 0.07, seed: 3, slant: 0.09 });
        sleeves(b, m, 1.55, 1.5, 0.55);
      } else {
        // 海藻色の腰布：前と後ろに長く垂れる
        cloth(b, [[m.waist - 0.02, m.hipW * 1.12, m.thick * 0.98], [m.hip - 0.05, m.hipW * 1.26, m.thick * 1.18], [0.4, m.hipW * 1.3, m.thick * 1.34]], { folds: 14, depth: 0.1, ragged: 0.2, seed: 4 });
      }
      break;
    case 'wrap':
      if (sp === 'highlander') {
        // 重ねた肩布と首もとのたるみ（毛羽立った縁）
        cloth(b, [[m.shoulder + 0.05, m.wide * 0.42, m.thick * 1.0], [m.shoulder + 0.015, m.wide * 0.86, m.thick * 1.22], [m.chest + 0.04, m.wide * 1.26, m.thick * 1.66], [m.waist + 0.1, m.wide * 1.34, m.thick * 1.86]], { folds: 13, depth: 0.12, ragged: 0.13, seed: 5, slant: 0.1 });
        cloth(b, [[m.neck + 0.05, m.head * 0.78, m.head * 0.82], [m.neck + 0.015, m.head * 1.1, m.head * 1.18], [m.shoulder + 0.03, m.head * 1.32, m.head * 1.3], [m.shoulder - 0.01, m.head * 1.1, m.head * 1.15]], { folds: 7, depth: 0.1, ragged: 0, seed: 6 });
      } else if (sp === 'human') {
        // 濃い防水ベスト・立ち襟・帯。前の合わせと縫い目
        cloth(b, [[m.shoulder + 0.01, m.wide * 0.6, m.thick * 0.86], [m.shoulder - 0.05, m.wide * 0.92, m.thick * 1.02], [m.chest, m.wide * 0.95, m.thick * 1.16], [m.waist + 0.03, m.hipW * 1.12, m.thick * 1.02], [m.waist - 0.09, m.hipW * 1.24, m.thick * 1.12]], { folds: 6, depth: 0.03, ragged: 0, seed: 7, seam: true });
        b.shade = 0.8;
        belt(b, m.waist + 0.0, m.hipW * 1.17, m.thick * 1.08, 0.065, 1);
        belt(b, m.waist - 0.045, m.hipW * 1.2, m.thick * 1.1, 0.035, 0.85);
        b.shade = 1;
      } else {
        // 魚油防水革の胸当て・肩帯・腰縄・腕巻き
        cloth(b, [[m.chest + 0.02, m.wide * 0.88, m.thick * 1.12], [m.waist + 0.08, m.hipW * 1.3, m.thick * 1.1], [m.waist - 0.05, m.hipW * 1.2, m.thick * 1.04]], { folds: 7, depth: 0.03, ragged: 0.0, seed: 8, seam: true });
        for (let i = 0; i < b.pick(3, 3, 1); i++) belt(b, m.waist - 0.03 + i * 0.028, m.hipW * 1.25, m.thick * 1.12, 0.03, 0.8 + 0.1 * i);
        strap(b, m);
        for (const z of [1, -1] as const) {
          const { el, wr } = armOf(m, z);
          b.gait = -2 * z;
          const n = b.pick(6, 4, 2);
          for (let i = 0; i < n; i++) {
            const t = 0.42 + (0.5 * i) / n;
            const c: V3 = [el[0] + (wr[0] - el[0]) * t, el[1] + (wr[1] - el[1]) * t, el[2] + (wr[2] - el[2]) * t];
            b.loft([{ c: [c[0], c[1] + 0.017, c[2]], a: m.arm * (1.02 - 0.35 * t), shade: 0.75 }, { c, a: m.arm * (1.14 - 0.35 * t) }, { c: [c[0], c[1] - 0.017, c[2]], a: m.arm * (1.0 - 0.35 * t), shade: 0.75 }], b.seg(7, 4));
          }
        }
        b.gait = 0;
      }
      break;
    case 'legs':
      legs(b, m, zLeg);
      break;
    case 'boot':
      for (const z of [1, -1] as const) boot(b, m, zLeg, z);
      break;
    case 'hair':
      hair(b, sp, m, headC);
      break;
    case 'amber':
      // 胸に宿る潮珀：皮膚の下から育った結晶の群れ
      for (const [y, z, k] of [[0, 0, 1], [0.055, 0.045, 0.7], [0.03, -0.06, 0.6], [0.075, 0.12, 0.62], [0.07, -0.12, 0.62], [-0.075, 0.1, 0.5], [-0.08, -0.09, 0.5], [-0.02, 0.15, 0.4]] as const)
        for (let i = 0; i < b.pick(3, 1, 1); i++) b.crystal([m.thick * (1.12 - 2.2 * z * z), m.chest + y - 0.05 * k, z + 0.012 * i * (i % 2 ? 1 : -1)], [0.4 + 0.2 * i, 1 - 0.7 * i, z * 2 + 0.5 * (i - 1) * (i ? 1 : 0)], (0.12 - 0.03 * i) * k, (0.022 - 0.004 * i) * k);
      break;
    default:
      if (!extra(b, sp, m, part)) b.blob([0, m.top / 2, 0], [0.2, 0.8, 0.2]);
  }
  return b.build();
}

/** 頭と首：頭蓋・頬・顎・鼻・眉・口・耳。山の民は目鼻を淡く残すだけ */
function head(b: MeshBuilder, sp: Species, m: Build, c: V3): void {
  const r = m.head;
  const broad = sp === 'abyssal' ? 1.12 : sp === 'highlander' ? 0.88 : 1;
  const soft = sp === 'highlander';
  const p = (x: number, y: number, z = 0): V3 => [c[0] + x * r, c[1] + y * r, z * r * broad];
  const s = (x: number, y: number, z: number): V3 => [x * r, y * r, z * r * broad];
  const k = 0.22 * r;
  const sc = new Sculpt(b.pick(76, 34, 15));
  // 首と肩への広がり（下は服の中）
  sc.bone([{ c: [-0.02, m.shoulder - 0.05, 0], a: r * 1.0, b: r * 0.8 }, { c: [-0.012, m.shoulder + 0.02, 0], a: r * 0.62 * broad, b: r * 0.6 }, { c: p(-0.22, -0.62), a: r * 0.5 * broad, b: r * 0.55 }], { k });
  sc.ball(p(-0.12, 0.28), s(1.0, 0.94, 0.8), { k });
  sc.ball(p(0.2, -0.18), s(0.72, 0.86, 0.66), { k: k * 1.4 });
  sc.ball(p(0.36, -0.82), s(0.42, 0.34, 0.42), { k: k * 1.6 });
  if (b.hi) {
    const f = soft ? 0.55 : 1;
    // 頬骨・眉・鼻・口・顎先
    sc.pair((z) => {
      sc.ball(p(0.56, -0.2, z * 0.42), s(0.24, 0.2, 0.24), { k });
      sc.ball(p(0.72, 0.17, z * 0.3), s(0.17, 0.08, 0.28), { k: k * 0.7 });
      sc.ball(p(0.86, 0.02, z * 0.33), s(0.16, 0.11, 0.17), { sign: -1, k: k * 0.7 });
      sc.ball(p(-0.12, -0.06, z * 0.84), s(0.2, 0.26, 0.08), { k: k * 0.25 });
      if (b.near) sc.ball(p(-0.07, -0.05, z * 0.93), s(0.09, 0.14, 0.05), { sign: -1, k: k * 0.15 });
    });
    sc.bone([{ c: p(0.8, 0.12), a: 0.07 * r, b: 0.08 * r }, { c: p(0.9 + 0.08 * f, -0.18), a: (0.1 + 0.03 * broad) * r, b: 0.1 * r }], { k: k * 0.5 });
    if (b.near && !soft) {
      sc.pair((z) => sc.ball(p(0.88, -0.24, z * 0.1), s(0.08, 0.07, 0.09), { k: k * 0.3 }));
      sc.ball(p(0.8, -0.44), s(0.12, 0.06, 0.24), { k: k * 0.3 });
      sc.ball(p(0.78, -0.56), s(0.12, 0.07, 0.2), { k: k * 0.3 });
      sc.ball(p(0.9, -0.495), s(0.13, 0.018, 0.24), { sign: -1, k: k * 0.12 });
    }
    sc.ball(p(0.68, -0.84), s(0.16, 0.14, 0.2), { k });
  }
  b.solid(
    sc.solid({
      paint: (q) => {
        const x = (q[0] - c[0]) / r;
        const y = (q[1] - c[1]) / r;
        // 頬と鼻先に血の気、口は濃く
        const lip = !soft && x > 0.72 && y < -0.38 && y > -0.63 && Math.abs(q[2]) < 0.24 * r ? 0.78 : 1;
        const g = 0.94 + 0.12 * wobble(q[0] * 30, q[1] * 30, q[2] * 30, 3);
        return [g * lip * 1.03, g * lip, g * lip];
      },
    })
  );
  if (!soft && b.hi)
    // 目（白目は淡く、瞳は暗く）
    for (const z of [1, -1]) {
      const e = p(0.72, 0.03, z * 0.33);
      b.tint = [1.15, 1.2, 1.25];
      b.blob(e, [0.1 * r, 0.07 * r, 0.12 * r], 0, 1, b.pick(2, 1, 0), 1);
      b.tint = [0.07, 0.07, 0.08];
      b.blob([e[0] + 0.055 * r, e[1], e[2]], [0.055 * r, 0.06 * r, 0.06 * r], 0, 1, b.pick(2, 1, 0), 1);
      b.tint = [1, 1, 1];
    }
}

/** 手：手のひらと、軽く曲げた指 */
function hand(b: MeshBuilder, m: Build, w: V3, z: 1 | -1): void {
  const k = m.arm / 0.05;
  const g = -2 * z;
  const L = 0.95 + 0.12 * k;
  if (!b.hi) {
    b.blob([w[0] + 0.012, w[1] - 0.08 * L, w[2]], [0.034, 0.085 * L, 0.02 * k], 0.05, 2);
    return;
  }
  const at = (x: number, y: number, s: number): V3 => [w[0] + x * L, w[1] - y * L, w[2] - z * s * L];
  const sc = new Sculpt(b.pick(48, 22, 10));
  const o = { k: 0.012, gait: g };
  sc.bone([{ c: at(0, -0.03, 0), a: m.arm * 0.5, b: m.arm * 0.56 }, { c: at(0.004, 0.02, 0), a: 0.017 * k, b: 0.027 * k }], o);
  sc.ball(at(0.012, 0.058, 0.002), [0.036 * L, 0.042 * L, 0.016 * k], { k: 0.014, gait: g });
  for (let i = 0; i < 4; i++) {
    const x = -0.012 + i * 0.0165;
    const len = [0.052, 0.064, 0.068, 0.058][i];
    const r = 0.0082 * (0.7 + 0.3 * k);
    sc.bone([{ c: at(x, 0.09, 0), a: r * 1.1 }, { c: at(x + 0.004, 0.09 + len * 0.5, 0.005), a: r }, { c: at(x + 0.002, 0.09 + len, 0.018), a: r * 0.8 }], { k: 0.004, gait: g });
  }
  sc.bone([{ c: at(0.03, 0.035, 0.004), a: 0.011 }, { c: at(0.052, 0.066, 0.012), a: 0.0098 }, { c: at(0.054, 0.098, 0.018), a: 0.0075 }], { k: 0.009, gait: g });
  b.solid(sc.solid());
}

/** 裸足：かかと・甲・指 */
function foot(b: MeshBuilder, m: Build, zLeg: number, z: 1 | -1): void {
  const k = m.leg / 0.05;
  const c = z * zLeg;
  if (!b.hi) {
    b.box([0.045, 0.03, c], [0.22, 0.06, m.leg * 1.5]);
    return;
  }
  const wide = 0.03 + 0.012 * k;
  const sc = new Sculpt(b.pick(52, 24, 10));
  const o = { k: 0.02, gait: z };
  sc.bone([{ c: [-0.012, 0.12, c], a: m.leg * 0.56 }, { c: [-0.01, 0.065, c], a: m.leg * 0.6, b: m.leg * 0.75 }], o);
  sc.ball([-0.04, 0.03, c], [0.034, 0.03, wide * 0.75], o);
  sc.bone([{ c: [0.0, 0.05, c], a: wide * 0.8, b: 0.036 }, { c: [0.08, 0.028, c + z * 0.004], a: wide, b: 0.022 }, { c: [0.12, 0.018, c + z * 0.004], a: wide * 0.95, b: 0.016 }], o);
  for (let i = 0; i < 5; i++) sc.bone([{ c: [0.12 - 0.004 * i * i * 0.5, 0.016, c + z * wide * (-0.72 + i * 0.36)], a: 0.009 * (i ? 0.85 : 1.25) }, { c: [0.152 - 0.0035 * i * i, 0.011, c + z * wide * (-0.76 + i * 0.38)], a: 0.0085 * (i ? 0.8 : 1.25) }], { k: 0.005, gait: z });
  b.solid(sc.solid());
}

/** 脚：腿・膝・ふくらはぎ・足首。人間は脚絆を巻く */
function legs(b: MeshBuilder, m: Build, zLeg: number): void {
  const wrapped = m === BUILDS.human;
  for (const z of [1, -1]) {
    b.gait = z;
    const r = m.leg;
    const c = z * zLeg;
    b.loft(
      [
        { c: [0, m.hip + 0.02, c * 0.85], a: r * 1.25, b: r * 1.35, shade: 0.75 },
        { c: [0.012, m.hip * 0.78, c * 0.96], a: r * 1.18, b: r * 1.32 },
        { c: [0.016, m.hip * 0.54, c], a: r * 0.84, b: r * 0.94, shade: 0.94 },
        { c: [-0.008, m.hip * 0.4, c], a: r * 0.84, b: r * 0.98 },
        { c: [-0.014, m.hip * 0.27, c], a: r * 0.72, b: r * 0.8 },
        { c: [-0.012, 0.1, c], a: r * 0.52, b: r * 0.56, shade: 0.88 },
      ],
      b.seg(7, 4)
    );
    if (!wrapped) continue;
    const n = b.pick(11, 7, 0);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const y = m.hip * 0.5 - (m.hip * 0.5 - 0.17) * t;
      const q = r * (1.02 - 0.26 * t * t);
      const lean = 0.012 * (i % 2 ? 1 : -1);
      b.tint = i % 3 ? [1.25, 1.22, 1.15] : [1.05, 1.02, 0.96];
      b.loft([{ c: [-0.002, y + 0.021, c], a: q * 0.96, shade: 0.66 }, { c: [-0.004, y, c + lean], a: q * 1.07 }, { c: [-0.006, y - 0.019, c], a: q * 0.95, shade: 0.66 }], b.seg(8, 4));
    }
    b.tint = [1, 1, 1];
  }
  b.gait = 0;
}

/** 革の靴：つま先の丸み・底・履き口の折り返しと紐 */
function boot(b: MeshBuilder, m: Build, zLeg: number, z: 1 | -1): void {
  const c = z * zLeg;
  b.gait = z;
  if (!b.hi) {
    b.loft([{ c: [0, 0.24, c], a: m.leg }, { c: [0, 0.05, c], a: m.leg * 0.85 }], 4);
    b.box([0.035, 0.04, c], [0.24, 0.08, 0.1]);
  } else {
    const sc = new Sculpt(b.pick(48, 24, 10));
    const o = { k: 0.03, gait: z };
    sc.bone([{ c: [-0.01, 0.235, c], a: 0.058 }, { c: [-0.014, 0.14, c], a: 0.05 }, { c: [-0.006, 0.075, c], a: 0.05, b: 0.058 }], o);
    sc.bone([{ c: [-0.025, 0.05, c], a: 0.042, b: 0.042 }, { c: [0.06, 0.05, c], a: 0.045, b: 0.042 }, { c: [0.12, 0.038, c + z * 0.004], a: 0.046, b: 0.034 }], o);
    b.solid(sc.solid({ bump: (p) => 0.006 * (wobble(p[0] * 26, p[1] * 40, p[2] * 26, 4) - 0.5) }));
    b.shade = 0.6;
    b.loft([{ c: [-0.055, 0.012, c], a: 0.04, b: 0.012 }, { c: [0.03, 0.012, c], a: 0.05, b: 0.013 }, { c: [0.13, 0.012, c + z * 0.004], a: 0.046, b: 0.012 }], 6);
    b.shade = 1.15;
    b.loft([{ c: [-0.01, 0.262, c], a: 0.063 }, { c: [-0.01, 0.245, c], a: 0.07 }, { c: [-0.011, 0.215, c], a: 0.062, shade: 0.7 }], 7);
    b.shade = 0.75;
    for (const y of [0.1, 0.16]) b.loft([{ c: [-0.012, y + 0.008, c], a: 0.054 }, { c: [-0.012, y, c], a: 0.06 }, { c: [-0.012, y - 0.008, c], a: 0.054 }], 7);
    b.shade = 1;
  }
  b.gait = 0;
}

/** 海の民の上体：胸・肩・背・腹の筋肉 */
function torso(b: MeshBuilder, m: Build): void {
  const { wide: w, thick: t } = m;
  if (!b.hi) {
    b.loft([{ c: [0, m.waist, 0], a: m.hipW * 1.05, b: t * 0.9, shade: 0.8 }, { c: [0.01, m.chest, 0], a: w * 0.96, b: t }, { c: [0, m.shoulder, 0], a: w * 0.85, b: t * 0.7 }], 5);
    return;
  }
  const sc = new Sculpt(b.pick(84, 40, 14));
  const k = 0.05;
  sc.bone([{ c: [0, m.waist - 0.08, 0], a: m.hipW * 0.98, b: t * 0.88 }, { c: [0.012, m.waist + 0.04, 0], a: m.hipW * 1.0, b: t * 0.92 }, { c: [0, m.chest, 0], a: w * 0.8, b: t * 0.88 }, { c: [-0.01, m.shoulder - 0.05, 0], a: w * 0.74, b: t * 0.62 }], { k });
  sc.pair((z) => {
    sc.ball([t * 0.5, m.chest + 0.035, z * w * 0.4], [t * 0.48, 0.095, w * 0.44], { k });
    sc.ball([0, m.shoulder - 0.06, z * w * 0.96], [0.098, 0.105, 0.092], { k: 0.04 });
    sc.bone([{ c: [-0.03, m.shoulder + 0.05, z * 0.04], a: 0.05 }, { c: [-0.02, m.shoulder - 0.015, z * w * 0.7], a: 0.055 }], { k });
    sc.ball([-t * 0.45, m.chest - 0.02, z * w * 0.45], [t * 0.5, 0.15, w * 0.42], { k });
  });
  if (b.near) for (let i = 0; i < 3; i++) sc.pair((z) => sc.ball([t * 0.86, m.chest - 0.12 - i * 0.055, z * 0.045], [0.028, 0.026, 0.038], { k: 0.012 }));
  // 潮珀の根もと：皮膚の盛り上がり
  sc.ball([t * 0.92, m.chest + 0.02, 0], [0.035, 0.07, 0.07], { k: 0.04 });
  b.solid(sc.solid({ paint: (p) => { const g = 0.86 + 0.28 * wobble(p[0] * 14, p[1] * 14, p[2] * 14, 6); return [g, g * 1.01, g * 1.02]; } }));
}

interface Drape {
  /** 襞の数・深さ・裾の不揃い（m）・片側の下がり（m）・前の合わせ目 */
  folds: number;
  depth: number;
  ragged: number;
  seed: number;
  slant?: number;
  seam?: boolean;
  /** 前への張り出し（m）を高さから決める */
  front?: (y: number) => number;
}
/** 襞のある布：rows＝高さ・横・前後の半径。下ほど襞が深く、裾は裂けて不揃い */
function cloth(b: MeshBuilder, rows: readonly (readonly [number, number, number])[], d: Drape): void {
  const seg = b.pick(84, 34, 9);
  const sub = b.pick(7, 4, 1);
  const n = (rows.length - 1) * sub;
  const cr = (i: number, q: number, t: number): number => {
    const g = (j: number): number => rows[Math.max(0, Math.min(rows.length - 1, j))][q];
    const [a, c, e, f] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
    return c + 0.5 * t * (e - a + t * (2 * a - 5 * c + 4 * e - f + t * (3 * (c - e) + f - a)));
  };
  const low = rows[rows.length - 1][0];
  const high = rows[0][0];
  const sh: number[][] = [];
  const grid = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / sub;
    const j = Math.min(rows.length - 2, Math.floor(t));
    const [y, w, th] = [0, 1, 2].map((q) => cr(j, q, t - j));
    const down = (high - y) / (high - low);
    sh.push([]);
    return Array.from({ length: seg }, (__, k) => {
      const a = (k / seg) * Math.PI * 2;
      const cx = Math.cos(a);
      const sz = Math.sin(a);
      // 端でつながるように、円の上の点で揺らぎを引く
      const f = d.folds / 6.283;
      const fold = 0.68 * wobble(20 + cx * f * 1.6, 20 + sz * f * 1.6, 5 + y * 1.6, d.seed) + 0.32 * wobble(20 + cx * f * 3.4, 20 + sz * f * 3.4, 5 + y * 3.2, d.seed + 7) - 0.5;
      const wrinkle = b.near ? wobble(9 + cx * 5, 9 + sz * 5, 9 + y * 24, d.seed + 3) - 0.5 : 0;
      const amp = d.depth * (0.6 + 1.9 * down);
      const r = 1 + amp * fold * 2 + 0.018 * wrinkle;
      sh[i].push(Math.max(0.55, Math.min(1.12, 0.96 + fold * 1.15 * Math.min(1, amp * 9) + wrinkle * 0.1 - (d.seam && Math.abs(sz) < 0.05 && cx > 0 ? 0.3 : 0))));
      const cut = i === n ? d.ragged * wobble(9 + cx * 6, 9 + sz * 6, 1, d.seed + 5) ** 1.5 * (0.6 + 0.8 * jitter(d.seed + 6, k)) : 0;
      return [cx * th * r + (d.front ? d.front(y) * Math.max(0, cx) ** 1.2 : 0), y + cut - (d.slant ?? 0) * down * sz, sz * w * r] as V3;
    });
  });
  b.swayAt = (p) => 0.26 * Math.max(0, 1 - (p[1] - low) / (high - low)) ** 2;
  for (let i = 0; i < n; i++)
    for (let k = 0; k < seg; k++) {
      const j = (k + 1) % seg;
      b.quad(grid[i][k], grid[i][j], grid[i + 1][j], grid[i + 1][k], sh[i][k], sh[i][j], sh[i + 1][j], sh[i + 1][k]);
    }
  // 縁のほつれ（糸）
  if (b.near && d.ragged > 0.05)
    for (let i = 0; i < 90; i++) {
      const k = Math.floor(jitter(d.seed + 20, i) * seg);
      const p = grid[n][k];
      const l = 0.02 + 0.05 * jitter(d.seed + 21, i);
      b.tri([p[0], p[1] + 0.004, p[2] - 0.0022], [p[0], p[1] + 0.004, p[2] + 0.0022], [p[0] * 1.02, p[1] - l, p[2] * 1.02 + (jitter(d.seed + 22, i) - 0.5) * 0.02], 0.9);
    }
  b.swayAt = null;
}

/** 袖：肩から、腕の長さの割合 to まで */
function sleeves(b: MeshBuilder, m: Build, r0: number, r1: number, to: number): void {
  for (const z of [1, -1] as const) {
    const { sh, el, wr } = armOf(m, z);
    b.gait = -2 * z;
    const at = (t: number): V3 => (t < 0.5 ? [0, 1, 2].map((i) => sh[i] + (el[i] - sh[i]) * t * 2) : [0, 1, 2].map((i) => el[i] + (wr[i] - el[i]) * (t * 2 - 1))) as unknown as V3;
    const n = b.pick(12, 6, 2);
    const rings = Array.from({ length: n + 1 }, (_, i) => {
      const t = (i / n) * to;
      const pucker = 1 + 0.07 * (wobble(i * 1.7, 3, z + 3, 8) - 0.5) * 2;
      return { c: at(t), a: m.arm * (r0 + (r1 - r0) * (i / n)) * pucker, shade: i === n ? 0.7 : 0.92 + 0.12 * (i % 2) };
    });
    rings[0] = { ...rings[0], c: [rings[0].c[0], rings[0].c[1] + 0.03, rings[0].c[2] - z * m.arm * 0.7] };
    b.loft(rings, b.seg(8, 4));
  }
  b.gait = 0;
}

/** 帯：体に巻いた布や縄 */
function belt(b: MeshBuilder, y: number, w: number, t: number, h: number, shade: number): void {
  const seg = b.pick(48, 24, 8);
  const p = (k: number, dy: number, out: number): V3 => {
    const a = (k / seg) * Math.PI * 2;
    return [Math.cos(a) * (t + out), y + dy + 0.006 * Math.sin(a * 2 + 1), Math.sin(a) * (w + out)];
  };
  const prof: [number, number, number][] = [[0.5, -0.004, 0.6], [0.38, 0.008, 1], [0, 0.012, 1.05], [-0.38, 0.008, 0.95], [-0.5, -0.004, 0.55]];
  for (let k = 0; k < seg; k++)
    for (let i = 0; i + 1 < prof.length; i++) {
      const [a, c] = [prof[i], prof[i + 1]];
      b.quad(p(k, a[0] * h, a[1]), p(k + 1, a[0] * h, a[1]), p(k + 1, c[0] * h, c[1]), p(k, c[0] * h, c[1]), a[2] * shade, a[2] * shade, c[2] * shade, c[2] * shade);
    }
}

/** 肩から斜めにかける革帯 */
function strap(b: MeshBuilder, m: Build): void {
  const n = b.pick(26, 14, 5);
  const pt = (t: number, off: number): V3 => {
    const a = t * Math.PI * 2;
    const y = m.chest + 0.06 + Math.cos(a) * 0.17 + off;
    const z = Math.cos(a) * m.wide * 0.5 + 0.02;
    const x = Math.sin(a) * m.thick * 1.14 + 0.02;
    return [x, y, z];
  };
  for (let i = 0; i < n; i++) b.quad(pt(i / n, 0.032), pt((i + 1) / n, 0.032), pt((i + 1) / n, -0.032), pt(i / n, -0.032), 0.8, 0.8, 0.95, 0.95);
}

function hair(b: MeshBuilder, sp: Species, m: Build, c: V3): void {
  const r = m.head;
  const broad = sp === 'abyssal' ? 1.12 : sp === 'highlander' ? 0.88 : 1;
  // 頭を覆う地の髪（額の生え際と、耳の上を開ける）
  if (b.hi) {
    const sc = new Sculpt(b.pick(40, 22, 10));
    sc.ball([c[0] - 0.17 * r, c[1] + 0.33 * r, 0], [1.02 * r, 0.98 * r, 0.86 * r * broad], { k: 0.1 * r });
    sc.ball([c[0] - 0.42 * r, c[1] - 0.2 * r, 0], [0.7 * r, 0.62 * r, 0.7 * r * broad], { k: 0.2 * r });
    sc.ball([c[0] + 0.86 * r, c[1] - 0.12 * r, 0], [0.62 * r, 0.74 * r, 0.95 * r], { sign: -1, k: 0.12 * r });
    b.solid(sc.solid({ bump: (p) => 0.006 * (wobble(p[0] * 40, p[1] * 12, p[2] * 60, 2) - 0.5), paint: () => [0.8, 0.8, 0.8] }));
  } else b.blob([c[0] - 0.2 * r, c[1] + 0.3 * r, 0], [r, r, 0.9 * r], 0, 1);
  const cell = cellOf('hair');
  const at = (a: number, u: number, k = 1): V3 => {
    const q = Math.sqrt(Math.max(0, 1 - u * u));
    return [c[0] - 0.15 * r - Math.cos(a) * q * r * 0.98 * k, c[1] + 0.32 * r + u * r * 0.97 * k, Math.sin(a) * q * r * 0.86 * broad * k];
  };
  if (sp === 'human') {
    // 短い髪：つむじから外へ寝た毛束
    const n = b.pick(230, 70, 0);
    for (let i = 0; i < n; i++) {
      const a = jitter(31, i) * Math.PI * 2;
      const u = -0.35 + 1.3 * jitter(32, i);
      if (u > 0.98 || (Math.cos(a) < -0.55 && u < 0.35)) continue;
      const p = at(a, u, 0.97);
      const o: V3 = [-Math.cos(a), 0.2, Math.sin(a)];
      const len = r * (0.5 + 0.35 * jitter(33, i));
      const e: V3 = [p[0] + o[0] * len * (0.35 + 0.4 * u), p[1] - len * (0.75 - 0.6 * u), p[2] + o[2] * len * (0.35 + 0.4 * u)];
      const mid: V3 = [(p[0] + e[0]) / 2 + o[0] * len * 0.14, (p[1] + e[1]) / 2 + len * 0.12, (p[2] + e[2]) / 2 + o[2] * len * 0.14];
      b.ribbon([p, mid, e], r * 0.42, [Math.sin(a), 0, Math.cos(a)], cell, [o[0], 0.5 + u, o[2]], 0.75, 1.1);
    }
    return;
  }
  if (sp === 'highlander') {
    // 長い髪：後ろへなびく
    const n = b.pick(170, 60, 9);
    for (let i = 0; i < n; i++) {
      const a = (jitter(41, i) - 0.5) * Math.PI * 1.35;
      const u = -0.35 + 1.25 * jitter(42, i);
      if (u > 0.97) continue;
      const p = at(a, u, 0.98);
      const len = (0.42 + 0.3 * jitter(43, i)) * (0.8 + 0.3 * u);
      const z = Math.sin(a);
      const path = Array.from({ length: b.pick(7, 5, 3) }, (_, q, ar = b.pick(6, 4, 2)): V3 => {
        const t = q / ar;
        const wav = 0.018 * Math.sin(t * 7 + i);
        return [p[0] - len * (0.18 * t + 0.62 * t * t) - 0.03 * Math.sin(t * 3), p[1] - len * (0.72 * t - 0.12 * t * t) + 0.02 * Math.sin(t * 3.14), p[2] + z * (0.05 * t + 0.1 * t * t) + wav];
      });
      b.ribbon(path, b.pick(0.05, 0.075, 0.12), [Math.sin(a) * 0.8, 0.45, Math.cos(a)], cell, [-0.5 * Math.cos(a) - 0.2, 0.55, z], 0.72, 1.15, 0.9);
    }
    return;
  }
  // 海藻のように編んだ太い房
  const n = b.pick(34, 18, 6);
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1) - 0.5) * Math.PI * 1.5;
    const p = at(a, 0.75 - 1.0 * jitter(51, i), 0.95);
    const l = 0.28 + 0.16 * jitter(52, i);
    const o: V3 = [-Math.cos(a), 0, Math.sin(a)];
    b.swayAt = (q) => 0.35 * Math.max(0, Math.min(1, (p[1] - q[1]) / l)) ** 2;
    const knots = b.pick(9, 5, 2);
    const rings = Array.from({ length: knots + 1 }, (_, q) => {
      const t = q / knots;
      return { c: [p[0] + o[0] * (0.05 * Math.sin(t * 2.2)) - 0.02 * t, p[1] - l * t * t * 0.55 - l * t * 0.45 + 0.02 * Math.sin(t * 3), p[2] + o[2] * 0.055 * Math.sin(t * 2.4)] as V3, a: 0.0145 * (1 - 0.55 * t) * (q % 2 ? 1.22 : 0.92), shade: q % 2 ? 1 : 0.72 };
    });
    b.loft(rings, b.seg(6, 3));
  }
  b.swayAt = null;
}

/* ─────────── 荷・持ち物・身に着けた物・成り立ちの途中 ─────────── */

/** 着ている物の外まわり（胸の横・前後の半径に対する倍率）。重ねる物はこの外に置く */
const OUTER: Record<Species, readonly [number, number]> = { highlander: [1.36, 1.9], human: [1.22, 1.42], abyssal: [1.0, 1.2] };
/** 背に負う物・手に持つ物の印（Motion の aRig.x） */
const ON_BACK = 0.3;
const IN_HAND = -3;

function extra(b: MeshBuilder, sp: Species, m: Build, part: string): boolean {
  const zLeg = m.hipW * 0.6;
  const [ow, ot] = [m.wide * OUTER[sp][0], m.thick * OUTER[sp][1]];
  /** 背の面 */
  const back = -ot - 0.02;
  const big = part.endsWith('2') ? 1.32 : 1;
  switch (part.replace(/[12]$/, '')) {
    case 'packFood': {
      // 背負い籠：編み目の輪と、口に盛り上がる包み・肩紐
      b.gait = ON_BACK;
      const r = 0.15 * big;
      const x = back - r * 0.92;
      const [lo, hi] = [m.waist, m.shoulder + 0.02];
      const n = b.pick(9, 6, 2);
      const rings = Array.from({ length: n * 2 + 1 }, (_, i) => {
        const t = i / (n * 2);
        return { c: [x + 0.035 * (1 - t), lo + (hi - lo) * t, 0] as V3, a: r * (0.74 + 0.3 * t) * (i % 2 ? 1.035 : 0.985), shade: i % 2 ? 1 : 0.68 };
      });
      b.loft(rings, b.seg(9, 5));
      b.loft([{ c: [x, hi - 0.012, 0], a: r * 1.1, shade: 0.8 }, { c: [x, hi + 0.012, 0], a: r * 1.13, shade: 1.1 }, { c: [x, hi + 0.03, 0], a: r * 1.05, shade: 0.7 }], b.seg(9, 5));
      b.tint = [0.92, 0.94, 0.86];
      b.blob([x, hi + 0.02, 0], [r * 0.95, r * 0.5 * big, r * 0.95], 0.25, 11, b.pick(3, 2, 0));
      b.blob([x + 0.03, hi + 0.06 * big, 0.04], [r * 0.5, r * 0.4, r * 0.45], 0.3, 12, b.pick(2, 1, 0));
      b.tint = [1, 1, 1];
      shoulderStraps(b, m, ow, ot);
      break;
    }
    case 'packTimber': {
      // 背に横たえて縄でくくった材の束
      b.gait = ON_BACK;
      const n = part.endsWith('2') ? 7 : 4;
      for (let i = 0; i < n; i++) {
        const x = back - 0.06 - 0.1 * (i % 2);
        const y = m.chest - 0.08 + 0.088 * Math.floor(i / 2) + 0.03 * (i % 2);
        const l = (0.4 + 0.08 * jitter(61, i)) * big;
        b.limb([x, y, -l], [x + 0.01, y + 0.02 * (jitter(62, i) - 0.5), l * (0.85 + 0.2 * jitter(63, i))], 0.05, 0.044, b.seg(6, 4));
      }
      const top = m.chest - 0.08 + 0.088 * Math.floor((n - 1) / 2);
      b.tint = [1.5, 1.45, 1.3];
      for (const z of [0.17, -0.17]) b.loft([[-0.0, -0.07], [-0.23, -0.07], [-0.23, top - m.chest + 0.15], [0.0, top - m.chest + 0.15], [-0.0, -0.07]].map(([dx, dy]) => ({ c: [back + 0.01 + dx, m.chest - 0.06 + dy, z] as V3, a: 0.012 })), 4);
      b.tint = [1, 1, 1];
      shoulderStraps(b, m, ow, ot);
      break;
    }
    case 'packFrame':
      // 重い塊を負う背負子：2本の縦木と横木・肩紐
      b.gait = ON_BACK;
      for (const z of [0.1, -0.1]) b.limb([back - 0.01, m.waist - 0.05, z], [back - 0.02, m.shoulder + 0.06, z * 0.8], 0.012, 0.011, 5);
      for (const y of [m.waist, m.chest - 0.19, m.chest + 0.08]) b.limb([back - 0.018, y, -0.14], [back - 0.018, y, 0.14], 0.011, 0.011, 5);
      b.limb([back - 0.02, m.waist + 0.02, -0.1], [back - 0.17, m.waist + 0.03, -0.09], 0.01, 0.009, 5);
      b.limb([back - 0.02, m.waist + 0.02, 0.1], [back - 0.17, m.waist + 0.03, 0.09], 0.01, 0.009, 5);
      shoulderStraps(b, m, ow, ot);
      break;
    case 'packAmber': {
      // 掘った潮珀の塊
      b.gait = ON_BACK;
      const x = back - 0.09 * big;
      b.blob([x, m.chest - 0.08, 0], [0.085 * big, 0.1 * big, 0.12 * big], 0.32, 7, b.pick(3, 2, 0), 0.7, 5);
      for (let i = 0; i < b.pick(10, 7, 4); i++) {
        const a = i * 2.4;
        const q = Math.sqrt((i + 0.5) / 10);
        b.crystal([x - 0.02 * (1 - q), m.chest - 0.06 + Math.sin(a) * 0.08 * q * big, Math.cos(a) * 0.1 * q * big], [-0.45, 0.8 + 0.5 * Math.sin(a), Math.cos(a) * 1.2], (0.17 - 0.07 * q) * big, (0.032 - 0.012 * q) * big);
      }
      break;
    }
    case 'tool': {
      // 右手に下げた鍬：腕を振り下ろした時に、刃が前の土へ向く
      const { wr } = armOf(m, 1);
      const h: V3 = [wr[0] + 0.015, wr[1] - 0.075, wr[2]];
      const at = (d: number, off = 0): V3 => [h[0] + 0.17 * d - 0.985 * off, h[1] - 0.985 * d - 0.17 * off, h[2]];
      const low = Math.min(0.62, h[1] - 0.1);
      b.gait = IN_HAND;
      b.loft([{ c: at(-0.3), a: 0.013 }, { c: at(0), a: 0.0145 }, { c: at(low), a: 0.016 }], b.seg(6, 4));
      b.tint = [0.55, 0.62, 0.72];
      b.loft([{ c: at(low - 0.02, -0.03), a: 0.028, b: 0.02 }, { c: at(low - 0.01, 0.05), a: 0.045, b: 0.012 }, { c: at(low - 0.035, 0.17), a: 0.058, b: 0.005 }], b.seg(6, 4));
      b.tint = [1, 1, 1];
      break;
    }
    case 'spearHand': {
      // 右手に構えた槍：腕を上げた時に、穂先が前へ向く
      const { wr } = armOf(m, 1);
      const h: V3 = [wr[0] + 0.015, wr[1] - 0.075, wr[2]];
      b.gait = IN_HAND;
      spear(b, h, [0.36, -0.93, 0], 0.62, 0.95);
      break;
    }
    case 'spearBack':
      b.gait = ON_BACK;
      spear(b, [back - 0.02, m.chest, 0], [0, 0.93, -0.36], m.chest - m.hip - 0.02, m.top - m.chest + 0.26);
      break;
    case 'armor': {
      // 胸当て：継いだ板と縁の帯、肩当て
      const rows = [[m.shoulder - 0.01, ow * 0.92, ot * 0.98], [m.chest + 0.02, ow * 1.12, ot * 1.24], [m.waist + 0.1, ow * 1.08, ot * 1.16], [m.waist, ow * 1.0, ot * 1.04]] as const;
      cloth(b, rows, { folds: 2, depth: 0.004, ragged: 0, seed: 21, seam: true });
      for (const t of [0.12, 0.42, 0.72, 1]) {
        const y = m.shoulder - 0.05 + (m.waist + 0.02 - m.shoulder + 0.05) * t;
        belt(b, y, ow * (t < 0.2 ? 1.02 : t > 0.8 ? 1.03 : 1.12), ot * (t < 0.2 ? 1.1 : t > 0.8 ? 1.07 : 1.24), 0.022, 0.75);
      }
      for (const z of [1, -1]) for (let i = 0; i < b.pick(3, 3, 1); i++) b.blob([0, m.shoulder + 0.0 - 0.05 * i, z * (ow * 0.94 + 0.018 * i)], [0.1 - 0.008 * i, 0.045, 0.075], 0, 0, b.pick(3, 2, 1), 0.55);
      break;
    }
    case 'coldwear': {
      // 毛皮の襟巻きと、背に落とした頭巾。毛束が外へ寝る
      const n = b.pick(16, 12, 7);
      const at = (a: number, y: number, k: number): V3 => [Math.cos(a) * ot * 0.92 * k - 0.01, y, Math.sin(a) * ow * 0.74 * k];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const drop = 0.035 * Math.cos(a);
        b.blob(at(a, m.shoulder + 0.035 - drop, 0.86), [0.062, 0.058, 0.07], 0.25, 30 + i, b.pick(2, 2, 0), 0.6);
        b.blob(at(a + 0.2, m.shoulder - 0.045 - drop, 1.08), [0.055, 0.07, 0.066], 0.25, 50 + i, b.pick(2, 1, 0), 0.6);
      }
      const cell = cellOf('fur');
      for (let i = 0; i < b.pick(260, 90, 0); i++) {
        const a = jitter(71, i) * Math.PI * 2;
        const t = jitter(72, i);
        const p = at(a, m.shoulder + 0.075 - 0.16 * t - 0.035 * Math.cos(a), 0.86 + 0.34 * t);
        const o: V3 = [Math.cos(a), 0.15 - 0.9 * t, Math.sin(a)];
        const l = 0.055 + 0.03 * jitter(73, i);
        b.ribbon([p, [p[0] + o[0] * l * 0.6, p[1] + o[1] * l * 0.6, p[2] + o[2] * l * 0.6], [p[0] + o[0] * l, p[1] + o[1] * l - 0.015, p[2] + o[2] * l]], 0.045, [-Math.sin(a), 0, Math.cos(a)], cell, [Math.cos(a), 0.7, Math.sin(a)], 0.75, 1.1);
      }
      b.blob([back + 0.02, m.shoulder - 0.01, 0], [0.07, 0.11, ow * 0.5], 0.2, 5, b.pick(3, 2, 0), 0.6);
      break;
    }
    case 'mask': {
      // 濁りと霧の毒を防ぐ覆面：鼻と口を覆う布、濾し筒、頭の後ろへ回した帯
      const r = m.head;
      const c: V3 = [0.01, m.top - r * 1.15, 0];
      const broad = sp === 'abyssal' ? 1.12 : sp === 'highlander' ? 0.88 : 1;
      if (b.hi) {
        const sc = new Sculpt(b.pick(40, 22, 10));
        sc.ball([c[0] + 0.3 * r, c[1] - 0.42 * r, 0], [0.78 * r, 0.62 * r, 0.76 * r * broad], { k: 0.1 * r });
        sc.ball([c[0] + 0.92 * r, c[1] - 0.32 * r, 0], [0.2 * r, 0.3 * r, 0.24 * r], { k: 0.12 * r });
        b.solid(sc.solid({ bump: (p) => 0.003 * (wobble(p[0] * 60, p[1] * 90, p[2] * 60, 4) - 0.5) }));
      } else b.blob([c[0] + 0.35 * r, c[1] - 0.4 * r, 0], [0.8 * r, 0.6 * r, 0.8 * r]);
      b.shade = 0.55;
      for (const z of [1, -1]) b.loft([{ c: [c[0] + 0.8 * r, c[1] - 0.55 * r, z * 0.4 * r], a: 0.2 * r }, { c: [c[0] + 1.06 * r, c[1] - 0.7 * r, z * 0.58 * r], a: 0.22 * r }, { c: [c[0] + 1.12 * r, c[1] - 0.74 * r, z * 0.62 * r], a: 0.17 * r, shade: 0.6 }], b.seg(6, 4));
      b.shade = 0.7;
      const n = b.pick(28, 16, 7);
      const band = (k: number, dy: number): V3 => {
        const a = (k / n) * Math.PI * 2;
        return [c[0] - 0.12 * r + Math.cos(a) * r * 1.1, c[1] - 0.12 * r - 0.2 * r * Math.cos(a) + dy, Math.sin(a) * r * 0.94 * broad];
      };
      for (let k = 0; k < n; k++) b.quad(band(k, 0.012), band(k + 1, 0.012), band(k + 1, -0.012), band(k, -0.012));
      b.shade = 1;
      break;
    }
    case 'shoes':
      for (const z of [1, -1] as const) shoe(b, zLeg, z, sp === 'highlander' ? 0.98 : sp === 'human' ? 1.2 : 1.42);
      break;
    case 'gloves':
      for (const z of [1, -1] as const) {
        const { el, wr } = armOf(m, z);
        hand(b, { ...m, arm: m.arm * 1.34 }, wr, z);
        b.gait = -2 * z;
        const c = (t: number): V3 => mix(el, wr, t);
        b.loft([{ c: c(0.5), a: m.arm * 1.24, shade: 0.7 }, { c: c(0.56), a: m.arm * 1.2 }, { c: c(0.85), a: m.arm * 0.86 }, { c: c(1.03), a: m.arm * 0.78, shade: 0.85 }], b.seg(7, 4));
      }
      break;
    case 'ornament': {
      // 胸元へ垂れる玉の首飾りと、額の輪
      const n = b.pick(26, 16, 7);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const f = Math.max(0, Math.cos(a));
        const r = 0.011 + 0.008 * f ** 6;
        b.blob([Math.cos(a) * (ot * (0.82 + 0.24 * f)), m.shoulder + 0.045 - 0.17 * f ** 1.5, Math.sin(a) * ow * 0.62], [r, r, r], 0, 0, b.pick(2, 1, 0));
      }
      const q = b.pick(32, 18, 7);
      const c: V3 = [-0.004, m.top - m.head * 0.72, 0];
      const broad = sp === 'abyssal' ? 1.12 : sp === 'highlander' ? 0.88 : 1;
      const ring = (k: number, dy: number): V3 => [c[0] + Math.cos((k / q) * Math.PI * 2) * m.head * 1.08, c[1] + dy + 0.01 * Math.cos((k / q) * Math.PI * 2), Math.sin((k / q) * Math.PI * 2) * m.head * 0.92 * broad];
      for (let k = 0; k < q; k++) b.quad(ring(k, 0.008), ring(k + 1, 0.008), ring(k + 1, -0.008), ring(k, -0.008));
      b.blob([c[0] + m.head * 1.09, c[1] + 0.01, 0], [0.01, 0.016, 0.013], 0, 0, b.pick(2, 1, 0));
      break;
    }
    case 'mantle':
      mantle(b, m, ow, ot);
      break;
    case 'relic': {
      // 左手に持った遺物
      const { wr } = armOf(m, -1);
      b.gait = 3;
      b.blob([wr[0] + 0.05, wr[1] - 0.11, wr[2]], [0.045, 0.05, 0.04], 0.2, 9, b.pick(3, 2, 0), 0.7, 4);
      b.crystal([wr[0] + 0.05, wr[1] - 0.1, wr[2]], [0.45, 1, 0], 0.12, 0.024);
      break;
    }
    case 'belly': {
      // 胸からなだらかに張り出し、腰の下で収まる胴着
      const mid = m.waist - 0.02;
      cloth(b, [[m.chest + 0.02, ow * 0.86, ot * 0.9], [m.waist + 0.08, ow * 0.9, ot * 1.0], [m.waist - 0.06, ow * 0.94, ot * 1.06], [m.hip - 0.06, ow * 0.96, ot * 1.06]], {
        folds: 6, depth: 0.02, ragged: 0, seed: 22, front: (y) => 0.13 * Math.exp(-(((y - mid) / (y > mid ? 0.15 : 0.11)) ** 2)),
      });
      break;
    }
    case 'crust':
      // 肩・背・頭・膝に生えた塩の結晶の群れ
      for (const [i, [x, y, z, len]] of ([
        [-0.03, m.shoulder + 0.02, ow * 0.82, 0.15], [0, m.shoulder + 0.02, -ow * 0.8, 0.12], [-ot * 0.9, m.chest, 0.05, 0.14], [-m.head * 0.7, m.top - m.head * 0.6, -0.04, 0.08],
        [-ot * 0.7, m.waist + 0.05, -ow * 0.6, 0.1], [ot * 0.75, m.chest + 0.05, ow * 0.5, 0.08],
      ] as const).entries())
        for (let q = 0; q < b.pick(7, 5, 2); q++) {
          const a = q * 2.4;
          const s = Math.sqrt(q / 7);
          b.crystal([x + Math.cos(a) * 0.04 * s, y + Math.sin(a) * 0.03 * s, z + Math.sin(a) * 0.05 * s], [x * 3 + Math.cos(a) * 0.6 * s - 0.05, 0.8, z * 2.4 + Math.sin(a) * 0.7 * s], len * (1 - 0.55 * s) * (0.8 + 0.4 * jitter(64 + i, q)), len * 0.13);
        }
      break;
    case 'proto': {
      // 霧と潮珀の原型：人の形を成さない淡い塊
      const sc = new Sculpt(b.pick(48, 26, 10));
      sc.ball([0, 0.34, 0], [0.3, 0.36, 0.28], { k: 0.15 });
      sc.ball([0.07, 0.78, 0.04], [0.17, 0.22, 0.16], { k: 0.16 });
      for (const [x, z] of [[0.27, 0.16], [-0.2, -0.24], [-0.05, 0.3]] as const) sc.ball([x, 0.1, z], [0.13, 0.12, 0.13], { k: 0.12 });
      b.solid(sc.solid({ bump: (p) => 0.05 * (wobble(p[0] * 7, p[1] * 7, p[2] * 7, 3) - 0.5), sway: (p) => 0.05 * Math.max(0, p[1]) }));
      break;
    }
    case 'smooth': {
      // 人型：顔も髪も衣もない滑らかな形
      const r = m.head;
      if (b.hi) {
        const sc = new Sculpt(b.pick(84, 44, 14));
        const k = 0.05;
        sc.ball([0.005, m.top - r * 1.1, 0], [r * 0.95, r * 1.12, r * 0.84], { k: 0.03 });
        sc.bone([{ c: [-0.01, m.shoulder - 0.02, 0], a: r * 0.8, b: r * 0.7 }, { c: [-0.01, m.neck + 0.04, 0], a: r * 0.5 }], { k });
        sc.bone([{ c: [0, m.hip - 0.02, 0], a: m.hipW * 0.95, b: m.thick * 0.95 }, { c: [0, m.waist, 0], a: m.hipW * 0.85, b: m.thick * 0.82 }, { c: [0.01, m.chest, 0], a: m.wide * 0.82, b: m.thick * 0.98 }, { c: [0, m.shoulder - 0.05, 0], a: m.wide * 0.78, b: m.thick * 0.7 }], { k });
        sc.pair((z) => sc.ball([0, m.shoulder - 0.05, z * m.wide * 0.93], [m.arm * 1.35, m.arm * 1.4, m.arm * 1.3], { k: 0.03 }));
        b.solid(sc.solid());
      } else b.loft([{ c: [0, m.hip, 0], a: m.hipW, b: m.thick }, { c: [0, m.chest, 0], a: m.wide * 0.9, b: m.thick }, { c: [0, m.neck, 0], a: r * 0.5 }, { c: [0, m.top - r, 0], a: r * 0.9 }, { c: [0, m.top, 0], a: r * 0.3 }], 6);
      for (const z of [1, -1] as const) {
        const { sh, el, wr } = armOf(m, z);
        b.gait = -2 * z;
        b.loft([{ c: sh, a: m.arm * 1.2 }, { c: el, a: m.arm * 0.92 }, { c: wr, a: m.arm * 0.6 }], b.seg(7, 4));
        hand(b, m, wr, z);
      }
      legs(b, { ...m }, zLeg);
      for (const z of [1, -1] as const) foot(b, m, zLeg, z);
      break;
    }
    case 'spark':
      // 得たばかりの意識：胸の淡い光
      b.blob([m.thick * 0.92, m.chest, 0], [0.035, 0.06, 0.055], 0, 0, b.pick(3, 2, 1), 1);
      break;
    default:
      return false;
  }
  b.gait = 0;
  return true;
}

/** 槍：握り h から、向き d の先へ fore、後ろへ aft。穂は葉の形 */
function spear(b: MeshBuilder, h: V3, d: V3, aft: number, fore: number): void {
  const at = (t: number): V3 => [h[0] + d[0] * t, h[1] + d[1] * t, h[2] + d[2] * t];
  b.loft([{ c: at(-aft), a: 0.012 }, { c: at(0), a: 0.0145 }, { c: at(fore - 0.2), a: 0.013 }], b.seg(6, 4));
  b.shade = 0.7;
  b.loft([{ c: at(fore - 0.27), a: 0.017 }, { c: at(fore - 0.23), a: 0.019 }, { c: at(fore - 0.19), a: 0.017 }], b.seg(6, 4));
  b.shade = 1;
  b.tint = [0.95, 1.05, 1.18];
  b.loft([{ c: at(fore - 0.2), a: 0.011, b: 0.009 }, { c: at(fore - 0.13), a: 0.034, b: 0.009 }, { c: at(fore - 0.05), a: 0.02, b: 0.007 }, { c: at(fore), a: 0.003, b: 0.003 }], b.seg(6, 4));
  b.tint = [1, 1, 1];
}

/** 荷の肩紐：肩の前から脇へ回る */
function shoulderStraps(b: MeshBuilder, m: Build, ow: number, ot: number): void {
  const n = b.pick(14, 8, 3);
  const keep = b.tint;
  b.tint = [0.62, 0.55, 0.48];
  for (const z of [1, -1]) {
    const at = (t: number, off: number): V3 => {
      const a = -0.35 + t * (Math.PI + 0.7);
      return [-Math.cos(a) * (ot + 0.012), m.chest + 0.02 + Math.sin(a) * (m.shoulder - m.chest + 0.045), z * (ow * (0.44 + 0.1 * (1 - Math.sin(a))) + off)];
    };
    for (let i = 0; i < n; i++) b.quad(at(i / n, 0.02), at((i + 1) / n, 0.02), at((i + 1) / n, -0.02), at(i / n, -0.02));
  }
  b.tint = keep;
}

/** 外套：肩から膝の下へ、前を開けて垂れる。襞は下ほど深く、裾は風で揺れる */
function mantle(b: MeshBuilder, m: Build, ow: number, ot: number): void {
  const nu = b.pick(64, 28, 8);
  const nv = b.pick(20, 10, 3);
  const [hi, lo] = [m.shoulder + 0.075, m.hip * 0.5];
  // 下ろした腕の外側を通る横幅
  const { el } = armOf(m, 1);
  const wide = Math.max(ow, (el[2] + m.arm * 1.5 + 0.03) / 1.16);
  const sh: number[][] = [];
  const grid = Array.from({ length: nv + 1 }, (_, i) => {
    const v = i / nv;
    // 肩へ広がってから落ちる
    const out = v < 0.16 ? 0.5 + 0.66 * Math.sin((v / 0.16) * 1.5708) : 1.16 + 0.2 * (v - 0.16);
    const y = v < 0.16 ? hi - 0.1 * (v / 0.16) ** 2 : hi - 0.1 - (hi - 0.1 - lo) * ((v - 0.16) / 0.84);
    sh.push([]);
    return Array.from({ length: nu + 1 }, (__, k) => {
      const u = k / nu;
      const a = Math.PI + (u - 0.5) * 2 * (2.35 - 0.35 * v);
      const f = 0.65 * Math.sin(u * 41 + 1.5 * wobble(u * 4 + 2, v * 2 + 2, 1, 13)) + 1.2 * (wobble(u * 9 + 2, v * 2.4 + 2, 3, 14) - 0.5);
      const r = out * (1 + 0.075 * f * Math.min(1, v * 1.6));
      sh[i].push(Math.max(0.55, Math.min(1.12, 0.92 + 0.2 * f * Math.min(1, v * 2))));
      const side = ow + (wide - ow) * Math.min(1, v / 0.3);
      return [Math.cos(a) * ot * 1.08 * r, y + (i === nv ? 0.05 * wobble(u * 14 + 3, 3, 3, 15) : 0), Math.sin(a) * side * r] as V3;
    });
  });
  b.swayAt = (p) => 0.34 * Math.max(0, 1 - (p[1] - lo) / (hi - lo)) ** 2;
  for (let i = 0; i < nv; i++) for (let k = 0; k < nu; k++) b.quad(grid[i][k], grid[i][k + 1], grid[i + 1][k + 1], grid[i + 1][k], sh[i][k], sh[i][k + 1], sh[i + 1][k + 1], sh[i + 1][k]);
  b.swayAt = null;
  // 両の前端を胸元でつなぐ紐と、留めた所の玉
  const row = Math.max(1, Math.round(nv * 0.13));
  const [l, r] = [grid[row][0], grid[row][nu]];
  b.shade = 0.7;
  const cord = b.pick(10, 6, 2);
  b.loft(Array.from({ length: cord + 1 }, (_, i) => {
    const t = i / cord;
    const k = 4 * t * (1 - t);
    return { c: [l[0] + (ot * 1.04 - l[0]) * Math.min(1, k * 1.6), l[1] - 0.035 * k, l[2] + (r[2] - l[2]) * t] as V3, a: 0.006 };
  }), 4);
  b.shade = 1;
  for (const p of [l, r]) b.blob(p, [0.014, 0.014, 0.014], 0, 0, b.pick(2, 1, 0));
}

/** 丈夫な靴：足の形に縫った革と、厚い底・脛を巻く紐。g は足の大きさ */
function shoe(b: MeshBuilder, zLeg: number, z: 1 | -1, g: number): void {
  const c = z * zLeg;
  b.gait = z;
  if (!b.hi) b.box([0.04, 0.045 * g, c], [0.25 * g, 0.09 * g, 0.1 * g]);
  else {
    const sc = new Sculpt(b.pick(44, 24, 10));
    const o = { k: 0.03, gait: z };
    sc.bone([{ c: [-0.01, 0.2 * g, c], a: 0.057 * g }, { c: [-0.01, 0.08, c], a: 0.052 * g, b: 0.06 * g }], o);
    sc.bone([{ c: [-0.03, 0.05, c], a: 0.045 * g, b: 0.045 }, { c: [0.06, 0.05, c], a: 0.05 * g, b: 0.044 }, { c: [0.13, 0.04, c + z * 0.004], a: 0.05 * g, b: 0.036 }], o);
    b.solid(sc.solid({ bump: (p) => 0.005 * (wobble(p[0] * 26, p[1] * 40, p[2] * 26, 4) - 0.5) }));
    b.shade = 0.5;
    b.loft([{ c: [-0.065, 0.012, c], a: 0.045 * g, b: 0.013 }, { c: [0.03, 0.012, c], a: 0.056 * g, b: 0.014 }, { c: [0.145, 0.012, c + z * 0.004], a: 0.05 * g, b: 0.013 }], 6);
    b.shade = 0.7;
    for (const y of [0.1, 0.145, 0.19]) b.loft([{ c: [-0.01, y * g + 0.008, c], a: 0.056 * g }, { c: [-0.01, y * g, c], a: 0.063 * g }, { c: [-0.01, y * g - 0.008, c], a: 0.056 * g }], 7);
    b.shade = 1;
  }
  b.gait = 0;
}
