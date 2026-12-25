/**
 * 海の生き物の形：魚（鏡ウロコイワシ・発光小魚・回遊魚）・鋏鮫・塩食いウツボ・深淵の海竜・殻背カメ・二息ガニ
 */

import { jitter, type MeshBuilder, type Ring, type V3 } from './MeshBuilder';
import type { Size } from './CreatureGeometry';

/** 三日月の尾びれ・背びれ・胸びれ（薄い三角の面。根元 a-b、先 tip、後ろのえぐれ notch） */
function fin(b: MeshBuilder, a: V3, c: V3, tip: V3, notch: V3): void {
  b.tri(a, c, notch, 0.8, 0.8, 0.95);
  b.tri(a, notch, tip, 0.8, 0.95, 1.1);
}

export function fish(b: MeshBuilder, part: string, s: Size): void {
  const { L, H, W } = s;
  const y = H / 2;
  const ring = (x: number, h: number, w: number, dy = 0, shade = 1): Ring => ({ c: [x * L, y + dy * H, 0], a: (w * W) / 2, b: (h * H) / 2, shade });
  // 揺れやすさは尾へ向かうほど大きい（泳ぐうねり）
  b.swayAt = (p) => Math.max(0, 0.35 - p[0] / L) * 0.8;
  switch (part) {
    case 'scale':
      b.loft([ring(0.5, 0.12, 0.2, 0.02), ring(0.38, 0.62, 0.8), ring(0.14, 1, 1), ring(-0.14, 0.78, 0.74), ring(-0.36, 0.26, 0.3), ring(-0.4, 0.2, 0.2)], b.seg(7, 4));
      return;
    case 'body':
      // 腹の明るい所（身）。光る小魚は体がこの身だけなので全身を組む
      if (W / L < 0.17 && L < 0.1) b.loft([ring(0.5, 0.15, 0.3), ring(0.3, 0.9, 1), ring(-0.1, 0.8, 0.8), ring(-0.4, 0.15, 0.2)], b.seg(5, 3));
      else b.loft([ring(0.4, 0.3, 0.6, -0.18), ring(0.12, 0.62, 0.9, -0.24), ring(-0.24, 0.32, 0.5, -0.14)], b.seg(5, 3));
      return;
    case 'fin':
      fin(b, [-0.38 * L, y + 0.08 * H, 0], [-0.38 * L, y - 0.08 * H, 0], [-0.52 * L, y + 0.55 * H, 0], [-0.43 * L, y, 0]);
      fin(b, [-0.38 * L, y + 0.08 * H, 0], [-0.38 * L, y - 0.08 * H, 0], [-0.52 * L, y - 0.55 * H, 0], [-0.43 * L, y, 0]);
      fin(b, [0.1 * L, y + 0.46 * H, 0], [-0.1 * L, y + 0.4 * H, 0], [-0.1 * L, y + 0.78 * H, 0], [-0.08 * L, y + 0.5 * H, 0]);
      for (const z of [1, -1]) fin(b, [0.2 * L, y - 0.1 * H, z * 0.42 * W], [0.12 * L, y - 0.16 * H, z * 0.42 * W], [0.04 * L, y - 0.34 * H, z * 0.95 * W], [0.1 * L, y - 0.2 * H, z * 0.55 * W]);
      return;
    case 'glow':
      b.loft([ring(0.42, 0.3, 0.5, -0.1), ring(0.1, 0.6, 1.1, -0.12), ring(-0.4, 0.2, 0.4)], b.seg(5, 3));
      fin(b, [-0.36 * L, y + 0.1 * H, 0], [-0.36 * L, y - 0.1 * H, 0], [-0.55 * L, y + 0.5 * H, 0], [-0.44 * L, y, 0]);
      fin(b, [-0.36 * L, y + 0.1 * H, 0], [-0.36 * L, y - 0.1 * H, 0], [-0.55 * L, y - 0.5 * H, 0], [-0.44 * L, y, 0]);
      return;
  }
}

