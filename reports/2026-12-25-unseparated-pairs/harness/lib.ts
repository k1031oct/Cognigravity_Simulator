/**
 * 未分離の組の切り分け（測定のみ）の共通部品：伴侶形成のゲート、形成時の写し（スナップショット）、静的な仮想計算、拠点の段の追跡。
 * src は読むだけ。世界の状態は書かない（chooseBaseSite が進める family の測定欄は元に戻す）
 */
import { serialize, deserialize } from 'node:v8';
import { isDeepStrictEqual } from 'node:util';
import { WorldAgent } from '../../../src/models/WorldAgent';
import type { SimulationWorldState } from '../../../src/models/WorldState';
import { SeededRandom } from '../../../src/utils/prng';
import { perceivesPerson } from '../../../src/engine/InterpreterSense';
import { sightReach } from '../../../src/engine/space/Sight';
import { relationTo } from '../../../src/engine/Relations';
import { guessOf } from '../../../src/engine/WInference';
import { chooseBaseSite } from '../../../src/engine/BaseSiteChoice';
import { baseOf } from '../../../src/engine/Family';
import { crossBaseMaterial } from '../../../src/engine/BaseBuilding';
import { DWELLING_MIN } from '../../../src/engine/Exposure';
import { reachableBands } from '../../../src/engine/Harvesting';
import { headingToRest } from '../../../src/models/AgeRest';
import { HUNGRY_NATIVE, AWAY_MIN_ENERGY } from '../../../src/models/NativeSocialLife';
import { getSpeciesDefinition, preservedFoodTotal, rawFoodTotal } from '../../../src/models/EcosystemGrid';
import { isWaterAt, slopeAt, levelOf, bandAt, nearestInBands, nearestInLevels } from '../../../src/models/Geography';
import { forceScale } from '../../../src/models/AgentMotion';
import { clampWorld } from '../../../src/data/worldScale';
import { FERTILE_START_RATIO, FEMALE_FERTILE_END_RATIO, MALE_FERTILE_END_RATIO } from '../../../src/data/worldConstants';
import { BEATS_PER_YEAR } from '../../../src/data/timeScale';

export const r3 = (v: number): number => Math.round(v * 1000) / 1000;
export const metresBetween = (s: SimulationWorldState, a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y) * s.scale.sizeM;
export const reachM = (s: SimulationWorldState, a: WorldAgent, o: WorldAgent): number => sightReach(s, a, 'person', o.x, o.y) * s.scale.sizeM;

/* ───── 形成時の写し ───── */
export const ownData = (a: WorldAgent): Record<string, unknown> => Object.assign({}, a) as unknown as Record<string, unknown>;

/** 欄の中の他の個体への参照（motion の接近先など）を id の印に置き換える／戻す。WorldAgent 以外の入れ物はそのまま複製する */
const mapRefs = (v: unknown, f: (o: unknown) => unknown): unknown => {
  const x = f(v);
  if (x !== v) return x;
  if (Array.isArray(v)) return v.map((y) => mapRefs(y, f));
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) return Object.fromEntries(Object.entries(v).map(([k, y]) => [k, mapRefs(y, f)]));
  return v;
};
const dataWithoutRefs = (a: WorldAgent): Record<string, unknown> => {
  const d = ownData(a);
  d.motion = mapRefs(d.motion, (o) => (o instanceof WorldAgent ? { __agentRef: o.id } : o));
  return d;
};

export function restoreAgent(state: SimulationWorldState, data: Record<string, unknown>): WorldAgent {
  const a = new WorldAgent(data.id as number, data.species as WorldAgent['species'], data.x as number, data.y as number, state, new SeededRandom(1));
  Object.assign(a, data);
  return a;
}

/** 写しから戻した二人の間の参照を結び直す。二人の外の個体への参照が残る欄は null（次の拍の判断で置き直される） */
export function relink(agents: readonly WorldAgent[]): void {
  for (const a of agents) {
    let lost = false;
    const d = a as unknown as { motion: unknown };
    d.motion = mapRefs(d.motion, (o) => {
      const ref = (o as { __agentRef?: number } | null)?.__agentRef;
      if (ref === undefined) return o;
      const found = agents.find((x) => x.id === ref);
      if (!found) lost = true;
      return found ?? null;
    });
    if (lost) d.motion = null;
  }
}

