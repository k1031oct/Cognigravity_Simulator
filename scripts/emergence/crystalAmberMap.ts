/**
 * 測定のみ（src は書き換えない）。大結晶の潮珀への偏りの前後で、潮珀の分布の違いを地図に出す。
 * crystalProbe.ts の変更前（before）と今回（now）の JSON と、src の浮かび方の式（amberRiseX）を読む。
 *
 * 使い方: npx tsx scripts/emergence/crystalAmberMap.ts <seed=1000> <dir=reports/crystal-amber>
 * 出すもの（dir の下。どれも粗い層 16×24 升、1 升 16 px、大結晶の升は枠）：
 *   - crystal-<seed>-amber-rise-none.png／-rise-now.png  式から：浮かぶ割合（偏りなし＝一様／今回）
 *   - crystal-<seed>-amber-rise-diff.png                 式から：今回 ÷ 偏りなし − 1（赤＝増えた・青＝減った。±15% で振り切る）
 *   - crystal-<seed>-amber-nodes-before.png／-now.png    実走：升の潮珀の値（10 ティックごとの写しの平均）
 *   - crystal-<seed>-amber-nodes-diff.png                実走：今回 − 変更前（赤＝増えた・青＝減った。最大の差の半分で振り切る）
 *   - crystal-<seed>-amber.csv                           升ごとの数（上の地図の元の値すべて）
 *   - crystal-<seed>-amber.md                            表（標準出力にも出す）
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw, writeFileSync as writeFileSyncRaw } from 'node:fs';
// @ts-ignore 同上
import { deflateSync as deflateSyncRaw } from 'node:zlib';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
const writeFileSync = writeFileSyncRaw as (f: string, d: string | Uint8Array) => void;
const deflateSync = deflateSyncRaw as (b: Uint8Array) => Uint8Array;
import { COARSE_CELLS, COARSE_COLS, COARSE_ROWS, coarseIndex } from '../../src/models/SpaceTypes';
import { useGeography, homelandAtLevel } from '../../src/models/Geography';
import { AMBER_CRYSTAL_REACH, AMBER_RISE_MID_LEVEL, AMBER_RISE_X, amberCrystalPullAt, amberRiseX } from '../../src/engine/space/AmberRise';
import { WORLD_SCALE } from '../../src/data/worldScale';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const dir = process.argv[3] ?? 'reports/crystal-amber';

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
  amber: { byCoarseCell: { samples: number; count: number[]; value: number[]; crystalCount: number[]; crystalValue: number[] }; risen: { tick: number; x: number; y: number }[] };
};
const before = (JSON.parse(readFileSync(`${dir}/crystal-${seed}-before.json`, 'utf8')) as Probe).amber;
const now = (JSON.parse(readFileSync(`${dir}/crystal-${seed}-now.json`, 'utf8')) as Probe).amber;
const crystal = useGeography(seed).crystal;
const cc = coarseIndex(crystal.x, crystal.y);
const S = 16;
type RGB = [number, number, number];
const map = (name: string, color: (i: number) => RGB): void =>
  writeFileSync(
    `${dir}/crystal-${seed}-amber-${name}.png`,
    png(COARSE_COLS * S, COARSE_ROWS * S, (px, py) => {
      const i = Math.floor(py / S) * COARSE_COLS + Math.floor(px / S);
      const edge = px % S === 0 || py % S === 0 || px % S === S - 1 || py % S === S - 1;
      return i === cc && edge ? [230, 30, 200] : color(i);
    })
  );
const amberTone = (v: number): RGB => [Math.round(25 + 230 * v), Math.round(25 + 160 * v), Math.round(40 + 10 * v)];
const diffTone = (v: number): RGB => {
  const d = Math.max(-1, Math.min(1, v));
  return d >= 0 ? [255, Math.round(255 * (1 - d)), Math.round(255 * (1 - d))] : [Math.round(255 * (1 + d)), Math.round(255 * (1 + d)), 255];
};

/* 式から：u（x の乱数）と段の乱数を細かい格子で回し、升ごとの浮かぶ割合を出す（余地の判定は入れない） */
const NU = 2000;
const NL = 90;
const share = (xOf: (u: number) => number): Float64Array => {
  const out = new Float64Array(COARSE_CELLS);
  for (let a = 0; a < NU; a++) {
    const x = xOf((a + 0.5) / NU);
    for (let b = 0; b < NL; b++) {
      const p = homelandAtLevel(x, 0.69 + (0.09 * (b + 0.5)) / NL);
      out[coarseIndex(p.x, p.y)] += 1 / (NU * NL);
    }
  }
  return out;
};
const riseNone = share((u) => AMBER_RISE_X[0] + (AMBER_RISE_X[1] - AMBER_RISE_X[0]) * u);
const riseNow = share((u) => amberRiseX(seed, u, homelandAtLevel));
const maxRise = Math.max(...riseNone, ...riseNow);
map('rise-none', (i) => amberTone(riseNone[i] / maxRise));
map('rise-now', (i) => amberTone(riseNow[i] / maxRise));
map('rise-diff', (i) => (riseNone[i] > 0 ? diffTone((riseNow[i] / riseNone[i] - 1) / 0.15) : [225, 225, 225]));