/** 鋏鮫：頭部全体が上下一対の長く平たい刃状の顎（確定した見た目）。胴は鮫、ひれは鎌のように反る */
export function shark(b: MeshBuilder, part: string, s: Size): void {
  const { L, H, W } = s;
  const y = H * 0.5;
  const ring = (x: number, h: number, w: number, dy = 0, shade = 1): Ring => ({ c: [x * L, y + dy * H, 0], a: (w * W) / 2, b: (h * H) / 2, shade });
  b.swayAt = (p) => Math.max(0, 0.1 - p[0] / L) * 0.55;
  const jaw = (up: 1 | -1): void => {
    // 付け根は胴の太さ、先へ長く細る。間は開いている
    const open = 0.075 * up;
    const seg = b.seg(6, 4);
    b.swayAt = null;
    b.loft(
      [
        { c: [0.15 * L, y + up * 0.17 * H, 0], a: W * 0.42, b: H * 0.2, shade: 0.85 },
        { c: [0.27 * L, y + (0.17 * up + open * 0.6) * H, 0], a: W * 0.34, b: H * 0.13 },
        { c: [0.42 * L, y + (0.15 * up + open * 1.6) * H, 0], a: W * 0.19, b: H * 0.075 },
        { c: [0.6 * L, y + (0.13 * up + open * 2.6) * H, 0], a: W * 0.03, b: H * 0.012, shade: 1.15 },
      ],
      seg
    );
    const n = b.seg(11, 4);
    for (const z of [1, -1])
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const x = (0.26 + 0.29 * t) * L;
        const yy = y + (0.09 * up + open * (0.6 + 1.9 * t)) * H;
        const zz = z * W * (0.27 - 0.23 * t);
        const h = 0.055 * H * (1 - 0.55 * t);
        b.tri([x, yy, zz], [x + 0.017 * L, yy, zz * 0.97], [x + 0.008 * L, yy - up * h * 1.6, zz], 0.95, 0.95, 1.2);
      }
  };
  switch (part) {
    case 'jaw_blade_upper':
      jaw(1);
      return;
    case 'jaw_blade_lower':
      jaw(-1);
      return;
    case 'skin':
      b.loft([ring(0.24, 0.58, 0.8, 0.1), ring(0.13, 0.86, 0.98, 0.04), ring(-0.05, 0.94, 1, 0.02), ring(-0.24, 0.64, 0.66, 0.04), ring(-0.4, 0.24, 0.26, 0.06), ring(-0.46, 0.17, 0.12, 0.07)], b.seg(9, 5));
      return;
    case 'body':
      // 腹の淡い面
      b.loft([ring(0.2, 0.4, 0.62, -0.2), ring(0.02, 0.6, 0.8, -0.22), ring(-0.2, 0.36, 0.5, -0.14), ring(-0.36, 0.12, 0.16, 0)], b.seg(7, 4));
      return;
    case 'fin': {
      const t = 0.012 * L;
      for (const o of b.hi ? [-t / 2, t / 2] : [0]) {
        fin(b, [0.02 * L, y + 0.45 * H, o], [-0.12 * L, y + 0.38 * H, o], [-0.13 * L, y + 1.0 * H, 0], [-0.1 * L, y + 0.55 * H, o]);
        fin(b, [-0.42 * L, y + 0.12 * H, o], [-0.46 * L, y + 0.02 * H, o], [-0.57 * L, y + 0.95 * H, 0], [-0.49 * L, y + 0.15 * H, o]);
        fin(b, [-0.42 * L, y + 0.12 * H, o], [-0.46 * L, y + 0.02 * H, o], [-0.54 * L, y - 0.52 * H, 0], [-0.49 * L, y + 0.05 * H, o]);
        for (const z of [1, -1]) {
          fin(b, [0.12 * L, y - 0.18 * H + o, z * 0.42 * W], [0.0, y - 0.26 * H + o, z * 0.42 * W], [-0.08 * L, y - 0.66 * H, z * 1.35 * W], [0.01 * L, y - 0.34 * H + o, z * 0.62 * W]);
          fin(b, [-0.22 * L, y - 0.2 * H + o, z * 0.24 * W], [-0.29 * L, y - 0.18 * H + o, z * 0.22 * W], [-0.33 * L, y - 0.44 * H, z * 0.6 * W], [-0.28 * L, y - 0.24 * H + o, z * 0.32 * W]);
        }
      }
      return;
    }
  }
}

