/**
 * 帯域の探し方（nearestInBands・bandMidPoint）の確認。使い方：tsx scripts/geography/nearestBandCheck.ts <シード> [点の数=60]
 * 区画で飛ばす探索の答えが、全部の升を見る総当たりと同じ点になるか、bandMidPoint が帯域の中・始まりの土地の中になるか
 * （列の中だけで探していた以前の版と違う数も）、1回の費用（µs）を書く
 */
import { GEO_COLS, GEO_PER_X, GEO_PER_Y, GEO_ROWS, activeGeography, bandAt, bandMidLevel, bandMidPoint, homeland, homelandAtLevel, inHomeland, nearestInBands, useGeography } from '../../src/models/Geography';
import { BANDS, type BandId } from '../../src/data/biomes';
import { SeededRandom } from '../../src/utils/prng';

declare const process: { argv: string[]; exitCode?: number };
const seed = Number(process.argv[2] ?? 1000);
const n = Number(process.argv[3] ?? 60);
useGeography(seed);
const g = activeGeography();
const h = homeland();
const rng = new SeededRandom(seed);
const SETS: BandId[][] = [[1], [2], [3], [4], [1, 2], [5, 6], [6]];

/** 総当たり：同じ距離なら番号の小さい升（走査の順に、より近い時だけ替える） */
function brute(x: number, y: number, bands: readonly BandId[]): { x: number; y: number } {
  if (bands.includes(bandAt(x, y))) return { x, y };
  let d2 = Infinity;
  let out = { x, y };
  for (let r = 0; r < GEO_ROWS; r++)
    for (let c = 0; c < GEO_COLS; c++) {
      if (!bands.includes(g.band[r * GEO_COLS + c] as BandId)) continue;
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

/** 以前の版（x の列の中だけ。変更前の Geography の nearestYInBands と bandMidPoint の写し） */
function oldNearestY(x: number, y: number, bands: readonly BandId[]): number {
  const c = Math.max(0, Math.min(GEO_COLS - 1, Math.floor(x * GEO_PER_X)));
  const r0 = Math.max(0, Math.min(GEO_ROWS - 1, Math.floor(y * GEO_PER_Y)));
  for (let d = 0; d < GEO_ROWS; d++) {
    for (const r of d === 0 ? [r0] : [r0 - d, r0 + d]) {
      if (r < 0 || r >= GEO_ROWS) continue;
      if (bands.includes(g.band[r * GEO_COLS + c] as BandId)) return d === 0 ? y : (r + 0.5) / GEO_PER_Y;
    }
  }
  return y;
}
function oldMidPoint(x: number, band: BandId): { x: number; y: number } {
  const c = Math.max(0, Math.min(GEO_COLS - 1, Math.floor(x * GEO_PER_X)));
  let sum = 0;
  let count = 0;
  const r0 = Math.round(h.y * GEO_PER_Y);
  for (let r = r0; r < r0 + GEO_PER_Y; r++)
    if (g.band[r * GEO_COLS + c] === band) {
      sum += r + 0.5;
      count++;
    }
  if (count > 0) return { x, y: oldNearestY(x, sum / count / GEO_PER_Y, [band]) };
  return homelandAtLevel(x, bandMidLevel(band));
}

let bad = 0;
// 半分は始まりの土地、半分は世界全体。初めの点は世界の縁（x・y が 0 と 10）
const edges: [number, number][] = [[0, 0], [10, 0], [0, 10], [10, 10], [0, 5], [10, 5], [5, 0], [5, 10]];
const points: [number, number][] = [...edges];
for (let i = 0; i < n; i++) points.push(i % 2 === 0 ? [h.x + rng.range(0, 1), h.y + rng.range(0, 1)] : [rng.range(0, 10), rng.range(0, 10)]);
let compared = 0;
for (let i = 0; i < points.length; i++) {
  const [x, y] = points[i];
  // 縁の点は全部の組、ほかは順に1組
  for (const bands of i < edges.length ? SETS : [SETS[i % SETS.length]]) {
    const a = nearestInBands(x, y, bands);
    const b = brute(x, y, bands);
    compared++;
    if (a.x !== b.x || a.y !== b.y) {
      bad++;
      console.log(`違い：(${x}, ${y}) 帯域 ${bands} → ${JSON.stringify(a)}／総当たり ${JSON.stringify(b)}`);
    }
  }
}
console.log(`シード${seed}：総当たりと比べた ${compared} 件（点 ${points.length}、うち縁 ${edges.length}）のうち違い ${bad} 件`);

const xs = Array.from({ length: 200 }, () => h.x + rng.range(0, 1));
for (const band of BANDS) {
  let inHome = false;
  for (let r = Math.round(h.y * GEO_PER_Y), r1 = r + GEO_PER_Y; r < r1 && !inHome; r++)
    for (let c = Math.round(h.x * GEO_PER_X), c1 = c + GEO_PER_X; c < c1; c++)
      if (g.band[r * GEO_COLS + c] === band) {
        inHome = true;
        break;
      }
  let wrongBand = 0;
  let outside = 0;
  let changed = 0;
  let movedX = 0;
  let oldWrong = 0;
  for (const x of xs) {
    const p = bandMidPoint(x, band);
    const q = oldMidPoint(x, band);
    if (bandAt(p.x, p.y) !== band) wrongBand++;
    if (!inHomeland(p)) outside++;
    if (p.x !== q.x || p.y !== q.y) changed++;
    if (p.x !== x) movedX++;
    if (bandAt(q.x, q.y) !== band) oldWrong++;
  }
  // 始まりの土地にない帯域は、段の範囲の中ほどの所（帯域の中とは限らない）
  if (outside || (inHome && wrongBand)) bad += outside + (inHome ? wrongBand : 0);
  console.log(`bandMidPoint 帯域 ${band}${inHome ? '' : '（始まりの土地にない）'}：${xs.length} 件のうち帯域の外 ${wrongBand}・始まりの土地の外 ${outside}・以前の版と違う ${changed}・引いた x と違う ${movedX}・以前の版で帯域の外 ${oldWrong}`);
}
if (bad) process.exitCode = 1;

/** 1回の費用（点は始まりの土地の中と世界全体） */
const timeIt = (label: string, pts: readonly [number, number][], f: (x: number, y: number) => unknown): void => {
  const t0 = performance.now();
  for (const [x, y] of pts) f(x, y);
  console.log(`${label}：1回 ${(((performance.now() - t0) * 1000) / pts.length).toFixed(1)} µs`);
};
const homePts = Array.from({ length: 4000 }, (): [number, number] => [h.x + rng.range(0, 1), h.y + rng.range(0, 1)]);
const worldPts = Array.from({ length: 4000 }, (): [number, number] => [rng.range(0, 10), rng.range(0, 10)]);
for (const bands of SETS) {
  timeIt(`nearestInBands ${bands}（始まりの土地の中の点）`, homePts, (x, y) => nearestInBands(x, y, bands));
  timeIt(`nearestInBands ${bands}（世界全体の点）`, worldPts, (x, y) => nearestInBands(x, y, bands));
}
for (const band of BANDS) timeIt(`bandMidPoint ${band}`, homePts, (x) => bandMidPoint(x, band));
