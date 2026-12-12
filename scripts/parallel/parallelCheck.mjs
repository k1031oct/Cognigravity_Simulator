/**
 * 並列実行の短い一致確認：2シード×300tick を並列度1と既定（2）で回し、最終状態と測定出力が同じことを確かめる
 *
 * 使い方: node scripts/parallel/parallelCheck.mjs
 */
import { diffFromSequential, runSeeds } from './runSeeds.mjs';

const SEEDS = [1000, 1148];
const TICKS = 300;

const base = await runSeeds(SEEDS, TICKS, 1);
const pair = await runSeeds(SEEDS, TICKS);
const problems = [...base.failures, ...pair.failures, ...diffFromSequential(base, pair)];
if (base.results.length === SEEDS.length && base.results[0].state === base.results[1].state) problems.push('違うシードの最終状態が同じです');
if (problems.length > 0) {
  console.error(`検証失敗: ${problems.join('\n')}`);
  process.exit(1);
}
console.log(`[OK] 並列実行の一致 (${SEEDS.length}シード×${TICKS}Tick、並列度${base.parallel}と${pair.parallel}で最終状態・測定出力が同じ)`);