/** くねる体（ウツボ・海竜）。海竜は岩のような鱗・背の棘・ひれ・結晶を持つ */
export function serpent(b: MeshBuilder, id: string, part: string, s: Size): void {
  const { L, H, W } = s;
  const wyrm = id === 'abyss_wyrm';
  const n = b.seg(wyrm ? 22 : 14, 8);
  // 体の芯：前へ進む波（横のくねり）と、海竜は首をもたげる
  const core = (t: number): V3 => {
    const x = (0.4 - 0.9 * t) * L;
    const zz = Math.sin(t * Math.PI * 3.1) * W * (wyrm ? 1.25 : 0.95) * Math.min(1, t * 4);
    const yy = H * 0.5 + (wyrm ? H * 0.55 * Math.max(0, 0.3 - t) * 3 : 0);
    return [x, yy, zz];
  };
  const rad = (t: number): number => (t < 0.08 ? 0.8 + t * 2.5 : 1 - 0.93 * ((t - 0.08) / 0.92) ** 1.7);
  b.swayAt = (p) => Math.max(0, 0.42 - p[0] / L) * 0.5;
  const rw = W * (wyrm ? 0.4 : 0.42);
  const rh = H * (wyrm ? 0.38 : 0.46);
  const h0 = core(0);
  const hw = rw * (wyrm ? 1.0 : 0.95);
  const hh = rh * (wyrm ? 0.95 : 0.95);
  const headL = wyrm ? 0.115 * L : 0.12 * L;
  switch (part) {
    case 'scale':
    case 'skin': {
      const rings = Array.from({ length: n }, (_, i): Ring => {
        const t = i / (n - 1);
        // 鱗の節：1つおきに少し太く
        const k = wyrm && i % 2 ? 1.07 : 1;
        return { c: core(t), a: rw * rad(t) * k, b: rh * rad(t) * k, shade: i % 2 ? 0.86 : 1 };
      });
      b.loft(rings, b.seg(wyrm ? 9 : 7, 5));
      // 頭（上あご）と下あご
      b.loft([{ c: h0, a: hw, b: hh }, { c: [h0[0] + headL * 0.35, h0[1] + hh * 0.18, 0], a: hw * 0.95, b: hh * 0.75 }, { c: [h0[0] + headL * 0.8, h0[1] + hh * 0.12, 0], a: hw * 0.55, b: hh * 0.42 }, { c: [h0[0] + headL * 1.05, h0[1] + hh * 0.02, 0], a: hw * 0.34, b: hh * 0.26, shade: 0.85 }], b.seg(8, 5));
      b.loft([{ c: [h0[0], h0[1] - hh * 0.4, 0], a: hw * 0.8, b: hh * 0.45 }, { c: [h0[0] + headL * 0.5, h0[1] - hh * 0.75, 0], a: hw * 0.55, b: hh * 0.24 }, { c: [h0[0] + headL * 0.92, h0[1] - hh * 0.92, 0], a: hw * 0.25, b: hh * 0.13, shade: 0.8 }], b.seg(7, 4));
      if (wyrm) {
        // 背の棘と、頭の後ろのえら飾り
        const m = b.seg(20, 9);
        for (let i = 0; i < m; i++) {
          const t = 0.02 + (0.9 * i) / m;
          const c = core(t);
          const r = rh * rad(t);
          const len = H * (0.42 - 0.3 * t) * (0.8 + 0.4 * jitter(5, i));
          b.blade([c[0] + 0.01 * L, c[1] + r * 0.88, c[2]], [-0.75, 1, 0], len, len * 0.5, [1, 0.5, 0], 0, 2);
        }
        for (const z of [1, -1]) for (const k of b.hi ? [0.5, 0, -0.45] : [0.2]) b.blade([h0[0] + headL * 0.05, h0[1] + hh * k, z * hw * 0.8], [-0.9, k * 0.5, z * 0.6], H * 0.62, H * 0.2, [0.2, 1, 0], 0, 2);
      } else {
        // 背びれが体に沿って続く
        for (let i = 0; i + 1 < n; i++) {
          const a = core(i / (n - 1));
          const c = core((i + 1) / (n - 1));
          const ra = rh * rad(i / (n - 1));
          const rc = rh * rad((i + 1) / (n - 1));
          const up = 0.3 * H;
          b.quad([a[0], a[1] + ra * 0.9, a[2]], [c[0], c[1] + rc * 0.9, c[2]], [c[0], c[1] + rc + up * 0.8, c[2]], [a[0], a[1] + ra + (i ? up * 0.8 : 0), a[2]], 0.75, 0.75, 1.1, 1.1);
        }
      }
      return;
    }
    case 'body':
      // 口の中と腹
      b.loft([{ c: [h0[0] + headL * 0.05, h0[1] - hh * 0.25, 0], a: hw * 0.6, b: hh * 0.4 }, { c: [h0[0] + headL * 0.75, h0[1] - hh * 0.42, 0], a: hw * 0.3, b: hh * 0.24 }], 5);
      b.loft(Array.from({ length: 6 }, (_, i): Ring => { const t = 0.04 + i * 0.12; const c = core(t); return { c: [c[0], c[1] - rh * rad(t) * 0.35, c[2]], a: rw * rad(t) * 0.7, b: rh * rad(t) * 0.72 }; }), b.seg(6, 4));
      return;
    case 'eye':
      for (const z of [1, -1]) b.blob([h0[0] + headL * 0.42, h0[1] + hh * 0.5, z * hw * 0.78], [hh * 0.15, hh * 0.13, hw * 0.1], 0, 1, 0, 1);
      return;
    case 'fang':
      for (const z of [1, -1])
        for (const k of b.hi ? [0.55, 0.7, 0.85, 0.97] : [0.8]) {
          const x = h0[0] + headL * k;
          const zz = z * hw * (0.72 - 0.42 * k);
          const len = hh * (k > 0.8 ? 0.62 : 0.4);
          b.limb([x, h0[1] - hh * 0.2, zz], [x - len * 0.15, h0[1] - hh * 0.2 - len, zz], len * 0.13, len * 0.02, 4);
          if (b.hi) b.limb([x - headL * 0.05, h0[1] - hh * 0.8, zz * 0.9], [x, h0[1] - hh * 0.8 + len * 0.8, zz * 0.9], len * 0.12, len * 0.02, 4);
        }
      return;
    case 'bone': {
      // 海竜の体に育った記憶の結晶（骨に根を張り、背から突き出す）と、骨の張るひれ
      const at = b.hi ? [0.12, 0.3, 0.52, 0.7] : [0.3];
      for (const [i, t] of at.entries()) {
        const c = core(t);
        const r = rh * rad(t);
        for (let k = 0; k < b.seg(6, 2); k++) b.crystal([c[0] + (jitter(k, i) - 0.5) * 0.06 * L, c[1] + r * 0.7, c[2] + (jitter(k, i + 9) - 0.5) * rw], [(jitter(k, i + 3) - 0.5) * 1.2, 1, (jitter(k, i + 6) - 0.5) * 1.2], H * (0.22 + 0.4 * jitter(k, i + 1)), H * 0.05);
      }
      const p = core(0.17);
      for (const z of [1, -1])
        for (let k = 0; k < b.seg(5, 2); k++) b.blade([p[0], p[1] - rh * 0.3, p[2] + z * rw * 0.8], [-0.7 - 0.12 * k, -0.9 + 0.36 * k, z * 1.1], H * (1.25 - 0.12 * k), H * 0.34, [1, 0.6, 0], 0.1, 2, 0.3);
      return;
    }
  }
}

