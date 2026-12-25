// movement-only replay with the real moveAgent (no metabolism), from the scene's carry start and from sampled points. usage: npx tsx replay.ts <seed>
import * as fs from 'node:fs';
import { activeGeography, bandAt, homeland, isSeaAt, levelOf, nearestAtLevel, useGeography, geoIndex } from '../../src/models/Geography';
import { deathInfoOf } from '../../src/engine/IgnitionFunnel';
import { placeMapsOf, SHUT_E, SHUT_N, SHUT_S, SHUT_W } from '../../src/models/geo/PlaceMaps';
import { GEO_COLS } from '../../src/models/geo/GeoGrid';
import { spaceHash } from '../../src/models/SpaceTypes';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { newEngine, fingerprint } from '../../scripts/timescale/lib';
import { stepBeat, moveOneBeat } from '../../scripts/timescale/clock';
import { planMotion, moveAgent } from '../../src/models/AgentMotion';
import { aimAt } from '../../src/engine/BaseBuilding';
import { isAt } from '../../src/engine/Venues';

const seed = Number(process.argv[2] ?? 1000);
const engine = newEngine(seed);
const state = engine.getState();
useGeography(seed);
const M = state.scale.sizeM;
stepBeat(engine);
const hi = state.agents.find((a) => a.species === 'highlander')!;
const ab = state.agents.find((a) => a.species === 'abyssal')!;
const st = state.space.stores;
const h = homeland();
let base = { x: h.x + 0.5, y: h.y + 0.5 };
let bestD = Infinity;
for (let i = 0; i < 4000; i++) {
  const p = { x: h.x + spaceHash(seed, 2 * i), y: h.y + spaceHash(seed, 2 * i + 1) };
  if (bandAt(p.x, p.y) !== 4 || isSeaAt(p.x, p.y) || levelOf(p) > 0.62) continue;
  const q = nearestAtLevel(p.x, p.y, 0.88);
  const d = Math.hypot(q.x - p.x, q.y - p.y);
  if (d < bestD) { bestD = d; base = p; }
}
const prep = (a: WorldAgent, partner: WorldAgent): void => {
  Object.assign(a, { x: base.x, y: base.y, vx: 0, vy: 0, partnerId: partner.id, bondX: base.x, bondY: base.y, bondSet: true, energy: 90, satiety: 90, noise: 0, etherealness: 0, saltLevel: 0, genesis: 'climbed', isRebel: false, job: null, task: null, forage: null, homeward: null, cycleState: 'home', ridgeReturnStart: -1, basePlan: null, dwelling: null, cooldown: 99999, gestationTimer: 0 });
  a.age = Math.floor(a.maxAge * 0.4);
  for (const k of Object.keys(a.larder.food)) (a.larder.food as Record<string, number>)[k] = 0;
};
prep(hi, ab);
prep(ab, hi);
ab.satiety = 25;
const only = (): void => { state.agents = [hi, ab]; state.agentGrid = null; state.threats = []; };
const distB = (x: number, y: number): number => Math.hypot(x - base.x, y - base.y) * M;
let t = 0;

