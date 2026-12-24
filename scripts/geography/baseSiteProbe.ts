/**
 * 拠点の建築地の決め方（これまでの式 old / 地理を読んで選ぶ BaseSiteChoice = new）の前後の測定（測定のみ。src の判断・値は変えない）。
 * 強制して置いた状態・建築地は実走の事例ではない。
 * 使い方：
 *  tsx scripts/geography/baseSiteProbe.ts still <シード> <positions.jsonl> [名]   記録された位置に個体を置き、建築地だけを比べる（世界を進めない）
 *  tsx scripts/geography/baseSiteProbe.ts forced <シード> <拍> <old|new> [組=20]  30拍の通常の世界の後、異種の組を置き、本人の知覚で選んで往復させる
 *  tsx scripts/geography/baseSiteProbe.ts human <シード> <拍> <old|new> [組=20]   人間同士の組。実際の ensureBase を通す。old は変更前の版（git worktree）で走らせる
 *  tsx scripts/geography/baseSiteProbe.ts walk <シード>                          仮想計算（世界を進めない）：一様な点の人間が選ぶ建築地までの距離と、歩く拍の見積もり
 */
import { countOf, fingerprint, newEngine } from '../timescale/lib';
import { stepBeat } from '../timescale/clock';
import * as Geo from '../../src/models/Geography';
import { distanceFrom, markWhere } from '../../src/models/geo/GeoGrid';
import { SEA_BANDS, RIDGE_BANDS } from '../../src/engine/NativeMetabolism';
import { beginCrossBase } from '../../src/engine/BaseBuilding';
import { sightReach } from '../../src/engine/space/Sight';
import { meterOf } from '../../src/engine/EmergenceMeter';
import { getSpeciesDefinition } from '../../src/models/EcosystemGrid';
import { FORCE_REFERENCE_SIDE_M } from '../../src/models/AgentInteraction';
import { coarseIndex } from '../../src/models/SpaceTypes';
import { clampWorld } from '../../src/data/worldScale';
import { BEAT_SECONDS, BODY_DAMPING } from '../../src/data/timeScale';
import { bodySpeed } from '../../src/engine/ReactionMove';
import { bodyPace } from '../../src/engine/space/SpatialMovement';
import { FOOD_DAY_TICKS } from '../../src/data/ecologyAndIndustries';
import { GRADE_MAX } from '../../src/data/terrain';
import { AT_VENUE_M } from '../../src/engine/Venues';
import { SeededRandom } from '../../src/utils/prng';
import type { BandId } from '../../src/data/biomes';
import type { WorldAgent } from '../../src/models/WorldAgent';
import type { SimulationWorldState } from '../../src/models/WorldState';

declare const process: { argv: string[] };
const [mode, seedArg, ...rest] = process.argv.slice(2);
const seed = Number(seedArg);
type P = { x: number; y: number };
type Species = WorldAgent['species'];
type Choose = (state: SimulationWorldState, a: WorldAgent, mid: P, lo: number, hi: number) => P | null;

/** 子の領域（Family.CHILD_DOMAIN）を内へ 0.01 寄せた段（ensureBase が使う値の写し） */
const LO = 0.34 + 0.01;
const HI = 0.6 - 0.01;
const engine = newEngine(seed);
const state = engine.getState();
const M = state.scale.sizeM;
const h = { ...Geo.homeland() };
const g = Geo.activeGeography();
const geo = Geo as unknown as { isWaterAt?: (x: number, y: number) => boolean; slopeAt?: (x: number, y: number) => number };
/** 変更前の版の src には isWaterAt・slopeAt がない（同じ式を地形の欄から読む） */
const isWater = (x: number, y: number): boolean => {
  if (geo.isWaterAt) return geo.isWaterAt(x, y);
  const i = Geo.geoIndex(x, y);
  return g.sea[i] === 1 || g.river[i] === 1 || g.lakeDepth[i] > 0;
};
const slope = (x: number, y: number): number => (geo.slopeAt ? geo.slopeAt(x, y) : g.slope[Geo.geoIndex(x, y)]);
const RAW_BANDS = [...new Set(state.ecosystem.species.map((s) => getSpeciesDefinition(s.speciesId)).filter((d) => d.product === 'rawFood').map((d) => d.band))].sort();
const FEED: Record<Species, readonly BandId[]> = { highlander: RIDGE_BANDS, abyssal: SEA_BANDS, human: RAW_BANDS };
const feedField = new Map<Species, ReturnType<typeof distanceFrom>>();
const caves = state.space.places.filter((p) => p.kind === 'cave');

