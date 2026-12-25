/**
 * 観察再生の組み直し（台帳の群れの計画を使い回して残りと合わせる）が、場面全体を一度に組んだ計画と同じになるか
 * （scripts/inspection/povCheck.cjs から呼ぶ）。シードを Tick まで進め、同じ状態から両方を組んで指紋と時間を出す。世界には触らない。
 * 使い方: npx tsx scripts/inspection/planMergeCheck.ts <シード> <Tick>
 */
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { buildScene3D } from '../../src/engine/render3d/Scene3D';
import { buildRenderPlan, mergeRenderPlans, summarizePlan } from '../../src/engine/render3d/RenderPlan';
import { stepBeat } from '../timescale/clock';

declare const process: { argv: string[] };
const [seed = '1598', ticks = '1500'] = process.argv.slice(2);
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), Number(seed));
while (engine.getState().tick < Number(ticks)) stepBeat(engine);
const st = engine.getState();
let t0 = performance.now();
const scene = buildScene3D(st);
const whole = buildRenderPlan(scene, st.worldSeed);
const wholeMs = performance.now() - t0;
const n = scene.creatures.filter((c) => c.source === 'ledger').length;
const ledgerPlan = buildRenderPlan({ ...scene, creatures: scene.creatures.slice(0, n), places: [], goods: [], people: [] }, st.worldSeed);
t0 = performance.now();
const scene2 = buildScene3D(st, undefined, { ledger: { creatures: scene.creatures.slice(0, n), skipped: scene.skipped } });
const rest = buildRenderPlan({ ...scene2, creatures: scene2.creatures.slice(n), trees: [] }, st.worldSeed, { creatureIndexOffset: n });
const merged = mergeRenderPlans(ledgerPlan, rest);
const restMs = performance.now() - t0;
console.log(
  JSON.stringify({
    seed: Number(seed),
    tick: st.tick,
    whole: summarizePlan(whole).fingerprint,
    merged: summarizePlan(merged).fingerprint,
    wholeMs: Math.round(wholeMs),
    restMs: Math.round(restMs),
    ledgerGroups: n,
  })
);