export function snapshotPair(state: SimulationWorldState, f: WorldAgent, m: WorldAgent): { b64: string; roundTrip: boolean; diffKeys: string[]; keys: number } {
  const sites = state.baseBuild.sites.filter((x) => (x.a === f.id || x.a === m.id) && (x.b === f.id || x.b === m.id));
  const buf = serialize({ tick: state.tick, f: dataWithoutRefs(f), m: dataWithoutRefs(m), shiohakuNodes: state.shiohakuNodes, sites });
  const back = deserialize(buf) as { f: Record<string, unknown>; m: Record<string, unknown> };
  // 往復の確認：新しい WorldAgent へ Object.assign し、自分の欄が元と同じか（二人の間の参照は結び直してから）
  const restored = [restoreAgent(state, back.f), restoreAgent(state, back.m)];
  relink(restored);
  const diffKeys: string[] = [];
  [f, m].forEach((orig, i) => {
    const r = ownData(restored[i]);
    const o = ownData(orig);
    for (const k of new Set([...Object.keys(o), ...Object.keys(r)])) if (!isDeepStrictEqual(k === 'motion' ? JSON.stringify(mapRefs(o[k], (x) => (x instanceof WorldAgent ? x.id : x))) : o[k], k === 'motion' ? JSON.stringify(mapRefs(r[k], (x) => (x instanceof WorldAgent ? x.id : x))) : r[k])) diffKeys.push(`${orig.id}.${k}`);
  });
  return { b64: buf.toString('base64'), roundTrip: diffKeys.length === 0, diffKeys, keys: Object.keys(f).length };
}

/* ───── 静的な仮想計算（状態は変えない） ───── */
const window_ = (a: WorldAgent): { fromY: number; toY: number; deathY: number } => {
  const end = a.sex === 'female' ? FEMALE_FERTILE_END_RATIO : MALE_FERTILE_END_RATIO;
  return { fromY: r3(Math.max(0, a.maxAge * FERTILE_START_RATIO - a.age) / BEATS_PER_YEAR), toY: r3((a.maxAge * end - a.age) / BEATS_PER_YEAR), deathY: r3((a.maxAge - a.age) / BEATS_PER_YEAR) };
};

export function driveOf(state: SimulationWorldState, self: WorldAgent, other: WorldAgent): Record<string, unknown> {
  const g = guessOf(self, other.id);
  const w4 = (Math.max(0, self.w[3]) + (g ? Math.max(0, g[3]) : 0)) / 2;
  const rel = Math.max(-1, Math.min(1, relationTo(state, self, other.id)));
  const c = (v: number): number => Math.max(0, Math.min(1, v));
  const food = c((rawFoodTotal(self.larder) + preservedFoodTotal(self.larder)) / 6 + self.satiety / 400);
  const body = c(self.energy / 100);
  const hasElsewhere = !!self.dwelling || !!other.dwelling;
  const drive = Math.max(0, Math.min(0.5, (0.04 + 0.12 * w4 + 0.08 * Math.max(0, rel)) * (0.4 + 0.6 * food) * (0.3 + 0.7 * body) * (hasElsewhere ? 0.6 : 1)));
  return { drive: r3(drive), w4: r3(w4), rel: r3(rel), food: r3(food), body: r3(body), hasElsewhereApprox: hasElsewhere, 体力不足: self.energy < 30, guess: !!g };
}

export function materialBands(state: SimulationWorldState): number[] {
  const out = new Set<number>();
  for (const sp of state.ecosystem.species) {
    const d = getSpeciesDefinition(sp.speciesId);
    if (d.product === crossBaseMaterial()) out.add(d.band);
  }
  return [...out];
}

