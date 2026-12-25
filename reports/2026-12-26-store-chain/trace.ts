// read-only trace of scripts/fields/placeStoreCheck.ts S1 (same setup). usage: npx tsx trace.ts <seed> [beats=960]
import * as fs from 'node:fs';
import { activeGeography, bandAt, homeland, isSeaAt, levelOf, nearestAtLevel, useGeography, geoIndex } from '../../src/models/Geography';
import { deathInfoOf } from '../../src/engine/IgnitionFunnel';
import { placeMapsOf, SHUT_E, SHUT_N, SHUT_S, SHUT_W } from '../../src/models/geo/PlaceMaps';
import { GEO_COLS } from '../../src/models/geo/GeoGrid';
import { spaceHash } from '../../src/models/SpaceTypes';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { newEngine, fingerprint } from '../../scripts/timescale/lib';
import { stepBeat } from '../../scripts/timescale/clock';

const seed = Number(process.argv[2] ?? 1000);
const beats = Number(process.argv[3] ?? 960);
const plain = process.argv[4] === 'plain'; // no instrumentation (to verify identity)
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
/* ── observers (getter/setter only; no RNG, no state change) ── */
const flow: Record<string, number> = {};
const flowPhase: Record<string, number> = {};
const who = (): string => (new Error().stack ?? '').split('\n').slice(3, 7).map((l) => (l.match(/at (?:Object\.)?([\w.<>]+) /) ?? [])[1]).filter(Boolean).join('<');
let carrying = false;
if (!plain) {
  const food = ab.larder.food as Record<string, number>;
  for (const k of Object.keys(food)) {
    let v = food[k];
    Object.defineProperty(food, k, { enumerable: true, configurable: true, get: () => v, set: (n: number) => {
      if (n !== v) { const key = `${n > v ? '+' : '-'} ${who()}`; flow[key] = (flow[key] ?? 0) + (n - v); if (carrying) flowPhase[key] = (flowPhase[key] ?? 0) + (n - v); }
      v = n;
    } });
  }
}
const cells: { t: number; c: number }[] = [];
let beatMin = Infinity, near60 = 0, near91 = 0, ticksN = 0;
const carryStats = { beats: 0, beatsMinWithin60: 0, ticks: 0, ticksWithin60: 0, ticksWithin91: 0, minD: Infinity };
let detours = 0, handSwitch = 0, detourEnds = 0;
if (!plain) {
  let yv = ab.y;
  Object.defineProperty(ab, 'y', { enumerable: true, configurable: true, get: () => yv, set: (n: number) => { yv = n; const dd = distB(ab.x, n); ticksN++; if (dd < beatMin) beatMin = dd; if (dd <= 60) near60++; if (dd <= 91.5) near91++; const c = geoIndex(ab.x, n); if (cells.length === 0 || cells[cells.length - 1].c !== c) cells.push({ t, c }); } });
  let dv = ab.detour;
  Object.defineProperty(ab, 'detour', { enumerable: true, configurable: true, get: () => dv, set: (n: typeof ab.detour) => {
    if (n && n !== dv) {
      detours++;
      let hv = n.hand; let sv = n.steps;
      Object.defineProperty(n, 'hand', { enumerable: true, configurable: true, get: () => hv, set: (x: 1 | -1) => { if (x !== hv) handSwitch++; hv = x; } });
      void sv;
    } else if (!n && dv) detourEnds++;
    dv = n;
  } });
}
const distPair = (a: WorldAgent, b: WorldAgent): string => (Math.hypot(a.x - b.x, a.y - b.y) * M).toFixed(0);
const foodSum = (): number => Object.values(ab.larder.food).reduce((p, q) => p + q, 0);
const out: string[] = [];
const say = (s: string): void => { out.push(s); };
say(`seed ${seed} base=(${base.x.toFixed(5)},${base.y.toFixed(5)}) sea=${(bestD * M).toFixed(0)}m M=${M} ab.id=${ab.id} dayPace=${state.dayPace}`);
say('t | dist_m | x | y | band | level | tide | energy | sat | noise | food | haul.units/worked/full | forage(start,reached,fed,ate,hauled) | intent | detour(hand,steps,hitD_m) | nDetours/handSw/ends | cycle/homeward | flags');
let put = -1, farthest = 0, gone = -1, haulStart = -1, haulEnd = -1, prevHaul = false;
for (t = 0; t < beats && put < 0; t++) {
  only();
  hi.satiety = Math.max(hi.satiety, 80);
  beatMin = Infinity; near60 = 0; near91 = 0; ticksN = 0;
  stepBeat(engine);
  if (gone < 0) farthest = Math.max(farthest, distB(ab.x, ab.y));
  if (gone < 0 && carrying && !plain) { carryStats.beats++; carryStats.ticks += ticksN; carryStats.ticksWithin60 += near60; carryStats.ticksWithin91 += near91; if (beatMin <= 60) carryStats.beatsMinWithin60++; carryStats.minD = Math.min(carryStats.minD, beatMin); }
  if (st.stats.puts.abyssal > 0) put = t;
  const hl = ab.storeHaul;
  const nowCarry = !!hl && !!ab.forage?.hauled;
  if (nowCarry && haulStart < 0) { haulStart = t; say(`>>> carry begins beat ${t} at ${distB(ab.x, ab.y).toFixed(0)} m, units ${hl!.units.toFixed(3)} food ${foodSum().toFixed(3)} carryStart=(${ab.x.toFixed(5)},${ab.y.toFixed(5)})`); }
  carrying = nowCarry;
  if (haulStart >= 0 && !hl && prevHaul && haulEnd < 0) { haulEnd = t; say(`>>> storeHaul cleared beat ${t} at ${distB(ab.x, ab.y).toFixed(0)} m food ${foodSum().toFixed(3)} puts=${st.stats.puts.abyssal} forage=${ab.forage ? 'active' : 'null'} flows(while carrying)=${JSON.stringify(flowPhase)}`); }
  prevHaul = !!hl;
  const f = ab.forage, d = ab.detour;
  const removed = !state.agents.includes(ab);
  if (removed && gone < 0) {
    say(`AT DEATH detours=${detours} handSwitches=${handSwitch} detourEnds=${detourEnds} farthestAlive=${farthest.toFixed(0)}m cells=${cells.length} flows=${JSON.stringify(flow)} carryStats=${JSON.stringify(carryStats)}`);
    gone = t;
    say(`>>> ab removed from state.agents at beat ${t}: ${JSON.stringify(deathInfoOf(state, ab))} distBase=${distB(ab.x, ab.y).toFixed(0)}m replacedBy=${JSON.stringify(state.agents.map((a) => [a.id, a.species]))} age=${ab.age}/${ab.maxAge} lastThreatHit=${ab.lastThreatHitTick} tick=${state.tick}`);
  }
  if (gone < 0 && (t < 140 ? t % 2 === 0 : true))
    say(`${t} | ${distB(ab.x, ab.y).toFixed(0)} | ${ab.x.toFixed(5)} | ${ab.y.toFixed(5)} | ${bandAt(ab.x, ab.y)} | ${levelOf(ab).toFixed(3)} | ${state.tide?.toFixed?.(2) ?? '-'} | ${ab.energy.toFixed(1)} | ${ab.satiety.toFixed(1)} | ${ab.noise.toFixed(1)} | ${foodSum().toFixed(3)} | ${hl ? `${hl.units.toFixed(3)}/${hl.worked}/${hl.full}` : '-'} | ${f ? `${f.start},${f.reached},${f.fed},${f.ate.toFixed(1)},${!!f.hauled}` : '-'} | ${ab.intent} | ${d ? `${d.hand},${d.steps},${(d.hitD * M).toFixed(0)}` : '-'} | ${detours}/${handSwitch}/${detourEnds} | ${ab.cycleState}/${ab.homeward ? ab.homeward.reason : '-'} | partnerSeen=${ab.motion?.partner ? 1 : 0} partnerDist=${distPair(ab, hi)} partnerToBase=${distB(hi.x, hi.y).toFixed(0)} trapped=${ab.spatial.trapped} sea=${isSeaAt(ab.x, ab.y)} beatMin=${beatMin === Infinity ? '-' : beatMin.toFixed(0)} within60Ticks=${near60} target->base=${ab.motion ? distB(ab.motion.target.x, ab.motion.target.y).toFixed(0) : '-'}`);
}
say(`RESULT put=${put} farthest=${farthest.toFixed(0)}m gone=${gone} load=${state.space.load.kg.store.toFixed(2)}kg haulBeats=${st.stats.haulBeats} stored=${st.stats.put.abyssal.toFixed(3)} detours=${detours} handSwitches=${handSwitch} detourEnds=${detourEnds} fp=${fingerprint(state)} finalAbXY=${ab.x},${ab.y}`);
say(`CARRYSTATS (alive, while carrying) ${JSON.stringify(carryStats)}`);
say(`FLOWS all beats (units; includes after removal) ${JSON.stringify(flow, null, 1)}`);
say(`FLOWS while carrying ${JSON.stringify(flowPhase, null, 1)}`);
// one-way edges on the trajectory
const shut = placeMapsOf(activeGeography()).shut;
const oneWay = (a: number, b: number): boolean => { const d = b - a; const rev = d === 1 ? SHUT_W : d === -1 ? SHUT_E : d === GEO_COLS ? SHUT_N : d === -GEO_COLS ? SHUT_S : 0; return (shut[b] & rev) !== 0; };
let n1 = 0, n1out = 0;
for (let i = 1; i < cells.length; i++) if (oneWay(cells[i - 1].c, cells[i].c)) { n1++; if (haulStart < 0 || cells[i].t <= haulStart) n1out++; }
say(`TRAJ cells=${cells.length} cellsOutward=${cells.filter((c) => c.t <= haulStart).length} oneWayStepsTotal=${n1} outward=${n1out}`);
const tag = plain ? '_plain' : '';
fs.writeFileSync(new URL(`./trace_${seed}${tag}.txt`, import.meta.url), out.join('\n') + '\n');
if (!plain) fs.writeFileSync(new URL(`./traj_${seed}.json`, import.meta.url), JSON.stringify({ seed, base, haulStart, haulEnd, gone, cells }));
console.log(out.filter((l) => l.startsWith('>>>') || l.startsWith('RESULT') || l.startsWith('FLOWS') || l.startsWith('TRAJ') || l.startsWith('AT DEATH') || l.startsWith('CARRY') || l.startsWith('seed')).join('\n'));
