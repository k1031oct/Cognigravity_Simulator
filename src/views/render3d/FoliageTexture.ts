/**
 * 札に貼る絵：広葉の枝先・針葉・大きな葉・草の株・毛束・髪（docs/3d-graphics-2026-12-25.md）
 *
 * 1枚の絵を 4×2 の枠に分け、葉や毛を1つずつ描く。R＝明るさ、G＝葉脈からの遠さ（透け）、A＝形の抜き。
 * 縮小した絵（ミップ）は、抜けて薄くならないよう、形の広さが元と同じになる濃さに直す。
 */

import * as THREE from 'three';
import { jitter } from './MeshBuilder';

const CELL = 512;
const COLS = 4;
const ROWS = 2;
export type LeafCell = 'broad' | 'needle' | 'palm' | 'grass' | 'fur' | 'hair' | 'frond' | 'willow';
const ORDER: LeafCell[] = ['broad', 'needle', 'palm', 'grass', 'fur', 'hair', 'frond', 'willow'];

/** 枠の中の位置（u0, v0, u1, v1）。v0 が根元 */
export function cellOf(c: LeafCell): readonly [number, number, number, number] {
  const i = ORDER.indexOf(c);
  const x = i % COLS;
  const y = Math.floor(i / COLS);
  const e = 3 / CELL;
  // 画像は上が 0。根元は枠の下の縁
  return [(x + e) / COLS, (y + 1 - e) / ROWS, (x + 1 - e) / COLS, (y + e) / ROWS];
}

type Ctx = CanvasRenderingContext2D;
const grey = (k: number, g = 0.5): string => `rgb(${Math.round(Math.max(0, Math.min(1, k)) * 255)},${Math.round(g * 255)},0)`;

/** 葉1枚：根元 (x, y) から角度 a へ長さ l・幅 w */
function leaf(c: Ctx, x: number, y: number, a: number, l: number, w: number, k: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  const shape = (s: number): void => {
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(l * 0.25, -w * s, l * 0.7, -w * 0.75 * s, l, 0);
    c.bezierCurveTo(l * 0.7, w * 0.75 * s, l * 0.25, w * s, 0, 0);
  };
  shape(1);
  const g = c.createLinearGradient(0, -w * 0.7, 0, w * 0.7);
  g.addColorStop(0, grey(k * 1.1, 0.9));
  g.addColorStop(0.49, grey(k * 0.95, 0.6));
  g.addColorStop(0.51, grey(k * 0.8, 0.6));
  g.addColorStop(1, grey(k * 0.92, 0.9));
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = grey(k * 0.62, 0.2);
  c.lineWidth = Math.max(1, w * 0.06);
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(l * 0.95, 0);
  for (let i = 1; i < 6; i++) {
    c.moveTo((l * i) / 7, 0);
    c.lineTo((l * i) / 7 + l * 0.12, -w * 0.45 * Math.sin((i / 6.5) * Math.PI));
    c.moveTo((l * i) / 7, 0);
    c.lineTo((l * i) / 7 + l * 0.12, w * 0.45 * Math.sin((i / 6.5) * Math.PI));
  }
  c.stroke();
  c.restore();
}

/** 曲がりながら細くなる1本（草・毛・枝） */
function strand(c: Ctx, x0: number, y0: number, x1: number, y1: number, bend: number, w: number, k: number, tip = 0.1): void {
  const mx = (x0 + x1) / 2 + bend;
  const my = (y0 + y1) / 2;
  const n = 14;
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return [u * u * x0 + 2 * u * t * mx + t * t * x1, u * u * y0 + 2 * u * t * my + t * t * y1, w * (1 - (1 - tip) * t ** 1.6)];
  });
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, grey(k * 0.62, 0.5));
  g.addColorStop(0.5, grey(k, 0.8));
  g.addColorStop(1, grey(k * 1.12, 1));
  c.fillStyle = g;
  c.beginPath();
  pts.forEach(([x, y, r], i) => (i ? c.lineTo(x - r / 2, y) : c.moveTo(x - r / 2, y)));
  [...pts].reverse().forEach(([x, y, r]) => c.lineTo(x + r / 2, y));
  c.closePath();
  c.fill();
}

