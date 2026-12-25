/**
 * 表面の細かい質感の絵（docs/3d-graphics-2026-12-25.md）
 *
 * 土・岩・草地・砂・樹皮・木目・布・肌・毛・鱗・茅・小石を、つなぎ目なく並ぶ高さの絵として起動時に計算で作り、1つの配列の絵にまとめる。
 * 画素は RG＝面の傾き（0.5 が平ら）、B＝高さ、A＝広い色むら。外の画像は使わない。
 */

import * as THREE from 'three';
import { jitter } from './MeshBuilder';

export const LAYERS = ['soil', 'rock', 'turf', 'sand', 'bark', 'wood', 'cloth', 'skin', 'fur', 'scale', 'thatch', 'gravel'] as const;
export type Layer = (typeof LAYERS)[number];
export const layerIndex = (l: Layer): number => LAYERS.indexOf(l);

const N = 512;
type Field = Float32Array;
const field = (f: (i: number) => number): Field => {
  const out = new Float32Array(N * N);
  for (let i = 0; i < out.length; i++) out[i] = f(i);
  return out;
};
const smooth = (t: number): number => t * t * (3 - 2 * t);
const step01 = (a: number, b: number, x: number): number => smooth(Math.max(0, Math.min(1, (x - a) / (b - a))));

/** 端でつながる揺らぎ（横 fx・縦 fy の升） */
function value(fx: number, fy: number, seed: number): Field {
  const lat = new Float32Array(fx * fy);
  for (let i = 0; i < lat.length; i++) lat[i] = jitter(seed, i);
  const out = new Float32Array(N * N);
  const x0 = new Int32Array(N);
  const x1 = new Int32Array(N);
  const xs = new Float64Array(N);
  for (let x = 0; x < N; x++) {
    const p = (x / N) * fx;
    const i = Math.floor(p);
    x0[x] = i % fx;
    x1[x] = (i + 1) % fx;
    xs[x] = smooth(p - i);
  }
  for (let y = 0; y < N; y++) {
    const p = (y / N) * fy;
    const j = Math.floor(p);
    const t = smooth(p - j);
    const a = (j % fy) * fx;
    const b = ((j + 1) % fy) * fx;
    for (let x = 0; x < N; x++) {
      const i0 = x0[x];
      const i1 = x1[x];
      const s = xs[x];
      const u = lat[a + i0] + (lat[a + i1] - lat[a + i0]) * s;
      const v = lat[b + i0] + (lat[b + i1] - lat[b + i0]) * s;
      out[y * N + x] = u + (v - u) * t;
    }
  }
  return out;
}

