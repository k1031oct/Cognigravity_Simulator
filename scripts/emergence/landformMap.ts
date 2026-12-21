/**
 * 測定のみ（src は書き換えない）。地形の要素（2026-12-22 ユーザー指示）の地図の材料を出す。
 *
 * 使い方: npx tsx scripts/emergence/landformMap.ts <seed=1000> <outDir=reports/landforms>
 * 出すもの（outDir の下。地図は世界の縦横（約6.1km四方）と同じ正方形）：
 *   - landform-<seed>-elevation.svg  標高図（陸は高さ、海は深さの段彩と、100m ごとの等高線）
 *   - landform-<seed>-elements.svg   要素の図（凡例・大きな地形の名つき）
 *   - landform-<seed>-bands.svg      帯域（民・生き物・流体が読む6帯域）の図
 *   - landform-<seed>-caves.svg      洞窟の位置図（石灰岩体・岩壁・珊瑚の石灰岩体・深海の岩壁と、4種の洞窟）
 *   - landform-<seed>-traits.svg     成因の性質（うねりの届く割合・湿り気・岩盤の露出・沖積地）
 *   - landform-<seed>.csv            升ごとの性質と分類
 *   - landform-<seed>.json           要素の面積、湖・島・洞窟・大結晶の位置
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { writeFileSync as writeFileSyncRaw, mkdirSync as mkdirSyncRaw } from 'node:fs';
// @ts-ignore 同上
import { deflateSync as deflateSyncRaw } from 'node:zlib';
const writeFileSync = writeFileSyncRaw as (f: string, d: string | Uint8Array) => void;
const mkdirSync = mkdirSyncRaw as (d: string, o: { recursive: boolean }) => void;
const deflateSync = deflateSyncRaw as (b: Uint8Array) => Uint8Array;
import { ELEMENTS, ELEMENT_LABELS, LANDFORMS, LANDFORM_LABELS, LANDFORM_RULES, type ElementId } from '../../src/data/landforms';
import { BANDS, BAND_DEFINITIONS, type BandId } from '../../src/data/biomes';
import { WORLD_SCALE } from '../../src/data/worldScale';
import { GEO_COLS, GEO_ROWS, generateGeography, type CaveKind } from '../../src/models/Geography';

declare const process: { argv: string[] };
declare const Buffer: { from(b: Uint8Array): { toString(enc: string): string } };
const seed = Number(process.argv[2] ?? 1000);
const outDir = process.argv[3] ?? 'reports/landforms';
mkdirSync(outDir, { recursive: true });
const g = generateGeography(seed);
const CELLS = GEO_COLS * GEO_ROWS;
const CELL_KM2 = ((WORLD_SCALE.sizeM / GEO_COLS) * (WORLD_SCALE.sizeM / GEO_ROWS)) / 1e6;

type RGB = [number, number, number];
const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  let c = 0xffffffff;
  for (const v of out.subarray(4, 8 + data.length)) c = CRC[(c ^ v) & 0xff] ^ (c >>> 8);
  dv.setUint32(8 + data.length, (c ^ 0xffffffff) >>> 0);
  return out;
}
/** 升 1 つ＝1 画素の PNG を data URI にする（SVG の中で正方形に引き伸ばす） */
function cellsUri(rgb: (i: number) => RGB): string {
  const raw = new Uint8Array((GEO_COLS * 3 + 1) * GEO_ROWS);
  for (let i = 0; i < CELLS; i++) raw.set(rgb(i), Math.floor(i / GEO_COLS) * (GEO_COLS * 3 + 1) + 1 + (i % GEO_COLS) * 3);
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, GEO_COLS);
  dv.setUint32(4, GEO_ROWS);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', new Uint8Array(0))];
  const png = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) {
    png.set(p, o);
    o += p.length;
  }
  return `data:image/png;base64,${Buffer.from(png).toString('base64')}`;
}

const MAP = 760;
const M0 = 40;
const text = (x: number, y: number, s: string, size = 14, extra = ''): string => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${size}" ${extra}>${s}</text>`;
const px = (x: number): number => M0 + x * MAP;
const label = (x: number, y: number, s: string): string =>
  text(Math.min(px(0.93), Math.max(px(0.07), px(x))), px(y) + 12, s, 13, 'text-anchor="middle" font-weight="700" stroke="#ffffff" stroke-width="3.5" paint-order="stroke" fill="#1b1b1b"');