/* 実走：升の潮珀の値（写しの平均） */
const avg = (p: Probe['amber'], k: 'count' | 'value' | 'crystalCount' | 'crystalValue'): number[] => p.byCoarseCell[k].map((v) => v / Math.max(1, p.byCoarseCell.samples));
const vb = avg(before, 'value');
const vn = avg(now, 'value');
const cb = avg(before, 'crystalValue');
const cn = avg(now, 'crystalValue');
const nb = avg(before, 'count');
const nn = avg(now, 'count');
const maxV = Math.max(...vb, ...vn, 1e-9);
const maxD = Math.max(...vb.map((v, i) => Math.abs(vn[i] - v)), 1e-9);
map('nodes-before', (i) => amberTone(Math.sqrt(vb[i] / maxV)));
map('nodes-now', (i) => amberTone(Math.sqrt(vn[i] / maxV)));
map('nodes-diff', (i) => diffTone((vn[i] - vb[i]) / (maxD / 2)));

const mid = (i: number): { x: number; y: number } => ({ x: ((i % COARSE_COLS) + 0.5) / COARSE_COLS, y: (Math.floor(i / COARSE_COLS) + 0.5) / COARSE_ROWS });
const distM = (i: number): number => Math.hypot(mid(i).x - crystal.x, mid(i).y - crystal.y) * WORLD_SCALE.sizeM;
const csv = ['col,row,dist_to_crystal_m,amber_pull,rise_share_none,rise_share_now,rise_ratio,node_count_before,node_count_now,node_value_before,node_value_now,node_value_diff,crystal_node_value_before,crystal_node_value_now'];
for (let i = 0; i < COARSE_CELLS; i++)
  csv.push([i % COARSE_COLS, Math.floor(i / COARSE_COLS), distM(i).toFixed(0), amberCrystalPullAt(seed, mid(i).x, mid(i).y).toFixed(5), riseNone[i].toFixed(6), riseNow[i].toFixed(6), riseNone[i] > 0 ? (riseNow[i] / riseNone[i]).toFixed(4) : '', nb[i].toFixed(4), nn[i].toFixed(4), vb[i].toFixed(4), vn[i].toFixed(4), (vn[i] - vb[i]).toFixed(4), cb[i].toFixed(4), cn[i].toFixed(4)].join(','));
writeFileSync(`${dir}/crystal-${seed}-amber.csv`, csv.join('\n') + '\n');