const say = (o: unknown): void => console.log(JSON.stringify(o));
const q = (v: number[], r: number, digits = 0): number | null =>
  v.length ? +[...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(r * v.length))].toFixed(digits) : null;
const share = (v: boolean[]): number | null => (v.length ? +((100 * v.filter(Boolean).length) / v.length).toFixed(1) : null);
const distM = (a: P, b: P): number => Math.hypot(a.x - b.x, a.y - b.y) * M;

/** これまでの式（使える住まいがない時）：二人のあいだを子の領域の段へ寄せる */
function oldSite(a: P, b: P): P {
  const x = clampWorld((a.x + b.x) / 2, 0.05);
  const y = (a.y + b.y) / 2;
  return Geo.nearestInLevels(x, y, LO, HI);
}

interface Row { dMid: number; dBuilder: number; water: number; cave: number; band34: boolean; feed: number; onWater: boolean; slope: number; near: boolean; domain: boolean }
function rowOf(site: P, mid: P, builder: P, species: Species): Row {
  let field = feedField.get(species);
  if (!field) feedField.set(species, (field = distanceFrom(markWhere((i) => FEED[species].includes(g.band[i] as BandId)))));
  const band = Geo.bandAt(site.x, site.y);
  const L = Geo.levelOf(site);
  return {
    dMid: distM(site, mid), dBuilder: distM(site, builder),
    water: Math.min(Geo.seaDistanceAt(site.x, site.y), Geo.riverDistanceAt(site.x, site.y)),
    cave: Math.min(...caves.map((c) => distM(site, c))),
    band34: band === 3 || band === 4, feed: field[Geo.geoIndex(site.x, site.y)], onWater: isWater(site.x, site.y),
    slope: slope(site.x, site.y), near: distM(site, builder) <= AT_VENUE_M, domain: L >= LO && L <= HI,
  };
}
function summary(rows: Row[]): unknown {
  const c = (k: 'dMid' | 'dBuilder' | 'water' | 'cave' | 'feed' | 'slope'): number[] => rows.map((r) => r[k]);
  return {
    n: rows.length,
    toMidM: [q(c('dMid'), 0.5), q(c('dMid'), 0.9), q(c('dMid'), 1)],
    toBuilderM: [q(c('dBuilder'), 0.5), q(c('dBuilder'), 0.9), q(c('dBuilder'), 1)],
    waterM: [q(c('water'), 0.5), q(c('water'), 0.9)], waterLe100pct: share(rows.map((r) => r.water <= 100)),
    caveMedM: q(c('cave'), 0.5), caveLe300pct: share(rows.map((r) => r.cave <= 300)),
    band34pct: share(rows.map((r) => r.band34)), feedMedM: q(c('feed'), 0.5), onWaterPct: share(rows.map((r) => r.onWater)),
    slopeMed: q(c('slope'), 0.5, 3), within60pct: share(rows.map((r) => r.near)), inDomainPct: share(rows.map((r) => r.domain)),
  };
}

/** 子の領域の段にある、始まりの土地の一様な点（乱数はこの測定だけの流れ） */
function domainPoints(n: number, s: number): P[] {
  const rng = new SeededRandom(s);
  const out: P[] = [];
  while (out.length < n) {
    const p = { x: h.x + rng.next(), y: h.y + rng.next() };
    const L = Geo.levelOf(p);
    if (L >= 0.34 && L <= 0.6) out.push(p);
  }
  return out;
}