const DRAW: Record<LeafCell, (c: Ctx, r: (i: number) => number) => void> = {
  // 広葉：曲がった小枝に互い違いの葉
  broad: (c, r) => {
    for (let t = 0; t < 7; t++) {
      const a0 = -Math.PI / 2 + (t - 3) * 0.36 + (r(t) - 0.5) * 0.2;
      const len = CELL * (0.74 - 0.05 * Math.abs(t - 3));
      const ex = CELL / 2 + Math.cos(a0) * len * 0.8;
      const ey = CELL - 6 + Math.sin(a0) * len;
      strand(c, CELL / 2, CELL - 4, ex, ey, 14 * (r(t + 9) - 0.5), 6, 0.34, 0.3);
      for (let i = 1; i <= 8; i++) {
        const q = i / 8;
        const x = CELL / 2 + (ex - CELL / 2) * q;
        const y = CELL - 4 + (ey - CELL + 4) * q;
        const s = i % 2 ? 1 : -1;
        const l = CELL * (0.13 + 0.05 * r(t * 31 + i));
        leaf(c, x, y, a0 + s * (0.75 - 0.4 * q), l, l * 0.3, 0.62 + 0.36 * r(t * 17 + i));
      }
    }
  },
  // 針葉：枝の両側に細い葉がびっしり
  needle: (c, r) => {
    for (let t = 0; t < 5; t++) {
      const a0 = -Math.PI / 2 + (t - 2) * 0.42;
      const len = CELL * 0.86 * (1 - 0.09 * Math.abs(t - 2));
      for (let i = 0; i < 70; i++) {
        const q = 0.08 + 0.92 * (i / 70);
        const x = CELL / 2 + Math.cos(a0) * len * q * 0.7;
        const y = CELL - 4 + Math.sin(a0) * len * q;
        const s = i % 2 ? 1 : -1;
        const l = CELL * 0.1 * (1.1 - 0.5 * q);
        const a = a0 + s * (0.8 + 0.3 * r(i + t * 99));
        strand(c, x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, 0, 5, 0.5 + 0.5 * r(i * 3 + t), 0.3);
      }
      strand(c, CELL / 2, CELL - 4, CELL / 2 + Math.cos(a0) * len * 0.7, CELL - 4 + Math.sin(a0) * len, 0, 6, 0.3, 0.3);
    }
  },
  // 大きな葉の放射（密林の高木）
  palm: (c, r) => {
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i - 4) * 0.33;
      const l = CELL * (0.62 + 0.3 * r(i));
      leaf(c, CELL / 2, CELL - 6, a, l * (1 - 0.06 * Math.abs(i - 4)), CELL * 0.095, 0.55 + 0.4 * r(i + 20));
    }
  },
  grass: (c, r) => {
    for (let i = 0; i < 46; i++) {
      const x = CELL * (0.3 + 0.4 * r(i));
      const lean = (x / CELL - 0.5) * 1.6 + (r(i + 50) - 0.5) * 0.7;
      const h = CELL * (0.45 + 0.52 * r(i + 100));
      strand(c, x, CELL, Math.max(8, Math.min(CELL - 8, x + lean * h * 0.62)), CELL - h, -lean * h * 0.2, 7 + 5 * r(i + 150), 0.6 + 0.4 * r(i + 200), 0.06);
    }
  },
  fur: (c, r) => {
    for (let i = 0; i < 60; i++) {
      const x = CELL * (0.16 + 0.68 * r(i));
      const h = CELL * (0.55 + 0.42 * r(i + 100));
      // 先へ向かって束がまとまる
      const cl = CELL * (0.3 + 0.2 * Math.round(r(i + 300) * 2));
      strand(c, x, CELL, x + (cl - x) * 0.55 + (r(i + 50) - 0.5) * 40, CELL - h, (r(i + 70) - 0.5) * 50, 9 + 5 * r(i + 150), 0.66 + 0.34 * r(i + 200), 0.08);
    }
  },
  hair: (c, r) => {
    for (let i = 0; i < 70; i++) {
      const x = CELL * (0.08 + 0.84 * r(i));
      const h = CELL * (0.72 + 0.27 * r(i + 100));
      strand(c, x, CELL, x + (CELL / 2 - x) * 0.3 + (r(i + 50) - 0.5) * 60, CELL - h, (r(i + 70) - 0.5) * 70, 6 + 5 * r(i + 150), 0.6 + 0.4 * r(i + 200), 0.1);
    }
  },
  // シダの葉：軸の左右に小葉
  frond: (c, r) => {
    for (let i = 26; i >= 1; i--) {
      const q = i / 27;
      const y = CELL - 6 - CELL * 0.95 * q;
      const l = CELL * 0.44 * Math.sin(Math.PI * Math.min(1, 0.22 + q * 0.78)) ** 0.8;
      for (const s of [1, -1]) leaf(c, CELL / 2, y, s > 0 ? -0.42 : Math.PI + 0.42, l, CELL * 0.026, 0.62 + 0.36 * r(i * 2 + s));
    }
    strand(c, CELL / 2, CELL, CELL / 2, CELL * 0.05, 0, 8, 0.45, 0.2);
  },
  // 細長い葉の垂れる枝（マングローブ）
  willow: (c, r) => {
    for (let t = 0; t < 6; t++) {
      const a0 = -Math.PI / 2 + (t - 2.5) * 0.4;
      const len = CELL * (0.66 + 0.2 * r(t + 40));
      for (let i = 1; i <= 9; i++) {
        const q = i / 9;
        const l = CELL * (0.14 + 0.06 * r(t * 31 + i));
        leaf(c, CELL / 2 + Math.cos(a0) * len * q * 0.8, CELL - 4 + Math.sin(a0) * len * q, a0 + (i % 2 ? 1 : -1) * 0.55, l, l * 0.17, 0.55 + 0.42 * r(t * 17 + i));
      }
      strand(c, CELL / 2, CELL - 4, CELL / 2 + Math.cos(a0) * len * 0.8, CELL - 4 + Math.sin(a0) * len, 0, 5, 0.32, 0.3);
    }
  },
};

