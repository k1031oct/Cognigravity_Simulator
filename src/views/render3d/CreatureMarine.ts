/**
 * 海の生き物の形：魚（鏡ウロコイワシ・発光小魚・回遊魚）・鋏鮫・塩食いウツボ・深淵の海竜・殻背カメ・二息ガニ
 */

import { jitter, type MeshBuilder, type Ring, type V3, wobble } from './MeshBuilder';
import { Sculpt } from './Sculpt';
import type { Size } from './CreatureGeometry';

/** 曲線（始点・張り出し・終点）上の点 */
const bow = (a: V3, m: V3, c: V3, t: number): V3 => {
  const [p, q, r] = [(1 - t) * (1 - t), 2 * t * (1 - t), t * t];
  return [a[0] * p + m[0] * q + c[0] * r, a[1] * p + m[1] * q + c[1] * r, a[2] * p + m[2] * q + c[2] * r];
};

/** ひれ：前縁 a→tip は弧を描いて反り、後縁 c→tip はえぐれる（notch の近くを通る）。根元が厚く、縁は薄い。rays はひれすじの数 */
function fin(b: MeshBuilder, a: V3, c: V3, tip: V3, notch: V3, thick = 0, rays = 0): void {
  if (!b.hi) {
    b.tri(a, c, notch, 0.8, 0.8, 0.95);
    b.tri(a, notch, tip, 0.8, 0.95, 1.1);
    return;
  }
  const u: V3 = [tip[0] - a[0], tip[1] - a[1], tip[2] - a[2]];
  const v: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const cr: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const cl = Math.hypot(...cr) || 1;
  const span = Math.hypot(...u);
  const th = thick || Math.hypot(...v) * 0.09;
  // 前縁の張り出し：根元の前縁から、先の向きへ少しふくらむ
  const lead: V3 = [a[0] + u[0] * 0.5 - v[0] * 0.18, a[1] + u[1] * 0.5 - v[1] * 0.18, a[2] + u[2] * 0.5 - v[2] * 0.18];
  const rows = b.pick(12, 6, 2);
  const cols = rays ? b.pick(rays * 2, rays, 3) : b.pick(8, 5, 3);
  const at = (i: number, j: number, side: number): V3 => {
    const t = i / rows;
    const q = j / cols;
    const f = bow(a, lead, tip, t);
    const g = bow(c, notch, tip, t);
    const d = side * th * Math.sin(Math.PI * Math.min(1, q * 0.88 + 0.06)) ** 0.8 * (1 - t * 0.85) * (rays && j % 2 ? 0.55 : 1);
    return [f[0] + (g[0] - f[0]) * q + (cr[0] / cl) * d, f[1] + (g[1] - f[1]) * q + (cr[1] / cl) * d, f[2] + (g[2] - f[2]) * q + (cr[2] / cl) * d];
  };
  const lit = (i: number, j: number): number => (0.78 + 0.3 * (i / rows)) * (rays && j % 2 ? 0.8 : 1) * (0.96 + 0.08 * jitter(Math.round(span * 97), i * 13 + j));
  for (const side of [1, -1])
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < cols; j++) {
        const q: [V3, V3, V3, V3] = [at(i, j, side), at(i, j + 1, side), at(i + 1, j + 1, side), at(i + 1, j, side)];
        const l = [lit(i, j), lit(i, j + 1), lit(i + 1, j + 1), lit(i + 1, j)];
        if (side > 0) b.quad(q[3], q[2], q[1], q[0], l[3], l[2], l[1], l[0]);
        else b.quad(q[0], q[1], q[2], q[3], l[0], l[1], l[2], l[3]);
      }
}

/** 背が濃く腹が淡い塗り（海の生き物に共通）。まだらを少し混ぜる */
const counter = (y: number, h: number, dark: number, pale: number, spot = 0.18) => (p: V3): V3 => {
  const t = Math.max(0, Math.min(1, 0.5 - ((p[1] - y) / h) * 1.5));
  const n = 1 + spot * 2 * (wobble(p[0] / h * 2 + 20, p[1] / h * 2 + 20, p[2] / h * 2 + 20, 5) - 0.5);
  const k = (dark + (pale - dark) * t * t * (3 - 2 * t)) * n;
  return [k, k, k * (1 - 0.03 * t)];
};

