/**
 * 形を組む道具（docs/3d-graphics-2026-12-25.md）
 *
 * ローポリの形を三角形の並びで組み、最後に「足元の中心が原点・各辺が 1」の箱へ縮めた BufferGeometry にする。
 * 面の向きの陰は材質の flatShading で付けるので、法線は持たない。頂点ごとに持つのは
 * - color：形の中の陰（付け根・裏・裾を暗く）
 * - aRig ：x＝歩みで振る手足の位相（0 なら振らない。±1 で互い違い）、y＝揺れやすさ（葉・髪・裾・ひれの先ほど大きい）、
 *         z＝人の腕と手の持ち物の印（1 なら姿勢で肩を支点に上げる）
 * 乱れは引数のシードのハッシュだけで決める（決定論）。
 */

import * as THREE from 'three';

export type V3 = readonly [number, number, number];

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** 0〜1 のハッシュ（形の乱れ用） */
export function jitter(a: number, b: number): number {
  let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul((b | 0) + 0x7f4a7c15, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** 管の断面：中心・横の半径・縦の半径 */
export interface Ring {
  c: V3;
  a: number;
  b?: number;
  shade?: number;
}

/** 20面体（丸い塊のもと） */
const ICO = ((): { v: V3[]; f: [number, number, number][] } => {
  const t = (1 + Math.sqrt(5)) / 2;
  const v = ([[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]] as V3[]).map(norm);
  const f: [number, number, number][] = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  return { v, f };
})();

export class MeshBuilder {
  private readonly pos: number[] = [];
  private readonly col: number[] = [];
  private readonly rig: number[] = [];
  /** いま組んでいる形の陰（1 そのまま）・歩みの位相・揺れやすさ */
  shade = 1;
  gait = 0;
  sway = 0;
  arm = 0;
  /** 揺れやすさを高さや位置で変える時の式（指定があれば sway より優先） */
  swayAt: ((p: V3) => number) | null = null;

  /** hi：近くで見る細かい形。false なら遠くの粗い形 */
  constructor(readonly hi: boolean) {}

  /** 細かさに応じた面の数 */
  seg(hi: number, lo: number): number {
    return this.hi ? hi : lo;
  }

  private vert(p: V3, shade: number): void {
    this.pos.push(p[0], p[1], p[2]);
    this.col.push(shade, shade, shade);
    this.rig.push(this.gait, this.swayAt ? this.swayAt(p) : this.sway, this.arm);
  }

  tri(a: V3, b: V3, c: V3, sa = 1, sb = sa, sc = sa): void {
    this.vert(a, sa * this.shade);
    this.vert(b, sb * this.shade);
    this.vert(c, sc * this.shade);
  }

  quad(a: V3, b: V3, c: V3, d: V3, sa = 1, sb = sa, sc = sa, sd = sa): void {
    this.tri(a, b, c, sa, sb, sc);
    this.tri(a, c, d, sa, sc, sd);
  }

  /** 断面をつないだ管（体・手足・角・幹・尾）。端は閉じる */
  loft(rings: readonly Ring[], segs: number, twist = 0): void {
    let last: V3 | null = null;
    const loops: V3[][] = rings.map((r, i) => {
      const p = rings[Math.max(0, i - 1)].c;
      const n = rings[Math.min(rings.length - 1, i + 1)].c;
      const t = norm(sub(n, p));
      // 横は水平を保つ（体の左右が傾かない）。まっすぐ立つ管は前後を横の基準にする
      let u: V3 = Math.abs(t[1]) > 0.96 ? last ?? [0, 0, 1] : norm(cross(t, [0, 1, 0]));
      // 曲がって戻る管（巻いた角など）でもねじれないよう、前の断面と同じ側に揃える
      if (last && u[0] * last[0] + u[1] * last[1] + u[2] * last[2] < 0) u = mul(u, -1);
      last = u;
      const w = norm(cross(u, t));
      return Array.from({ length: segs }, (_, k) => {
        const a = ((k + 0.5) / segs) * Math.PI * 2 + twist;
        return add(r.c, add(mul(u, Math.cos(a) * r.a), mul(w, Math.sin(a) * (r.b ?? r.a))));
      });
    });
    for (let i = 0; i + 1 < rings.length; i++) {
      const s0 = rings[i].shade ?? 1;
      const s1 = rings[i + 1].shade ?? 1;
      for (let k = 0; k < segs; k++) {
        const j = (k + 1) % segs;
        this.quad(loops[i][k], loops[i][j], loops[i + 1][j], loops[i + 1][k], s0, s0, s1, s1);
      }
    }
    const cap = (loop: V3[], c: V3, s: number): void => {
      for (let k = 0; k < segs; k++) this.tri(c, loop[k], loop[(k + 1) % segs], s);
    };
    cap(loops[0], rings[0].c, rings[0].shade ?? 1);
    cap(loops[loops.length - 1], rings[rings.length - 1].c, rings[rings.length - 1].shade ?? 1);
  }

  /** 先の細る管（2点を結ぶ） */
  limb(from: V3, to: V3, r0: number, r1: number, segs = this.seg(6, 4)): void {
    this.loft([{ c: from, a: r0 }, { c: to, a: r1 }], segs);
  }

  /** 角ばった塊（岩・葉の茂み・毛のかたまり）。rough で面を乱し、下ほど暗くする */
  blob(c: V3, r: V3, rough = 0, seed = 0, detail = this.hi ? 1 : 0, under = 0.7): void {
    let faces: [V3, V3, V3][] = ICO.f.map(([a, b, d]) => [ICO.v[a], ICO.v[b], ICO.v[d]]);
    for (let i = 0; i < detail; i++)
      faces = faces.flatMap(([a, b, d]) => {
        const ab = norm(mix(a, b, 0.5));
        const bd = norm(mix(b, d, 0.5));
        const da = norm(mix(d, a, 0.5));
        return [[a, ab, da], [ab, b, bd], [da, bd, d], [ab, bd, da]] as [V3, V3, V3][];
      });
    // 同じ頂点は同じだけ乱す（面が割れないように、向きを丸めた値で引く）
    const at = (v: V3): V3 => {
      const key = Math.round(v[0] * 50) * 73856093 + Math.round(v[1] * 50) * 19349663 + Math.round(v[2] * 50) * 83492791;
      const k = 1 + rough * (jitter(key, seed) * 2 - 1);
      return [c[0] + v[0] * r[0] * k, c[1] + v[1] * r[1] * k, c[2] + v[2] * r[2] * k];
    };
    const sh = (v: V3): number => under + (1 - under) * Math.min(1, (v[1] + 1) * 0.62);
    for (const [a, b, d] of faces) this.tri(at(a), at(b), at(d), sh(a), sh(b), sh(d));
  }

  /** 箱（回転は縦軸 yaw と、前後の傾き pitch）。taper で上の面を縮める */
  box(c: V3, s: V3, yaw = 0, pitch = 0, taper = 1): void {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const p = (x: number, y: number, z: number): V3 => {
      const k = y > 0 ? taper : 1;
      const lx = x * s[0] * k;
      const ly = y * s[1];
      const lz = z * s[2] * k;
      const px = lx * cp - ly * sp;
      const py = lx * sp + ly * cp;
      return [c[0] + px * cy - lz * sy, c[1] + py, c[2] + px * sy + lz * cy];
    };
    const v = [p(-0.5, -0.5, -0.5), p(0.5, -0.5, -0.5), p(0.5, -0.5, 0.5), p(-0.5, -0.5, 0.5), p(-0.5, 0.5, -0.5), p(0.5, 0.5, -0.5), p(0.5, 0.5, 0.5), p(-0.5, 0.5, 0.5)];
    const lo = 0.82;
    this.quad(v[0], v[1], v[2], v[3], 0.6);
    this.quad(v[4], v[7], v[6], v[5], 1);
    this.quad(v[0], v[4], v[5], v[1], lo, 1, 1, lo);
    this.quad(v[1], v[5], v[6], v[2], lo, 1, 1, lo);
    this.quad(v[2], v[6], v[7], v[3], lo, 1, 1, lo);
    this.quad(v[3], v[7], v[4], v[0], lo, 1, 1, lo);
  }

  /** 反った薄い葉・羽根・ひれ：根元から先へ、横幅 w が中ほどで最大になって先で尖る */
  blade(from: V3, dir: V3, len: number, w: number, side: V3, droop = 0, segs = this.seg(3, 2), swayTip = 0): void {
    const d = norm(dir);
    const s = norm(side);
    const pt = (t: number): V3 => add(from, add(mul(d, len * t), [0, -droop * len * t * t, 0]));
    const wide = (t: number): number => w * (0.35 + 2.6 * t * (1 - t)) * (t >= 1 ? 0 : 1);
    const keepAt = this.swayAt;
    if (swayTip > 0) this.swayAt = (p) => swayTip * Math.min(1, Math.hypot(p[0] - from[0], p[1] - from[1], p[2] - from[2]) / len) ** 2;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      const a = pt(t0);
      const b = pt(t1);
      const sh0 = 0.7 + 0.3 * t0;
      const sh1 = 0.7 + 0.3 * t1;
      const w0 = wide(t0) / 2;
      const w1 = wide(t1) / 2;
      if (i === segs - 1) this.tri(add(a, mul(s, -w0)), add(a, mul(s, w0)), b, sh0, sh0, sh1);
      else this.quad(add(a, mul(s, -w0)), add(a, mul(s, w0)), add(b, mul(s, w1)), add(b, mul(s, -w1)), sh0, sh0, sh1, sh1);
    }
    this.swayAt = keepAt;
  }

  /** 六角の結晶（根元から dir へ伸び、先が尖る） */
  crystal(from: V3, dir: V3, len: number, r: number): void {
    const d = norm(dir);
    this.loft([{ c: from, a: r * 0.8, shade: 0.65 }, { c: add(from, mul(d, len * 0.72)), a: r, shade: 1 }, { c: add(from, mul(d, len)), a: r * 0.08, shade: 1.15 }], this.seg(6, 4));
  }

  count(): number {
    return this.pos.length / 9;
  }

  /** 大きさ L・H・W の箱を 1 に縮めて仕上げる（形の座標は m、足元の中心が原点） */
  build(L = 1, H = 1, W = 1): THREE.BufferGeometry {
    const p = new Float32Array(this.pos.length);
    for (let i = 0; i < p.length; i += 3) {
      p[i] = this.pos[i] / L;
      p[i + 1] = this.pos[i + 1] / H;
      p[i + 2] = this.pos[i + 2] / W;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    // 法線は flatShading が面から求めるので、読まれない値だけ置く（three の材質が属性を要るため）
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(p.length).fill(0).map((_, i) => (i % 3 === 1 ? 127 : 0)), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(this.col), 3));
    g.setAttribute('aRig', new THREE.BufferAttribute(Float32Array.from(this.rig), 3));
    return g;
  }
}
