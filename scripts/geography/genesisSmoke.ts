/**
 * 第1段（スモーク）。使い方：tsx scripts/geography/genesisSmoke.ts <シード> <Tick 数>
 * 創世の配置の偏り（始まりの土地の縁にいる数・占める升の数）と、終わりに土地の外にいる数、指紋、Tick/秒
 */
import { countOf, fingerprint, newEngine } from '../timescale/lib';
import { GEO_PER_X, GEO_PER_Y, homeland } from '../../src/models/Geography';
import { coarseIndex } from '../../src/models/SpaceTypes';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const ticks = Number(process.argv[3] ?? 86400);
const engine = newEngine(seed);
const state = engine.getState();
const h = { ...homeland() };
const M = state.scale.sizeM;
const report = (when: string): void => {
  for (const s of ['highlander', 'abyssal'] as const) {
    const list = state.agents.filter((a) => a.species === s);
    const count = (f: (x: number, y: number) => boolean): number => list.filter((a) => f(a.x - h.x, a.y - h.y)).length;
    // 縁：始まりの土地の内側の升1つ分（約32×21 m）
    const ex = 1 / GEO_PER_X + 1e-9;
    const ey = 1 / GEO_PER_Y + 1e-9;
    const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x <= 1 && y <= 1;
    const cells = new Map<number, number>();
    for (const a of list) cells.set(coarseIndex(a.x, a.y), (cells.get(coarseIndex(a.x, a.y)) ?? 0) + 1);
    const d = list.map((a) => Math.hypot(a.x - h.x - 0.5, a.y - h.y - 0.5) * M).sort((p, q) => p - q);
    console.log(JSON.stringify({
      when, seed, species: s, n: list.length, outside: list.length - count(inside),
      northEdge: count((x, y) => inside(x, y) && y < ey), southEdge: count((x, y) => inside(x, y) && y > 1 - ey),
      westEdge: count((x, y) => inside(x, y) && x < ex), eastEdge: count((x, y) => inside(x, y) && x > 1 - ex),
      coarseCells: cells.size, crowded: Math.max(...cells.values()), medianM: Math.round(d[d.length >> 1]), maxM: Math.round(d[d.length - 1]),
    }));
  }
};
report('創世');
const t0 = performance.now();
for (let t = 0; t < ticks; t++) engine.step(1);
const sec = (performance.now() - t0) / 1000;
if (ticks > 0) report(`${ticks} Tick`);
console.log(JSON.stringify({ seed, ticks, sec: +sec.toFixed(1), ticksPerSec: Math.round(ticks / sec), count: countOf(state), fingerprint: fingerprint(state) }));
