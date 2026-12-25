/**
 * 現行の「大結晶との同期」がどこで起きているかと、「そば」の候補になる既存の定義ごとの当てはまり（測定のみ。src は変えない）。
 *  1) 強制した場面：段を直接呼び、濁りの増えと知識の同期の条件を見る
 *  2) 自然走行：故郷の段（homeStage）が決めた拍と、知識の同期の条件を満たす拍を、大結晶からの距離で分ける
 * 使い方: npx tsx reports/2026-12-25-crystal-sync/syncCensus.ts <シード> [拍数=240]
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { computeEnvClocks } from '../../src/models/WorldState';
import { WorldAgent } from '../../src/models/WorldAgent';
import { atFeedBand, bodyTermsOf, tidePhaseOf } from '../../src/models/BodyTerms';
import { decideOne, JUDGMENT_STAGES, type JudgeTrace } from '../../src/models/OneJudgment';
import { bandAt, geoIndex, nearestAtLevel, terrainLevelAt } from '../../src/models/Geography';
import { coarseIndex } from '../../src/models/SpaceTypes';
import { feltClimate } from '../../src/engine/space/Perception';
import { crystalFieldFor } from '../../src/engine/space/CoarseField';
import { AMBER_CRYSTAL_REACH } from '../../src/engine/space/AmberRise';
import { CHANNEL_DEFINITIONS, infoDistance } from '../../src/data/informationChannels';
import { AT_VENUE_M } from '../../src/engine/Venues';
import { TARGET_PUSH_STOP } from '../../src/models/AgentInteraction';
import { SeededRandom } from '../../src/utils/prng';
import { stepBeat } from '../../scripts/timescale/clock';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const BEATS = Number(process.argv[3] ?? 240);
/** GreatCrystal.ts の SYNC_LEVEL の写し（あちらは export していない） */
const SYNC_LEVEL = 0.82;

const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const state = engine.getState();
const M = state.scale.sizeM;
const gc = state.greatCrystal;
const cf = crystalFieldFor(seed);
const dist = (p: { x: number; y: number }): number => Math.hypot(p.x - gc.x, p.y - gc.y) * M;
const res = CHANNEL_DEFINITIONS.resonance;
const CANDS: [string, (p: { x: number; y: number }) => boolean][] = [
  ['地形の同じ升', (p) => geoIndex(p.x, p.y) === geoIndex(gc.x, gc.y)],
  [`場所に着いた距離 ${AT_VENUE_M}m`, (p) => dist(p) <= AT_VENUE_M],
  [`共鳴が水中で届く距離 ${res.rangeM * res.waterFactor}m`, (p) => dist(p) <= res.rangeM * res.waterFactor],
  [`押す力が止まる距離 ${(TARGET_PUSH_STOP * M).toFixed(1)}m`, (p) => dist(p) <= TARGET_PUSH_STOP * M],
  [`見える距離（deedSee） ${(infoDistance(state.scale, 'deedSee') * M).toFixed(0)}m`, (p) => dist(p) <= infoDistance(state.scale, 'deedSee') * M],
  ['大結晶の粗い升（霧・流れの効き=1）', (p) => coarseIndex(p.x, p.y) === cf.cell],
  ['霧・流れの効き>0', (p) => cf.pull[coarseIndex(p.x, p.y)] > 0],
  [`潮珀の届く範囲（効き1/e） ${(AMBER_CRYSTAL_REACH * M).toFixed(0)}m`, (p) => dist(p) <= AMBER_CRYSTAL_REACH * M],
];
console.log(`seed ${seed} crystal L=${terrainLevelAt(gc.x, gc.y).toFixed(3)} band=${bandAt(gc.x, gc.y)} nearest0.88=${dist(nearestAtLevel(gc.x, gc.y, 0.88)).toFixed(0)}m`);

