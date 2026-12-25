/**
 * 体を彫り出す道具（docs/3d-graphics-2026-12-25.md）
 *
 * 骨（太さの変わる管）と塊を「面までの距離」で置き、つなぎ目をなめらかに溶かし合わせてから、細かい升で面を取り出す。
 * 肩・腿・顎のように部位が重なる所が、継ぎ目のない1枚の皮になる。くぼみの陰と、手足の振り・揺れも頂点に焼く。
 */

import { jitter, type MeshBuilder, norm, smoothRings, type Ring, type Solid, type V3 } from './MeshBuilder';

interface Opt {
  /** となりと溶け合う幅（m） */
  k?: number;
  gait?: number;
  shade?: number;
  /** 正なら足し、負なら削る（目のくぼみ・口） */
  sign?: 1 | -1;
}
interface Prim {
  lo: V3;
  hi: V3;
  k: number;
  gait: number;
  shade: number;
  sign: 1 | -1;
  dist: (x: number, y: number, z: number) => number;
}

/** 毛束の札（FoliageTexture の枠） */
export interface FurSpec {
  /** 間近・ふつうでの束の数 */
  near: number;
  mid: number;
  /** 位置と向きから長さ（m。0 なら生やさない） */
  len: (p: V3, n: V3) => number;
  /** 毛の流れる向き */
  flow: (p: V3, n: V3) => V3;
  /** 立ち上がり（0 寝る〜1 立つ） */
  lift: number;
  /** 幅 ÷ 長さ */
  wide: number;
  cell: readonly [number, number, number, number];
  seed: number;
}

export class Sculpt {
  private readonly prims: Prim[] = [];
  /** 面を作る升の細かさ（いちばん長い辺を割る数） */
  constructor(private readonly cells: number) {}

  private push(lo: V3, hi: V3, o: Opt, dist: Prim['dist']): this {
    this.prims.push({ lo, hi, k: o.k ?? 0.03, gait: o.gait ?? 0, shade: o.shade ?? 1, sign: o.sign ?? 1, dist });
    return this;
  }

