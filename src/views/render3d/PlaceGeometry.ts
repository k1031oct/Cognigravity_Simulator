/**
 * 場所の形（docs/3d-graphics-2026-12-25.md）
 *
 * 施設6種・住まい3種族・洞窟・穴・遺跡を、材ごとの部品（wall・roof・trim など）に分けて組む。
 * コンセプトアート「環境・建築・都市景観」：黒木の高床と急勾配の切妻屋根・反った棟木、石の神殿と潮珀、苔屋根の石の小屋、珊瑚の住まい。
 * 崩れの段（data/placeModels の damageStages）は形に出す：段2で壁と屋根の板が欠け、段3で屋根が落ち、段4は瓦礫。
 * 座標は m（床が y = 0、入口が +x）。大きさは placeModels の値で、描く時に実際の広さへ伸ばす。
 */

import type * as THREE from 'three';
import { CAVE_MODELS, DWELLING_MODELS, FACILITY_MODELS, RUIN_MODEL, type PlaceModel } from '../../data/placeModels';
import { cellOf } from './FoliageTexture';
import { jitter, MeshBuilder, type Lod, type V3 } from './MeshBuilder';

const MODELS: ReadonlyMap<string, PlaceModel> = new Map([...Object.values(CAVE_MODELS), RUIN_MODEL, ...Object.values(FACILITY_MODELS), ...Object.values(DWELLING_MODELS)].map((m) => [m.id, m]));

interface Dim {
  /** 入口の向き（x）の長さ・横（z）の長さ・高さ */
  w: number;
  d: number;
  h: number;
}

export function placeGeometry(id: string, part: string, damage: number, lod: Lod): THREE.BufferGeometry {
  const m = MODELS.get(id);
  const s: Dim = m ? { w: m.footprintM[0], d: m.footprintM[1], h: m.heightM } : { w: 1, d: 1, h: 1 };
  const b = new MeshBuilder(lod);
  const built = id in FACILITY_MODELS || id.startsWith('dwelling_');
  if (built && damage >= 4) rubble(b, part, s);
  else if (id.startsWith('cave_')) cave(b, part, s, damage);
  else if (id === 'pit') pit(b, part, s);
  else if (id === 'ruin') ruin(b, part, s, damage);
  else if (id === 'shrine') shrine(b, part, s, damage);
  else if (id === 'bellpost') bellpost(b, part, s, damage);
  else if (id === 'market') market(b, part, s, damage);
  else if (id === 'dwelling_abyssal') coralHome(b, part, s, damage);
  else if (id === 'dwelling_highlander') stoneHut(b, part, s, damage);
  else timberHouse(b, id, part, s, damage);
  return b.build(s.w, s.h, s.d);
}

/** 欠けるか（段2から板が抜ける） */
const gone = (damage: number, i: number, seed: number): boolean => damage >= 2 && jitter(seed, i) < (damage >= 3 ? 0.5 : 0.25);

