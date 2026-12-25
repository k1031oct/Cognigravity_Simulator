/**
 * 四つ足の生き物の形：白翼カモシカ・岩羊・森鹿・塩舐めヤギ・霧狼・岩喰いの巨獣
 * 胴・首・頭・脚の骨組み（Frame）を種ごとの割合で決め、外皮・角・蹄・目・羽根・牙・岩の鎧をその上に置く。
 */

import { jitter, type MeshBuilder, type Ring, type V3 } from './MeshBuilder';
import type { Size } from './CreatureGeometry';

/** 体の割合（長さ L・高さ H・幅 W に掛ける） */
interface Frame {
  /** 背の高さ・胴の太さ（縦・横）・腹の締まり */
  back: number;
  deep: number;
  wide: number;
  waist: number;
  /** 首の付け根・頭の付け根・鼻先（L・H） */
  neck: [number, number];
  head: [number, number];
  nose: [number, number];
  neckR: number;
  headR: number;
  muzzleR: number;
  legR: number;
  ear: number;
}

const FRAMES: Record<string, Frame> = {
  white_serow: { back: 0.73, deep: 0.19, wide: 0.44, waist: 0.86, neck: [0.24, 0.72], head: [0.37, 0.98], nose: [0.53, 0.86], neckR: 0.13, headR: 0.095, muzzleR: 0.05, legR: 0.045, ear: 0.13 },
  forest_deer: { back: 0.74, deep: 0.155, wide: 0.38, waist: 0.8, neck: [0.25, 0.74], head: [0.38, 1.02], nose: [0.54, 0.92], neckR: 0.085, headR: 0.08, muzzleR: 0.04, legR: 0.034, ear: 0.15 },
  rock_sheep: { back: 0.8, deep: 0.27, wide: 0.6, waist: 1, neck: [0.27, 0.78], head: [0.38, 0.96], nose: [0.52, 0.76], neckR: 0.14, headR: 0.1, muzzleR: 0.06, legR: 0.045, ear: 0.13 },
  salt_goat: { back: 0.78, deep: 0.22, wide: 0.52, waist: 0.95, neck: [0.25, 0.8], head: [0.37, 1.0], nose: [0.52, 0.84], neckR: 0.12, headR: 0.1, muzzleR: 0.055, legR: 0.05, ear: 0.15 },
  mist_wolf: { back: 0.8, deep: 0.2, wide: 0.46, waist: 0.66, neck: [0.22, 0.78], head: [0.36, 0.86], nose: [0.53, 0.76], neckR: 0.18, headR: 0.125, muzzleR: 0.05, legR: 0.05, ear: 0.16 },
  rock_devourer: { back: 0.8, deep: 0.27, wide: 0.6, waist: 0.72, neck: [0.2, 0.74], head: [0.33, 0.72], nose: [0.52, 0.58], neckR: 0.24, headR: 0.17, muzzleR: 0.09, legR: 0.095, ear: 0.13 },
};

/** 外皮に当たる部位（胴・首・頭・脚を包む） */
const COAT: Record<string, string> = { white_serow: 'body_hide', forest_deer: 'body_hide', rock_sheep: 'fur', salt_goat: 'fur', mist_wolf: 'fur', rock_devourer: 'rock_hide' };
const HOOFED = new Set(['white_serow', 'forest_deer', 'rock_sheep', 'salt_goat']);

const LEGS: readonly { front: boolean; side: 1 | -1; phase: number }[] = [
  { front: true, side: 1, phase: 1 },
  { front: true, side: -1, phase: -1 },
  { front: false, side: 1, phase: -1 },
  { front: false, side: -1, phase: 1 },
];

