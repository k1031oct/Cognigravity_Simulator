/**
 * 帯域の探し方に依存する行き先の測定（測定のみ。src の判断・値・乱数には触れない）。前後の版のどちらでも動く。
 * 使い方：
 *  tsx scripts/geography/bandUse.ts still <シード>                  拠点の材の採取先・巣の獣の体の置き場・食料帯への距離の分布（世界を進めない）
 *  tsx scripts/geography/bandUse.ts forced <シード> <拍> [組=20]    異種の組と建築地を強制して置き、本物の移動で往復させる（実走の事例ではない）
 *  tsx scripts/geography/bandUse.ts forced <シード> <拍> 20 ridge   同じ。ただし建築地は創世の山の民のいる所（id 順）
 *  tsx scripts/geography/bandUse.ts natural <シード> <日数>         通常の世界。1日ごとに食料帯の滞在率・拠点の往復・占有面積・指紋
 */
import { countOf, fingerprint, newEngine } from '../timescale/lib';
import * as Geo from '../../src/models/Geography';
import { distanceFrom, markWhere } from '../../src/models/geo/GeoGrid';
import { bandDistanceM } from '../../src/engine/IgnitionFunnel';
import { SEA_BANDS, RIDGE_BANDS } from '../../src/engine/NativeMetabolism';
import * as Base from '../../src/engine/BaseBuilding';
import { MC } from '../../src/engine/MateConsentMeter';
import { getSpeciesDefinition } from '../../src/models/EcosystemGrid';
import { TARGET_PUSH_STOP } from '../../src/models/AgentMotion';
import { coarseIndex, COARSE_CELLS } from '../../src/models/SpaceTypes';
import { WORLD_M } from '../../src/data/worldScale';
import { SeededRandom } from '../../src/utils/prng';
import type { BandId } from '../../src/data/biomes';
import type { WorldAgent } from '../../src/models/WorldAgent';

declare const process: { argv: string[] };
const [mode, seedArg, lenArg, pairArg, siteArg] = process.argv.slice(2);
const seed = Number(seedArg);
type P = { x: number; y: number };
const { beginCrossBase, crossBaseMaterial } = Base;
/** 変更前の版の src には aimAt がない（export されていない） */
const aimAt = (Base as unknown as { aimAt?: (a: WorldAgent, to: P, arrived: boolean) => P }).aimAt;
const api = Geo as unknown as { nearestInBands?: (x: number, y: number, b: readonly BandId[]) => P; nearestYInBands?: (x: number, y: number, b: readonly BandId[]) => number };
const find = (x: number, y: number, b: readonly BandId[]): P => (api.nearestInBands ? api.nearestInBands(x, y, b) : { x, y: api.nearestYInBands!(x, y, b) });
const engine = newEngine(seed);
const state = engine.getState();
const M = state.scale.sizeM;
const h = { ...Geo.homeland() };
const g = Geo.activeGeography();
const material = [...new Set(state.ecosystem.species.map((s) => getSpeciesDefinition(s.speciesId)).filter((d) => d.product === crossBaseMaterial()).map((d) => d.band))];
const say = (o: unknown): void => console.log(JSON.stringify(o));
const pct = (v: number[], q: number): number => (v.length ? Math.round([...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(q * v.length))]) : NaN);
const reached = (p: P): boolean => Geo.bandsNear(p.x, p.y).some((b) => material.includes(b));
say({ version: api.nearestInBands ? '四方で最も近い' : '列の中だけ', aim: aimAt ? '少し先を目指す' : '手前で止まる', mode, seed, material });

