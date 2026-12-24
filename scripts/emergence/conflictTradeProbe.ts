/**
 * 測定のみ（2026-12-20 判断5〜8の測定）：抗争の種類別の件数（state.conflictCounts）・売り買いの成立（state.commerce.trades）・
 * 交換の件数（stage1 の barter の欄）を、指定のシード×Tick で出す。判断へは戻さない。基準の worktree にも写して同じ形で走らせる。
 * 使い方: npx tsx scripts/emergence/conflictTradeProbe.ts 1000 3000
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { meterOf } from '../../src/engine/EmergenceMeter';
import { runBeats } from '../timescale/clock';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const ticks = Number(process.argv[3] ?? 3000);
setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const state = engine.getState();
runBeats(engine, ticks);
const causal = meterOf(state).causal as Record<string, number>;
const barter = Object.fromEntries(Object.entries(causal).filter(([k]) => k.startsWith('barter:')));
console.log(JSON.stringify({ seed, ticks, conflictCounts: state.conflictCounts, internalConflicts: state.internalConflictsCount, trades: state.commerce.trades, crossSpecies: state.commerce.crossSpecies, barter }));