/** 黒木の家（酒場・診療所・工房・人の住まい）：板張りの床と壁・柱と筋交い・急な切妻屋根・反った棟木 */
function timberHouse(b: MeshBuilder, id: string, part: string, s: Dim, dmg: number): void {
  const W = s.w * 0.92;
  const D = s.d * 0.92;
  const wallH = s.h * 0.52;
  const peak = s.h * 1.18;
  const door = 0.55;
  switch (part) {
    case 'wall': {
      // 床板と縁側
      const planks = b.pick(20, 14, 1);
      for (let i = 0; i < planks; i++)
        b.box([(0.06 + 0.01 * (jitter(7, i) - 0.5)) * s.w, 0.03 + 0.012 * jitter(8, i), (-0.5 + (i + 0.5) / planks) * s.d * 1.05], [s.w * 1.14, 0.11, (s.d * 1.05) / planks - (b.hi ? 0.025 : 0)]);
      // 壁：縦の板を少しずつずらして並べ、入口と窓を空ける。板の裏に下地を張って透けを防ぐ
      const n = b.pick(24, 15, 1);
      const side = (x: number, z: number, len: number, alongX: boolean, open: boolean, seed: number): void => {
        const at = (t: number, y: number, out: number): V3 => (alongX ? [t, y, z + Math.sign(z) * out] : [x + Math.sign(x) * out, y, t]);
        const slab = (t: number, w: number, y0: number, y1: number, out: number, th: number): void => b.box(at(t, (y0 + y1) / 2, out), alongX ? [w, y1 - y0, th] : [th, y1 - y0, w]);
        if (b.hi && dmg < 2)
          for (const q of open ? [-1, 1] : [0]) {
            b.shade = 0.35;
            if (q) slab(q * (len / 4 + door / 2), len / 2 - door, 0.08, wallH, -0.05, 0.04);
            else slab(0, len, 0.08, wallH, -0.05, 0.04);
            b.shade = 1;
          }
        for (let i = 0; i < n; i++) {
          if (gone(dmg, i, seed)) continue;
          const t = (-0.5 + (i + 0.5) / n) * len;
          const w = len / n - (b.hi ? 0.012 : 0);
          const out = b.hi ? 0.022 * (i % 2) + 0.008 * jitter(seed, i) : 0;
          const y1 = wallH + 0.08 - 0.03 * jitter(seed + 5, i);
          if (open && b.hi && Math.abs(t) < door + w * 0.4) {
            slab(t, w, wallH * 0.86, y1, out, 0.07);
            continue;
          }
          slab(t, w, 0.06, y1, out, b.hi ? 0.06 : 0.12);
        }
      };
      side(W / 2, 0, D, false, true, 1);
      side(-W / 2, 0, D, false, false, 2);
      side(0, D / 2, W, true, false, 3);
      side(0, -D / 2, W, true, false, 4);
      // 切妻の三角の壁も板を並べる
      if (dmg < 3)
        for (const x of [W / 2, -W / 2]) {
          b.tri([x * 0.985, wallH, -D / 2], [x * 0.985, wallH, D / 2], [x * 0.985, peak * 0.95, 0], 0.5, 0.5, 0.4);
          for (let i = 0; i < b.pick(24, 15, 0); i++) {
            const t = -0.5 + (i + 0.5) / b.pick(24, 15, 1);
            const top = wallH + (peak * 0.95 - wallH) * (1 - Math.abs(t) * 2) - 0.04;
            if (top - wallH > 0.08) b.box([x + Math.sign(x) * 0.022 * (i % 2), (wallH + top) / 2, t * D], [0.05, top - wallH, D / b.pick(24, 15, 1) - 0.012]);
          }
        }
      return;
    }
    case 'trim': {
      const post = 0.17;
      for (const x of [W / 2, -W / 2]) for (const z of [D / 2, -D / 2]) b.box([x, (wallH + 0.2) / 2, z], [post * 1.4, wallH + 0.3, post * 1.4]);
      if (b.hi)
        for (const z of [D / 2 + 0.05, -D / 2 - 0.05]) {
          b.box([0, wallH, z], [W + 0.4, post, post]);
          b.box([0, wallH * 0.45, z], [W, post * 0.7, post * 0.6]);
          b.limb([-W / 2, 0.1, z], [0, wallH, z], 0.07, 0.07, 4);
          b.limb([W / 2, 0.1, z], [0, wallH, z], 0.07, 0.07, 4);
        }
      if (b.hi) {
        // 窓の枠と板戸、入口の枠
        const frame = (c: V3, w: number, h: number, alongX: boolean): void => {
          const bar = (dx: number, dy: number, bw: number, bh: number): void => b.box(alongX ? [c[0] + dx, c[1] + dy, c[2]] : [c[0], c[1] + dy, c[2] + dx], alongX ? [bw, bh, 0.11] : [0.11, bh, bw]);
          for (const q of [1, -1]) {
            bar(q * (w / 2 + 0.04), 0, 0.09, h + 0.2);
            bar(0, q * (h / 2 + 0.04), w + 0.24, 0.09);
          }
          bar(0, 0, 0.04, h);
          bar(0, 0, w, 0.04);
        };
        for (const z of [1, -1]) for (const x of [-0.22, 0.22]) {
          const c: V3 = [x * s.w, wallH * 0.6, z * (D / 2 + 0.09)];
          frame(c, 0.55, 0.6, true);
          for (let i = 0; i < 3; i++) b.box([c[0] + 0.44 + i * 0.105, c[1], c[2]], [0.098, 0.68, 0.035]);
          b.box([c[0] + 0.545, c[1] + 0.2, c[2] + z * 0.03], [0.32, 0.06, 0.03]);
          b.box([c[0] + 0.545, c[1] - 0.2, c[2] + z * 0.03], [0.32, 0.06, 0.03]);
        }
        for (const z of [1, -1]) b.box([W / 2 + 0.05, wallH * 0.45, z * (door + 0.05)], [0.13, wallH * 0.9, 0.12]);
        b.box([W / 2 + 0.05, wallH * 0.89, 0], [0.15, 0.14, door * 2 + 0.36]);
        // 垂木の先と、床を支える根太
        for (let i = 0; i < b.pick(11, 7, 0); i++) for (const z of [1, -1]) {
          const x = (-0.54 + (1.08 * i) / (b.pick(11, 7, 1) - 1)) * s.w;
          if (dmg < 3) b.limb([x, wallH * 0.7, z * s.d * 0.715], [x, wallH * 1.05, z * s.d * 0.42], 0.05, 0.05, 4);
        }
        for (let i = 0; i < 5; i++) b.box([(-0.46 + i * 0.26) * s.w, -0.1, 0], [0.14, 0.15, s.d * 1.03]);
      }
      if (dmg < 3) {
        // 棟木（両端が反り上がる）と破風の交差
        b.loft([{ c: [-s.w * 0.68, peak + 0.42, 0], a: 0.06 }, { c: [-s.w * 0.45, peak + 0.08, 0], a: 0.12 }, { c: [s.w * 0.45, peak + 0.08, 0], a: 0.12 }, { c: [s.w * 0.68, peak + 0.42, 0], a: 0.06 }], 4);
        for (const x of [s.w * 0.57, -s.w * 0.57]) for (const z of [1, -1]) b.limb([x, wallH * 0.7, z * s.d * 0.64], [x, peak + 0.5, -z * 0.28], 0.09, 0.07, 4);
      }
      // 入口の階段と手すり
      for (let i = 0; i < b.seg(5, 1); i++) b.box([s.w * 0.63 + 0.28 * (i + 1), -0.02 - 0.24 * (i + 1), 0], [0.32, 0.09, 1.3]);
      if (b.hi) {
        for (const z of [-0.5, -0.17, 0.17, 0.5].map((k) => k * s.d * 1.03)) if (Math.abs(z) > 0.8 || s.d < 3) b.box([s.w * 0.62, 0.5, z], [0.1, 1, 0.1]);
        for (const z of [1, -1]) b.box([s.w * 0.62, 0.95, z * (s.d * 0.26 + 0.33)], [0.08, 0.08, s.d * 0.52 - 0.6]);
      }
      if (id === 'tavern') {
        // 吊り看板・樽
        b.limb([s.w * 0.5, wallH * 0.95, s.d * 0.36], [s.w * 0.72, wallH * 0.98, s.d * 0.36], 0.05, 0.05, 4);
        b.box([s.w * 0.67, wallH * 0.74, s.d * 0.36], [0.08, 0.55, 0.75]);
        for (const [x, z] of [[0.53, -0.4], [0.53, -0.3], [0.48, -0.35]] as const) barrel(b, [x * s.w + 0.25, 0.1, z * s.d], 0.32, 0.85);
      }
      if (id === 'clinic' && b.hi) {
        // 軒に吊るして干す薬草
        for (let i = 0; i < 7; i++) b.limb([s.w * 0.55, wallH * 0.98, (-0.42 + i * 0.14) * s.d], [s.w * 0.55, wallH * 0.72, (-0.42 + i * 0.14) * s.d], 0.03, 0.12, 4);
      }
      if (id === 'workshop') {
        // 差し掛けの作業場と積んだ丸太
        for (const x of [-0.35, 0.35]) b.box([x * s.w, wallH * 0.38, s.d * 0.86], [0.18, wallH * 0.76, 0.18]);
        for (let i = 0; i < 5; i++) b.limb([-s.w * 0.3, 0.2 + 0.32 * (i > 2 ? 1 : 0), -s.d * (0.6 + 0.045 * (i % 3) + (i > 2 ? 0.02 : 0))], [s.w * 0.25, 0.2 + 0.32 * (i > 2 ? 1 : 0), -s.d * (0.6 + 0.045 * (i % 3) + (i > 2 ? 0.02 : 0))], 0.17, 0.15, b.seg(6, 4));
        b.box([0, 0.75, s.d * 0.7], [s.w * 0.4, 0.14, 0.8]);
      }
      return;
    }
    case 'roof': {
      if (dmg >= 3) return;
      const rows = b.pick(17, 10, 2);
      const cols = b.pick(30, 14, 1);
      const eaveY = wallH * 0.74;
      const eaveZ = s.d * 0.7;
      // 屋根の流れ：軒でわずかに緩む反り
      const y = (t: number): number => eaveY + (peak - eaveY) * (0.84 * t + 0.16 * t * t);
      for (const z of [1, -1]) {
        // 下地（葺き材のすき間から空が透けない）
        if (dmg < 2)
          for (let r = 0; r < 6; r++) {
            const [t0, t1] = [r / 6, (r + 1) / 6];
            b.quad([-0.595 * s.w, y(t0) - 0.03, z * eaveZ * (1 - t0)], [0.595 * s.w, y(t0) - 0.03, z * eaveZ * (1 - t0)], [0.595 * s.w, y(t1) - 0.03, z * eaveZ * (1 - t1)], [-0.595 * s.w, y(t1) - 0.03, z * eaveZ * (1 - t1)], 0.35);
          }
        for (let r = 0; r < rows; r++)
          for (let c = 0; c < cols; c++) {
            // 崩れは広い塊で抜ける
            if (gone(dmg, Math.floor((r / rows) * 6) * 7 + Math.floor((c / cols) * 5), z > 0 ? 21 : 22)) continue;
            // 葺き材：段ごとに半枚ずらし、下の端が浮いて重なる。長さと厚みは1枚ずつ違う
            const off = b.hi && r % 2 ? 0.5 : 0;
            const t0 = Math.max(-0.02, r / rows - (0.35 * jitter(r + 31, c)) / rows);
            const t1 = (r + 1.15) / rows;
            const u = (k: number): number => Math.max(-0.6, Math.min(0.6, -0.6 + (1.2 * (k + off)) / cols)) * s.w;
            const g = b.hi ? 0.01 : 0;
            const [x0, x1] = [u(c) + g, u(c + 1) - g];
            if (x1 - x0 < 0.02) continue;
            const lift = (b.hi ? 0.055 : 0.12) + 0.035 * jitter(r, c);
            const sh = (0.74 + 0.42 * jitter(r + 3, c)) * (0.9 + 0.1 * (r / rows));
            const [y0, y1] = [y(t0) + lift, y(Math.min(1, t1)) + 0.02];
            const [z0, z1] = [z * eaveZ * (1 - t0), z * eaveZ * (1 - Math.min(1, t1))];
            b.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1], sh * 0.95, sh * 0.95, sh * 0.8, sh * 0.8);
            b.quad([x0, y0, z0], [x1, y0, z0], [x1, y0 - lift * 1.1, z0], [x0, y0 - lift * 1.1, z0], sh * 0.5);
          }
        // 軒先のほつれ
        for (let i = 0; i < b.pick(150, 50, 0); i++) {
          const x = (-0.59 + 1.18 * jitter(51, i)) * s.w;
          const l = 0.08 + 0.16 * jitter(52, i);
          b.tri([x - 0.02, eaveY + 0.05, z * eaveZ], [x + 0.02, eaveY + 0.05, z * eaveZ], [x + 0.03 * (jitter(53, i) - 0.5), eaveY - l, z * (eaveZ + 0.04)], 0.8, 0.8, 1.1);
        }
      }
      if (id === 'workshop' && !gone(dmg, 1, 33)) b.quad([-s.w * 0.42, wallH * 0.72, s.d * 0.92], [s.w * 0.42, wallH * 0.72, s.d * 0.92], [s.w * 0.42, wallH * 0.98, s.d * 0.46], [-s.w * 0.42, wallH * 0.98, s.d * 0.46], 0.9);
      return;
    }
    case 'stone':
      // 工房の炉の煙突・診療所の水鉢
      if (id === 'workshop') {
        b.box([-s.w * 0.22, peak * 0.52, -s.d * 0.44], [1.3, peak * 1.05, 1.1], 0, 0, 0.72);
        b.box([-s.w * 0.22, peak * 1.08, -s.d * 0.44], [1.15, 0.22, 1.0]);
      } else if (id === 'clinic') b.loft([{ c: [s.w * 0.55, 0.08, s.d * 0.33], a: 0.32, shade: 0.7 }, { c: [s.w * 0.55, 0.7, s.d * 0.33], a: 0.48 }], b.seg(8, 5));
      else for (const x of [0.32, -0.32]) b.box([x * s.w, 0.02, 0], [0.5, 0.16, s.d * 0.4]);
      return;
    case 'glow': {
      // 窓と軒の灯り（夜だけ光る。明るさは描画器が決める）
      if (dmg >= 2) return;
      for (const z of [1, -1]) {
        for (const x of [-0.22, 0.22]) b.box([x * s.w, wallH * 0.6, z * (D / 2 + 0.07)], [0.55, 0.6, 0.05]);
        if (b.hi) lantern(b, [s.w * 0.6, wallH * 0.8, z * s.d * 0.3], 0.13);
      }
      b.box([-W / 2 - 0.07, wallH * 0.62, 0], [0.05, 0.6, 0.7]);
      return;
    }
    case 'dark':
      if (b.hi) b.box([W / 2 - 0.06, wallH * 0.44, 0], [0.06, wallH * 0.86, door * 2]);
      return;
  }
}

