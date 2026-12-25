/**
 * 描画のための地面の高さ（docs/3d-graphics-2026-12-25.md）
 *
 * 世界の地面は粗い升（1升 約100m）の高さで、判断や歩みはその双一次のつなぎを読む。描画では、同じ升の値を通る
 * なめらかな曲面にし、高い所ほど大きい小さな起伏を足す（折れ目の見える面にしない）。
 * 場面に置く物の高さ（Scene3D）と地形の面（TerrainView）は、必ずこの同じ関数から取る。世界の状態は読むだけ。
 */

const hash = (x: number, y: number): number => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const noise = (x: number, y: number): number => {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = x - i;
  const v = y - j;
  const a = u * u * (3 - 2 * u);
  const b = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b - 0.5;
};

/** 点の間をなめらかにつなぐ（隣の値を行き過ぎない傾きに抑える） */
function join(a: number, b: number, c: number, d: number, t: number): number {
  const lim = (p: number, q: number): number => (p * q <= 0 ? 0 : (2 * p * q) / (p + q));
  const m0 = lim(b - a, c - b);
  const m1 = lim(c - b, d - c);
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * b + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c + (t3 - t2) * m1;
}

/**
 * 升の値 h（cols×rows、升の中心の高さ）の、升の座標 (gx, gy)（升1つ = 1、左上の角が 0）での高さ。
 * ox・oy は、h が世界の一部を切り出したものの時の、切り出しの始まりの升
 */
export function smoothGround(h: ArrayLike<number>, cols: number, rows: number, gx: number, gy: number, ox = 0, oy = 0): number {
  const fx = Math.max(0, Math.min(cols - 1, gx - 0.5));
  const fy = Math.max(0, Math.min(rows - 1, gy - 0.5));
  const c = Math.min(cols - 2, Math.floor(fx));
  const r = Math.min(rows - 2, Math.floor(fy));
  const c0 = Math.max(0, c - 1);
  const c3 = Math.min(cols - 1, c + 2);
  const row = (q: number): number => {
    const o = Math.max(0, Math.min(rows - 1, q)) * cols;
    return join(h[o + c0], h[o + c], h[o + c + 1], h[o + c3], fx - c);
  };
  const y = join(row(r - 1), row(r), row(r + 1), row(r + 2), fy - r);
  // 起伏：海辺の低地は平らなまま、高い所ほど大きい（最大で上下 5m ほど）
  const amp = Math.min(10, Math.max(0, (y - 8) * 0.05));
  if (amp === 0) return y;
  const wx = gx + ox;
  const wy = (gy + oy) * 0.67;
  return y + amp * (0.62 * noise(wx * 1.1, wy * 1.1) + 0.38 * noise(wx * 2.3 + 17, wy * 2.3 + 5));
}

/** 描く面の細かさ：地面の升1つをいくつに分けるか（地形の升と揃えてある） */
export const GROUND_FINE = 4;

/**
 * 描く地面の高さを引く道具。面は細かい格子の三角でできているので、置く物が浮いたり埋まったりしないよう、
 * 格子の角の高さをなめらかな曲面から取り、間は面の三角と同じつなぎ方をする。一度引いた角は覚えておく。
 */
export function groundSampler(h: ArrayLike<number>, cols: number, rows: number, ox = 0, oy = 0): (gx: number, gy: number) => number {
  const w = cols * GROUND_FINE + 1;
  const known = new Map<number, number>();
  const node = (i: number, j: number): number => {
    const key = j * w + i;
    let y = known.get(key);
    if (y === undefined) known.set(key, (y = smoothGround(h, cols, rows, i / GROUND_FINE, j / GROUND_FINE, ox, oy)));
    return y;
  };
  return (gx, gy) => {
    const x = Math.max(0, Math.min(cols, gx)) * GROUND_FINE;
    const y = Math.max(0, Math.min(rows, gy)) * GROUND_FINE;
    const i = Math.min(cols * GROUND_FINE - 1, Math.floor(x));
    const j = Math.min(rows * GROUND_FINE - 1, Math.floor(y));
    const u = x - i;
    const v = y - j;
    const b = node(i + 1, j);
    const d = node(i, j + 1);
    if (u + v <= 1) {
      const a = node(i, j);
      return a + (b - a) * u + (d - a) * v;
    }
    const c = node(i + 1, j + 1);
    return c + (d - c) * (1 - u) + (b - c) * (1 - v);
  };
}