function frame(title: string, body: string, legend: [string, string][], extra = '', w = 1080): string {
  const lg = legend.map(([c, s], k) => `<rect x="${M0 + MAP + 24}" y="${M0 + 34 + k * 27}" width="18" height="18" fill="${c}" stroke="#555" stroke-width="0.7"/>${text(M0 + MAP + 50, M0 + 48 + k * 27, s)}`).join('');
  const km = MAP / (WORLD_SCALE.sizeM / 1000);
  const scale = `<path d="M${M0} ${M0 + MAP + 20}h${km}" stroke="#222" stroke-width="3"/>${text(M0 + km + 8, M0 + MAP + 25, '1 km（上が北）', 13)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${M0 + MAP + 40}" viewBox="0 0 ${w} ${M0 + MAP + 40}" font-family="'Noto Sans CJK JP','IPAGothic','Hiragino Sans','Meiryo',sans-serif" fill="#1b1b1b"><rect width="100%" height="100%" fill="#fff"/>${text(M0, 26, title, 17, 'font-weight="700"')}${body}${lg}${extra}${scale}</svg>`;
}
const image = (uri: string, x = M0, y = M0, size = MAP): string => `<image href="${uri}" x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="none" style="image-rendering:pixelated"/><rect x="${x}" y="${y}" width="${size}" height="${size}" fill="none" stroke="#333"/>`;
const css = ([r, gg, b]: RGB): string => `rgb(${r},${gg},${b})`;
const mix = (a: RGB, b: RGB, k: number): RGB => [0, 1, 2].map((n) => Math.round(a[n] + (b[n] - a[n]) * Math.max(0, Math.min(1, k)))) as RGB;

/* ─────────── 目印の名 ─────────── */

const id = (e: Uint8Array, i: number, table: readonly string[]): string => table[e[i]];
const centroid = (sel: (i: number) => boolean): { x: number; y: number; n: number } => {
  let x = 0, y = 0, n = 0;
  for (let i = 0; i < CELLS; i++) if (sel(i)) {
    x += (i % GEO_COLS) + 0.5;
    y += Math.floor(i / GEO_COLS) + 0.5;
    n++;
  }
  return { x: n ? x / n / GEO_COLS : 0, y: n ? y / n / GEO_ROWS : 0, n };
};
const inner = centroid((i) => id(g.landform, i, LANDFORMS) === 'enclosed_water');
const isleMid = g.uplift.islands.reduce((s, p) => ({ x: s.x + p.x / g.uplift.islands.length, y: Math.max(s.y, p.y) }), { x: 0, y: 0 });
const crystal = `<path d="M${px(g.crystal.x)} ${px(g.crystal.y) - 11}l6 9l-6 9l-6 -9z" fill="#c026d3" stroke="#fff" stroke-width="1.5"/>`;
const names = [
  inner.n ? label(inner.x, inner.y, '内海') : '',
  label(g.uplift.peninsulaTip.x - 0.005, g.uplift.peninsulaTip.y - 0.1, '半島'),
  label(isleMid.x, isleMid.y + 0.035, '離島の列'),
  g.uplift.tied ? label(g.uplift.tied.x - 0.01, g.uplift.tied.y + 0.03, '陸繋島') : '',
  label(g.uplift.spurTip.x, g.uplift.spurTip.y - 0.12, '西の山脚'),
  label(0.3, 0.9, '外海'),
  ...g.dammedLakes.map((l) => {
    const c = l.cells[Math.floor(l.cells.length / 2)];
    return label(((c % GEO_COLS) + 0.5) / GEO_COLS, Math.floor(c / GEO_COLS) / GEO_ROWS - 0.03, '堰止湖');
  }),
  ...(g.oxbows.length ? [(() => {
    const c = g.oxbows[0][0];
    return label((c % GEO_COLS) / GEO_COLS + 0.06, Math.floor(c / GEO_COLS) / GEO_ROWS, '三日月湖');
  })()] : []),
  label(g.crystal.x, g.crystal.y - 0.045, '大結晶'),
].join('') + crystal;

/* ─────────── 標高図 ─────────── */