  /** 太さの変わる管（断面は横 a × 縦 b）。中心線を曲線でつなぐ */
  bone(rings: readonly Ring[], o: Opt = {}): this {
    const r = smoothRings(rings, rings.length > 14 ? 2 : rings.length > 5 ? 7 : rings.length > 2 ? 4 : 1);
    const lo: number[] = [Infinity, Infinity, Infinity];
    const hi: number[] = [-Infinity, -Infinity, -Infinity];
    for (const q of r)
      for (let i = 0; i < 3; i++) {
        const w = Math.max(q.a, q.b ?? q.a);
        lo[i] = Math.min(lo[i], q.c[i] - w);
        hi[i] = Math.max(hi[i], q.c[i] + w);
      }
    return this.push(lo as unknown as V3, hi as unknown as V3, o, (x, y, z) => {
      let best = Infinity;
      for (let i = 0; i + 1 < r.length; i++) {
        const a = r[i];
        const b = r[i + 1];
        const dx = b.c[0] - a.c[0];
        const dy = b.c[1] - a.c[1];
        const dz = b.c[2] - a.c[2];
        const px = x - a.c[0];
        const py = y - a.c[1];
        const pz = z - a.c[2];
        const t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz || 1)));
        const ra = a.a + (b.a - a.a) * t;
        const rb = (a.b ?? a.a) + ((b.b ?? b.a) - (a.b ?? a.a)) * t;
        const s = ra / rb;
        const qx = px - dx * t;
        const qy = py - dy * t;
        const qz = (pz - dz * t) / s;
        const d = (Math.sqrt(qx * qx + qy * qy + qz * qz) - rb) * Math.min(1, s);
        if (d < best) best = d;
      }
      return best;
    });
  }

  /** 楕円の塊 */
  ball(c: V3, r: V3, o: Opt = {}): this {
    const m = Math.min(r[0], r[1], r[2]);
    return this.push([c[0] - r[0], c[1] - r[1], c[2] - r[2]], [c[0] + r[0], c[1] + r[1], c[2] + r[2]], o, (x, y, z) => {
      const a = (x - c[0]) / r[0];
      const b = (y - c[1]) / r[1];
      const d = (z - c[2]) / r[2];
      return (Math.sqrt(a * a + b * b + d * d) - 1) * m;
    });
  }

  /** 左右に1つずつ */
  pair(f: (side: 1 | -1) => void): this {
    f(1);
    f(-1);
    return this;
  }

  /** 面を取り出す。bump は面を押し出す量（m）、paint は色、soft は面の向きをならす広さ（升。つるりとした体に） */
  solid(o: { bump?: (p: V3) => number; paint?: (p: V3, n: V3) => V3; sway?: (p: V3) => number; soft?: number } = {}): Solid {
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (const p of this.prims)
      if (p.sign > 0)
        for (let i = 0; i < 3; i++) {
          lo[i] = Math.min(lo[i], p.lo[i]);
          hi[i] = Math.max(hi[i], p.hi[i]);
        }
    const h = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / this.cells;
    const pad = 3;
    const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + pad * 2);
    const org = [0, 1, 2].map((i) => lo[i] - pad * h);
    const [nx, ny, nz] = n;
    const at = (i: number, j: number, k: number): number => (i * ny + j) * nz + k;
    const far = 1e3;
    const grid = new Float32Array(nx * ny * nz).fill(far);
    for (const p of this.prims) {
      const m = p.k + 3 * h;
      const a = [0, 1, 2].map((i) => Math.max(0, Math.floor((p.lo[i] - m - org[i]) / h)));
      const b = [0, 1, 2].map((i) => Math.min(n[i] - 1, Math.ceil((p.hi[i] + m - org[i]) / h)));
      for (let i = a[0]; i <= b[0]; i++)
        for (let j = a[1]; j <= b[1]; j++) {
          let o3 = at(i, j, a[2]);
          for (let k = a[2]; k <= b[2]; k++, o3++) {
            const d = p.dist(org[0] + i * h, org[1] + j * h, org[2] + k * h);
            const g = grid[o3];
            const e = p.sign > 0 ? d : -d;
            // なめらかな和（負の部位は差）
            const w = Math.max(0, p.k - Math.abs(g - e)) / p.k;
            grid[o3] = p.sign > 0 ? Math.min(g, e) - w * w * p.k * 0.25 : Math.max(g, e) + w * w * p.k * 0.25;
          }
        }
    }
    // 升ごとに1点（面の通る所の平均）を置き、面の通る辺ごとに四角を張る
    const id = new Int32Array(nx * ny * nz).fill(-1);
    const pos: number[] = [];
    const idx: number[] = [];
    const off = [0, 1, nz, nz + 1, ny * nz, ny * nz + 1, ny * nz + nz, ny * nz + nz + 1];
    const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let i = 0; i + 1 < nx; i++)
      for (let j = 0; j + 1 < ny; j++)
        for (let k = 0; k + 1 < nz; k++) {
          const o0 = at(i, j, k);
          let mask = 0;
          for (let c = 0; c < 8; c++) if (grid[o0 + off[c]] < 0) mask |= 1 << c;
          if (mask === 0 || mask === 255) continue;
          let x = 0;
          let y = 0;
          let z = 0;
          let c = 0;
          for (const [a, b] of edges) {
            if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
            const va = grid[o0 + off[a]];
            const t = va / (va - grid[o0 + off[b]]);
            x += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
            y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
            z += (a & 1) + ((b & 1) - (a & 1)) * t;
            c++;
          }
          id[o0] = pos.length / 3;
          pos.push(org[0] + (i + x / c) * h, org[1] + (j + y / c) * h, org[2] + (k + z / c) * h);
        }
    const quad = (a: number, b: number, c: number, d: number, flip: boolean): void => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      if (flip) idx.push(a, b, c, a, c, d);
      else idx.push(a, c, b, a, d, c);
    };
    for (let i = 1; i + 1 < nx; i++)
      for (let j = 1; j + 1 < ny; j++)
        for (let k = 1; k + 1 < nz; k++) {
          const o0 = at(i, j, k);
          const s = grid[o0] < 0;
          if (s !== grid[o0 + ny * nz] < 0) quad(id[o0], id[at(i, j - 1, k)], id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], s);
          if (s !== grid[o0 + nz] < 0) quad(id[o0], id[at(i, j, k - 1)], id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], s);
          if (s !== grid[o0 + 1] < 0) quad(id[o0], id[at(i - 1, j, k)], id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], s);
        }
    const sample = (x: number, y: number, z: number): number => {
      const fx = Math.max(0, Math.min(nx - 1.001, (x - org[0]) / h));
      const fy = Math.max(0, Math.min(ny - 1.001, (y - org[1]) / h));
      const fz = Math.max(0, Math.min(nz - 1.001, (z - org[2]) / h));
      const i = fx | 0;
      const j = fy | 0;
      const k = fz | 0;
      const o0 = at(i, j, k);
      const u = fx - i;
      const v = fy - j;
      const w = fz - k;
      const l = (a: number, b: number, t: number): number => a + (b - a) * t;
      return l(l(l(grid[o0], grid[o0 + 1], w), l(grid[o0 + nz], grid[o0 + nz + 1], w), v), l(l(grid[o0 + ny * nz], grid[o0 + ny * nz + 1], w), l(grid[o0 + ny * nz + nz], grid[o0 + ny * nz + nz + 1], w), v), u);
    };
    const m = pos.length / 3;
    const nor = new Float32Array(m * 3);
    const col = new Float32Array(m * 3);
    const rig = new Float32Array(m * 2);
    for (let i = 0; i < m; i++) {
      const p: V3 = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
      const e = h * (o.soft ?? 0.8);
      const g = norm([sample(p[0] + e, p[1], p[2]) - sample(p[0] - e, p[1], p[2]), sample(p[0], p[1] + e, p[2]) - sample(p[0], p[1] - e, p[2]), sample(p[0], p[1], p[2] + e) - sample(p[0], p[1], p[2] - e)]);
      // くぼみの陰：面の外へ離れた所で、面までの距離が足りないほど暗い
      let occ = 0;
      for (const [t, w] of [[3, 0.5], [7, 0.3], [14, 0.2]]) {
        const s = Math.min(t * h, sample(p[0] + g[0] * t * h, p[1] + g[1] * t * h, p[2] + g[2] * t * h));
        occ += w * (1 - s / (t * h));
      }
      let shade = (1 - 0.7 * Math.max(0, occ)) * (0.9 + 0.1 * g[1]);
      // 手足の振りと陰は、近い部位のものを混ぜる
      let wt = 0;
      let gait = 0;
      let sh = 0;
      for (const q of this.prims) {
        if (q.sign < 0) continue;
        const w = Math.exp(-Math.max(0, q.dist(p[0], p[1], p[2])) / (0.35 * q.k + 0.5 * h));
        wt += w;
        gait += w * q.gait;
        sh += w * q.shade;
      }
      if (wt > 1e-9) {
        gait /= wt;
        shade *= sh / wt;
      }
      const tint = o.paint ? o.paint(p, g) : ([1, 1, 1] as V3);
      for (let q = 0; q < 3; q++) {
        nor[i * 3 + q] = g[q];
        col[i * 3 + q] = shade * tint[q];
      }
      rig[i * 2] = gait;
      rig[i * 2 + 1] = o.sway ? o.sway(p) : 0;
    }
    const out: Solid = { pos, nor, col, rig, idx };
    if (o.bump) {
      for (let i = 0; i < m; i++) {
        const d = o.bump([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]);
        for (let q = 0; q < 3; q++) pos[i * 3 + q] += nor[i * 3 + q] * d;
      }
      renormal(out);
    }
    return out;
  }
}