export function staticCalc(state: SimulationWorldState, f: WorldAgent, m: WorldAgent): Record<string, unknown> {
  const wf = window_(f);
  const wm = window_(m);
  const lo = Math.max(wf.fromY, wm.fromY);
  const hi = Math.min(wf.toY, wm.toY);
  const mid = { x: (f.x + m.x) / 2, y: (f.y + m.y) / 2 };
  const bands = materialBands(state) as Parameters<typeof nearestInBands>[2];
  const builders: Record<string, unknown> = {};
  for (const [who, self, other] of [['female', f, m], ['male', m, f]] as const) {
    const saved = { ...state.familyMeter.counts };
    const chosen = chooseBaseSite(state, self, mid, 0.35, 0.59);
    state.familyMeter.counts = saved;
    const site = chosen ?? nearestInLevels(clampWorld(mid.x, 0.05), mid.y, 0.35, 0.59);
    const band = nearestInBands(site.x, site.y, bands);
    const reach = reachableBands(Object.assign(Object.create(WorldAgent.prototype), { x: site.x, y: site.y }) as WorldAgent);
    builders[who] = {
      id: self.id, species: self.species, chosen: !!chosen, x: site.x, y: site.y, distM: Math.round(metresBetween(state, self, site)), water: isWaterAt(site.x, site.y), slope: r3(slopeAt(site.x, site.y)),
      level: r3(levelOf(site)), band: bandAt(site.x, site.y), siteToMaterialM: Math.round(metresBetween(state, site, band)), materialInReachAtSite: reach.some((b) => (bands as number[]).includes(b)), drive: driveOf(state, self, other),
    };
  }
  return { female: wf, male: wm, overlap: lo < hi ? { fromY: r3(lo), toY: r3(hi) } : null, oldDwelling: !!f.dwelling || !!m.dwelling, materialBands: bands, builders };
}

/* ───── そば・年齢 ───── */
export function nearInfo(state: SimulationWorldState, f: WorldAgent, m: WorldAgent): { distM: number; inReach: boolean; fSees: boolean; mSees: boolean; near: boolean } {
  const inReach = Math.hypot(f.x - m.x, f.y - m.y) < 0.085 * forceScale(state);
  const fSees = perceivesPerson(state, f, m);
  const mSees = perceivesPerson(state, m, f);
  return { distM: r3(metresBetween(state, f, m)), inReach, fSees, mSees, near: inReach && fSees && mSees };
}

export function unable(a: WorldAgent): string[] {
  const w: string[] = [];
  if (a.energy < AWAY_MIN_ENERGY) w.push('体力<40');
  if (a.satiety < HUNGRY_NATIVE) w.push('食料値<30');
  if (headingToRest(a)) w.push('老い');
  if (a.forage) w.push('採食の往復中');
  if (a.homeward) w.push('帰還中');
  if (a.spatial.trapped) w.push('閉じ込め');
  return w;
}

/* ───── 拠点の段 ───── */
export const STAGES = ['そば', 'そばかつ双方年齢', 'ensureBase呼び出し(推定)', '決めた', '往復に出た', '材の帯に着いた', '採れた', '置いた', '材揃い', '建った', '懐胎'] as const;
type Stage = (typeof STAGES)[number];