/** 半分に縮める。色は形のある所だけで平均する */
function half(src: Uint8ClampedArray<ArrayBuffer>, w: number, h: number): Uint8ClampedArray<ArrayBuffer> {
  const W = w >> 1;
  const H = h >> 1;
  const out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let [r, g, a] = [0, 0, 0];
      for (const o of [(y * 2 * w + x * 2) * 4, (y * 2 * w + x * 2 + 1) * 4, ((y * 2 + 1) * w + x * 2) * 4, ((y * 2 + 1) * w + x * 2 + 1) * 4]) {
        const k = src[o + 3] + 0.5;
        r += src[o] * k;
        g += src[o + 1] * k;
        a += k;
      }
      const o = (y * W + x) * 4;
      out[o] = r / a;
      out[o + 1] = g / a;
      out[o + 3] = a / 4;
    }
  return out;
}
/** 枠 i の、閾 t を超える画素の割合 */
function coverage(d: Uint8ClampedArray<ArrayBuffer>, w: number, i: number, t: number): number {
  const s = w / COLS;
  const x0 = (i % COLS) * s;
  const y0 = Math.floor(i / COLS) * s;
  let n = 0;
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) if (d[((y0 + y) * w + x0 + x) * 4 + 3] > t) n++;
  return n / (s * s);
}

let made: THREE.DataTexture | null = null;
export function foliageTexture(): THREE.DataTexture {
  if (made) return made;
  const cv = document.createElement('canvas');
  cv.width = CELL * COLS;
  cv.height = CELL * ROWS;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  ORDER.forEach((name, i) => {
    c.save();
    c.translate((i % COLS) * CELL, Math.floor(i / COLS) * CELL);
    c.beginPath();
    c.rect(2, 2, CELL - 4, CELL - 2);
    c.clip();
    DRAW[name](c, (k) => jitter(900 + i, k));
    c.restore();
  });
  let w = cv.width;
  let h = cv.height;
  let d = c.getImageData(0, 0, w, h).data;
  const base = ORDER.map((_, i) => coverage(d, w, i, 127));
  const mipmaps: { data: Uint8ClampedArray<ArrayBuffer>; width: number; height: number }[] = [];
  let level = d;
  for (;;) {
    mipmaps.push({ data: level, width: w, height: h });
    if (w === 1 && h === 1) break;
    if (h > 1 && w / COLS >= 2) {
      d = half(d, w, h);
      w >>= 1;
      h >>= 1;
      level = new Uint8ClampedArray(d);
      const s = w / COLS;
      if (s >= 4)
        ORDER.forEach((_, i) => {
          // 抜きの広さが元と同じになる閾を探し、そこが半分の濃さになるように伸ばす
          let lo = 0;
          let hi = 255;
          for (let q = 0; q < 8; q++) {
            const t = (lo + hi) / 2;
            if (coverage(d, w, i, t) > base[i]) lo = t;
            else hi = t;
          }
          const k = 127 / Math.max(8, (lo + hi) / 2);
          const x0 = (i % COLS) * s;
          const y0 = Math.floor(i / COLS) * s;
          for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) level[((y0 + y) * w + x0 + x) * 4 + 3] *= k;
        });
    } else {
      // いちばん小さい段は平均の1色で足りる
      w = Math.max(1, w >> 1);
      h = Math.max(1, h >> 1);
      level = new Uint8ClampedArray(w * h * 4).fill(160);
    }
  }
  const t = new THREE.DataTexture(mipmaps[0].data, mipmaps[0].width, mipmaps[0].height);
  t.mipmaps = mipmaps as unknown as typeof t.mipmaps;
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return (made = t);
}
