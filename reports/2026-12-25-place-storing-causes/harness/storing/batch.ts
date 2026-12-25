import { candidates, runScene } from './scene';
import { cellInfo, analyze } from './static';
import { walkTo } from '../../src/engine/space/Barriers';
import { useGeography } from '../../src/models/Geography';
declare const process: { argv: string[] };
const seed = Number(process.argv[2]);
const ranks = process.argv[3].split(',').map(Number);
const cs = candidates(seed);
for (const k of ranks) {
  const c = cs[k];
  const G = cellInfo(seed);
  const i = G.info(c);
  const a = analyze(G, c);
  const t = Date.now();
  const res = runScene(seed, c);
  const r = res.r;
  let back: any = null;
  if (r.haulAt) { useGeography(seed); back = { d: Math.round(r.haulAt.d), lineHit: walkTo(r.haulAt.x, r.haulAt.y, c.x, c.y).hit, path: analyze(G, c, r.haulAt).backPathTo60m }; }
  console.log(JSON.stringify({ rank: k, cliff: i.cliff, elem: i.elem, elev: i.elev, straight: a.straight, inBase: a.reachIn, forage: r.forage, reached: r.reached, fed: r.fed, gather: r.gather, haul: r.haul, units: +r.haulUnits.toFixed(2), back, put: r.put, putAmt: +r.bestPut.toFixed(2), gone: r.gone, cause: r.cause, holdLost: r.holdLost, maxD: Math.round(r.maxD), minTick: Math.round(r.minTick), carryTicks60: r.carryTicks60, carryBeats: r.carryBeats, carryBeats60: r.carryBeats60, detours: r.detourAll, funeral: r.funeralBeats, endD: Math.round(r.endD ?? -1), sec: (Date.now() - t) / 1000 }));
}
