/** 静的：通れる辺だけの幅優先で、創世の山の民の立つ升から (1) 潮間帯の升 (2) 行き先(0.52の最寄り)の 0.015 以内 に届くか。囲まれた升の数 */
import { newEngine } from './timescale/lib';
import { nearestAtLevel, activeGeography, geoIndex, bandAt, useGeography, levelOf } from '../src/models/Geography';
import { GEO_COLS, GEO_PER_X, GEO_PER_Y, GEO_ROWS } from '../src/models/geo/GeoGrid';
import { placeMapsOf, SHUT_E, SHUT_N, SHUT_S, SHUT_W } from '../src/models/geo/PlaceMaps';
const [sd, ...pts] = process.argv.slice(2); const seed = +sd;
const s = newEngine(seed).getState(); useGeography(seed); const shut = placeMapsOf(activeGeography()).shut;
const nb: [number, number, number][] = [[1, 0, SHUT_E], [0, 1, SHUT_S], [-1, 0, SHUT_W], [0, -1, SHUT_N]];
function bfs(x: number, y: number) {
  const t = nearestAtLevel(x, y, 0.52); const st = geoIndex(x, y); const seen = new Map([[st, 0]]); const q = [st]; let tidal = -1, near = -1, food = 0, minD = Infinity;
  for (let i = 0; i < q.length && i < 400000; i++) { const c = q[i] % GEO_COLS, r = Math.floor(q[i] / GEO_COLS), k = seen.get(q[i])!; const cx = (c + .5) / GEO_PER_X, cy = (r + .5) / GEO_PER_Y; const b = bandAt(cx, cy);
    if (b <= 2) food++; const d = Math.hypot(cx - t.x, cy - t.y); if (d < minD) minD = d;
    if (tidal < 0 && (b === 3 || b === 4)) tidal = k; if (near < 0 && d <= 0.004) near = k; if (tidal >= 0 && near >= 0) break;
    for (const [dc, dr, bit] of nb) { const C = c + dc, R = r + dr; if (C < 0 || R < 0 || C >= GEO_COLS || R >= GEO_ROWS || (shut[q[i]] & bit)) continue; const n = R * GEO_COLS + C; if (!seen.has(n)) { seen.set(n, k + 1); q.push(n); } } }
  return { tidal, near, size: q.length, t, straight: Math.hypot(t.x - x, t.y - y), minD };
}
if (pts.length) for (const p of pts) { const [n, x, y] = p.split(':'); const r = bfs(+x, +y); console.log(n, `lv${levelOf({ x: +x, y: +y }).toFixed(3)} band${bandAt(+x, +y)} 潮間帯まで${r.tidal}升 行き先まで${r.near}升 見た升${r.size} 直線${(r.straight * s.scale.sizeM).toFixed(0)}m 行き先(${r.t.x.toFixed(3)},${r.t.y.toFixed(3)})`); }
else { let un = 0, unT = 0, n = 0; const l: string[] = []; for (const a of s.agents) if (a.species === 'highlander') { n++; const r = bfs(a.x, a.y); if (r.tidal < 0) unT++; if (r.near < 0) { un++; l.push(`id${a.id}(囲み${r.size}升)`); } } console.log(`seed ${seed} 山の民${n} 潮間帯へ道なし${unT} 行き先へ道なし${un} ${l.join(' ')}`); }