const counts = (prefix: string): Record<string, number> => Object.fromEntries(Object.entries(state.familyMeter.counts).filter(([k]) => k.startsWith(prefix)).sort());

async function chooser(): Promise<Choose | null> {
  try {
    const name = '../../src/engine/BaseSiteChoice';
    return ((await import(name)) as { chooseBaseSite: Choose }).chooseBaseSite;
  } catch {
    return null;
  }
}

/* ───────────── still ───────────── */

interface Case { species: Species; builder: P; other: P }
async function still(): Promise<void> {
  const [file, label] = rest;
  const choose = await chooser();
  if (!choose) throw new Error('still は BaseSiteChoice のある版でだけ走る');
  const moduleName = '../../src/engine/BaseSiteChoice';
  const { seenGround } = (await import(moduleName)) as { seenGround?: (state: SimulationWorldState, a: WorldAgent) => P[] };
  const inDomain = domainPoints(2000, seed + 1);
  say({
    gradeMax: GRADE_MAX, domainSlope: { median: q(inDomain.map((p) => slope(p.x, p.y)), 0.5, 3), geGradeMaxPct: share(inDomain.map((p) => slope(p.x, p.y) >= GRADE_MAX)), onWaterPct: share(inDomain.map((p) => isWater(p.x, p.y))) },
  });
  const fsName = 'node:fs';
  const { readFileSync } = (await import(fsName)) as { readFileSync: (p: string, e: string) => string };
  const lines = readFileSync(file, 'utf8').trim().split('\n');
  const rec = (JSON.parse(lines[lines.length - 1]) as { positions: [string, number, number][] }).positions;
  const of = (c: string): P[] => rec.filter((r) => r[0] === c).map((r) => ({ x: r[1], y: r[2] }));
  const hl = of('h');
  const ab = of('a');
  const byId = [...state.agents].sort((a, b) => a.id - b.id);
  const borrow: Record<Species, WorldAgent> = {
    highlander: byId.find((a) => a.species === 'highlander')!,
    abyssal: byId.find((a) => a.species === 'abyssal')!,
    human: byId.filter((a) => a.species === 'highlander')[1],
  };
  Object.assign(borrow.human, { species: 'human', genesis: 'climbed' });
  const k = FORCE_REFERENCE_SIDE_M / M;
  const nearM = 0.085 * k * M;
  say({
    mode, seed, label: label ?? null, file, homeland: h, sizeM: M, nearM: +nearM.toFixed(1), recorded: { highlander: hl.length, abyssal: ab.length, other: rec.length - hl.length - ab.length },
    cavePlaces: caves.length, fieldMistNonZeroCells: state.space.field.mist.filter((v) => v > 0).length, rawFoodBands: RAW_BANDS,
    tongues: Object.fromEntries(Object.entries(borrow).map(([s, a]) => [s, a.tongue])),
    approximations: '世界は進めていない（霧は創世時の場の値）。記憶(spatial.seen)は、今の位置から sightReach で届く洞窟だけを入れる（注意の数・記憶の数の上限は掛けない。住まい・集落・施設・道の記憶は無し）。記録に伴侶はない',
    existingDwellings: '測定不能（記録の位置に住まいの情報がない。創世の世界にもない）',
  });

  const setA: Case[] = [];
  let pairs = 0;
  for (const p of hl) {
    let best: P | null = null;
    for (const o of ab) if (!best || distM(p, o) < distM(p, best)) best = o;
    if (!best || distM(p, best) >= nearM) continue;
    pairs++;
    setA.push({ species: 'highlander', builder: p, other: best }, { species: 'abyssal', builder: best, other: p });
  }
  const setB: Case[] = [
    ...hl.map((p): Case => ({ species: 'highlander', builder: p, other: p })),
    ...ab.map((p): Case => ({ species: 'abyssal', builder: p, other: p })),
  ];
  const land = domainPoints(2000, seed + 1);
  const setC: Case[] = (['highlander', 'abyssal', 'human'] as const).flatMap((species) => land.map((p): Case => ({ species, builder: p, other: p })));

  say({ setA_nearPairs: pairs, highlanders: hl.length });
  for (const [set, cases] of [['A:実際に近い組（両方を建てる側に）', setA], ['B:同じ点の仮の相手（記録の全員）', setB], ['C:子の領域の一様な2000点', setC]] as const) {
    for (const species of ['highlander', 'abyssal', 'human'] as const) {
      const list = cases.filter((c) => c.species === species);
      if (!list.length) continue;
      const a = borrow[species];
      const got: { fell: boolean; oldR: Row; newR: Row; builderInDomain: boolean }[] = [];
      for (const k0 of Object.keys(state.familyMeter.counts)) if (k0.startsWith('建築地:')) delete state.familyMeter.counts[k0];
      let cavesHeld = 0;
      /** 式に落ちた事例の内訳（BaseSiteChoice の候補の絞りを同じ順で見る） */
      const why: Record<string, number> = {};
      for (const c of list) {
        Object.assign(a, { x: c.builder.x, y: c.builder.y, vx: 0, vy: 0 });
        a.spatial.mist = state.space.field.mist[coarseIndex(a.x, a.y)];
        a.spatial.seen.clear();
        for (const p of caves) {
          if (distM(a, p) / M > sightReach(state, a, 'cave', p.x, p.y)) continue;
          const key = 2e8 + p.id;
          a.spatial.seen.set(key, { key, kind: 'cave', x: p.x, y: p.y, tick: state.tick, load: false, clothed: false, unsure: false, wrong: false, bySound: false });
          cavesHeld++;
        }
        const mid = { x: (c.builder.x + c.other.x) / 2, y: (c.builder.y + c.other.y) / 2 };
        const before = oldSite(c.builder, c.other);
        const chosen = choose(state, a, mid, LO, HI);
        if (!chosen) {
          const cand = [...seenGround!(state, a), ...[...a.spatial.seen.values()].map((t) => ({ x: t.x, y: t.y }))];
          const inLv = cand.filter((p) => Geo.levelOf(p) >= LO && Geo.levelOf(p) <= HI);
          const dry = inLv.filter((p) => !isWater(p.x, p.y));
          const flat = dry.filter((p) => slope(p.x, p.y) < GRADE_MAX);
          const reason = !cand.length ? '見える地面も覚えもない' : !inLv.length ? '子の領域の段がない' : !dry.length ? '水の升だけ' : !flat.length ? '勾配がGRADE_MAX以上だけ' : 'その他（世界の縁など）';
          why[reason] = (why[reason] ?? 0) + 1;
        }
        const L = Geo.levelOf(c.builder);
        got.push({ fell: !chosen, oldR: rowOf(before, mid, c.builder, species), newR: rowOf(chosen ?? before, mid, c.builder, species), builderInDomain: L >= LO && L <= HI });
      }
      say({
        set, species, n: got.length, chosen: got.filter((x) => !x.fell).length, fellBack: got.filter((x) => x.fell).length,
        builderInDomainPct: share(got.map((x) => x.builderInDomain)), cavesHeldPerCase: +(cavesHeld / got.length).toFixed(3), fellBackWhy: why, read: counts('建築地:読めた:'),
      });
      for (const [part, sub] of [['全体', got], ['選べた', got.filter((x) => !x.fell)], ['式に落ちた', got.filter((x) => x.fell)]] as const) {
        if (!sub.length) continue;
        say({ set: set[0], species, part, old: summary(sub.map((x) => x.oldR)) });
        say({ set: set[0], species, part, new: summary(sub.map((x) => x.newR)) });
      }
    }
  }
}

