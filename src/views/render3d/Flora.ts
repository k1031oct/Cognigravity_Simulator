/**
 * 草木の形：霧吸い苔・無影シダ・潮待ち草・黒木マングローブ・塩華アシ・灯籠海藻・塩晶珊瑚、森林の広葉樹・密林の高木・山の針葉樹
 */

import * as THREE from 'three';
import { cellOf, type LeafCell } from './FoliageTexture';
import { add, cross, jitter, MeshBuilder, mix, mul, norm, sub, type Lod, type Ring, type V3 } from './MeshBuilder';
import type { Size } from './CreatureGeometry';

/** 岩に張り付く苔の盛り上がりと、霧が潮珀になった所 */
export function moss(b: MeshBuilder, part: string, s: Size): void {
  const { L, H, W } = s;
  if (part === 'moss') {
    const n = b.seg(9, 3);
    for (let i = 0; i < n; i++) {
      const a = i * 2.4;
      const r = 0.42 * Math.sqrt(i / n);
      const k = 0.16 + 0.12 * jitter(3, i);
      b.blob([Math.cos(a) * r * L, H * 0.15, Math.sin(a) * r * W], [k * L, H * (0.8 + 0.9 * jitter(4, i)), k * W], 0.22, i, b.pick(3, 2, 0), 0.55);
    }
    return;
  }
  for (let i = 0; i < b.seg(5, 2); i++) {
    const a = 1 + i * 2.1;
    b.crystal([Math.cos(a) * 0.22 * L, H * 0.5, Math.sin(a) * 0.22 * W], [Math.cos(a) * 0.5, 1.2, Math.sin(a) * 0.5], H * (1 + 0.9 * jitter(8, i)), 0.028 * L);
  }
}

/** 地面から直接生えるシダ：反った葉軸に沿う羽状の葉 */
export function fern(b: MeshBuilder, part: string, s: Size): void {
  const { H, L } = s;
  const n = b.pick(15, 10, 6);
  const cell = cellOf('frond');
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + jitter(1, i) * 0.5;
    const young = i / n;
    const out: V3 = [Math.cos(a), 0, Math.sin(a)];
    const reach = L * (0.72 - 0.4 * young + 0.2 * jitter(2, i));
    const tall = H * (0.62 + 0.45 * young + 0.15 * jitter(3, i));
    const at = (t: number): V3 => [out[0] * reach * t, tall * (1.75 * t - 1.0 * t * t) * 1.25, out[2] * reach * t];
    if (part === 'stem') {
      b.sway = 0.25;
      b.loft([{ c: at(0), a: 0.011 * L, shade: 0.6 }, { c: at(0.5), a: 0.008 * L }, { c: at(0.94), a: 0.002 * L }], b.seg(4, 3));
      b.sway = 0;
      continue;
    }
    const q = b.pick(7, 4, 2);
    b.sway = 0.1;
    b.ribbon(Array.from({ length: q + 1 }, (_, k) => at(0.1 + (0.95 * k) / q)), L * (0.42 - 0.1 * young), [-out[2], 0.12, out[0]], cell, [out[0] * 0.35, 1, out[2] * 0.35], 0.6, 1.15, 0.6);
    b.sway = 0;
  }
}

/** 潮待ち草：細い葉の株 */
export function tideGrass(b: MeshBuilder, part: string, s: Size): void {
  const { L, H } = s;
  if (part === 'leaf') {
    const cell = cellOf('grass');
    for (let i = 0; i < b.pick(7, 5, 2); i++) {
      const a = (i * Math.PI) / 5 + 0.3;
      const e: V3 = [Math.cos(a) * L * 0.62, 0, Math.sin(a) * L * 0.62];
      const lean: V3 = [(jitter(1, i) - 0.5) * 0.5 * L, H * (0.85 + 0.3 * jitter(2, i)), (jitter(3, i) - 0.5) * 0.5 * L];
      b.card([-e[0], 0, -e[2]], [e[0], 0, e[2]], [e[0] * 1.15 + lean[0], lean[1], e[2] * 1.15 + lean[2]], [-e[0] * 1.15 + lean[0], lean[1], -e[2] * 1.15 + lean[2]], cell, [0, 1, 0.1], 0.6, 1.1, 0.7);
    }
  }
  const n = part === 'leaf' ? b.pick(16, 6, 0) : b.seg(4, 1);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4;
    const lean = part === 'leaf' ? 0.25 + 0.45 * jitter(1, i) : 0.08;
    b.blade([Math.cos(a) * 0.12 * L, 0, Math.sin(a) * 0.12 * L], [Math.cos(a) * lean, 1, Math.sin(a) * lean], H * (0.7 + 0.45 * jitter(2, i)), 0.045 * L, [-Math.sin(a), 0, Math.cos(a)], 0.18, b.seg(4, 2), 0.8);
  }
}