const LAND: [number, RGB][] = [[0, [112, 158, 96]], [10, [150, 184, 112]], [45, [200, 205, 140]], [110, [214, 184, 120]], [250, [178, 134, 88]], [450, [150, 112, 92]], [700, [240, 238, 236]]];
const SEA: [number, RGB][] = [[0, [196, 230, 238]], [4, [150, 208, 228]], [14, [104, 176, 214]], [60, [60, 134, 190]], [200, [34, 90, 152]], [600, [14, 38, 92]]];
const ramp = (t: [number, RGB][], v: number): RGB => {
  for (let k = 1; k < t.length; k++) if (v <= t[k][0]) return mix(t[k - 1][1], t[k][1], (v - t[k - 1][0]) / (t[k][0] - t[k - 1][0]));
  return t[t.length - 1][1];
};
const elev = cellsUri((i) => {
  if (g.river[i]) return [30, 90, 210];
  if (g.lakeDepth[i] > 0) return [20, 120, 220];
  const h = g.elevation[i];
  const c = h >= 0 ? ramp(LAND, h) : ramp(SEA, -h);
  const j = i + GEO_COLS;
  const right = (i % GEO_COLS) + 1 < GEO_COLS ? i + 1 : i;
  // 100m ごとの等高線
  const k = Math.floor(h / 100);
  return (j < CELLS && Math.floor(g.elevation[j] / 100) !== k) || Math.floor(g.elevation[right] / 100) !== k ? mix(c, [40, 40, 40], h >= 0 && k !== 0 ? 0.35 : 0.12) : c;
});
writeFileSync(`${outDir}/landform-${seed}-elevation.svg`, frame(`標高図（シード ${seed}）`, image(elev) + names, [
  ...[...LAND].reverse().map(([h, c]) => [css(c), `${h} m`] as [string, string]), ...SEA.slice(1).map(([h, c]) => [css(c), `−${h} m`] as [string, string]), ['rgb(30,90,210)', '川・湖'], ['#c026d3', '大結晶（最も深い所）'],
]));

/* ─────────── 要素の図 ─────────── */

const ELEMENT_RGB: Record<ElementId, RGB> = {
  outer_sea: [28, 74, 138], inner_sea: [92, 190, 214], tidal_flat: [222, 208, 164], rock_shoal: [150, 120, 160],
  mountain: [208, 204, 198], forest: [58, 112, 70], jungle: [0, 158, 84], plain: [214, 224, 110], marsh: [116, 132, 72], grassland: [176, 196, 138],
  cliff: [160, 52, 38], river: [40, 110, 240], lake: [0, 60, 220],
};
writeFileSync(`${outDir}/landform-${seed}-elements.svg`, frame(`要素の図（シード ${seed}。classifyBiome の要素）`, image(cellsUri((i) => ELEMENT_RGB[ELEMENTS[g.element[i]]])) + names,
  [...ELEMENTS.map((e) => [css(ELEMENT_RGB[e]), ELEMENT_LABELS[e]] as [string, string]), ['#c026d3', '大結晶（最も深い所）']]));

const BAND_RGB: Record<BandId, RGB> = { 1: [205, 200, 190], 2: [70, 120, 80], 3: [160, 190, 110], 4: [200, 180, 120], 5: [80, 160, 200], 6: [20, 50, 110] };
writeFileSync(`${outDir}/landform-${seed}-bands.svg`, frame(`6帯域の図（シード ${seed}。民・生き物・流体が読む帯域）`, image(cellsUri((i) => (g.river[i] ? [30, 90, 230] : g.lakeDepth[i] > 0 ? [0, 60, 220] : BAND_RGB[g.band[i] as BandId]))) + names,
  [...BANDS.map((b) => [css(BAND_RGB[b]), `${b} ${BAND_DEFINITIONS[b].label}`] as [string, string]), ['rgb(30,90,230)', '川・湖（帯域とは別の印）']]));

/* ─────────── 洞窟の位置図 ─────────── */

