/**
 * 既存の代謝の対象外の山の民（原型・人型・意識直後：genesis !== 'climbed'）の体力と、本人のいる場所の霧・潮珀の状態の測定。
 * **測定のみ・src を変えない・判断へ戻さない**。霧・潮珀の支えによる回復の値をユーザーが決めるための材料として、生の数字を出す。
 * 使い方: npx tsx scripts/emergence/nascentSupportTrack.ts <seed> <ticks>
 * runOne.ts と同じ条件（三機構すべて有効、METER_COMPARE は既定 on）で走らせ、各拍（stepBeat）の後に外から数える。
 * 場所の霧：本人の足元の値 a.spatial.mist（SpaceSystem が毎 Tick 書く場所の値。sensed でなければ数えない）。
 * 場所の潮珀：本人の位置から既存の距離（AWARENESS_TOUCH 0.07・SHIOHAKU_REACH 0.1。値は NascentBody.ts・NativeMetabolism.ts の既存の定数を写した）以内の、
 *   value>0 の潮珀の結節の有無（測定の都合で世界の結節を外から走査する。判断には使わない）。
 * 霧の区切りは既存の閾値（HIGHLANDER_GENESIS_MIST 0.35、DENSE_MIST_REACH 0.45）を写しただけで、新しい閾値ではない。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { setMeterCompare } from '../../src/engine/MeterScope';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { stepBeat } from '../timescale/clock';

declare const process: { argv: string[]; env: Record<string, string | undefined> };
setMeterCompare(process.env.METER_COMPARE !== '0');
const [seedArg, ticksArg] = process.argv.slice(2);
const seed = Number(seedArg ?? 1000);
const ticks = Number(ticksArg ?? 3000);
setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const state = engine.getState();

const AWARENESS_TOUCH = 0.07;
const SHIOHAKU_REACH = 0.1;
const mistBucket = (m: number): string => (m < 0.35 ? '霧<0.35' : m < 0.45 ? '0.35≦霧<0.45' : '霧≧0.45');
const nodeBucket = (a: WorldAgent): string => {
  let d = Infinity;
  for (const n of state.shiohakuNodes) if (n.value > 0) d = Math.min(d, Math.hypot(n.x - a.x, n.y - a.y));
  return d <= AWARENESS_TOUCH ? '結節≦0.07' : d <= SHIOHAKU_REACH ? '結節≦0.1' : '結節なし';
};

type G = 'prototype' | 'humanoid' | 'conscious';
const ids: Record<G, Set<number>> = { prototype: new Set(), humanoid: new Set(), conscious: new Set() };
const ticksBy: Record<string, number> = {};
const roseBy: Record<string, number> = {};
const roseSumBy: Record<string, number> = {};
const energyHist: Record<G, number[]> = { prototype: [0, 0, 0, 0, 0], humanoid: [0, 0, 0, 0, 0], conscious: [0, 0, 0, 0, 0] };
const prevE = new Map<number, number>();
const lastSeen = new Map<number, { g: G; e: number; partner: boolean }>();
const partneredConsciousIds = new Set<number>();
const deaths: { id: number; g: G; e: number; partner: boolean }[] = [];
let partneredConsciousTicks = 0;
let partneredConsciousAble = 0;
const bump = (o: Record<string, number>, k: string, v = 1): void => {
  o[k] = (o[k] ?? 0) + v;
};
let pairsFormed = 0;
const prevPartner = new Map<number, number | null>();
for (let i = 0; i < ticks; i++) {
  stepBeat(engine);
  const alive = new Set<number>();
  for (const a of state.agents) {
    alive.add(a.id);
    const pp = prevPartner.get(a.id);
    if (pp === null && a.partnerId !== null) pairsFormed++;
    prevPartner.set(a.id, a.partnerId);
    if (a.species !== 'highlander' || a.genesis === 'climbed') {
      prevE.delete(a.id);
      continue;
    }
    const g = a.genesis as G;
    ids[g].add(a.id);
    const place = a.spatial.sensed ? `${mistBucket(a.spatial.mist)}:${nodeBucket(a)}` : '場所未知覚';
    const k = `${g}:${place}`;
    bump(ticksBy, k);
    const p = prevE.get(a.id);
    if (p !== undefined && a.energy > p + 1e-12) {
      bump(roseBy, k);
      bump(roseSumBy, k, a.energy - p);
    }
    prevE.set(a.id, a.energy);
    energyHist[g][Math.min(4, Math.max(0, Math.floor(a.energy / 20)))]++;
    lastSeen.set(a.id, { g, e: a.energy, partner: a.partnerId !== null });
    if (g === 'conscious' && a.partnerId !== null) {
      partneredConsciousIds.add(a.id);
      partneredConsciousTicks++;
      if (a.energy >= 40 && a.satiety >= 30) partneredConsciousAble++;
    }
  }
  for (const [id, d] of [...lastSeen]) {
    const a = state.agents.find((x) => x.id === id);
    if (!a) {
      deaths.push({ id, ...d });
      lastSeen.delete(id);
    } else if (a.genesis === 'climbed') lastSeen.delete(id);
  }
}
const c = state.baseBuild.counts;
const climbedFromNascent = [...ids.conscious].filter((id) => state.agents.find((x) => x.id === id)?.genesis === 'climbed').length;
console.log(
  JSON.stringify(
    {
      seed,
      ticks,
      nascentDistinct: { prototype: ids.prototype.size, humanoid: ids.humanoid.size, conscious: ids.conscious.size, consciousNowClimbedAlive: climbedFromNascent },
      agentTicksByGenesisAndPlace: ticksBy,
      energyRoseTicksByGenesisAndPlace: roseBy,
      energyRoseSumByGenesisAndPlace: roseSumBy,
      energyHistogramAgentTicks_0_20_40_60_80_100: energyHist,
      diedWhileNascent: { count: deaths.length, byGenesis: deaths.reduce((o, d) => (bump(o, d.g), o), {} as Record<string, number>), lastEnergyMin: deaths.length ? Math.min(...deaths.map((d) => d.e)) : null, lastEnergyMax: deaths.length ? Math.max(...deaths.map((d) => d.e)) : null, withPartner: deaths.filter((d) => d.partner).length },
      stillNascentAtEnd: [...lastSeen.values()].reduce((o, d) => (bump(o, d.g), o), {} as Record<string, number>),
      partneredConscious: { distinct: partneredConsciousIds.size, agentTicks: partneredConsciousTicks, energyGe40AndSatietyGe30Ticks: partneredConsciousAble },
      pairsFormedTransitions: pairsFormed,
      baseBuild: { decided: c['decided'] ?? 0, tripStarted: c['trip:始めた'] ?? 0, gatherTried: c['採取:試み'] ?? 0, gatherGot: c['採取:採れた件数'] ?? 0, built: c['建築:完成した拠点'] ?? 0 },
      population: { human: state.agents.filter((a) => a.species === 'human').length, highlander: state.agents.filter((a) => a.species === 'highlander').length, abyssal: state.agents.filter((a) => a.species === 'abyssal').length },
    },
    null,
    1
  )
);
