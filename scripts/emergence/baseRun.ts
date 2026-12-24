/**
 * 基準コード（e48e898 など）の主要数字と Tick 時間を同じ環境で測る（docs/emergence-meter-expectation-grid-fix-spec-2026-12-14.md 7章）
 *
 * 基準コードの git worktree にこのファイルを写して実行する（emergenceReport.mjs の base 条件が行う）。
 * 基準コードにある API（SimulationEngine・状態の主な欄）だけを読み、無い欄は null にする。
 *
 * 使い方（worktree の中で）: npx tsx scripts/emergence/baseRun.ts <シード> <Tick数>
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { stepBeat } from '../timescale/clock';

declare const process: { argv: string[]; stdout: { write(s: string): void }; resourceUsage(): { maxRSS: number } };

const [seedArg, ticksArg] = process.argv.slice(2);
const seed = Number(seedArg ?? 1000);
const ticks = Number(ticksArg ?? 8000);
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const state = engine.getState() as any;
const ms = new Float32Array(ticks);
const pop = new Uint16Array(ticks);
const t0 = performance.now();
for (let i = 0; i < ticks; i++) {
  const s = performance.now();
  stepBeat(engine);
  ms[i] = performance.now() - s;
  pop[i] = state.agents.length;
}
const wallMs = performance.now() - t0;

function window(from: number, to: number) {
  const xs = Array.from(ms.subarray(from, to)).sort((a, b) => a - b);
  const ps = Array.from(pop.subarray(from, to));
  if (xs.length === 0) return null;
  return { from: from + 1, to, median: xs[Math.floor(xs.length / 2)], p95: xs[Math.floor(xs.length * 0.95)], max: xs[xs.length - 1], popMin: Math.min(...ps), popMax: Math.max(...ps), popMean: ps.reduce((a, b) => a + b, 0) / ps.length };
}
let bestFrom = 0;
if (ticks > 1000) {
  let sum = 0;
  for (let i = 0; i < 1000; i++) sum += pop[i];
  let best = sum;
  for (let i = 1000; i < ticks; i++) {
    sum += pop[i] - pop[i - 1000];
    if (sum > best) {
      best = sum;
      bestFrom = i - 999;
    }
  }
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const count = (sp: string) => state.agents.filter((a: any) => a.species === sp).length;
const n = (v: unknown) => (typeof v === 'number' ? v : null);
const out = {
  seed,
  ticks,
  wallMs,
  peakMB: process.resourceUsage().maxRSS / 1024,
  tickTime: { t6000_7000: ticks >= 7000 ? window(6000, 7000) : null, busiest1000: ticks > 1000 ? window(bestFrom, bestFrom + 1000) : window(0, ticks), all: window(0, ticks) },
  pop: { human: count('human'), highlander: count('highlander'), abyssal: count('abyssal') },
  maxHumanPop: n(state.maxHumanPop),
  endings: state.cycleEndings?.length ?? null,
  venues: state.venues?.venues?.length ?? null,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  dwellings: state.agents.filter((a: any) => a.dwelling).length,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  conceptsNamed: state.learning?.concepts?.filter((c: any) => c.named).length ?? null,
  conceptsTried: n(state.learning?.stats?.conceptsTried),
  pactsFormed: n(state.commerce?.ledger?.stats?.pactsFormed),
  pactsBroken: n(state.commerce?.ledger?.stats?.pactsBroken),
  interpreters: n(state.languages?.interpreters),
  mediatedTalk: n(state.languages?.mediatedTalk),
  mediatedTrade: n(state.languages?.mediatedTrade),
  trials: n(state.societyStats?.trials),
  finesCollected: n(state.societyStats?.finesCollected),
  licenseFees: n(state.societyStats?.licenseFees),
  unlicensed: n(state.societyStats?.unlicensed),
  militiaDrafted: n(state.societyStats?.militiaDrafted),
  // 混血の誕生（累計）の欄（人間同士の出生でも増える）と、Family の出生の内訳（混血／人間同士）
  hybridsBornField: n(state.totalHybridsBorn),
  birthsHybrid: n(state.family?.birthsHybrid),
  birthsPure: n(state.family?.birthsPure),
};
process.stdout.write(`@@RESULT@@${JSON.stringify(out)}\n`);
