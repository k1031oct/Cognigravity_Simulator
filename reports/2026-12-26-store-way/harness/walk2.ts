// 仮想の歩み：seed の潮間帯・低地の陸から海の食べる段へ、旧規則（loop なし）と新規則で。着いた数と、着かない例
declare const process: { argv: string[] };
const R = ((globalThis as any).__r = { loop: false, back: false } as any);
const { bandAt, homeland, isSeaAt, nearestAtLevel, useGeography, geoIndex } = await import('../../src/models/Geography');
const { beginDetour, followStep, walkTo } = await import('../../src/engine/space/Barriers');
const { spaceHash } = await import('../../src/models/SpaceTypes');
const seed = Number(process.argv[2]), n = Number(process.argv[3]);
const extra = process.argv[4] ? [process.argv[4].split(',').map(Number)] : [];
useGeography(seed);
const h = homeland();
const V = 5 / 6100;
const walk = (x0: number, y0: number, to: (x: number, y: number) => any, max: number) => {
  let x = x0, y = y0, det: any = null, lh: any = 0, loops = 0, target = to(x, y);
  const cells = new Set<number>();
  for (let s = 0; s < max; s++) {
    if (s % 72 === 0) target = to(x, y);
    const d = Math.hypot(target.x - x, target.y - y);
    if (d <= 0.015) return { ok: true, s, loops, cells: cells.size };
    let aim = target;
    if (det) { const f = followStep(det, x, y, target.x, target.y); if (f) aim = f; else { lh = det.looped ? det.hand : 0; if (det.looped) loops++; det = null; } }
    const ad = Math.max(1e-9, Math.hypot(aim.x - x, aim.y - y)), k = Math.min(V, ad) / ad;
    const p = walkTo(x, y, x + (aim.x - x) * k, y + (aim.y - y) * k);
    if (p.hit && !det) det = beginDetour(p.x, p.y, target.x, target.y, lh);
    x = p.x; y = p.y; cells.add(geoIndex(x, y));
  }
  return { ok: false, s: max, loops, cells: cells.size };
};
const routes: any[] = [
  ['低地→海の段0.88', (x: number, y: number) => bandAt(x, y) >= 3 && !isSeaAt(x, y), (x: number, y: number) => nearestAtLevel(x, y, 0.88)],
  ['低地→故郷の段0.15', (x: number, y: number) => bandAt(x, y) >= 3 && !isSeaAt(x, y), (x: number, y: number) => nearestAtLevel(x, y, 0.15)],
  ['海→低地の一点（拠点）', null, null],
];
for (const [name, from, to] of routes) {
  const o = { old: 0, neu: 0, both: 0, oldOnly: 0, newOnly: 0, sOld: 0, sNew: 0, loops: 0 }; let tried = 0; const bad: any[] = [];
  for (let i = 0; tried < n && i < n * 80; i++) {
    let x = h.x + spaceHash(seed, i * 2), y = h.y + spaceHash(seed, i * 2 + 1);
    let t = to;
    if (!from) { if (bandAt(x, y) !== 4 || isSeaAt(x, y)) continue; const b = { x, y }; const q = nearestAtLevel(x, y, 0.88); x = q.x; y = q.y; t = () => b; }
    else if (!from(x, y)) continue;
    tried++;
    R.loop = R.back = false; const a = walk(x, y, t, 14400);
    R.loop = R.back = true; const b = walk(x, y, t, 14400);
    if (a.ok) o.old++; if (b.ok) o.neu++;
    if (a.ok && b.ok) { o.both++; o.sOld += a.s; o.sNew += b.s; } else if (a.ok) { o.oldOnly++; } else if (b.ok) o.newOnly++;
    if (!b.ok) bad.push([x.toFixed(4), y.toFixed(4), a.ok, b.loops, b.cells]);
    o.loops += b.loops;
  }
  console.log(seed, name, `試した ${tried} 着いた 旧${o.old} 新${o.neu} 旧だけ${o.oldOnly} 新だけ${o.newOnly} 両方の平均Tick 旧${(o.sOld / o.both).toFixed(0)} 新${(o.sNew / o.both).toFixed(0)} 抜けた ${o.loops}`, JSON.stringify(bad.slice(0, 40)));
}
