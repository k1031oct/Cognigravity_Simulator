/**
 * 形を組む道具（docs/3d-graphics-2026-12-25.md）
 *
 * 滑らかな管・塊・葉・角を落とした箱を三角形の並びで組み、最後に「足元の中心が原点・各辺が 1」の箱へ縮めた BufferGeometry にする。
 * - 管は断面を曲線でつないで細かく割り、端を丸める。塊は連続した揺らぎで起伏をつける
 * - 法線は隣り合う面をならして求め、crease より折れた所だけを角として残す
 * - 頂点の持ち物：color（形の中の陰と色むら）／aRig（x＝歩みで振る手足の位相、y＝揺れやすさ）／uv（札は絵の中の位置、木目・樹皮・茅は m、無い所は -9）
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

/** 0〜1 の、なめらかにつながる揺らぎ（形の起伏用） */
export function wobble(x: number, y: number, z: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const f = (t: number): number => t * t * (3 - 2 * t);
  const u = f(x - xi);
  const v = f(y - yi);
  const w = f(z - zi);
  const h = (a: number, b: number, c: number): number => jitter((xi + a) * 7349 + (yi + b) * 9151, (zi + c) * 6271 + seed);
  const l = (a: number, b: number, t: number): number => a + (b - a) * t;
  return l(l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v), l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v), w);
}

/** 管の断面：中心・横の半径・縦の半径 */
export interface Ring {
  c: V3;
  a: number;
  b?: number;
  shade?: number;
}

/** 形の細かさ：0 遠く・1 ふつう・2 間近 */
export type Lod = 0 | 1 | 2;
/** uv の無い所の印（描画の側で、置いた所から質感の絵を引く） */
export const NO_UV = -9;
/** 札の uv に足す印（木目などの m の uv と見分ける） */
export const CARD_UV = 40;

const sphereCache = new Map<number, { v: V3[]; f: [number, number, number][] }>();
/** 20面体を割った球 */
function sphere(detail: number): { v: V3[]; f: [number, number, number][] } {
  const had = sphereCache.get(detail);
  if (had) return had;
  const t = (1 + Math.sqrt(5)) / 2;
  const v = ([[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]] as V3[]).map(norm);
  let f: [number, number, number][] = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  for (let i = 0; i < detail; i++) {
    const mids = new Map<number, number>();
    const m = (a: number, b: number): number => {
      const k = Math.min(a, b) * 65536 + Math.max(a, b);
      let r = mids.get(k);
      if (r === undefined) mids.set(k, (r = v.push(norm(mix(v[a], v[b], 0.5))) - 1));
      return r;
    };
    f = f.flatMap(([a, b, c]) => {
      const ab = m(a, b);
      const bc = m(b, c);
      const ca = m(c, a);
      return [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]] as [number, number, number][];
    });
  }
  const out = { v, f };
  sphereCache.set(detail, out);
  return out;
}

/** 断面の並びを曲線でつないで割る */
export function smoothRings(rings: readonly Ring[], sub: number): Ring[] {
  if (rings.length < 3 || sub < 2) return [...rings];
  const cr = (a: number, b: number, c: number, d: number, t: number): number =>
    b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  const out: Ring[] = [];
  for (let i = 0; i + 1 < rings.length; i++) {
    const [p, q, r, s] = [rings[Math.max(0, i - 1)], rings[i], rings[i + 1], rings[Math.min(rings.length - 1, i + 2)]];
    for (let k = 0; k < sub; k++) {
      const t = k / sub;
      const f = (g: (x: Ring) => number): number => cr(g(p), g(q), g(r), g(s), t);
      out.push({
        c: [f((x) => x.c[0]), f((x) => x.c[1]), f((x) => x.c[2])],
        a: Math.max(Math.min(q.a, r.a) * 0.6, f((x) => x.a)),
        b: Math.max(Math.min(q.b ?? q.a, r.b ?? r.a) * 0.6, f((x) => x.b ?? x.a)),
        shade: f((x) => x.shade ?? 1),
      });
    }
  }
  out.push(rings[rings.length - 1]);
  return out;
}

/** すでに法線のある面（彫り出した体など） */
export interface Solid {
  pos: ArrayLike<number>;
  nor: ArrayLike<number>;
  col: ArrayLike<number>;
  rig: ArrayLike<number>;
  idx: ArrayLike<number>;
}

