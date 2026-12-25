/**
 * 草木の形：霧吸い苔・無影シダ・潮待ち草・黒木マングローブ・塩華アシ・灯籠海藻・塩晶珊瑚、森林の広葉樹・密林の高木・山の針葉樹
 */

import * as THREE from 'three';
import { jitter, MeshBuilder, type Ring, type V3 } from './MeshBuilder';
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
      b.blob([Math.cos(a) * r * L, H * 0.15, Math.sin(a) * r * W], [k * L, H * (0.8 + 0.9 * jitter(4, i)), k * W], 0.22, i, b.seg(1, 0), 0.55);
    }
    return;
  }
  for (let i = 0; i < b.seg(5, 2); i++) {
    const a = 1 + i * 2.1;
    b.crystal([Math.cos(a) * 0.22 * L, H * 0.5, Math.sin(a) * 0.22 * W], [Math.cos(a) * 0.5, 1.2, Math.sin(a) * 0.5], H * (1 + 0.9 * jitter(8, i)), 0.028 * L);
  }
}

/** 地面から直接生えるシダ：反った葉軸の左右に小葉が並ぶ */
export function fern(b: MeshBuilder, part: string, s: Size): void {
  const { H, L } = s;
  const n = b.seg(9, 5);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + jitter(1, i) * 0.5;
    const out: V3 = [Math.cos(a), 0, Math.sin(a)];
    const reach = L * (0.55 + 0.25 * jitter(2, i));
    const tall = H * (0.75 + 0.3 * jitter(3, i));
    const at = (t: number): V3 => [out[0] * reach * t, tall * (1.75 * t - 1.0 * t * t) * 1.25, out[2] * reach * t];
    if (part === 'stem') {
      b.sway = 0.25;
      b.loft([{ c: at(0), a: 0.012 * L, shade: 0.6 }, { c: at(0.5), a: 0.009 * L }, { c: at(1), a: 0.002 * L }], 3);
      continue;
    }
    const side: V3 = [-out[2], 0, out[0]];
    const m = b.seg(8, 1);
    if (!b.hi) {
      b.blade(at(0.08), [out[0] * reach, tall * 0.9, out[2] * reach], reach * 1.15, 0.24 * L, side, 0.3, 2, 0.5);
      continue;
    }
    for (let k = 0; k < m; k++) {
      const t = 0.18 + (0.8 * k) / m;
      const w = 0.2 * L * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12));
      for (const q of [1, -1]) b.blade(at(t), [side[0] * q + out[0] * 0.5, 0.12, side[2] * q + out[2] * 0.5], w, 0.075 * L, [out[0], 0.2, out[2]], 0.3, 1, 0.45 * t + 0.1);
    }
  }
}

/** 潮待ち草：細い葉の株 */
export function tideGrass(b: MeshBuilder, part: string, s: Size): void {
  const { L, H } = s;
  const n = part === 'leaf' ? b.seg(14, 5) : b.seg(3, 1);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4;
    const lean = part === 'leaf' ? 0.25 + 0.45 * jitter(1, i) : 0.08;
    b.blade([Math.cos(a) * 0.12 * L, 0, Math.sin(a) * 0.12 * L], [Math.cos(a) * lean, 1, Math.sin(a) * lean], H * (0.7 + 0.45 * jitter(2, i)), (part === 'leaf' ? 0.1 : 0.05) * L, [-Math.sin(a), 0, Math.cos(a)], 0.12, b.seg(3, 2), 0.8);
  }
}

