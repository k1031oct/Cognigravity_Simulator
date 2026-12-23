/**
 * 地形の健全性（拡散テストの第1段）。使い方：tsx scripts/geography/terrainHealth.ts [シード=1000] [書き出し先]
 * 排水・バイオームの面積比・洞窟・大結晶・始まりの土地の候補・創世時間の生の数字だけを出す（合否は出さない）。
 * 書き出し先を渡すと、標高（int16・m）・帯域・川と湖を gzip で書く（地図の材料。scripts/geography/drawMap.py が読む）
 */
// @ts-expect-error node の型は入れていない
import * as fs from 'node:fs';
// @ts-expect-error node の型は入れていない
import { gzipSync } from 'node:zlib';
import { ELEMENTS, ELEMENT_LABELS, LANDFORMS, LANDFORM_LABELS } from '../../src/data/landforms';
import { WORLD_M, WORLD_SCALE, WORLD_SPAN } from '../../src/data/worldScale';
import { GEO_COLS, GEO_ROWS, GEO_PER_X, GEO_PER_Y, generateGeography } from '../../src/models/Geography';
import { CELLS, CELL_H_M, CELL_W_M, distanceFrom, geoIndex } from '../../src/models/geo/GeoGrid';
import { fillLakes } from '../../src/models/geo/RiverProcess';

declare const process: { argv: string[]; version: string };
declare const Buffer: { from(b: ArrayBufferLike): unknown };

const seed = Number(process.argv[2] ?? 1000);
const out = process.argv[3];
const KM2 = (CELL_W_M * CELL_H_M) / 1e6;
const t0 = performance.now();
const g = generateGeography(seed);
const ms = performance.now() - t0;
const again = generateGeography(seed);
let differs = 0;
for (let i = 0; i < CELLS; i++) if (again.elevation[i] !== g.elevation[i] || again.band[i] !== g.band[i]) differs++;
const pct = (n: number): string => `${((n / CELLS) * 100).toFixed(2)}%`;
const f = (v: number, d = 2): string => v.toFixed(d);

console.log(`## シード ${seed}`);
console.log(`広さ ${WORLD_M / 1000} km 四方（${f((WORLD_M / 1000) ** 2, 0)} km²）  升 ${GEO_COLS}×${GEO_ROWS}＝${CELLS}（${f(CELL_W_M, 1)}×${f(CELL_H_M, 1)} m）  地理の生成 ${f(ms / 1000, 1)}秒  同じシードで作り直した時に違う升 ${differs}`);

let max = -Infinity;
let min = Infinity;
let innerDeep = 0;
let landN = 0;
const count = (v: Uint8Array, n: number, k0 = 0): number[] => {
  const c = new Array<number>(n + k0).fill(0);
  for (let i = 0; i < v.length; i++) c[v[i]]++;
  return c;
};
const INNER = ELEMENTS.indexOf('inner_sea');
for (let i = 0; i < CELLS; i++) {
  max = Math.max(max, g.elevation[i]);
  min = Math.min(min, g.elevation[i]);
  if (!g.sea[i]) landN++;
  if (g.element[i] === INNER) innerDeep = Math.min(innerDeep, g.elevation[i]);
}
console.log(`標高 最高 ${f(max, 0)} m・最深 ${f(min, 0)} m  陸 ${pct(landN)}  内海の最深 ${f(innerDeep, 0)} m（海の民の故郷の段 0.88 は −108 m）`);

