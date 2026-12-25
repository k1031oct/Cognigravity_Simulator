/**
 * 通れない地形の静的な測定（世界は回さない）。使い方：tsx scripts/fields/barrierProbe.ts [シード=1000]
 * 12 m の段差の読み方の候補ごとに、通れない辺の割合と、始まりの土地の陸がひとつながりのまま残る割合を出す。
 */
import { ELEMENTS } from '../../src/data/landforms';
import { GEO_COLS, GEO_PER_X, GEO_PER_Y, geographyFor } from '../../src/models/Geography';
import { CELLS, CELL_H_M, CELL_W_M } from '../../src/models/geo/GeoGrid';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const g = geographyFor(seed);
const CLIFF = ELEMENTS.indexOf('cliff');
const surf = g.elevation.map((v) => Math.max(0, v));
const h = g.homeland;
const c0 = Math.round(h.x * GEO_PER_X);
const r0 = Math.round(h.y * GEO_PER_Y);
const inHome = (i: number): boolean => {
  const c = i % GEO_COLS;
  const r = Math.floor(i / GEO_COLS);
  return c >= c0 && c < c0 + GEO_PER_X && r >= r0 && r < r0 + GEO_PER_Y;
};
type Rule = (i: number, j: number, distM: number) => boolean;
const rules: Record<string, Rule> = {
  '岩壁だけ': (i, j) => !(g.element[j] === CLIFF && g.element[i] !== CLIFF),
  '12m（隣の升）だけ': (i, j) => Math.abs(surf[i] - surf[j]) <= 12,
  '12m（隣の升）＋岩壁': (i, j) => Math.abs(surf[i] - surf[j]) <= 12 && !(g.element[j] === CLIFF && g.element[i] !== CLIFF),
  '勾配 12m÷縦横の平均の升26.6m': (i, j, d) => Math.abs(surf[i] - surf[j]) / d <= 12 / 26.6,
  '勾配 12m÷升の短い辺21.2m': (i, j, d) => Math.abs(surf[i] - surf[j]) / d <= 12 / CELL_H_M,
};
let cliffs = 0;
let land = 0;
let hc = 0;
let hl = 0;
for (let i = 0; i < CELLS; i++) if (!g.sea[i]) {
  land++;
  if (g.element[i] === CLIFF) cliffs++;
  if (inHome(i)) {
    hl++;
    if (g.element[i] === CLIFF) hc++;
  }
}
console.log(`シード ${seed} 始まりの土地 (${h.x}, ${h.y}) 陸のうち岩壁 世界 ${((cliffs / land) * 100).toFixed(2)}% 始まりの土地 ${((hc / hl) * 100).toFixed(2)}%`);
for (const [name, ok] of Object.entries(rules)) {
  const label = new Int32Array(CELLS).fill(-1);
  const stack = new Int32Array(CELLS);
  let edges = 0;
  let shut = 0;
  let hEdges = 0;
  let hShut = 0;
  for (let i = 0; i < CELLS; i++) for (const [j, d] of [[i % GEO_COLS < GEO_COLS - 1 ? i + 1 : -1, CELL_W_M], [i + GEO_COLS, CELL_H_M]] as const) {
    if (j < 0 || j >= CELLS || (g.sea[i] && g.sea[j])) continue;
    const s = ok(i, j, d) && ok(j, i, d) ? 0 : 1;
    edges++;
    shut += s;
    if (inHome(i)) {
      hEdges++;
      hShut += s;
    }
  }
  // 両向きに通れる辺でのひとつながり
  const size: number[] = [];
  for (let s = 0; s < CELLS; s++) {
    if (label[s] >= 0) continue;
    const id = size.length;
    let top = 0;
    let n = 0;
    stack[top++] = s;
    label[s] = id;
    while (top > 0) {
      const i = stack[--top];
      n++;
      const c = i % GEO_COLS;
      for (const [j, d] of [[c > 0 ? i - 1 : -1, CELL_W_M], [c < GEO_COLS - 1 ? i + 1 : -1, CELL_W_M], [i - GEO_COLS, CELL_H_M], [i + GEO_COLS, CELL_H_M]] as const) {
        if (j < 0 || j >= CELLS || label[j] >= 0 || !ok(i, j, d) || !ok(j, i, d)) continue;
        label[j] = id;
        stack[top++] = j;
      }
    }
    size.push(n);
  }
  let main = 0;
  size.forEach((n, k) => { if (n > size[main]) main = k; });
  const share = (f: (i: number) => boolean): string => {
    let a = 0;
    let b = 0;
    for (let i = 0; i < CELLS; i++) if (f(i)) {
      a++;
      if (label[i] === main) b++;
    }
    return `${((b / a) * 100).toFixed(1)}%`;
  };
  console.log(`${name}: 通れない辺 世界 ${((shut / edges) * 100).toFixed(1)}% 始まりの土地 ${((hShut / hEdges) * 100).toFixed(1)}%  海とつながる陸 世界 ${share((i) => !g.sea[i])} 始まりの土地 ${share((i) => !g.sea[i] && inHome(i))} うち山の帯 ${share((i) => inHome(i) && g.band[i] <= 2)}`);
}
