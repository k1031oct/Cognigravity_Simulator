/**
 * 基準コードの脅威の欄（脅威: の歩み・脅威の累計・出会いの累計）を同じ条件（シード1000×3000 Tick・三機構有効）で測る。
 * 基準コードの git worktree にこのファイルを写して実行する: npx tsx scripts/emergence/threatBase.ts
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { runBeats } from '../timescale/clock';
declare const process: { argv: string[]; stdout: { write(s: string): void } };
setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 3000);
const c = state.familyMeter.counts;
const out = { counts: Object.fromEntries(Object.entries(c).filter(([k]) => k.startsWith('脅威:'))), stats: state.threatStats, enc: state.threatEncounters, pop: { human: state.agents.filter((a) => a.species === 'human').length, maxHuman: state.maxHumanPop } };
process.stdout.write(`@@RESULT@@${JSON.stringify(out)}\n`);