const barrel = (b: MeshBuilder, c: V3, r: number, h: number): void =>
  b.loft([{ c, a: r * 0.82, shade: 0.75 }, { c: [c[0], c[1] + h * 0.5, c[2]], a: r }, { c: [c[0], c[1] + h, c[2]], a: r * 0.82 }], b.seg(8, 5));
const lantern = (b: MeshBuilder, c: V3, r: number): void => b.loft([{ c: [c[0], c[1] - r * 1.4, c[2]], a: r * 0.7 }, { c, a: r }, { c: [c[0], c[1] + r, c[2]], a: r * 0.4 }], 5);

/** 祈りの場：石段の上の石柱と厚い屋根石、海側の壁に埋めた潮珀、上に霧の露を受ける水盤 */
function shrine(b: MeshBuilder, part: string, s: Dim, dmg: number): void {
  const { w, d, h } = s;
  const base = 0.75;
  const col = h * 0.62;
  switch (part) {
    case 'wall':
      for (let i = 0; i < 3; i++) b.box([0, 0.125 + i * 0.25 - 0.1, 0], [w * (1.22 - i * 0.09), 0.27, d * (1.22 - i * 0.09)]);
      for (const x of [0.36, -0.36]) for (const z of [0.36, 0, -0.36]) {
        if (x > 0 && z === 0) continue;
        const cut = gone(dmg, Math.round(x * 10 + z * 3), 41) ? 0.45 : 1;
        b.loft([{ c: [x * w, base, z * d], a: 0.36, shade: 0.75 }, { c: [x * w, base + 0.3, z * d], a: 0.26 }, { c: [x * w, base + col * cut, z * d], a: 0.23 }], b.seg(7, 4));
      }
      b.box([-w * 0.24, base + col * 0.4, 0], [0.5, col * 0.8, d * 0.62], 0, 0, 0.9);
      if (dmg < 3) {
        b.box([0, base + col + 0.16, 0], [w * 1.02, 0.34, d * 1.02]);
        b.box([0, base + col + 0.46, 0], [w * 0.8, 0.3, d * 0.8], 0, 0, 0.88);
        b.loft([{ c: [0, base + col + 0.58, 0], a: 0.5, shade: 0.7 }, { c: [0, base + col + 0.98, 0], a: 0.95 }], b.seg(9, 5));
      }
      return;
    case 'trim':
      b.box([w * 0.02, base + 0.35, 0], [1.1, 0.7, 1.7], 0, 0, 0.92);
      return;
    case 'glow':
      // 埋め込まれた潮珀（淡い青白光）
      for (let i = 0; i < b.seg(9, 3); i++) b.crystal([-w * 0.24 + 0.24, base + 0.35 + col * 0.62 * jitter(1, i), (jitter(2, i) - 0.5) * d * 0.5], [0.9, 0.55, (jitter(3, i) - 0.5) * 0.8], 0.42, 0.09);
      b.crystal([w * 0.02, base + 0.68, 0], [0, 1, 0], 0.95, 0.19);
      return;
  }
}