export function quadruped(b: MeshBuilder, id: string, part: string, s: Size): void {
  const { L, H, W } = s;
  const f = FRAMES[id];
  const zLeg = W * f.wide * 0.55;
  const headZ = f.headR * H * 0.8;
  const headC: V3 = [f.head[0] * L, f.head[1] * H, 0];
  const nose: V3 = [f.nose[0] * L, f.nose[1] * H, 0];

  if (part === COAT[id]) {
    body(b, id, f, s, headC, nose, zLeg);
    return;
  }
  switch (part) {
    case 'body': {
      // 鼻先と耳の内（肌の見える所）
      b.blob([nose[0] - 0.005 * L, nose[1] + f.muzzleR * H * 0.35, 0], [f.muzzleR * H * 0.55, f.muzzleR * H * 0.5, f.muzzleR * H * 0.6], 0.1, 3, 0);
      return;
    }
    case 'eye':
      for (const z of [1, -1]) {
        const e: V3 = [headC[0] + (nose[0] - headC[0]) * 0.3, headC[1] + (nose[1] - headC[1]) * 0.3 + f.headR * H * 0.3, z * headZ * 0.82];
        const r = f.headR * H * (id === 'rock_devourer' ? 0.13 : 0.17);
        b.blob(e, [r, r, r * 0.7], 0, 1, 0, 1);
      }
      return;
    case 'hoof':
      for (const l of LEGS) {
        b.gait = l.phase;
        const x = footX(l.front, L);
        b.box([x + 0.008 * L, 0.03 * H, l.side * zLeg], [f.legR * H * 2.6, 0.06 * H, f.legR * H * 2.1], 0, 0, 0.8);
      }
      return;
    case 'horn':
      horns(b, id, f, s, headC);
      return;
    case 'body_feather':
      feathers(b, f, s, false);
      return;
    case 'wing':
      feathers(b, f, s, true);
      return;
    case 'fang':
      fangs(b, id, f, s, headC, nose);
      return;
  }
}

const footX = (front: boolean, L: number): number => (front ? 0.21 : -0.31) * L;

