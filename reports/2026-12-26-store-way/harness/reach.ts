// 仮想の歩みで新規則でも着かなかった出発点から、歩いて海の食べる段（0.88 より深い所の近く）へ入れるか（升の幅優先）
import { readFileSync } from 'node:fs';
import { activeGeography, geoIndex, levelOf, useGeography } from '../../src/models/Geography';
import { placeMapsOf } from '../../src/models/geo/PlaceMaps';
import { GEO_COLS, GEO_PER_X, GEO_PER_Y, GEO_ROWS } from '../../src/models/geo/GeoGrid';
import { candidates } from './scene';
declare const process: { argv: string[] };
const seed = Number(process.argv[2]);
useGeography(seed);
const run = (x: number, y: number) => {
  const shut = placeMapsOf(activeGeography()).shut; const from = geoIndex(x, y);
  const dist = new Map([[from, 0]]); const q = [from];
  for (let i = 0; i < q.length; i++) {
    const c = q[i], cx = c % GEO_COLS, r = Math.floor(c / GEO_COLS);
    if (levelOf({ x: (cx + 0.5) / GEO_PER_X, y: (r + 0.5) / GEO_PER_Y }) >= 0.88) return `歩いて入れる（${dist.get(c)}升）`;
    for (const [b, dc, dr] of [[1, 1, 0], [2, -1, 0], [4, 0, 1], [8, 0, -1]]) { const n = (r + dr) * GEO_COLS + cx + dc; if (cx + dc < 0 || cx + dc >= GEO_COLS || r + dr < 0 || r + dr >= GEO_ROWS || shut[c] & b || dist.has(n)) continue; dist.set(n, dist.get(c)! + 1); q.push(n); }
  }
  return `入れない（行ける升 ${q.length}）`;
};
if (seed === 1001) { const cs = candidates(1001); for (const k of [2, 10]) console.log('場面 順位', k, run(cs[k].x, cs[k].y)); }
const line = readFileSync(process.argv[3], 'utf8').split('\n')[0];
for (const b of JSON.parse(line.slice(line.indexOf('[[')))) console.log(seed, b.join(' '), run(Number(b[0]), Number(b[1])));
