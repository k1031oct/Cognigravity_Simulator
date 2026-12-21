/**
 * 測定のみ（src は書き換えない）。crystalProbe.ts の変更前（before）と今回（now）の JSON を並べ、地図の差と表を出す。
 *
 * 使い方: npx tsx scripts/emergence/crystalCompare.ts <seed=1000> <dir=reports/crystal>
 * 出すもの（dir の下）：
 *   - crystal-<seed>-mist-diff.png   霧の平均の差（今回 − 変更前。赤＝濃くなった・青＝薄くなった。±0.05 で振り切る）。大結晶の升は黄色の枠
 *   - crystal-<seed>-pull.png        大結晶の効き（対数の濃淡。1〜1e-6）
 *   - crystal-<seed>-flow-diff.csv   粗い層の升ごとの霧・流れの平均の差と大結晶の効き
 *   - crystal-<seed>-compare.md      表（標準出力にも出す）
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw, writeFileSync as writeFileSyncRaw } from 'node:fs';
// @ts-ignore 同上
import { deflateSync as deflateSyncRaw } from 'node:zlib';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
const writeFileSync = writeFileSyncRaw as (f: string, d: string | Uint8Array) => void;
const deflateSync = deflateSyncRaw as (b: Uint8Array) => Uint8Array;
import { COARSE_CELLS, COARSE_COLS, COARSE_ROWS } from '../../src/models/SpaceTypes';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const dir = process.argv[3] ?? 'reports/crystal';

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(b: Uint8Array): number {
  let c = 0xffffffff;
  for (const v of b) c = CRC[(c ^ v) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
function png(w: number, h: number, rgb: (x: number, y: number) => [number, number, number]): Uint8Array {
  const raw = new Uint8Array((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const [r, g, b] = rgb(x, y);
      const o = y * (w * 3 + 1) + 1 + x * 3;
      raw[o] = r;
      raw[o + 1] = g;
      raw[o + 2] = b;
    }
  }
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, w);
  dv.setUint32(4, h);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', new Uint8Array(0))];
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

type Probe = {
  crystal: { x: number; y: number; coarseCell: number; coarseColRow: [number, number] };
  crystalField: { pull: number[] } | null;
  field: { mistAvg: number[]; windXAvg: number[]; windYAvg: number[] };
  population: { tick: number; pop: Record<string, number>; amberNodes: number }[];
  whereEvery10Ticks: Record<string, Record<string, number>>;
  occupancyByCoarseCell: Record<string, number[]>;
  amber: Record<string, unknown>;
};
const before = JSON.parse(readFileSync(`${dir}/crystal-${seed}-before.json`, 'utf8')) as Probe;
const now = JSON.parse(readFileSync(`${dir}/crystal-${seed}-now.json`, 'utf8')) as Probe;
const pull = now.crystalField?.pull ?? new Array<number>(COARSE_CELLS).fill(0);
const cc = now.crystal.coarseCell;
const S = 16;
const md: string[] = [];

writeFileSync(
  `${dir}/crystal-${seed}-mist-diff.png`,
  png(COARSE_COLS * S, COARSE_ROWS * S, (px, py) => {
    const i = Math.floor(py / S) * COARSE_COLS + Math.floor(px / S);
    const edge = px % S === 0 || py % S === 0 || px % S === S - 1 || py % S === S - 1;
    if (i === cc && edge) return [240, 220, 40];
    const d = Math.max(-1, Math.min(1, (now.field.mistAvg[i] - before.field.mistAvg[i]) / 0.05));
    return d >= 0 ? [255, Math.round(255 * (1 - d)), Math.round(255 * (1 - d))] : [Math.round(255 * (1 + d)), Math.round(255 * (1 + d)), 255];
  })
);
writeFileSync(
  `${dir}/crystal-${seed}-pull.png`,
  png(COARSE_COLS * S, COARSE_ROWS * S, (px, py) => {
    const i = Math.floor(py / S) * COARSE_COLS + Math.floor(px / S);
    const v = pull[i] > 0 ? Math.max(0, 1 + Math.log10(pull[i]) / 6) : 0;
    return [Math.round(20 + 235 * v), Math.round(20 + 120 * v), Math.round(60 + 40 * v)];
  })
);
const csv = ['col,row,crystal_pull,mist_before,mist_now,mist_diff,flow_x_before,flow_x_now,flow_y_before,flow_y_now'];
for (let i = 0; i < COARSE_CELLS; i++)
  csv.push([i % COARSE_COLS, Math.floor(i / COARSE_COLS), pull[i].toExponential(4), before.field.mistAvg[i].toFixed(5), now.field.mistAvg[i].toFixed(5), (now.field.mistAvg[i] - before.field.mistAvg[i]).toFixed(5), before.field.windXAvg[i].toFixed(5), now.field.windXAvg[i].toFixed(5), before.field.windYAvg[i].toFixed(5), now.field.windYAvg[i].toFixed(5)].join(','));
writeFileSync(`${dir}/crystal-${seed}-flow-diff.csv`, csv.join('\n') + '\n');

// 大結晶の周りの升（効きの大きい順）
const order = Array.from({ length: COARSE_CELLS }, (_, i) => i).sort((a, b) => pull[b] - pull[a]).slice(0, 9);
md.push('### 大結晶の周りの升（効きの大きい順 9 升。霧・流れは 3,000 ティックの毎ティックの平均）', '', '| 升（列,行） | 効き | 霧 変更前 | 霧 今回 | 差 | 流れ x 変更前→今回 | 流れ y 変更前→今回 |', '| --- | --- | --- | --- | --- | --- | --- |');
for (const i of order)
  md.push(`| ${i % COARSE_COLS},${Math.floor(i / COARSE_COLS)}${i === cc ? '（大結晶）' : ''} | ${pull[i].toExponential(2)} | ${before.field.mistAvg[i].toFixed(4)} | ${now.field.mistAvg[i].toFixed(4)} | ${(now.field.mistAvg[i] - before.field.mistAvg[i]).toFixed(4)} | ${before.field.windXAvg[i].toFixed(4)}→${now.field.windXAvg[i].toFixed(4)} | ${before.field.windYAvg[i].toFixed(4)}→${now.field.windYAvg[i].toFixed(4)} |`);
// 効きの段ごとの霧の差
const tiers: [string, (k: number) => boolean][] = [['効き=1（大結晶の升）', (k) => k >= 1], ['0.1≤効き<1', (k) => k >= 0.1 && k < 1], ['0.01≤効き<0.1', (k) => k >= 0.01 && k < 0.1], ['1e-4≤効き<0.01', (k) => k >= 1e-4 && k < 0.01], ['効き<1e-4', (k) => k < 1e-4]];
md.push('', '### 効きの段ごとの霧の平均（升の単純平均）', '', '| 段 | 升 | 霧 変更前 | 霧 今回 | 差 | 差の絶対値の平均 |', '| --- | --- | --- | --- | --- | --- |');
for (const [name, f] of tiers) {
  const cells = Array.from({ length: COARSE_CELLS }, (_, i) => i).filter((i) => f(pull[i]));
  if (!cells.length) continue;
  const mb = cells.reduce((s, i) => s + before.field.mistAvg[i], 0) / cells.length;
  const mn = cells.reduce((s, i) => s + now.field.mistAvg[i], 0) / cells.length;
  const ad = cells.reduce((s, i) => s + Math.abs(now.field.mistAvg[i] - before.field.mistAvg[i]), 0) / cells.length;
  md.push(`| ${name} | ${cells.length} | ${mb.toFixed(4)} | ${mn.toFixed(4)} | ${(mn - mb).toFixed(4)} | ${ad.toFixed(4)} |`);
}
// 人口
md.push('', '### 種ごとの人口（500 ティックごと。人間／山の民／海の民、潮珀の結節の数）', '', '| ティック | 変更前 | 今回 |', '| --- | --- | --- |');
for (let k = 0; k < Math.max(before.population.length, now.population.length); k++) {
  const b = before.population[k];
  const n = now.population[k];
  const f = (p?: { pop: Record<string, number>; amberNodes: number }): string => (p ? `${p.pop.human}／${p.pop.highlander}／${p.pop.abyssal}（結節 ${p.amberNodes}）` : '—');
  md.push(`| ${(b ?? n).tick} | ${f(b)} | ${f(n)} |`);
}
// 居場所
const keys = new Set<string>();
for (const p of [before, now]) for (const sp of Object.keys(p.whereEvery10Ticks)) for (const k of Object.keys(p.whereEvery10Ticks[sp])) keys.add(k);
const KEY_ORDER = ['延べ', '大結晶の升', '大結晶の升の隣（8升）', '距離<400m', '距離<800m', '距離<1600m', '距離<3200m', '距離≥3200m', '西（x<大結晶）', '東（x≥大結晶）', '帯6の西', '帯6の東'];
md.push('', '### 居場所（10 ティックごとの写しの延べ。大結晶からの距離・東西。大結晶の位置は変更前・今回とも同じ地形の最も深い点）', '', '| 欄 | 山の民 変更前 | 山の民 今回 | 海の民 変更前 | 海の民 今回 |', '| --- | --- | --- | --- | --- |');
const cell = (p: Probe, sp: string, k: string): string => {
  const w = p.whereEvery10Ticks[sp] ?? {};
  const v = w[k] ?? 0;
  const tot = w['延べ'] ?? 0;
  return k === '延べ' ? `${v}` : `${v}（${tot ? ((v / tot) * 100).toFixed(1) : '0.0'}%）`;
};
for (const k of KEY_ORDER) md.push(`| ${k} | ${cell(before, 'highlander', k)} | ${cell(now, 'highlander', k)} | ${cell(before, 'abyssal', k)} | ${cell(now, 'abyssal', k)} |`);
const meanOf = (p: Probe, sp: string, k: string, n: string): string => {
  const w = p.whereEvery10Ticks[sp] ?? {};
  return w[n] ? (w[k] / w[n]).toFixed(4) : '—';
};
md.push(`| 本人の升の霧の平均 | ${meanOf(before, 'highlander', '霧の延べ（本人の升）', '延べ')} | ${meanOf(now, 'highlander', '霧の延べ（本人の升）', '延べ')} | ${meanOf(before, 'abyssal', '霧の延べ（本人の升）', '延べ')} | ${meanOf(now, 'abyssal', '霧の延べ（本人の升）', '延べ')} |`);
for (const d of ['距離<400m', '距離<800m', '距離<1600m']) md.push(`| 本人の升の霧の平均（${d}） | ${meanOf(before, 'highlander', `霧の延べ（本人の升）:${d}`, `${d}:件`)} | ${meanOf(now, 'highlander', `霧の延べ（本人の升）:${d}`, `${d}:件`)} | ${meanOf(before, 'abyssal', `霧の延べ（本人の升）:${d}`, `${d}:件`)} | ${meanOf(now, 'abyssal', `霧の延べ（本人の升）:${d}`, `${d}:件`)} |`);
md.push(`| |x−大結晶の x| の平均 | ${meanOf(before, 'highlander', '|x−大結晶のx| の延べ', '延べ')} | ${meanOf(now, 'highlander', '|x−大結晶のx| の延べ', '延べ')} | ${meanOf(before, 'abyssal', '|x−大結晶のx| の延べ', '延べ')} | ${meanOf(now, 'abyssal', '|x−大結晶のx| の延べ', '延べ')} |`);
// 潮珀
md.push('', '### 潮珀（深海結晶から浮かんだ結節と、10 ティックごとの結節の写しの延べ）', '', '| 欄 | 変更前 | 今回 |', '| --- | --- | --- |');
const a = (p: Probe, k: string): string => JSON.stringify(p.amber[k]);
for (const k of ['risenFromCrystal', 'risenXBins_0p15to0p85_10', 'risenWest', 'risenEast', 'risenMeanAbsDx', 'finalNodes']) md.push(`| ${k} | ${a(before, k)} | ${a(now, k)} |`);
const snapKeys = ['延べ', '距離<400m', '距離<800m', '距離<1600m', '距離<3200m', '距離≥3200m', '西', '東'];
const snap = (p: Probe, k: string): number => ((p.amber.nodesEvery10Ticks as Record<string, number>)[k] ?? 0);
for (const k of snapKeys) md.push(`| 結節の写し:${k} | ${snap(before, k)} | ${snap(now, k)} |`);
// 大結晶の升と隣の升の居場所（粗い升ごと）
md.push('', '### 大結晶の升とその周りの粗い升の居場所の延べ（海の民／山の民。10 ティックごと）', '', '| 升（列,行） | 効き | 変更前 | 今回 |', '| --- | --- | --- | --- |');
for (const i of order) md.push(`| ${i % COARSE_COLS},${Math.floor(i / COARSE_COLS)} | ${pull[i].toExponential(2)} | ${before.occupancyByCoarseCell.abyssal[i]}／${before.occupancyByCoarseCell.highlander[i]} | ${now.occupancyByCoarseCell.abyssal[i]}／${now.occupancyByCoarseCell.highlander[i]} |`);
writeFileSync(`${dir}/crystal-${seed}-compare.md`, md.join('\n') + '\n');
console.log(md.join('\n'));
