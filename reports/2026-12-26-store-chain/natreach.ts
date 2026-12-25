// for every pair bond place in chain_<seed>.txt and every TRIP start: BFS over `shut` to the nearest feed-band (5,6) cell, and movement-only replay
// (real moveAgent, target = nearestAtLevel(x,y,0.88) re-planned each beat like homeBandAim; feed band judged at beat start like atFeedBand). usage: npx tsx natreach.ts <seed>
import * as fs from 'node:fs';
import { activeGeography, bandAt, nearestAtLevel, useGeography, geoIndex } from '../../src/models/Geography';
import { placeMapsOf, SHUT_E, SHUT_S, SHUT_W, SHUT_N } from '../../src/models/geo/PlaceMaps';
import { GEO_COLS, GEO_ROWS, GEO_PER_X, GEO_PER_Y, CELL_W_M, CELL_H_M } from '../../src/models/geo/GeoGrid';
import { moveAgent, planMotion } from '../../src/models/AgentMotion';
import { newEngine } from '../../scripts/timescale/lib';
import { stepBeat } from '../../scripts/timescale/clock';

const seed = Number(process.argv[2]);
const engine = newEngine(seed);
const state = engine.getState();
useGeography(seed);
stepBeat(engine);
const M = state.scale.sizeM;
const shut = placeMapsOf(activeGeography()).shut;
const ab = state.agents.find((a) => a.species === 'abyssal')!;
state.agents = [ab]; state.agentGrid = null; state.threats = [];
const center = (c: number) => ({ x: (c % GEO_COLS + 0.5) / GEO_PER_X, y: (Math.floor(c / GEO_COLS) + 0.5) / GEO_PER_Y });
function bfs(from: { x: number; y: number }): number {
  const s = geoIndex(from.x, from.y);
  const dist = new Map<number, number>([[s, 0]]);
  const heap: [number, number][] = [[0, s]];
  while (heap.length) {
    let bi = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[bi][0]) bi = i;
    const [d, c] = heap[bi]; heap[bi] = heap[heap.length - 1]; heap.pop();
    if (d > dist.get(c)!) continue;
    const p = center(c);
    if (bandAt(p.x, p.y) >= 5) return d;
    if (d > 5000) break;
    for (const [bit, dc, dr, w] of [[SHUT_E, 1, 0, CELL_W_M], [SHUT_W, -1, 0, CELL_W_M], [SHUT_S, 0, 1, CELL_H_M], [SHUT_N, 0, -1, CELL_H_M]]) {
      const x = (c % GEO_COLS) + dc, y = Math.floor(c / GEO_COLS) + dr;
      if (x < 0 || y < 0 || x >= GEO_COLS || y >= GEO_ROWS || (shut[c] & bit)) continue;
      const j = y * GEO_COLS + x;
      if (d + w < (dist.get(j) ?? Infinity)) { dist.set(j, d + w); heap.push([d + w, j]); }
    }
  }
  return Infinity;
}
const energy = ab.energy;
function replay(from: { x: number; y: number }, maxBeats: number) {
  Object.assign(ab, { x: from.x, y: from.y, vx: 0, vy: 0, detour: null });
  let walked = 0, touched = -1;
  const lastCells: number[] = [];
  for (let beat = 0; beat < maxBeats; beat++) {
    ab.energy = energy;
    if (bandAt(ab.x, ab.y) >= 5) return { arrived: true, beats: beat, walked, touched, distinct: 0 };
    const t = nearestAtLevel(ab.x, ab.y, 0.88);
    planMotion(ab, t, { rel: 1, ux: t.x - ab.x, uy: t.y - ab.y, leave: false } as never, null, null);
    ab.motion!.cos = 1; ab.motion!.sin = 0; ab.motion!.rel = 1;
    for (let k = 0; k < 360; k++) {
      const px = ab.x, py = ab.y;
      moveAgent(ab, state, 1 / 360, false);
      walked += Math.hypot(ab.x - px, ab.y - py) * M;
      if (touched < 0 && bandAt(ab.x, ab.y) >= 5) touched = beat;
      if (beat >= maxBeats - 20) lastCells.push(geoIndex(ab.x, ab.y));
    }
  }
  return { arrived: false, beats: maxBeats, walked, touched, distinct: new Set(lastCells).size };
}
const txt = fs.readFileSync(new URL(`./chain_${seed}.txt`, import.meta.url), 'utf8');
const rows = fs.readFileSync(new URL(`./chain_${seed}_beats.tsv`, import.meta.url), 'utf8').trim().split('\n').slice(1).map((l) => l.split('\t'));
const out: string[] = [];
for (const m of txt.matchAll(/^PAIR ab(\d+)\+\d+.*?bond=\(([\d.]+),([\d.]+)\) band=(\d)/gm)) {
  const p = { x: Number(m[2]), y: Number(m[3]) };
  const r = replay(p, 200);
  out.push(`ab${m[1]} bond band=${m[4]}: walkable path to feed band=${bfs(p).toFixed(0)}m; straight to level0.88=${(Math.hypot(nearestAtLevel(p.x, p.y, 0.88).x - p.x, nearestAtLevel(p.x, p.y, 0.88).y - p.y) * M).toFixed(0)}m; replay from bond: arrived=${r.arrived} beats=${r.beats} walked=${r.walked.toFixed(0)}m firstTouchBeat=${r.touched}${r.arrived ? '' : ` cellsInLast20Beats=${r.distinct}`}`);
}
for (const m of txt.matchAll(/^beat (\d+) ab(\d+) TRIP start.*at \(([\d.]+),([\d.]+)\)/gm)) {
  const t0 = Number(m[1]), p = { x: Number(m[3]), y: Number(m[4]) };
  const rs = rows.filter((r) => r[1] === m[2] && Number(r[0]) >= t0 && r[13] !== '-' && r[13].split(',')[0] === rows.find((q) => q[0] === m[1] && q[1] === m[2])![13].split(',')[0]);
  const reachedAt = rs.findIndex((r) => Number(r[13].split(',')[1]) >= 0);
  const out_ = reachedAt < 0 ? rs : rs.slice(0, reachedAt + 1);
  const xs = out_.map((r) => geoIndex(Number(r[3]), Number(r[4])));
  const d = out_.map((r) => Number(r[5]));
  const rp = replay(p, 200);
  out.push(`TRIP ab${m[2]} beat ${t0}: path to feed=${bfs(p).toFixed(0)}m; real outward beats=${out_.length}${reachedAt < 0 ? ' (never reached)' : ''} distinctCellsAtBeatEnds=${new Set(xs).size} distFromBond min/max=${Math.min(...d)}/${Math.max(...d)}m; replay arrived=${rp.arrived} beats=${rp.beats} walked=${rp.walked.toFixed(0)}m${rp.arrived ? '' : ` cellsInLast20Beats=${rp.distinct}`}`);
}
fs.writeFileSync(new URL(`./natreach_${seed}.txt`, import.meta.url), out.join('\n') + '\n');
console.log(out.join('\n'));
