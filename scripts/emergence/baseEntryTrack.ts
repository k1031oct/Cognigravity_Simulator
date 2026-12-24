/**
 * B-08（異種の拠点づくりの往復に入る入口）と、伴侶のできた conscious の山の民の体力の測定。**測定のみ・判断へ戻さない**。
 * 使い方: npx tsx scripts/emergence/baseEntryTrack.ts <seed> <ticks>
 * runOne.ts と同じ条件（三機構すべて有効、METER_COMPARE は既定 on）で走らせ、各拍（stepBeat）の後に外から数える。
 * 基準コードでも同じファイルを置いて走らせれば同じ欄が出る（src の新しい関数に依存しない。入口の測定キーは state.baseBuild.counts から拾う）。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { setMeterCompare } from '../../src/engine/MeterScope';
import { headingToRest } from '../../src/models/AgeRest';
import { AWAY_MIN_ENERGY, HUNGRY_NATIVE } from '../../src/models/NativeSocialLife';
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

/** ableToHaul（BaseBuilding.ts）と同じ条件を外から読む（値は同じ既存の定数） */
const ableLike = (a: WorldAgent): boolean => a.energy >= AWAY_MIN_ENERGY && a.satiety >= HUNGRY_NATIVE && !headingToRest(a) && !a.forage && !a.homeward && !a.spatial.trapped;
const isPartneredConscious = (a: WorldAgent): boolean => a.species === 'highlander' && a.genesis === 'conscious' && a.partnerId !== null;

const ids = new Set<number>();
const prevE = new Map<number, number>();
let agentTicks = 0;
let rose = 0;
let roseSum = 0;
let able = 0;
let ableWithPlan = 0;
let withPlan = 0;
let minE = Infinity;
const lastE = new Map<number, number>();
for (let i = 0; i < ticks; i++) {
  stepBeat(engine);
  for (const a of state.agents) {
    if (!isPartneredConscious(a)) {
      prevE.delete(a.id);
      continue;
    }
    ids.add(a.id);
    agentTicks++;
    const p = prevE.get(a.id);
    if (p !== undefined && a.energy > p + 1e-12) {
      rose++;
      roseSum += a.energy - p;
    }
    prevE.set(a.id, a.energy);
    lastE.set(a.id, a.energy);
    minE = Math.min(minE, a.energy);
    const ok = ableLike(a);
    if (ok) able++;
    if (a.basePlan) {
      withPlan++;
      if (ok) ableWithPlan++;
    }
  }
}
const c = state.baseBuild.counts;
const pick = (pre: string): Record<string, number> => Object.fromEntries(Object.entries(c).filter(([k]) => k.startsWith(pre)));
console.log(
  JSON.stringify(
    {
      seed,
      ticks,
      partneredConsciousHighlanders: {
        distinct: ids.size,
        agentTicks,
        energyRoseTicks: rose,
        energyRoseSum: roseSum,
        energyMin: Number.isFinite(minE) ? minE : null,
        energyLast: Object.fromEntries(lastE),
        ableToHaulLikeTicks: able,
        withBasePlanTicks: withPlan,
        ableToHaulLikeWithBasePlanTicks: ableWithPlan,
      },
      baseBuild: {
        decided: c['decided'] ?? 0,
        tripStarted: c['trip:始めた'] ?? 0,
        gatherTried: c['採取:試み'] ?? 0,
        gatherGot: c['採取:採れた件数'] ?? 0,
        built: c['建築:完成した拠点'] ?? 0,
        entry: pick('entry:'),
      },
      family: { conceptionDeferred: state.family.conceptionDeferred, basesBuilt: state.family.basesBuilt },
      population: { human: state.agents.filter((a) => a.species === 'human').length, highlander: state.agents.filter((a) => a.species === 'highlander').length, abyssal: state.agents.filter((a) => a.species === 'abyssal').length },
    },
    null,
    1
  )
);
