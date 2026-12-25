// 自然走行 1001 の陸に結ばれた組の海の民を追う。第3引数 none は tick 1000 から通れない辺をなくす反実（世界全体に効く）
import { newEngine, fingerprint } from '../timescale/lib';
import { useGeography, activeGeography, geoIndex } from '../../src/models/Geography';
import { belowNativeLines } from '../../src/models/SeaHomeward';
import { rebuild } from './barriers_cf';
declare const process: { argv: string[] };
const seed = 1001;
const mode = process.argv[2] as 'same' | 'none' | 'nopull';
const ids = [217, 119, 116, 274];
const FROM = Number(process.argv[3] ?? 1000);
const engine = newEngine(seed);
const s = engine.getState();
const M = s.scale.sizeM;
useGeography(seed);
let tick = s.tick, done = false;
const seen = new Map<number, any>();
for (let t = 0; t < 8 * 86400; ) {
  t += engine.stepParked(Math.min(8 * 86400 - t, 86400 - (t % 86400))).ticks;
  if (t % 86400 === 0) console.log(`# ${t / 86400}日目 ${fingerprint(s)}`);
  if (s.tick === tick) continue;
  tick = s.tick;
  if (mode === 'none' && !done && s.tick >= FROM) { useGeography(seed); console.log('# 通れない辺を外した tick', s.tick, '変えた升', rebuild('none')); done = true; }
  // 反実 nopull：追う4人だけ、伴侶への接近維持の力を外す（拍の直後に置かれた歩みから相手を外す。ほかは変えない）
  if (mode === 'nopull' && s.tick >= FROM) for (const x of s.agents as any[]) if (ids.includes(x.id) && x.species === 'abyssal' && x.motion) x.motion.partner = null;
  for (const id of ids) {
    const a: any = s.agents.find((x) => x.id === id && x.species === 'abyssal');
    if (!a) { const p = seen.get(id); if (p) { console.log(JSON.stringify({ id, t: tick, gone: true, e: +p.energy.toFixed(2), noise: +p.noise.toFixed(1) })); seen.delete(id); } continue; }
    if (a.partnerId === null || !(a.forage || belowNativeLines(a))) continue;
    seen.set(id, a);
    const p: any = s.agents.find((x) => x.id === a.partnerId);
    const d = (q: any): number => Math.round(Math.hypot(a.x - q.x, a.y - q.y) * M);
    console.log(JSON.stringify({ id, t: tick, x: +a.x.toFixed(5), y: +a.y.toFixed(5), cell: geoIndex(a.x, a.y), elev: +activeGeography().elevation[geoIndex(a.x, a.y)].toFixed(0), dBond: d({ x: a.bondX, y: a.bondY }), dTarget: a.motion ? d(a.motion.target) : null, det: a.detour ? [a.detour.hand, a.detour.steps, Math.round(a.detour.hitD * M)] : null, e: +a.energy.toFixed(1), sat: +a.satiety.toFixed(1), reached: a.forage?.reached ?? null, fed: a.forage?.fed ?? null, dPartner: p ? d(p) : null, intent: a.intent }));
  }
}