/** 詰所：高い櫓と吊り鐘、風に鳴る骨 */
function bellpost(b: MeshBuilder, part: string, s: Dim, dmg: number): void {
  const { w, d, h } = s;
  const deck = h * 0.62;
  switch (part) {
    case 'wall': {
      for (const x of [1, -1]) for (const z of [1, -1]) b.limb([x * w * 0.46, -0.4, z * d * 0.46], [x * w * 0.3, h * 0.92, z * d * 0.3], 0.15, 0.11, b.seg(6, 4));
      const n = b.seg(7, 1);
      for (let i = 0; i < n; i++) if (!gone(dmg, i, 51)) b.box([0, deck, (-0.5 + (i + 0.5) / n) * d * 0.95], [w * 0.95, 0.12, (d * 0.95) / n - (b.hi ? 0.04 : 0)]);
      for (const z of [1, -1]) {
        b.limb([-w * 0.42, 0.4, z * d * 0.42], [w * 0.34, deck, z * d * 0.34], 0.07, 0.07, 4);
        b.limb([z * w * 0.42, 0.4, -d * 0.42], [z * w * 0.34, deck, d * 0.34], 0.07, 0.07, 4);
      }
      if (b.hi) {
        for (const z of [0.16, -0.16]) b.limb([w * 0.62, -0.3, z * d], [w * 0.4, deck + 0.4, z * d], 0.06, 0.06, 4);
        for (let i = 0; i < 9; i++) b.box([w * (0.61 - 0.2 * (i / 9)), 0.2 + (deck / 9) * i, 0], [0.07, 0.07, d * 0.34]);
      }
      return;
    }
    case 'trim':
      for (const z of [1, -1]) {
        b.box([0, deck + 0.85, z * d * 0.44], [w * 0.92, 0.08, 0.08]);
        b.box([-w * 0.44, deck + 0.85, 0], [0.08, 0.08, d * 0.9]);
      }
      b.box([0, h * 0.9, 0], [w * 0.66, 0.16, 0.16]);
      return;
    case 'roof': {
      if (dmg >= 3) return;
      const y = h * 0.9;
      const c: V3[] = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, z]) => [x * w * 0.56, y, z * d * 0.56] as V3);
      for (let i = 0; i < 4; i++) {
        const p = c[i];
        const q = c[(i + 1) % 4];
        b.tri(p, q, [0, h * 1.18, 0], 0.8, 0.8, 1.05);
        b.quad(p, q, [q[0] * 0.92, y - 0.1, q[2] * 0.92], [p[0] * 0.92, y - 0.1, p[2] * 0.92], 0.5);
      }
      return;
    }
    case 'bell':
      b.loft([{ c: [0, h * 0.71, 0], a: 0.36, shade: 0.7 }, { c: [0, h * 0.76, 0], a: 0.27 }, { c: [0, h * 0.83, 0], a: 0.2 }, { c: [0, h * 0.87, 0], a: 0.07 }], b.seg(9, 5));
      if (b.hi) for (let i = 0; i < 8; i++) b.limb([(i % 2 ? 1 : -1) * w * 0.4, h * 0.87, (-0.42 + i * 0.12) * d], [(i % 2 ? 1 : -1) * w * 0.4, h * (0.8 - 0.03 * (i % 3)), (-0.42 + i * 0.12) * d], 0.02, 0.035, 4);
      return;
    case 'glow':
      if (dmg < 2) lantern(b, [w * 0.36, deck + 0.75, d * 0.36], 0.17);
      return;
  }
}

