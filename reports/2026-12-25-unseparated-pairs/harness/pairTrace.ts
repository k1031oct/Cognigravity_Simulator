/**
 * ハーネスA：手を加えない実走を追跡する（instrument.patch を当てた作業木の中で実行する）。
 * 使い方: npx tsx reports/2026-12-25-unseparated-pairs/harness/pairTrace.ts シード 拍 出力先 parked|step [介入の拍=0]
 * 介入の拍>0 なら、拍まで終えた後、同じプロセスで、生きて伴侶のままの成立組の年齢を双方 0.3×maxAge にして追う（強制した状態）
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { newEngine, fingerprint } from '../../../scripts/timescale/lib';
import { mateConsentSummary } from '../../../src/engine/MateConsentMeter';
import { Tracker } from './track';
import { StageTracker } from './lib';

declare const process: { argv: string[] };
const [seed, beats] = [Number(process.argv[2]), Number(process.argv[3])];
const out = process.argv[4];
const parked = process.argv[5] === 'parked';
const extra = Number(process.argv[6] ?? 0);
mkdirSync(out, { recursive: true });
const e = newEngine(seed);
const tracker = new Tracker(out);
writeFileSync(`${out}/after.jsonl`, '');
const t0 = performance.now();
const run = (): void => {
  const s = e.getState();
  const from = s.tick;
  while (e.getState().tick === from) {
    tracker.beginStep(e.getState());
    if (parked) e.stepParked();
    else e.step();
  }
  tracker.endBeat(e.getState());
};
for (let i = 1; i <= beats; i++) {
  run();
  if (i % 100 === 0 || i === beats) console.log(JSON.stringify({ 拍: i, 指紋: fingerprint(e.getState()), 追跡の組: tracker.pairs.size, 申し出: mateConsentSummary(e.getState()).offers, 成立: tracker.formations.length, 秒: +((performance.now() - t0) / 1000).toFixed(0) }));
  if (i % 300 === 0) writeFileSync(`${out}/summary.json`, JSON.stringify(tracker.summary()));
}
const s = e.getState();
writeFileSync(`${out}/summary.json`, JSON.stringify({ seed, beats, parked, fingerprint: fingerprint(s), mateConsent: mateConsentSummary(s), ...tracker.summary() }));
console.log('申し出の行方', JSON.stringify(mateConsentSummary(s)));

if (extra > 0) {
  const targets: StageTracker[] = [];
  const excluded: unknown[] = [];
  for (const f of tracker.formations) {
    const a = s.agents.find((x) => x.id === f.female);
    const b = s.agents.find((x) => x.id === f.male);
    if (!a || !b || a.partnerId !== b.id) {
      excluded.push({ pair: f.pair, female: !!a, male: !!b, partnered: !!a && !!b && a.partnerId === b.id });
      continue;
    }
    const before = { f: { age: a.age, maxAge: a.maxAge, basePlan: !!a.basePlan, dwelling: !!a.dwelling }, m: { age: b.age, maxAge: b.maxAge, basePlan: !!b.basePlan, dwelling: !!b.dwelling } };
    a.age = Math.round(a.maxAge * 0.3);
    b.age = Math.round(b.maxAge * 0.3);
    console.log('介入の対象', f.pair, JSON.stringify(before));
    targets.push(new StageTracker(s, a.id, b.id));
  }
  console.log('介入の対象外', JSON.stringify(excluded));
  const done = new Set<StageTracker>();
  const write = (): void => writeFileSync(`${out}/intervention.json`, JSON.stringify({ forced: '年齢を双方 0.3×maxAge（拍' + beats + 'の後）', excluded, pairs: targets.map((t) => t.report(e.getState())) }, null, 1));
  for (let i = 1; i <= extra && done.size < targets.length; i++) {
    run();
    for (const t of targets) {
      if (done.has(t)) continue;
      t.observe(e.getState());
      if (t.first['懐胎'] !== undefined) done.add(t);
    }
    if (i % 100 === 0 || i === extra) {
      console.log(JSON.stringify({ 介入後の拍: i, 秒: +((performance.now() - t0) / 1000).toFixed(0), 段: targets.map((t) => ({ 組: `${t.f}+${t.m}`, ...t.first })) }));
      write();
    }
  }
  write();
}
console.log('完了', +((performance.now() - t0) / 1000).toFixed(0));