export class StageTracker {
  first: Partial<Record<Stage, number>> = {};
  beats = 0;
  start: number;
  counters: Record<string, number> = {};
  site: Record<string, unknown> | null = null;
  private famBase: Record<string, number>;
  private bbBase: Record<string, number>;
  private e = { f: { min: Infinity, sum: 0 }, m: { min: Infinity, sum: 0 } };
  private s = { f: { min: Infinity, sum: 0 }, m: { min: Infinity, sum: 0 } };
  constructor(state: SimulationWorldState, public f: number, public m: number) {
    this.start = state.tick;
    this.famBase = { ...state.familyMeter.counts };
    this.bbBase = { ...state.baseBuild.counts };
  }
  private bump(k: string): void {
    this.counters[k] = (this.counters[k] ?? 0) + 1;
  }
  private hit(k: Stage): void {
    this.first[k] ??= this.beats;
  }
  /** 拍の後に呼ぶ */
  observe(state: SimulationWorldState): void {
    this.beats++;
    const f = state.agents.find((a) => a.id === this.f);
    const m = state.agents.find((a) => a.id === this.m);
    if (!f || !m) return this.bump(!f && !m ? '双方死亡' : !f ? '女死亡' : '男死亡');
    for (const [k, a] of [['f', f], ['m', m]] as const) {
      this.e[k].min = Math.min(this.e[k].min, a.energy);
      this.e[k].sum += a.energy;
      this.s[k].min = Math.min(this.s[k].min, a.satiety);
      this.s[k].sum += a.satiety;
      for (const u of unable(a)) this.bump(`${k}:動けない:${u}`);
      this.bump(`${k}:intent:${a.intent}`);
    }
    if (f.partnerId !== m.id) this.bump('伴侶でない');
    const n = nearInfo(state, f, m);
    const age = f.isFertile && m.isFertile;
    if (!n.inReach) this.bump('距離0.085k外');
    else if (!n.near) this.bump(`知覚なし:${!n.fSees && !n.mSees ? '双方' : n.fSees ? '男が見えていない' : '女が見えていない'}`);
    else this.bump('そば');
    if (!age) this.bump(`年齢外:${!f.isFertile ? '女' : ''}${!m.isFertile ? '男' : ''}`);
    if (n.near) this.hit('そば');
    if (n.near && age) {
      this.hit('そばかつ双方年齢');
      this.bump('そばかつ年齢');
      if (f.gestationTimer <= 0 && f.cooldown <= 0) {
        this.hit('ensureBase呼び出し(推定)');
        this.bump('ensureBaseの条件');
      } else if (f.cooldown > 0) this.bump('母の冷却');
    }
    const sites = state.baseBuild.sites.filter((x) => (x.a === this.f || x.a === this.m) && (x.b === this.f || x.b === this.m));
    const site = sites[sites.length - 1];
    const plans = [f, m].map((a) => a.basePlan).filter((p) => !!p);
    if (site) {
      this.hit('決めた');
      const builderDist = Math.round(metresBetween(state, f, site));
      this.site ??= { x: site.x, y: site.y, band: site.band, level: r3(levelOf(site)), decidedTick: site.decidedTick, distFromFemaleAtFirstSeenM: builderDist, siteToMaterialM: Math.round(metresBetween(state, site, nearestInBands(site.x, site.y, materialBands(state) as Parameters<typeof nearestInBands>[2]))) };
      if (sites.some((x) => x.trips > 0)) this.hit('往復に出た');
      if (plans.some((p) => p!.trip && p!.trip.arrived >= 0) || sites.some((x) => x.delivered > 0)) this.hit('材の帯に着いた');
      if (plans.some((p) => p!.carry > 0) || sites.some((x) => x.placed > 0)) this.hit('採れた');
      if (sites.some((x) => x.placed > 0)) this.hit('置いた');
      if (sites.some((x) => x.units >= DWELLING_MIN - 1e-6 || x.consumed > 0)) this.hit('材揃い');
      if (sites.some((x) => x.builtTick >= 0)) this.hit('建った');
      this.bump(plans.length ? `計画あり:${plans[0]!.trip?.phase ?? '往復なし'}` : '計画なし（建地記録あり）');
    }
    const bf = baseOf(f);
    if (bf && bf === m.dwelling) this.hit('建った');
    if (f.gestationTimer > 0) this.hit('懐胎');
  }
  report(state: SimulationWorldState): Record<string, unknown> {
    const delta = (now: Record<string, number>, base: Record<string, number>, filter?: RegExp): Record<string, number> => {
      const out: Record<string, number> = {};
      for (const [k, v] of Object.entries(now)) if (v !== (base[k] ?? 0) && (!filter || filter.test(k))) out[k] = r3(v - (base[k] ?? 0));
      return out;
    };
    const intents = (p: string): Record<string, number> => Object.fromEntries(Object.entries(this.counters).filter(([k]) => k.startsWith(p)).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => [k.slice(p.length), v]));
    const stuck = STAGES.find((x) => this.first[x] === undefined) ?? null;
    const body = (o: { min: number; sum: number }): Record<string, number> => ({ min: r3(o.min), mean: r3(o.sum / Math.max(1, this.beats)) });
    return {
      female: this.f, male: this.m, startTick: this.start, beats: this.beats, firstBeat: this.first, firstMissingStage: stuck, site: this.site,
      siteRecords: state.baseBuild.sites.filter((x) => (x.a === this.f || x.a === this.m) && (x.b === this.f || x.b === this.m)),
      reasons: Object.fromEntries(Object.entries(this.counters).filter(([k]) => !k.includes(':intent:'))),
      intentsFemale: intents('f:intent:'), intentsMale: intents('m:intent:'),
      energy: { female: body(this.e.f), male: body(this.e.m) }, satiety: { female: body(this.s.f), male: body(this.s.m) },
      familyCountsDelta_worldTotal: delta(state.familyMeter.counts, this.famBase, /拠点|建築地/), baseBuildCountsDelta_worldTotal: delta(state.baseBuild.counts, this.bbBase),
    };
  }
}
