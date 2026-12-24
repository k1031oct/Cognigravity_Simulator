/**
 * 同一状態の 3D 描画の決定論（scripts/inspection/uiCheck.cjs から呼ぶ）：
 * シードを Tick まで進め、同じ状態から描画計画を 2 度組んで指紋を出す。世界には触らない。
 * 使い方: npx tsx scripts/inspection/plan3dTwice.ts <シード> <Tick>
 */
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { buildScene3D } from '../../src/engine/render3d/Scene3D';
import { buildRenderPlan, summarizePlan } from '../../src/engine/render3d/RenderPlan';
import { stepBeat } from '../timescale/clock';

declare const process: { argv: string[] };
const [seed = '1598', ticks = '1200'] = process.argv.slice(2);
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), Number(seed));
while (engine.getState().tick < Number(ticks)) stepBeat(engine);
const st = engine.getState();
const once = (): string => String(summarizePlan(buildRenderPlan(buildScene3D(st), st.worldSeed)).fingerprint);
const a = once();
const b = once();
console.log(JSON.stringify({ seed: Number(seed), tick: st.tick, first: a, second: b }));