/** 細かさを重ねた揺らぎ（平均 0.5） */
function fbm(fx: number, fy: number, oct: number, seed: number, gain = 0.5): Field {
  const out = new Float32Array(N * N);
  let amp = 1;
  let sum = 0;
  for (let o = 0; o < oct && fx <= N && fy <= N; o++, fx *= 2, fy *= 2, amp *= gain) {
    const v = value(fx, fy, seed + o * 17);
    for (let i = 0; i < out.length; i++) out[i] += v[i] * amp;
    sum += amp;
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

/** 粒：いちばん近い点までの距離・2番目との差・粒の番号の乱数。wx・wy で座標をゆがめる */
function cells(fx: number, fy: number, seed: number, warp?: { x: Field; y: Field; amp: number }): { d: Field; edge: Field; id: Field } {
  const d = new Float32Array(N * N);
  const edge = new Float32Array(N * N);
  const id = new Float32Array(N * N);
  const px = Float32Array.from({ length: fx * fy }, (_, i) => jitter(seed, i));
  const py = Float32Array.from({ length: fx * fy }, (_, i) => jitter(seed + 1, i));
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const o = y * N + x;
      const u = (x / N) * fx + (warp ? (warp.x[o] - 0.5) * warp.amp : 0);
      const v = (y / N) * fy + (warp ? (warp.y[o] - 0.5) * warp.amp : 0);
      const i = Math.floor(u);
      const j = Math.floor(v);
      let a = 9;
      let b = 9;
      let w = 0;
      for (let q = -1; q <= 1; q++)
        for (let p = -1; p <= 1; p++) {
          const c = ((((j + q) % fy) + fy) % fy) * fx + ((((i + p) % fx) + fx) % fx);
          const dx = i + p + px[c] - u;
          const dy = j + q + py[c] - v;
          const r = dx * dx + dy * dy;
          if (r < a) {
            b = a;
            a = r;
            w = c;
          } else if (r < b) b = r;
        }
      d[o] = Math.sqrt(a);
      edge[o] = Math.sqrt(b) - d[o];
      id[o] = jitter(seed + 2, w);
    }
  return { d, edge, id };
}

/** 層ごとの高さ（0〜1）と、傾きの強さ */
function height(l: Layer): { h: Field; slope: number; hue?: Field } {
  switch (l) {
    case 'soil': {
      // 乾いた土：細かい粒とかたまり、ところどころ小石
      const a = fbm(17, 17, 6, 11, 0.7);
      const c = cells(31, 31, 13);
      return { h: field((i) => 0.78 * a[i] + 0.2 * step01(0.12 + 0.36 * c.id[i], 0.02, c.d[i]) * (c.id[i] > 0.5 ? 1 : 0)), slope: 7 };
    }
    case 'rock': {
      // 岩：割れ目と、階段状に欠けた面
      const wx = fbm(4, 4, 4, 21);
      const wy = fbm(4, 4, 4, 22);
      const big = cells(4, 5, 23, { x: wx, y: wy, amp: 1.6 });
      const sm = cells(11, 14, 26, { x: wy, y: wx, amp: 2.2 });
      const f = fbm(8, 8, 6, 24, 0.58);
      return { h: field((i) => 0.42 * big.id[i] * step01(0, 0.16, big.edge[i]) + 0.2 * sm.id[i] * step01(0, 0.12, sm.edge[i]) + 0.38 * f[i] + 0.06), slope: 6 };
    }
    case 'turf': {
      // 枯れ葉と短い草の寝た地面
      const wx = fbm(8, 8, 3, 31);
      const wy = fbm(8, 8, 3, 32);
      const a = fbm(40, 160, 2, 33);
      const b = fbm(160, 40, 2, 34);
      const m = fbm(12, 12, 4, 35);
      const c = cells(44, 44, 36, { x: wx, y: wy, amp: 3 });
      return { h: field((i) => 0.5 * (m[i] > 0.5 ? a[i] : b[i]) + 0.34 * m[i] + 0.16 * c.id[i] * step01(0.02, 0.2, c.edge[i])), slope: 6 };
    }
    case 'sand': {
      // 風と潮の砂紋
      const w = fbm(3, 3, 4, 41);
      const g = fbm(64, 64, 3, 42, 0.8);
      return { h: field((i) => 0.6 * (0.5 + 0.5 * Math.sin(((Math.floor(i / N) / N) * 14 + w[i] * 2.4) * Math.PI * 2)) * (0.5 + 0.5 * w[i]) + 0.25 * g[i] + 0.15 * w[i]), slope: 3.2 };
    }
    case 'bark': {
      // 縦に裂けた樹皮
      const wx = fbm(6, 3, 4, 51);
      const wy = fbm(4, 4, 3, 52);
      const c = cells(12, 3, 53, { x: wx, y: wy, amp: 1.5 });
      const f = fbm(32, 8, 5, 54, 0.6);
      return { h: field((i) => 0.62 * step01(0, 0.34, c.edge[i]) + 0.38 * f[i]), slope: 8 };
    }
    case 'wood': {
      // 板目：縦に流れる年輪の筋と細い割れ
      const w = fbm(4, 2, 3, 61);
      const f = fbm(96, 3, 3, 62, 0.7);
      const cr = value(64, 4, 63);
      const h = field((i) => {
        const ring = 0.5 + 0.5 * Math.sin((((i % N) / N) * 9 + w[i] * 5) * Math.PI * 2);
        return 0.4 * ring + 0.5 * f[i] - 0.35 * step01(0.83, 0.96, cr[i]) + 0.1;
      });
      return { h, slope: 3.2 };
    }
    case 'cloth': {
      // 手織りの麻：太さの揃わない縦糸と横糸
      const a = fbm(64, 4, 2, 71);
      const b = fbm(4, 64, 2, 72);
      const lo = fbm(5, 5, 4, 73);
      return {
        h: field((i) => {
          const x = i % N;
          const y = Math.floor(i / N);
          const u = (x / N) * 64;
          const v = (y / N) * 64;
          const over = (Math.floor(u) + Math.floor(v)) % 2 === 0;
          const s = over ? Math.sin((u % 1) * Math.PI) * (0.6 + 0.6 * a[i]) : Math.sin((v % 1) * Math.PI) * (0.6 + 0.6 * b[i]);
          return 0.7 * s + 0.3 * lo[i];
        }),
        slope: 4,
        hue: lo,
      };
    }
    case 'skin': {
      const wx = fbm(10, 10, 3, 81);
      const c = cells(44, 44, 82, { x: wx, y: wx, amp: 1 });
      const lo = fbm(5, 5, 6, 83, 0.55);
      return { h: field((i) => 0.45 * step01(0, 0.3, c.edge[i]) + 0.55 * lo[i]), slope: 2.4, hue: lo };
    }
    case 'fur': {
      // 縦に流れる短い毛
      const w = fbm(8, 6, 3, 91);
      const a = value(128, 14, 92);
      const b = value(256, 22, 93);
      const lo = fbm(9, 5, 4, 94);
      return {
        h: field((i) => {
          const y = Math.floor(i / N);
          const x = (((i % N) + Math.round((w[i] - 0.5) * 46)) % N + N) % N;
          return 0.4 * a[y * N + x] + 0.3 * b[y * N + x] + 0.3 * lo[i];
        }),
        slope: 5,
        hue: lo,
      };
    }
    case 'scale': {
      // 重なる鱗（下の縁が丸く、根元が隠れる）
      const lo = fbm(6, 6, 5, 101);
      const h = new Float32Array(N * N);
      for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) {
          let best = 0;
          const v = (y / N) * 20;
          for (let q = 0; q <= 1; q++) {
            const row = Math.floor(v) + q;
            const u = (x / N) * 16 + (((row % 2) + 2) % 2) * 0.5;
            const cx = Math.floor(u) + 0.5;
            const dx = (u - cx) * 1.9;
            const dy = row - v + 0.25;
            const t = 1 - Math.sqrt(dx * dx + dy * dy) / 1.18;
            if (t > 0) best = Math.max(best, (q ? 0.42 : 0.72) * step01(0, 0.3, t) + 0.28 * Math.sqrt(Math.max(0, Math.min(1, t))));
          }
          h[y * N + x] = 0.8 * best + 0.2 * lo[y * N + x];
        }
      return { h, slope: 5, hue: lo };
    }
    case 'thatch': {
      const w = fbm(8, 4, 3, 111);
      const a = value(110, 9, 112);
      const b = value(170, 16, 113);
      const lo = fbm(6, 6, 4, 114);
      return {
        h: field((i) => {
          const y = Math.floor(i / N);
          const x = (((i % N) + Math.round((w[i] - 0.5) * 60)) % N + N) % N;
          return 0.5 * a[y * N + x] + 0.3 * b[y * N + x] + 0.2 * lo[i];
        }),
        slope: 7,
        hue: lo,
      };
    }
    case 'gravel': {
      // 丸い小石の敷きつめ
      const a = cells(13, 13, 121);
      const b = cells(34, 34, 124);
      const f = fbm(24, 24, 4, 127);
      return { h: field((i) => Math.max(0.75 * Math.sqrt(step01(0, 0.5, a.edge[i])) * (0.5 + 0.5 * a.id[i]), 0.4 * Math.sqrt(step01(0, 0.4, b.edge[i])) * b.id[i]) + 0.2 * f[i]), slope: 6 };
    }
  }
}