function body(b: MeshBuilder, id: string, f: Frame, s: Size, headC: V3, nose: V3, zLeg: number): void {
  const { L, H, W } = s;
  const seg = b.seg(8, 5);
  const yc = (f.back - f.deep) * H;
  const dv = f.deep * H;
  const dh = f.wide * W * 0.5;
  const heavy = id === 'rock_devourer';
  const wool = id === 'rock_sheep';
  // 胴：腰 → 腹の締まり → 胸
  const torso: Ring[] = [
    { c: [-0.4 * L, yc + dv * 0.25, 0], a: dh * 0.45, b: dv * 0.5, shade: 0.85 },
    { c: [-0.31 * L, yc + dv * 0.12, 0], a: dh * 0.92, b: dv * 0.9 },
    { c: [-0.08 * L, yc + dv * (1 - f.waist) * 0.5, 0], a: dh * f.waist, b: dv * f.waist, shade: 0.94 },
    { c: [0.14 * L, yc + dv * (heavy ? 0.25 : 0.02), 0], a: dh * (heavy ? 1.2 : 1), b: dv * (heavy ? 1.22 : 1.04) },
    { c: [0.27 * L, yc + dv * 0.2, 0], a: dh * 0.66, b: dv * 0.78, shade: 0.94 },
  ];
  if (wool) woolCoat(b, s, yc, dv, dh);
  else b.loft(torso, seg);
  // 首と頭
  const nr = f.neckR * H;
  const hr = f.headR * H;
  const nb: V3 = [f.neck[0] * L, f.neck[1] * H - nr * 0.3, 0];
  b.loft(
    [
      { c: [nb[0] - 0.06 * L, nb[1] - nr * 0.5, 0], a: nr * 1.1, b: nr * 1.35, shade: 0.9 },
      { c: [nb[0] + (headC[0] - nb[0]) * 0.55, nb[1] + (headC[1] - nb[1]) * 0.55, 0], a: nr * 0.78, b: nr * 0.95 },
      { c: headC, a: hr * 0.72, b: hr * 0.8 },
    ],
    seg
  );
  const mr = f.muzzleR * H;
  const at = (t: number, up = 0): V3 => [headC[0] + (nose[0] - headC[0]) * t, headC[1] + (nose[1] - headC[1]) * t + up, 0];
  b.loft(
    [
      { c: at(-0.35, hr * 0.05), a: hr * 0.55, b: hr * 0.6, shade: 0.9 },
      { c: at(0.02, hr * 0.12), a: hr * 0.92, b: hr },
      { c: at(0.45), a: hr * 0.66, b: hr * 0.72 },
      { c: at(0.62), a: mr * 1.02, b: mr * 1.15 },
      { c: at(1), a: mr * 0.72, b: mr * 0.75, shade: 0.8 },
    ],
    seg
  );
  // 耳
  const ear = f.ear * H;
  for (const z of [1, -1]) {
    const base: V3 = [headC[0] - hr * 0.25, headC[1] + hr * 0.6, z * hr * 0.6];
    const up = id === 'mist_wolf' || heavy;
    b.blade(base, up ? [-0.15, 1, z * 0.25] : [-0.35, 0.35, z], ear, ear * (up ? 0.62 : 0.42), up ? [0.3, 0, z * -1] : [0.6, 0.7, 0], up ? 0 : 0.2, 2);
  }
  // 脚：前は膝でわずかに、後ろは飛節で折れる
  const r = f.legR * H;
  for (const l of LEGS) {
    b.gait = l.phase;
    const x = footX(l.front, L);
    const z = l.side * zLeg;
    const y = yc - dv * 0.1;
    const rings: Ring[] = l.front
      ? [
          { c: [x - 0.01 * L, y, z * 0.92], a: r * 1.9, b: r * 2.5, shade: 0.95 },
          { c: [x + 0.012 * L, H * 0.32, z], a: r * 1.05, b: r * 1.25, shade: 0.9 },
          { c: [x, H * 0.17, z], a: r * 0.75, b: r * 0.8, shade: 0.82 },
          { c: [x + 0.004 * L, H * 0.02, z], a: r * (heavy ? 1.5 : 0.85), b: r * (heavy ? 1.7 : 0.95), shade: 0.72 },
        ]
      : [
          { c: [x + 0.04 * L, y + dv * 0.05, z * 0.9], a: r * 2.1, b: r * 3.3, shade: 0.95 },
          { c: [x + 0.055 * L, H * 0.36, z], a: r * 1.25, b: r * 1.6, shade: 0.9 },
          { c: [x - 0.035 * L, H * 0.23, z], a: r * 0.8, b: r * 0.95, shade: 0.82 },
          { c: [x, H * 0.02, z], a: r * (heavy ? 1.5 : 0.85), b: r * (heavy ? 1.7 : 0.95), shade: 0.72 },
        ];
    b.loft(rings, b.seg(6, 4));
    if (!HOOFED.has(id)) b.blob([x + r * 0.9, r * 0.75, z], [r * (heavy ? 2.4 : 1.8), r * 0.85, r * (heavy ? 1.9 : 1.3)], 0.12, 5, 0, 0.65);
  }
  b.gait = 0;
  tail(b, id, s, yc, dv);
  if (id === 'mist_wolf') tufts(b, [0.27 * L, yc + dv * 0.75, 0], [0.13 * L, dv * 1.1, dh * 1.05], b.seg(22, 6), 0.13 * H, 11);
  if (id === 'white_serow') tufts(b, [0.27 * L, yc + dv * 0.35, 0], [0.09 * L, dv * 1.1, dh * 0.72], b.seg(16, 4), 0.15 * H, 12);
  if (id === 'salt_goat') {
    // あごひげと、背の粗い毛
    b.blade([nose[0] - 0.05 * L, nose[1] - mr * 0.5, 0], [-0.15, -1, 0], 0.17 * H, 0.07 * H, [1, 0, 0], 0, 2, 0.2);
    tufts(b, [-0.08 * L, yc + dv * 0.1, 0], [0.3 * L, dv * 1.0, dh * 1.05], b.seg(18, 0), 0.12 * H, 13);
  }
  if (heavy) rockPlates(b, s, yc, dv, dh, headC, hr);
}

/** 羊毛：もこもこした塊の重なり */
function woolCoat(b: MeshBuilder, s: Size, yc: number, dv: number, dh: number): void {
  const { L } = s;
  b.blob([-0.06 * L, yc, 0], [0.36 * L, dv * 1.0, dh * 1.0], 0.1, 21, b.seg(1, 0));
  const n = b.seg(9, 0);
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const side = i % 3 === 0 ? 0 : i % 3 === 1 ? 1 : -1;
    b.blob([(-0.34 + 0.62 * t) * L, yc + dv * (side === 0 ? 0.45 : 0.05), side * dh * 0.5], [0.13 * L, dv * 0.72, dh * 0.62], 0.16, 30 + i, 0);
  }
}

/** 毛束：面から後ろ下へ流れる短い刃 */
function tufts(b: MeshBuilder, c: V3, r: V3, n: number, len: number, seed: number): void {
  for (let i = 0; i < n; i++) {
    const a = jitter(seed, i) * Math.PI * 2;
    const u = jitter(seed + 1, i) * 2 - 1;
    const p: V3 = [c[0] + r[0] * u * 0.8, c[1] + r[1] * Math.cos(a) * 0.82, c[2] + r[2] * Math.sin(a) * 0.86];
    b.blade(p, [-0.75, -0.55 + 0.3 * Math.cos(a), 0.45 * Math.sin(a)], len * (0.8 + 0.5 * jitter(seed + 2, i)), len * 0.38, [0.3, 0.6, Math.cos(a)], 0.1, 2, 0.25);
  }
}