/* ───────────── forced ───────────── */

let errors = 0;
function beat(): void {
  try {
    stepBeat(engine);
  } catch (e) {
    if (errors++ < 3) say({ error: String((e as Error).stack ?? e) });
    if (errors > 50) throw e;
  }
}

async function forced(): Promise<void> {
  const beats = Number(rest[0]);
  const rule = rest[1] as 'old' | 'new';
  const want = Number(rest[2] ?? 20);
  if (rule !== 'old' && rule !== 'new') throw new Error('old|new');
  const choose = await chooser();
  if (!choose) throw new Error('forced は BaseSiteChoice のある版でだけ走る');
  for (let i = 0; i < 30; i++) beat();
  say({ mode, seed, beats, rule, warmup: 30, fingerprintAfterWarmup: fingerprint(state), naturalSitesBefore: state.baseBuild.sites.length, rawFoodBands: RAW_BANDS });
  const free = (s: string): WorldAgent[] => state.agents.filter((a) => a.species === s && a.partnerId === null).sort((a, b) => a.id - b.id);
  const hl = free('highlander');
  const ab = free('abyssal');
  const n = Math.min(want, hl.length, ab.length);
  const points = domainPoints(n, seed + 1);
  const place = (a: WorldAgent, p: P): void => {
    Object.assign(a, { x: p.x, y: p.y, vx: 0, vy: 0, energy: 100, satiety: 100, noise: 0, forage: null, homeward: null, bondX: p.x, bondY: p.y, bondSet: true });
  };
  const couples = points.map((p, i) => {
    const [H, A] = [hl[i], ab[i]];
    for (const [a, b] of [[H, A], [A, H]]) {
      place(a, p);
      // 見回しの6拍の間に本物の ensureBase が先に決めないよう、産後の間隔を掛けておく（決定の直前に 0 へ戻す）
      Object.assign(a, { partnerId: b.id, cooldown: 100, gestationTimer: 0 });
      a.spatial.seen.clear();
    }
    const mother = H.sex !== A.sex && A.sex === 'female' ? A : H;
    return { p, H, A, mother, father: mother === H ? A : H };
  });
  for (let i = 0; i < 6; i++) beat();
  const sitesBeforeDecision = state.baseBuild.sites.length;
  const mine: { id: number; fell: boolean; row: Row }[] = [];
  let skipped = 0;
  let drift = 0;
  let cavesHeld = 0;
  let held = 0;
  for (const k0 of Object.keys(state.familyMeter.counts)) if (k0.startsWith('建築地:')) delete state.familyMeter.counts[k0];
  for (const [i, c] of couples.entries()) {
    const alive = state.agents.includes(c.H) && state.agents.includes(c.A) && c.H.partnerId === c.A.id && c.A.partnerId === c.H.id;
    if (!alive) {
      skipped++;
      continue;
    }
    drift = Math.max(drift, distM(c.H, c.p), distM(c.A, c.p));
    for (const a of [c.H, c.A]) {
      place(a, c.p);
      a.cooldown = 0;
    }
    const builder = i % 2 === 0 ? c.mother : c.father;
    cavesHeld += [...builder.spatial.seen.values()].filter((t) => t.kind === 'cave').length;
    held += builder.spatial.seen.size;
    const chosen = choose(state, builder, c.p, LO, HI);
    const site = rule === 'new' && chosen ? chosen : oldSite(c.mother, c.father);
    const row = rowOf(site, c.p, builder, builder.species);
    const id = state.baseBuild.nextSiteId;
    beginCrossBase(state, c.mother, c.father, site.x, site.y, false);
    mine.push({ id, fell: !chosen, row });
  }
  say({
    made: mine.length, skipped, maxDriftDuringLookM: Math.round(drift), sitesMadeNaturallyDuringLook: sitesBeforeDecision, builderSeenPerCase: +(held / mine.length).toFixed(1), builderCavesPerCase: +(cavesHeld / mine.length).toFixed(2),
    newWouldChoose: mine.filter((x) => !x.fell).length, newWouldFallBack: mine.filter((x) => x.fell).length, ruleApplied: rule, read: counts('建築地:読めた:'),
  });
  for (const [part, sub] of [['全体', mine], ['選べた組', mine.filter((x) => !x.fell)], ['式に落ちる組', mine.filter((x) => x.fell)]] as const) {
    if (sub.length) say({ part, rule, sites: summary(sub.map((x) => x.row)) });
  }

  const harvested = new Set<string>();
  const ids = new Set(mine.map((x) => x.id));
  for (let b = 1; b <= beats; b++) {
    beat();
    for (const a of state.agents) {
      const t = a.basePlan?.trip;
      if (t && t.harvested >= 0) harvested.add(`${a.id}:${t.start}`);
    }
    if (b % 20 === 0 || b === beats) {
      const c = state.baseBuild.counts;
      const of = (list: typeof mine): unknown => {
        const s = state.baseBuild.sites.filter((x) => list.some((m) => m.id === x.id));
        return { sites: s.length, trips: s.reduce((t, x) => t + x.trips, 0), delivered: s.reduce((t, x) => t + x.delivered, 0), built: s.filter((x) => x.builtTick >= 0).length, endedUnbuilt: s.filter((x) => x.endTick >= 0 && x.builtTick < 0).length };
      };
      say({
        beat: b, count: countOf(state), errors, fingerprint: fingerprint(state),
        trips: {
          sitesAll: state.baseBuild.sites.length, started: c['trip:始めた'] ?? 0, alreadyInReach: c['trip:始めた時に既に手の届く帯域に材の帯があった（余分な旅なし）'] ?? 0,
          arrived: c['trip:材の帯に着いた'] ?? 0, harvestedTrips: harvested.size, placed: c['place:置けた件数'] ?? 0, built: c['建築:完成した拠点'] ?? 0,
          violations: Object.entries(c).filter(([k]) => k.startsWith('violation')),
        },
        forced: of(mine), forcedChosen: of(mine.filter((x) => !x.fell)), forcedFallback: of(mine.filter((x) => x.fell)),
        otherSites: state.baseBuild.sites.filter((x) => !ids.has(x.id)).length,
      });
    }
  }
}