const MARK: Record<CaveKind, (x: number, y: number) => string> = {
  karst: (x, y) => `<circle cx="${x}" cy="${y}" r="6" fill="#facc15" stroke="#111" stroke-width="1.5"/>`,
  sea: (x, y) => `<path d="M${x} ${y - 7}l7 12h-14z" fill="#f43f5e" stroke="#111" stroke-width="1.5"/>`,
  coral: (x, y) => `<rect x="${x - 5.5}" y="${y - 5.5}" width="11" height="11" fill="#ffffff" stroke="#111" stroke-width="1.5"/>`,
  trench: (x, y) => `<path d="M${x} ${y - 7.5}l7 7.5l-7 7.5l-7 -7.5z" fill="#67e8f9" stroke="#111" stroke-width="1.5"/>`,
};
const caveMarks = g.caves.map((c) => MARK[c.kind](px(c.x), px(c.y))).join('');
const caveCount = (k: CaveKind): number => g.caves.filter((c) => c.kind === k).length;
const caveBase = cellsUri((i) => {
  if (g.limestone[i]) return g.river[i] ? [40, 110, 240] : [150, 140, 220];
  const e = ELEMENTS[g.element[i]];
  if (e === 'cliff') return [160, 52, 38];
  if (e === 'river' || e === 'lake') return [40, 110, 240];
  if (g.coralRock[i]) return [240, 130, 60];
  if (g.deepWall[i]) return [30, 64, 120];
  if (g.sea[i]) return g.swell[i] <= LANDFORM_RULES.calmSwell ? [190, 226, 236] : [140, 180, 214];
  return mix([238, 236, 226], [196, 190, 176], g.elevation[i] / 500);
});
writeFileSync(`${outDir}/landform-${seed}-caves.svg`, frame(`自然洞窟の位置図（シード ${seed}）`, image(caveBase) + caveMarks, [
  ['#facc15', `鍾乳洞（丸）${caveCount('karst')} か所`], ['#f43f5e', `海食洞（三角）${caveCount('sea')} か所`],
  ['#ffffff', `珊瑚の海中洞窟（四角）${caveCount('coral')} か所`], ['#67e8f9', `海溝の海中洞窟（菱形）${caveCount('trench')} か所`],
  ['rgb(240,130,60)', '珊瑚の石灰岩体'], ['rgb(30,64,120)', '深海の岩壁'],
  ['rgb(150,140,220)', '石灰岩体'], ['rgb(160,52,38)', '岩壁'], ['rgb(190,226,236)', `うねり ${LANDFORM_RULES.calmSwell} 以下の海`], ['rgb(140,180,214)', 'うねりの届く海'], ['rgb(40,110,240)', '川・湖'],
]));

/* ─────────── 成因の性質 ─────────── */

const half = MAP / 2 - 8;
const panels: [string, (i: number) => RGB][] = [
  ['うねりの届く向きの割合（海。白 0 〜 紺 0.5）', (i) => (g.sea[i] ? mix([240, 248, 252], [10, 40, 110], g.swell[i] * 2) : [206, 204, 196])],
  ['湿り気（陸。白 0 〜 緑 1）', (i) => (g.sea[i] ? [206, 220, 232] : mix([252, 252, 246], [0, 96, 60], g.wetness[i]))],
  ['岩盤の露出（白 0 〜 赤 1）', (i) => mix(g.sea[i] ? [214, 226, 236] : [250, 248, 242], [150, 30, 20], g.bareRock[i])],
  ['沖積地の度合い（白 0 〜 橙 1）と川・湖', (i) => (g.river[i] || g.lakeDepth[i] > 0 ? [30, 90, 230] : g.sea[i] ? [206, 220, 232] : mix([250, 248, 242], [206, 128, 20], g.alluvium[i]))],
];
writeFileSync(`${outDir}/landform-${seed}-traits.svg`, frame(`分類が読む空間の性質（シード ${seed}）`,
  panels.map(([t, f], k) => {
    const x = M0 + (k % 2) * (half + 16);
    const y = M0 + 18 + Math.floor(k / 2) * (half + 12);
    return text(x, y - 5, t, 13) + image(cellsUri(f), x, y, half - 14);
  }).join(''), [], '', 860));

/* ─────────── 数字 ─────────── */