export function turtle(b: MeshBuilder, part: string, s: Size): void {
  const { L, H, W } = s;
  switch (part) {
    case 'carapace': {
      const seg = b.seg(10, 6);
      b.loft([{ c: [0, H * 0.34, 0], a: W * 0.36, b: L * 0.36, shade: 0.6 }, { c: [0, H * 0.42, 0], a: W * 0.48, b: L * 0.46, shade: 0.85 }, { c: [0, H * 0.72, 0], a: W * 0.39, b: L * 0.36 }, { c: [0, H * 0.94, 0], a: W * 0.2, b: L * 0.19, shade: 1.1 }, { c: [0, H * 1.0, 0], a: W * 0.07, b: L * 0.07, shade: 1.15 }], seg);
      // 背に育った珊瑚
      if (b.hi) for (let i = 0; i < 7; i++) b.crystal([(jitter(1, i) - 0.6) * 0.45 * L, H * 0.82, (jitter(2, i) - 0.5) * 0.45 * W], [jitter(3, i) - 0.5, 1.4, jitter(4, i) - 0.5], H * (0.25 + 0.35 * jitter(5, i)), 0.022 * L);
      return;
    }
    case 'body':
      b.loft([{ c: [0.38 * L, H * 0.42, 0], a: 0.09 * W, b: 0.14 * H }, { c: [0.5 * L, H * 0.52, 0], a: 0.1 * W, b: 0.17 * H }, { c: [0.6 * L, H * 0.48, 0], a: 0.05 * W, b: 0.09 * H }], b.seg(7, 4));
      return;
    case 'flipper':
      b.swayAt = (p) => Math.abs(p[2] / W) * 0.5;
      for (const z of [1, -1]) {
        b.blade([0.26 * L, H * 0.38, z * 0.3 * W], [-0.35, -0.2, z], 0.55 * W, 0.2 * L, [1, 0, z * 0.3], 0.1, b.seg(3, 2), 0.5);
        b.blade([-0.32 * L, H * 0.36, z * 0.24 * W], [-0.8, -0.15, z * 0.7], 0.27 * W, 0.13 * L, [0.6, 0, -z * 0.6], 0, 2, 0.3);
      }
      return;
  }
}