t = 0;
for (; t < 960; t++) { only(); hi.satiety = Math.max(hi.satiety, 80); stepBeat(engine); if (ab.storeHaul && ab.forage?.hauled) break; }
const lines: string[] = [`seed ${seed}: carry starts beat ${t}, motion rel=${ab.motion?.rel} cos=${ab.motion?.cos.toFixed(3)} v=(${ab.vx.toExponential(2)},${ab.vy.toExponential(2)}) detour=${ab.detour ? 'yes' : 'no'} amber=${ab.spatial.amber} load=${ab.storeHaul!.units.toFixed(3)}`];
only(); state.agents = [ab]; state.agentGrid = null;
const snap = { x: ab.x, y: ab.y, vx: ab.vx, vy: ab.vy, energy: ab.energy, detour: ab.detour ? { ...ab.detour } : null };
type P = { x: number; y: number };
function replay(from: typeof snap, to: P, maxBeats: number, tickJudge: boolean) {
  Object.assign(ab, { x: from.x, y: from.y, vx: from.vx, vy: from.vy, detour: from.detour ? { ...from.detour } : null });
  let walked = 0, minD = Infinity, within = 0;
  const trail: number[] = [];
  for (let beat = 0; beat < maxBeats; beat++) {
    ab.energy = from.energy;
    if (isAt(state, ab, to)) return { arrived: true, beats: beat, walked, minD, within, trail };
    const tgt = aimAt(ab, to, false);
    planMotion(ab, tgt, { rel: 1, ux: (tgt.x - ab.x), uy: (tgt.y - ab.y), leave: false } as never, null, null);
    ab.motion!.cos = 1; ab.motion!.sin = 0; ab.motion!.rel = 1;
    for (let k = 0; k < 360; k++) {
      const px = ab.x, py = ab.y;
      moveAgent(ab, state, 1 / 360, false);
      walked += Math.hypot(ab.x - px, ab.y - py) * M;
      const d = Math.hypot(ab.x - to.x, ab.y - to.y) * M;
      if (d < minD) minD = d;
      if (d <= 60) { within++; if (tickJudge) return { arrived: true, beats: beat, walked, minD, within, trail }; }
    }
    if (beat < 30) trail.push(Math.round(Math.hypot(ab.x - to.x, ab.y - to.y) * M));
  }
  return { arrived: false, beats: maxBeats, walked, minD, within, trail };
}
const a = replay(snap, base, 2000, false), b = replay(snap, base, 2000, true);
lines.push(`from carry start, beat-judged arrival (as carryToStore): arrived=${a.arrived} beats=${a.beats} walked=${a.walked.toFixed(0)}m minDist=${a.minD.toFixed(0)}m ticksWithin60=${a.within}; distance at beat ends ${a.trail.join(',')}`);
lines.push(`from carry start, arrival judged every tick (counterfactual): arrived=${b.arrived} beats=${b.beats} walked=${b.walked.toFixed(0)}m`);
const rf = new URL(`./reach_${seed}_rows.json`, import.meta.url);
if (fs.existsSync(rf)) {
  const rows = JSON.parse(fs.readFileSync(rf, 'utf8')) as { p: P; q: P; reach: boolean; straight: number; m: number }[];
  const res = rows.map((r) => ({ r, w: replay({ ...snap, x: r.q.x, y: r.q.y, vx: 0, vy: 0, detour: null }, r.p, 200, false) }));
  const ok = res.filter((x) => x.w.arrived), ng = res.filter((x) => !x.w.arrived);
  const q = (l: number[], f: number) => (l.length ? l.slice().sort((u, v) => u - v)[Math.min(l.length - 1, Math.floor(f * l.length))] : NaN);
  const every = ng.filter((x) => replay({ ...snap, x: x.r.q.x, y: x.r.q.y, vx: 0, vy: 0, detour: null }, x.r.p, 200, true).arrived).length;
  lines.push(`SAMPLE (real moveAgent, <=200 beats): arrived ${ok.length}/${res.length}; walked m p50=${q(ok.map((x) => x.w.walked), 0.5).toFixed(0)} p90=${q(ok.map((x) => x.w.walked), 0.9).toFixed(0)} max=${q(ok.map((x) => x.w.walked), 1).toFixed(0)}; beats p50=${q(ok.map((x) => x.w.beats), 0.5)} p90=${q(ok.map((x) => x.w.beats), 0.9)}; arrived within 10 beats=${ok.filter((x) => x.w.beats <= 10).length}`);
  lines.push(`SAMPLE failures ${ng.length}: passed within 60 m mid-beat=${ng.filter((x) => x.w.minD <= 60).length}; would arrive with per-tick arrival judgement=${every}; minDist p50=${q(ng.map((x) => x.w.minD), 0.5).toFixed(0)}m`);
}
fs.writeFileSync(new URL(`./replay_${seed}.txt`, import.meta.url), lines.join('\n') + '\n');
console.log(lines.join('\n'));
