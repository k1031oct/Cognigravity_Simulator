/**
 * 四つ足の生き物の形：白翼カモシカ・岩羊・森鹿・塩舐めヤギ・霧狼・岩喰いの巨獣
 * 骨組み（Frame）を種ごとの割合で決め、胴・肩・腿・首・顎・脚を1枚の皮になるよう彫り出し（Sculpt）、その上に毛束を植える。
 * 角・蹄・目・羽根・牙・岩の鎧は別の部位として重ねる。
 */

import { cellOf } from './FoliageTexture';
import { creatureModelOf } from '../../data/creatureModels';
import { jitter, type MeshBuilder, mix, type Ring, type V3, wobble } from './MeshBuilder';
import { plantFur, Sculpt } from './Sculpt';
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

/** 外皮に当たる部位（胴・首・頭・脚を包む）。巨獣は毛の生えた身が外皮で、岩の皮はその上の鎧 */
const COAT: Record<string, string> = { white_serow: 'body_hide', forest_deer: 'body_hide', rock_sheep: 'fur', salt_goat: 'fur', mist_wolf: 'fur', rock_devourer: 'body' };
const HOOFED = new Set(['white_serow', 'forest_deer', 'rock_sheep', 'salt_goat']);

/** 毛並み：体・首と胸・脚・尾の長さ（背の高さに対する割合）、寝かせ方、束の数、体の淡い所と濃い所 */
interface Coat {
  body: number;
  ruff: number;
  leg: number;
  tail: number;
  lift: number;
  wide: number;
  near: number;
  mid: number;
  belly: number;
  back: number;
}
const COATS: Record<string, Coat> = {
  mist_wolf: { body: 0.1, ruff: 0.16, leg: 0.03, tail: 0.17, lift: 0.3, wide: 0.6, near: 7000, mid: 1500, belly: 1.3, back: 0.62 },
  white_serow: { body: 0.075, ruff: 0.15, leg: 0.028, tail: 0.1, lift: 0.22, wide: 0.6, near: 6000, mid: 1200, belly: 1.2, back: 0.8 },
  forest_deer: { body: 0.034, ruff: 0.06, leg: 0.018, tail: 0.07, lift: 0.12, wide: 0.7, near: 7000, mid: 1000, belly: 1.45, back: 0.82 },
  rock_sheep: { body: 0.075, ruff: 0.085, leg: 0.022, tail: 0.07, lift: 0.7, wide: 0.75, near: 9000, mid: 1500, belly: 0.9, back: 1.02 },
  salt_goat: { body: 0.12, ruff: 0.17, leg: 0.03, tail: 0.1, lift: 0.18, wide: 0.5, near: 6000, mid: 1400, belly: 0.92, back: 1.05 },
  rock_devourer: { body: 0.085, ruff: 0.12, leg: 0.05, tail: 0.11, lift: 0.25, wide: 0.6, near: 9000, mid: 2200, belly: 1.05, back: 0.75 },
};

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
      // 鼻づら（濡れた黒い鼻）
      const m = f.muzzleR * H;
      b.shade = 0.3;
      b.blob([nose[0] + m * 0.28, nose[1] + m * 0.32, 0], [m * 0.42, m * 0.4, m * 0.5], 0.12, 3);
      for (const z of [1, -1]) b.blob([nose[0] + m * 0.3, nose[1] + m * 0.26, z * m * 0.3], [m * 0.36, m * 0.3, m * 0.28], 0.1, 4);
      b.shade = 1;
      return;
    }
    case 'rock_hide':
      rockPlates(b, f, s, headC);
      return;
    case 'eye':
      for (const z of [1, -1]) {
        const e = mix(headC, nose, 0.3);
        const r = f.headR * H * (id === 'rock_devourer' ? 0.13 : 0.17);
        b.blob([e[0], e[1] + f.headR * H * 0.32, z * headZ * 0.84], [r, r, r * 0.75], 0, 1, b.pick(3, 2, 1), 1);
      }
      return;
    case 'hoof':
      for (const l of LEGS) {
        b.gait = l.phase;
        const x = footX(l.front, L) + 0.012 * L;
        const r = f.legR * H;
        // 二つに割れた蹄
        for (const k of b.hi ? [1, -1] : [0])
          b.loft([{ c: [x - r * 0.1, 0.075 * H, l.side * zLeg + k * r * 0.5], a: r * (k ? 0.5 : 1), b: r * 0.85, shade: 0.9 }, { c: [x + r * 0.35, 0.004 * H, l.side * zLeg + k * r * 0.55], a: r * (k ? 0.58 : 1.1), b: r * 1.35, shade: 0.7 }], b.seg(6, 4));
      }
      b.gait = 0;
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