/** 市：板の広い台に、布の日よけを張った屋台と、籠・樽・木箱 */
function market(b: MeshBuilder, part: string, s: Dim, dmg: number): void {
  const { w, d, h } = s;
  const stalls: [number, number, number][] = [[-0.3, -0.3, 0], [0.02, -0.32, 1], [0.32, -0.28, 2], [-0.3, 0.3, 3], [0.04, 0.32, 4], [0.33, 0.28, 5]];
  switch (part) {
    case 'wall': {
      const n = b.seg(16, 1);
      for (let i = 0; i < n; i++) if (!gone(dmg, i, 61)) b.box([0, 0.02, (-0.5 + (i + 0.5) / n) * d], [w * (0.98 + 0.04 * jitter(4, i)), 0.13, d / n - (b.hi ? 0.05 : 0)]);
      for (const [x, z] of stalls) {
        for (const px of [-1, 1]) for (const pz of [-1, 1]) b.box([x * w + px * 1.4, h * 0.36, z * d + pz * 0.95], [0.11, h * 0.72 + (pz * z > 0 ? 0.35 : 0), 0.11]);
        b.box([x * w, 0.85, z * d], [2.6, 0.1, 1.1]);
        if (b.hi) for (const px of [-1.1, 1.1]) b.box([x * w + px, 0.45, z * d], [0.1, 0.8, 0.9]);
      }
      return;
    }
    case 'roof':
      if (dmg >= 3) return;
      for (const [x, z, i] of stalls) {
        if (gone(dmg, i, 62)) continue;
        const out = z > 0 ? 1 : -1;
        const cols = b.seg(4, 1);
        for (let c = 0; c < cols; c++) {
          const x0 = x * w - 1.6 + (3.2 * c) / cols;
          const x1 = x * w - 1.6 + (3.2 * (c + 1)) / cols;
          const a: V3 = [x0, h * 0.74, z * d - out * 1.2];
          const q: V3 = [x1, h * 0.74, z * d - out * 1.2];
          const sag = h * 0.78;
          const sh = c % 2 ? 0.82 : 1.05;
          b.quad(a, q, [x1, sag, z * d], [x0, sag, z * d], sh);
          b.quad([x0, sag, z * d], [x1, sag, z * d], [x1, h * 0.92, z * d + out * 1.15], [x0, h * 0.92, z * d + out * 1.15], sh);
          b.tri(a, q, [(x0 + x1) / 2, h * 0.65, z * d - out * 1.22], sh * 0.85);
        }
      }
      return;
    case 'trim':
      for (const [x, z, i] of stalls) {
        barrel(b, [x * w + 1.75, 0.08, z * d + 0.2], 0.3, 0.8);
        b.box([x * w - 1.85, 0.36, z * d - 0.2], [0.62, 0.56, 0.62], i);
        if (b.hi) for (let k = 0; k < 4; k++) b.loft([{ c: [x * w - 0.9 + k * 0.6, 0.9, z * d], a: 0.17, shade: 0.7 }, { c: [x * w - 0.9 + k * 0.6, 1.08, z * d], a: 0.24 }], 7);
      }
      return;
    case 'glow':
      if (dmg < 2) for (const [x, z] of stalls) lantern(b, [x * w + 1.4, h * 0.62, z * d + (z > 0 ? -1.1 : 1.1)], 0.13);
      return;
  }
}