/* ───────────── human ───────────── */

const isKin = (a: WorldAgent): boolean => !!(a.basePlan as { kin?: boolean } | null)?.kin;

async function human(): Promise<void> {
  const beats = Number(rest[0]);
  const rule = rest[1] as 'old' | 'new';
  const want = Number(rest[2] ?? 20);
  if (rule !== 'old' && rule !== 'new') throw new Error('old|new');
  const has = !!(await chooser());
  if (has !== (rule === 'new')) throw new Error(`版と指定が合わない（BaseSiteChoice ${has ? 'あり' : 'なし'}、指定 ${rule}）`);
  for (let i = 0; i < 5; i++) beat();
  const byId = (s: string): WorldAgent[] => state.agents.filter((a) => a.species === s).sort((a, b) => a.id - b.id);
  const hl = byId('highlander');
  const ab = byId('abyssal');
  const points = domainPoints(want, seed + 1);
  const rng = new SeededRandom(seed + 2);
  /** scripts/emergence/nearPerceivedStructureCheck.ts の prep() の写し（species='human'） */
  const prep = (x: WorldAgent, sex: 'male' | 'female', partner: WorldAgent): void => {
    x.partnerId = partner.id; x.energy = 80; x.satiety = 80; x.noise = 0; x.etherealness = 0; x.saltLevel = 0; x.wealth = 10;
    x.isRebel = false; x.job = null; x.task = null; x.hasWeapon = false; x.species = 'human'; x.independent = true;
    x.genesis = 'climbed';
    x.formerHuman = false; x.awareOf = null; x.cycleState = 'home';
    x.sex = sex; x.cooldown = 0; x.gestationTimer = 0; x.age = Math.floor(x.maxAge * 0.3);
    x.vx = 0; x.vy = 0; x.spatial.mist = 0; x.spatial.seen.clear(); x.homeward = null; x.forage = null;
    (x.spatial as { trapped: unknown }).trapped = null;
  };
  const chosenIds = new Set([...hl.slice(0, want), ...ab.slice(0, want)].map((a) => a.id));
  for (const o of state.agents) if (o.partnerId !== null && chosenIds.has(o.partnerId) && !chosenIds.has(o.id)) o.partnerId = null;
  const couples = points.map((p, i) => {
    const [m, f] = [hl[i], ab[i]];
    const d = (rng.next() * 60) / M;
    const th = rng.next() * 2 * Math.PI;
    prep(m, 'female', f);
    prep(f, 'male', m);
    for (const [a, q0] of [[m, p], [f, { x: p.x + d * Math.cos(th), y: p.y + d * Math.sin(th) }]] as const) {
      Object.assign(a, { x: q0.x, y: q0.y, homeX: q0.x, homeY: q0.y, bondX: p.x, bondY: p.y, bondSet: true, dwelling: null });
    }
    return { m, f, first: -1, row: null as Row | null, site: null as P | null };
  });
  const start = state.tick;
  const built0 = state.family.basesBuilt;
  const failed0 = state.family.baseBuildFailed;
  say({ mode, seed, beats, rule, couples: couples.length, motherFertile: couples.filter((c) => c.m.isFertile).length, fingerprintAtStart: fingerprint(state), basesBuiltBeforeStart: built0 });
  for (let b = 1; b <= beats; b++) {
    const prev = couples.map((c) => ({ m: { x: c.m.x, y: c.m.y }, f: { x: c.f.x, y: c.f.y } }));
    beat();
    for (const [i, c] of couples.entries()) {
      const d = c.m.dwelling;
      if (c.first >= 0 || !d || d !== c.f.dwelling || d.builtTick <= start) continue;
      c.first = b;
      c.site = { x: d.x, y: d.y };
      const mid = { x: (prev[i].m.x + prev[i].f.x) / 2, y: (prev[i].m.y + prev[i].f.y) / 2 };
      // 建てた側は分からないので、建てた人への距離の代わりに母の拍の前の位置を使う
      c.row = rowOf(c.site, mid, prev[i].m, 'human');
    }
    if (b % 60 === 0 || b === beats) {
      const done = couples.filter((c) => c.row);
      const causal = meterOf(state).causal;
      const alive = couples.filter((c) => state.agents.includes(c.m) && state.agents.includes(c.f));
      say({
        beat: b, errors, fingerprint: fingerprint(state), count: countOf(state), couplesAlive: alive.length, stillPartners: alive.filter((c) => c.m.partnerId === c.f.id).length,
        couplesWithBase: done.length, basesBuilt: state.family.basesBuilt - built0, baseBuildFailed: state.family.baseBuildFailed - failed0,
        beatsToFirstBaseMedian: q(done.map((c) => c.first), 0.5), beatsToFirstBaseMax: q(done.map((c) => c.first), 1),
        calls: counts('拠点の決定(B-04):呼び出し'), sites: counts('建築地:'),
        // 同種の組の建築地の記憶（変更前の版にはないので空）
        kin: Object.fromEntries(Object.entries(state.baseBuild.counts).filter(([k]) => k.startsWith('同種:')).sort()),
        openKinPlans: state.agents.filter(isKin).length,
        couplesUnfinishedPlan: couples.filter((c) => !c.row && [c.m, c.f].some((a) => state.agents.includes(a) && isKin(a))).length,
        dwellAtFamily: Object.fromEntries(Object.entries(causal).filter(([k]) => k.startsWith('dwellAt:family:')).sort()),
        dwellFamily: Object.fromEntries(Object.entries(causal).filter(([k]) => k.startsWith('dwell:family:')).sort()),
      });
    }
  }
  say({ completedBaseSites: summary(couples.flatMap((c) => (c.row ? [c.row] : []))), note: 'toBuilderM は建った拍の前の母の位置から' });
}

