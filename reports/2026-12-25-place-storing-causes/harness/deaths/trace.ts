// 使い方: (p2_new の中で) COG_OFF=… npx tsx scripts/p2/trace.ts シード k 日数 出力。拍ごとの指紋と全個体の状態、蓄積で最初に採った拍を書く（摂動は run.ts の B と同じ）
import { appendFileSync, writeFileSync } from 'node:fs';
import { fingerprint, newEngine } from '../timescale/lib';
declare const process: { argv: string[]; env: Record<string, string | undefined> };
const [seed, k, days] = process.argv.slice(2, 5).map(Number);
const out = process.argv[5];
const g = globalThis as any;
g.__OFF = new Set((process.env.COG_OFF ?? '').split(',').filter(Boolean));
g.__E = () => {};
writeFileSync(out + '.fp', '');
writeFileSync(out + '.gather', '');
let n = 0;
g.__G = (s: any, a: any, got: number) => { if (n++ < 40) appendFileSync(out + '.gather', JSON.stringify({ tick: s.tick, id: a.id, species: a.species, x: a.x, y: a.y, got, energy: a.energy, intent: a.intent }) + '\n'); };
const engine = newEngine(seed);
const s: any = engine.getState();
let z = k >>> 0;
const u = () => { z = (z + 0x6d2b79f5) >>> 0; let t = Math.imul(z ^ (z >>> 15), 1 | z); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
for (const a of s.agents) { a.x += 1e-7 * (u() - 0.5); a.y += 1e-7 * (u() - 0.5); }
let tick = s.tick;
for (let t = 0; t < days * 86400; ) {
  t += engine.stepParked(days * 86400 - t, { sleep: false, stride: false, reusePace: false, bodyEveryTick: true }).ticks;
  if (s.tick !== tick) {
    tick = s.tick;
    appendFileSync(out + '.fp', JSON.stringify({ tick, t, fp: fingerprint(s), a: s.agents.map((a: any) => [a.id, a.species, a.x, a.y, a.energy, a.satiety, a.intent]) }) + '\n');
  }
}
