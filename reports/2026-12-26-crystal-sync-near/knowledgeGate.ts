/**
 * 自然走行で知識の預け・受け取りが起きない理由（測定のみ）：海の民のうち、番の拍にそばにいた延べと、その時に預けられる仮説・受け取れる問題を持っていたか。
 * あわせて、そばに入れない（60〜125 m に続けて居る）長さの最大を見る。
 * 使い方: npx tsx reports/2026-12-26-crystal-sync-near/knowledgeGate.ts <シード> [拍数=240]
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { confidenceOf } from '../../src/engine/LearningCycle';
import { atGreatCrystal } from '../../src/engine/GreatCrystal';
import { stepBeat } from '../../scripts/timescale/clock';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const BEATS = Number(process.argv[3] ?? 240);
const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const st = e.getState();
const g = st.greatCrystal;
let turns = 0, withAny = 0, withOwn = 0, withOk = 0, withProblem = 0, longest = 0;
const outside = new Map<number, number>();
for (let b = 1; b <= BEATS; b++) {
  stepBeat(e);
  for (const a of st.agents) {
    if (a.species !== 'abyssal') continue;
    const m = Math.hypot(a.x - g.x, a.y - g.y) * st.scale.sizeM;
    const near = atGreatCrystal(st, a);
    const n = !near && m <= 125 ? (outside.get(a.id) ?? 0) + 1 : 0;
    outside.set(a.id, n);
    longest = Math.max(longest, n);
    if (!near || a.id % 20 !== st.tick % 20) continue;
    turns++;
    const hs = a.learning?.hypotheses ?? [];
    if (hs.length > 0) withAny++;
    if (hs.some((h) => h.userOk + h.directOk > 0)) withOwn++;
    if (hs.some((h) => !h.provider && h.userOk + h.directOk >= 1 && confidenceOf(h) >= 0.5)) withOk++;
    if ((a.learning?.problems ?? []).some((p) => !p.resolved)) withProblem++;
  }
}
const all = st.agents.filter((a) => a.species === 'abyssal');
console.log(`seed ${seed} beats ${BEATS}：そばで番が来た延べ ${turns}・うち仮説を持つ ${withAny}・成功のある仮説を持つ ${withOwn}・預けられる仮説を持つ ${withOk}・未解決の問題を持つ ${withProblem}`);
console.log(`終了時の海の民 ${all.length}人：仮説を持つ ${all.filter((a) => (a.learning?.hypotheses.length ?? 0) > 0).length}・問題を覚えている ${all.filter((a) => (a.learning?.problems.length ?? 0) > 0).length}。大結晶の記録 ${g.records.length}・預け ${st.speciesTraits.crystalDeposits}・受け取り ${st.speciesTraits.crystalReceipts}`);
console.log(`60〜125 m に続けて居た拍の最大 ${longest}`);