/** 枝先の茂み：小枝ごとの札を、塊の中心から外へ向けて重ねる。内側と下ほど暗い */
function foliage(b: MeshBuilder, tips: readonly { c: V3; r: number }[], o: { cell: LeafCell; near: number; mid: number; far: number; seed: number; center: V3; size: number; droop?: number; flat?: number }): void {
  const n = b.pick(o.near, o.mid, o.far);
  const cell = cellOf(o.cell);
  const flat = o.flat ?? 0.75;
  const top = Math.max(...tips.map((t) => t.c[1] + t.r));
  const low = Math.min(...tips.map((t) => t.c[1] - t.r));
  for (let i = 0; i < n; i++) {
    const t = tips[i % tips.length];
    const s = o.seed + i * 7;
    const u = jitter(s, 1) * 1.7 - 0.7;
    const a = jitter(s, 2) * Math.PI * 2;
    const q = Math.sqrt(Math.max(0.05, 1 - u * u));
    const dir: V3 = norm([Math.cos(a) * q, u * flat + 0.12, Math.sin(a) * q]);
    const deep = jitter(s, 3) ** 0.6;
    const p: V3 = add(t.c, [dir[0] * t.r * deep * 0.72, dir[1] * t.r * deep * 0.72 * flat, dir[2] * t.r * deep * 0.72]);
    const len = o.size * (0.8 + 0.5 * jitter(s, 4)) * b.pick(1, 1.45, 2.6);
    const up = norm([dir[0], dir[1] + 0.25 - (o.droop ?? 0), dir[2]]);
    const roll = jitter(s, 5) * Math.PI;
    const s1 = norm(cross(up, [0.13, 1, 0.07]));
    const s2 = cross(s1, up);
    const side: V3 = [s1[0] * Math.cos(roll) + s2[0] * Math.sin(roll), s1[1] * Math.cos(roll) + s2[1] * Math.sin(roll), s1[2] * Math.cos(roll) + s2[2] * Math.sin(roll)];
    const w = len * 0.5;
    const tip = add(p, mul(up, len));
    // 光は茂み全体の丸みで受ける
    const g = norm(sub(mix(p, tip, 0.5), o.center));
    const nn = norm([g[0] + dir[0] * 0.6, g[1] + dir[1] * 0.6 + 0.25, g[2] + dir[2] * 0.6]);
    const h = (p[1] - low) / (top - low);
    const lit = (0.42 + 0.5 * deep) * (0.62 + 0.5 * h) * (0.85 + 0.3 * jitter(s, 6));
    const warm = jitter(s, 8);
    b.tint = [0.94 + 0.2 * warm, 1, 0.92 - 0.12 * warm];
    b.sway = 0.1 + 0.1 * h;
    const [e0, e1] = [mul(side, w * 0.9), mul(side, w)];
    b.card(sub(p, e0), add(p, e0), add(tip, e1), sub(tip, e1), cell, nn, lit * 0.8, lit * 1.2, 0.15);
  }
  b.tint = [1, 1, 1];
  b.sway = 0;
}

