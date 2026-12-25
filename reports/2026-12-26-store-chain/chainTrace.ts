// read-only observer on a natural run (same engine.step(1) loop as scripts/fields/naturalRun.ts). usage: npx tsx chainTrace.ts <seed> <days> <out>
// no RNG calls, no state writes; per-tick position is observed only through a value-preserving getter/setter on y. Run at wt/fin (aa8660d).
import * as fs from 'node:fs';
import { bandAt, isSeaAt, levelOf, nearestAtLevel } from '../../src/models/Geography';
import { deathInfoOf } from '../../src/engine/IgnitionFunnel';
import { APPETITE_SATIETY } from '../../src/engine/PopulationCarryingCapacity';
import { AWAY_MIN_ENERGY, HUNGRY_NATIVE } from '../../src/models/NativeSocialLife';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { fingerprint, newEngine } from '../../scripts/timescale/lib';

const seed = Number(process.argv[2] ?? 1001);
const days = Number(process.argv[3] ?? 8);
const outPath = process.argv[4] ?? `chain_${seed}.txt`;
const engine = newEngine(seed);
const s = engine.getState();
const M = s.scale.sizeM;
const series = outPath.replace(/\.txt$/, '') + '_beats.tsv';
fs.writeFileSync(outPath, `seed ${seed} days ${days}  lines: HUNGRY_NATIVE=${HUNGRY_NATIVE} AWAY_MIN_ENERGY=${AWAY_MIN_ENERGY} APPETITE=${APPETITE_SATIETY}  beats/day=240\n`);
fs.writeFileSync(series, 'beat\tab\tpartner\tx\ty\tdistBond_m\tminDistInBeat_m\tenergy\tsat\tfood\tunits\tworked\tfull\tforage(start,reached,fed,hauled)\tdetour(hand,hitD_m)\tintent\n');
const say = (t: string): void => { fs.appendFileSync(outPath, t + '\n'); };
interface Rec {
  a: WorldAgent; partner: number; formed: number; beats: number; hungryBeats: number; tiredBeats: number; maxDist: number; minSat: number; minEn: number; trips: number; fedTrips: number; reachedTrips: number; hauls: number; hauledUnitsZero: number; deposits: number;
  forageStart: number; fState: string; haul: { units: number; full: boolean; carry: boolean; carryStart: number; minBeat: number; minBoundary: number; near91: number } | null; minBeat: number; ended: string | null;
}
const recs = new Map<string, Rec>();
const all: Rec[] = [];
const obs = new WeakSet<WorldAgent>();
const beatMin = new Map<number, number>();
const watch = (a: WorldAgent): void => {
  if (obs.has(a)) return;
  obs.add(a);
  let v = a.y;
  Object.defineProperty(a, 'y', { enumerable: true, configurable: true, get: () => v, set: (n: number) => { v = n; if (a.bondSet) { const d = Math.hypot(a.x - a.bondX, n - a.bondY) * M; if (d < (beatMin.get(a.id) ?? Infinity)) beatMin.set(a.id, d); } } });
};
const food = (a: WorldAgent): number => Object.values(a.larder.food).reduce((p, q) => p + q, 0);
const where = (p: { x: number; y: number }): string => `(${p.x.toFixed(4)},${p.y.toFixed(4)}) band=${bandAt(p.x, p.y)} level=${levelOf(p).toFixed(3)} sea=${isSeaAt(p.x, p.y)}`;
const seaDist = (p: { x: number; y: number }): number => { const q = nearestAtLevel(p.x, p.y, 0.88); return Math.hypot(q.x - p.x, q.y - p.y) * M; };
let prevPuts = 0;
let beats = 0;
const perDay = (day: number): void => {
  const st = s.space.stores.stats;
  say(`== day ${day} end: fp=${fingerprint(s)} abyssal hauls=${st.hauls.abyssal} puts=${st.puts.abyssal} put=${st.put.abyssal.toFixed(3)} rotted=${st.rotted.toFixed(3)} liveStores=${s.space.stores.list.length}`);
  for (const r of recs.values()) say(`   alive pair ab${r.a.id}+${r.partner}: age ${beats - r.formed} beats, sat ${r.a.satiety.toFixed(1)} en ${r.a.energy.toFixed(1)} hungryBeats ${r.hungryBeats} tiredBeats ${r.tiredBeats} trips ${r.trips} reached ${r.reachedTrips} fed ${r.fedTrips} hauls ${r.hauls} deposits ${r.deposits} dist ${(Math.hypot(r.a.x - r.a.bondX, r.a.y - r.a.bondY) * M).toFixed(0)}m intent=${r.a.intent}`);
};
const summary = (r: Rec, why: string): void => {
  r.ended = why;
  say(`PAIR-END ab${r.a.id}+${r.partner} beat ${beats} why=${why} lived=${r.beats} beats; hungry(<${HUNGRY_NATIVE})Beats=${r.hungryBeats} tired(<${AWAY_MIN_ENERGY})Beats=${r.tiredBeats} minSat=${r.minSat.toFixed(1)} minEn=${r.minEn.toFixed(1)} maxDistFromBond=${r.maxDist.toFixed(0)}m trips=${r.trips} reached=${r.reachedTrips} fed=${r.fedTrips} hauls=${r.hauls} emptyHauls=${r.hauledUnitsZero} deposits=${r.deposits}`);
};
function observe(): void {
  beats++;
  const byId = new Map(s.agents.map((a) => [a.id, a]));
  for (const a of s.agents) {
    if (a.species !== 'abyssal') continue;
    const key = String(a.id);
    let r = recs.get(key);
    if (r && a.partnerId !== r.partner) {
      summary(r, `partner changed to ${a.partnerId}; old partner ${byId.has(r.partner) ? 'alive' : 'gone'}`);
      recs.delete(key); r = undefined;
    }
    if (a.partnerId === null) continue;
    if (!r) {
      watch(a);
      const o = byId.get(a.partnerId);
      r = { a, partner: a.partnerId, formed: beats, beats: 0, hungryBeats: 0, tiredBeats: 0, maxDist: 0, minSat: 100, minEn: 100, trips: 0, fedTrips: 0, reachedTrips: 0, hauls: 0, hauledUnitsZero: 0, deposits: 0, forageStart: -1, fState: '', haul: null, minBeat: Infinity, ended: null };
      recs.set(key, r); all.push(r);
      say(`PAIR ab${a.id}+${a.partnerId}(${o?.species}) formed beat ${beats} tick ${s.tick} day ${(beats / 240 + 1).toFixed(2)} at ${where(a)} bondSet=${a.bondSet} bond=${where({ x: a.bondX, y: a.bondY })} seaDist=${seaDist({ x: a.bondX, y: a.bondY }).toFixed(0)}m sat=${a.satiety.toFixed(1)} en=${a.energy.toFixed(1)} ageRatio=${(a.age / a.maxAge).toFixed(2)} gest=${a.gestationTimer} forage=${a.forage ? JSON.stringify(a.forage) : 'null'}`);
    }
    r.beats++;
    const dist = Math.hypot(a.x - a.bondX, a.y - a.bondY) * M;
    const bm = beatMin.get(a.id) ?? dist;
    r.maxDist = Math.max(r.maxDist, dist);
    r.minSat = Math.min(r.minSat, a.satiety); r.minEn = Math.min(r.minEn, a.energy);
    if (a.satiety < HUNGRY_NATIVE) r.hungryBeats++;
    if (a.energy < AWAY_MIN_ENERGY) r.tiredBeats++;
    const f = a.forage as { start: number; reached: number; fed: number; ate: number; hauled?: boolean; energyLine: boolean } | null;
    const tag = `beat ${beats} ab${a.id}`;
    if (f && f.start !== r.forageStart) { r.forageStart = f.start; r.trips++; r.fState = ''; say(`${tag} TRIP start (sat ${a.satiety.toFixed(1)} en ${a.energy.toFixed(1)} energyLine=${f.energyLine}) dist=${dist.toFixed(0)}m at ${where(a)}`); }
    const fs2 = f ? `${f.reached >= 0}|${f.fed >= 0}|${!!f.hauled}` : 'none';
    if (fs2 !== r.fState) {
      const [re0, fe0] = r.fState.split('|');
      if (f && f.reached >= 0 && re0 !== 'true') { r.reachedTrips++; say(`${tag} TRIP reached feed depth, dist=${dist.toFixed(0)}m sat ${a.satiety.toFixed(1)} en ${a.energy.toFixed(1)}`); }
      if (f && f.fed >= 0 && fe0 !== 'true') { r.fedTrips++; say(`${tag} TRIP fed (sat ${a.satiety.toFixed(1)} en ${a.energy.toFixed(1)}) ate=${f.ate.toFixed(2)} hauled=${!!f.hauled} dist=${dist.toFixed(0)}m trapped=${!!a.spatial.trapped}`); }
      if (!f && r.fState !== '' && r.fState !== 'none') say(`${tag} TRIP end (forage=null) dist=${dist.toFixed(0)}m sat ${a.satiety.toFixed(1)} en ${a.energy.toFixed(1)}`);
      r.fState = fs2;
    }
    const h = a.storeHaul;
    const puts = s.space.stores.stats.puts.abyssal;
    if (h && !r.haul) { r.haul = { units: 0, full: false, carry: false, carryStart: -1, minBeat: Infinity, minBoundary: Infinity, near91: 0 }; say(`${tag} HAUL gather begins dist=${dist.toFixed(0)}m food=${food(a).toFixed(3)} units=${h.units.toFixed(3)}`); }
    if (r.haul) {
      if (h) {
        r.haul.units = h.units;
        if (h.full && !r.haul.full) {
          r.haul.full = true;
          if (h.units > 0) { r.hauls++; r.haul.carry = true; r.haul.carryStart = beats; say(`${tag} HAUL carry begins units=${h.units.toFixed(3)} worked=${h.worked} food=${food(a).toFixed(3)} dist=${dist.toFixed(0)}m sat ${a.satiety.toFixed(1)} en ${a.energy.toFixed(1)} at ${where(a)}`); }
          else { r.hauledUnitsZero++; say(`${tag} HAUL empty (units 0, worked ${h.worked}) dist=${dist.toFixed(0)}m`); }
        }
        if (r.haul.carry && beats > r.haul.carryStart) { r.haul.minBeat = Math.min(r.haul.minBeat, bm); r.haul.minBoundary = Math.min(r.haul.minBoundary, dist); if (dist <= 91.5) r.haul.near91++; }
      } else {
        const dep = puts > prevPuts && a.storeNote !== null && s.tick - a.storeNote.tick <= 1;
        if (dep) r.deposits++;
        const why = dep ? 'deposited' : a.forage === null && a.partnerId === null ? 'partner lost' : food(a) <= 0.05 ? 'food in hand <= 0.05' : r.haul.units <= 0 ? 'empty haul' : `other (food ${food(a).toFixed(3)})`;
        say(`${tag} HAUL end: ${why}; units=${r.haul.units.toFixed(3)} food=${food(a).toFixed(3)} dist=${dist.toFixed(0)}m carriedBeats=${r.haul.carryStart >= 0 ? beats - r.haul.carryStart : 0} minDistAtBeatEnds=${r.haul.minBoundary.toFixed(0)}m minDistWithinBeats=${r.haul.minBeat.toFixed(0)}m beatEndsWithin91m=${r.haul.near91}`);
        r.haul = null;
      }
    }
    const d = a.detour;
    fs.appendFileSync(series, [beats, a.id, a.partnerId, a.x.toFixed(5), a.y.toFixed(5), dist.toFixed(0), bm.toFixed(0), a.energy.toFixed(1), a.satiety.toFixed(1), food(a).toFixed(3), h ? h.units.toFixed(3) : '-', h ? h.worked : '-', h ? h.full : '-', f ? `${f.start},${f.reached},${f.fed},${!!f.hauled}` : '-', d ? `${d.hand},${(d.hitD * M).toFixed(0)}` : '-', a.intent].join('\t') + '\n');
  }
  for (const [key, r] of recs) {
    if (byId.get(r.a.id) !== r.a) {
      summary(r, `sea-person removed: ${JSON.stringify(deathInfoOf(s, r.a))} haulActive=${!!r.a.storeHaul}`);
      recs.delete(key);
    }
  }
  prevPuts = s.space.stores.stats.puts.abyssal;
  beatMin.clear();
}
// abyssals are watched from their first beat so that pair-formation does not change what is observed
for (let day = 1; day <= days; day++) {
  for (let t = 0; t < 86400; t++) {
    const beat = s.tick;
    engine.step(1);
    if (s.tick !== beat) observe();
  }
  perDay(day);
}
say('FINAL');
for (const r of recs.values()) summary(r, 'run ended with pair alive');