/** 記憶クラゲ（脅威だけの形）：伏せた椀の傘・垂れて揺れる触手・傘の内の淡い光 */
export function jelly(b: MeshBuilder, part: string, s: Size): void {
  const { H, W } = s;
  switch (part) {
    case 'bell': {
      const seg = b.seg(10, 6);
      b.loft([{ c: [0, H * 0.58, 0], a: W * 0.5, shade: 0.7 }, { c: [0, H * 0.72, 0], a: W * 0.47, shade: 0.9 }, { c: [0, H * 0.9, 0], a: W * 0.32 }, { c: [0, H, 0], a: W * 0.08, shade: 1.15 }], seg);
      return;
    }
    case 'tentacle': {
      // 先ほど大きく揺れる
      b.swayAt = (p) => Math.max(0, 0.6 - p[1] / H);
      const n = b.seg(8, 5);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const x = Math.cos(a) * W * 0.34;
        const z = Math.sin(a) * W * 0.34;
        const len = H * (0.42 + 0.18 * jitter(31, i));
        const mid: V3 = [x * 1.25, H * 0.6 - len * 0.5, z * 1.25];
        b.limb([x, H * 0.62, z], mid, W * 0.035, W * 0.025, b.seg(4, 3));
        b.limb(mid, [x * 0.95 + (jitter(32, i) - 0.5) * W * 0.2, H * 0.6 - len, z * 0.95 + (jitter(33, i) - 0.5) * W * 0.2], W * 0.025, W * 0.006, b.seg(4, 3));
      }
      b.swayAt = null;
      return;
    }
    case 'glow':
      b.blob([0, H * 0.6, 0], [W * 0.22, H * 0.09, W * 0.22], 0, 1, b.seg(1, 0), 1);
      return;
  }
}

