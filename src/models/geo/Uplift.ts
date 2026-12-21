/**
 * 隆起した岩の尾根（models/Geography の標高の場をつくる段階の1つ）
 *
 * 中央の湾と東の湾の間の岬の列に、山地の前面から海へ続く尾根を置く（半島）。尾根は先端の先で沈み、沈んだ稜線の上の高まりが
 * 島の列として東の縁まで弧を描く（離島。内海の口をふさぐ）。西の岬には、山地の前面が外海へ落ちる短い山脚を置く。
 * 岸の近くには、独立した岩の高まり（後で砂州がつながる陸繋島）を1つ置く。
 * 尾根の位置は大域のうねりがつくる岬から決まる（世界ごとに違う）。標高は「元の標高」と「尾根の斜面」の高い方。
 */

import { WORLD_SCALE } from '../../data/worldScale';
import { RIDGE } from '../../data/landforms';
import { CELLS, GEO_COLS, GEO_ROWS, cellX, cellY, distanceFrom, hash, smoothNoise } from './GeoGrid';

const M = WORLD_SCALE.sizeM;

interface CrestPoint {
  x: number;
  y: number;
  /** 稜線の高さ（m） */
  h: number;
}

export interface Uplift {
  /** 岩の硬さ（0 堆積物〜1 固い地層）：尾根の斜面が地面をつくっている所 */
  rock: Float32Array;
  /** 半島の先端・山脚の先端・島の中心・陸繋島の中心（地図の材料と確認のため） */
  peninsulaTip: { x: number; y: number };
  spurTip: { x: number; y: number };
  islands: { x: number; y: number; crestM: number }[];
  tied: { x: number; y: number; crestM: number } | null;
}

/** 列ごとの海岸線の y（北から見て最初に標高が 0 を下回る所。両隣8列でならす） */
function coastline(elev: Float32Array): number[] {
  const raw = Array.from({ length: GEO_COLS }, (_, c) => {
    for (let r = 0; r < GEO_ROWS; r++) if (elev[r * GEO_COLS + c] < 0) return r / GEO_ROWS;
    return 1;
  });
  return raw.map((_, c) => {
    let s = 0;
    let n = 0;
    for (let k = Math.max(0, c - 4); k <= Math.min(GEO_COLS - 1, c + 4); k++) {
      s += raw[k];
      n++;
    }
    return s / n;
  });
}

/** x の範囲で最も沖へ出た岬 */
function headland(coast: number[], [x0, x1]: readonly [number, number]): { x: number; y: number } {
  let best = Math.floor(x0 * GEO_COLS);
  for (let c = best; c < x1 * GEO_COLS; c++) if (coast[c] > coast[best]) best = c;
  return { x: (best + 0.5) / GEO_COLS, y: coast[best] };
}

/** 稜線（折れ線）からの、尾根の斜面の高さ */
function slopeFrom(crest: readonly CrestPoint[], x: number, y: number, flank: number): number {
  let best = -Infinity;
  for (let k = 1; k < crest.length; k++) {
    const a = crest[k - 1];
    const b = crest[k];
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const L2 = vx * vx + vy * vy;
    const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - a.x) * vx + (y - a.y) * vy) / L2)) : 0;
    const d = Math.hypot(x - a.x - vx * t, y - a.y - vy * t) * M;
    best = Math.max(best, a.h + (b.h - a.h) * t - flank * d);
  }
  return best;
}

