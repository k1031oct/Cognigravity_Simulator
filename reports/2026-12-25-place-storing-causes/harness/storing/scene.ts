// 強制した場面（scripts/fields/placeStoreCheck.ts の S1）を、拠点を変えて繰り返せる形にしたもの（測定のみ）
import { bandAt, homeland, isSeaAt, levelOf, nearestAtLevel, useGeography, geoIndex } from '../../src/models/Geography';
import { placeMapsOf } from '../../src/models/geo/PlaceMaps';
import { activeGeography } from '../../src/models/Geography';
import { spaceHash } from '../../src/models/SpaceTypes';
import type { WorldAgent } from '../../src/models/WorldAgent';
import type { SimulationWorldState } from '../../src/models/WorldState';
import { newEngine } from '../timescale/lib';
import { stepBeat } from '../timescale/clock';
import { foodHeld } from '../../src/engine/Trade';
import { isAt } from '../../src/engine/Venues';
import { carryToStore } from '../../src/engine/PlaceStoring';
import { rebuild } from './barriers_cf';

export interface Base { x: number; y: number; d: number; q: { x: number; y: number } }
/** placeStoreCheck と同じ条件の候補を、海の食べる段までの直線が短い順に（先頭が placeStoreCheck の拠点） */
export function candidates(seed: number): Base[] {
  useGeography(seed);
  const h = homeland();
  const out: (Base & { i: number })[] = [];
  for (let i = 0; i < 4000; i++) {
    const p = { x: h.x + spaceHash(seed, 2 * i), y: h.y + spaceHash(seed, 2 * i + 1) };
    if (bandAt(p.x, p.y) !== 4 || isSeaAt(p.x, p.y) || levelOf(p) > 0.62) continue;
    const q = nearestAtLevel(p.x, p.y, 0.88);
    out.push({ ...p, q, d: Math.hypot(q.x - p.x, q.y - p.y), i });
  }
  return out.sort((a, b) => a.d - b.d || a.i - b.i);
}

export interface Opts { beats?: number; trace?: boolean; openBarriers?: boolean; barriers?: 'same' | 'nowall' | 'nostep' | 'none'; tickArrive?: boolean; noPull?: boolean }

