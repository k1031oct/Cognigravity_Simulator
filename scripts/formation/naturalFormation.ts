/**
 * 手を加えない世界を短く走らせ、申し出・成立の件数を数える（測定のみ）
 * 使い方: npx tsx scripts/formation/naturalFormation.ts [シード=1598] [拍=1500]
 */
import { newEngine, fingerprint, countOf } from '../timescale/lib';
import { stepBeat } from '../timescale/clock';
import { meterOf } from '../../src/engine/EmergenceMeter';
import { mateConsentSummary } from '../../src/engine/MateConsentMeter';

declare const process: { argv: string[] };
const [seed, beats] = [Number(process.argv[2] ?? 1598), Number(process.argv[3] ?? 1500)];
const e = newEngine(seed);
const t0 = performance.now();
let consciousBeats = 0;
const partnered = new Set<string>();
let bestLive = 0;
let births = 0;
const seenHumans = new Set<number>();
for (let i = 1; i <= beats; i++) {
  stepBeat(e);
  const s = e.getState();
  for (const a of s.agents) {
    if (a.species === 'highlander' && a.genesis === 'conscious') consciousBeats++;
    if (a.partnerId !== null) partnered.add([a.id, a.partnerId].sort((x, y) => x - y).join('-'));
    for (const b of a.bondWith) if (b.t === s.tick) bestLive = Math.max(bestLive, b.v);
    if (a.species === 'human' && !seenHumans.has(a.id)) { seenHumans.add(a.id); births++; }
  }
  if (i % 100 === 0 || i === beats) {
    console.log(JSON.stringify({ 拍: i, 人数: countOf(s), 意識直後の延べ拍: consciousBeats, 申し出: mateConsentSummary(s).offers, 成立した組の累計: partnered.size, 蓄積の最大: +bestLive.toFixed(2), 懐胎中: s.agents.filter((a) => a.gestationTimer > 0).length, 拠点を持つ伴侶: s.agents.filter((a) => a.partnerId !== null && a.dwelling).length, 人間の出現: births, 指紋: fingerprint(s), 秒: +((performance.now() - t0) / 1000).toFixed(0) }));
  }
}
const s = e.getState();
console.log('申し出の行方', JSON.stringify(mateConsentSummary(s).byKind));
const found: Record<string, number> = {};
const walk = (o: unknown, path: string, d: number): void => {
  if (!o || typeof o !== 'object' || d > 4) return;
  const entries = o instanceof Map ? [...o.entries()] : Object.entries(o);
  for (const [k, v] of entries) {
    if (typeof v === 'number' && /意識直後|相互同意|申し出|mate:|蓄積/.test(`${path}${String(k)}`)) found[`${path}${String(k)}`] = +v.toFixed(2);
    else walk(v, `${path}${String(k)}/`, d + 1);
  }
};
walk(meterOf(s), '', 0);
console.log('測定の欄', JSON.stringify(found, null, 1));