export class MeshBuilder {
  private readonly pos: number[] = [];
  private readonly col: number[] = [];
  private readonly rig: number[] = [];
  private readonly uvs: number[] = [];
  /** 決まった法線（0,0,0 なら面から求める）と、法線をならす組 */
  private readonly nor: number[] = [];
  private readonly grp: number[] = [];
  private group = 0;
  /** いま組んでいる形の陰（1 そのまま）・歩みの位相・揺れやすさ */
  shade = 1;
  /** 陰に掛ける色（色むら・腹の淡さなど） */
  tint: V3 = [1, 1, 1];
  gait = 0;
  sway = 0;
  /** 揺れやすさを高さや位置で変える時の式（指定があれば sway より優先） */
  swayAt: ((p: V3) => number) | null = null;
  /** これより折れた所は角として残す（度） */
  crease = 62;

  constructor(readonly lod: Lod) {}

  /** 遠く用の粗い形でない */
  get hi(): boolean {
    return this.lod > 0;
  }
  get near(): boolean {
    return this.lod === 2;
  }

  /** 細かさに応じた数 */
  seg(hi: number, lo: number): number {
    return this.hi ? hi : lo;
  }
  /** 間近・ふつう・遠く */
  pick<T>(near: T, mid: T, far: T): T {
    return this.lod === 2 ? near : this.lod === 1 ? mid : far;
  }

  private vert(p: V3, shade: number, n: V3 | null = null, u = NO_UV, v = NO_UV): void {
    const s = shade * this.shade;
    this.pos.push(p[0], p[1], p[2]);
    this.col.push(s * this.tint[0], s * this.tint[1], s * this.tint[2]);
    this.rig.push(this.gait, this.swayAt ? this.swayAt(p) : this.sway);
    this.uvs.push(u, v);
    if (n) this.nor.push(n[0], n[1], n[2]);
    else this.nor.push(0, 0, 0);
    this.grp.push(this.group);
  }

  tri(a: V3, b: V3, c: V3, sa = 1, sb = sa, sc = sa): void {
    this.vert(a, sa);
    this.vert(b, sb);
    this.vert(c, sc);
  }

  quad(a: V3, b: V3, c: V3, d: V3, sa = 1, sb = sa, sc = sa, sd = sa): void {
    this.tri(a, b, c, sa, sb, sc);
    this.tri(a, c, d, sa, sc, sd);
  }

  /** 札：絵（FoliageTexture）の枠 cell = [u0, v0, u1, v1] を貼る四角。a-b が根元、d-c が先。n は光を受ける向き */
  card(a: V3, b: V3, c: V3, d: V3, cell: readonly [number, number, number, number], n: V3, root = 1, tip = 1, swayTip = 0): void {
    const keep = this.sway;
    const at = this.swayAt;
    this.swayAt = null;
    const put = (p: V3, u: number, v: number, s: number, sw: number): void => {
      this.sway = keep + sw;
      this.vert(p, s, n, u + CARD_UV, v);
    };
    const [u0, v0, u1, v1] = cell;
    put(a, u0, v0, root, 0);
    put(b, u1, v0, root, 0);
    put(c, u1, v1, tip, swayTip);
    put(a, u0, v0, root, 0);
    put(c, u1, v1, tip, swayTip);
    put(d, u0, v1, tip, swayTip);
    this.sway = keep;
    this.swayAt = at;
  }

  /** 帯：曲がった道 path に沿って札をつなぐ（髪・垂れた布の端・大きな葉）。side は幅の向き、n は光を受ける向き */
  ribbon(path: readonly V3[], w: number, side: V3, cell: readonly [number, number, number, number], n: V3, root = 0.7, tip = 1.1, swayTip = 0): void {
    const m = path.length - 1;
    const keep = this.sway;
    const s = mul(norm(side), w / 2);
    for (let i = 0; i < m; i++) {
      const t0 = i / m;
      const t1 = (i + 1) / m;
      const v = (t: number): number => cell[1] + (cell[3] - cell[1]) * t;
      const k0 = 1 - 0.35 * t0 * t0;
      const k1 = 1 - 0.35 * t1 * t1;
      this.sway = keep + swayTip * t0 * t0;
      const more = swayTip * (t1 * t1 - t0 * t0);
      this.card(sub(path[i], mul(s, k0)), add(path[i], mul(s, k0)), add(path[i + 1], mul(s, k1)), sub(path[i + 1], mul(s, k1)), [cell[0], v(t0), cell[2], v(t1)], n, root + (tip - root) * t0, root + (tip - root) * t1, more);
    }
    this.sway = keep;
  }

