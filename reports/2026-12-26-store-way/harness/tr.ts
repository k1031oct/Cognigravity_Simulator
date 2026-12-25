import { activeGeography, geoIndex, nearestAtLevel, useGeography } from '../../src/models/Geography';
import { placeMapsOf } from '../../src/models/geo/PlaceMaps';
import { GEO_COLS, GEO_PER_X, GEO_PER_Y } from '../../src/models/geo/GeoGrid';
import { beginDetour, followStep, walkTo } from '../../src/engine/space/Barriers';
declare const process: { argv: string[] };
const [seed, x0, y0, N, L] = process.argv.slice(2).map(Number);
useGeography(seed);
const nm = (c: number) => `${c % GEO_COLS},${Math.floor(c / GEO_COLS)}`;
let x = x0, y = y0, det: any = null, lh: any = 0, t = nearestAtLevel(x, y, L || 0.88), out: string[] = [], last = -1, seen = new Set<number>();
for (let s = 0; s < N; s++) {
  if (s % 72 === 0) { const n = nearestAtLevel(x, y, L || 0.88); if (Math.hypot(n.x - t.x, n.y - t.y) > 0.01) out.push(`<行き先→${nm(geoIndex(n.x, n.y))}>`); t = n; }
  let aim = t;
  if (det) { const f = followStep(det, x, y, t.x, t.y); if (f) aim = f; else { out.push(det.looped ? '|輪→' : '|着→'); lh = det.looped ? det.hand : 0; det = null; } }
  const ad = Math.hypot(aim.x - x, aim.y - y) || 1e-9, k = Math.min(5 / 6100, ad) / ad;
  const p = walkTo(x, y, x + (aim.x - x) * k, y + (aim.y - y) * k);
  x = p.x; y = p.y; const c = geoIndex(x, y); if (c !== last) { out.push(nm(c)); last = c; seen.add(c); }
  if (p.hit && !det) { det = beginDetour(p.x, p.y, t.x, t.y, lh); out.push(`[手${det.hand} ${det.hitD.toFixed(3)}`+']'); }
}
console.log(out.join(' ').slice(0, 2500));
const shut = placeMapsOf(activeGeography()).shut;
const cs = [...seen]; const c0 = Math.min(...cs.map((c) => c % GEO_COLS)) - 2, c1 = c0 + 24, r0 = Math.min(...cs.map((c) => Math.floor(c / GEO_COLS))) - 2, r1 = Math.min(r0 + 24, Math.max(...cs.map((c) => Math.floor(c / GEO_COLS))) + 2);
for (let r = r0; r <= r1; r++) { let a = '', b = ''; for (let c = c0; c <= c1; c++) { const q = shut[r * GEO_COLS + c]; a += (seen.has(r * GEO_COLS + c) ? '*' : '.') + (q & 1 ? '|' : ' '); b += (q & 4 ? '-' : ' ') + ' '; } console.log(a); console.log(b); }
