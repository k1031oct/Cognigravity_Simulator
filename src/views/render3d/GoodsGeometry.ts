/**
 * 地面に置かれた物の形（docs/3d-graphics-2026-12-25.md）：食料の蓄え（籠と壺）・落ちた荷・獣の体・建築中の現場・置かれた物・塩化礎石・大結晶・骨・
 * 潮珀と珊瑚の結節・砂絵・記録・道しるべ・隊商・掲示板・建築地の材・残された物・概念の実体・市と祭り・崩落の予兆と補強。
 * どれも世界の状態に在る物だけ（engine/render3d/SceneObjects の goodsOf。予兆と補強は PlacePlan）。座標は m（足元の中心が原点）。
 */

import type * as THREE from 'three';
import { cross, jitter, MeshBuilder, mix, norm, sub, wobble, type Lod, type V3 } from './MeshBuilder';

const TAU = Math.PI * 2;

/** 籠・壺・荷の置き場所（量の段 1〜3 で数が増える）：[x, z, 大きさ] */
const BASKETS = [[0, 0, 0.42], [0.75, 0.35, 0.34], [-0.25, 0.8, 0.3], [0.9, -0.45, 0.4], [0.35, 1.2, 0.34], [1.45, 0.5, 0.3]] as const;
const JARS = [[-0.8, 0.1, 1], [-0.65, -0.6, 0.8], [0.15, -0.8, 0.9], [-1.35, -0.2, 1], [-1.15, 0.65, 0.85], [-0.2, -1.4, 0.95]] as const;
const BUNDLES = [[0, 0, 1], [0.6, 0.35, 0.75], [-0.55, 0.3, 0.8], [0.15, -0.6, 0.85], [0.65, -0.3, 0.6], [-0.3, 0.75, 0.65]] as const;

/** 垂れた布：四隅 a-b（留めた側）・c-d（先）の間に、襞と弛みをつける。先ほど風で揺れる */
function sheet(b: MeshBuilder, a: V3, q: V3, c: V3, d: V3, o: { folds: number; depth: number; sag?: number; seed: number; sway?: number }): void {
  const nu = b.pick(28, 12, 3);
  const nv = b.pick(14, 6, 2);
  const n = norm(cross(sub(q, a), sub(d, a)));
  const at = (i: number, j: number): V3 => {
    const [u, v] = [i / nu, j / nv];
    const p = mix(mix(a, q, u), mix(d, c, u), v);
    const w = Math.sin(u * o.folds * TAU + o.seed + v * 1.3) * 0.6 + (wobble(u * 5 + 3, v * 3 + 3, 1, o.seed) - 0.5) * 1.4;
    const k = o.depth * w * (0.25 + 0.75 * v);
    return [p[0] + n[0] * k, p[1] + n[1] * k - (o.sag ?? 0) * 4 * u * (1 - u) * (0.4 + 0.6 * v), p[2] + n[2] * k];
  };
  const keep = b.sway;
  const lit = (i: number, j: number): number => 0.88 + 0.2 * Math.sin((i / nu) * o.folds * TAU + o.seed + (j / nv) * 1.3 + 0.8);
  for (let j = 0; j < nv; j++) {
    b.sway = keep + (o.sway ?? 0) * ((j + 0.5) / nv) ** 2;
    for (let i = 0; i < nu; i++) b.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), lit(i, j), lit(i + 1, j), lit(i + 1, j + 1), lit(i, j + 1));
  }
  b.sway = keep;
}

