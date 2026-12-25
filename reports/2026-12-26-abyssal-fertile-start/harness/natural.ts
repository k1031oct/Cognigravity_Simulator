/** 手を加えない世界の指紋（変更の前後・同条件2回の照合用）。使い方: npx tsx natural.ts シード 拍（作業木の根で） */
import { newEngine, fingerprint, countOf } from '../../../scripts/timescale/lib';
import { stepBeat } from '../../../scripts/timescale/clock';
declare const process: { argv: string[] };
const [seed, beats] = [Number(process.argv[2]), Number(process.argv[3])];
const e = newEngine(seed);
for (let i = 1; i <= beats; i++) {
  stepBeat(e);
  if (i % 50 === 0) console.log(JSON.stringify({ seed, 拍: i, 指紋: fingerprint(e.getState()), 人数: countOf(e.getState()) }));
}
