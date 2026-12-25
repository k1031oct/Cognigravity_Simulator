/**
 * 通れない地形の中を、滑りだけで行き先に着けるかの仮想の歩み（世界は回さない）。使い方：tsx scripts/fields/walkProbe.ts [シード=1000] [人数=400]
 * 始まりの土地の、その民の暮らす所から、判断が目指す「四方で最も近い段・帯」へまっすぐ押し続ける。着いた＝押す力の止まる距離（0.015）以内
 */
import { bandAt, homeland, isSeaAt, nearestAtLevel, nearestInBands, useGeography } from '../../src/models/Geography';
import { beginDetour, followStep, walkTo, type Detour } from '../../src/engine/space/Barriers';
import { spaceHash } from '../../src/models/SpaceTypes';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const n = Number(process.argv[3] ?? 400);
useGeography(seed);
const h = homeland();
const STEP = 5 / 6100;
const routes: { name: string; from: (x: number, y: number) => boolean; to: (x: number, y: number) => { x: number; y: number } }[] = [
  { name: '山の民：故郷→越境の段 0.44', from: (x, y) => bandAt(x, y) <= 2, to: (x, y) => nearestAtLevel(x, y, 0.44) },
  { name: '山の民：低地→故郷の段 0.15', from: (x, y) => bandAt(x, y) === 3 || bandAt(x, y) === 4, to: (x, y) => nearestAtLevel(x, y, 0.15) },
  { name: '海の民：海→越境の段 0.60', from: (x, y) => isSeaAt(x, y), to: (x, y) => nearestAtLevel(x, y, 0.6) },
  { name: '海の民：浜→故郷の段 0.88', from: (x, y) => bandAt(x, y) === 4, to: (x, y) => nearestAtLevel(x, y, 0.88) },
  { name: '材：低地→帯2', from: (x, y) => bandAt(x, y) === 3 || bandAt(x, y) === 4, to: (x, y) => nearestInBands(x, y, [2]) },
];
console.log(`シード ${seed}`);
routes.forEach((q, k) => {
  let tried = 0;
  let ok = 0;
  let extra = 0;
  const stuck: number[] = [];
  for (let i = 0; tried < n && i < n * 60; i++) {
    let x = h.x + spaceHash(seed + k, i * 2);
    let y = h.y + spaceHash(seed + k, i * 2 + 1);
    if (!q.from(x, y)) continue;
    tried++;
    let target = q.to(x, y);
    const d0 = Math.hypot(target.x - x, target.y - y);
    const max = Math.ceil((d0 * 3) / STEP) + 600;
    let s = 0;
    let done = d0 <= 0.015;
    let det: Detour | null = null;
    for (; s < max && !done; s++) {
      // 判断は1拍（約300歩）ごとに、今いる所から選び直す
      if (s > 0 && s % 72 === 0) target = q.to(x, y);
      const dx = target.x - x;
      const dy = target.y - y;
      const d = Math.hypot(dx, dy);
      if (d <= 0.015) {
        done = true;
        break;
      }
      let aim = { x: target.x, y: target.y };
      if (det) {
        const f = followStep(det, x, y, target.x, target.y);
        if (f) aim = f;
        else det = null;
      }
      const ax = aim.x - x;
      const ay = aim.y - y;
      const ad = Math.max(1e-9, Math.hypot(ax, ay));
      const p = walkTo(x, y, x + (ax / ad) * Math.min(STEP, ad), y + (ay / ad) * Math.min(STEP, ad));
      if (p.hit && !det) det = beginDetour(p.x, p.y, target.x, target.y);
      x = p.x;
      y = p.y;
    }
    if (done) {
      ok++;
      if (d0 > 0.015) extra += (s * STEP) / d0;
    } else stuck.push(Math.hypot(target.x - x, target.y - y) * 6100);
  }
  stuck.sort((a, b) => a - b);
  console.log(`  ${q.name}: 着いた ${ok}／${tried}（${((100 * ok) / Math.max(1, tried)).toFixed(1)}%） 道のりの倍率 ${(extra / Math.max(1, ok)).toFixed(2)} 着けなかった人の残り中央 ${stuck.length ? stuck[stuck.length >> 1].toFixed(0) : '-'} m`);
});