export function fish(b: MeshBuilder, part: string, s: Size): void {
  const { L, H, W } = s;
  const y = H / 2;
  const ring = (x: number, h: number, w: number, dy = 0, shade = 1): Ring => ({ c: [x * L, y + dy * H, 0], a: (w * W) / 2, b: (h * H) / 2, shade });
  // 揺れやすさは尾へ向かうほど大きい（泳ぐうねり）
  b.swayAt = (p) => Math.max(0, 0.35 - p[0] / L) * 0.8;
  switch (part) {
    case 'scale':
      b.loft([ring(0.5, 0.12, 0.2, 0.02), ring(0.46, 0.36, 0.5, 0.01), ring(0.36, 0.68, 0.84), ring(0.27, 0.86, 0.98, 0, 0.7), ring(0.25, 0.86, 0.94), ring(0.1, 1, 1), ring(-0.14, 0.78, 0.74), ring(-0.36, 0.26, 0.3), ring(-0.41, 0.24, 0.16)], b.seg(7, 4));
      // 目
      if (b.hi) for (const z of [1, -1]) { b.shade = 0.12; b.blob([0.39 * L, y + 0.1 * H, z * 0.36 * W], [0.022 * L, 0.022 * L, 0.1 * W], 0, 1, 1, 1); b.shade = 1; }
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
  const sway = (p: V3): number => Math.max(0, 0.1 - p[0] / L) * 0.55;
  const jaw = (up: 1 | -1): void => {
    // 付け根は胴の太さ、先へ長く細る。間は開いている。上下に平たく、噛み合う縁は刃のように立つ
    const open = 0.075 * up;
    const mid = (t: number): V3 => [(0.13 + 0.48 * t) * L, y + ((0.17 - 0.05 * t) * up + open * 2.6 * t) * H, 0];
    const j = new Sculpt(b.pick(110, 56, 22));
    j.bone(
      [0, 0.18, 0.4, 0.7, 1].map((t, i) => ({ c: mid(t), a: W * [0.4, 0.36, 0.25, 0.13, 0.03][i], b: H * [0.17, 0.13, 0.085, 0.05, 0.014][i] })),
      { k: 0.02 * L }
    );
    // 背すじの稜と、歯ぐきの盛り上がり
    j.bone([0.05, 0.4, 0.95].map((t, i) => ({ c: [mid(t)[0], mid(t)[1] + up * H * [0.13, 0.07, 0.012][i], 0] as V3, a: W * [0.1, 0.05, 0.015][i], b: H * 0.03 })), { k: 0.02 * L });
    b.solid(j.solid({ paint: (p) => {
      // 付け根は皮の色が残り、刃先は骨のように明るい。縦に細い擦り傷
      const t = Math.max(0, Math.min(1, (p[0] / L - 0.14) / 0.2));
      const g = (0.42 + 0.62 * t) * (0.86 + 0.28 * wobble(p[0] / L * 5 + 9, p[1] / H * 14 + 9, p[2] / W * 14 + 9, 8));
      return [g, g, g * (1.06 - 0.08 * t)];
    } }));
    const n = b.pick(24, 14, 5);
    for (const z of [1, -1])
      for (let i = 0; i < n; i++) {
        const t = 0.24 + (0.7 * (i + 0.3 * jitter(3, i))) / n;
        const c = mid(t);
        const h = 0.075 * H * (1 - 0.5 * t) * (0.75 + 0.5 * jitter(4, i));
        const base: V3 = [c[0], c[1] - up * H * (0.1 - 0.085 * t), z * W * (0.29 - 0.265 * t)];
        // 後ろへ反る歯
        b.loft([{ c: base, a: h * 0.22, b: h * 0.34, shade: 0.85 }, { c: [base[0] - h * 0.12, base[1] - up * h * 0.7, base[2]], a: h * 0.13, b: h * 0.2, shade: 1.15 }, { c: [base[0] - h * 0.42, base[1] - up * h * 1.35, base[2]], a: h * 0.02, b: h * 0.03, shade: 1.25 }], b.pick(5, 4, 3));
      }
  };
  switch (part) {
    case 'jaw_blade_upper':
      jaw(1);
      return;
    case 'jaw_blade_lower':
      jaw(-1);
      return;
    case 'skin': {
      const k = new Sculpt(b.pick(130, 64, 26));
      k.bone([ring(0.22, 0.62, 0.84, 0.06), ring(0.1, 0.92, 1, 0.02), ring(-0.05, 0.96, 0.98, 0.01), ring(-0.24, 0.6, 0.62, 0.03), ring(-0.4, 0.22, 0.26, 0.06), ring(-0.47, 0.17, 0.12, 0.07)], { k: 0.03 * L });
      // 眼の上の張り出し、尾の付け根の稜、ひれの付け根の肉
      k.pair((z) => k.ball([0.17 * L, y + 0.26 * H, z * 0.3 * W], [0.06 * L, 0.06 * H, 0.07 * W], { k: 0.02 * L }).ball([-0.42 * L, y + 0.06 * H, z * 0.1 * W], [0.07 * L, 0.03 * H, 0.08 * W], { k: 0.015 * L }).ball([0.06 * L, y - 0.24 * H, z * 0.38 * W], [0.08 * L, 0.07 * H, 0.14 * W], { k: 0.03 * L }));
      k.ball([-0.04 * L, y + 0.46 * H, 0], [0.09 * L, 0.08 * H, 0.06 * W], { k: 0.03 * L });
      b.solid(k.solid({ paint: counter(y - 0.02 * H, 0.7 * H, 0.85, 2.6), sway, soft: b.pick(4, 2, 0.8) }));
      // えらの切れ目（5本）
      if (b.hi)
        for (const z of [1, -1])
          for (let i = 0; i < 5; i++) {
            const x = (0.155 - 0.021 * i) * L;
            const r = 0.5 * W * (0.955 + 0.01 * i);
            b.loft([0.22, 0.02, -0.18].map((dy, q) => ({ c: [x - (q === 1 ? 0.008 * L : 0), y + dy * H * 0.8 + 0.02 * H, z * r * Math.sqrt(Math.max(0.1, 1 - (dy * 1.75) ** 2))] as V3, a: 0.0022 * L * (q === 1 ? 1.6 : 0.6), shade: 0.22 })), 4);
          }
      return;
    }
    case 'body':
      // 口の奥の肉
      b.loft([ring(0.12, 0.3, 0.5, 0), ring(0.2, 0.26, 0.5, 0, 0.5), ring(0.24, 0.12, 0.36, 0, 0.35)], b.seg(7, 4));
      return;
    case 'fin': {
      b.swayAt = sway;
      const t = 0.011 * L;
      fin(b, [0.04 * L, y + 0.4 * H, 0], [-0.12 * L, y + 0.34 * H, 0], [-0.13 * L, y + 1.0 * H, 0], [-0.085 * L, y + 0.52 * H, 0], t);
      fin(b, [-0.41 * L, y + 0.12 * H, 0], [-0.46 * L, y + 0.02 * H, 0], [-0.57 * L, y + 0.95 * H, 0], [-0.47 * L, y + 0.16 * H, 0], t * 0.7);
      fin(b, [-0.41 * L, y + 0.04 * H, 0], [-0.46 * L, y + 0.08 * H, 0], [-0.54 * L, y - 0.52 * H, 0], [-0.47 * L, y + 0.02 * H, 0], t * 0.7);
      fin(b, [-0.27 * L, y + 0.27 * H, 0], [-0.32 * L, y + 0.2 * H, 0], [-0.345 * L, y + 0.45 * H, 0], [-0.31 * L, y + 0.28 * H, 0], t * 0.4);
      for (const z of [1, -1]) {
        fin(b, [0.13 * L, y - 0.2 * H, z * 0.36 * W], [0.0, y - 0.26 * H, z * 0.36 * W], [-0.08 * L, y - 0.66 * H, z * 1.45 * W], [0.02 * L, y - 0.36 * H, z * 0.62 * W], t);
        fin(b, [-0.2 * L, y - 0.2 * H, z * 0.18 * W], [-0.29 * L, y - 0.16 * H, z * 0.16 * W], [-0.33 * L, y - 0.44 * H, z * 0.62 * W], [-0.27 * L, y - 0.24 * H, z * 0.3 * W], t * 0.6);
      }
      return;
    }
  }
}

/** くねる体（ウツボ・海竜）。海竜は岩のような鱗・背の棘・ひれ・結晶を持つ */
export function serpent(b: MeshBuilder, id: string, part: string, s: Size): void {
  const { L, H, W } = s;
  const wyrm = id === 'abyss_wyrm';
  const n = b.pick(wyrm ? 30 : 26, wyrm ? 20 : 16, 8);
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
        return { c: core(t), a: rw * rad(t), b: rh * rad(t) };
      });
      const k = new Sculpt(b.pick(wyrm ? 230 : 180, 100, 40));
      const m = 0.012 * L;
      k.bone(rings.map((r) => ({ ...r, shade: undefined })), { k: m });
      // 頭：頭蓋・眉の張り出し・鼻づら・ほお、下あごは別に開く
      const up = (x: number, dy: number, a: number, c: number): Ring => ({ c: [h0[0] + headL * x, h0[1] + hh * dy, 0], a: hw * a, b: hh * c });
      k.bone([up(-0.15, 0.05, 0.95, 0.9), up(0.2, 0.22, 0.98, 0.74), up(0.5, 0.2, 0.74, 0.52), up(0.82, 0.12, 0.52, 0.36), up(1.04, 0.05, 0.36, 0.24)], { k: m });
      k.bone([up(-0.05, -0.3, 0.8, 0.45), up(0.3, -0.62, 0.66, 0.27), up(0.65, -0.82, 0.44, 0.17), up(0.96, -0.94, 0.26, 0.11)], { k: m * 0.7 });
      k.pair((z) =>
        k
          .bone([{ c: [h0[0] + headL * 0.12, h0[1] + hh * 0.78, z * hw * 0.62], a: hw * 0.16, b: hh * 0.13 }, { c: [h0[0] + headL * 0.62, h0[1] + hh * 0.5, z * hw * 0.55], a: hw * 0.11, b: hh * 0.09 }], { k: m * 0.6 })
          .ball([h0[0] + headL * 0.05, h0[1] - hh * 0.2, z * hw * 0.72], [headL * 0.28, hh * 0.42, hw * 0.32], { k: m })
          .ball([h0[0] + headL * 0.99, h0[1] + hh * 0.2, z * hw * 0.16], [headL * 0.05, hh * 0.05, hw * 0.07], { k: m * 0.3 })
          .ball([h0[0] + headL * 0.42, h0[1] + hh * 0.46, z * hw * 0.86], [hh * 0.2, hh * 0.17, hw * 0.16], { k: m * 0.3, sign: -1 })
      );
      const bellyAt = (p: V3): number => core(Math.max(0, Math.min(1, (0.4 - p[0] / L) / 0.9)))[1];
      const paint = (p: V3): V3 => {
        const c = counter(bellyAt(p) - rh * 0.25, rh * 2, wyrm ? 0.85 : 0.8, wyrm ? 1.7 : 1.75, wyrm ? 0.3 : 0.5)(p);
        // ウツボの斑、海竜の腹の節
        const q = wyrm ? 1 : 0.72 + 0.5 * Math.min(1, Math.max(0, (wobble((p[0] / L) * 26 + 9, (p[1] / H) * 3 + 9, (p[2] / W) * 3 + 9, 3) - 0.35) * 4));
        return [c[0] * q, c[1] * q, c[2] * q];
      };
      b.solid(k.solid({
        paint,
        soft: wyrm ? 0.8 : b.pick(3, 1.5, 0.8),
        sway: (p) => Math.max(0, 0.42 - p[0] / L) * 0.5,
        // 海竜の皮：大きな鱗板の重なり
        bump: wyrm
          ? (p) => {
              const ph = (p[0] / L) * 58 + 0.6 * Math.sin((p[2] / W) * 9 + (p[1] / H) * 7);
              const f = ph - Math.floor(ph);
              return rh * (0.05 * f * f + 0.05 * (wobble((p[0] / L) * 40, (p[1] / H) * 5 + 9, (p[2] / W) * 5 + 9, 4) - 0.5));
            }
          : undefined,
      }));
      if (wyrm) {
        // 背の棘と、頭の後ろのえら飾り
        const sp = b.pick(34, 24, 9);
        for (let i = 0; i < sp; i++) {
          const t = 0.02 + (0.9 * i) / sp;
          const c = core(t);
          const r = rh * rad(t);
          const len = H * (0.42 - 0.3 * t) * (0.8 + 0.4 * jitter(5, i));
          fin(b, [c[0] + 0.014 * L, c[1] + r * 0.82, c[2]], [c[0] - 0.012 * L, c[1] + r * 0.82, c[2]], [c[0] - len * 0.75, c[1] + r * 0.88 + len * 0.9, c[2]], [c[0] - 0.014 * L, c[1] + r + len * 0.25, c[2]], len * 0.09);
        }
        for (const z of [1, -1]) for (const k of b.hi ? [0.5, 0, -0.45] : [0.2]) fin(b, [h0[0] + headL * 0.12, h0[1] + hh * (k + 0.22), z * hw * 0.7], [h0[0] - headL * 0.05, h0[1] + hh * (k - 0.2), z * hw * 0.72], [h0[0] - H * 0.52, h0[1] + hh * k + H * 0.28 * k, z * (hw * 0.8 + H * 0.34)], [h0[0] - H * 0.16, h0[1] + hh * (k - 0.1), z * hw * 1.0], 0, 5);
      } else {
        // 背びれが体に沿って続く
        for (let i = 0; i + 1 < n; i++) {
          const a = core(i / (n - 1));
          const c = core((i + 1) / (n - 1));
          const ra = rh * rad(i / (n - 1));
          const rc = rh * rad((i + 1) / (n - 1));
          const up2 = 0.3 * H;
          b.quad([a[0], a[1] + ra * 0.9, a[2]], [c[0], c[1] + rc * 0.9, c[2]], [c[0], c[1] + rc + up2 * (0.75 + 0.12 * Math.sin(i * 2.2 + 2.2)), c[2]], [a[0], a[1] + ra + (i ? up2 * (0.75 + 0.12 * Math.sin(i * 2.2)) : 0), a[2]], 0.6, 0.6, 1.2, 1.2);
        }
      }
      return;
    }
    case 'body':
      // 口の中
      b.loft([{ c: [h0[0] + headL * 0.05, h0[1] - hh * 0.25, 0], a: hw * 0.6, b: hh * 0.4 }, { c: [h0[0] + headL * 0.75, h0[1] - hh * 0.42, 0], a: hw * 0.3, b: hh * 0.24 }], 5);
      return;
    case 'eye':
      for (const z of [1, -1]) b.blob([h0[0] + headL * 0.42, h0[1] + hh * 0.46, z * hw * 0.68], [hh * 0.15, hh * 0.14, hw * 0.14], 0, 1, b.pick(3, 2, 0), 1);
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
        for (let k = 0; k < b.seg(5, 2); k++) {
          const d = H * (1.25 - 0.12 * k);
          fin(b, [p[0] + H * (0.12 - 0.08 * k), p[1] - rh * 0.3, p[2] + z * rw * 0.7], [p[0] - H * (0.02 + 0.1 * k), p[1] - rh * 0.34, p[2] + z * rw * 0.7], [p[0] - d * (0.45 + 0.1 * k), p[1] - rh * 0.3 + d * (-0.6 + 0.22 * k), p[2] + z * (rw * 0.8 + d * 0.7)], [p[0] - H * (0.12 + 0.1 * k), p[1] - rh * 0.4 + d * (-0.16 + 0.08 * k), p[2] + z * (rw + d * 0.18)], H * 0.025, 5);
        }
      return;
    }
  }
}

