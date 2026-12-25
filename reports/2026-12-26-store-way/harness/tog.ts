// 3件のどれを働かせるか（例 pull,loop,arrive。none で全部切る）を選んで、場面を走らせる
declare const process: { argv: string[] };
const on = process.argv[4].split(',');
(globalThis as any).__r = { pull: on.includes('pull'), loop: on.includes('loop'), arrive: on.includes('arrive'), back: on.includes('loop') };
const { candidates, runScene } = await import('./scene');
const seed = Number(process.argv[2]);
const cs = candidates(seed);
for (const k of process.argv[3].split(',').map(Number)) {
  const r = runScene(seed, cs[k]).r;
  console.log(JSON.stringify({ on: process.argv[4], rank: k, reached: r.reached, haul: r.haul, put: r.put, putAmt: +r.bestPut.toFixed(2), gone: r.gone, cause: r.cause, maxD: Math.round(r.maxD), detours: r.detourAll }));
}