/** 海の民の住まい：珊瑚が育って丸屋根になった家、貝の入口 */
function coralHome(b: MeshBuilder, part: string, s: Dim, dmg: number): void {
  const { w, d, h } = s;
  switch (part) {
    case 'wall': {
      const top = dmg >= 3 ? 0.55 : 1;
      b.loft([{ c: [0, -0.3, 0], a: d * 0.44, b: w * 0.44, shade: 0.6 }, { c: [0, h * 0.28, 0], a: d * 0.47, b: w * 0.47, shade: 0.9 }, { c: [0, h * 0.58 * top, 0], a: d * 0.37, b: w * 0.37 }, ...(dmg >= 3 ? [] : [{ c: [0, h * 0.84, 0] as V3, a: d * 0.2, b: w * 0.2 }, { c: [0, h * 0.95, 0] as V3, a: d * 0.06, b: w * 0.06, shade: 1.1 }])], b.seg(10, 6));
      // 壁から伸びる枝珊瑚
      for (let i = 0; i < b.seg(13, 4); i++) {
        if (gone(dmg, i, 71)) continue;
        const a = 0.7 + (i / 13) * 5.2;
        const y = h * (0.15 + 0.5 * jitter(1, i));
        const r = 0.44 - 0.12 * (y / h);
        const p: V3 = [Math.cos(a) * w * r, y, Math.sin(a) * d * r];
        b.limb(p, [p[0] * 1.22, y + h * (0.22 + 0.25 * jitter(2, i)), p[2] * 1.22], 0.13, 0.05, b.seg(5, 3));
        if (b.hi) b.limb([p[0] * 1.1, y + h * 0.12, p[2] * 1.1], [p[0] * 1.32, y + h * 0.26, p[2] * 1.12], 0.08, 0.03, 4);
      }
      return;
    }
    case 'roof':
      // 入口を縁取る貝と、頂の貝殻
      for (let i = 0; i < b.seg(9, 5); i++) {
        const a = (i / (b.seg(9, 5) - 1)) * Math.PI;
        b.blade([w * 0.46, h * 0.02, 0], [0.12, Math.sin(a) + 0.03, Math.cos(a)], h * 0.52, 0.42, [0, Math.cos(a), -Math.sin(a)], 0, 2);
      }
      return;
    case 'dark':
      b.blob([w * 0.45, h * 0.16, 0], [0.16, h * 0.24, 0.55], 0, 1, b.pick(3, 2, 0), 1);
      return;
    case 'glow':
      if (dmg < 2) for (let i = 0; i < b.seg(6, 2); i++) { const a = 0.9 + i * 0.9; b.blob([Math.cos(a) * w * 0.41, h * 0.5, Math.sin(a) * d * 0.41], [0.13, 0.13, 0.13], 0, i, 0, 1); }
      return;
  }
}