const H = ['x', 'y', 'elevation_m', 'level', 'sea_dist_m', 'river_dist_m', 'swell', 'calm_area_km2', 'slope', 'bare_rock', 'alluvium', 'hand_m', 'wetness', 'sea_around', 'land_unit', 'limestone', 'lake_depth_m', 'band', 'element', 'landform', 'coral', 'deep_wall'];
const n = (v: number, d: number): string => (Number.isFinite(v) ? v.toFixed(d) : '');
const lines = [H.join(',')];
for (let i = 0; i < CELLS; i++)
  lines.push([(((i % GEO_COLS) + 0.5) / GEO_COLS).toFixed(4), ((Math.floor(i / GEO_COLS) + 0.5) / GEO_ROWS).toFixed(4), n(g.elevation[i], 2), n(g.level[i], 4), n(g.seaDistM[i], 0), n(g.riverDistM[i], 0),
    n(g.swell[i], 3), n(g.calmAreaKm2[i], 2), n(g.slope[i], 2), n(g.bareRock[i], 2), n(g.alluvium[i], 2), n(g.handM[i], 1), n(g.wetness[i], 2), n(g.seaAround[i], 2), g.landUnit[i], g.limestone[i], n(g.lakeDepth[i], 1), g.band[i], ELEMENTS[g.element[i]], LANDFORMS[g.landform[i]], g.coralRock[i], g.deepWall[i]].join(','));
writeFileSync(`${outDir}/landform-${seed}.csv`, lines.join('\n') + '\n');

const count = (e: Uint8Array, table: readonly string[], labels: Record<string, string>): Record<string, { km2: number; share: number }> =>
  Object.fromEntries(table.map((k, m) => {
    let c = 0;
    for (let i = 0; i < CELLS; i++) if (e[i] === m) c++;
    return [labels[k], { km2: Math.round(c * CELL_KM2 * 1000) / 1000, share: Math.round((c / CELLS) * 1e4) / 1e4 }];
  }));
const r4 = (v: number): number => Math.round(v * 1e4) / 1e4;
const at = (i: number): { x: number; y: number } => ({ x: r4(((i % GEO_COLS) + 0.5) / GEO_COLS), y: r4((Math.floor(i / GEO_COLS) + 0.5) / GEO_ROWS) });
let sea = 0;
let karst = 0;
for (let i = 0; i < CELLS; i++) {
  sea += g.sea[i];
  karst += g.limestone[i];
}
const out = {
  seed,
  seaShare: r4(sea / CELLS),
  bands: Object.fromEntries(BANDS.map((b) => [b, r4(g.band.reduce((s, v) => s + (v === b ? 1 : 0), 0) / CELLS)])),
  elements: count(g.element, ELEMENTS, ELEMENT_LABELS),
  landforms: count(g.landform, LANDFORMS, LANDFORM_LABELS),
  rivers: g.rivers.map((r) => ({ source: at(r.cells[0]), end: at(r.cells[r.cells.length - 1]), lengthM: Math.round(r.lengthM), toSea: r.toSea })),
  dammedLakes: g.dammedLakes.map((l) => ({ ...at(l.cells[0]), cells: l.cells.length, km2: r4(l.cells.length * CELL_KM2), surfaceM: Math.round(l.surfaceM), damM: l.damM, maxDepthM: Math.round(Math.max(...l.cells.map((i) => g.lakeDepth[i]))) })),
  oxbows: g.oxbows.map((o) => ({ ...at(o[Math.floor(o.length / 2)]), cells: o.length })),
  uplift: g.uplift,
  limestoneKm2: r4(karst * CELL_KM2),
  coralKm2: r4(g.coralRock.reduce((s, v) => s + v, 0) * CELL_KM2),
  deepWallKm2: r4(g.deepWall.reduce((s, v) => s + v, 0) * CELL_KM2),
  caves: g.caves.map((c) => ({ kind: c.kind, x: r4(c.x), y: r4(c.y), depth: Math.round(c.depth * 10) / 10, elevationM: Math.round(g.elevation[c.cell]), band: g.band[c.cell], swell: Math.round(c.swell * 100) / 100, riverDistM: Math.round(c.riverDistM), slope: Math.round(g.slope[c.cell] * 100) / 100, landform: LANDFORMS[g.landform[c.cell]] })),
  crystal: g.crystal,
};
writeFileSync(`${outDir}/landform-${seed}.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ ...out, caves: `${caveCount('karst')} karst / ${caveCount('sea')} sea / ${caveCount('coral')} coral / ${caveCount('trench')} trench`, uplift: undefined }, null, 0));
