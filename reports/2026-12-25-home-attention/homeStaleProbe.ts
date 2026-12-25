/**
 * 強制した場面（実走の事例ではない）：故郷の周期の海の民を一人だけ置き、もう世界にいない相手への接触の蓄積（最後に見た場所＝置いた所）を
 * 持たせて長く進める。古くなった最後に見た場所に留まり続けるか、生理の線で往復するか、飢えるかを数える。src は変えない（段の名は run を包んで読むだけ）。
 * 置き方は homePairTrace.ts の写し（シード1000・段0.66）。
 * 使い方: npx tsx reports/2026-12-25-home-attention/homeStaleProbe.ts [拍数=1500]
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { WorldAgent } from '../../src/models/WorldAgent';
import { atFeedBand, bodyTermsOf } from '../../src/models/BodyTerms';
import { belowNativeLines } from '../../src/models/SeaHomeward';
import { JUDGMENT_STAGES } from '../../src/models/OneJudgment';
import { nearestInLevels, terrainLevelAt } from '../../src/models/Geography';
import { SeededRandom } from '../../src/utils/prng';
import { stepBeat } from '../../scripts/timescale/clock';

declare const process: { argv: string[] };
const BEATS = Number(process.argv[2] ?? 1500);

let stage = '-';
for (const s of JUDGMENT_STAGES) {
  const orig = s.run;
  (s as { run: typeof orig }).run = (c) => {
    const p = orig(c);
    if (p) stage = s.name;
    return p;
  };
}

const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
const M = state.scale.sizeM;
const rng = new SeededRandom(1000);
const spot = nearestInLevels(0.5, 0.45, 0.65, 0.67);
const a = new WorldAgent(state.nextId++, 'abyssal', spot.x, spot.y, state, rng);
a.x = spot.x; a.y = spot.y; a.age = a.maxAge * 0.1; a.energy = 90; a.satiety = 90; a.cycleState = 'home';
a.bondWith = [{ id: -999, v: 15, t: state.tick, x: spot.x, y: spot.y, seen: state.tick }];
state.agents = [a] as typeof state.agents;
state.agentGrid = null;

const stages = new Map<string, number>();
let minS = a.satiety, minE = a.energy, below = 0, downs = 0, wasBelow = false, outside = 0, nearStale = 0, alive = true, ran = 0;
for (let i = 1; i <= BEATS; i++) {
  stage = '-';
  stepBeat(engine);
  ran = i;
  if (!state.agents.includes(a)) { alive = false; break; }
  state.agents = [a] as typeof state.agents;
  state.agentGrid = null;
  state.threats = [];
  stages.set(stage, (stages.get(stage) ?? 0) + 1);
  minS = Math.min(minS, a.satiety);
  minE = Math.min(minE, a.energy);
  const b = belowNativeLines(a);
  if (b) below++;
  if (b && !wasBelow) downs++;
  wasBelow = b;
  if (!atFeedBand(bodyTermsOf(a), a)) outside++;
  if (Math.hypot(a.x - spot.x, a.y - spot.y) * M <= 100) nearStale++;
  if (i === 1 || i % 100 === 0) console.log(`beat ${i} cycle=${a.cycleState} homeward=${a.homeward?.reason ?? 'none'} L=${terrainLevelAt(a.x, a.y).toFixed(3)} fromSpot=${(Math.hypot(a.x - spot.x, a.y - spot.y) * M).toFixed(0)}m satiety=${a.satiety.toFixed(1)} energy=${a.energy.toFixed(1)} stage=${stage}`);
}
console.log(`ran=${ran} alive=${alive} minSatiety=${minS.toFixed(1)} minEnergy=${minE.toFixed(1)} beatsBelowLine=${below} timesWentBelow=${downs} beatsOutsideFeedBand=${outside} beatsWithin100mOfStaleSpot=${nearStale}`);
console.log(`stages: ${[...stages].map(([k, v]) => `${k}=${v}`).join(' ')}`);