/* ───────────── walk ───────────── */

/**
 * 直線で建築地の AT_VENUE_M 手前まで歩く拍の見積もり。速さは通常移動の式の釣り合い：1動作Tickの歩幅 ＝ bodySpeed × bodyPace × BODY_DAMPING / (1 − BODY_DAMPING)。
 * bodyPace（足元・勾配・荷・風・霧）は道の 20 m ごとに読む。回り道・避け・自給の中断・加減速は数えない
 */
function walkBeats(a: WorldAgent, from: P, to: P): number {
  const d = distM(from, to);
  const go = d - AT_VENUE_M;
  if (go <= 0) return 0;
  const ux = (to.x - from.x) * M / d;
  const uy = (to.y - from.y) * M / d;
  let ticks = 0;
  for (let s = 0; s < go; s += 20) {
    const len = Math.min(20, go - s);
    Object.assign(a, { x: from.x + (ux * (s + len / 2)) / M, y: from.y + (uy * (s + len / 2)) / M });
    const mul = bodyPace(state, a, ux, uy, (d - s) / M, 0, false);
    ticks += len / (((bodySpeed(a) * mul * BODY_DAMPING) / (1 - BODY_DAMPING)) * M);
  }
  return ticks / (BEAT_SECONDS / state.dayPace);
}

