/** 自然走行の記録（src は変えない）。引数：木の根 シード 日数 出力。囲い・岩壁の升は実装側の PlaceMaps.noStart の写し（mask_<seed>.bin）で、両方の版で同じものを使う */
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
const [root, seedS, daysS, out, mask] = process.argv.slice(2);
const { newEngine, fingerprint } = await import(`${root}/scripts/timescale/lib.ts`);
const { bandAt } = await import(`${root}/src/models/Geography.ts`);
const { geoIndex } = await import(`${root}/src/models/geo/GeoGrid.ts`);
const m = readFileSync(mask);
const e = newEngine(+seedS);
let s = e.getState();
const founders = new Map<number, any>(s.agents.map((a: any) => [a.id, a]));
type R = { sp: string; founder: boolean; born: number; startMask: number; startBand: number; enc: number; run: number; maxRun: number; last: number; rebel: number; genesis: string; lastEnc: number; strandedRidge: number; ridge: number; noWay: number; path: Set<number> };
const rec = new Map<number, R>();
const look = (tick: number): void => { for (const a of s.agents) { const c = geoIndex(a.x, a.y); const inE = (m[c] & 2) !== 0; let r = rec.get(a.id);
  if (!r) rec.set(a.id, (r = { sp: a.species, founder: founders.has(a.id), born: tick, startMask: m[c], startBand: bandAt(a.x, a.y), enc: 0, run: 0, maxRun: 0, last: tick, rebel: 0, genesis: a.genesis, lastEnc: 0, strandedRidge: 0, ridge: 0, noWay: 0, path: new Set() }));
  r.last = tick; if (inE) { r.enc++; r.run++; r.maxRun = Math.max(r.maxRun, r.run); } else r.run = 0; if (a.isRebel) { r.rebel++; if (bandAt(a.x, a.y) <= 2) { r.ridge++; if (a.cycleState === 'stranded') r.strandedRidge++; } } r.noWay = Math.max(r.noWay, a.noWay?.length ?? 0); r.genesis = a.genesis; } };
look(0); writeFileSync(out + '.log', ''); const t0 = Date.now();
for (let d = 1; d <= +daysS; d++) {
  for (let b = 0; b < 240; b++) { const f = e.getState().tick; while (e.getState().tick === f) e.stepParked(); s = e.getState(); look((d - 1) * 240 + b + 1); }
  const n = (sp: string, f = false): number => s.agents.filter((a: any) => a.species === sp && (!f || founders.has(a.id))).length;
  const trapped = s.agents.filter((a: any) => a.species === 'highlander' && rec.get(a.id)!.run >= 240);
  appendFileSync(out + '.log', `${d}日 山${n('highlander')}(創世${n('highlander', true)}) 海${n('abyssal')}(創世${n('abyssal', true)}) 人${n('human')} 1日以上囲いの升にいる山の民${trapped.length}(創世${trapped.filter((a: any) => founders.has(a.id)).length}) ${fingerprint(s)} ${((Date.now() - t0) / 1000) | 0}s\n`);
  writeFileSync(out + '.json', JSON.stringify({ people: [...rec].map(([id, r]) => ({ id, ...r, path: undefined, alive: s.agents.some((a: any) => a.id === id) })), stats: s.space.stats, ind: (s as any).individual ?? null }));
}
