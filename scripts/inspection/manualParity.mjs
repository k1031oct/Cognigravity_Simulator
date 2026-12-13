/**
 * 手動確認モードを使わない世界が変更前と同じかを比べるための測定（docs/player-manual-inspection-and-screenshot-spec-2026-12-13.md）
 *
 * 4 シード 1000・1148・1296・1333 × 8,000 Tick を並列度 2 で回し（scripts/parallel/runSeeds.mjs）、最終状態のハッシュと測定出力を JSON に書く。
 * 変更前のコミットの作業ツリーと変更後で同じものを回し、manualCheck.cjs が比べる。
 * 使い方: node scripts/inspection/manualParity.mjs <出力の JSON>
 */
import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { runSeeds } from '../parallel/runSeeds.mjs';

const out = process.argv[2] ?? 'manual-parity.json';
const run = await runSeeds([1000, 1148, 1296, 1333], 8000, 2);
writeFileSync(
  out,
  JSON.stringify({
    commit: execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim(),
    parallel: run.parallel,
    wallMs: run.wallMs,
    failures: run.failures,
    results: run.results.map((r) => ({ seed: r.seed, ms: r.ms, state: r.state, outputHash: r.outputHash, output: r.output })),
  })
);
console.log(out);
