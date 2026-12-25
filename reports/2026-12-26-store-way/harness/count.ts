import { fingerprint, newEngine } from '../timescale/lib';
import { storeOnArrival } from '../../src/engine/PlaceStoring';
declare const process: { argv: string[] };
const e = newEngine(Number(process.argv[2])); const s = e.getState(); const days = Number(process.argv[3]);
let agentTicks = 0;
for (let t = 0; t < days * 86400; ) { const n = e.stepParked(Math.min(days * 86400 - t, 86400 - (t % 86400))).ticks; t += n; agentTicks += n * s.agents.length;
  if (t % 86400 === 0) console.log(t / 86400, fingerprint(s), '個体×Tick', agentTicks, JSON.stringify((globalThis as any).__n ?? {}), '荷', JSON.stringify(s.space.stores.stats.hauls), '歩行中に置いた', s.space.stats.putsOnWay, '輪', s.space.stats.loopsLeft, '伝い始め', s.space.stats.detoursBegun); }
// 1回の費え：荷のある人（着いていない）で1000万回
const a: any = s.agents[0]; a.storeHaul = { units: 1, start: 0, worked: 0, full: true, to: { x: a.x + 0.3, y: a.y }, toTick: s.tick };
for (const k of [1, 2, 3]) { const t0 = performance.now(); for (let i = 0; i < 1e7; i++) storeOnArrival(s, a); console.log('1回', ((performance.now() - t0) / 1e7 * 1e6).toFixed(1), 'ns（数える分を含む）'); }