/** 食む時の首の下げ（ラジアン）と、尾の振りの強さ */
const GRAZE: Record<string, number> = { white_serow: 1.6, forest_deer: 1.55, rock_sheep: 1.3, salt_goat: 1.4, mist_wolf: 0.55, rock_devourer: 0.3 };
const TAIL: Record<string, number> = { mist_wolf: 0.8, rock_devourer: 0.5 };

/** 関節の位置（Motion の uRig。body() の脚の骨と揃える）。四つ足でなければ null */
export function quadRig(id: string): number[] | null {
  const f = FRAMES[id];
  const m = creatureModelOf(id);
  if (!f || !m) return null;
  const { length: L, height: H, width: W } = m.size;
  const dv = f.deep * H;
  const yc = f.back * H - dv;
  const a = footX(true, L);
  const h = footX(false, L);
  return [
    a - 0.02 * L, yc - dv * 0.1, a + 0.004 * L, H * 0.225,
    a - 0.002 * L, H * 0.065, h + 0.01 * L, yc,
    h - 0.038 * L, H * 0.245, h - 0.008 * L, H * 0.065,
    f.neck[0] * L, f.neck[1] * H - f.neckR * H * 0.3, f.head[0] * L, f.head[1] * H,
    L, H, W, GRAZE[id],
    yc, -0.41 * L, yc - dv * 0.1, TAIL[id] ?? 1.2,
  ];
}

const footX = (front: boolean, L: number): number => (front ? 0.21 : -0.31) * L;

