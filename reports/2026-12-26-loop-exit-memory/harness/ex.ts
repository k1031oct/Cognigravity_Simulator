declare const process: { argv: string[] };
(globalThis as any).__v = JSON.parse(process.argv[5] ?? '{}');
const { geoIndex, nearestAtLevel, useGeography } = await import('../../src/models/Geography');
const { GEO_COLS } = await import('../../src/models/geo/GeoGrid');
const { beginDetour, endMoveMemory, followStep, noLoopExits, walkTo } = (await import('../../src/engine/space/Barriers')) as any;
const [seed, x0, y0] = process.argv.slice(2).map(Number); useGeography(seed);
const nm = (c: number) => `${c % GEO_COLS},${Math.floor(c / GEO_COLS)}`;
let x = x0, y = y0, det: any = null, lh: any = 0, t: any, n = 0, t0 = 0, h0 = 0; const left = noLoopExits?.();
for (let s = 0; s < 14400; s++) {
  if (s % 72 === 0) { const q = nearestAtLevel(x, y, 0.88); if (!t || Math.hypot(q.x - t.x, q.y - t.y) > 0.01) console.log(`${s} 行き先 ${nm(geoIndex(q.x, q.y))} 動いた ${t ? Math.hypot(q.x - t.x, q.y - t.y).toFixed(3) : '-'}`); if (t) endMoveMemory?.(left, Math.hypot(t.x - x, t.y - y) <= 0.015, q.x, q.y); t = q; }
  if (Math.hypot(t.x - x, t.y - y) <= 0.015) { console.log(s, '着いた'); break; }
  let aim = t;
  if (det) { if (det.hand !== h0) { console.log(`${s} 手を替えた ${nm(geoIndex(x, y))} steps ${det.steps}`); h0 = det.hand; }
    const f = followStep(det, x, y, t.x, t.y); if (f) aim = f; else { console.log(`${s} ${det.looped ? '輪でやめた' : '近づいてやめた'} ${nm(geoIndex(x, y))} 手${det.hand} 跡${det.trail.length} 知${det.known.length}`); lh = det.looped ? det.hand : 0; det = null; } }
  const ad = Math.hypot(aim.x - x, aim.y - y) || 1e-9, k = Math.min(5 / 6100, ad) / ad;
  const p = walkTo(x, y, x + (aim.x - x) * k, y + (aim.y - y) * k);
  if (p.hit && !det) { det = (beginDetour as any)(p.x, p.y, t.x, t.y, lh, left); h0 = det.hand; console.log(`${s} 塞 ${nm(geoIndex(p.x, p.y))} 手${det.hand} hitD ${det.hitD.toFixed(3)}`); }
  x = p.x; y = p.y;
}
console.log('終 ', nm(geoIndex(x, y)), 'left', (left?.cells ?? []).map(nm).join(' '), det && `exit ${det.exit} 跡${det.trail.length} 知${det.known.length} steps${det.steps}`);