async function walk(): Promise<void> {
  const choose = await chooser();
  if (!choose) throw new Error('walk は BaseSiteChoice のある版でだけ走る');
  const a = [...state.agents].sort((p, q0) => p.id - q0.id).filter((x) => x.species === 'highlander')[1];
  Object.assign(a, { species: 'human', genesis: 'climbed', speedFactor: 1, saltLevel: 0 });
  const trip = FOOD_DAY_TICKS / 2;
  const got: { fell: boolean; d: number; beats: number }[] = [];
  for (const p of domainPoints(2000, seed + 1)) {
    Object.assign(a, { x: p.x, y: p.y, vx: 0, vy: 0 });
    a.spatial.mist = state.space.field.mist[coarseIndex(a.x, a.y)];
    a.spatial.seen.clear();
    for (const c of caves) {
      if (distM(a, c) / M > sightReach(state, a, 'cave', c.x, c.y)) continue;
      const key = 2e8 + c.id;
      a.spatial.seen.set(key, { key, kind: 'cave', x: c.x, y: c.y, tick: state.tick, load: false, clothed: false, unsure: false, wrong: false, bySound: false });
    }
    const chosen = choose(state, a, p, LO, HI);
    const site = chosen ?? oldSite(p, p);
    got.push({ fell: !chosen, d: distM(p, site), beats: walkBeats(a, p, site) });
  }
  const far = got.filter((x) => x.d > AT_VENUE_M);
  const dist = (list: typeof got, k: 'd' | 'beats', digits: number): unknown => [q(list.map((x) => x[k]), 0.5, digits), q(list.map((x) => x[k]), 0.9, digits), q(list.map((x) => x[k]), 1, digits)];
  say({
    mode, seed, sizeM: M, n: got.length, fellBack: got.filter((x) => x.fell).length, tripTicksLimit: trip,
    flatMetersPerBeat: +(((bodySpeed(a) * BODY_DAMPING) / (1 - BODY_DAMPING)) * M * (BEAT_SECONDS / state.dayPace)).toFixed(0),
    distanceM_med_p90_max: dist(got, 'd', 0), within60pct: share(got.map((x) => x.d <= AT_VENUE_M)),
    walkBeats_med_p90_max_all: dist(got, 'beats', 2), farCases: far.length, farDistanceM: dist(far, 'd', 0), farWalkBeats: dist(far, 'beats', 2),
    overTripTicksPct: share(got.map((x) => x.beats > trip)),
  });
}

async function main(): Promise<void> {
  if (mode === 'still') await still();
  else if (mode === 'forced') await forced();
  else if (mode === 'human') await human();
  else if (mode === 'walk') await walk();
  else throw new Error('still | forced | human | walk');
}
void main();