/** 山の民の住まい：野石を積んだ低い円い小屋に、苔の屋根 */
function stoneHut(b: MeshBuilder, part: string, s: Dim, dmg: number): void {
  const { w, d, h } = s;
  const wallH = h * 0.58;
  switch (part) {
    case 'wall': {
      b.loft([{ c: [0, -0.4, 0], a: d * 0.42, b: w * 0.42, shade: 0.55 }, { c: [0, wallH, 0], a: d * 0.38, b: w * 0.38, shade: 0.8 }], b.seg(24, 7), 0, true);
      const rows = b.pick(7, 5, 2);
      const n = b.pick(26, 19, 7);
      for (let r = 0; r < rows; r++)
        for (let i = 0; i < n; i++) {
          if (gone(dmg, r * n + i, 81)) continue;
          const a = ((i + (r % 2) * 0.5) / n) * Math.PI * 2;
          if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.3 && r < rows - 1) continue;
          const k = 0.42 - 0.03 * (r / rows);
          const c: V3 = [Math.cos(a) * w * k, (r + 0.45) * (wallH / rows), Math.sin(a) * d * k];
          b.blob(c, [0.3, (wallH / rows) * 0.6, 0.5 * ((w * 2.6) / n / 0.9)].map((v, q) => (q === 1 ? v : Math.min(v, 0.55))) as unknown as V3, 0.2, r * 17 + i, b.pick(3, 2, 0), 0.65, 6);
        }
      return;
    }
    case 'roof': {
      if (dmg >= 3) return;
      // 土を盛った苔の屋根：軒は丸く厚く、頂はゆるい
      b.loft([{ c: [0, wallH * 0.9, 0], a: d * 0.44, b: w * 0.44, shade: 0.4 }, { c: [0, wallH * 0.94, 0], a: d * 0.515, b: w * 0.515, shade: 0.55 }, { c: [0, wallH * 1.05, 0], a: d * 0.535, b: w * 0.535, shade: 0.8 }, { c: [0, wallH * 1.2, 0], a: d * 0.5, b: w * 0.5 }, { c: [0, h * 0.86, 0], a: d * 0.36, b: w * 0.36 }, { c: [0, h * 0.98, 0], a: d * 0.17, b: w * 0.17, shade: 1.1 }, { c: [0, h * 1.01, 0], a: d * 0.05, b: w * 0.05, shade: 1.1 }], b.seg(13, 7));
      const grass = cellOf('grass');
      for (let i = 0; i < b.pick(210, 80, 0); i++) {
        const a = i * 2.4;
        const r = Math.sqrt((i + 0.5) / b.pick(210, 80, 1));
        // 屋根の丸みに沿った高さ
        const y = wallH * 1.12 + (h * 1.0 - wallH * 1.12) * Math.sqrt(Math.max(0, 1 - r * r)) - 0.04;
        const p: V3 = [Math.cos(a) * r * 0.52 * w, y, Math.sin(a) * r * 0.52 * d];
        const q = jitter(61, i) * 3.14;
        const l = 0.2 + 0.28 * jitter(62, i);
        const e: V3 = [Math.cos(q) * l * 0.6, 0, Math.sin(q) * l * 0.6];
        const o: V3 = [Math.cos(a) * r * 0.5 * l, l * (1.05 - r * 0.5), Math.sin(a) * r * 0.5 * l];
        const g = 0.8 + 0.5 * jitter(63, i);
        b.card([p[0] - e[0], p[1], p[2] - e[2]], [p[0] + e[0], p[1], p[2] + e[2]], [p[0] + e[0] + o[0], p[1] + o[1], p[2] + e[2] + o[2]], [p[0] - e[0] + o[0], p[1] + o[1], p[2] - e[2] + o[2]], grass, [Math.cos(a) * r * 0.6, 1, Math.sin(a) * r * 0.6], 0.6 * g, 1.3 * g, 0.5);
      }
      for (let i = 0; i < b.seg(16, 0); i++) {
        const a = i * 2.4;
        const r = 0.5 * Math.sqrt((i + 1) / 17);
        b.blade([Math.cos(a) * r * w, h * (1.02 - r * 0.85), Math.sin(a) * r * d], [Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4], 0.34, 0.1, [-Math.sin(a), 0, Math.cos(a)], 0.2, 2, 0.6);
      }
      return;
    }
    case 'trim':
      // 入口の石の楣と、骨の風鈴を吊る流木
      b.box([w * 0.43, wallH * 0.86, 0], [0.5, 0.26, 1.7]);
      b.limb([w * 0.52, -0.2, d * 0.28], [w * 0.56, h * 0.98, d * 0.31], 0.06, 0.04, 5);
      b.limb([w * 0.56, h * 0.95, d * 0.31], [w * 0.62, h * 0.99, d * 0.14], 0.04, 0.025, 4);
      return;
    case 'dark':
      b.box([w * 0.4, wallH * 0.4, 0], [0.3, wallH * 0.8, 0.95]);
      return;
    case 'bell':
      for (let i = 0; i < 3; i++) b.limb([w * (0.575 + 0.02 * i), h * 0.96, d * (0.27 - 0.05 * i)], [w * (0.575 + 0.02 * i), h * (0.82 - 0.03 * i), d * (0.27 - 0.05 * i)], 0.012, 0.028, 4);
      return;
    case 'glow':
      if (dmg < 2) b.box([w * 0.405, wallH * 0.2, 0], [0.32, wallH * 0.3, 0.5]);
      return;
  }
}

