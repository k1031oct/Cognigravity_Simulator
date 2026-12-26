// 強制した場面（scene.ts の候補の近い順 A..B）を走らせる
import { candidates, runScene } from './scene';
declare const process: { argv: string[] };
const seed = Number(process.argv[2]); const cs = candidates(seed);
for (let k = Number(process.argv[3]); k < Number(process.argv[4]); k++) { const r = runScene(seed, cs[k]).r; console.log(JSON.stringify({ rank: k, reached: r.reached, haul: r.haul, put: r.put, putAmt: +r.bestPut.toFixed(2), gone: r.gone, cause: r.cause, maxD: Math.round(r.maxD), detours: r.detourAll })); }
