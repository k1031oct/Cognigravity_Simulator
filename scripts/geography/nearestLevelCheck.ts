/**
 * 段の探し方（nearestAtLevel・nearestInLevels）の確認。使い方：tsx scripts/geography/nearestLevelCheck.ts <シード> [点の数=60]
 * 区画で飛ばす探索の答えが、全部の升を見る総当たりと同じ点になるか、1回の費用（µs）と、見つかった所までの距離を書く
 */
import { GEO_COLS, GEO_PER_X, GEO_PER_Y, GEO_ROWS, activeGeography, homeland, nearestAtLevel, nearestInLevels, terrainLevelAt, useGeography } from '../../src/models/Geography';
import { SeededRandom } from '../../src/utils/prng';

declare const process: { argv: string[]; exitCode?: number };
const seed = Number(process.argv[2] ?? 1000);
const n = Number(process.argv[3] ?? 60);
useGeography(seed);
const v = activeGeography().level;
const h = homeland();
const rng = new SeededRandom(seed);
const LEVELS = [0.04, 0.15, 0.24, 0.32, 0.44, 0.5, 0.67, 0.735, 0.86, 0.88, 0.94];
const RANGES: [number, number][] = [[0.34, 0.6], [0.4, 0.66], [0.02, 0.2], [0.8, 0.99]];

/** 総当たり：同じ距離なら番号の小さい升、同じ升なら東の隣との間が先（走査の順に、より近い時だけ替える） */
function bruteLevel(x: number, y: number, level: number): { x: number; y: number } {
  let d2 = Infinity;
  let out = { x, y };
  const put = (px: number, py: number): void => {
    const d = (px - x) * (px - x) + (py - y) * (py - y);
    if (d < d2) {
      d2 = d;
      out = { x: px, y: py };
    }
  };
  for (let r = 0; r < GEO_ROWS; r++)
    for (let c = 0; c < GEO_COLS; c++) {
      const a = v[r * GEO_COLS + c];
      if (c + 1 < GEO_COLS) {
        const e = v[r * GEO_COLS + c + 1];
        if (a !== e && (a - level) * (e - level) <= 0) put((c + 0.5 + (level - a) / (e - a)) / GEO_PER_X, (r + 0.5) / GEO_PER_Y);
      }
      if (r + 1 < GEO_ROWS) {
        const s = v[(r + 1) * GEO_COLS + c];
        if (a !== s && (a - level) * (s - level) <= 0) put((c + 0.5) / GEO_PER_X, (r + 0.5 + (level - a) / (s - a)) / GEO_PER_Y);
      }
    }
  return out;
}
function bruteRange(x: number, y: number, lo: number, hi: number): { x: number; y: number } {
  const L = terrainLevelAt(x, y);
  if (L >= lo && L <= hi) return { x, y };
  let d2 = Infinity;
  let out = { x, y };
  for (let r = 0; r < GEO_ROWS; r++)
    for (let c = 0; c < GEO_COLS; c++) {
      const a = v[r * GEO_COLS + c];
      if (a < lo || a > hi) continue;
      const px = (c + 0.5) / GEO_PER_X;
      const py = (r + 0.5) / GEO_PER_Y;
      const d = (px - x) * (px - x) + (py - y) * (py - y);
      if (d < d2) {
        d2 = d;
        out = { x: px, y: py };
      }
    }
  return out;
}

let bad = 0;
for (let i = 0; i < n; i++) {
  // 半分は始まりの土地、半分は世界全体（縁も含む）
  const home = i % 2 === 0;
  const x = home ? h.x + rng.range(0, 1) : rng.range(0, 10);
  const y = home ? h.y + rng.range(0, 1) : rng.range(0, 10);
  const level = LEVELS[i % LEVELS.length];
  const [lo, hi] = RANGES[i % RANGES.length];
  const pairs = [[nearestAtLevel(x, y, level), bruteLevel(x, y, level), `段 ${level}`], [nearestInLevels(x, y, lo, hi), bruteRange(x, y, lo, hi), `範囲 ${lo}〜${hi}`]] as const;
  for (const [a, b, what] of pairs)
    if (a.x !== b.x || a.y !== b.y) {
      bad++;
      console.log(`違い：(${x}, ${y}) ${what} → ${JSON.stringify(a)}／総当たり ${JSON.stringify(b)}`);
    }
}
console.log(`シード${seed}：総当たりと比べた ${n * 2} 件のうち違い ${bad} 件`);
if (bad) process.exitCode = 1;

for (const level of LEVELS) {
  const pts = Array.from({ length: 4000 }, () => [h.x + rng.range(0, 1), h.y + rng.range(0, 1)] as const);
  const t0 = performance.now();
  const got = pts.map(([x, y]) => nearestAtLevel(x, y, level));
  const us = ((performance.now() - t0) * 1000) / pts.length;
  const d = got.map((p, i) => Math.hypot(p.x - pts[i][0], p.y - pts[i][1]) * 6.1).sort((a, b) => a - b);
  console.log(`段 ${level}：1回 ${us.toFixed(1)} µs、始まりの土地の中からの距離 中央 ${d[d.length >> 1].toFixed(2)} km・最大 ${d[d.length - 1].toFixed(2)} km`);
}