/** 行き先の分布：距離、方角、異なる行き先の数、土地の外、本当の最短との差 */
function spread(what: string, from: P[], bands: readonly BandId[]): void {
  const field = distanceFrom(markWhere((i) => bands.includes(g.band[i] as BandId)));
  const away = from.filter((p) => !bands.includes(Geo.bandAt(p.x, p.y)));
  const to = away.map((p) => find(p.x, p.y, bands));
  const d = to.map((t, i) => Math.hypot(t.x - away[i].x, t.y - away[i].y) * M);
  const dir = { 北: 0, 東: 0, 南: 0, 西: 0 };
  to.forEach((t, i) => {
    const dx = t.x - away[i].x;
    const dy = t.y - away[i].y;
    dir[Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? '東' : '西') : dy > 0 ? '南' : '北']++;
  });
  say({
    what, bands: bands.join('・'), points: from.length, away: away.length, sameColumn: to.filter((t, i) => t.x === away[i].x).length, dir,
    targets: new Set(to.map((t) => Geo.geoIndex(t.x, t.y))).size, coarse: new Set(to.map((t) => coarseIndex(t.x, t.y))).size,
    outside: to.filter((t) => t.x < h.x || t.y < h.y || t.x >= h.x + 1 || t.y >= h.y + 1).length,
    distM: { median: pct(d, 0.5), p90: pct(d, 0.9), max: pct(d, 1) }, trueNearestM: { median: pct(away.map((p) => field[Geo.geoIndex(p.x, p.y)]), 0.5), max: pct(away.map((p) => field[Geo.geoIndex(p.x, p.y)]), 1) },
  });
}

/** 毎拍の行き先の引き直しを直線の歩みで追う。移動の押す力は行き先の手前 TARGET_PUSH_STOP で止まる（beyond なら建築地の aimAt と同じく少し先を目指す） */
function walkTo(p: P, beyond: boolean): { ok: boolean; goneM: number; leftM: number } {
  let { x, y } = p;
  let gone = 0;
  let left = 0;
  for (let k = 0; k < 20000 && !reached({ x, y }); k++) {
    const t = find(x, y, material);
    const d = Math.hypot(t.x - x, t.y - y);
    left = d * M;
    if (d === 0 || (d <= TARGET_PUSH_STOP && !beyond)) break;
    const s = Math.min(0.002, d);
    x += ((t.x - x) / d) * s;
    y += ((t.y - y) / d) * s;
    gone += s * M;
  }
  return { ok: reached({ x, y }), goneM: gone, leftM: left };
}

/** この版の src の行き先のとおりに歩く直線の試算：src の aimAt があればその目標へ、なければ行き先の点へ。目標まで TARGET_PUSH_STOP 以下なら押す力が止まる（AgentMotion.moveAgent） */
function walkAsSrc(p: P): { ok: boolean; goneM: number; leftM: number } {
  const a = { x: p.x, y: p.y } as WorldAgent;
  let gone = 0;
  let left = 0;
  for (let k = 0; k < 20000 && !reached(a); k++) {
    const to = find(a.x, a.y, material);
    const t = aimAt ? aimAt(a, to, false) : to;
    const d = Math.hypot(t.x - a.x, t.y - a.y);
    left = Math.hypot(to.x - a.x, to.y - a.y) * M;
    if (d <= TARGET_PUSH_STOP) break;
    const s = Math.min(0.002, d);
    a.x += ((t.x - a.x) / d) * s;
    a.y += ((t.y - a.y) / d) * s;
    gone += s * M;
  }
  return { ok: reached(a), goneM: gone, leftM: left };
}