/** 胴から脚・首・頭までを1枚の皮に彫り出し、毛を植える */
function body(b: MeshBuilder, id: string, f: Frame, s: Size, headC: V3, nose: V3, zLeg: number): void {
  const { L, H, W } = s;
  const c = COATS[id];
  const heavy = id === 'rock_devourer';
  const dv = f.deep * H;
  const yc = f.back * H - dv;
  const dh = f.wide * W * 0.5;
  const nr = f.neckR * H;
  const hr = f.headR * H;
  const mr = f.muzzleR * H;
  const r = f.legR * H;
  const k = 0.07 * H;
  const sc = new Sculpt(b.pick(100, 52, 15));

  // 胴：骨盤 → 腰 → 腹の締まり → 肋骨 → 胸
  sc.bone(
    [
      { c: [-0.41 * L, yc + dv * 0.3, 0], a: dh * 0.42, b: dv * 0.45 },
      { c: [-0.32 * L, yc + dv * 0.2, 0], a: dh * 0.8, b: dv * 0.78 },
      { c: [-0.12 * L, yc + dv * (1 - f.waist) * 0.62, 0], a: dh * f.waist * 0.96, b: dv * f.waist },
      { c: [0.08 * L, yc - dv * 0.03, 0], a: dh * 0.98, b: dv * 1.03 },
      { c: [0.21 * L, yc + dv * (heavy ? 0.22 : 0.02), 0], a: dh * (heavy ? 1.12 : 0.86), b: dv * (heavy ? 1.18 : 1.02) },
      { c: [0.29 * L, yc + dv * 0.12, 0], a: dh * 0.5, b: dv * 0.72 },
    ],
    { k }
  );
  // 肩甲・肘の上・腿・尻の筋肉
  sc.pair((z) => {
    sc.ball([0.19 * L, yc + dv * 0.32, z * dh * 0.66], [0.085 * L, dv * 0.7, dh * 0.36], { k });
    sc.ball([0.17 * L, yc - dv * 0.35, z * dh * 0.72], [0.06 * L, dv * 0.5, dh * 0.3], { k });
    sc.ball([-0.29 * L, yc + dv * 0.12, z * dh * 0.58], [0.105 * L, dv * 0.82, dh * 0.42], { k });
    sc.ball([-0.37 * L, yc + dv * 0.1, z * dh * 0.4], [0.05 * L, dv * 0.55, dh * 0.36], { k });
  });
  // 首：背の側の筋と喉
  const nb: V3 = [f.neck[0] * L, f.neck[1] * H - nr * 0.3, 0];
  sc.bone([{ c: [nb[0] - 0.09 * L, nb[1] - nr * 0.45, 0], a: nr * 0.95, b: nr * 1.25 }, { c: mix(nb, headC, 0.4), a: nr * 0.76, b: nr * 1.0 }, { c: [headC[0] - hr * 0.3, headC[1] - hr * 0.1, 0], a: hr * 0.72, b: hr * 0.86 }], { k: k * 1.2 });

  // 頭：頭蓋・頬・鼻筋・下あご。目のくぼみと口の線を彫る
  const at = (t: number, up = 0, z = 0): V3 => {
    const p = mix(headC, nose, t);
    return [p[0], p[1] + up, z];
  };
  const hk = hr * 0.35;
  sc.ball(at(0.0, hr * 0.12), [hr * 1.02, hr * 0.92, hr * 0.8], { k: hk * 1.5 });
  sc.bone([{ c: at(0.2, hr * 0.1), a: hr * 0.6, b: hr * 0.62 }, { c: at(0.55, hr * 0.02), a: mr * 1.05, b: mr * 1.0 }, { c: at(1, mr * 0.1), a: mr * 0.82, b: mr * 0.72 }], { k: hk });
  sc.bone([{ c: at(0.05, -hr * 0.42), a: hr * 0.55, b: hr * 0.36 }, { c: at(0.55, -mr * 0.72), a: mr * 0.72, b: mr * 0.5 }, { c: at(0.92, -mr * 0.72), a: mr * 0.55, b: mr * 0.36 }], { k: hk * 0.5 });
  if (b.hi)
    sc.pair((z) => {
      sc.ball(at(0.12, -hr * 0.12, z * hr * 0.5), [hr * 0.5, hr * 0.46, hr * 0.34], { k: hk });
      // 眉の張り
      sc.ball(at(0.2, hr * 0.58, z * hr * 0.42), [hr * 0.32, hr * 0.14, hr * 0.2], { k: hk * 0.7 });
      sc.ball(at(0.32, hr * 0.32, z * hr * 0.84), [hr * 0.24, hr * 0.16, hr * 0.2], { sign: -1, k: hk * 0.4 });
    });
  // 耳：外へ開いた皿
  const ear = f.ear * H;
  const up = id === 'mist_wolf' || heavy;
  sc.pair((z) => {
    const root = at(-0.25, hr * 0.62, z * hr * 0.55);
    const tip: V3 = up ? [root[0] - ear * 0.1, root[1] + ear, root[2] + z * ear * 0.22] : [root[0] - ear * 0.4, root[1] + ear * 0.38, root[2] + z * ear * 0.9];
    const m = mix(root, tip, 0.45);
    sc.bone([{ c: root, a: ear * 0.16 }, { c: m, a: ear * 0.2 }, { c: tip, a: ear * 0.03 }], { k: hk * 0.4 });
    if (b.near) sc.ball([m[0] + ear * (up ? 0.17 : 0.14), m[1] + (up ? 0.03 : 0.06) * ear, m[2] + (up ? z * ear * 0.08 : 0)], up ? [ear * 0.13, ear * 0.36, ear * 0.12] : [ear * 0.13, ear * 0.12, ear * 0.32], { sign: -1, k: ear * 0.05 });
  });

  // 脚：関節で太く、腱の所で細い。後ろ脚は膝で前へ、飛節で後ろへ折れる
  for (const l of LEGS) {
    const x = footX(l.front, L);
    const z = l.side * zLeg;
    const fat = heavy ? 1.15 : 1;
    const o = { k: k * 0.7, gait: l.phase };
    if (l.front)
      sc.bone(
        [
          { c: [x - 0.03 * L, yc - dv * 0.25, z * 0.88], a: r * 1.7, b: r * 2.2 },
          { c: [x - 0.012 * L, H * 0.42, z * 0.97], a: r * 1.25 * fat, b: r * 1.5 * fat },
          { c: [x + 0.004 * L, H * 0.25, z], a: r * 0.98 * fat, b: r * 1.05 * fat },
          { c: [x - 0.002 * L, H * 0.2, z], a: r * 0.82 * fat },
          { c: [x - 0.004 * L, H * 0.1, z], a: r * 0.7 * fat },
          { c: [x - 0.002 * L, H * 0.065, z], a: r * 0.92 * fat },
          { c: [x + 0.012 * L, H * 0.03, z], a: r * 0.85 * fat },
        ],
        o
      );
    else
      sc.bone(
        [
          { c: [x + 0.01 * L, yc - dv * 0.05, z * 0.8], a: r * 2.0, b: r * 3.0 },
          { c: [x + 0.055 * L, H * 0.42, z * 0.98], a: r * 1.5 * fat, b: r * 1.9 * fat },
          { c: [x + 0.01 * L, H * 0.32, z], a: r * 1.0 * fat, b: r * 1.15 * fat },
          { c: [x - 0.038 * L, H * 0.245, z], a: r * 0.88 * fat, b: r * 1.1 * fat },
          { c: [x - 0.025 * L, H * 0.15, z], a: r * 0.72 * fat },
          { c: [x - 0.008 * L, H * 0.065, z], a: r * 0.92 * fat },
          { c: [x + 0.008 * L, H * 0.03, z], a: r * 0.85 * fat },
        ],
        o
      );
    if (!HOOFED.has(id)) {
      // 足先：指の盛り上がり
      const q = r * (heavy ? 1.3 : 1.25);
      sc.ball([x + q * 0.5, q * 0.55, z], [q * 1.15, q * 0.6, q * 0.95], { k: q * 0.4, gait: l.phase });
      if (b.hi) for (const t of [-0.62, -0.2, 0.2, 0.62]) sc.ball([x + q * (1.45 - 0.25 * Math.abs(t)), q * 0.36, z + t * q], [q * 0.42, q * 0.38, q * 0.25], { k: q * 0.12, gait: l.phase });
    }
  }
  // 尾
  const root: V3 = [-0.4 * L, yc + dv * 0.5, 0];
  if (id === 'mist_wolf') sc.bone([{ c: root, a: 0.035 * H }, { c: [-0.47 * L, yc - dv * 0.1, 0], a: 0.045 * H }, { c: [-0.53 * L, yc - dv * 1.0, 0], a: 0.045 * H }, { c: [-0.55 * L, yc - dv * 1.7, 0], a: 0.012 * H }], { k: k * 0.5 });
  else if (heavy) sc.bone([{ c: root, a: 0.09 * H }, { c: [-0.48 * L, yc - dv * 0.3, 0], a: 0.08 * H }, { c: [-0.55 * L, yc - dv * 1.3, 0], a: 0.06 * H }, { c: [-0.58 * L, yc - dv * 1.9, 0], a: 0.012 * H }], { k });
  else sc.bone([{ c: root, a: 0.03 * H }, { c: [-0.45 * L, yc + dv * (id === 'salt_goat' ? 1.0 : 0.05), 0], a: 0.02 * H }], { k: k * 0.4 });

  const wool = id === 'rock_sheep';
  const legTop = yc - dv * 0.75;
  const onHead = (p: V3): boolean => p[0] > headC[0] - hr * 0.9 && p[1] > Math.min(headC[1], nose[1]) - hr * 1.5;
  const lerp = (a: number, d: number, t: number): number => a + (d - a) * Math.max(0, Math.min(1, t));
  const solid = sc.solid({
    bump: (p) => {
      const n = wobble(p[0] * (7 / H), p[1] * (7 / H), p[2] * (7 / H), 5) - 0.5;
      return (wool && p[1] > legTop && !onHead(p) ? 0.09 : heavy ? 0.02 : 0.008) * H * n;
    },
    sway: (p) => (p[0] < -0.42 * L ? 0.12 : 0),
    paint: (p) => {
      const m = 0.88 + 0.24 * wobble(p[0] * (5 / H), p[1] * (5 / H), p[2] * (5 / H), 9);
      let t = lerp(c.belly, c.back, (p[1] - (yc - dv)) / (2 * dv));
      if (p[1] < legTop) t = lerp(id === 'mist_wolf' ? 1.15 : id === 'forest_deer' ? 0.8 : 0.62, c.belly, p[1] / legTop - 0.3);
      if (onHead(p)) {
        const q = (p[0] - headC[0]) / (nose[0] - headC[0]);
        // 鼻筋は濃く、頬と口元は淡い
        t = p[1] > headC[1] + (nose[1] - headC[1]) * q + hr * 0.2 * (1 - q) ? c.back * 1.05 : c.belly * (wool ? 0.75 : 1);
        if (wool) t *= 0.6;
      }
      if (id === 'forest_deer' && p[0] < -0.4 * L && p[1] > yc) t = 1.8;
      const k2 = t * m;
      return heavy || id === 'mist_wolf' ? [k2, k2, k2 * 1.03] : [k2, k2 * 0.985, k2 * 0.95];
    },
  });
  b.solid(solid);

  plantFur(b, solid, {
    near: c.near, mid: c.mid, lift: c.lift, wide: c.wide, seed: 40, cell: cellOf('fur'),
    len: (p, n) => {
      if (onHead(p)) {
        const q = (p[0] - headC[0]) / (nose[0] - headC[0]);
        if (q > 0.3) return q > 0.75 ? 0 : 0.012 * H;
        return (up && Math.abs(p[2]) > hr * 0.5 && p[1] < headC[1] + hr * 0.3 ? c.ruff * 0.6 : Math.min(c.body, 0.035)) * H;
      }
      if (p[1] < 0.05 * H) return 0;
      if (p[1] < legTop) return lerp(c.leg, c.body * 0.7, (p[1] / legTop - 0.55) * 2) * H;
      if (p[0] < -0.42 * L) return c.tail * H;
      // 胸と首は長い
      const chest = Math.max(0, Math.min(1, (p[0] / L - 0.14) * 8)) * (n[1] < 0.4 ? 1 : 0.7);
      return lerp(c.body, c.ruff, chest) * H * (n[1] < -0.5 ? 1.15 : 1);
    },
    flow: (p, n) => {
      if (onHead(p)) return [-1, p[1] > headC[1] ? 0.25 : -0.35, Math.sign(p[2]) * 0.35];
      if (p[0] < -0.42 * L) return [-0.45, -1, 0];
      if (p[1] < legTop) return [-0.3, -1, 0];
      if (wool) return [jitter(3, Math.round(p[0] * 911 + p[2] * 477)) - 0.5, -0.4, jitter(4, Math.round(p[1] * 733 + p[0] * 311)) - 0.5];
      return [-1, -0.5 - (id === 'salt_goat' ? 1.6 : 0.5) * Math.abs(n[2]) - (p[0] > 0.2 * L ? 0.7 : 0), 0];
    },
  });
  if (id === 'salt_goat') {
    // あごひげ
    const cell = cellOf('hair');
    for (let i = 0; i < b.pick(26, 10, 0); i++) {
      const z = (jitter(61, i) - 0.5) * mr * 1.2;
      const p: V3 = at(0.6 + 0.3 * jitter(62, i), -mr * 1.0, z);
      const len = 0.16 * H * (0.7 + 0.5 * jitter(63, i));
      const w = len * 0.16;
      const a = jitter(64, i) * Math.PI;
      const e: V3 = [Math.cos(a) * w, 0, Math.sin(a) * w];
      const q: V3 = [p[0] - len * 0.25, p[1] - len, z * 0.6];
      b.card([p[0] - e[0], p[1], p[2] - e[2]], [p[0] + e[0], p[1], p[2] + e[2]], [q[0] + e[0], q[1], q[2] + e[2]], [q[0] - e[0], q[1], q[2] - e[2]], cell, [0.5, 0.3, Math.sign(z) * 0.8], 0.8, 1, 0.3);
    }
  }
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
      const n = b.pick(26, 12, 4);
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

/** 岩喰いの巨獣の鎧：背から尾・肩・脚へ重なる、割れた岩の板と、くぼみに付いた苔 */
function rockPlates(b: MeshBuilder, f: Frame, s: Size, headC: V3): void {
  const { L, H, W } = s;
  const dv = f.deep * H;
  const yc = f.back * H - dv;
  const dh = f.wide * W * 0.5;
  const hr = f.headR * H;
  const slab = (c: V3, r: V3, seed: number): void => {
    const g = 0.8 + 0.3 * jitter(seed, 3);
    b.tint = [g, g, g * 0.98];
    b.blob(c, r, 0.3, seed, b.pick(3, 2, 1), 0.5, 9);
    b.tint = [1, 1, 1];
  };
  const rows = b.pick(12, 9, 5);
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1);
    const x = (0.25 - 0.64 * t) * L;
    const big = (0.42 + 0.7 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78))) * H * (7 / rows);
    for (const k of b.hi ? [-2, -1, 0, 1, 2] : [-1, 0, 1]) {
      const a = k * (b.hi ? 0.48 : 0.7) + 0.16 * (i % 2 ? 1 : -1);
      const swell = t < 0.55 ? 1.1 : 0.9;
      const j = jitter(90 + k, i);
      slab([x + (j - 0.5) * 0.05 * L, yc + dv * 0.18 + Math.cos(a) * dv * swell, Math.sin(a) * dh * swell], [big * 0.2, big * (0.11 + 0.07 * j), big * 0.17], i * 7 + k + 100);
    }
  }
  // 額・肩・脚の板
  slab([headC[0] + hr * 0.1, headC[1] + hr * 0.92, 0], [hr * 0.7, hr * 0.26, hr * 0.62], 61);
  for (const z of [1, -1]) slab([headC[0] - hr * 0.5, headC[1] + hr * 0.6, z * hr * 0.6], [hr * 0.45, hr * 0.24, hr * 0.32], 62 + z);
  for (const l of LEGS) {
    b.gait = l.phase;
    const x = footX(l.front, L);
    const z = l.side * dh * 0.62;
    for (const [y, r] of b.hi ? [[0.47, 0.11], [0.36, 0.1], [0.26, 0.085], [0.17, 0.075]] : [[0.38, 0.12]]) slab([x + (l.front ? 0.0 : 0.01) * L, y * H, z + l.side * 0.085 * H], [r * 0.95 * H, r * 0.8 * H, 0.05 * H], Math.round(y * 100) + l.phase * 3 + (l.front ? 0 : 50));
  }
  b.gait = 0;
}