let made: THREE.DataArrayTexture | null = null;
let data: Uint8Array<ArrayBuffer> | null = null;
let painted = 0;
/** 層を1枚だけ作る（3D を開く前の空き時間に少しずつ進める）。全部できていれば false */
export function paintDetailLayer(): boolean {
  if (painted >= LAYERS.length) return false;
  data ??= new Uint8Array(N * N * 4 * LAYERS.length);
  paint(data, painted++);
  return true;
}

function paint(data: Uint8Array<ArrayBuffer>, k: number): void {
  const { h, slope, hue } = height(LAYERS[k]);
  const wide = hue ?? fbm(4, 4, 5, 200 + k);
  // 高さは層ごとに 0〜1 へ伸ばす
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of h) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const s = 1 / (hi - lo || 1);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const dx = (h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)]) * s * slope;
      const dy = (h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]) * s * slope;
      const o = (k * N * N + i) * 4;
      data[o] = Math.max(0, Math.min(255, 127.5 + dx * 63));
      data[o + 1] = Math.max(0, Math.min(255, 127.5 + dy * 63));
      data[o + 2] = (h[i] - lo) * s * 255;
      data[o + 3] = Math.max(0, Math.min(255, (wide[i] - 0.5) * 380 + 127.5));
    }
}

/** 全部の層の絵（一度だけ作り、描画器どうしで共有する。まだの層はここで作る） */
export function detailTextures(): THREE.DataArrayTexture {
  if (made) return made;
  while (paintDetailLayer());
  const t = new THREE.DataArrayTexture(data, N, N, LAYERS.length);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return (made = t);
}