function still(): void {
  const rng = new SeededRandom(seed);
  const land = Array.from({ length: 2000 }, () => ({ x: h.x + rng.next(), y: h.y + rng.next() }));
  const of = (s: string): P[] => state.agents.filter((a) => a.species === s).map((a) => ({ x: a.x, y: a.y }));
  for (const [who, pts] of [['始まりの土地の一様な2000点', land], ['創世の山の民', of('highlander')], ['創世の海の民', of('abyssal')]] as const) {
    spread(`材の採取先／${who}`, pts, material);
    for (const beyond of [false, true, 'src'] as const) {
      const len: number[] = [];
      const stuckM: number[] = [];
      for (const p of pts) {
        if (reached(p)) continue;
        const w = beyond === 'src' ? walkAsSrc(p) : walkTo(p, beyond);
        if (w.ok) len.push(w.goneM);
        else stuckM.push(w.leftM);
      }
      say({
        what: `手の届く所まで歩けるか（直線の試算${beyond === 'src' ? '。この版の src の行き先のとおり' : beyond ? '。手前で止まる時は行き先の少し先を目指すと仮定' : ''}）／${who}`, walk: len.length + stuckM.length, reached: len.length, stuck: stuckM.length,
        walkedM: { median: pct(len, 0.5), p90: pct(len, 0.9), max: pct(len, 1) }, stuckLeftM: { median: pct(stuckM, 0.5), max: pct(stuckM, 1) },
      });
    }
  }
  spread('食料帯／創世の山の民', of('highlander'), RIDGE_BANDS);
  spread('食料帯／創世の海の民', of('abyssal'), SEA_BANDS);
  for (const s of ['highlander', 'abyssal']) {
    const d = state.agents.filter((a) => a.species === s).map((a) => bandDistanceM(state, a));
    say({ what: `測定器の「食料帯までの距離」 ${s}`, zero: d.filter((v) => v === 0).length, n: d.length, median: pct(d, 0.5), max: pct(d, 1) });
  }
  for (const b of [1, 2, 3, 4, 5, 6] as BandId[]) {
    const pts = Array.from({ length: 400 }, (_, i) => Geo.homelandX(0.1 + (0.8 * (i + 0.5)) / 400)).map((x) => ({ x, p: Geo.bandMidPoint(x, b) }));
    say({
      what: `巣で死んだ獣の体の置き場 帯${b}`, n: pts.length, inBand: pts.filter(({ p }) => Geo.bandAt(p.x, p.y) === b).length, moved: pts.filter(({ x, p }) => p.x !== x).length,
      outside: pts.filter(({ p }) => !Geo.inHomeland(p)).length, coarse: new Set(pts.map(({ p }) => coarseIndex(p.x, p.y))).size,
    });
  }
}

const cellKm2 = (WORLD_M / 1000) ** 2 / COARSE_CELLS;
const targetOf = (a: WorldAgent): P | null => (a as unknown as { motion?: { target?: P } | null }).motion?.target ?? null;
interface Trips { start: Map<string, P>; harvest: P[] }
const book: Trips = { start: new Map(), harvest: [] };
const harvested = new Set<string>();
/** 1拍ごと：往路の始まりの行き先と、採った場所 */
function watch(): void {
  for (const a of state.agents) {
    const t = a.basePlan?.trip;
    if (!t) continue;
    const key = `${a.id}:${t.start}`;
    const to = targetOf(a);
    if (t.phase === 'out' && to && !book.start.has(key)) book.start.set(key, { x: to.x - a.x, y: to.y - a.y });
    if (t.harvested >= 0 && !harvested.has(key)) {
      harvested.add(key);
      book.harvest.push({ x: a.x, y: a.y });
    }
  }
}
/** 往路のまま、行き先の手前（押す力が止まる距離の内）にいるのに材に手が届いていない人。次の拍も同じなら延べ拍が増える */
const halted = new Map<string, number>();
function watchHalted(): void {
  for (const a of state.agents) {
    const t = a.basePlan?.trip;
    if (t?.phase !== 'out' || reached(a)) continue;
    const to = find(a.x, a.y, material);
    if (Math.hypot(to.x - a.x, to.y - a.y) <= TARGET_PUSH_STOP + 0.001) halted.set(`${a.id}:${t.start}`, (halted.get(`${a.id}:${t.start}`) ?? 0) + 1);
  }
}
const trips = (): unknown => {
  const c = state.baseBuild.counts;
  const s = [...book.start.values()];
  const start = c['trip:始めた'] ?? 0;
  return {
    sites: state.baseBuild.sites.length, started: start, alreadyInReach: c['trip:始めた時に既に手の届く帯域に材の帯があった（余分な旅なし）'] ?? 0,
    arrived: c['trip:材の帯に着いた'] ?? 0, harvested: book.harvest.length, harvestCoarse: new Set(book.harvest.map((p) => coarseIndex(p.x, p.y))).size,
    haltedTrips: [...halted.values()].filter((n) => n >= 5).length, haltedBeatsMax: Math.max(0, ...halted.values()), outNow: state.agents.filter((a) => a.basePlan?.trip?.phase === 'out').length,
    delivered: c['place:置けた件数'] ?? 0, built: c['建築:完成した拠点'] ?? 0, outTicksMedian: pct(state.baseBuild.samples.outTicks, 0.5),
    sideways: s.filter((p) => Math.abs(p.x) * M > 1).length, seenOut: s.length, violations: Object.entries(c).filter(([k]) => k.startsWith('violation')),
  };
};

