/**
 * ハーネスD：異種の組の蓄積が「接触の記憶にない」で止まる時、本人の器（8人）が何で埋まっているかを読む（読むだけ。instrument.patch を当てた作業木で走らせる）
 * 使い方: npx tsx reports/2026-12-25-unseparated-pairs/harness/contactCrowd.ts シード 拍 出力先
 * 数えるのは、記憶以外の蓄積の条件をすべて満たした本人の番だけ（Tick×組×向き）
 */
import { writeFileSync } from 'node:fs';
import { newEngine, fingerprint } from '../../../scripts/timescale/lib';
import { stepBeat } from '../../../scripts/timescale/clock';
import { perceivesPerson } from '../../../src/engine/InterpreterSense';
import type { WorldAgent } from '../../../src/models/WorldAgent';
import type { SimulationWorldState } from '../../../src/models/WorldState';

declare const process: { argv: string[] };
const [seed, beats, out] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4]];
/** Relations.liveStrength と同じ薄れ（600拍で 1/e） */
const live = (t: number, c: { strength: number; refreshed: number }): number => c.strength * Math.exp(-(t - c.refreshed) / 600);
interface Row { t: number; a: number; o: number; dir: string; known: boolean; n: number; min: number; mean: number; pend: number; crowd: number; crowdSp: Record<string, number>; presentInMemory: number; via: Record<string, number>; timer: number }
const rows: Row[] = [];
(globalThis as unknown as { __pairProbe: unknown }).__pairProbe = (s: SimulationWorldState, a: WorldAgent, o: WorldAgent, nascent: boolean, d: number, r: number, k: number): void => {
  if (!nascent || a.species === o.species || a.species === 'human' || o.species === 'human' || d >= 0.085 * k || d >= r) return;
  if (a.partnerId !== null || o.partnerId !== null || a.sex === o.sex || a.cooldown > 0 || o.cooldown > 0 || a.formerHuman || o.formerHuman) return;
  const h = a.species === 'highlander' ? a : o;
  const ab = h === a ? o : a;
  if (h.awareOf?.kind === 'abyssal' && h.awareOf.id !== ab.id) return;
  if (!perceivesPerson(s, a, o)) return;
  const near = s.agents.filter((x) => x !== a && Math.hypot(x.x - a.x, x.y - a.y) < Math.min(r, 0.085 * k) && perceivesPerson(s, a, x));
  const L = a.contacts.map((c) => live(s.tick, c));
  const tally = (xs: string[]): Record<string, number> => xs.reduce<Record<string, number>>((m, x) => ((m[x] = (m[x] ?? 0) + 1), m), {});
  rows.push({
    t: s.tick, a: a.id, o: o.id, dir: a === h ? '山→海' : '海→山', known: a.contacts.some((c) => c.fromId === o.id), n: a.contacts.length,
    min: +Math.min(...L).toFixed(3), mean: +(L.reduce((p, q) => p + q, 0) / Math.max(1, L.length)).toFixed(3), pend: +(a.seenPending.find((x) => x.fromId === o.id)?.strength ?? 0).toFixed(3),
    crowd: near.length, crowdSp: tally(near.map((x) => x.species + (x.species === 'highlander' ? `:${x.genesis}` : ''))), presentInMemory: near.filter((x) => a.contacts.some((c) => c.fromId === x.id)).length,
    via: tally(a.contacts.map((c) => c.via)), timer: h.genesisTimer,
  });
};
const e = newEngine(seed);
const t0 = performance.now();
for (let i = 1; i <= beats; i++) {
  stepBeat(e);
  if (i % 100 === 0) {
    console.log(JSON.stringify({ 拍: i, 指紋: fingerprint(e.getState()), 行: rows.length, 秒: +((performance.now() - t0) / 1000).toFixed(0) }));
    writeFileSync(out, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  }
}
