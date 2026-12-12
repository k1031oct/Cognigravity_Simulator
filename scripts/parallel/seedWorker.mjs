/**
 * 渡されたシードを1本ずつ順に測る子プロセス（runSeeds.mjs から起動される）
 *
 * 使い方: node --import tsx scripts/parallel/seedWorker.mjs <Tick数> <シード>...
 * 1シード終わるごとに、所要時間・測定の出力・最終状態のハッシュ・メモリのピークを親へ送る。
 */
import { runMultiSeedVerification } from '../multiSeedVerification.ts';
import { stateHash } from './stateHash.mjs';

const [ticks, ...seeds] = process.argv.slice(2).map(Number);
const log = console.log;

for (const seed of seeds) {
  const lines = [];
  let state = '';
  let hashMs = 0;
  console.log = (...xs) => lines.push(xs.join(' '));
  const t0 = performance.now();
  runMultiSeedVerification([seed], ticks, false, (_, st) => {
    const h0 = performance.now();
    state = stateHash(st);
    hashMs = performance.now() - h0;
  });
  const ms = performance.now() - t0 - hashMs;
  console.log = log;
  // maxRSS はこのプロセスの始まりからのピーク（KB）
  const result = { seed, ms, state, output: lines.join('\n'), peakMB: process.resourceUsage().maxRSS / 1024 };
  await new Promise((done, fail) => process.send(result, (e) => (e ? fail(e) : done())));
}
process.disconnect();
