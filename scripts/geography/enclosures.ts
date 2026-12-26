/**
 * 出口のない囲いの数と、救済で通した辺（測定のみ）
 * 使い方: npx tsx scripts/geography/enclosures.ts <シード>
 * 通れる辺から作り直した到達性で、救済の後にいちばん大きいつながりへ出られない升が残っていないかを見る。残っていれば失敗を返す
 */
import { bandAt, geographyFor } from '../../src/models/Geography';
import { CELLS, CELL_H_M, CELL_W_M, cellX, cellY, neighbor } from '../../src/models/geo/GeoGrid';
import { ENCLOSED_CELL, SHUT_E, SHUT_N, SHUT_S, SHUT_W, WALL_CELL, buildBarriers, buildVolcano } from '../../src/models/geo/PlaceMaps';
import { useGeography } from '../../src/models/Geography';

declare const process: { argv: string[]; exitCode?: number };
const seed = Number(process.argv[2] ?? 1148);
const g = geographyFor(seed);
useGeography(seed);
const v = buildVolcano(g);
const t0 = Date.now();
const { shut, noStart } = buildBarriers(g, v);
const ms = Date.now() - t0;
const DIRS = [[SHUT_E, 1, 0, CELL_W_M, SHUT_W], [SHUT_W, -1, 0, CELL_W_M, SHUT_E], [SHUT_S, 0, 1, CELL_H_M, SHUT_N], [SHUT_N, 0, -1, CELL_H_M, SHUT_S]] as const;
const face = (i: number): number => Math.max(0, g.elevation[i]);
const mouth = new Set(g.caves.map((c) => c.cell));
const wall = (i: number): boolean => (noStart[i] & WALL_CELL) !== 0;
/** 地理の規則だけなら塞がるのに通っている辺＝救済で通した辺 */
const opened: { i: number; j: number; slope: number }[] = [];
for (let i = 0; i < CELLS; i++)
  for (const [bit, dc, dr, d] of DIRS) {
    const j = neighbor(i, dc, dr);
    if (j < 0 || shut[i] & bit) continue;
    const slope = Math.abs(face(i) - face(j)) / d;
    if ((slope > 0.8 && !mouth.has(i) && !mouth.has(j)) || (wall(j) && !wall(i))) opened.push({ i, j, slope });
  }
// 囲いのまとまり（隣り合う囲いの升。向きは見ない）
const label = new Int32Array(CELLS).fill(-1);
const sizes: number[] = [];
for (let s = 0; s < CELLS; s++) {
  if (!(noStart[s] & ENCLOSED_CELL) || label[s] >= 0) continue;
  const q = [s];
  label[s] = sizes.length;
  for (let h = 0; h < q.length; h++)
    for (const [bit, dc, dr, , back] of DIRS) {
      const j = neighbor(q[h], dc, dr);
      if (j < 0 || label[j] >= 0 || !(noStart[j] & ENCLOSED_CELL) || (shut[q[h]] & bit && shut[j] & back)) continue;
      label[j] = label[s];
      q.push(j);
    }
  sizes.push(q.length);
}
// 救済の後の到達性：両向きに通れる升のいちばん大きいまとまりから、辺を逆にたどる
const seen = new Uint8Array(CELLS);
let core: number[] = [];
for (let s = 0; s < CELLS; s++) {
  if (seen[s]) continue;
  const q = [s];
  seen[s] = 1;
  for (let h = 0; h < q.length; h++)
    for (const [bit, dc, dr, , back] of DIRS) {
      const j = neighbor(q[h], dc, dr);
      if (j < 0 || seen[j] || shut[q[h]] & bit || shut[j] & back) continue;
      seen[j] = 1;
      q.push(j);
    }
  if (q.length > core.length) core = q;
}
const out = new Uint8Array(CELLS);
const q = [core[0]];
out[core[0]] = 1;
while (q.length > 0) {
  const i = q.pop()!;
  for (const [, dc, dr, , back] of DIRS) {
    const j = neighbor(i, dc, dr);
    if (j < 0 || out[j] || shut[j] & back) continue;
    out[j] = 1;
    q.push(j);
  }
}
let stuck = 0;
for (let i = 0; i < CELLS; i++) if (!out[i]) stuck++;
sizes.sort((a, b) => b - a);
const at = (n: number, m: number): number => sizes.filter((k) => k >= n && k <= m).length;
const slopes = opened.map((o) => o.slope).sort((a, b) => a - b);
const bands: Record<string, number> = {};
for (const o of opened) bands[`帯${bandAt(cellX(o.i), cellY(o.i))}`] = (bands[`帯${bandAt(cellX(o.i), cellY(o.i))}`] ?? 0) + 1;
console.log(`シード${seed}　地形の辺を作る時間 ${ms}ms　いちばん大きいつながり ${core.length}升／${CELLS}`);
console.log(`囲いだったまとまり ${sizes.length}（1升 ${at(1, 1)}・2〜3升 ${at(2, 3)}・4〜7升 ${at(4, 7)}・8〜100升 ${at(8, 100)}・101升以上 ${at(101, Infinity)}。大きい順 ${sizes.slice(0, 6).join('・')}）`);
console.log(`通した辺 ${opened.length}（${Object.entries(bands).sort().map(([k, n]) => `${k} ${n}`).join('・')}）、出る先が溶岩 ${opened.filter((o) => v.lava[o.j]).length}・岩壁 ${opened.filter((o) => wall(o.j) && !v.lava[o.j]).length}、勾配 中央 ${slopes[slopes.length >> 1].toFixed(2)}・最大 ${slopes[slopes.length - 1].toFixed(2)}`);
console.log(`${stuck === 0 ? '成立' : '【不成立】'} 救済の後、いちばん大きいつながりへ出られない升 ${stuck}`);
if (stuck > 0) process.exitCode = 1;
