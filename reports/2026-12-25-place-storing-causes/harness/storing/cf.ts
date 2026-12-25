import { candidates, runScene, type Opts } from './scene';
declare const process: { argv: string[] };
const seed = Number(process.argv[2]);
const mode = process.argv[3];
const ranks = process.argv[4].split(',').map(Number);
const cs = candidates(seed);
const opts: Opts = mode === 'nopull' ? { noPull: true } : mode === 'tick' ? { tickArrive: true } : { barriers: mode as any };
for (const k of ranks) {
  // 通れない辺は地理ごとに1回作って覚えるので、同じ process 内では毎回同じ規則で上書きする
  const res = runScene(seed, cs[k], opts);
  const r = res.r;
  console.log(JSON.stringify({ mode, rank: k, changedCells: res.changed, reached: r.reached, haul: r.haul, put: r.put, gone: r.gone, cause: r.cause, holdLost: r.holdLost, maxD: Math.round(r.maxD), detours: r.detourAll }));
}