const md: string[] = [];
const pct = (v: number): string => `${(v * 100).toFixed(2)}%`;
const N = 10;
const bin = (x: number): number => Math.min(N - 1, Math.max(0, Math.floor(((x - AMBER_RISE_X[0]) / (AMBER_RISE_X[1] - AMBER_RISE_X[0])) * N)));
const theory = new Array<number>(N).fill(0);
for (let a = 0; a < 100000; a++) theory[bin(amberRiseX(seed, (a + 0.5) / 100000, homelandAtLevel))] += 1e-5;
const bins = (p: Probe['amber']): number[] => p.risen.reduce((s, r) => ((s[bin(r.x)] += 1), s), new Array<number>(N).fill(0));
const bb = bins(before);
const bn = bins(now);
md.push(`### 浮かぶ x の分布（10等分。式からの割合と、実走で浮かんだ件数。大結晶の x ${crystal.x.toFixed(4)}、届く範囲 ${AMBER_CRYSTAL_REACH}）`, '', '| x | 大結晶の効き（浮かぶ段の中ほど） | 偏りなし（一様） | 今回（式） | 比 | 実走 変更前（件） | 実走 今回（件） |', '| --- | --- | --- | --- | --- | --- | --- |');
for (let k = 0; k < N; k++) {
  const x0 = AMBER_RISE_X[0] + 0.07 * k;
  const xm = x0 + 0.035;
  const pm = homelandAtLevel(xm, AMBER_RISE_MID_LEVEL);
  md.push(`| ${x0.toFixed(2)}〜${(x0 + 0.07).toFixed(2)} | ${amberCrystalPullAt(seed, pm.x, pm.y).toFixed(4)} | ${pct(1 / N)} | ${pct(theory[k])} | ${(theory[k] * N).toFixed(4)} | ${bb[k]} | ${bn[k]} |`);
}
md.push('', '### 大結晶の升と周辺の潮珀の値（粗い升の輪ごとの合計。輪＝大結晶の升からの升の隔たりの大きい方。値は 10 ティックごとの写しの平均）', '', '| 輪 | 升 | 結節の数 変更前 | 今回 | 潮珀の値 変更前 | 今回 | 差 | うち深海結晶から 変更前 | 今回 | 差 |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
const ring = (i: number): number => Math.max(Math.abs((i % COARSE_COLS) - (cc % COARSE_COLS)), Math.abs(Math.floor(i / COARSE_COLS) - Math.floor(cc / COARSE_COLS)));
const all = Array.from({ length: COARSE_CELLS }, (_, i) => i);
const row = (name: string, cells: number[]): void => {
  const s = (v: number[]): number => cells.reduce((t, i) => t + v[i], 0);
  md.push(`| ${name} | ${cells.length} | ${s(nb).toFixed(3)} | ${s(nn).toFixed(3)} | ${s(vb).toFixed(2)} | ${s(vn).toFixed(2)} | ${(s(vn) - s(vb)).toFixed(2)} | ${s(cb).toFixed(2)} | ${s(cn).toFixed(2)} | ${(s(cn) - s(cb)).toFixed(2)} |`);
};
for (let k = 0; k <= 9; k++) row(k === 0 ? '0（大結晶の升）' : String(k), all.filter((i) => ring(i) === k));
row('10 以上', all.filter((i) => ring(i) >= 10));
row('全体', all);
md.push('', '### 浮かぶ升（式で 0.5% 以上の升。大結晶に近い順）', '', '| 升（列,行） | 大結晶から（m） | 浮かぶ割合 偏りなし | 今回 | 比 | 潮珀の値 変更前 | 今回 | 差 |', '| --- | --- | --- | --- | --- | --- | --- | --- |');
for (const i of all.filter((j) => riseNone[j] >= 0.005).sort((p, q) => distM(p) - distM(q)))
  md.push(`| ${i % COARSE_COLS},${Math.floor(i / COARSE_COLS)} | ${distM(i).toFixed(0)} | ${pct(riseNone[i])} | ${pct(riseNow[i])} | ${(riseNow[i] / riseNone[i]).toFixed(4)} | ${vb[i].toFixed(2)} | ${vn[i].toFixed(2)} | ${(vn[i] - vb[i]).toFixed(2)} |`);
/* 参考：届く範囲を別の値にした時の重みの幅（式だけ。src の値は変えない） */
md.push('', '### 参考：届く範囲を別の潮珀側の尺度にした時（式だけの計算。実走していない）', '', '| 尺度 | 届く範囲 | 浮かぶ段での効き 最小〜最大 | 浮かぶ割合の比（一様に対する）最小〜最大 |', '| --- | --- | --- | --- |');
for (const [name, L] of [['浮かぶ段の幅 0.69〜0.78', 0.78 - 0.69], ['浮かぶ x の範囲の標準偏差（0.7/√12）', 0.7 / Math.sqrt(12)], ['浮かぶ x の範囲の半幅（今回）', AMBER_CRYSTAL_REACH], ['浮かぶ x の範囲の全幅', 0.7]] as [string, number][]) {
  const k = Array.from({ length: 192 }, (_, j) => AMBER_RISE_X[0] + (0.7 * (j + 0.5)) / 192).map((x) => homelandAtLevel(x, AMBER_RISE_MID_LEVEL)).map((p) => Math.exp(-Math.hypot(p.x - crystal.x, p.y - crystal.y) / L));
  const m = k.reduce((s, v) => s + 1 + v, 0) / k.length;
  md.push(`| ${name} | ${L.toFixed(4)}（${(L * WORLD_SCALE.sizeM).toFixed(0)} m） | ${Math.min(...k).toFixed(4)}〜${Math.max(...k).toFixed(4)} | ${((1 + Math.min(...k)) / m).toFixed(4)}〜${((1 + Math.max(...k)) / m).toFixed(4)} |`);
}
writeFileSync(`${dir}/crystal-${seed}-amber.md`, md.join('\n') + '\n');
console.log(md.join('\n'));