/** 枝分かれ：幹から枝、枝から小枝へ。枝先の位置を返す（draw が真の時だけ形を置く） */
function branch(b: MeshBuilder, from: V3, dir: V3, len: number, r: number, depth: number, seed: number, draw: boolean, out: { c: V3; r: number }[], o: { fan: number; rise: number; leaf: number }): void {
  const d = norm(dir);
  const kink: V3 = [(jitter(seed, 1) - 0.5) * 0.5, 0.1, (jitter(seed, 2) - 0.5) * 0.5];
  const mid = add(from, mul(norm(add(d, kink)), len * 0.52));
  const end = add(mid, mul(norm(add(d, [kink[0] * -0.6, o.rise, kink[2] * -0.6])), len * 0.5));
  if (draw && b.hi) b.loft([{ c: from, a: r, shade: 0.85 }, { c: mid, a: r * 0.8 }, { c: end, a: r * (depth ? 0.6 : 0.18) }], b.seg(depth > 1 ? 7 : 5, 3));
  if (depth === 0) {
    out.push({ c: end, r: o.leaf * (0.8 + 0.45 * jitter(seed, 3)) });
    return;
  }
  const n = 2 + (jitter(seed, 4) > 0.45 ? 1 : 0);
  const base = jitter(seed, 5) * 6.28;
  for (let i = 0; i < n; i++) {
    const a = base + (i / n) * 6.28;
    const side = norm(cross(d, [Math.cos(a), 0.2, Math.sin(a)]));
    branch(b, i === 0 ? end : mix(mid, end, 0.6 + 0.4 * jitter(seed, 6 + i)), add(d, mul(side, o.fan)), len * (0.62 + 0.2 * jitter(seed, 9 + i)), r * 0.6, depth - 1, seed * 3 + i + 1, draw, out, o);
  }
}

/** 黒木マングローブ：タコの足のような気根・ねじれた黒い幹・まばらに垂れる茂み */
export function mangrove(b: MeshBuilder, part: string, s: Size): void {
  const { L, H } = s;
  const knot: V3 = [0.02 * L, 0.24 * H, 0];
  const fork: V3 = [-0.03 * L, 0.46 * H, 0.02 * L];
  const tips: { c: V3; r: number }[] = [];
  const crown = (draw: boolean): void => {
    for (let i = 0; i < 4; i++) {
      const a = i * 1.62 + 0.4;
      branch(b, i % 2 ? fork : mix(knot, fork, 0.75), [Math.cos(a), 0.75, Math.sin(a)], 0.23 * H, 0.032 * L, 1, 77 + i, draw, tips, { fan: 0.75, rise: 0.25, leaf: 0.13 * L });
    }
  };
  switch (part) {
    case 'trunk':
      b.loft([{ c: [knot[0], 0.13 * H, 0], a: 0.045 * L, shade: 0.7 }, { c: knot, a: 0.058 * L }, { c: [0.05 * L, 0.34 * H, -0.02 * L], a: 0.042 * L }, { c: fork, a: 0.045 * L }, { c: [fork[0] - 0.02 * L, fork[1] + 0.07 * H, fork[2]], a: 0.02 * L }], b.seg(8, 4), 0.6);
      crown(true);
      return;
    case 'root': {
      const n = b.pick(17, 13, 6);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + jitter(1, i) * 0.4;
        const r = L * (0.2 + 0.26 * jitter(2, i));
        const y0 = H * (0.12 + 0.16 * jitter(3, i));
        const w = 0.7 + 0.6 * jitter(4, i);
        const rings: Ring[] = [
          { c: [knot[0], y0, 0], a: 0.026 * L * w },
          { c: [Math.cos(a) * r * 0.5, y0 * 0.9, Math.sin(a) * r * 0.5], a: 0.018 * L * w },
          { c: [Math.cos(a + 0.06) * r * 0.86, y0 * 0.46, Math.sin(a + 0.06) * r * 0.86], a: 0.013 * L * w },
          { c: [Math.cos(a) * r, -0.03 * H, Math.sin(a) * r], a: 0.011 * L * w, shade: 0.7 },
        ];
        b.loft(rings, b.seg(5, 3));
        if (b.hi) b.loft([{ c: [Math.cos(a) * r * 0.62, y0 * 0.78, Math.sin(a) * r * 0.62], a: 0.012 * L * w }, { c: [Math.cos(a + 0.2) * r * 0.72, y0 * 0.42, Math.sin(a + 0.2) * r * 0.72], a: 0.009 * L * w }, { c: [Math.cos(a + 0.35) * r * 0.76, -0.02 * H, Math.sin(a + 0.35) * r * 0.76], a: 0.007 * L * w }], 4);
      }
      // 泥から突き出す呼吸根
      for (let i = 0; i < b.pick(40, 16, 0); i++) {
        const a = i * 2.4;
        const r = L * (0.14 + 0.36 * jitter(6, i));
        const h = H * (0.02 + 0.035 * jitter(7, i));
        b.limb([Math.cos(a) * r, -0.01 * H, Math.sin(a) * r], [Math.cos(a) * r + 0.01 * L, h, Math.sin(a) * r], 0.006 * L, 0.002 * L, 4);
      }
      return;
    }
    case 'canopy':
      crown(false);
      foliage(b, tips, { cell: 'willow', near: 620, mid: 210, far: 34, seed: 11, center: [0, 0.62 * H, 0], size: 0.115 * L, droop: 0.35, flat: 0.6 });
      return;
  }
}

