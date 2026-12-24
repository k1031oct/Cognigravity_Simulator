/**
 * 判断26 の配線後の測定（測定のみ・判断へ戻さない。src は変えない）。
 * 霧と潮珀の両方が濃い場所が中継地点として働くか（原型・人型・意識直後の山の民がどこで過ごしたか）と、
 * 伴侶成立の連鎖（居合わせ→推量→申し出→成立→拠点→懐胎）がどこまで進むかを、各拍（stepBeat）の後に外から数える。
 * 使い方: npx tsx scripts/emergence/relayPlaceMateTrack.ts <seed> <ticks> [snapTick=3000]
 * 条件は runOne.ts・nascentSupportWireTrack.ts と同じ（三機構すべて有効、METER_COMPARE は既定 on）。
 *
 * 場所の支えの強さ＝霧の割合＋潮珀の割合。判断26（AgentBehavior.supportByMistAndAmber）と同じ読み方を外で写した：
 *   霧の割合＝sensed の時の a.spatial.mist（でなければ 0）、潮珀の割合＝本人から直線 0.07 以内の value>0 の結節の value 合計 ÷ 26（上限 1）。
 * 世界の平均的な場所（比較用）：10 Tick ごとに粗い升（16×24）の中心で、霧＝その升の場の霧 f.mist、潮珀＝升の中心から同じ式。
 *   （場所 place の中の霧の上書きは升の中心では読まない。民の足元は place の霧を含む。この差は残る）
 * 「高い」の区切り 0.5 は測定の表の区切りで、判断には使わない。
 * 蓄積：bondWith の記録の t がその Tick に書き換わった（addBondProgress が呼ばれた）組のうち、山の民（genesis conscious）と海の民の組。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { setMeterCompare } from '../../src/engine/MeterScope';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { meterOf } from '../../src/engine/EmergenceMeter';
import { COARSE_COLS, COARSE_ROWS } from '../../src/models/SpaceTypes';
import { mateConsentSummary } from '../../src/engine/MateConsentMeter';
import { stepBeat } from '../timescale/clock';

declare const process: { argv: string[]; env: Record<string, string | undefined> };
setMeterCompare(process.env.METER_COMPARE !== '0');
const [seedArg, ticksArg, snapArg] = process.argv.slice(2);
const seed = Number(seedArg ?? 1000);
const ticks = Number(ticksArg ?? 8000);
const SNAP = Number(snapArg ?? 3000);
setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const state = engine.getState();

const REACH = 0.07;
const NODE_MAX = 26;
const HIGH = 0.5;
type G = 'prototype' | 'humanoid' | 'conscious';
const GS: G[] = ['prototype', 'humanoid', 'conscious'];

const amberShareAt = (x: number, y: number): number => {
  let s = 0;
  for (const n of state.shiohakuNodes) if (n.value > 0 && Math.hypot(n.x - x, n.y - y) <= REACH) s += n.value;
  return Math.min(1, s / NODE_MAX);
};
const mistShareOf = (a: WorldAgent): number => (a.spatial.sensed ? a.spatial.mist : 0);

// 場所の分布（延べ Tick）
const BINS = [0.2, 0.4, 0.6, 0.8];
const SUM_BINS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75];
const binOf = (v: number, edges: number[]): number => {
  let i = 0;
  while (i < edges.length && v >= edges[i]) i++;
  return i;
};
interface PlaceStat {
  n: number;
  mistSum: number;
  amberSum: number;
  mistHist: number[];
  amberHist: number[];
  amberZero: number;
  sumHist: number[];
  joint: Record<string, number>;
}
const newPlace = (): PlaceStat => ({ n: 0, mistSum: 0, amberSum: 0, mistHist: [0, 0, 0, 0, 0], amberHist: [0, 0, 0, 0, 0], amberZero: 0, sumHist: Array(SUM_BINS.length + 1).fill(0), joint: {} });
const jointOf = (m: number, b: number): string => (m >= HIGH && b >= HIGH ? '両方高い' : m >= HIGH ? '霧だけ高い' : b >= HIGH ? '潮珀だけ高い' : 'どちらも低い');
const addPlace = (p: PlaceStat, m: number, b: number): void => {
  p.n++;
  p.mistSum += m;
  p.amberSum += b;
  p.mistHist[binOf(m, BINS)]++;
  p.amberHist[binOf(b, BINS)]++;
  if (b === 0) p.amberZero++;
  p.sumHist[binOf(m + b, SUM_BINS)]++;
  const j = jointOf(m, b);
  p.joint[j] = (p.joint[j] ?? 0) + 1;
};
const place: Record<string, PlaceStat> = { prototype: newPlace(), humanoid: newPlace(), conscious: newPlace(), 異種の蓄積の場所: newPlace(), '世界の升（10Tickごと）': newPlace(), '登り終えた山の民（10Tickごと）': newPlace(), '海の民（10Tickごと）': newPlace() };
// 留まる傾向：場所の区分ごとの1 Tick の移動距離と、同じ区分に続けていた長さ
const moveBy: Record<string, { n: number; d: number }> = {};
const stayRuns: Record<string, number[]> = {};
const prevPos = new Map<number, { x: number; y: number; j: string; run: number; g: G }>();

// 体力
const energyHist: Record<G, number[]> = { prototype: [0, 0, 0, 0, 0], humanoid: [0, 0, 0, 0, 0], conscious: [0, 0, 0, 0, 0] };
const minE: Record<G, number> = { prototype: Infinity, humanoid: Infinity, conscious: Infinity };
const sumE: Record<G, number> = { prototype: 0, humanoid: 0, conscious: 0 };
const ids: Record<G, Set<number>> = { prototype: new Set(), humanoid: new Set(), conscious: new Set() };

// 人間
let humanMax = 0;
let humanMaxTick = 0;
// 伴侶の成立（partnerId が null→値。組ごとに1回、小さい id の側で数える）
const prevPartner = new Map<number, number | null>();
const formed: Record<string, number> = {};
// 異種の蓄積（意識直後の山の民と海の民）
interface PairRec {
  ticks: number;
  last: number;
  run: number;
  runs: number[];
  guessed: boolean;
}
const pairs = new Map<string, PairRec>();
let crossEventsDirected = 0;
let crossEventsGuessed = 0;
let crossEventsContactNoGuess = 0;
let crossEventsNoContact = 0;
let crossPairTicks = 0;

const snaps: Record<string, unknown> = {};
const bump = (o: Record<string, number>, k: string, v = 1): void => {
  o[k] = (o[k] ?? 0) + v;
};
function pick(o: Record<string, number>, pre: string[]): Record<string, number> {
  return Object.fromEntries(Object.entries(o).filter(([k]) => pre.some((p) => k.startsWith(p))).sort());
}
function snapshot(): unknown {
  const m = meterOf(state);
  const pairList = [...pairs.values()];
  const allRuns = pairList.flatMap((p) => [...p.runs, ...(p.run > 0 ? [p.run] : [])]);
  return {
    tick: state.tick,
    population: { human: state.agents.filter((a) => a.species === 'human').length, highlander: state.agents.filter((a) => a.species === 'highlander').length, abyssal: state.agents.filter((a) => a.species === 'abyssal').length },
    humanMax,
    humanMaxTick,
    family: { births: state.family.births, birthsHybrid: state.family.birthsHybrid, birthsPure: state.family.birthsPure },
    conceptions: state.familyMeter.conceptions.reduce((o, c) => (bump(o, c.kind), o), {} as Record<string, number>),
    awareDistinct: ids.conscious.size,
    nascentDistinct: { prototype: ids.prototype.size, humanoid: ids.humanoid.size, conscious: ids.conscious.size },
    crossAccum: {
      pairsDistinct: pairs.size,
      pairTicks: crossPairTicks,
      directedEvents: crossEventsDirected,
      directedEventsWithGuess: crossEventsGuessed,
      directedEventsContactButNoGuess: crossEventsContactNoGuess,
      directedEventsNoContactRecord: crossEventsNoContact,
      pairsWithGuessEver: pairList.filter((p) => p.guessed).length,
      runLongest: allRuns.length ? Math.max(...allRuns) : 0,
      runCount: allRuns.length,
      runHist_1_2to5_6to20_21to100_101plus: [allRuns.filter((r) => r === 1).length, allRuns.filter((r) => r >= 2 && r <= 5).length, allRuns.filter((r) => r >= 6 && r <= 20).length, allRuns.filter((r) => r >= 21 && r <= 100).length, allRuns.filter((r) => r > 100).length],
      pairTicksHist_1_2to5_6to20_21to100_101plus: [pairList.filter((p) => p.ticks === 1).length, pairList.filter((p) => p.ticks >= 2 && p.ticks <= 5).length, pairList.filter((p) => p.ticks >= 6 && p.ticks <= 20).length, pairList.filter((p) => p.ticks >= 21 && p.ticks <= 100).length, pairList.filter((p) => p.ticks > 100).length],
      pairTicksMax: pairList.length ? Math.max(...pairList.map((p) => p.ticks)) : 0,
    },
    partnersFormed: { ...formed },
    causal: pick(m.causal, ['ign:', 'hum:', 'mate:', 'nascentSupport:', 'homeRest:']),
    familyCounts: pick(state.familyMeter.counts, ['相互同意:', 'W推量:蓄積', 'W推量:摩擦', 'cooldown:']),
    mateConsent: mateConsentSummary(state),
    baseBuildCounts: { ...state.baseBuild.counts },
    energy: Object.fromEntries(GS.map((g) => [g, { hist_0_20_40_60_80_100: [...energyHist[g]], n: energyHist[g].reduce((s, v) => s + v, 0), min: minE[g] === Infinity ? null : minE[g], mean: energyHist[g].reduce((s, v) => s + v, 0) ? sumE[g] / energyHist[g].reduce((s, v) => s + v, 0) : null }])),
    place: JSON.parse(JSON.stringify(place)),
    moveBy: JSON.parse(JSON.stringify(moveBy)),
    stayRuns: Object.fromEntries(Object.entries(stayRuns).map(([k, v]) => [k, { n: v.length, mean: v.length ? v.reduce((s, x) => s + x, 0) / v.length : null, max: v.length ? Math.max(...v) : 0 }])),
  };
}

const t0 = Date.now();
for (let i = 0; i < ticks; i++) {
  stepBeat(engine);
  const tick = state.tick;
  const byId = new Map<number, WorldAgent>();
  for (const a of state.agents) byId.set(a.id, a);
  let humans = 0;
  const sample = tick % 10 === 0;
  for (const a of state.agents) {
    if (a.species === 'human') humans++;
    const pp = prevPartner.get(a.id);
    if ((pp === null || pp === undefined) && a.partnerId !== null && pp !== undefined) {
      const o = byId.get(a.partnerId);
      if (o && a.id < o.id) {
        const kind = a.species !== o.species ? `異種:${[a.species, o.species].sort().join('-')}` : `同種:${a.species}`;
        bump(formed, kind);
      }
    }
    prevPartner.set(a.id, a.partnerId);
    // 異種の蓄積（この Tick に bondWith が書き換わった組）
    for (const e of a.bondWith) {
      if (e.t !== tick) continue;
      const o = byId.get(e.id);
      if (!o || o.species === a.species) continue;
      const hl = a.species === 'highlander' ? a : o.species === 'highlander' ? o : null;
      const ab = a.species === 'abyssal' ? a : o.species === 'abyssal' ? o : null;
      if (!hl || !ab || hl.genesis !== 'conscious') continue;
      crossEventsDirected++;
      const contact = a.contacts.find((c) => c.fromId === o.id);
      const guess = contact?.guessW;
      if (guess) crossEventsGuessed++;
      else if (contact) crossEventsContactNoGuess++;
      else crossEventsNoContact++;
      const k = `${Math.min(a.id, o.id)}-${Math.max(a.id, o.id)}`;
      let p = pairs.get(k);
      if (!p) pairs.set(k, (p = { ticks: 0, last: -10, run: 0, runs: [], guessed: false }));
      if (guess) p.guessed = true;
      if (p.last === tick) continue;
      if (p.last === tick - 1) p.run++;
      else {
        if (p.run > 0) p.runs.push(p.run);
        p.run = 1;
      }
      p.last = tick;
      p.ticks++;
      crossPairTicks++;
      addPlace(place['異種の蓄積の場所'], mistShareOf(hl), amberShareAt(hl.x, hl.y));
    }
    if (a.species === 'highlander' && a.genesis !== 'climbed') {
      const g = a.genesis as G;
      ids[g].add(a.id);
      const m = mistShareOf(a);
      const b = amberShareAt(a.x, a.y);
      addPlace(place[g], m, b);
      const j = jointOf(m, b);
      const pv = prevPos.get(a.id);
      if (pv && tick > 0) {
        const mk = `${g}:${pv.j}`;
        moveBy[mk] ??= { n: 0, d: 0 };
        moveBy[mk].n++;
        moveBy[mk].d += Math.hypot(a.x - pv.x, a.y - pv.y);
        if (pv.j === j) pv.run++;
        else {
          (stayRuns[`${g}:${pv.j}`] ??= []).push(pv.run);
          pv.run = 1;
        }
        pv.x = a.x;
        pv.y = a.y;
        pv.j = j;
        pv.g = g;
      } else prevPos.set(a.id, { x: a.x, y: a.y, j, run: 1, g });
      energyHist[g][Math.min(4, Math.max(0, Math.floor(a.energy / 20)))]++;
      minE[g] = Math.min(minE[g], a.energy);
      sumE[g] += a.energy;
    } else if (prevPos.has(a.id)) {
      const pv = prevPos.get(a.id)!;
      (stayRuns[`${pv.g}:${pv.j}`] ??= []).push(pv.run);
      prevPos.delete(a.id);
    }
    if (sample) {
      if (a.species === 'highlander' && a.genesis === 'climbed') addPlace(place['登り終えた山の民（10Tickごと）'], mistShareOf(a), amberShareAt(a.x, a.y));
      if (a.species === 'abyssal') addPlace(place['海の民（10Tickごと）'], mistShareOf(a), amberShareAt(a.x, a.y));
    }
  }
  for (const id of [...prevPos.keys()]) if (!byId.has(id)) prevPos.delete(id);
  if (sample) {
    const f = state.space.field;
    for (let r = 0; r < COARSE_ROWS; r++)
      for (let c = 0; c < COARSE_COLS; c++) {
        const cell = r * COARSE_COLS + c;
        addPlace(place['世界の升（10Tickごと）'], f.mist[cell], amberShareAt((c + 0.5) / COARSE_COLS, (r + 0.5) / COARSE_ROWS));
      }
  }
  if (humans > humanMax) {
    humanMax = humans;
    humanMaxTick = tick;
  }
  if (tick === SNAP) snaps[`t${SNAP}`] = snapshot();
}
snaps[`t${state.tick}`] = snapshot();
console.log(JSON.stringify({ seed, ticks, seconds: Math.round((Date.now() - t0) / 1000), snaps }));
