/**
 * 強制した場面（実走の事例ではない）：reports/2026-12-25-home-attention/homeStaleProbe.ts の写し。
 * 故郷の周期の海の民を一人だけ置き、もう世界にいない相手への接触の蓄積を持たせる。最後に見た場所は置いた所ではなく、
 * 指定の距離（既定 約1500m）だけ離れた段0.66 の所にする（実際に歩いて着くところを通す）。src は変えない（段の名は run を包んで読むだけ）。
 * 往復の数え方：300m より遠くにいた後で、最後に見た場所の 100m 以内へ入った回数。missed は欄がなければ none（変更前の版でも動く）。
 * 使い方: npx tsx reports/2026-12-25-attention-stop/staleProbe2.ts [シード=1000] [距離m=1500] [拍数=1500]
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
const SEED = Number(process.argv[2] ?? 1000);
const DIST = Number(process.argv[3] ?? 1500);
const BEATS = Number(process.argv[4] ?? 1500);

let stage = '-';
for (const s of JUDGMENT_STAGES) {
  const orig = s.run;
  (s as { run: typeof orig }).run = (c) => {
    const p = orig(c);
    if (p) stage = s.name;
    return p;
  };
}

const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), SEED);
const state = engine.getState();
const M = state.scale.sizeM;
const rng = new SeededRandom(SEED);
const start = nearestInLevels(0.5, 0.45, 0.65, 0.67);
const metres = (p: { x: number; y: number }, q: { x: number; y: number }): number => Math.hypot(p.x - q.x, p.y - q.y) * M;
/** 最後に見た場所：出発点から 15度ずつ向きを変え、距離が指定の±150m（見つからなければ下の順で広げる）に収まる段0.66 の最初の所 */
let spot: { x: number; y: number } | null = null;
// 15度刻みで見つからないシードだけ、1度刻み、次に許す幅を±400m へ広げる（見つかるシードの場所は変わらない）
for (const [step, tol] of [[15, 150], [1, 150], [1, 400]]) {
  for (let deg = 0; deg < 360 && !spot; deg += step) {
    const r = (deg * Math.PI) / 180;
    const p = nearestInLevels(start.x + (Math.cos(r) * DIST) / M, start.y + (Math.sin(r) * DIST) / M, 0.65, 0.67);
    if (Math.abs(metres(p, start) - DIST) <= tol) spot = p;
  }
}
if (!spot) throw new Error('指定の距離の場所が見つからない');
const a = new WorldAgent(state.nextId++, 'abyssal', start.x, start.y, state, rng);
a.x = start.x; a.y = start.y; a.age = a.maxAge * 0.1; a.energy = 90; a.satiety = 90; a.cycleState = 'home';
a.bondWith = [{ id: -999, v: 15, t: state.tick, x: spot.x, y: spot.y, seen: state.tick }];
state.agents = [a] as typeof state.agents;
state.agentGrid = null;
console.log(`seed=${SEED} start=(${start.x.toFixed(3)},${start.y.toFixed(3)}) stale=(${spot.x.toFixed(3)},${spot.y.toFixed(3)}) dist=${metres(spot, start).toFixed(0)}m staleL=${terrainLevelAt(spot.x, spot.y).toFixed(3)} startTick=${state.tick}`);

const missedOf = (): number | string => (a.bondWith[0] as { missed?: number } | undefined)?.missed ?? 'none';
const stages = new Map<string, number>();
let minS = a.satiety, minE = a.energy, below = 0, downs = 0, wasBelow = false, outside = 0, nearStale = 0, alive = true, ran = 0;
let trips = 0, wasFar = metres(a, spot) > 300, firstNear = 0, minDist = metres(a, spot), missedBeat = 0;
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
  const d = metres(a, spot);
  minDist = Math.min(minDist, d);
  if (d <= 100) {
    nearStale++;
    if (!firstNear) firstNear = i;
    if (wasFar) { trips++; wasFar = false; }
  } else if (d > 300) wasFar = true;
  if (!missedBeat && missedOf() !== 'none') {
    missedBeat = i;
    console.log(`missed set: beat=${i} tick=${state.tick} missed=${missedOf()} fromStale=${d.toFixed(0)}m stage=${stage}`);
  }
  if (i === 1 || i % 100 === 0) console.log(`beat ${i} cycle=${a.cycleState} homeward=${a.homeward?.reason ?? 'none'} L=${terrainLevelAt(a.x, a.y).toFixed(3)} fromStale=${d.toFixed(0)}m satiety=${a.satiety.toFixed(1)} energy=${a.energy.toFixed(1)} stage=${stage}`);
}
console.log(`ran=${ran} alive=${alive} minSatiety=${minS.toFixed(1)} minEnergy=${minE.toFixed(1)} beatsBelowLine=${below} timesWentBelow=${downs} beatsOutsideFeedBand=${outside}`);
console.log(`minDistToStale=${minDist.toFixed(0)}m firstBeatWithin100m=${firstNear || 'never'} roundTrips=${trips} beatsWithin100mOfStaleSpot=${nearStale} missed=${missedOf()} missedBeat=${missedBeat || 'none'} entries=${a.bondWith.length}`);
console.log(`stages: ${[...stages].map(([k, v]) => `${k}=${v}`).join(' ')}`);