export function turtle(b: MeshBuilder, part: string, s: Size): void {
  const { L, H, W } = s;
  switch (part) {
    case 'carapace': {
      // 甲羅：低い丸屋根に縁が張り出し、板（甲板）の継ぎ目がくぼむ
      const seeds: V3[] = [];
      for (let i = 0; i < 5; i++) seeds.push([(0.36 - 0.18 * i) * L, 0, 0]);
      for (const z of [1, -1]) for (let i = 0; i < 4; i++) seeds.push([(0.27 - 0.18 * i) * L, 0, z * 0.27 * W]);
      for (let i = 0; i < 20; i++) seeds.push([Math.cos((i / 20) * 6.283 + 0.16) * 0.46 * L, 0, Math.sin((i / 20) * 6.283 + 0.16) * 0.46 * W]);
      const near = (p: V3): [number, number, number] => {
        let [a, c, id] = [9e9, 9e9, 0];
        seeds.forEach((q, i) => {
          const d = Math.hypot((p[0] - q[0]) / L, (p[2] - q[2]) / W);
          if (d < a) [c, a, id] = [a, d, i];
          else if (d < c) c = d;
        });
        return [Math.min(1, (c - a) / 0.03), id, a];
      };
      const k = new Sculpt(b.pick(110, 54, 20));
      k.ball([0, H * 0.42, 0], [L * 0.45, H * 0.56, W * 0.45], { k: 0.03 * L });
      k.ball([-0.01 * L, H * 0.42, 0], [L * 0.5, H * 0.1, W * 0.5], { k: 0.05 * L });
      k.ball([0, H * -0.12, 0], [L * 0.6, H * 0.36, W * 0.6], { k: 0.03 * L, sign: -1 });
      b.solid(k.solid({
        bump: (p) => {
          if (p[1] < H * 0.36) return 0;
          const [e, , d] = near(p);
          return H * (0.045 * e + 0.05 * Math.max(0, 1 - d / 0.09) - 0.02);
        },
        paint: (p) => {
          const [e, id, d] = near(p);
          const t = p[1] < H * 0.36 ? 1.25 : (0.5 + 0.5 * e) * (0.82 + 0.3 * jitter(31, id)) * (0.85 + 0.25 * Math.abs(Math.sin(d * 110)));
          return [t, t * 0.97, t * 0.9];
        },
      }));
      // 背に育った珊瑚（枝分かれ）と藻
      if (b.hi)
        for (let i = 0; i < b.pick(9, 5, 0); i++) {
          const o: V3 = [(jitter(1, i) - 0.6) * 0.45 * L, H * 0.84, (jitter(2, i) - 0.5) * 0.45 * W];
          for (let q = 0; q < 4; q++) {
            const h = H * (0.14 + 0.2 * jitter(5, i * 4 + q));
            const d: V3 = [(jitter(3, i * 4 + q) - 0.5) * h * 1.3, h, (jitter(4, i * 4 + q) - 0.5) * h * 1.3];
            b.loft([{ c: o, a: 0.013 * L, shade: 0.8 }, { c: [o[0] + d[0] * 0.4, o[1] + d[1] * 0.55, o[2] + d[2] * 0.4], a: 0.009 * L }, { c: [o[0] + d[0], o[1] + d[1], o[2] + d[2]], a: 0.008 * L, shade: 1.5 }], b.seg(4, 3));
          }
        }
      return;
    }
    case 'body': {
      const k = new Sculpt(b.pick(80, 40, 16));
      k.bone([{ c: [0.3 * L, H * 0.36, 0], a: 0.12 * W, b: 0.17 * H }, { c: [0.45 * L, H * 0.47, 0], a: 0.1 * W, b: 0.16 * H }, { c: [0.54 * L, H * 0.52, 0], a: 0.105 * W, b: 0.19 * H }, { c: [0.62 * L, H * 0.45, 0], a: 0.05 * W, b: 0.1 * H }, { c: [0.645 * L, H * 0.38, 0], a: 0.02 * W, b: 0.04 * H }], { k: 0.02 * L });
      k.pair((z) => k.ball([0.565 * L, H * 0.58, z * 0.09 * W], [0.03 * L, 0.05 * H, 0.03 * W], { k: 0.01 * L }));
      b.solid(k.solid({ paint: counter(H * 0.42, H * 0.4, 0.85, 1.5, 0.5) }));
      if (b.hi) {
        b.shade = 0.12;
        for (const z of [1, -1]) b.blob([0.572 * L, H * 0.555, z * 0.104 * W], [0.014 * L, 0.04 * H, 0.016 * W], 0, 1, 2, 1);
        b.shade = 1;
      }
      return;
    }
    case 'flipper':
      b.swayAt = (p) => Math.abs(p[2] / W) * 0.5;
      for (const z of [1, -1]) {
        fin(b, [0.33 * L, H * 0.38, z * 0.27 * W], [0.17 * L, H * 0.36, z * 0.3 * W], [0.02 * L, H * 0.22, z * 0.92 * W], [0.16 * L, H * 0.3, z * 0.62 * W], 0.024 * L);
        fin(b, [-0.27 * L, H * 0.37, z * 0.25 * W], [-0.4 * L, H * 0.36, z * 0.12 * W], [-0.54 * L, H * 0.28, z * 0.4 * W], [-0.44 * L, H * 0.32, z * 0.22 * W], 0.018 * L);
      }
      return;
  }
}

