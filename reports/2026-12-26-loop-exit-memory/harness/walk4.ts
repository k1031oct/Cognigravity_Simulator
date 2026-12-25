// 仮想の歩み（store-way の walk2 と同じ出発点・行き先・刻み）。結果を出発点ごとに書く
declare const process: { argv: string[] };
const V0 = JSON.parse(process.argv[4] ?? '{}'); (globalThis as any).__v = V0;
const { activeGeography, bandAt, homeland, isSeaAt, levelOf, nearestAtLevel, useGeography, geoIndex } = await import('../../src/models/Geography');
const { placeMapsOf } = await import('../../src/models/geo/PlaceMaps');
const { GEO_COLS, GEO_PER_X, GEO_PER_Y, GEO_ROWS } = await import('../../src/models/geo/GeoGrid');
const { beginDetour, endMoveMemory, followStep, noLoopExits, walkTo } = (await import('../../src/engine/space/Barriers')) as any;
const { spaceHash } = await import('../../src/models/SpaceTypes');
const seed = Number(process.argv[2]), n = Number(process.argv[3]);
useGeography(seed);
const h = homeland(); const V = 5 / 6100;
const begin = beginDetour as any;
const walk = (x0: number, y0: number, to: any, max: number) => {
  let x = x0, y = y0, det: any = null, lh: any = 0, loops = 0, target = to(x, y); const left = noLoopExits?.();
  const cells = new Set<number>();
  for (let s = 0; s < max; s++) {
    if (s % 72 === 0) { const was = target; target = to(x, y); endMoveMemory?.(left, Math.hypot(was.x - x, was.y - y) <= 0.015, target.x, target.y); }
    const d = Math.hypot(target.x - x, target.y - y);
    if (d <= 0.015) return { ok: true, s, loops, cells: cells.size };
    let aim = target;
    if (det) { const f = followStep(det, x, y, target.x, target.y); if (f) aim = f; else { lh = det.looped ? det.hand : 0; if (det.looped) loops++; det = null; } }
    const ad = Math.max(1e-9, Math.hypot(aim.x - x, aim.y - y)), k = Math.min(V, ad) / ad;
    const p = walkTo(x, y, x + (aim.x - x) * k, y + (aim.y - y) * k);
    if (p.hit && !det) det = begin(p.x, p.y, target.x, target.y, lh, left);
    x = p.x; y = p.y; cells.add(geoIndex(x, y));
  }
  return { ok: false, s: max, loops, cells: cells.size };
};
/** 四方の升の幅優先で、goal を満たす升へ歩いて入れるか */
const reach = (x: number, y: number, goal: (c: number) => boolean): string => {
  const shut = placeMapsOf(activeGeography()).shut; const from = geoIndex(x, y);
  const dist = new Map([[from, 0]]); const q = [from];
  for (let i = 0; i < q.length; i++) {
    const c = q[i], cx = c % GEO_COLS, r = Math.floor(c / GEO_COLS);
    if (goal(c)) return `道あり${dist.get(c)}升`;
    for (const [b, dc, dr] of [[1, 1, 0], [2, -1, 0], [4, 0, 1], [8, 0, -1]]) { const m = (r + dr) * GEO_COLS + cx + dc; if (cx + dc < 0 || cx + dc >= GEO_COLS || r + dr < 0 || r + dr >= GEO_ROWS || shut[c] & b || dist.has(m)) continue; dist.set(m, dist.get(c)! + 1); q.push(m); }
  }
  return `道なし${q.length}升`;
};
const land = (x: number, y: number) => bandAt(x, y) >= 3 && !isSeaAt(x, y);
const lv = (c: number) => levelOf({ x: ((c % GEO_COLS) + 0.5) / GEO_PER_X, y: (Math.floor(c / GEO_COLS) + 0.5) / GEO_PER_Y });
const max = Number(process.argv[5] ?? 14400);
for (const [name, from, L] of [['低地→海', land, 0.88], ['低地→稜線', land, 0.15], ['海→拠点', null, 0]] as any[]) {
  let tried = 0, ok = 0, sum = 0, loops = 0;
  for (let i = 0; tried < n && i < n * 80; i++) {
    let x = h.x + spaceHash(seed, i * 2), y = h.y + spaceHash(seed, i * 2 + 1);
    let t = (px: number, py: number) => nearestAtLevel(px, py, L); let goal = (c: number) => L > 0.5 ? lv(c) >= L : lv(c) <= L;
    if (!from) { if (bandAt(x, y) !== 4 || isSeaAt(x, y)) continue; const b = { x, y }; const q = nearestAtLevel(x, y, 0.88); x = q.x; y = q.y; t = () => b as any; goal = (c) => c === geoIndex(b.x, b.y); }
    else if (!from(x, y)) continue;
    tried++;
    const a = walk(x, y, t, max);
    loops += a.loops; if (a.ok) { ok++; sum += a.s; }
    console.log('R', seed, name, i, x.toFixed(4), y.toFixed(4), a.ok ? '着' : '不', a.s, a.loops, a.cells, a.ok ? '-' : reach(x, y, goal));
  }
  console.log('#', seed, name, `試した ${tried} 着いた ${ok} 着いた人の平均Tick ${(sum / ok).toFixed(0)} 抜けた ${loops}`);
}