if (mode === 'still') still();
else {
  const DAY = 240;
  const beats = mode === 'natural' ? Number(lenArg) * DAY : Number(lenArg);
  if (mode === 'forced') {
    // 山の民と海の民を id 順に組にし、二人を同じ建築地（材に手の届かない帯域3。無ければ帯域1〜2）に置く
    const by = (s: string): WorldAgent[] => state.agents.filter((a) => a.species === s && a.partnerId === null).sort((a, b) => a.id - b.id);
    const hl = by('highlander');
    const ab = by('abyssal');
    const rng = new SeededRandom(seed + 1);
    const ridge = hl.map((a) => ({ x: a.x, y: a.y }));
    let made = 0;
    for (let k = 0; k < (siteArg === 'ridge' ? ridge.length : 20000) && made < Number(pairArg ?? 20); k++) {
      const p = siteArg === 'ridge' ? ridge[k] : { x: h.x + rng.next(), y: h.y + rng.next() };
      if (Geo.bandAt(p.x, p.y) > 3 || reached(p)) continue;
      const [H, A] = [hl[made], ab[made]];
      for (const [a, b] of [[H, A], [A, H]]) {
        Object.assign(a, { x: p.x, y: p.y, vx: 0, vy: 0, partnerId: b.id, energy: 100, satiety: 100, noise: 0, forage: null, homeward: null, bondX: p.x, bondY: p.y, bondSet: true });
      }
      beginCrossBase(state, A, H, p.x, p.y, false);
      made++;
    }
    say({ made, sites: siteArg ?? 'random' });
  }
  const SPECIES = ['highlander', 'abyssal'] as const;
  const food = { highlander: RIDGE_BANDS, abyssal: SEA_BANDS };
  const ever = { highlander: new Set<number>(), abyssal: new Set<number>() };
  const acc = { highlander: [0, 0], abyssal: [0, 0] };
  const t0 = performance.now();
  let errors = 0;
  let last = state.tick;
  for (let b = 1; b <= beats; b++) {
    while (state.tick === last) {
      try {
        engine.step(1);
      } catch (e) {
        if (errors++ < 3) say({ error: String(e) });
        if (errors > 50) throw e;
      }
    }
    last = state.tick;
    watch();
    watchHalted();
    for (const a of state.agents) {
      if (a.species === 'human') continue;
      acc[a.species][0]++;
      if (food[a.species].includes(Geo.bandAt(a.x, a.y))) acc[a.species][1]++;
      ever[a.species].add(coarseIndex(a.x, a.y));
    }
    if (b % DAY === 0 || b === beats) {
      const per = Object.fromEntries(SPECIES.map((s) => {
        const d = state.agents.filter((a) => a.species === s).map((a) => bandDistanceM(state, a));
        return [s, { inFoodPct: +((100 * acc[s][1]) / acc[s][0]).toFixed(1), areaEverKm2: +(ever[s].size * cellKm2).toFixed(1), foodDistMedianM: pct(d.filter((v) => v > 0), 0.5) }];
      }));
      const offers = Object.fromEntries(Object.entries(state.familyMeter.counts).filter(([k]) => k.startsWith(`${MC}申し出:`)).map(([k, v]) => [k.slice(MC.length), v]));
      say({ beat: b, sec: Math.round((performance.now() - t0) / 1000), count: countOf(state), fingerprint: fingerprint(state), errors, wildDeaths: state.wild.deaths, ...per, offers, trips: trips() });
      for (const s of SPECIES) acc[s] = [0, 0];
    }
  }
}