/** 記憶クラゲ（脅威だけの形）：伏せた椀の傘・垂れて揺れる触手・傘の内の淡い光 */
export function jelly(b: MeshBuilder, part: string, s: Size): void {
  const { H, W } = s;
  switch (part) {
    case 'bell': {
      // 縁の波打つ椀と、傘に走る筋
      const seg = b.pick(48, 24, 8);
      const rows = b.pick(12, 7, 3);
      const at = (i: number, k: number): V3 => {
        const t = (i / rows) * Math.PI * 0.56;
        const a = (k / seg) * Math.PI * 2;
        const rim = Math.max(0, i / rows - 0.6) * 2.5;
        const r = W * 0.5 * Math.sin(t) * (1 + 0.05 * rim * Math.cos(a * 8));
        return [Math.cos(a) * r, H * (0.62 + 0.38 * Math.cos(t)) + H * 0.02 * rim * Math.sin(a * 8), Math.sin(a) * r];
      };
      const lit = (i: number, k: number): number => 0.72 + 0.4 * (1 - i / rows) + (k % (seg / 8) === 0 ? 0.12 : 0);
      for (let i = 0; i < rows; i++) for (let k = 0; k < seg; k++) b.quad(at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k), lit(i, k), lit(i, k + 1), lit(i + 1, k + 1), lit(i + 1, k));
      return;
    }
    case 'tentacle': {
      // 先ほど大きく揺れる
      b.swayAt = (p) => Math.max(0, 0.6 - p[1] / H);
      const n = b.pick(16, 10, 5);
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
      b.blob([0, H * 0.6, 0], [W * 0.22, H * 0.09, W * 0.22], 0, 1, b.pick(3, 2, 1), 1);
      return;
  }
}