/** 塩華アシ：しなる茎と長い葉、穂先に塩の綿毛 */
export function reed(b: MeshBuilder, part: string, s: Size): void {
  const { L, H } = s;
  const n = b.pick(7, 5, 2);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4;
    const h = H * (0.72 + 0.26 * jitter(1, i));
    const root: V3 = [Math.cos(a) * 0.4 * L, 0, Math.sin(a) * 0.4 * L];
    const tip: V3 = [Math.cos(a) * L * (0.7 + 0.9 * jitter(2, i)), h, Math.sin(a) * L * (0.7 + 0.9 * jitter(3, i))];
    const mid: V3 = [(root[0] * 0.8 + tip[0] * 0.2), h * 0.55, root[2] * 0.8 + tip[2] * 0.2];
    b.swayAt = (p) => 0.9 * (p[1] / H) ** 2;
    if (part === 'stem') {
      b.loft([{ c: root, a: 0.036 * L, shade: 0.6 }, { c: mid, a: 0.03 * L }, { c: tip, a: 0.014 * L }], b.seg(4, 3));
      for (let k = 0; k < b.pick(6, 4, 1); k++) {
        const t = 0.1 + 0.13 * k;
        const q = a + k * 2;
        b.blade([root[0] + (mid[0] - root[0]) * t * 1.8, h * t, root[2] + (mid[2] - root[2]) * t * 1.8], [Math.cos(q) * 0.55, 1, Math.sin(q) * 0.55], H * (0.3 + 0.1 * jitter(5, k + i)), L * 0.13, [-Math.sin(q), 0, Math.cos(q)], 0.55, b.seg(5, 1));
      }
    } else {
      // 綿毛の穂：細い毛の札を穂の周りに重ねる
      const m = b.pick(16, 7, 0);
      const cell = cellOf('fur');
      b.swayAt = null;
      b.sway = 0.85;
      if (m === 0) b.blob([tip[0], tip[1] + 0.03 * H, tip[2]], [0.2 * L, 0.075 * H, 0.2 * L], 0.4, i, b.pick(3, 2, 0), 0.8);
      for (let k = 0; k < m; k++) {
        const q = k * 2.4;
        const y = tip[1] + H * (-0.05 + 0.11 * (k / m));
        const o: V3 = [Math.cos(q), 0.9, Math.sin(q)];
        const len = 0.075 * H;
        const sd: V3 = [-Math.sin(q) * len * 0.45, 0, Math.cos(q) * len * 0.45];
        const e: V3 = [tip[0] + o[0] * len * 0.55, y + len * 0.8, tip[2] + o[2] * len * 0.55];
        const p: V3 = [tip[0], y, tip[2]];
        b.card(sub(p, sd), add(p, sd), add(e, sd), sub(e, sd), cell, [o[0], 0.6, o[2]], 0.9, 1.2, 0.05);
      }
      b.sway = 0;
    }
  }
  b.swayAt = null;
}

