/** 測定なしのスループットとフィンガープリント。使い方：tsx scripts/timescale/throughput.ts [シード] [Tick] [刻み] */
import { fingerprint, newEngine } from './lib';

declare const process: { argv: string[] };
const [seed, total, dt] = [Number(process.argv[2] ?? 1000), Number(process.argv[3] ?? 21600), Number(process.argv[4] ?? 1)];
const e = newEngine(seed);
const t0 = performance.now();
for (let t = 0; t < total; t += dt) e.step(Math.min(dt, total - t));
const sec = (performance.now() - t0) / 1000;
console.log(`シード ${seed} 刻み ${dt} ${total} Tick ${sec.toFixed(1)}秒 ${Math.round(total / sec)} Tick/秒 ${fingerprint(e.getState())}`);