/** 尾根・島を標高の場へ加える（elev を書き換える） */
export function raiseRidges(seed: number, elev: Float32Array): Uplift {
  const R = RIDGE;
  const u = (k: number): number => hash(seed ^ 0x2b1d, k);
  const between = ([a, b]: readonly [number, number], v: number): number => a + (b - a) * v;
  const coast = coastline(elev);
  const head = headland(coast, R.peninsulaX);
  const spur = headland(coast, R.spurX);

  // 稜線の横の揺らぎ（両端で消える）と、峠と峰
  const wander = (salt: number, t: number): number => R.wander * (smoothNoise(seed ^ salt, t, 0.3, 4, 1) + 0.4 * smoothNoise(seed ^ salt, t, 5.3, 9, 1)) * Math.min(1, 4 * t, 3 * (1 - t));
  const peaks = (salt: number, t: number): number => 1 + R.crestWave * smoothNoise(seed ^ salt, t, 9.7, 7, 1);

  // 半島：山地の前面 → 岬 → 先端（内海を抱える東へ少し寄る）
  const tip = { x: head.x + R.peninsulaBend, y: Math.min(0.88, head.y + R.peninsulaReach) };
  const peninsula: CrestPoint[] = [];
  for (let k = 0; k <= 20; k++) {
    const t = k / 20;
    const y = R.startY + (tip.y - R.startY) * t;
    const past = Math.max(0, (y - head.y) / (tip.y - head.y));
    const wob = wander(0x4c7, t);
    peninsula.push({ x: head.x + R.peninsulaBend * past * past + wob, y, h: between(R.peninsulaCrestM, t) * peaks(0x4c7, t) });
  }

  // 沈んだ延長：先端から東の縁まで弧を描いて下がる。その上の高まりが島
  const end = { x: 1.03, y: tip.y + R.chainDrop * 0.6 };
  const bow = { x: (tip.x + end.x) / 2, y: tip.y + R.chainDrop * 2 };
  const along = (t: number): { x: number; y: number } => ({
    x: (1 - t) * (1 - t) * tip.x + 2 * t * (1 - t) * bow.x + t * t * end.x,
    y: (1 - t) * (1 - t) * tip.y + 2 * t * (1 - t) * bow.y + t * t * end.y,
  });
  const sill: CrestPoint[] = [];
  for (let k = 0; k <= 12; k++) sill.push({ ...along(k / 12), h: R.sillM });
  let chainM = 0;
  for (let k = 1; k <= 40; k++) chainM += Math.hypot(along(k / 40).x - along((k - 1) / 40).x, along(k / 40).y - along((k - 1) / 40).y) * M;
  const count = Math.max(2, Math.round((chainM * 0.86) / R.islandPitchM));
  const islands: Uplift['islands'] = [];
  const islandCrests: CrestPoint[][] = [];
  for (let k = 0; k < count; k++) {
    const t = 0.14 + ((k + 0.5 + (u(k) - 0.5) * 0.4) / count) * 0.86;
    const p = along(t);
    const q = along(t + 0.01);
    const L = Math.hypot(q.x - p.x, q.y - p.y);
    const half = between(R.islandHalfM, u(k + 20)) / M;
    const h = between(R.islandCrestM, u(k + 40));
    const dx = ((q.x - p.x) / L) * half;
    const dy = ((q.y - p.y) / L) * half;
    islands.push({ ...p, crestM: h });
    islandCrests.push([{ x: p.x - dx, y: p.y - dy, h: h * 0.85 }, { ...p, h }, { x: p.x + dx, y: p.y + dy, h: h * 0.85 }]);
  }

  // 西の山脚：山地の前面 → 西の岬の海岸
  const spurTip = { x: spur.x, y: spur.y + R.spurReach };
  const spurLine: CrestPoint[] = [];
  for (let k = 0; k <= 20; k++) {
    const t = k / 20;
    spurLine.push({ x: spur.x + wander(0x5d3, t), y: R.startY + (spurTip.y - R.startY) * t, h: between(R.spurCrestM, t) * peaks(0x5d3, t) });
  }

  const rock = new Float32Array(CELLS);
  const lift = (crests: readonly (readonly CrestPoint[])[], steep: number): void => {
    for (let i = 0; i < CELLS; i++) {
      const x = cellX(i);
      const y = cellY(i);
      let h = -Infinity;
      // 支尾根と沢：斜面の勾配が場所で変わり、裾が出入りする
      const flank = steep * (1 + R.flankWave * smoothNoise(seed ^ 0x91b, x, y, 17, 17));
      for (const c of crests) h = Math.max(h, slopeFrom(c, x, y, flank));
      if (h === -Infinity) continue;
      // 沢のひだ（斜面の細かい揺らぎ）
      h += 6 * smoothNoise(seed ^ 0x33e, x, y, 34, 34);
      if (h < R.shelfM) h = R.shelfM + (h - R.shelfM) * R.slopeSteepen;
      const e = elev[i];
      if (h > e) elev[i] = h;
      rock[i] = Math.max(rock[i], Math.max(0, Math.min(1, 1 + (h - e) / 25)));
    }
  };
  lift([peninsula, spurLine, sill], R.flank);
  lift(islandCrests, R.islandFlank);

  // 岸の近くの独立した岩：半島の外海側で、岸から tiedOffshoreM ほど沖
  const land = new Uint8Array(CELLS);
  for (let i = 0; i < CELLS; i++) land[i] = elev[i] >= 0 ? 1 : 0;
  const off = distanceFrom(land);
  let tiedCell = -1;
  let tiedScore = Infinity;
  for (let i = 0; i < CELLS; i++) {
    const x = cellX(i);
    const y = cellY(i);
    if (land[i] || x > head.x - 0.05 || x < head.x - 0.15 || y > head.y + 0.06) continue;
    const s = Math.abs(off[i] - R.tiedOffshoreM) + 60 * hash(seed ^ 0x77, i);
    if (s < tiedScore) {
      tiedScore = s;
      tiedCell = i;
    }
  }
  let tied: Uplift['tied'] = null;
  if (tiedCell >= 0) {
    const p = { x: cellX(tiedCell), y: cellY(tiedCell) };
    const w = R.tiedHalfM / M;
    lift([[{ x: p.x - w, y: p.y, h: R.tiedCrestM }, { x: p.x + w, y: p.y, h: R.tiedCrestM }]], R.islandFlank);
    tied = { ...p, crestM: R.tiedCrestM };
  }
  return { rock, peninsulaTip: tip, spurTip, islands, tied };
}