/** 二息ガニ：岩に擬態した甲羅と、大小のはさみ */
export function crab(b: MeshBuilder, part: string, s: Size): void {
  const { L, H, W } = s;
  // 抱えて帰る食料の包み（量の段 1〜3）：甲の上に積む
  if (part.startsWith('loot')) {
    const at: V3[] = [[-0.04 * L, H * 1.2, 0], [-0.22 * L, H * 1.15, 0.22 * W], [-0.1 * L, H * 1.65, -0.08 * W]];
    for (let i = 0; i < Number(part.slice(4)); i++) b.blob(at[i], [L * 0.2, H * 0.34, W * 0.17], 0.18, 60 + i, b.seg(1, 0));
    return;
  }
  switch (part) {
    case 'shell':
      b.blob([0, H * 0.6, 0], [L * 0.36, H * 0.36, W * 0.34], 0.2, 7, b.seg(1, 0));
      if (b.hi) for (let i = 0; i < 6; i++) b.blob([(jitter(1, i) - 0.55) * 0.4 * L, H * 0.88, (jitter(2, i) - 0.5) * 0.4 * W], [0.07 * L, 0.12 * H, 0.06 * L], 0.35, i, 0);
      return;
    case 'claw':
      for (const z of [1, -1]) {
        const k = z > 0 ? 1.15 : 0.85;
        b.limb([0.22 * L, H * 0.5, z * 0.26 * W], [0.42 * L, H * 0.55, z * 0.4 * W], 0.035 * L, 0.045 * L);
        b.blob([0.5 * L, H * 0.6, z * 0.34 * W], [0.12 * L * k, 0.24 * H * k, 0.07 * W * k], 0.12, 3, 0);
        b.limb([0.56 * L, H * 0.7, z * 0.32 * W], [0.72 * L * (0.93 + 0.07 * k), H * 0.62, z * 0.22 * W], 0.04 * L * k, 0.006 * L, 4);
        b.limb([0.56 * L, H * 0.5, z * 0.32 * W], [0.7 * L, H * 0.52, z * 0.22 * W], 0.03 * L * k, 0.006 * L, 4);
      }
      return;
    case 'leg':
      for (const z of [1, -1])
        for (const [i, fx] of [0.12, -0.02, -0.16, -0.28].entries()) {
          b.gait = i % 2 ? z : -z;
          const knee: V3 = [fx * 1.25 * L, H * 0.85, z * 0.46 * W];
          b.limb([fx * L, H * 0.5, z * 0.24 * W], knee, 0.03 * L, 0.022 * L, b.seg(5, 3));
          b.limb(knee, [fx * 1.5 * L, 0, z * 0.6 * W], 0.022 * L, 0.004 * L, b.seg(5, 3));
        }
      b.gait = 0;
      return;
    case 'eye':
      for (const z of [1, -1]) {
        b.limb([0.3 * L, H * 0.75, z * 0.07 * W], [0.35 * L, H * 1.05, z * 0.09 * W], 0.01 * L, 0.01 * L, 4);
        b.blob([0.35 * L, H * 1.1, z * 0.09 * W], [0.022 * L, 0.05 * H, 0.022 * L], 0, 1, 0, 1);
      }
      return;
  }
}