/** 洞窟の口：重なる大岩の縁と、奥の闇 */
function cave(b: MeshBuilder, part: string, s: Dim, dmg: number): void {
  const { w, d, h } = s;
  // 口は谷の側（+x）に開く。幅は d の側でなく w を使う（向きを変えても同じ見え方）
  const half = Math.min(w, d) * 0.5;
  switch (part) {
    case 'wall': {
      const n = b.seg(11, 7);
      for (let i = 0; i < n; i++) {
        const a = (i / (n - 1)) * Math.PI;
        const j = jitter(1, i);
        b.blob([-0.1 * w - 0.12 * w * j, Math.sin(a) * h * 0.92, Math.cos(a) * half * 1.12], [w * 0.24, h * (0.3 + 0.14 * j), half * (0.4 + 0.14 * j)], 0.3, i, b.pick(3, 2, 0), 0.55, 6);
      }
      b.blob([-0.36 * w, h * 0.42, 0], [w * 0.34, h * 0.8, half * 1.45], 0.28, 40, b.pick(3, 2, 0), 0.6, 6);
      for (let i = 0; i < b.seg(7, 2) + dmg * 3; i++) b.blob([w * (0.12 + 0.4 * jitter(2, i)), h * 0.05, (jitter(3, i) - 0.5) * half * 3], [0.5 + 0.5 * jitter(4, i), 0.35 + 0.35 * jitter(5, i), 0.5 + 0.4 * jitter(6, i)], 0.32, i + 50, b.pick(3, 2, 0), 0.6, 6);
      return;
    }
    case 'dark':
      b.blob([-0.02 * w, h * 0.3, 0], [w * 0.1, h * 0.62, half * 0.86], 0.06, 2, b.pick(3, 2, 0), 1);
      return;
    case 'trim':
      // 掘った洞窟の坑木
      for (const z of [1, -1]) b.limb([w * 0.1, -0.2, z * half * 0.8], [w * 0.1, h * 0.9, z * half * 0.72], 0.14, 0.13, 5);
      b.box([w * 0.1, h * 0.92, 0], [0.26, 0.26, half * 1.9]);
      return;
  }
}

function pit(b: MeshBuilder, part: string, s: Dim): void {
  const { w, d } = s;
  if (part === 'dark') {
    b.loft([{ c: [0, 0.0, 0], a: d * 0.42, b: w * 0.42 }, { c: [0, 0.07, 0], a: d * 0.4, b: w * 0.4 }], b.seg(24, 6), 0, true);
    return;
  }
  const n = b.seg(13, 7);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    b.blob([Math.cos(a) * w * 0.5, 0.08, Math.sin(a) * d * 0.5], [w * 0.15, 0.22 + 0.16 * jitter(1, i), d * 0.15], 0.3, i, b.pick(3, 2, 0), 0.6, 6);
  }
}

/** 遺跡：円く並ぶ折れた石柱・崩れた壁・塩の吹いた敷石 */
function ruin(b: MeshBuilder, part: string, s: Dim, dmg: number): void {
  const { w, d, h } = s;
  switch (part) {
    case 'wall': {
      const n = Math.max(2, 9 - dmg * 2);
      for (let i = 0; i < n; i++) {
        const a = (i / 9) * Math.PI * 2;
        const tall = h * (1.35 - 0.3 * dmg) * (0.45 + 0.75 * jitter(1, i));
        const c: V3 = [Math.cos(a) * w * 0.38, 0, Math.sin(a) * d * 0.38];
        const lean = (jitter(2, i) - 0.5) * 0.35;
        b.loft([{ c: [c[0], -0.3, c[2]], a: 0.62, shade: 0.6 }, { c: [c[0], 0.35, c[2]], a: 0.5 }, { c: [c[0] + lean, tall, c[2] + lean * 0.5], a: 0.42 }], b.seg(7, 5));
        if (i % 3 === 0 && dmg < 2) b.box([c[0], tall + 0.2, c[2]], [1.3, 0.4, 1.3], a);
      }
      // 崩れた壁
      for (let i = 0; i < b.seg(16, 7); i++) {
        const t = i / 16;
        const y = Math.max(0.3, (1 - dmg * 0.25) * h * 0.55 * (1 - Math.abs(t - 0.4) * 1.3));
        b.box([(-0.42 + 0.02 * jitter(3, i)) * w, y / 2, (t - 0.5) * d * 0.62], [0.75, y, (d * 0.62) / 16 + 0.05], 0.03 * (jitter(4, i) - 0.5));
      }
      return;
    }
    case 'roof':
      // 倒れた梁
      for (let i = 0; i < b.seg(5, 2); i++) { const a = i * 1.9; b.limb([Math.cos(a) * w * 0.12, 0.25, Math.sin(a) * d * 0.12], [Math.cos(a + 0.6) * w * 0.33, 0.35 + 0.5 * jitter(7, i), Math.sin(a + 0.6) * d * 0.33], 0.18, 0.15, 5); }
      return;
    case 'trim':
      for (let i = 0; i < b.seg(24, 9); i++) {
        const a = i * 2.4;
        const r = 0.36 * Math.sqrt(i / 24);
        b.box([Math.cos(a) * r * w, 0.03 + 0.05 * jitter(8, i), Math.sin(a) * r * d], [1.7, 0.16, 1.4], jitter(9, i) * 3);
      }
      return;
  }
}

/** 崩れきった建物：折れた柱と板の山 */
function rubble(b: MeshBuilder, part: string, s: Dim): void {
  if (part === 'glow' || part === 'dark' || part === 'bell') return;
  const seed = part.charCodeAt(0);
  const n = b.seg(9, 4);
  for (let i = 0; i < n; i++) {
    const x = (jitter(seed, i) - 0.5) * s.w * 0.9;
    const z = (jitter(seed + 1, i) - 0.5) * s.d * 0.9;
    const y = 0.15 + 0.3 * jitter(seed + 2, i);
    if (i % 3 === 0) b.blob([x, y, z], [0.6, 0.35, 0.5], 0.3, i, b.pick(3, 2, 0), 0.6, 6);
    else b.box([x, y, z], [s.w * 0.3 * (0.5 + jitter(seed + 3, i)), 0.14, 0.3], jitter(seed + 4, i) * 3, (jitter(seed + 5, i) - 0.5) * 0.6);
  }
}