/** 葉の茂み：角ばった塊の重なりと、縁の葉先 */
function canopy(b: MeshBuilder, c: V3, r: V3, clumps: number, seed: number, leaves: number): void {
  for (let i = 0; i < clumps; i++) {
    const a = i * 2.4 + seed;
    const q = i === 0 ? 0 : 0.68 * Math.sqrt(i / clumps);
    const up = (jitter(seed, i) - 0.35) * 0.75 * (1 - q * 0.6);
    const k = 0.52 + 0.2 * jitter(seed + 1, i);
    const p: V3 = [c[0] + Math.cos(a) * q * r[0], c[1] + up * r[1], c[2] + Math.sin(a) * q * r[2]];
    b.sway = 0.12;
    b.blob(p, [r[0] * k, r[1] * k * 0.95, r[2] * k], 0.26, seed * 7 + i, b.seg(1, 0), 0.42);
  }
  for (let i = 0; i < leaves; i++) {
    const a = jitter(seed + 2, i) * Math.PI * 2;
    const u = jitter(seed + 3, i) * 1.5 - 0.5;
    const k = Math.sqrt(Math.max(0, 1 - u * u * 0.8));
    const p: V3 = [c[0] + Math.cos(a) * k * r[0] * 0.86, c[1] + u * r[1] * 0.8, c[2] + Math.sin(a) * k * r[2] * 0.86];
    const len = r[0] * 0.24;
    b.blade(p, [Math.cos(a), u * 0.6 + 0.15 * (jitter(seed + 4, i) - 0.5), Math.sin(a)], len, len * 0.55, [-Math.sin(a), 0.5, Math.cos(a)], 0.25, 1, 0.2);
  }
  b.sway = 0;
}

/** 黒木マングローブ：タコの足のような気根・ねじれた黒い幹・まばらな暗い茂み */
export function mangrove(b: MeshBuilder, part: string, s: Size): void {
  const { L, H } = s;
  const knot: V3 = [0.02 * L, 0.24 * H, 0];
  const fork: V3 = [-0.03 * L, 0.5 * H, 0.02 * L];
  const tops: V3[] = [[0.27 * L, 0.72 * H, 0.05 * L], [-0.28 * L, 0.7 * H, -0.12 * L], [0.0, 0.84 * H, 0.22 * L], [0.03 * L, 0.8 * H, -0.27 * L]];
  switch (part) {
    case 'trunk':
      b.loft([{ c: [knot[0], 0.15 * H, 0], a: 0.05 * L, shade: 0.8 }, { c: knot, a: 0.055 * L }, { c: [0.05 * L, 0.37 * H, -0.02 * L], a: 0.04 * L }, { c: fork, a: 0.045 * L }], b.seg(7, 4));
      for (const t of b.hi ? tops : tops.slice(0, 2)) b.loft([{ c: fork, a: 0.032 * L }, { c: [(fork[0] + t[0]) * 0.55, (fork[1] + t[1]) * 0.49, (fork[2] + t[2]) * 0.55], a: 0.022 * L }, { c: t, a: 0.007 * L }], b.seg(5, 3));
      return;
    case 'root': {
      const n = b.seg(11, 5);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + jitter(1, i) * 0.4;
        const r = L * (0.24 + 0.2 * jitter(2, i));
        const y0 = H * (0.13 + 0.14 * jitter(3, i));
        const rings: Ring[] = [
          { c: [knot[0], y0, 0], a: 0.026 * L },
          { c: [Math.cos(a) * r * 0.5, y0 * 0.86, Math.sin(a) * r * 0.5], a: 0.018 * L },
          { c: [Math.cos(a) * r * 0.88, y0 * 0.42, Math.sin(a) * r * 0.88], a: 0.013 * L },
          { c: [Math.cos(a) * r, -0.02 * H, Math.sin(a) * r], a: 0.01 * L, shade: 0.7 },
        ];
        b.loft(rings, b.seg(5, 3));
        if (b.hi) b.limb([Math.cos(a) * r * 0.62, y0 * 0.76, Math.sin(a) * r * 0.62], [Math.cos(a + 0.35) * r * 0.74, -0.02 * H, Math.sin(a + 0.35) * r * 0.74], 0.012 * L, 0.007 * L, 4);
      }
      return;
    }
    case 'canopy':
      tops.forEach((t, i) => canopy(b, [t[0], t[1] + 0.05 * H, t[2]], [0.25 * L, 0.115 * H, 0.23 * L], b.seg(4, 2), 11 + i, b.seg(26, 0)));
      return;
  }
}