/** variant は量・進みの段や種類（PlacePlan の piecesOf が決める） */
export function goodsGeometry(kind: string, variant: string, lod: Lod): THREE.BufferGeometry {
  const b = new MeshBuilder(lod);
  const seg = b.seg(9, 5);
  /** 量の段（1〜3） */
  const n = Math.max(1, Math.min(3, Number(variant) || 1));
  switch (kind) {
    case 'basket':
      for (const [x, z, r] of BASKETS.slice(0, [1, 3, 6][n - 1])) {
        b.loft([{ c: [x, 0, z], a: r * 0.7, shade: 0.6 }, { c: [x, r * 0.8, z], a: r, shade: 0.9 }, { c: [x, r * 1.25, z], a: r * 0.92 }, { c: [x, r * 1.1, z], a: r * 0.75, shade: 0.45 }], seg);
        b.blob([x, r * 1.15, z], [r * 0.72, r * 0.28, r * 0.72], 0.25, 3, b.pick(3, 2, 0));
      }
      break;
    case 'jar':
      for (const [x, z, k] of JARS.slice(0, [1, 3, 6][n - 1]))
        b.loft([{ c: [x, 0, z], a: 0.16 * k, shade: 0.6 }, { c: [x, 0.28 * k, z], a: 0.29 * k, shade: 0.9 }, { c: [x, 0.52 * k, z], a: 0.22 * k }, { c: [x, 0.6 * k, z], a: 0.12 * k, shade: 0.85 }, { c: [x, 0.68 * k, z], a: 0.16 * k }], seg);
      break;
    case 'bundle':
      for (const [i, [x, z, k]] of BUNDLES.slice(0, [1, 3, 6][n - 1]).entries()) {
        b.blob([x, 0.2 * k, z], [0.36 * k, 0.24 * k, 0.28 * k], 0.18, 5 + i);
        b.blob([x + 0.02, 0.46 * k, z + 0.02], [0.1 * k, 0.1 * k, 0.09 * k], 0.2, 6 + i, b.pick(3, 2, 0));
        // 結び目の下の縄
        b.loft([{ c: [x + 0.02, 0.41 * k, z + 0.02], a: 0.085 * k, shade: 0.6 }, { c: [x + 0.02, 0.385 * k, z + 0.02], a: 0.1 * k, shade: 0.7 }, { c: [x + 0.02, 0.36 * k, z + 0.02], a: 0.09 * k, shade: 0.6 }], 6);
      }
      break;
    case 'carcass':
      // 横たわる獣の体
      b.loft([{ c: [-0.75, 0.2, 0], a: 0.14, shade: 0.7 }, { c: [-0.45, 0.26, 0.03], a: 0.3, b: 0.24 }, { c: [0.1, 0.27, 0], a: 0.32, b: 0.26 }, { c: [0.45, 0.22, -0.04], a: 0.2, b: 0.19 }, { c: [0.72, 0.12, -0.12], a: 0.12, shade: 0.85 }, { c: [0.98, 0.07, -0.2], a: 0.06, shade: 0.8 }], b.seg(8, 5));
      for (const x of [-0.5, -0.32, 0.3, 0.44]) b.limb([x, 0.16, 0.2], [x + 0.12, 0.05, 0.85], 0.06, 0.03);
      break;
    case 'frame': {
      // 建築中の現場：手間の段で 縄張りの杭 → 柱 → 梁 → 屋根の骨
      const stage = ['stakes', 'posts', 'beams', 'roof'].indexOf(variant);
      for (const x of [-2.2, 2.2]) for (const z of [-1.8, 1.8]) b.limb([x, -0.3, z], [x, stage >= 1 ? 2.6 : 0.55, z], 0.12, 0.1);
      if (stage <= 0) {
        for (const z of [-1.8, 1.8]) b.box([0, 0.45, z], [4.4, 0.06, 0.06]);
        for (const x of [-2.2, 2.2]) b.box([x, 0.45, 0], [0.06, 0.06, 3.6]);
        break;
      }
      b.box([0, 0.22, 0], [4.6, 0.12, 3.8]);
      if (stage >= 2) {
        for (const z of [-1.8, 1.8]) b.box([0, 2.55, z], [4.9, 0.18, 0.18]);
        for (const x of [-2.2, 2.2]) b.box([x, 2.5, 0], [0.18, 0.18, 4]);
        b.limb([-2.2, 1.3, -1.8], [-0.7, 2.5, -1.8], 0.07, 0.07, 4);
      }
      if (stage >= 3) {
        b.box([0, 3.9, 0], [5, 0.16, 0.16]);
        for (const x of [-2.2, -0.75, 0.75, 2.2]) for (const z of [-1.9, 1.9]) b.limb([x, 2.55, z], [x, 3.9, 0], 0.08, 0.07, 4);
      }
      break;
    }
    case 'lumber':
      // 集まった材の山（1〜3）
      for (let i = 0; i < [2, 6, 12][n - 1]; i++) {
        const y = 0.16 + Math.floor(i / 4) * 0.27;
        const z = 2.8 + (i % 4) * 0.32 + (Math.floor(i / 4) % 2) * 0.16;
        b.limb([-1.6 + 0.1 * jitter(3, i), y, z], [1.5, y, z], 0.15, 0.13, b.seg(6, 4));
      }
      break;
    case 'slab':
      // 踏み石：角の取れた平たい石
      b.loft([{ c: [0, -0.35, 0], a: 0.62, shade: 0.6 }, { c: [0, 0.05, 0], a: 0.66, b: 0.56, shade: 0.9 }, { c: [0, 0.09, 0], a: 0.58, b: 0.49 }], b.seg(7, 5));
      break;
    case 'relic':
      b.box([0, 0.12, 0], [0.7, 0.24, 0.5], 0.2, b.pick(3, 2, 0), 0.85);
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
    case 'crystal_shards':
      // 大結晶に刻まれた考え：まわりに立つ輝く小結晶（段で数と高さ）
      for (let i = 0; i < [5, 10, 16][n - 1]; i++) {
        const a = (i / [5, 10, 16][n - 1]) * TAU + 0.4;
        const r = 11 + 3 * jitter(21, i);
        b.crystal([Math.cos(a) * r, -0.5, Math.sin(a) * r], [Math.cos(a) * 0.25, 1, Math.sin(a) * 0.25], 4 + 2 * n + 3 * jitter(22, i), 0.55 + 0.15 * n);
      }
      break;
    case 'amber_node':
      // 潮珀の結節（創世の時から）：岩の根に立つ短い結晶の束
      b.blob([0, 0.12, 0], [0.8, 0.3, 0.8], 0.3, 2, b.pick(3, 2, 0));
      for (let i = 0; i < b.seg(6, 3); i++) {
        const a = i * 2.4;
        b.crystal([Math.cos(a) * 0.35, 0.15, Math.sin(a) * 0.35], [Math.cos(a) * 0.45, 1, Math.sin(a) * 0.45], 0.8 + 0.7 * jitter(23, i), 0.18);
      }
      break;
    case 'amber_spire':
      // 深海結晶から浮かんだ結節：細く高い1本と添えの2本
      b.crystal([0, 0, 0], [0.12, 1, 0.05], 2.4, 0.26);
      for (const z of [1, -1]) b.crystal([z * 0.2, 0, z * 0.3], [z * 0.6, 1, z * 0.5], 1.1, 0.16);
      break;
    case 'amber_drop':
      // 海の民が吐いた潮珀：丸い塊が寄り合う
      for (let i = 0; i < b.seg(5, 3); i++) b.blob([Math.cos(i * 2.4) * 0.45 * (i ? 1 : 0), 0.3 - 0.04 * i, Math.sin(i * 2.4) * 0.45 * (i ? 1 : 0)], [0.46 - 0.05 * i, 0.34 - 0.03 * i, 0.46 - 0.05 * i], 0.08, i);
      break;
    case 'reef':
      // 珊瑚の結節：岩の塊から枝が立つ
      b.blob([0, 0.2, 0], [1.2, 0.5, 1.2], 0.35, 8, b.pick(3, 2, 0));
      for (let i = 0; i < b.seg(9, 5); i++) {
        const a = i * 2.4;
        const r = 0.25 + 0.7 * jitter(24, i);
        const tip: [number, number, number] = [Math.cos(a) * r * 1.3, 0.9 + 0.9 * jitter(25, i), Math.sin(a) * r * 1.3];
        b.limb([Math.cos(a) * r * 0.6, 0.3, Math.sin(a) * r * 0.6], tip, 0.13, 0.07, b.seg(5, 3));
        b.blob(tip, [0.14, 0.14, 0.14], 0.2, i, b.pick(2, 1, 0), 1);
      }
      break;
    case 'mandala': {
      // 砂絵：地面の文様。薄れるほど輪と放射が欠ける（段 1〜4）
      const left = Math.max(1, Math.min(4, Number(variant) || 1));
      const ring = (r: number, w: number, m: number): void => {
        for (let i = 0; i < m; i++) {
          if (jitter(Math.round(r * 10), i) > 0.25 + 0.25 * left) continue;
          const a = (i / m) * TAU;
          b.box([Math.cos(a) * r, 0.08, Math.sin(a) * r], [w, 0.05, (TAU * r) / m * 0.95], a);
        }
      };
      ring(2.2, 0.22, b.seg(28, 14));
      if (left >= 2) ring(1.4, 0.18, b.seg(18, 10));
      if (left >= 3) ring(0.65, 0.18, b.seg(10, 6));
      for (let i = 0; i < left * 2; i++) {
        const a = (i / (left * 2)) * TAU;
        b.box([Math.cos(a) * 1.4, 0.08, Math.sin(a) * 1.4], [1.5, 0.05, 0.12], a);
      }
      break;
    }
    case 'tag_post':
      b.limb([0, -0.2, 0], [0, 1.3, 0], 0.08, 0.06, 4);
      break;
    case 'tag_face':
      // 木札と紙
      b.box([0, 1.35, 0], [0.12, 0.75, 0.9]);
      break;
    case 'stele':
      b.box([0, 0.12, 0], [0.8, 0.24, 1.2]);
      b.box([0, 1.15, 0], [0.34, 1.9, 0.9], 0, 0, 0.75);
      break;
    case 'stele_mark':
      for (const y of [0.9, 1.25, 1.6]) b.box([0.18, y, 0], [0.05, 0.1, 0.5]);
      break;
    case 'salt_slab':
      b.box([0, 0.45, 0], [0.22, 0.9, 0.75], 0, 0.1, 0.8);
      break;
    case 'record_gem':
      b.blob([0, 0.1, 0], [0.45, 0.2, 0.45], 0.3, 4, b.pick(3, 2, 0));
      b.crystal([0, 0.15, 0], [0.05, 1, 0], 1.1, 0.22);
      break;
    case 'waymark':
      b.limb([0, -0.3, 0], [0, 2.2, 0], 0.1, 0.07, b.seg(6, 4));
      for (let i = 0; i < 4; i++) b.blob([Math.cos(i * 1.7) * 0.28, 0.1, Math.sin(i * 1.7) * 0.28], [0.22, 0.16, 0.22], 0.3, i, b.pick(3, 2, 0));
      break;
    case 'waymark_cloth':
      // 柱に巻いた結び目と、風になびく布
      b.loft([{ c: [0, 2.12, 0], a: 0.09 }, { c: [0, 1.95, 0], a: 0.105, shade: 0.8 }, { c: [0, 1.75, 0], a: 0.09 }], 7);
      sheet(b, [0.08, 1.75, 0], [0.08, 2.12, 0], [0.92, 1.96, 0.05], [0.88, 1.6, 0.02], { folds: 1.2, depth: 0.09, seed: 3, sway: 0.5 });
      break;
    case 'cart':
    case 'cart_broken': {
      // 荷車（前が +x）。傷んだものは板が欠けて外れた板が落ちる
      const hurt = kind === 'cart_broken';
      b.box([0, 0.75, 0], [2.4, 0.16, 1.3]);
      for (const z of [0.66, -0.66]) b.box([hurt && z > 0 ? -0.6 : 0, 1.0, z], [hurt && z > 0 ? 1.0 : 2.4, 0.35, 0.08]);
      for (const z of [0.45, -0.45]) b.limb([1.2, 0.75, z], [2.5, 0.55, z * 0.7], 0.06, 0.05, 4);
      if (hurt) {
        b.box([0.6, 0.06, 1.35], [1.3, 0.08, 0.3], 0.5);
        b.box([-1.5, 0.06, -0.9], [0.9, 0.08, 0.28], -0.8);
      }
      break;
    }
    case 'cart_wheels':
      for (const z of [0.82, -0.82]) {
        const m = b.seg(10, 6);
        for (let i = 0; i < m; i++) {
          const a = (i / m) * TAU;
          const c = ((i + 1) / m) * TAU;
          b.limb([-0.3 + Math.cos(a) * 0.6, 0.6 + Math.sin(a) * 0.6, z], [-0.3 + Math.cos(c) * 0.6, 0.6 + Math.sin(c) * 0.6, z], 0.07, 0.07, 4);
          if (i % 2 === 0) b.limb([-0.3, 0.6, z], [-0.3 + Math.cos(a) * 0.6, 0.6 + Math.sin(a) * 0.6, z], 0.035, 0.035, 3);
        }
      }
      break;
    case 'cargo':
      // 荷の山（1〜3）
      for (let i = 0; i < [2, 5, 9][n - 1]; i++) {
        const layer = i < 4 ? 0 : i < 7 ? 1 : 2;
        b.blob([-0.75 + (i % (layer ? 3 : 4)) * 0.5 + layer * 0.2, 1.05 + layer * 0.45, (jitter(26, i) - 0.5) * 0.6], [0.34, 0.28, 0.45], 0.18, i, b.pick(3, 2, 0));
      }
      break;
    case 'board':
      // 掲示板：2本の柱と板、小さな庇
      for (const z of [0.9, -0.9]) b.limb([0, -0.3, z], [0, 2.3, z], 0.1, 0.09, 4);
      b.box([0, 1.55, 0], [0.1, 1.2, 1.9]);
      b.box([0, 2.35, 0], [0.55, 0.1, 2.3]);
      break;
    case 'board_tags':
      // 掲示された依頼の札（段 1〜3）
      for (let i = 0; i < [2, 5, 10][n - 1]; i++)
        for (const x of [0.08, -0.08]) b.box([x, 1.82 - Math.floor(i / 5) * 0.52, -0.68 + (i % 5) * 0.34], [0.03, 0.4, 0.26], 0, 0, 1);
      break;
    case 'timber':
      // 建築地に置かれた材の束（1〜3）：井桁に積む
      for (let i = 0; i < [3, 7, 12][n - 1]; i++) {
        const layer = Math.floor(i / 3);
        const off = ((i % 3) - 1) * 0.4;
        if (layer % 2) b.limb([off, 0.15 + layer * 0.27, -0.9], [off, 0.15 + layer * 0.27, 0.9], 0.14, 0.13, b.seg(6, 4));
        else b.limb([-0.9, 0.15 + layer * 0.27, off], [0.9, 0.15 + layer * 0.27, off], 0.14, 0.13, b.seg(6, 4));
      }
      break;
    case 'estate_box':
      // 蓋の開いた箱
      b.box([0, 0.28, 0], [0.9, 0.56, 0.62]);
      b.box([-0.52, 0.68, 0], [0.08, 0.6, 0.62], 0, 0.35);
      break;
    case 'estate_bundle':
      b.blob([0.8, 0.24, 0.25], [0.36, 0.26, 0.3], 0.18, 31);
      b.blob([0.55, 0.16, -0.55], [0.24, 0.18, 0.22], 0.18, 32, b.pick(3, 2, 0));
      b.blob([0.8, 0.52, 0.25], [0.1, 0.09, 0.1], 0.2, 33, b.pick(3, 2, 0));
      break;
    case 'concept_trial':
      // 試し中：縄張りの杭
      for (const x of [-1.2, 1.2]) for (const z of [-1.2, 1.2]) b.limb([x, -0.2, z], [x, 0.8, z], 0.09, 0.06, 4);
      for (const s of [-1.2, 1.2]) {
        b.box([0, 0.65, s], [2.4, 0.05, 0.05]);
        b.box([s, 0.65, 0], [0.05, 0.05, 2.4]);
      }
      break;
    case 'concept_post':
      // 根付いた：立った標
      b.blob([0, 0.2, 0], [0.7, 0.35, 0.7], 0.25, 41, b.pick(3, 2, 0));
      b.limb([0, 0, 0], [0, 3, 0], 0.14, 0.11, b.seg(6, 4));
      b.box([0, 3, 0], [0.16, 0.14, 1.4]);
      break;
    case 'concept_banner':
      for (const z of [0.45, -0.45]) sheet(b, [0.09, 2.95, z - 0.22], [0.09, 2.95, z + 0.22], [0.07, 1.8, z + 0.18], [0.07, 1.8, z - 0.18], { folds: 1.6, depth: 0.05, seed: 7 + z, sway: 0.3 });
      break;
    case 'concept_fallen':
      // 廃れた：倒れた標
      b.blob([-1.5, 0.15, 0], [0.55, 0.25, 0.55], 0.3, 42, b.pick(3, 2, 0));
      b.limb([-1.3, 0.15, 0], [1.5, 0.14, 0.35], 0.14, 0.11, b.seg(6, 4));
      b.box([1.55, 0.1, 0.36], [0.16, 0.12, 1.4], 0.4);
      break;
    case 'stall_frame':
      // 市：天幕の列（3つ）の柱と台
      for (const z of [-3.4, 0, 3.4]) {
        for (const x of [-1, 1]) for (const dz of [-1.3, 1.3]) b.limb([x, -0.2, z + dz], [x, x > 0 ? 1.9 : 2.5, z + dz], 0.07, 0.06, 4);
        b.box([0.7, 0.8, z], [0.8, 0.1, 2.4]);
      }
      break;
    case 'stall_cloth':
      for (const z of [-3.4, 0, 3.4]) {
        sheet(b, [-1.3, 2.62, z - 1.5], [-1.3, 2.62, z + 1.5], [1.35, 1.95, z + 1.5], [1.35, 1.95, z - 1.5], { folds: 2, depth: 0.03, sag: 0.12, seed: z });
        sheet(b, [1.35, 1.95, z - 1.5], [1.35, 1.95, z + 1.5], [1.42, 1.6, z + 1.5], [1.42, 1.6, z - 1.5], { folds: 6, depth: 0.05, seed: z + 1, sway: 0.12 });
      }
      break;
    case 'stall_goods':
      for (let i = 0; i < 9; i++) b.blob([0.7, 1.0, -3.4 + Math.floor(i / 3) * 3.4 + ((i % 3) - 1) * 0.7], [0.26, 0.18, 0.26], 0.2, i, b.pick(3, 2, 0));
      break;
    case 'flag_poles':
      for (let i = 0; i < 6; i++) b.limb([Math.cos((i / 6) * TAU) * 5, -0.3, Math.sin((i / 6) * TAU) * 5], [Math.cos((i / 6) * TAU) * 5, 3.8, Math.sin((i / 6) * TAU) * 5], 0.09, 0.06, 4);
      break;
    case 'flags':
      // 柱の間に渡した三角の旗の列
      for (let i = 0; i < 6; i++) {
        const at = (t: number, y: number): [number, number, number] => {
          const a = (i / 6) * TAU;
          const c = ((i + 1) / 6) * TAU;
          return [5 * (Math.cos(a) * (1 - t) + Math.cos(c) * t), y - 1.4 * t * (1 - t), 5 * (Math.sin(a) * (1 - t) + Math.sin(c) * t)];
        };
        const m = b.seg(6, 3);
        b.sway = 0.2;
        for (let k = 0; k < m; k++) b.tri(at(k / m, 3.7), at((k + 0.8) / m, 3.7), at((k + 0.4) / m, 2.9));
        b.sway = 0;
      }
      break;
    case 'fire_logs':
      for (let i = 0; i < 6; i++) b.limb([Math.cos((i / 6) * TAU) * 1.1, 0.1, Math.sin((i / 6) * TAU) * 1.1], [0, 0.8, 0], 0.13, 0.09, 4);
      break;
    case 'fire': {
      // よじれて先の細くなる炎の舌の集まり。先ほど大きく揺れる
      b.swayAt = (p) => 0.55 * Math.max(0, p[1] - 0.2) ** 1.5;
      const n = b.pick(11, 7, 3);
      for (let i = 0; i < n; i++) {
        const a = i * 2.4;
        const q = Math.sqrt(i / n);
        const h = 2.1 * (1 - 0.62 * q) * (0.85 + 0.3 * jitter(51, i));
        const r = 0.3 * (1 - 0.35 * q);
        const m = b.pick(9, 6, 3);
        b.loft(Array.from({ length: m + 1 }, (_, k) => {
          const t = k / m;
          const turn = a + t * 2.2;
          const bend = 0.16 * Math.sin(t * 5 + i) * t;
          return { c: [Math.cos(a) * 0.5 * q * (1 - 0.6 * t) + Math.cos(turn) * bend, 0.12 + h * t, Math.sin(a) * 0.5 * q * (1 - 0.6 * t) + Math.sin(turn) * bend] as V3, a: r * (0.55 + 1.5 * t * (1 - t)) * (1 - t) ** 0.7 + 0.004, shade: 1.25 - 0.7 * t };
        }), b.seg(7, 5));
      }
      b.swayAt = null;
      break;
    }
    case 'crack':
      // 地面に走るひび（+x へ外向き）
      for (const [path, w0, seed] of [[[[0, 0], [0.9, 0.25], [1.6, -0.15], [2.7, 0.2]], 0.2, 1], [[[0.9, 0.25], [1.5, 0.85], [1.9, 1.0]], 0.09, 2]] as const) {
        // ぎざぎざに折れながら先細りになる裂け目
        const m = b.pick(10, 6, 2);
        const pts: [number, number, number][] = [];
        for (let i = 0; i + 1 < path.length; i++)
          for (let k = 0; k < m; k++) {
            const t = k / m;
            const j = k ? (jitter(90 + seed, i * m + k) - 0.5) * 0.13 : 0;
            pts.push([path[i][0] + (path[i + 1][0] - path[i][0]) * t - j * 0.4, path[i][1] + (path[i + 1][1] - path[i][1]) * t + j, 0]);
          }
        pts.push([path[path.length - 1][0], path[path.length - 1][1], 0]);
        const half = (i: number): number => (w0 / 2) * (1 - i / (pts.length - 1)) * (0.7 + 0.6 * jitter(95 + seed, i));
        for (let i = 0; i + 1 < pts.length; i++) b.quad([pts[i][0], 0.06, pts[i][1] - half(i)], [pts[i][0], 0.06, pts[i][1] + half(i)], [pts[i + 1][0], 0.06, pts[i + 1][1] + half(i + 1)], [pts[i + 1][0], 0.06, pts[i + 1][1] - half(i + 1)]);
      }
      break;
    case 'fallrock':
      // 落ちた石
      for (let i = 0; i < b.seg(4, 3); i++) b.blob([Math.cos(i * 2.4) * 0.55 * (i ? 1 : 0), 0.22, Math.sin(i * 2.4) * 0.55 * (i ? 1 : 0)], [i ? 0.3 : 0.55, i ? 0.24 : 0.45, i ? 0.28 : 0.5], 0.4, 70 + i, b.pick(3, 2, 0));
      break;
    case 'dust':
      // 地鳴りで舞い上がる土ぼこり（細かな粒の柱）
      b.sway = 0.35;
      for (let i = 0; i < b.pick(110, 46, 14); i++) {
        const a = jitter(81, i) * TAU;
        const h = jitter(82, i) ** 1.6;
        const r = (0.35 + 0.8 * h) * Math.sqrt(jitter(83, i));
        const q = b.pick(0.03, 0.045, 0.09) * (0.5 + jitter(84, i));
        b.blob([Math.cos(a) * r, 1.7 * h, Math.sin(a) * r], [q, q * 0.8, q], 0, i, 0, 0.9);
      }
      b.sway = 0;
      break;
    case 'shore':
      // 補強の木組み：両脇の柱・渡した梁・筋交い（幅 3 m・高さ 2 m）
      for (const z of [1.5, -1.5]) {
        b.limb([0, -0.2, z], [0, 2, z], 0.17, 0.15, b.seg(6, 4));
        b.limb([0.9, -0.1, z], [0, 1.5, z], 0.11, 0.1, 4);
        b.limb([0, 1.3, z], [0, 2, z * 0.45], 0.09, 0.09, 4);
      }
      b.box([0, 2.05, 0], [0.34, 0.26, 3.4]);
      break;
    case 'relic_mark':
      // 語られる物の印：上に浮かぶ光る菱
      b.crystal([0, 1.5, 0], [0, 1, 0], 0.55, 0.2);
      b.crystal([0, 1.5, 0], [0, -1, 0], 0.45, 0.2);
      for (let i = 0; i < b.seg(8, 5); i++) b.box([Math.cos((i / 8) * TAU) * 0.75, 0.08, Math.sin((i / 8) * TAU) * 0.75], [0.16, 0.06, 0.16], (i / 8) * TAU);
      break;
    case 'crystal_base':
      for (let i = 0; i < b.seg(10, 6); i++) {
        const a = (i / 10) * TAU;
        const r = 6 + 4 * jitter(14, i);
        b.blob([Math.cos(a) * r, 0, Math.sin(a) * r], [2.2 + 2 * jitter(15, i), 1.4 + jitter(16, i), 2.2], 0.35, i, b.pick(3, 2, 0));
      }
      break;
    case 'rubble':
      // 体にかぶさる土くれと石
      for (let i = 0; i < 11; i++) {
        const a = i * 2.4;
        const d = 0.08 + 0.075 * i;
        const r = 0.3 - 0.016 * i;
        b.blob([Math.cos(a) * d, r * 0.4, Math.sin(a) * d], [r, r * 0.7, r * 0.9], 0.3, 20 + i, b.pick(3, 2, 0), 0.7, 4);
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
