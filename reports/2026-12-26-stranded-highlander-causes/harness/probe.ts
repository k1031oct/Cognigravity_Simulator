/** 自然走行の記録（src は変えない）：山の民を拍ごと、全員を1日ごと。窓の日は反抗者の体力の増減を呼び出し元ごとに集計 */
import { appendFileSync, writeFileSync } from 'node:fs';
import { fingerprint, newEngine } from './timescale/lib';
import { bandAt, levelOf } from '../src/models/Geography';
import type { WorldAgent } from '../src/models/WorldAgent';
const [seedS, daysS, out, winS] = process.argv.slice(2);
const seed = +seedS, days = +daysS, windows = new Set((winS ?? '').split(',').filter(Boolean).map(Number));
const e = newEngine(seed);
const beatF = `${out}.beats.csv`, dayF = `${out}.days.csv`, logF = `${out}.log`, ledF = `${out}.ledger.csv`;
writeFileSync(beatF, 'tick,id,x,y,level,band,energy,cap,satiety,ether,cycle,rrs,rebel,rebellion,partner,tx,ty,dist,rel,leave,detour,steps,hand,v,bond,bv,bseen,missed,appr,phase,job,intent\n');
writeFileSync(dayF, 'day,id,species,rebel,cycle,partner,x,y,band,energy,cap,emin,emax,path_m,span_m,detourBeats,blockedBeats,tidalBeats,feedBeats,rebelBeats,intent\n');
writeFileSync(logF, ''); writeFileSync(ledF, 'day,id,caller,plus,minus,n\n');
const f = (v: number, n = 5): string => v.toFixed(n);
type D = { x0: number; x1: number; y0: number; y1: number; px: number; py: number; path: number; emin: number; emax: number; det: number; blk: number; tid: number; feed: number; reb: number };
let acc = new Map<number, D>();
let led = new Map<string, { p: number; m: number; n: number }>();
const hooked = new Map<WorldAgent, true>();
Error.stackTraceLimit = 4;
function hook(a: WorldAgent): void {
  let v = a.energy;
  Object.defineProperty(a, 'energy', { configurable: true, enumerable: true, get: () => v, set(n: number) {
    const st = new Error().stack!.split('\n');
    const who = (st[2] ?? '').trim().replace(/^at /, '').split(' ')[0];
    const k = `${a.id},${who}`; const r = led.get(k) ?? { p: 0, m: 0, n: 0 };
    if (n > v) r.p += n - v; else r.m += v - n; r.n++; led.set(k, r); v = n; } });
  hooked.set(a, true);
}
function unhook(): void { for (const a of hooked.keys()) { const v = a.energy; Object.defineProperty(a, 'energy', { configurable: true, enumerable: true, writable: true, value: v }); } hooked.clear(); }
let buf = '';
const t0 = Date.now();
for (let d = 1; d <= days; d++) {
  acc = new Map();
  if (windows.has(d)) for (const a of e.getState().agents) if (a.species === 'highlander' && a.isRebel) hook(a);
  for (let b = 0; b < 240; b++) {
    const from = e.getState().tick; const blk0 = e.getState().space.stats.blockedMoves;
    while (e.getState().tick === from) e.stepParked();
    const s = e.getState(); void blk0;
    for (const a of s.agents) {
      let r = acc.get(a.id);
      if (!r) acc.set(a.id, (r = { x0: a.x, x1: a.x, y0: a.y, y1: a.y, px: a.x, py: a.y, path: 0, emin: a.energy, emax: a.energy, det: 0, blk: 0, tid: 0, feed: 0, reb: 0 }));
      r.x0 = Math.min(r.x0, a.x); r.x1 = Math.max(r.x1, a.x); r.y0 = Math.min(r.y0, a.y); r.y1 = Math.max(r.y1, a.y);
      r.path += Math.hypot(a.x - r.px, a.y - r.py); r.px = a.x; r.py = a.y; r.emin = Math.min(r.emin, a.energy); r.emax = Math.max(r.emax, a.energy);
      const band = bandAt(a.x, a.y); if (a.detour) r.det++; if (a.getZone() === 'tidal') r.tid++; if (a.species === 'highlander' ? band <= 2 : band >= 5) r.feed++; if (a.isRebel) r.reb++;
      if (a.species !== 'highlander') continue;
      const m = a.motion; const best = [...a.bondWith].sort((p, q) => q.v * Math.exp(-(s.tick - q.t) / 1000) - p.v * Math.exp(-(s.tick - p.t) / 1000))[0];
      buf += [s.tick, a.id, f(a.x), f(a.y), f(levelOf(a), 3), band, f(a.energy, 4), f(a.body.energyCap, 3), f(a.satiety, 2), f(a.etherealness, 2), a.cycleState, a.ridgeReturnStart, +a.isRebel, f(a.rebellion, 1), a.partnerId ?? '', m ? f(m.target.x) : '', m ? f(m.target.y) : '', m ? f(Math.hypot(m.target.x - a.x, m.target.y - a.y)) : '', m?.rel ?? '', m?.leave ? 1 : 0, a.detour ? 1 : 0, a.detour?.steps ?? '', a.detour?.hand ?? '', Math.hypot(a.vx, a.vy).toExponential(2), best?.id ?? '', best ? f(best.v, 2) : '', best?.seen ?? '', best?.missed ?? '', m?.approach?.o.id ?? '', a.lastCyclePhase, a.job ?? '', a.intent.replace(/,/g, ' ')].join(',') + '\n';
    }
  }
  unhook();
  appendFileSync(beatF, buf); buf = '';
  const s = e.getState(); const M = s.scale.sizeM;
  appendFileSync(dayF, s.agents.map((a) => { const r = acc.get(a.id)!; return [d, a.id, a.species, +a.isRebel, a.cycleState, a.partnerId ?? '', f(a.x), f(a.y), bandAt(a.x, a.y), f(a.energy, 2), f(a.body.energyCap, 2), f(r.emin, 2), f(r.emax, 2), f(r.path * M, 0), f(Math.hypot(r.x1 - r.x0, r.y1 - r.y0) * M, 0), r.det, r.blk, r.tid, r.feed, r.reb, a.intent.replace(/,/g, ' ')].join(','); }).join('\n') + '\n');
  for (const [k, v] of led) appendFileSync(ledF, `${d},${k},${f(v.p, 4)},${f(v.m, 4)},${v.n}\n`); led = new Map();
  const n = (sp: string): number => s.agents.filter((a) => a.species === sp).length;
  appendFileSync(logF, `${d} H${n('highlander')} A${n('abyssal')} U${n('human')} rebelH${s.agents.filter((a) => a.species === 'highlander' && a.isRebel).length} ${fingerprint(s)} ${((Date.now() - t0) / 1000).toFixed(0)}s\n`);
}
