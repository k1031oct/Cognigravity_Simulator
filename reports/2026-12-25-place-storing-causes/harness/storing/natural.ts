// 自然走行（stepParked の exact）で、伴侶のいる海の民ごとに連鎖の段を拍ごとに記録する（読むだけ）
import { writeFileSync } from 'node:fs';
import { newEngine, fingerprint } from '../timescale/lib';
import { belowNativeLines } from '../../src/models/SeaHomeward';
import { useGeography } from '../../src/models/Geography';
import { atSeaFeed } from '../../src/engine/NativeMetabolism';
import { isAt } from '../../src/engine/Venues';
import { foodHeld } from '../../src/engine/Trade';
import { cellInfo, analyze } from './static';
declare const process: { argv: string[] };
const seed = Number(process.argv[2]);
const days = Number(process.argv[3]);
const out = process.argv[4];
const engine = newEngine(seed);
const s = engine.getState();
const M = s.scale.sizeM;
useGeography(seed);
const G = cellInfo(seed);
const dm = (p: any, q: any): number => Math.round(Math.hypot(p.x - q.x, p.y - q.y) * M);
interface Rec {
  id: number; partner: number; partnerSp: string; formed: number; formedDay: number; end: number; endWhy: string;
  bond: any; atForm: any; beats: number; below: number; belowFirst: number; belowNoForage: Record<string, number>; minSat: number; minE: number;
  trips: any[]; detourBeats: number; puts: number; maxDBond: number; lastSeen: any; bondMoved: any[];
}
const open = new Map<number, Rec>();
const all: Rec[] = [];
const curTrip = new Map<number, any>();
let tick = s.tick;
let prevPuts = 0;
const close = (r: Rec, why: string, a: any): void => {
  r.end = s.tick; r.endWhy = why;
  const t = curTrip.get(r.id);
  if (t && !t.end) { t.end = s.tick; t.endWhy = why; }
  curTrip.delete(r.id);
  open.delete(r.id);
};
const t0 = performance.now();
for (let t = 0, day = 1; t < days * 86400; ) {
  const n = engine.stepParked(Math.min(days * 86400 - t, 86400 - (t % 86400))).ticks;
  t += n;
  if (s.tick !== tick) {
    tick = s.tick;
    const byId = new Map<number, any>(s.agents.map((a) => [a.id, a]));
    for (const r of [...open.values()]) {
      const a = byId.get(r.id);
      if (!a) {
        const x = r.ref;
        const why = x.energy <= 0 ? '本人の死（体力が尽きた）' : x.noise >= 98 ? '本人の死（濁り）' : x.age >= x.maxAge ? '本人の死（寿命）' : `本人が消えた（体力 ${x.energy} 濁り ${x.noise}）`;
        close(r, why, null);
      } else if (a.partnerId !== r.partner) {
        const p = byId.get(r.partner);
        close(r, p ? '伴侶でなくなった（相手は生存）' : '伴侶を失った（相手が消えた）', a);
      }
    }
    for (const a of s.agents as any[]) {
      if (a.species !== 'abyssal' || a.partnerId === null) continue;
      let r = open.get(a.id);
      if (!r) {
        const p = byId.get(a.partnerId);
        const bond = { x: a.bondX, y: a.bondY };
        const i = G.info(bond);
        const an = a.bondSet ? analyze(G, bond) : null;
        r = { id: a.id, partner: a.partnerId, partnerSp: p?.species ?? '?', formed: s.tick, formedDay: Math.floor((t - 1) / 86400) + 1, end: -1, endWhy: '', bond,
          atForm: { bondSet: a.bondSet, sat: +a.satiety.toFixed(1), e: +a.energy.toFixed(1), age: +(a.age / a.maxAge).toFixed(2), genesis: a.genesis, cliff: i.cliff, elem: i.elem, elev: i.elev, level: i.level, seaFeedHere: atSeaFeed(a), cycle: a.cycleState, homeward: !!a.homeward, partnerCycle: p?.cycleState, partnerGenesis: p?.genesis, partnerD: p ? dm(a, p) : -1, partnerSeaFeed: p ? atSeaFeed(p) : null, x: +a.x.toFixed(5), y: +a.y.toFixed(5), ...(an ?? {}) },
          beats: 0, below: 0, belowFirst: -1, belowNoForage: {}, minSat: 999, minE: 999, trips: [], detourBeats: 0, puts: 0, maxDBond: 0, lastSeen: null, bondMoved: [] };
        open.set(a.id, r); all.push(r);
      }
      r.beats++;
      if (a.bondSet && (a.bondX !== r.bond.x || a.bondY !== r.bond.y)) { r.bondMoved.push({ tick: s.tick, by: dm(r.bond, { x: a.bondX, y: a.bondY }), ...G.info({ x: a.bondX, y: a.bondY }) }); r.bond = { x: a.bondX, y: a.bondY }; }
      r.minSat = Math.min(r.minSat, +a.satiety.toFixed(1)); r.minE = Math.min(r.minE, +a.energy.toFixed(1));
      if (a.detour) r.detourBeats++;
      const dBond = dm(a, r.bond); r.maxDBond = Math.max(r.maxDBond, dBond);
      const below = belowNativeLines(a);
      if (below) { r.below++; if (r.belowFirst < 0) r.belowFirst = s.tick; if (!a.forage) r.belowNoForage[a.intent] = (r.belowNoForage[a.intent] ?? 0) + 1; }
      const f = a.forage;
      let tr = curTrip.get(a.id);
      r.ref = a;
      if (tr && tr.full >= 0 && tr.put < 0 && tr.holdLost < 0 && !a.storeHaul) {
        if (a.storeNote && a.storeNote.tick >= s.tick - 1) { tr.put = s.tick; tr.putD = dm(a, r.bond); r.puts++; }
        else tr.holdLost = s.tick;
      }
      if (tr && (!f || f.start !== tr.start)) {
        tr.end = s.tick; tr.endWhy = f ? '次の往復' : (tr.fed >= 0 ? '往復を終えた（拠点へ戻った）' : '往復が消えた'); tr.endD = dBond;
        curTrip.delete(a.id); tr = undefined;
      }
      if (f && !tr) {
        tr = { start: f.start, reason: f.energyLine ? '体力の線' : '空腹', dStart: dBond, reached: -1, fed: -1, hauledFlag: -1, gather: -1, full: -1, units: 0, dGather: -1, put: -1, putAmt: 0, held0: -1, holdLost: -1, minDCarry: 1e9, carryBeats: 0, carryDetourBeats: 0, carryIntents: {} as Record<string, number>, maxD: 0, end: -1, endWhy: '', endD: -1, last: null };
        curTrip.set(a.id, tr); r.trips.push(tr);
      }
      if (tr) {
        tr.maxD = Math.max(tr.maxD, dBond);
        if (f && f.reached >= 0 && tr.reached < 0) tr.reached = f.reached;
        if (f && f.fed >= 0 && tr.fed < 0) tr.fed = f.fed;
        if (f?.hauled && tr.hauledFlag < 0) tr.hauledFlag = s.tick;
        const h = a.storeHaul;
        if (h && tr.gather < 0) tr.gather = h.start;
        if (h && h.full && h.units > 0) {
          if (tr.full < 0) { tr.full = s.tick; tr.units = +h.units.toFixed(3); tr.dGather = dBond; tr.held0 = +foodHeld(a).toFixed(3); tr.path = analyze(G, r.bond, { x: a.x, y: a.y }); }
          tr.carryBeats++; tr.minDCarry = Math.min(tr.minDCarry, dBond); if (a.detour) tr.carryDetourBeats++;
          tr.carryIntents[a.intent] = (tr.carryIntents[a.intent] ?? 0) + 1;
        }
        tr.last = { d: dBond, sat: +a.satiety.toFixed(1), e: +a.energy.toFixed(1), intent: a.intent, held: +foodHeld(a).toFixed(3) };
      }
      r.lastSeen = { energy: +a.energy.toFixed(2), noise: +a.noise.toFixed(1), ageR: +(a.age / a.maxAge).toFixed(3), sat: +a.satiety.toFixed(1), d: dBond, intent: a.intent, forage: !!f, detour: !!a.detour };
    }
  }
  if (t % 86400 === 0) {
    const st = s.space.stores.stats;
    console.log(`${t / 86400}日目 ${fingerprint(s)} 組(累計) ${all.length} いま ${open.size} 荷 ${st.hauls.abyssal} 置いた ${st.puts.abyssal} 累計 ${((performance.now() - t0) / 1000).toFixed(0)}秒`);
    writeFileSync(out, JSON.stringify({ seed, day: t / 86400, tick: s.tick, recs: all.map((r: any) => ({ ...r, ref: undefined })) }));
  }
}