/** 灯籠海藻：1本の長い茎に互い違いの葉と、光る気胞 */
export function kelp(b: MeshBuilder, part: string, s: Size): void {
  const { L, H } = s;
  const stem = (t: number): V3 => [Math.sin(t * 5) * 0.16 * L, t * H, Math.cos(t * 4) * 0.12 * L];
  b.swayAt = (p) => 1.1 * Math.max(0, p[1] / H);
  switch (part) {
    case 'blade': {
      const m = b.seg(8, 3);
      b.loft(Array.from({ length: m }, (_, i): Ring => ({ c: stem(i / (m - 1)), a: 0.045 * L * (1 - 0.6 * (i / m)) })), 4);
      const n = b.seg(18, 6);
      for (let i = 0; i < n; i++) {
        const t = 0.06 + (0.92 * i) / n;
        const a = i * 2.2;
        b.blade(stem(t), [Math.cos(a), 0.85, Math.sin(a)], H * (0.16 + 0.05 * jitter(1, i)), 0.16 * L, [-Math.sin(a), 0.3, Math.cos(a)], 0.25, b.seg(3, 1));
      }
      return;
    }
    case 'lantern':
      for (const [i, t] of (b.hi ? [0.16, 0.34, 0.5, 0.68, 0.86] : [0.35, 0.7]).entries()) {
        const p = stem(t);
        const a = i * 2.6;
        const r = L * (0.13 + 0.06 * jitter(6, i));
        b.blob([p[0] + Math.cos(a) * r * 1.3, p[1], p[2] + Math.sin(a) * r * 1.3], [r, r * 1.05, r], 0.02, i, b.pick(3, 2, 0), 0.85);
      }
      return;
    case 'holdfast':
      for (let i = 0; i < b.seg(6, 3); i++) b.limb([0, 0.03 * H, 0], [Math.cos(i) * 0.4 * L, -0.01 * H, Math.sin(i) * 0.4 * L], 0.05 * L, 0.02 * L, 4);
      return;
  }
}

/** 塩晶珊瑚：枝分かれした白い骨格の先に、立方体の塩の結晶 */
export function coral(b: MeshBuilder, part: string, s: Size): void {
  const { L, H, W } = s;
  const n = b.seg(8, 4);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + jitter(1, i);
    const r = 0.1 + 0.32 * jitter(2, i);
    const h = H * (0.55 + 0.45 * jitter(3, i));
    const mid: V3 = [Math.cos(a) * r * 0.6 * L, h * 0.5, Math.sin(a) * r * 0.6 * W];
    const tip: V3 = [Math.cos(a) * r * L, h, Math.sin(a) * r * W];
    const twig: V3 = [mid[0] + Math.cos(a + 1.1) * 0.14 * L, h * 0.82, mid[2] + Math.sin(a + 1.1) * 0.14 * W];
    if (part === 'skeleton') {
      b.loft([{ c: [0, 0, 0], a: 0.06 * L, shade: 0.6 }, { c: mid, a: 0.045 * L, shade: 0.9 }, { c: tip, a: 0.026 * L, shade: 1.1 }], b.seg(5, 3));
      if (b.hi) b.limb(mid, twig, 0.032 * L, 0.02 * L, 4);
    } else {
      const k = 0.05 * L * (0.8 + 0.7 * jitter(4, i));
      b.box([tip[0], tip[1] + k * 0.3, tip[2]], [k * 1.6, k * 1.6, k * 1.6], a, 0.4);
      if (b.hi) b.box([twig[0], twig[1] + k * 0.2, twig[2]], [k, k, k], a * 2, 0.6);
    }
  }
}