// 1) 強制した場面
{
  const env = computeEnvClocks(state);
  const rng = new SeededRandom(seed);
  const deep = nearestAtLevel(gc.x, gc.y, 0.88);
  const run = (label: string, p: { x: number; y: number }, memory: boolean): void => {
    const a = new WorldAgent(state.nextId++, 'abyssal', p.x, p.y, state, rng);
    a.x = p.x; a.y = p.y; a.age = 1; a.energy = 90; a.satiety = 90; a.isRebel = false; a.cycleState = 'home'; a.noise = 10;
    const body = bodyTermsOf(a);
    const felt = feltClimate(a, env);
    a.lastCyclePhase = tidePhaseOf(body, felt.tide);
    if (memory) a.bondWith = [{ id: -1, v: 5, t: state.tick, x: p.x, y: p.y, seen: state.tick }];
    const trace: JudgeTrace = { stage: '', ground: '' };
    const aim = decideOne({ agent: a, env, state, rng, tide: felt.tide, mist: felt.mist, body }, trace);
    console.log(`forced ${label}: L=${terrainLevelAt(p.x, p.y).toFixed(3)} dCrystal=${dist(p).toFixed(0)}m stage=「${trace.stage}」 noise+=${(a.noise - 10).toFixed(2)} intent=「${a.intent}」 aimDCrystal=${dist(aim).toFixed(0)}m knowledgeSyncCondition=${+(a.cycleState === 'home' && terrainLevelAt(a.x, a.y) >= SYNC_LEVEL && !a.isRebel)}`);
  };
  run('大結晶の所', gc, false);
  run('大結晶に最も近い段0.88', deep, false);
  const far = nearestAtLevel(gc.x + 2, gc.y, 0.88);
  run('離れた段0.88', far, false);
  run('浅い所（段0.66）', nearestAtLevel(gc.x, gc.y, 0.66), false);
  run('大結晶の所・接触の記憶あり', gc, true);
  run('離れた段0.88・接触の記憶あり', far, true);
}

// 2) 自然走行
let murkBeats = 0, murkShallow = 0, murkOffFeed = 0, know = 0;
const inMurk = new Array(CANDS.length).fill(0), inKnow = new Array(CANDS.length).fill(0);
const ever = CANDS.map(() => new Set<number>());
const seen = new Set<number>();
const ds: number[] = [];
const last = new Map<WorldAgent, { x: number; y: number }>();
for (const s of JUDGMENT_STAGES) if (s.name === '故郷の帯') {
  const orig = s.run;
  (s as { run: typeof orig }).run = (c) => {
    const p = orig(c);
    if (p && c.agent.species === 'abyssal') last.set(c.agent, { x: c.agent.x, y: c.agent.y });
    return p;
  };
}
for (let b = 1; b <= BEATS; b++) {
  last.clear();
  stepBeat(engine);
  for (const [a, p] of last) {
    murkBeats++;
    seen.add(a.id);
    ds.push(dist(p));
    if (terrainLevelAt(p.x, p.y) < SYNC_LEVEL) murkShallow++;
    if (!atFeedBand(bodyTermsOf(a), a)) murkOffFeed++;
    CANDS.forEach(([, f], i) => { if (f(p)) { inMurk[i]++; ever[i].add(a.id); } });
  }
  for (const a of state.agents) if (a.species === 'abyssal' && a.cycleState === 'home' && !a.isRebel && terrainLevelAt(a.x, a.y) >= SYNC_LEVEL) {
    know++;
    CANDS.forEach(([, f], i) => { if (f(a)) inKnow[i]++; });
  }
}
ds.sort((x, y) => x - y);
const at = (q: number): string => (ds[Math.min(ds.length - 1, Math.floor(q * ds.length))] ?? NaN).toFixed(0);
console.log(`natural beats=${BEATS} abyssals now=${state.agents.filter((a) => a.species === 'abyssal').length} murk(+0.14) agent-beats=${murkBeats} by ${seen.size} individuals; of them L<0.82: ${murkShallow}, outside feed band: ${murkOffFeed}; knowledge-sync-condition agent-beats=${know}`);
console.log(`distance to crystal while murk rises (m): min=${at(0)} p10=${at(0.1)} median=${at(0.5)} p90=${at(0.9)} max=${at(1)}`);
CANDS.forEach(([n], i) => console.log(`candidate 「${n}」: murk ${inMurk[i]}/${murkBeats} knowledge ${inKnow[i]}/${know} individuals ${ever[i].size}/${seen.size}`));
console.log(`crystal deposits=${state.speciesTraits.crystalDeposits} receipts=${state.speciesTraits.crystalReceipts}`);
