/**
 * 場の計算の下地の静的な測定（世界は回さない）。使い方：tsx scripts/fields/staticMaps.ts [シード=1000]
 * 場所の潮・噴火口の候補・灰と地熱・土壌の上限・通れない地形の生の数字だけを出す（合否は出さない）
 */
import { ELEMENTS, ELEMENT_LABELS } from '../../src/data/landforms';
import { VOLCANO, ashAt, geothermalAt } from '../../src/data/fieldRules';
import { GEO_COLS, GEO_PER_X, GEO_PER_Y, geographyFor } from '../../src/models/Geography';
import { CELLS, CELL_H_M, CELL_W_M } from '../../src/models/geo/GeoGrid';
import { MAP_CELLS, placeMapsOf, SHUT_E, SHUT_N, SHUT_S, SHUT_W } from '../../src/models/geo/PlaceMaps';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const g = geographyFor(seed);
const t0 = performance.now();
const p = placeMapsOf(g);
const f = (v: number, d = 2): string => v.toFixed(d);
const h = g.homeland;
console.log(`## シード ${seed}  下地を作る時間 ${f((performance.now() - t0) / 1000, 1)}秒  始まりの土地 (${h.x}, ${h.y})`);

console.log('\n場所の潮：囲まれた水（広い順）');
for (const b of [...p.tide.basins].sort((a, c) => c.areaKm2 - a.areaKm2).filter((b) => b.areaKm2 >= 0.4).slice(0, 12))
  console.log(`  ${f(b.areaKm2)} km² 口 ${f(b.mouthM2, 0)} m² 充満係数 ${f(b.fill)} 振幅比 ${f(b.ratio, 3)} 遅れ ${f(b.lagBeats, 1)}拍（${f((b.lagBeats * 6), 0)}分）`);
let seaN = 0;
const lagHist = [0, 0, 0, 0, 0, 0];
let maxLag = 0;
for (let q = 0; q < MAP_CELLS; q++) {
  if (p.soil.kind[q] !== 2 && p.soil.cap[q] > 0) continue;
  seaN++;
  const l = p.tide.lag[q];
  maxLag = Math.max(maxLag, l);
  lagHist[l < 1 ? 0 : l < 4 ? 1 : l < 8 ? 2 : l < 16 ? 3 : l < 26.1 ? 4 : 5]++;
}
console.log(`  海の地面の升の遅れ（拍）<1／<4／<8／<16／<26.1／それ以上： ${lagHist.map((n) => f((100 * n) / seaN, 1)).join('／')} %  最大 ${f(maxLag, 1)}拍`);

console.log(`\n噴火口：灰 T0 ${f(VOLCANO.ashT0M, 1)} m λ ${f(VOLCANO.ashLambdaM, 0)} m 外縁 ${f(VOLCANO.ashEdgeM, 0)} m 湖の半径 ${f(VOLCANO.lakeM, 0)} m`);
for (const s of p.volcano.sites) console.log(`  (${f(s.x, 3)}, ${f(s.y, 3)}) 標高 ${f(s.elevationM, 0)} m 囲まれ ${f(s.enclosed)} 縁の平均 +${f(s.rimM, 0)} m 最低の縁 ${f(s.outletM, 0)} m 点 ${f(s.score, 0)} 始まりの土地の中心まで ${f(Math.hypot(s.x - h.x - 0.5, s.y - h.y - 0.5) * 6.1, 1)} km`);
const c = p.volcano.crater;
let thin = 0;
let thick = 0;
let heat = 0;
for (let i = 0; i < CELLS; i++) {
  const r = Math.hypot(((i % GEO_COLS) + 0.5) / GEO_PER_X - c.x, (Math.floor(i / GEO_COLS) + 0.5) / GEO_PER_Y - c.y) * 6100;
  const t = ashAt(r);
  if (t >= 0.05) thin++;
  if (t >= 0.15) thick++;
  if (geothermalAt(r) > 0) heat++;
}
const KM2 = (CELL_W_M * CELL_H_M) / 1e6;
console.log(`  灰 ≥0.05 m ${f(thin * KM2)} km² ≥0.15 m ${f(thick * KM2)} km²  地熱のある範囲 ${f(heat * KM2)} km²  溶岩湖 ${f(p.volcano.lakeCells * KM2, 3)} km²  流出路 ${f(p.volcano.pathM, 0)} m（終わり：${p.volcano.pathEnd}）`);

console.log('\n土壌の上限（要素ごとの升の平均・始まりの土地の陸の平均）');
const sum = new Float64Array(ELEMENTS.length);
const n = new Float64Array(ELEMENTS.length);
let hs = 0;
let hn = 0;
for (let i = 0; i < CELLS; i++) {
  const q = Math.floor(Math.floor(i / GEO_COLS) / 4) * (GEO_COLS / 4) + Math.floor((i % GEO_COLS) / 4);
  sum[g.element[i]] += p.soil.cap[q];
  n[g.element[i]]++;
  const x = (i % GEO_COLS) / GEO_PER_X;
  const y = Math.floor(i / GEO_COLS) / GEO_PER_Y;
  if (!g.sea[i] && x >= h.x && x < h.x + 1 && y >= h.y && y < h.y + 1) {
    hs += p.soil.cap[q];
    hn++;
  }
}
console.log('  ' + ELEMENTS.map((e, k) => `${ELEMENT_LABELS[e]} ${f(sum[k] / n[k])}`).join('、'));
console.log(`  始まりの土地の陸 ${f(hs / hn)}`);

let e0 = 0;
let shut = 0;
let one = 0;
for (let i = 0; i < CELLS; i++) {
  if (g.sea[i]) continue;
  e0 += 4;
  for (const b of [SHUT_E, SHUT_W, SHUT_S, SHUT_N]) if (p.shut[i] & b) shut++;
  if (p.shut[i] === 14 || p.shut[i] === 13 || p.shut[i] === 11 || p.shut[i] === 7) one++;
}
console.log(`\n通れない辺（陸の升から出る向き） ${f((100 * shut) / e0, 1)}%  出口が1つだけの升 ${f((400 * one) / e0, 2)}%`);