/** 森の木：仲間の木は engine/render3d/RenderPlan が周りに散らす。足元に下草。高さ 1・足元が原点の比で組む */
export function treeGeometry(kind: string, part: string, variant: number, lod: Lod): THREE.BufferGeometry {
  const b = new MeshBuilder(lod);
  const v = variant * 13 + 5;
  const tall = kind === 'tall';
  const wood = part === 'trunk';
  {
    const seed = v * 31;
    const p = (x: number, y: number, z: number): V3 => [x, y, z];
    const bend = 0.09 * (jitter(seed, 1) - 0.5);
    const bz = 0.09 * (jitter(seed, 2) - 0.5);
    const fork = tall ? 0.68 : 0.36;
    const r0 = tall ? 0.022 : 0.026;
    if (wood) {
      const rings: Ring[] = [
        { c: p(0, -0.07, 0), a: r0 * 1.9, shade: 0.5 },
        { c: p(0, -0.02, 0), a: r0 * 1.75, shade: 0.6 },
        { c: p(0, 0.025, 0), a: r0 * 1.35, shade: 0.75 },
        { c: p(bend * 0.4, fork * 0.35, bz * 0.3), a: r0 },
        { c: p(bend, fork * 0.7, bz), a: r0 * 0.86 },
        { c: p(bend * 0.8, fork, bz * 0.8), a: r0 * 0.74 },
        { c: p(bend * 0.8, fork + (tall ? 0.08 : 0.16), bz * 0.8), a: r0 * 0.35 },
      ];
      b.loft(b.hi ? rings : [rings[1], rings[3], rings[5]], b.pick(9, 6, 3));
      // 根張り
      for (let i = 0; i < b.pick(7, 5, 0); i++) {
        const a = i * 1.1 + v;
        const l = (tall ? 0.085 : 0.06) * (0.7 + 0.6 * jitter(seed, 20 + i));
        b.loft([{ c: p(Math.cos(a) * r0 * 0.5, tall ? 0.075 : 0.035, Math.sin(a) * r0 * 0.5), a: r0 * 0.4 }, { c: p(Math.cos(a) * l * 0.5, 0.018, Math.sin(a) * l * 0.5), a: r0 * 0.36, b: r0 * 0.6 }, { c: p(Math.cos(a + 0.2) * l, -0.05, Math.sin(a + 0.2) * l), a: r0 * 0.14 }], 4);
      }
    }
    const tips: { c: V3; r: number }[] = [];
    const n = b.hi ? (tall ? 5 : 6) : 3;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + jitter(seed, 5) * 6;
      const t = tall ? 0.9 + 0.12 * (i / n) : 0.72 + 0.5 * (i / n);
      const h = fork * t;
      const up = tall ? 0.5 + 0.5 * jitter(seed, 30 + i) : 0.35 + 0.85 * (i / n);
      branch(b, p(bend * 0.8, h, bz * 0.8), [Math.cos(a), up, Math.sin(a)], (tall ? 0.15 : 0.2) * (1.05 - 0.3 * (i / n)), r0 * 0.5, b.hi || !wood ? 1 : 0, seed + i, wood, tips, { fan: tall ? 0.95 : 0.8, rise: tall ? 0.15 : 0.35, leaf: (tall ? 0.085 : 0.1) });
    }
    if (!wood) {
      foliage(b, tips, { cell: tall ? (variant === 1 ? 'broad' : 'palm') : variant === 2 ? 'willow' : 'broad', near: 1100, mid: 320, far: 58, seed: seed + 3, center: p(0, tall ? 0.7 : 0.45, 0), size: tall ? 0.075 : 0.07, flat: tall ? 0.55 : 0.8 });
    }
  }
  if (!wood && b.hi) {
    // 下草：足元の低い茂み
    const n = b.pick(16, 8, 0);
    const low = Array.from({ length: n }, (_, i) => {
      const a = jitter(v, 60 + i) * 6.28;
      const r = 0.04 + 0.12 * jitter(v, 80 + i);
      return { c: [Math.cos(a) * r, 0.018, Math.sin(a) * r] as V3, r: 0.022 + 0.026 * jitter(v, 100 + i) };
    });
    foliage(b, low, { cell: tall ? 'frond' : 'broad', near: 150, mid: 50, far: 0, seed: v + 900, center: [0, -0.4, 0], size: 0.05 });
  } else if (tall && b.near)
    // 高木から垂れるつる
    for (let i = 0; i < 9; i++) {
      const a = i * 2.1 + v;
      const r = 0.05 + 0.13 * jitter(v, 120 + i);
      const y = 0.72 + 0.12 * jitter(v, 130 + i);
      b.sway = 0.3;
      b.loft([{ c: [Math.cos(a) * r, y, Math.sin(a) * r], a: 0.0022 }, { c: [Math.cos(a) * r * 1.1, y - 0.2, Math.sin(a) * r * 1.1], a: 0.0018 }, { c: [Math.cos(a) * r, y - 0.36 - 0.2 * jitter(v, 140 + i), Math.sin(a) * r], a: 0.0012 }], 3);
      b.sway = 0;
    }
  return b.build();
}