/** 面から法線を求め直す */
function renormal(s: Solid): void {
  const n = s.nor as Float32Array;
  const old = Float32Array.from(n);
  n.fill(0);
  const p = s.pos;
  for (let i = 0; i < s.idx.length; i += 3) {
    const [a, b, c] = [s.idx[i] * 3, s.idx[i + 1] * 3, s.idx[i + 2] * 3];
    const u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
    const v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    const x = u[1] * v[2] - u[2] * v[1];
    const y = u[2] * v[0] - u[0] * v[2];
    const z = u[0] * v[1] - u[1] * v[0];
    for (const o of [a, b, c]) {
      n[o] += x;
      n[o + 1] += y;
      n[o + 2] += z;
    }
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    const s2 = n[i] * old[i] + n[i + 1] * old[i + 1] + n[i + 2] * old[i + 2] < 0 ? -1 : 1;
    for (let q = 0; q < 3; q++) n[i + q] = (n[i + q] / l) * s2;
  }
}

/** 体の面に毛束の札を植える。面の広さに応じてむらなく散らす */
export function plantFur(b: MeshBuilder, s: Solid, f: FurSpec): void {
  const n = b.pick(f.near, f.mid, 0);
  if (n === 0) return;
  const tris = s.idx.length / 3;
  const cum = new Float32Array(tris);
  let sum = 0;
  const P = (i: number): V3 => [s.pos[i * 3], s.pos[i * 3 + 1], s.pos[i * 3 + 2]];
  for (let t = 0; t < tris; t++) {
    const [a, c, d] = [P(s.idx[t * 3]), P(s.idx[t * 3 + 1]), P(s.idx[t * 3 + 2])];
    const x = (c[1] - a[1]) * (d[2] - a[2]) - (c[2] - a[2]) * (d[1] - a[1]);
    const y = (c[2] - a[2]) * (d[0] - a[0]) - (c[0] - a[0]) * (d[2] - a[2]);
    const z = (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]);
    cum[t] = sum += Math.hypot(x, y, z);
  }
  const big = b.near ? 1 : 1.5;
  let t = 0;
  for (let i = 0; i < n; i++) {
    const want = ((i + jitter(f.seed, i)) / n) * sum;
    while (t < tris - 1 && cum[t] < want) t++;
    const ids = [s.idx[t * 3], s.idx[t * 3 + 1], s.idx[t * 3 + 2]];
    let u = jitter(f.seed + 1, i);
    let v = jitter(f.seed + 2, i);
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    const w = [1 - u - v, u, v];
    const mixAt = (a: ArrayLike<number>, size: number, q: number): number => ids.reduce((x, id, j) => x + a[id * size + q] * w[j], 0);
    const p: V3 = [mixAt(s.pos, 3, 0), mixAt(s.pos, 3, 1), mixAt(s.pos, 3, 2)];
    const nn = norm([mixAt(s.nor, 3, 0), mixAt(s.nor, 3, 1), mixAt(s.nor, 3, 2)]);
    const len = f.len(p, nn) * big * (0.75 + 0.5 * jitter(f.seed + 3, i));
    if (len <= 0) continue;
    const fl = f.flow(p, nn);
    const dot = fl[0] * nn[0] + fl[1] * nn[1] + fl[2] * nn[2];
    const j2 = 0.5 * (jitter(f.seed + 4, i) - 0.5);
    const tan = norm([fl[0] - nn[0] * dot + j2 * nn[1], fl[1] - nn[1] * dot + j2 * nn[2], fl[2] - nn[2] * dot + j2 * nn[0]]);
    const dir = norm([tan[0] + nn[0] * f.lift, tan[1] + nn[1] * f.lift, tan[2] + nn[2] * f.lift]);
    const side: V3 = [nn[1] * tan[2] - nn[2] * tan[1], nn[2] * tan[0] - nn[0] * tan[2], nn[0] * tan[1] - nn[1] * tan[0]];
    const hw = len * f.wide * 0.5;
    const root: V3 = [p[0] - nn[0] * len * 0.04, p[1] - nn[1] * len * 0.04, p[2] - nn[2] * len * 0.04];
    const tip: V3 = [root[0] + dir[0] * len, root[1] + dir[1] * len, root[2] + dir[2] * len];
    const e = (q: V3, k: number): V3 => [q[0] + side[0] * hw * k, q[1] + side[1] * hw * k, q[2] + side[2] * hw * k];
    const c0 = [mixAt(s.col, 3, 0), mixAt(s.col, 3, 1), mixAt(s.col, 3, 2)];
    const br = 0.86 + 0.28 * jitter(f.seed + 5, i);
    b.tint = [c0[0] * br, c0[1] * br, c0[2] * br];
    b.gait = mixAt(s.rig, 2, 0);
    b.sway = mixAt(s.rig, 2, 1);
    b.card(e(root, -1), e(root, 1), e(tip, 1), e(tip, -1), f.cell, norm([nn[0] + tan[0] * 0.25, nn[1] + tan[1] * 0.25, nn[2] + tan[2] * 0.25]), 0.72, 1.08, 0.12);
  }
  b.tint = [1, 1, 1];
  b.gait = 0;
  b.sway = 0;
}