/** 二息ガニ：岩に擬態した甲羅と、大小のはさみ */
export function crab(b: MeshBuilder, part: string, s: Size): void {
  const { L, H, W } = s;
  // 抱えて帰る食料の包み（量の段 1〜3）：甲の上に積む
  if (part.startsWith('loot')) {
    const at: V3[] = [[-0.04 * L, H * 1.2, 0], [-0.22 * L, H * 1.15, 0.22 * W], [-0.1 * L, H * 1.65, -0.08 * W]];
    for (let i = 0; i < Number(part.slice(4)); i++) b.blob(at[i], [L * 0.2, H * 0.34, W * 0.17], 0.18, 60 + i);
    return;
  }
  switch (part) {
    case 'shell':
      if (b.hi) {
        const k = new Sculpt(b.pick(110, 50, 20));
        k.ball([0, H * 0.58, 0], [L * 0.33, H * 0.34, W * 0.36], { k: 0.05 * L });
        k.ball([0.1 * L, H * 0.6, 0], [L * 0.24, H * 0.28, W * 0.37], { k: 0.05 * L });
        // ふちの棘と、額の角
        k.pair((z) => { for (let i = 0; i < 6; i++) { const a = -0.1 + i * 0.36; k.ball([Math.cos(a) * 0.33 * L, H * 0.6, z * Math.sin(a + 0.25) * 0.38 * W], [0.03 * L, 0.05 * H, 0.03 * L], { k: 0.02 * L }); } });
        b.solid(k.solid({ bump: (p) => 0.035 * L * (wobble((p[0] / L) * 12 + 9, (p[1] / H) * 4 + 9, (p[2] / W) * 12 + 9, 6) - 0.5), paint: (p) => { const t = 0.7 + 0.6 * wobble((p[0] / L) * 16 + 9, (p[1] / H) * 6, (p[2] / W) * 16 + 9, 7); return p[1] < H * 0.5 ? [1.3, 1.25, 1.15] : [t, t * 0.96, t * 0.9]; } }));
      } else b.blob([0, H * 0.6, 0], [L * 0.36, H * 0.36, W * 0.34], 0.2, 7, 0);
      if (b.hi) for (let i = 0; i < 6; i++) b.blob([(jitter(1, i) - 0.55) * 0.4 * L, H * 0.88, (jitter(2, i) - 0.5) * 0.4 * W], [0.07 * L, 0.12 * H, 0.06 * L], 0.35, i, b.pick(3, 2, 0));
      return;
    case 'claw':
      for (const z of [1, -1]) {
        const k = z > 0 ? 1.15 : 0.85;
        const c = new Sculpt(b.pick(70, 36, 14));
        // 腕の節・はさみの付け根・上下の指（内側に歯の並び）
        c.bone([{ c: [0.2 * L, H * 0.5, z * 0.26 * W], a: 0.035 * L }, { c: [0.33 * L, H * 0.62, z * 0.44 * W], a: 0.045 * L }], { k: 0.012 * L });
        c.bone([{ c: [0.34 * L, H * 0.6, z * 0.44 * W], a: 0.035 * L }, { c: [0.44 * L, H * 0.58, z * 0.4 * W], a: 0.045 * L }], { k: 0.012 * L });
        c.ball([0.52 * L, H * 0.6, z * 0.34 * W], [0.11 * L * k, 0.23 * H * k, 0.065 * W * k], { k: 0.02 * L });
        c.bone([{ c: [0.57 * L, H * 0.76, z * 0.32 * W], a: 0.03 * L * k, b: 0.045 * L * k }, { c: [0.67 * L, H * 0.8, z * 0.27 * W], a: 0.025 * L * k, b: 0.03 * L * k }, { c: [0.75 * L, H * 0.64, z * 0.22 * W], a: 0.007 * L }], { k: 0.015 * L });
        c.bone([{ c: [0.57 * L, H * 0.48, z * 0.32 * W], a: 0.03 * L * k, b: 0.04 * L * k }, { c: [0.67 * L, H * 0.46, z * 0.27 * W], a: 0.02 * L * k, b: 0.025 * L * k }, { c: [0.74 * L, H * 0.55, z * 0.22 * W], a: 0.006 * L }], { k: 0.015 * L });
        b.solid(c.solid({ paint: (p) => { const t = p[0] > 0.66 * L ? 0.45 : 0.8 + 0.45 * wobble((p[0] / L) * 20, (p[1] / H) * 7, (p[2] / W) * 20 + 9, 9); return [t, t, t]; } }));
      }
      return;
    case 'leg':
      for (const z of [1, -1])
        for (const [i, fx] of [0.12, -0.02, -0.16, -0.28].entries()) {
          b.gait = i % 2 ? z : -z;
          const knee: V3 = [fx * 1.25 * L, H * 0.85, z * 0.46 * W];
          b.loft([{ c: [fx * L, H * 0.5, z * 0.24 * W], a: 0.02 * L, b: 0.03 * L, shade: 0.7 }, { c: [fx * 1.13 * L, H * 0.74, z * 0.36 * W], a: 0.02 * L, b: 0.036 * L }, { c: knee, a: 0.014 * L, b: 0.02 * L, shade: 0.75 }], b.seg(5, 3));
          b.loft([{ c: knee, a: 0.014 * L, b: 0.02 * L, shade: 0.75 }, { c: [fx * 1.36 * L, H * 0.5, z * 0.54 * W], a: 0.014 * L, b: 0.021 * L }, { c: [fx * 1.46 * L, H * 0.16, z * 0.6 * W], a: 0.008 * L, b: 0.011 * L }, { c: [fx * 1.5 * L, 0, z * 0.6 * W], a: 0.003 * L, shade: 0.5 }], b.seg(5, 3));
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