// 排水：分類に使った標高で、出口のない窪みがどれだけ残っているか
const copy = g.elevation.slice();
const depth = new Float32Array(CELLS);
fillLakes(copy, depth, []);
let pits = 0;
let deepest = 0;
for (let i = 0; i < CELLS; i++) {
  const d = copy[i] - g.elevation[i];
  if (g.sea[i] || g.lakeDepth[i] > 0 || d <= 0.1) continue;
  pits++;
  deepest = Math.max(deepest, d);
}
let climbs = 0;
let steps = 0;
for (const r of g.rivers) for (let k = 1; k < r.cells.length; k++) {
  if (g.sea[r.cells[k]]) break;
  steps++;
  if (g.elevation[r.cells[k]] > g.elevation[r.cells[k - 1]] + 0.1) climbs++;
}
console.log(`排水：湖の外に残る出口のない窪み（0.1 m 超） ${pits} 升（陸の ${f((pits / landN) * 100, 3)}%。最も深い所 ${f(deepest, 1)} m）  川の升の並びで下流が 0.1 m 超高い所 ${climbs}／${steps}`);
const toSea = g.rivers.filter((r) => r.toSea);
const long = [...g.rivers].sort((a, b) => b.lengthM - a.lengthM).slice(0, 5);
console.log(`川 ${g.rivers.length} 本（海へ注ぐ本流 ${toSea.length}）  長い順 ${long.map((r) => `${f(r.lengthM / 1000, 1)} km・流域 ${f(r.areaKm2, 0)} km²`).join('、')}`);
let lakeN = 0;
for (let i = 0; i < CELLS; i++) if (g.lakeDepth[i] > 0) lakeN++;
console.log(`湖 合計 ${f(lakeN * KM2)} km²  堰止湖 ${g.dammedLakes.length}（${g.dammedLakes.map((l) => `${f(l.cells.length * KM2)} km²・水面 ${f(l.surfaceM, 0)} m`).join('、')}）  三日月湖 ${g.oxbows.length}`);
console.log(`帯域 ${count(g.band, 7).slice(1).map((n, k) => `${k + 1}：${pct(n)}`).join('  ')}`);
console.log(`要素 ${count(g.element, ELEMENTS.length).map((n, k) => `${ELEMENT_LABELS[ELEMENTS[k]]} ${pct(n)}`).join('、')}`);
console.log(`大きな地形 ${count(g.landform, LANDFORMS.length).map((n, k) => `${LANDFORM_LABELS[LANDFORMS[k]]} ${pct(n)}`).join('、')}`);
const kinds: Record<string, number> = { karst: 0, sea: 0, coral: 0, trench: 0 };
const inHome: Record<string, number> = { karst: 0, sea: 0, coral: 0, trench: 0 };
const h = g.homeland;
const inside = (p: { x: number; y: number }): boolean => p.x >= h.x && p.x < h.x + 1 && p.y >= h.y && p.y < h.y + 1;
for (const c of g.caves) {
  kinds[c.kind]++;
  if (inside(c)) inHome[c.kind]++;
}
console.log(`洞窟 ${g.caves.length}：鍾乳洞 ${kinds.karst}・海食洞 ${kinds.sea}・珊瑚 ${kinds.coral}・海溝 ${kinds.trench}  うち始まりの土地 鍾乳洞 ${inHome.karst}・海食洞 ${inHome.sea}・珊瑚 ${inHome.coral}・海溝 ${inHome.trench}`);
console.log('始まりの土地の候補（x, y は km。点＝列のつながり＋帯域の偏りのなさ＋水＋洞窟の種類）');
for (const s of g.homelands) console.log(`  北西の角 (${f(s.x * 6.1, 1)}, ${f(s.y * 6.1, 1)})  点 ${f(s.score)}＝${f(s.reach)}＋${f(s.food)}＋${f(s.water)}＋${f(s.shelter)}`);
const homeBand = new Array<number>(7).fill(0);
for (let r = 0; r < GEO_PER_Y; r++) for (let c = 0; c < GEO_PER_X; c++) homeBand[g.band[(Math.round(h.y * GEO_PER_Y) + r) * GEO_COLS + Math.round(h.x * GEO_PER_X) + c]]++;
console.log(`始まりの土地の帯域 ${homeBand.slice(1).map((n, k) => `${k + 1}：${f((n / GEO_PER_X / GEO_PER_Y) * 100, 1)}%`).join('  ')}`);
const M = WORLD_SCALE.sizeM / 1000;
const far = (p: { x: number; y: number }): string => f(Math.hypot(p.x - h.x - 0.5, p.y - h.y - 0.5) * M, 1);
const show = (n: string, p: typeof g.crystal): string => `${n} (${f(p.x * M, 2)}, ${f(p.y * M, 2)}) km・${f(p.elevationM, 0)} m・始まりの土地の中心から ${far(p)} km`;
const shoreM = distanceFrom(g.sea.map((v) => 1 - v))[geoIndex(g.crystal.x, g.crystal.y)];
console.log(`大結晶 ${show('置き場（始まりの土地の中の最も深い所）', g.crystal)}・岸から ${f(shoreM / 1000, 1)} km`);
console.log(`       ${show('候補（世界で最も深い所）', g.worldDeepest)}`);
console.log(`世界の1辺 ${WORLD_SPAN} 単位`);
if (out) {
  fs.mkdirSync(out, { recursive: true });
  const z = Int16Array.from(g.elevation, (v) => Math.round(v));
  const w = g.river.map((v, i) => (g.lakeDepth[i] > 0 ? 2 : v));
  // 地図の材料は横・縦とも4升に1つに間引く
  const thin = <T extends Int16Array | Uint8Array>(v: T, make: (n: number) => T, best = false): T => {
    const o = make((GEO_COLS / 4) * (GEO_ROWS / 4));
    for (let r = 0; r < GEO_ROWS / 4; r++) for (let c = 0; c < GEO_COLS / 4; c++) {
      let m = v[r * 4 * GEO_COLS + c * 4];
      if (best) for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) m = Math.max(m, v[(r * 4 + y) * GEO_COLS + c * 4 + x]);
      o[r * (GEO_COLS / 4) + c] = m;
    }
    return o;
  };
  const put = (name: string, v: Int16Array | Uint8Array): void => fs.writeFileSync(`${out}/${name}-${seed}.bin.gz`, gzipSync(Buffer.from(v.buffer), { level: 9 }));
  put('elevation', thin(z, (n) => new Int16Array(n)));
  put('band', thin(g.band, (n) => new Uint8Array(n)));
  put('water', thin(w, (n) => new Uint8Array(n), true));
  fs.writeFileSync(`${out}/places-${seed}.json`, JSON.stringify({ seed, cols: GEO_COLS / 4, rows: GEO_ROWS / 4, span: WORLD_SPAN, homeland: h, homelands: g.homelands, crystal: g.crystal, worldDeepest: g.worldDeepest, caves: g.caves.map((c) => [c.kind, +c.x.toFixed(4), +c.y.toFixed(4)]) }));
}
