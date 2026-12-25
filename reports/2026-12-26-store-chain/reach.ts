// static reachability + movement-only virtual walk. usage: npx tsx reach.ts <seed> <nSample>
import * as fs from 'node:fs';
import { activeGeography, bandAt, homeland, isSeaAt, levelOf, nearestAtLevel, useGeography, geoIndex } from '../../src/models/Geography';
import { placeMapsOf, SHUT_E, SHUT_N, SHUT_S, SHUT_W } from '../../src/models/geo/PlaceMaps';
import { GEO_COLS, GEO_ROWS, GEO_PER_X, GEO_PER_Y, CELL_W_M, CELL_H_M } from '../../src/models/geo/GeoGrid';
import { walkTo, beginDetour, followStep, type Detour } from '../../src/engine/space/Barriers';
import { BODY_PUSH, BODY_DAMPING } from '../../src/data/timeScale';
import { spaceHash } from '../../src/models/SpaceTypes';
import { newEngine } from '../../scripts/timescale/lib';

const seed = Number(process.argv[2]);
const nSample = Number(process.argv[3] ?? 200);
const engine = newEngine(seed);
const M = engine.getState().scale.sizeM;
useGeography(seed);
const shut = placeMapsOf(activeGeography()).shut;
const N = GEO_COLS * GEO_ROWS;
const BIT: [number, number, number][] = [[1, 0, SHUT_E], [0, 1, SHUT_S], [-1, 0, SHUT_W], [0, -1, SHUT_N]];
const open = (c: number, dc: number, dr: number): number => {
  const x = (c % GEO_COLS) + dc, y = Math.floor(c / GEO_COLS) + dr;
  if (x < 0 || y < 0 || x >= GEO_COLS || y >= GEO_ROWS) return -1;
  const bit = dc === 1 ? SHUT_E : dc === -1 ? SHUT_W : dr === 1 ? SHUT_S : SHUT_N;
  return (shut[c] & bit) ? -1 : y * GEO_COLS + x;
};
const center = (c: number) => ({ x: (c % GEO_COLS + 0.5) / GEO_PER_X, y: (Math.floor(c / GEO_COLS) + 0.5) / GEO_PER_Y });
/** Dijkstra from start over directed edges (8-neighbour; a diagonal needs both L-shaped moves open) until any cell within 60 m of target (or the target cell). */
const dist = new Float64Array(N);
function path(from: { x: number; y: number }, to: { x: number; y: number }, diag = true): { reach: boolean; m: number; visited: number } {
  dist.fill(Infinity);
  const s = geoIndex(from.x, from.y), tc = geoIndex(to.x, to.y);
  const heapK: number[] = [], heapV: number[] = [];
  const push = (i: number, k: number) => { let p = heapK.length; heapK.push(k); heapV.push(i); while (p > 0) { const q = (p - 1) >> 1; if (heapK[q] <= k) break; heapK[p] = heapK[q]; heapV[p] = heapV[q]; p = q; } heapK[p] = k; heapV[p] = i; };
  const pop = () => { const i = heapV[0], k = heapK[0]; const lk = heapK.pop()!, lv = heapV.pop()!; const n = heapK.length; if (n) { let p = 0; for (;;) { let c = 2 * p + 1; if (c >= n) break; if (c + 1 < n && heapK[c + 1] < heapK[c]) c++; if (heapK[c] >= lk) break; heapK[p] = heapK[c]; heapV[p] = heapV[c]; p = c; } heapK[p] = lk; heapV[p] = lv; } return [i, k]; };
  dist[s] = 0; push(s, 0);
  let visited = 0;
  while (heapK.length) {
    const [i, d] = pop();
    if (d > dist[i]) continue;
    visited++;
    const c = center(i);
    if (i === tc || Math.hypot(c.x - to.x, c.y - to.y) * M <= 60) return { reach: true, m: d, visited };
    const relax = (j: number, w: number) => { if (j >= 0 && d + w < dist[j]) { dist[j] = d + w; push(j, d + w); } };
    const e = open(i, 1, 0), so = open(i, 0, 1), we = open(i, -1, 0), no = open(i, 0, -1);
    relax(e, CELL_W_M); relax(we, CELL_W_M); relax(so, CELL_H_M); relax(no, CELL_H_M);
    if (diag) for (const [a, b, dc, dr] of [[e, so, 1, 1], [e, no, 1, -1], [we, so, -1, 1], [we, no, -1, -1]] as number[][]) {
      if (a >= 0 && b >= 0) { const j1 = open(a, 0, dr), j2 = open(b, dc, 0); if (j1 >= 0 && j1 === j2) relax(j1, Math.hypot(CELL_W_M, CELL_H_M)); }
    }
  }
  return { reach: false, m: Infinity, visited };
}
/** movement only: same per-tick formula as AgentMotion.moveAgent (pace 1, rel 1, no spacing/partner/threat), target re-planned every 360 ticks like carryToStore/aimAt */
function virtualWalk(from: { x: number; y: number }, to: { x: number; y: number }, maxBeats: number, pace = 1, everyTick = false) {
  let x = from.x, y = from.y, vx = 0, vy = 0, detour: Detour | null = null, walked = 0, sw = 0, begun = 0;
  let minD = Infinity, firstNear = -1;
  let target = to;
  for (let beat = 0; beat < maxBeats; beat++) {
    const d0 = Math.hypot(x - to.x, y - to.y);
    if (d0 * M <= 60) return { arrived: true, walked, beats: beat, minD, sw, begun, firstNear };
    target = d0 > 0 && d0 <= 0.015 ? { x: to.x + ((to.x - x) / d0) * 0.015, y: to.y + ((to.y - y) / d0) * 0.015 } : to;
    for (let k = 0; k < 360; k++) {
      const dx = target.x - x, dy = target.y - y, dd = Math.hypot(dx, dy) || 0.001;
      const pushing = dd > 0.015;
      let along: { x: number; y: number } | null = null;
      if (detour && pushing) { const h: number = detour.hand; along = followStep(detour, x, y, target.x, target.y); if (detour.hand !== h) sw++; }
      if (!along) detour = null;
      if (pushing) {
        let ux = dx / dd, uy = dy / dd;
        if (along) { const ad = Math.hypot(along.x - x, along.y - y) || 1e-9; ux = (along.x - x) / ad; uy = (along.y - y) / ad; }
        vx += ux * BODY_PUSH * pace; vy += uy * BODY_PUSH * pace;
      }
      vx *= BODY_DAMPING; vy *= BODY_DAMPING;
      const w = walkTo(x, y, x + vx, y + vy);
      walked += Math.hypot(w.x - x, w.y - y) * M;
      if (w.hit) { vx = w.x - x; vy = w.y - y; if (pushing && !detour) { detour = beginDetour(w.x, w.y, target.x, target.y); begun++; } }
      x = w.x; y = w.y;
      const d = Math.hypot(x - to.x, y - to.y) * M;
      if (d < minD) minD = d;
      if (d <= 60 && firstNear < 0) firstNear = beat;
      if (everyTick && d <= 60) return { arrived: true, walked, beats: beat, minD, sw, begun, firstNear };
      if (!pushing && Math.hypot(vx, vy) < 1e-7) break;
    }
  }
  return { arrived: false, walked, beats: maxBeats, minD, sw, begun, firstNear };
}
const h = homeland();
const pts: { p: { x: number; y: number }; q: { x: number; y: number }; d: number }[] = [];
let tried = 0;
for (let i = 0; pts.length < nSample && i < 200000; i++) {
  const p = { x: h.x + spaceHash(seed, 2 * i), y: h.y + spaceHash(seed, 2 * i + 1) };
  if (bandAt(p.x, p.y) !== 4 || isSeaAt(p.x, p.y) || levelOf(p) > 0.62) continue;
  tried++;
  const q = nearestAtLevel(p.x, p.y, 0.88);
  const d = Math.hypot(q.x - p.x, q.y - p.y) * M;
  if (d <= 1000) pts.push({ p, q, d });
}
const out: string[] = [];
let asym = 0;
for (let c = 0; c < N; c++) for (const [dc, dr, bit] of BIT) { const j = open(c, dc, dr); if (j >= 0) { const back = dc === 1 ? SHUT_W : dc === -1 ? SHUT_E : dr === 1 ? SHUT_N : SHUT_S; if (shut[j] & back) asym++; } void bit; }
out.push(`seed ${seed} M=${M} cell=${CELL_W_M.toFixed(1)}x${CELL_H_M.toFixed(1)}m one-way directed edges in whole map=${asym}; sample: ${pts.length} points (band4 land level<=0.62 in homeland, sea dist<=1000m; ${tried} candidates tried)`);
// scene cases
if (fs.existsSync(new URL(`./traj_${seed}.json`, import.meta.url))) {
  const tr = JSON.parse(fs.readFileSync(new URL(`./traj_${seed}.json`, import.meta.url), 'utf8'));
  const txt = fs.readFileSync(new URL(`./trace_${seed}.txt`, import.meta.url), 'utf8');
  const m = txt.match(/carryStart=\(([\d.]+),([\d.]+)\)/)!;
  const cs = { x: Number(m[1]), y: Number(m[2]) };
  for (const [name, from] of [['actual carry start', cs], ['nearestAtLevel(base,0.88)', nearestAtLevel(tr.base.x, tr.base.y, 0.88)]] as const) {
    const straight = Math.hypot(from.x - tr.base.x, from.y - tr.base.y) * M;
    const a = path(from, tr.base), a4 = path(from, tr.base, false), back = path(tr.base, from);
    const w = virtualWalk(from, tr.base, 2000);
    out.push(`SCENE ${name}: straight=${straight.toFixed(0)}m  directed start->base reach=${a.reach} len8=${a.m.toFixed(0)}m len4=${a4.m.toFixed(0)}m ratio8=${(a.m / straight).toFixed(2)} (cells visited ${a.visited}); base->start reach=${back.reach} len8=${back.m.toFixed(0)}m; virtual walk arrived=${w.arrived} beats=${w.beats} walked=${w.walked.toFixed(0)}m minDist=${w.minD.toFixed(0)}m firstWithin60Beat=${w.firstNear} detoursBegun=${w.begun} handSwitches=${w.sw}`);
  }
  // base neighbourhood: open-out count and passable edges
  const bc = geoIndex(tr.base.x, tr.base.y);
  out.push(`SCENE base cell ${bc} shut=${shut[bc]} level=${levelOf(tr.base).toFixed(3)} band=${bandAt(tr.base.x, tr.base.y)}`);
}
const rows: { reach: boolean; ratio: number; arrived: boolean; walked: number; minD: number; straight: number; m: number }[] = [];
for (const { p, q, d } of pts) {
  const a = path(q, p);
  const w = virtualWalk(q, p, 200);
  rows.push({ reach: a.reach, ratio: a.m / Math.max(d, 1), m: a.m, arrived: w.arrived, walked: w.walked, minD: w.minD, straight: d });
}
if (rows.length) {
  const q = (l: number[], f: number) => l.length ? l.slice().sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(f * l.length))] : NaN;
  const re = rows.filter((r) => r.reach), ar = rows.filter((r) => r.arrived);
  const ratios = re.filter((r) => r.straight > 60).map((r) => r.ratio);
  const bins = [1.1, 1.3, 1.6, 2, 3, 5, Infinity];
  const hist = bins.map((b, i) => `<=${b}:${ratios.filter((v) => v <= b && v > (i ? bins[i - 1] : -1)).length}`).join(' ');
  out.push(`SAMPLE unreachable=${rows.length - re.length}/${rows.length}; straight m median=${q(rows.map((r) => r.straight), .5).toFixed(0)}; path/straight (reachable, straight>60m, n=${ratios.length}) p10=${q(ratios, .1).toFixed(2)} p50=${q(ratios, .5).toFixed(2)} p90=${q(ratios, .9).toFixed(2)} max=${Math.max(...ratios).toFixed(2)} hist ${hist}`);
  out.push(`SAMPLE virtual walk arrives(<=200 beats ≈ 75km)=${ar.length}/${rows.length}; of reachable ${re.filter((r) => r.arrived).length}/${re.length}; arrived walked m p50=${q(ar.map((r) => r.walked), .5).toFixed(0)} p90=${q(ar.map((r) => r.walked), .9).toFixed(0)} max=${q(ar.map((r) => r.walked), 1).toFixed(0)}; walked/path p50=${q(ar.filter((r) => r.reach && r.m > 0).map((r) => r.walked / r.m), .5).toFixed(2)} p90=${q(ar.filter((r) => r.reach && r.m > 0).map((r) => r.walked / r.m), .9).toFixed(2)}`);
  out.push(`SAMPLE arrived within 1km walked=${ar.filter((r) => r.walked <= 1000).length}, 1-3km=${ar.filter((r) => r.walked > 1000 && r.walked <= 3000).length}, >3km=${ar.filter((r) => r.walked > 3000).length}; reachable-but-not-arrived=${re.filter((r) => !r.arrived).length} (their minDist p50=${q(re.filter((r) => !r.arrived).map((r) => r.minD), .5).toFixed(0)}m)`);
}
fs.writeFileSync(new URL(`./reach_${seed}.txt`, import.meta.url), out.join('\n') + '\n');
const sweep: string[] = [];
const paces = [1, 0.95, 0.9, 0.85, 0.8, 0.7, 0.6, 0.5];
if (fs.existsSync(new URL(`./traj_${seed}.json`, import.meta.url))) {
  const tr = JSON.parse(fs.readFileSync(new URL(`./traj_${seed}.json`, import.meta.url), 'utf8'));
  const m = fs.readFileSync(new URL(`./trace_${seed}.txt`, import.meta.url), 'utf8').match(/carryStart=\(([\d.]+),([\d.]+)\)/)!;
  const cs = { x: Number(m[1]), y: Number(m[2]) };
  for (const pc of paces) { const w = virtualWalk(cs, tr.base, 2000, pc), e = virtualWalk(cs, tr.base, 2000, pc, true); sweep.push(`pace ${pc}: beat-judged arrived=${w.arrived} beats=${w.beats} walked=${w.walked.toFixed(0)}m minD=${w.minD.toFixed(0)} sw=${w.sw} | tick-judged arrived=${e.arrived} walked=${e.walked.toFixed(0)}m`); }
}
if (rows.length) {
  const fail = rows.map((r, i) => [r, pts[i]] as const).filter(([r]) => !r.arrived);
  sweep.push(`SAMPLE pace1 failures=${fail.length}: of them passed within 60m mid-beat=${fail.filter(([r]) => r.minD <= 60).length}; with arrival judged every tick, of those failures arrive=${fail.filter(([, x]) => virtualWalk(x.q, x.p, 200, 1, true).arrived).length}`);
  for (const pc of [0.8, 0.6]) sweep.push(`SAMPLE pace ${pc}: beat-judged arrive=${pts.filter((x) => virtualWalk(x.q, x.p, 200, pc).arrived).length}/${pts.length}`);
}
console.log(sweep.join('\n'));
fs.appendFileSync(new URL(`./reach_${seed}.txt`, import.meta.url), sweep.join('\n') + '\n');
if (rows.length) fs.writeFileSync(new URL(`./reach_${seed}_rows.json`, import.meta.url), JSON.stringify(rows.map((r, i) => ({ ...r, p: pts[i].p, q: pts[i].q }))));
console.log(out.join('\n'));