function tail(b: MeshBuilder, id: string, s: Size, yc: number, dv: number): void {
  const { L, H } = s;
  const root: V3 = [-0.39 * L, yc + dv * 0.45, 0];
  b.sway = 0.25;
  if (id === 'mist_wolf')
    b.loft([{ c: root, a: 0.03 * H }, { c: [-0.47 * L, yc - dv * 0.1, 0], a: 0.075 * H }, { c: [-0.53 * L, yc - dv * 1.0, 0], a: 0.07 * H }, { c: [-0.55 * L, yc - dv * 1.7, 0], a: 0.012 * H, shade: 0.75 }], b.seg(6, 4));
  else if (id === 'rock_devourer')
    b.loft([{ c: root, a: 0.07 * H }, { c: [-0.48 * L, yc - dv * 0.3, 0], a: 0.09 * H }, { c: [-0.55 * L, yc - dv * 1.3, 0], a: 0.075 * H }, { c: [-0.6 * L, yc - dv * 1.9, 0], a: 0.015 * H, shade: 0.7 }], b.seg(6, 4));
  else b.blade(root, [-0.6, id === 'salt_goat' ? 0.7 : -0.7, 0], 0.13 * H, 0.08 * H, [0, 0, 1], 0, 2);
  b.sway = 0;
}

function horns(b: MeshBuilder, id: string, f: Frame, s: Size, headC: V3): void {
  const { L, H } = s;
  const hr = f.headR * H;
  const seg = b.seg(6, 3);
  for (const z of [1, -1]) {
    const root: V3 = [headC[0] - hr * 0.05, headC[1] + hr * 0.85, z * hr * 0.42];
    if (id === 'forest_deer') {
      // 枝角：主幹と3本の枝
      const tip: V3 = [root[0] - 0.1 * L, root[1] + 0.52 * H, z * 0.34 * H];
      const mid: V3 = [root[0] - 0.13 * L, root[1] + 0.24 * H, z * 0.22 * H];
      b.loft([{ c: root, a: 0.022 * H, shade: 0.75 }, { c: mid, a: 0.018 * H }, { c: tip, a: 0.004 * H, shade: 1.15 }], seg);
      const twig = (from: V3, to: V3): void => b.limb(from, to, 0.013 * H, 0.003 * H, b.seg(4, 3));
      twig([root[0] - 0.02 * L, root[1] + 0.06 * H, root[2] + z * 0.03 * H], [root[0] + 0.1 * L, root[1] + 0.2 * H, z * 0.12 * H]);
      twig(mid, [mid[0] + 0.09 * L, mid[1] + 0.2 * H, z * 0.24 * H]);
      if (b.hi) twig([(mid[0] + tip[0]) / 2, (mid[1] + tip[1]) / 2, (mid[2] + tip[2]) / 2], [tip[0] - 0.09 * L, tip[1] - 0.02 * H, z * 0.4 * H]);
    } else {
      // 後ろへ大きく反る角（カモシカは長く、ヤギは短い）
      const k = id === 'white_serow' ? 0.5 : 0.36;
      const n = b.seg(7, 4);
      const rings: Ring[] = Array.from({ length: n }, (_, i) => {
        const t = i / (n - 1);
        const a = t * (id === 'white_serow' ? 2.3 : 1.7);
        return {
          c: [root[0] - Math.sin(a * 0.5) * Math.sin(a * 0.5) * k * 1.25 * H, root[1] + Math.sin(a) * k * 0.62 * H, root[2] + z * t * 0.09 * H] as V3,
          a: 0.032 * H * (1 - 0.88 * t),
          shade: i % 2 ? 0.78 : 1.05,
        };
      });
      b.loft(rings, seg);
    }
  }
}