  /** 彫り出した体などをそのまま足す */
  solid(s: Solid): void {
    const put = (i: number): void => {
      this.pos.push(s.pos[i * 3], s.pos[i * 3 + 1], s.pos[i * 3 + 2]);
      this.nor.push(s.nor[i * 3], s.nor[i * 3 + 1], s.nor[i * 3 + 2]);
      this.col.push(s.col[i * 3], s.col[i * 3 + 1], s.col[i * 3 + 2]);
      this.rig.push(s.rig[i * 2], s.rig[i * 2 + 1]);
      this.uvs.push(NO_UV, NO_UV);
      this.grp.push(this.group);
    };
    for (let i = 0; i < s.idx.length; i++) put(s.idx[i]);
  }

  /** 断面をつないだ管（体・手足・角・幹・尾）。端は丸く閉じる。hard は角ばったまま（結晶・石柱の段など） */
  loft(input: readonly Ring[], baseSegs: number, twist = 0, hard = false): void {
    this.group++;
    const segs = hard ? baseSegs : this.pick(Math.max(12, Math.round(baseSegs * 2.6)), Math.max(8, Math.round(baseSegs * 1.5)), baseSegs);
    let rings = hard ? [...input] : smoothRings(input, this.pick(6, 2, 1));
    if (!hard && this.hi) {
      // 端を丸める
      const dome = (end: Ring, next: Ring): Ring[] => {
        const d = norm(sub(end.c, next.c));
        const h = Math.min(end.a, end.b ?? end.a) * 0.7;
        const n = this.pick(3, 2, 1);
        return Array.from({ length: n }, (_, i) => {
          const t = ((i + 1) / (n + 0.35)) * (Math.PI / 2);
          return { c: add(end.c, mul(d, Math.sin(t) * h)), a: end.a * Math.cos(t), b: (end.b ?? end.a) * Math.cos(t), shade: end.shade };
        });
      };
      rings = [...dome(rings[0], rings[1]).reverse(), ...rings, ...dome(rings[rings.length - 1], rings[rings.length - 2])];
    }
    let last: V3 | null = null;
    let run = 0;
    const along: number[] = [];
    const loops: V3[][] = rings.map((r, i) => {
      const p = rings[Math.max(0, i - 1)].c;
      const n = rings[Math.min(rings.length - 1, i + 1)].c;
      if (i) run += Math.hypot(...sub(r.c, p));
      along.push(run);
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
    const around = Math.PI * 2 * Math.max(...rings.map((r) => r.a));
    for (let i = 0; i + 1 < rings.length; i++) {
      const s0 = rings[i].shade ?? 1;
      const s1 = rings[i + 1].shade ?? 1;
      for (let k = 0; k < segs; k++) {
        const j = (k + 1) % segs;
        const u0 = (k / segs) * around;
        const u1 = ((k + 1) / segs) * around;
        const [a, b, c, d] = [loops[i][k], loops[i][j], loops[i + 1][j], loops[i + 1][k]];
        this.vert(a, s0, null, u0, along[i]);
        this.vert(b, s0, null, u1, along[i]);
        this.vert(c, s1, null, u1, along[i + 1]);
        this.vert(a, s0, null, u0, along[i]);
        this.vert(c, s1, null, u1, along[i + 1]);
        this.vert(d, s1, null, u0, along[i + 1]);
      }
    }
    const cap = (loop: V3[], c: V3, s: number, y: number): void => {
      for (let k = 0; k < segs; k++) {
        this.vert(c, s, null, around / 2, y);
        this.vert(loop[k], s, null, (k / segs) * around, y);
        this.vert(loop[(k + 1) % segs], s, null, ((k + 1) / segs) * around, y);
      }
    };
    cap(loops[0], rings[0].c, rings[0].shade ?? 1, 0);
    cap(loops[loops.length - 1], rings[rings.length - 1].c, rings[rings.length - 1].shade ?? 1, run);
  }

  /** 先の細る管（2点を結ぶ） */
  limb(from: V3, to: V3, r0: number, r1: number, segs = this.seg(6, 4)): void {
    this.loft([{ c: from, a: r0 }, { c: to, a: r1 }], segs);
  }

  /** 丸い塊（石・苔・毛のかたまり）。rough で起伏をつけ、下ほど暗くする。cut を大きくすると、割れた岩のように面が立つ */
  blob(c: V3, r: V3, rough = 0, seed = 0, detail = this.pick(3, 2, 1), under = 0.7, cut = 0): void {
    this.group++;
    const { v, f } = sphere(detail);
    const ks = v.map((p) => {
      let k = 1;
      if (rough > 0) {
        k += rough * 1.5 * (wobble(p[0] * 1.3 + 5, p[1] * 1.3 + 5, p[2] * 1.3 + 5, seed) - 0.5);
        k += rough * 0.7 * (wobble(p[0] * 3.1 + 9, p[1] * 3.1 + 9, p[2] * 3.1 + 9, seed + 1) - 0.5);
        if (detail > 2) k += rough * 0.3 * (wobble(p[0] * 7 + 9, p[1] * 7 + 9, p[2] * 7 + 9, seed + 2) - 0.5);
      }
      // 割れた面：いくつかの平面で削ぐ
      for (let i = 0; i < cut; i++) {
        const u = jitter(seed + 11, i) * 2 - 1;
        const a = jitter(seed + 12, i) * Math.PI * 2;
        const q = Math.sqrt(1 - u * u);
        const d = p[0] * q * Math.cos(a) + p[1] * u + p[2] * q * Math.sin(a);
        const at = 0.72 + 0.2 * jitter(seed + 13, i);
        if (d * k > at) k += (at / d - k) * 0.85;
      }
      return k;
    });
    const at = v.map((p, i): V3 => [c[0] + p[0] * r[0] * ks[i], c[1] + p[1] * r[1] * ks[i], c[2] + p[2] * r[2] * ks[i]]);
    // 起伏のくぼみは暗く
    const sh = v.map((p, i) => (under + (1 - under) * Math.min(1, (p[1] + 1) * 0.62)) * Math.min(1.12, Math.max(0.7, 1 + (ks[i] - 1) * 0.7)));
    for (const [a, b, d] of f) this.tri(at[a], at[b], at[d], sh[a], sh[b], sh[d]);
  }

  /** 箱（回転は縦軸 yaw と、前後の傾き pitch）。taper で上の面を縮める。稜は落とし、木目は長い辺に沿わせる */
  box(c: V3, s: V3, yaw = 0, pitch = 0, taper = 1): void {
    this.group++;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const h: V3 = [s[0] / 2, s[1] / 2, s[2] / 2];
    // 稜の落とし（遠くは無し）
    const e = this.hi ? Math.min(0.03, 0.16 * Math.min(s[0], s[1], s[2])) : 0;
    const place = (p: V3): V3 => {
      const k = 1 - (1 - taper) * (p[1] / s[1] + 0.5);
      const px = p[0] * k * cp - p[1] * sp;
      const py = p[0] * k * sp + p[1] * cp;
      const lz = p[2] * k;
      return [c[0] + px * cy - lz * sy, c[1] + py, c[2] + px * sy + lz * cy];
    };
    const long = h[0] >= h[1] && h[0] >= h[2] ? 0 : h[1] >= h[2] ? 1 : 2;
    const seed = Math.round((c[0] * 13.7 + c[1] * 31.1 + c[2] * 57.3) * 97);
    const du = jitter(seed, 1) * 7;
    const dv = jitter(seed, 2) * 7;
    const tone = 0.9 + 0.2 * jitter(seed, 3);
    const lit = (p: V3): number => tone * (p[1] < 0 ? 0.8 : 1);
    // 面 axis の側 sgn の、縁を e だけ引いた四隅
    const corner = (axis: number, sgn: number, i: number, j: number): V3 => {
      const u = (axis + 1) % 3;
      const v = (axis + 2) % 3;
      const p: number[] = [0, 0, 0];
      p[axis] = sgn * h[axis];
      p[u] = i * (h[u] - e);
      p[v] = j * (h[v] - e);
      return p as unknown as V3;
    };
    const put = (p: V3, axis: number): void => {
      // 絵の縦（木目）は長い辺。長い辺を向いた面（木口）はその面の2辺
      const u = (axis + 1) % 3;
      const v = (axis + 2) % 3;
      const [a, b] = v === long ? [u, v] : u === long ? [v, u] : [u, v];
      this.vert(place(p), lit(p) * (axis === long ? 0.82 : 1), null, p[a] + du, p[b] + dv);
    };
    const face = (axis: number, ps: V3[]): void => {
      for (const i of [0, 1, 2, 0, 2, 3]) put(ps[i], axis);
    };
    for (let axis = 0; axis < 3; axis++)
      for (const sgn of [1, -1]) face(axis, [corner(axis, sgn, -1, -1), corner(axis, sgn, 1, -1), corner(axis, sgn, 1, 1), corner(axis, sgn, -1, 1)]);
    if (e === 0) return;
    // 稜：隣り合う2面をつなぐ帯（12本）と、角の三角（8つ）
    for (let axis = 0; axis < 3; axis++) {
      const u = (axis + 1) % 3;
      for (const sa of [1, -1])
        for (const su of [1, -1]) {
          // 面 axis の u=su の縁と、面 u の（その面から見て v'=axis）sa の縁
          const a0 = corner(axis, sa, su, -1);
          const a1 = corner(axis, sa, su, 1);
          const b0 = corner(u, su, -1, sa);
          const b1 = corner(u, su, 1, sa);
          face(axis, [a0, a1, b1, b0]);
        }
    }
    for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) {
      const t: V3[] = [[x * h[0], y * (h[1] - e), z * (h[2] - e)], [x * (h[0] - e), y * h[1], z * (h[2] - e)], [x * (h[0] - e), y * (h[1] - e), z * h[2]]];
      for (const p of t) put(p, 0);
    }
  }

  /** 反った薄い葉・羽根・ひれ：根元から先へ、横幅 w が中ほどで最大になって先で尖る。間近では中央が少しへこむ */
  blade(from: V3, dir: V3, len: number, w: number, side: V3, droop = 0, segs = this.seg(3, 2), swayTip = 0): void {
    this.group++;
    const n = this.pick(segs * 2, segs, segs);
    const d = norm(dir);
    const s = norm(side);
    const up = norm(cross(s, d));
    const pt = (t: number): V3 => add(from, add(mul(d, len * t), [0, -droop * len * t * t, 0]));
    const wide = (t: number): number => w * (0.35 + 2.6 * t * (1 - t)) * (t >= 1 ? 0 : 1);
    const keepAt = this.swayAt;
    if (swayTip > 0) this.swayAt = (p) => swayTip * Math.min(1, Math.hypot(p[0] - from[0], p[1] - from[1], p[2] - from[2]) / len) ** 2;
    for (let i = 0; i < n; i++) {
      const t0 = i / n;
      const t1 = (i + 1) / n;
      const a = pt(t0);
      const b = pt(t1);
      const sh0 = 0.7 + 0.3 * t0;
      const sh1 = 0.7 + 0.3 * t1;
      const w0 = wide(t0) / 2;
      const w1 = wide(t1) / 2;
      const edge = (p: V3, k: number): V3 => add(add(p, mul(s, k)), mul(up, Math.abs(k) * 0.35));
      if (this.near) {
        this.quad(edge(a, -w0), a, b, edge(b, -w1), sh0, sh0 * 0.86, sh1 * 0.86, sh1);
        this.quad(a, edge(a, w0), edge(b, w1), b, sh0 * 0.86, sh0, sh1, sh1 * 0.86);
      } else if (i === n - 1) this.tri(add(a, mul(s, -w0)), add(a, mul(s, w0)), b, sh0, sh0, sh1);
      else this.quad(add(a, mul(s, -w0)), add(a, mul(s, w0)), add(b, mul(s, w1)), add(b, mul(s, -w1)), sh0, sh0, sh1, sh1);
    }
    this.swayAt = keepAt;
  }

  /** 六角の結晶（根元から dir へ伸び、先が尖る。面は平らなまま） */
  crystal(from: V3, dir: V3, len: number, r: number): void {
    const d = norm(dir);
    this.loft([{ c: from, a: r * 0.8, shade: 0.65 }, { c: add(from, mul(d, len * 0.72)), a: r, shade: 1 }, { c: add(from, mul(d, len)), a: r * 0.08, shade: 1.15 }], this.seg(6, 4), 0, true);
  }

  count(): number {
    return this.pos.length / 9;
  }

  /** 組の中で、折れの浅い隣の面とならした法線 */
  private smoothNormals(): Float32Array {
    const n = this.pos.length / 3;
    const out = Float32Array.from(this.nor);
    const faces = n / 3;
    const fn = new Float32Array(n);
    const p = this.pos;
    for (let f = 0; f < faces; f++) {
      const o = f * 9;
      const ax = p[o + 3] - p[o];
      const ay = p[o + 4] - p[o + 1];
      const az = p[o + 5] - p[o + 2];
      const bx = p[o + 6] - p[o];
      const by = p[o + 7] - p[o + 1];
      const bz = p[o + 8] - p[o + 2];
      fn[f * 3] = ay * bz - az * by;
      fn[f * 3 + 1] = az * bx - ax * bz;
      fn[f * 3 + 2] = ax * by - ay * bx;
    }
    const at = new Map<string, number[]>();
    const keys: (number[] | null)[] = new Array(n).fill(null);
    for (let i = 0; i < n; i++) {
      if (out[i * 3] || out[i * 3 + 1] || out[i * 3 + 2]) continue;
      const k = `${this.grp[i]}|${Math.round(p[i * 3] * 2e4)}|${Math.round(p[i * 3 + 1] * 2e4)}|${Math.round(p[i * 3 + 2] * 2e4)}`;
      let l = at.get(k);
      if (!l) at.set(k, (l = []));
      l.push((i / 3) | 0);
      keys[i] = l;
    }
    const lim = Math.cos((this.crease * Math.PI) / 180);
    for (let i = 0; i < n; i++) {
      const l = keys[i];
      if (!l) continue;
      const f = ((i / 3) | 0) * 3;
      const fx = fn[f];
      const fy = fn[f + 1];
      const fz = fn[f + 2];
      const fl = Math.hypot(fx, fy, fz);
      let x = 0;
      let y = 0;
      let z = 0;
      for (const g of l) {
        const gx = fn[g * 3];
        const gy = fn[g * 3 + 1];
        const gz = fn[g * 3 + 2];
        const dot = fx * gx + fy * gy + fz * gz;
        if (dot < lim * fl * Math.hypot(gx, gy, gz)) continue;
        x += gx;
        y += gy;
        z += gz;
      }
      const r = Math.hypot(x, y, z);
      if (r > 1e-20) {
        out[i * 3] = x / r;
        out[i * 3 + 1] = y / r;
        out[i * 3 + 2] = z / r;
      } else out[i * 3 + 1] = 1;
    }
    return out;
  }

  /** 大きさ L・H・W の箱を 1 に縮めて仕上げる（形の座標は m、足元の中心が原点）。同じ頂点はまとめる */
  build(L = 1, H = 1, W = 1): THREE.BufferGeometry {
    const nor = this.smoothNormals();
    const n = this.pos.length / 3;
    const map = new Map<string, number>();
    const idx = new Uint32Array(n);
    const keep: number[] = [];
    const q = (v: number, k: number): number => Math.round(v * k);
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      const key = `${q(this.pos[o], 2e4)},${q(this.pos[o + 1], 2e4)},${q(this.pos[o + 2], 2e4)},${q(nor[o], 60)},${q(nor[o + 1], 60)},${q(nor[o + 2], 60)},${q(this.uvs[i * 2], 2e3)},${q(this.uvs[i * 2 + 1], 2e3)},${q(this.col[o], 50)},${this.rig[i * 2]}`;
      let j = map.get(key);
      if (j === undefined) map.set(key, (j = keep.push(i) - 1));
      idx[i] = j;
    }
    const m = keep.length;
    const p = new Float32Array(m * 3);
    const nn = new Int8Array(m * 4);
    const c = new Float32Array(m * 3);
    const r = new Float32Array(m * 2);
    const u = new Float32Array(m * 2);
    keep.forEach((i, j) => {
      p[j * 3] = this.pos[i * 3] / L;
      p[j * 3 + 1] = this.pos[i * 3 + 1] / H;
      p[j * 3 + 2] = this.pos[i * 3 + 2] / W;
      // 縮めた形の法線（描く時に個体の大きさで戻る）
      const x = nor[i * 3] * L;
      const y = nor[i * 3 + 1] * H;
      const z = nor[i * 3 + 2] * W;
      const l = Math.hypot(x, y, z) || 1;
      nn[j * 4] = Math.round((x / l) * 127);
      nn[j * 4 + 1] = Math.round((y / l) * 127);
      nn[j * 4 + 2] = Math.round((z / l) * 127);
      for (let k = 0; k < 3; k++) c[j * 3 + k] = this.col[i * 3 + k];
      for (let k = 0; k < 2; k++) {
        r[j * 2 + k] = this.rig[i * 2 + k];
        u[j * 2 + k] = this.uvs[i * 2 + k];
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.setAttribute('aRig', new THREE.BufferAttribute(r, 2));
    g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
    g.setIndex(new THREE.BufferAttribute(m < 65536 ? Uint16Array.from(idx) : idx, 1));
    return g;
  }
}