/** 塩華アシ：穂先に塩の綿毛 */
export function reed(b: MeshBuilder, part: string, s: Size): void {
  const { L, H } = s;
  const n = b.seg(5, 2);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4;
    const h = H * (0.72 + 0.26 * jitter(1, i));
    const tip: V3 = [Math.cos(a) * L * (0.5 + 0.7 * jitter(2, i)), h, Math.sin(a) * L * (0.5 + 0.7 * jitter(3, i))];
    const root: V3 = [Math.cos(a) * 0.4 * L, 0, Math.sin(a) * 0.4 * L];
    b.swayAt = (p) => 0.9 * (p[1] / H) ** 2;
    if (part === 'stem') {
      b.loft([{ c: root, a: 0.055 * L, shade: 0.6 }, { c: tip, a: 0.03 * L }], 3);
      for (let k = 0; k < b.seg(3, 1); k++) {
        const t = 0.15 + 0.22 * k;
        const q = a + k * 2;
        b.blade([root[0] + (tip[0] - root[0]) * t, h * t, root[2] + (tip[2] - root[2]) * t], [Math.cos(q) * 0.5, 1, Math.sin(q) * 0.5], H * 0.36, L * 0.22, [-Math.sin(q), 0, Math.cos(q)], 0.45, b.seg(3, 1));
      }
    } else {
      b.blob([tip[0], tip[1] + 0.05 * H, tip[2]], [0.26 * L, 0.075 * H, 0.26 * L], 0.4, i, 0, 0.8);
      if (b.hi) b.blob([tip[0] + 0.05 * L, tip[1] - 0.01 * H, tip[2]], [0.2 * L, 0.04 * H, 0.2 * L], 0.4, i + 9, 0, 0.8);
    }
  }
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
        b.blob([p[0] + Math.cos(a) * r * 1.3, p[1], p[2] + Math.sin(a) * r * 1.3], [r, r * 1.05, r], 0.02, i, b.seg(1, 0), 0.85);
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

/** 森の木（1本で木立ひとつ）：kind ごとに幹と茂み。高さ 1・足元が原点の比で組む */
export function treeGeometry(kind: string, part: string, variant: number, hi: boolean): THREE.BufferGeometry {
  const b = new MeshBuilder(hi);
  const v = variant * 13;
  const tall = kind === 'tall';
  if (part === 'trunk') {
    const bend = 0.05 * (jitter(v, 1) - 0.5);
    const top = tall ? 0.8 : 0.5;
    b.loft([{ c: [0, -0.01, 0], a: tall ? 0.045 : 0.05, shade: 0.55 }, { c: [bend * 0.4, 0.09, 0], a: 0.026, shade: 0.8 }, { c: [bend, top * 0.6, bend], a: 0.021 }, { c: [bend * 0.5, top, 0], a: 0.015 }], b.seg(7, 4));
    const n = b.seg(5, 2);
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + v;
      const r = tall ? 0.2 : 0.22;
      b.limb([bend * 0.6, top * (0.78 + 0.05 * i), 0], [Math.cos(a) * r, top + (tall ? 0.07 : 0.14), Math.sin(a) * r], 0.011, 0.004, b.seg(4, 3));
    }
    if (tall && b.hi) for (let i = 0; i < 5; i++) b.blade([0, 0.11, 0], [Math.cos(i * 1.26), -1.3, Math.sin(i * 1.26)], 0.14, 0.05, [0, 1, 0], 0, 1);
    return b.build();
  }
  if (tall) {
    // 高木：傘のように広がる茂みが2〜3段
    const n = b.seg(5, 3);
    for (let i = 0; i < n; i++) {
      const a = i * 2.2 + v;
      const q = i === 0 ? 0 : 0.17;
      canopy(b, [Math.cos(a) * q, 0.9 - 0.06 * i, Math.sin(a) * q], [0.2, 0.075, 0.2], b.seg(4, 2), v + i, b.seg(14, 0));
    }
  } else canopy(b, [0, 0.69, 0], [0.33, 0.3, 0.33], b.seg(9, 5), v + 2, b.seg(56, 0));
  return b.build();
}