export function runScene(seed: number, base: { x: number; y: number }, opts: Opts = {}) {
  const engine = newEngine(seed);
  const state = engine.getState();
  useGeography(seed);
  const M = state.scale.sizeM;
  stepBeat(engine);
  const changed = opts.barriers ? rebuild(opts.barriers) : 0;
  const hi = state.agents.find((a) => a.species === 'highlander')!;
  const ab = state.agents.find((a) => a.species === 'abyssal')!;
  const prep = (a: WorldAgent, partner: WorldAgent): void => {
    Object.assign(a, { x: base.x, y: base.y, vx: 0, vy: 0, partnerId: partner.id, bondX: base.x, bondY: base.y, bondSet: true, energy: 90, satiety: 90, noise: 0, etherealness: 0, saltLevel: 0, genesis: 'climbed', isRebel: false, job: null, task: null, forage: null, homeward: null, cycleState: 'home', ridgeReturnStart: -1, basePlan: null, dwelling: null, cooldown: 99999, gestationTimer: 0 });
    a.age = Math.floor(a.maxAge * 0.4);
    for (const k of Object.keys(a.larder.food)) (a.larder.food as Record<string, number>)[k] = 0;
  };
  prep(hi, ab);
  prep(ab, hi);
  ab.satiety = 25;
  const only = (): void => { state.agents = [hi, ab]; state.agentGrid = null; state.threats = []; };
  const dm = (p: { x: number; y: number }, q: { x: number; y: number }): number => Math.hypot(p.x - q.x, p.y - q.y) * M;

  // 体力・手元の食料・濁りの書き換えを、書いた関数ごとに数える
  const acc: Record<string, number> = {};
  const who = (): string => {
    const l = (new Error().stack ?? '').split('\n');
    const f = l[3] ?? '';
    const m = /at (\S+) .*?([A-Za-z]+\.ts):(\d+)/.exec(f) ?? /at ().*?([A-Za-z]+\.ts):(\d+)/.exec(f);
    return m ? `${m[1]}(${m[2]}:${m[3]})` : f.trim();
  };
  let phase = '前';
  if (opts.trace) {
    const watch = (obj: any, key: string, label: string): void => {
      let v = obj[key];
      Object.defineProperty(obj, key, { get: () => v, set: (n: number) => { if (n !== v) { const k = `${phase}|${label}|${n > v ? '+' : '-'}|${who()}`; acc[k] = (acc[k] ?? 0) + (n - v); } v = n; }, enumerable: true, configurable: true });
    };
    watch(ab, 'energy', '体力');
    for (const k of Object.keys(ab.larder.food)) watch(ab.larder.food, k, '手元');
  }

  const t0 = state.tick;
  const r = {
    forage: -1, reached: -1, fed: -1, gather: -1, haul: -1, put: -1, gone: -1, holdLost: -1,
    haulUnits: 0, haulAt: null as null | { x: number; y: number; d: number }, maxD: 0, maxDHaul: 0, minDHaul: Infinity,
    detourBegun: 0, detourEnd: 0, flips: 0, hauls: 0, cause: '', farD: 0, endD: 0, endEnergy: 0, endHeld: 0, bestPut: 0,
    funeralBeats: 0, carryTicks: 0, carryTicks60: 0, minTick: 1e9, detourAll: 0, carryBeats: 0, carryBeats60: 0, carryDetourAll: 0,
  };
  const beats: any[] = [];
  const events: any[] = [];
  let prevDetour: any = null;
  let prevHand = 0;
  let seen: any = null;


  let lastAlive: any = null;
  for (let t = 0; t < (opts.beats ?? 960) && r.put < 0 && r.gone < 0; t++) {
    only();
    hi.satiety = Math.max(hi.satiety, 80);
    const from = state.tick;
    let tickN = 0;
    while (state.tick === from) {
      engine.step();
      tickN++;
      if (opts.noPull && ab.motion) ab.motion.partner = null;
      if (opts.tickArrive && ab.storeHaul?.full && isAt(state, ab, base)) carryToStore(state, ab, base);
      if (ab.storeHaul?.full) {
        const dd = dm(ab, base);
        r.carryTicks++; if (dd <= 60) r.carryTicks60++;
        r.minTick = Math.min(r.minTick, dd);
      }
      if (ab.detour && ab.detour !== seen) { seen = ab.detour; r.detourAll++; }
      if (!opts.trace) continue;
      const d: any = ab.detour ?? null;
      if (d !== prevDetour) {
        if (prevDetour) { r.detourEnd++; events.push({ t, e: '伝い終わり/替え', d: Math.round(dm(ab, base)), steps: prevDetour.steps }); }
        if (d) { r.detourBegun++; events.push({ t, e: '伝い始め', d: Math.round(dm(ab, base)), hand: d.hand, hitD: Math.round(d.hitD * M), toBase: Math.round(Math.hypot(d.tx - base.x, d.ty - base.y) * M), at: geoIndex(ab.x, ab.y), intent: ab.intent }); }
        prevDetour = d;
        prevHand = d ? d.hand : 0;
      } else if (d && d.hand !== prevHand) { r.flips++; events.push({ t, e: '手の替え', d: Math.round(dm(ab, base)) }); prevHand = d.hand; }
    }
    if (!state.agents.includes(ab)) {
      r.gone = t;
      r.cause = ab.energy <= 0 ? '体力が尽きた' : ab.noise >= 98 ? '濁り' : ab.age >= ab.maxAge ? '寿命' : 'その他';
      break;
    }
    const f: any = ab.forage;
    if (f && r.forage < 0) r.forage = t;
    if (f && f.reached >= 0 && r.reached < 0) r.reached = t;
    if (f && f.fed >= 0 && r.fed < 0) r.fed = t;
    const h: any = ab.storeHaul;
    if (h && r.gather < 0) r.gather = t;
    if (h && h.full && h.units > 0 && r.haul < 0) { r.haul = t; r.haulUnits = h.units; r.haulAt = { x: ab.x, y: ab.y, d: dm(ab, base) }; }
    if (state.space.stores.stats.puts.abyssal > 0) r.put = t;
    const d = dm(ab, base);
    if (h && h.full) { r.carryBeats++; if (d <= 60) r.carryBeats60++; }
    r.maxD = Math.max(r.maxD, d);
    if (r.haul >= 0) { r.maxDHaul = Math.max(r.maxDHaul, d); r.minDHaul = Math.min(r.minDHaul, d); }
    if (r.haul >= 0 && r.holdLost < 0 && foodHeld(ab) <= 0.05 && r.put < 0) r.holdLost = t;
    if (/葬/.test(ab.intent)) r.funeralBeats++;
    lastAlive = { d, energy: ab.energy, held: foodHeld(ab), satiety: ab.satiety, noise: ab.noise, salt: ab.saltLevel };
    if (opts.trace) beats.push({ t, tickN, x: ab.x, y: ab.y, d: Math.round(d), cell: geoIndex(ab.x, ab.y), e: +ab.energy.toFixed(2), sat: +ab.satiety.toFixed(1), noise: +ab.noise.toFixed(1), salt: +ab.saltLevel.toFixed(1), held: +foodHeld(ab).toFixed(3), units: h ? +h.units.toFixed(3) : null, full: h?.full ?? null, detour: ab.detour ? [ab.detour.hand, ab.detour.steps, Math.round(ab.detour.hitD * M), ab.detour.dir] : null, target: ab.motion ? Math.round(dm(ab.motion.target, base)) : null, intent: ab.intent });
    phase = r.haul >= 0 ? '運搬中' : r.gather >= 0 ? '採取' : '前';
  }
  r.hauls = state.space.stores.stats.hauls.abyssal;
  Object.assign(r, { endD: lastAlive?.d, endEnergy: lastAlive?.energy, endHeld: lastAlive?.held });
  if (r.put >= 0) r.bestPut = state.space.stores.stats.put.abyssal;
  return { changed, r, beats, events, acc, last: lastAlive, M, ab, t0 };
}
