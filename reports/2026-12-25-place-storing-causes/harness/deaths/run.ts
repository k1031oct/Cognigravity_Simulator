// 使い方: (copy の中で) npx tsx scripts/p2/run.ts シード 日 k 出力の接頭辞
import { writeFileSync, appendFileSync } from 'node:fs';
import { countOf, fingerprint, newEngine } from '../timescale/lib';
import { bandAt, elevationAt } from '../../src/models/Geography';
declare const process: { argv: string[]; env: Record<string, string | undefined> };
const [seed, days, k] = process.argv.slice(2, 5).map(Number);
const out = process.argv[5];
const g = globalThis as any;
g.__OFF = new Set((process.env.COG_OFF ?? '').split(',').filter(Boolean));
let day = 1;
const totals: Record<string, number>[] = [];
g.__E = (a: any, cat: string, d: number) => {
  if (a.species !== 'highlander' || !d) return;
  const e = (a.__e ||= {});
  e[cat] = (e[cat] || 0) + d;
  const t = (totals[day] ||= {});
  t[cat] = (t[cat] || 0) + d;
};
const engine = newEngine(seed);
const s: any = engine.getState();
const first = s.agents[0];
// k<10: 個体0の x に 1e-9×k（摂動A）。k>=10: 全個体の x,y に ±5e-8 の一様な揺らし（摂動B。乱数は k を種にした mulberry32、世界の乱数は使わない）
if (k < 10) first.x += 1e-9 * k;
else {
  let z = k >>> 0;
  const u = () => { z = (z + 0x6d2b79f5) >>> 0; let t = Math.imul(z ^ (z >>> 15), 1 | z); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (const a of s.agents) { a.x += 1e-7 * (u() - 0.5); a.y += 1e-7 * (u() - 0.5); }
}
const options = { sleep: false, stride: false, reusePace: false, bodyEveryTick: true };
const track = (a: any) => { if (a.__E0 === undefined) { a.__E0 = a.energy - Object.entries(a.__e || {}).filter(([c]) => !c.startsWith('info:') && !c.startsWith('n:')).reduce((t, [, v]) => t + (v as number), 0); a.__born = s.tick; } };
s.agents.forEach(track);
let live = new Map<any, any>(s.agents.map((a: any) => [a.id, a]));
const deaths: Record<string, number> = { highlander: 0, abyssal: 0, human: 0 };
let born = 0, tick = s.tick, hBeats = 0;
writeFileSync(out + '.txt', `seed ${seed} k ${k} off ${[...g.__OFF].join(',') || '-'} agent0 ${first.id} ${first.species}\n`);
writeFileSync(out + '.deaths.jsonl', '');
const pos: any[] = [];
const sizeM = s.scale.sizeM;
const t0 = performance.now();
const total = days * 86400;
let dayDeaths = 0;
for (let t = 0; t < total; ) {
  day = Math.floor(t / 86400) + 1;
  const n = engine.stepParked(total - t, options).ticks;
  t += n;
  if (s.tick !== tick) {
    tick = s.tick;
    const now = new Map<any, any>(s.agents.map((a: any) => [a.id, a]));
    for (const [id, a] of live) if (!now.has(id)) {
      deaths[a.species]++;
      if (a.species !== 'highlander') continue;
      dayDeaths++;
      const life: any = a.__e || {}, start: any = a.__d0 || {};
      const last: any = {};
      for (const c in life) last[c] = life[c] - (start[c] || 0);
      const sum = Object.entries(life).filter(([c]) => !c.startsWith('info:') && !c.startsWith('n:')).reduce((x, [, v]) => x + (v as number), 0);
      appendFileSync(out + '.deaths.jsonl', JSON.stringify({
        id, tick: s.tick, day, t, age: a.age, maxAge: a.maxAge,
        cause: a.energy <= 0 ? 'energy' : a.age >= a.maxAge ? 'age' : a.etherealness >= 100 ? 'ether' : 'other',
        threatRecent: s.tick - a.lastThreatHitTick <= 20,
        energy: a.energy, satiety: a.satiety, x: a.x, y: a.y, band: bandAt(a.x, a.y), elev: elevationAt(a.x, a.y),
        intent: a.intent, detour: !!a.detour, dHomeM: Math.hypot(a.x - a.homeX, a.y - a.homeY) * sizeM,
        dBondM: a.bondSet ? Math.hypot(a.x - a.bondX, a.y - a.bondY) * sizeM : null, partner: a.partnerId !== null,
        born: a.__born, E0: a.__E0, residual: a.energy - a.__E0 - sum, life, lastDay: last,
      }) + '\n');
    }
    for (const [id, a] of now) { if (!live.has(id)) born++; track(a); if (a.species === 'highlander') hBeats++; }
    live = now;
  }
  if (t % 86400 === 0) {
    const h = s.agents.filter((a: any) => a.species === 'highlander');
    appendFileSync(out + '.txt', JSON.stringify({
      day: t / 86400, pop: countOf(s), born, deaths, hDay: dayDeaths, fp: fingerprint(s), hBeats,
      hEnergy: h.reduce((x: number, a: any) => x + a.energy, 0) / h.length, hSat: h.reduce((x: number, a: any) => x + a.satiety, 0) / h.length,
      blocked: s.space.stats.blockedMoves, detours: s.space.stats.detoursBegun ?? null, hits: s.threatEncounters.hitsOn,
      stores: s.space.stores?.stats ?? null, totals: totals[t / 86400] || {}, sec: (performance.now() - t0) / 1000,
    }) + '\n');
    pos.push(s.agents.map((a: any) => [a.id, a.x, a.y, a.energy]));
    writeFileSync(out + '.pos.json', JSON.stringify(pos));
    for (const a of h) a.__d0 = { ...(a.__e || {}) };
    dayDeaths = 0; hBeats = 0;
  }
}
writeFileSync(out + '.alive.jsonl', s.agents.filter((a: any) => a.species === 'highlander').map((a: any) => {
  const life: any = a.__e || {};
  return JSON.stringify({ id: a.id, tick: s.tick, born: a.__born, energy: a.energy, satiety: a.satiety, x: a.x, y: a.y, elev: elevationAt(a.x, a.y), dHomeM: Math.hypot(a.x - a.homeX, a.y - a.homeY) * sizeM, detour: !!a.detour, life });
}).join('\n') + '\n');
appendFileSync(out + '.txt', 'done\n');
