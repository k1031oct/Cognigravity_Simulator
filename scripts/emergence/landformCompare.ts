/**
 * 測定のみ（src は書き換えない）。居場所の分布を、変更前と今回で並べる（placeGridProbe.ts の2つの出力を読む）。
 * 場所の範囲（東の内海まわり・西の大結晶まわり・要素）は、どちらも今回の地理の同じ升で数える（変更前の世界に要素はないので、「同じ場所」の意味）。
 * 帯域だけは、それぞれの世界の帯域で数える（変更前の帯域は reports/geography/geography-<seed>.csv）。
 *
 * 使い方: npx tsx scripts/emergence/landformCompare.ts <seed> <before.json> <now.json> <out.md> [変更前の升ごとの表.csv]
 * 5つ目を省くと変更前の帯域は reports/geography のもの。渡すと、その CSV の band の列を読む（例：landformMap.ts の CSV）
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw, writeFileSync as writeFileSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
const writeFileSync = writeFileSyncRaw as (f: string, d: string) => void;
import { ELEMENTS, ELEMENT_LABELS, LANDFORMS, LANDFORM_LABELS, LANDFORM_RULES } from '../../src/data/landforms';
import { GEO_COLS, GEO_ROWS, generateGeography } from '../../src/models/Geography';
import { WORLD_SCALE } from '../../src/data/worldScale';

declare const process: { argv: string[] };
const [, , seedArg, beforeFile, nowFile, outFile, bandFile] = process.argv;
const seed = Number(seedArg);
type Run = { grid: Record<string, Record<string, number>>; crystal: { x: number; y: number }; naturalCaves: { band: number }[]; caveStats: { entries: Record<string, number>; found: number; collapses: Record<string, number> } };
const before = JSON.parse(readFileSync(beforeFile, 'utf8')) as Run;
const now = JSON.parse(readFileSync(nowFile, 'utf8')) as Run;
const g = generateGeography(seed);
const oldRows = readFileSync(bandFile ?? `reports/geography/geography-${seed}.csv`, 'utf8').trim().split('\n').map((l) => l.split(','));
const bandCol = oldRows[0].indexOf('band');
const oldBand = oldRows.slice(1).map((r) => Number(r[bandCol]));
const cx = (i: number): number => ((i % GEO_COLS) + 0.5) / GEO_COLS;
const cy = (i: number): number => (Math.floor(i / GEO_COLS) + 0.5) / GEO_ROWS;
const fromCrystal = (i: number): number => Math.hypot(cx(i) - g.crystal.x, cy(i) - g.crystal.y) * WORLD_SCALE.sizeM;
const calmCoast = (i: number): boolean => g.swell[i] <= LANDFORM_RULES.calmSwell && g.calmAreaKm2[i] >= LANDFORM_RULES.calmAreaKm2;
const form = (i: number): string => LANDFORMS[g.landform[i]];

const lines: string[] = [];
const table = (title: string, rows: [string, (i: number, run: 0 | 1) => boolean][]): void => {
  lines.push(`### ${title}`, '', '| 欄 | 升 | 山の民 変更前 | 山の民 今回 | 海の民 変更前 | 海の民 今回 |', '| --- | --- | --- | --- | --- | --- |');
  for (const [name, sel] of rows) {
    let n = 0;
    for (let i = 0; i < GEO_COLS * GEO_ROWS; i++) if (sel(i, 1)) n++;
    const cell = (run: Run, k: 0 | 1, sp: string): string => {
      const e = Object.entries(run.grid[sp] ?? {});
      const all = e.reduce((s, [, v]) => s + v, 0);
      const v = e.reduce((s, [i, c]) => s + (sel(Number(i), k) ? c : 0), 0);
      return `${v.toLocaleString('en-US')}（${((v / Math.max(1, all)) * 100).toFixed(1)}%）`;
    };
    lines.push(`| ${name} | ${n.toLocaleString('en-US')} | ${cell(before, 0, 'highlander')} | ${cell(now, 1, 'highlander')} | ${cell(before, 0, 'abyssal')} | ${cell(now, 1, 'abyssal')} |`);
  }
  lines.push('');
};
const tip = g.uplift.peninsulaTip;
table('東の内海まわりと西の大結晶まわり（今回の地理の同じ升で両方を数える）', [
  ['全体', () => true],
  ['内海の水（干潟を含む）', (i) => form(i) === 'enclosed_water'],
  ['内海に面した陸（内海まで 500 m 以内）', (i) => !g.sea[i] && calmCoast(i) && g.seaDistM[i] <= 500],
  ['離島の列', (i) => form(i) === 'island'],
  ['半島の先端より東の全域（x > ' + tip.x.toFixed(2) + '）', (i) => cx(i) > tip.x],
  ['うち島の列より南の外海', (i) => cx(i) > tip.x && g.sea[i] === 1 && form(i) === 'open_water'],
  ['大結晶から 800 m 未満', (i) => fromCrystal(i) < 800],
  ['大結晶から 800〜1,600 m', (i) => fromCrystal(i) >= 800 && fromCrystal(i) < 1600],
  ['大結晶から 1,600〜3,200 m', (i) => fromCrystal(i) >= 1600 && fromCrystal(i) < 3200],
  ['大結晶から 3,200 m 以上', (i) => fromCrystal(i) >= 3200],
  ['西（x < 大結晶の x）', (i) => cx(i) < g.crystal.x],
  ['大結晶の x 〜 半島の先端の x', (i) => cx(i) >= g.crystal.x && cx(i) <= tip.x],
]);
table('要素ごと（今回の地理の同じ升で両方を数える）', ELEMENTS.map((e) => [ELEMENT_LABELS[e], (i: number) => ELEMENTS[g.element[i]] === e]));
table('大きな地形ごと（同上）', LANDFORMS.map((f) => [LANDFORM_LABELS[f], (i: number) => form(i) === f]));
table('帯域ごと（それぞれの世界の帯域で数える。升の数は今回）', [1, 2, 3, 4, 5, 6].map((b) => [`帯${b}`, (i: number, run: 0 | 1) => (run === 0 ? oldBand[i] : g.band[i]) === b]));
const caveRow = (r: Run): string => `自然洞窟 ${r.naturalCaves.length}（帯域1〜6：${[1, 2, 3, 4, 5, 6].map((b) => r.naturalCaves.filter((c) => c.band === b).length).join('／')}）・入った件数 自然 ${r.caveStats.entries.natural}／掘った ${r.caveStats.entries.dug}・初めて人の入った自然洞窟 ${r.caveStats.found}・崩れた 自然 ${r.caveStats.collapses.natural}／掘った ${r.caveStats.collapses.dug}`;
lines.push('### 洞窟', '', `- 変更前：${caveRow(before)}`, `- 今回：${caveRow(now)}`, '');
writeFileSync(outFile, lines.join('\n'));
console.log(lines.join('\n'));