/** 白翼カモシカの羽根：背を覆う短い羽根（short）と、肩から後ろへ長くなびく翼の羽根 */
function feathers(b: MeshBuilder, f: Frame, s: Size, wing: boolean): void {
  const { L, H, W } = s;
  const top = f.back * H;
  const n = wing ? b.seg(15, 5) : b.seg(20, 5);
  for (const z of [1, -1])
    for (let i = 0; i < n; i++) {
      const t = i / Math.max(1, n - 1);
      const j = jitter(71 + (wing ? 9 : 0), i * 2 + (z > 0 ? 1 : 0));
      if (wing) {
        const from: V3 = [(0.17 - 0.16 * t) * L, top - (0.02 + 0.13 * j) * H, z * W * 0.21];
        const dir: V3 = [-1, 0.42 - 0.62 * t + 0.15 * (j - 0.5), z * (0.12 + 0.22 * j)];
        b.blade(from, dir, (0.42 + 0.24 * j + 0.1 * (1 - t)) * L, 0.075 * L, [0.25, 1, 0], 0.16, b.seg(4, 2), 0.7);
      } else {
        const from: V3 = [(0.22 - 0.5 * t) * L, top - (0.0 + 0.16 * j) * H, z * W * (0.07 + 0.16 * j)];
        b.blade(from, [-1, -0.12 - 0.35 * j, z * 0.24], 0.19 * L, 0.065 * L, [0, 0.45, z], 0.1, 2, 0.15);
      }
    }
}

function fangs(b: MeshBuilder, id: string, f: Frame, s: Size, headC: V3, nose: V3): void {
  const { H } = s;
  const mr = f.muzzleR * H;
  const len = id === 'rock_devourer' ? 0.17 * H : 0.05 * H;
  for (const z of [1, -1]) {
    const root: V3 = [headC[0] + (nose[0] - headC[0]) * 0.84, headC[1] + (nose[1] - headC[1]) * 0.84 - mr * 0.5, z * mr * 0.72];
    b.loft([{ c: root, a: len * 0.17 }, { c: [root[0] + len * 0.12, root[1] - len * 0.6, root[2] * 1.12], a: len * 0.12 }, { c: [root[0] - len * 0.12, root[1] - len, root[2] * 1.15], a: len * 0.02 }], b.seg(5, 3));
    if (id === 'rock_devourer')
      // 足の爪
      for (const l of LEGS.filter((q) => q.side === z)) {
        b.gait = l.phase;
        for (const k of [-1, 0, 1]) {
          const x = footX(l.front, s.L) + 0.27 * f.legR * 10 * 0.1 * H + 0.17 * H;
          b.limb([x, 0.075 * H, z * s.W * f.wide * 0.55 + k * 0.05 * H], [x + 0.07 * H, 0.012 * H, z * s.W * f.wide * 0.55 + k * 0.055 * H], 0.018 * H, 0.004 * H, 4);
        }
        b.gait = 0;
      }
  }
}

/** 岩喰いの巨獣の鎧：背から尾・肩・脚へ重なる角ばった岩の板 */
function rockPlates(b: MeshBuilder, s: Size, yc: number, dv: number, dh: number, headC: V3, hr: number): void {
  const { L, H } = s;
  const rows = b.seg(8, 5);
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1);
    const x = (0.24 - 0.62 * t) * L;
    const big = (0.4 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78))) * H;
    for (const k of b.hi ? [-2, -1, 0, 1, 2] : [-1, 0, 1]) {
      const a = k * (b.hi ? 0.48 : 0.7);
      const swell = t < 0.55 ? 1.12 : 0.92;
      const y = yc + dv * 0.2 + Math.cos(a) * dv * swell * (t < 0.55 ? 1.1 : 0.9);
      const j = jitter(90 + k, i);
      b.blob([x + (j - 0.5) * 0.05 * L, y, Math.sin(a) * dh * swell * 1.02], [big * 0.17, big * (0.12 + 0.05 * j), big * 0.15], 0.34, i * 7 + k, 0, 0.6);
    }
  }
  // 額・肩・脚の板
  b.blob([headC[0] + hr * 0.2, headC[1] + hr * 0.95, 0], [hr * 0.6, hr * 0.28, hr * 0.62], 0.3, 61, 0, 0.6);
  for (const l of LEGS) {
    b.gait = l.phase;
    const x = footX(l.front, L);
    const z = l.side * dh * 0.62;
    for (const y of b.hi ? [0.42, 0.27, 0.15] : [0.35]) b.blob([x + 0.015 * L, y * H, z + l.side * 0.07 * H], [0.1 * H, 0.08 * H, 0.06 * H], 0.35, Math.round(y * 100) + l.phase, 0, 0.6);
  }
  b.gait = 0;
}
