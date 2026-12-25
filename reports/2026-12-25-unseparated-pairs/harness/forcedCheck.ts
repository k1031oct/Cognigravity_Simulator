/**
 * 追跡の論理の確認（強制した状態。実走の事例ではない）：意識直後の山の民と海の民を同じ所に置き、
 * 呼び口の記録から求めた値と、状態の蓄積が一致するかを確かめる。instrument.patch を当てた作業木で実行する
 * 使い方: npx tsx .../forcedCheck.ts 出力先 [拍=80]
 */
import { mkdirSync } from 'node:fs';
import { newWorld, place, beat } from '../../../scripts/formation/pair';
import { fingerprint } from '../../../scripts/timescale/lib';
import { mateConsentSummary } from '../../../src/engine/MateConsentMeter';
import { Tracker } from './track';

declare const process: { argv: string[] };
const out = process.argv[2];
const beats = Number(process.argv[3] ?? 80);
mkdirSync(out, { recursive: true });
const run = (instrumented: boolean): { fp: string; tracker: Tracker | null; offers: number } => {
  const p = place(newWorld(1598), 20, ['highlander', 'abyssal'], 0.45, 7);
  p.f.genesis = 'conscious';
  p.f.genesisTimer = 0;
  p.f.awareOf = { kind: 'abyssal', id: p.m.id };
  p.f.awareX = p.m.x;
  p.f.awareY = p.m.y;
  p.f.awareSeen = p.state.tick;
  const tracker = instrumented ? new Tracker(out) : null;
  if (!instrumented) (globalThis as Record<string, unknown>).__pairProbe = undefined;
  for (let i = 0; i < beats; i++) {
    // 強制：動作の Tick ごとに男を女のそばへ戻す（離れると蓄積しないため）
    beat(p, [p.f, p.m], () => {
      p.m.x = p.f.x + 0.0005;
      p.m.y = p.f.y;
      tracker?.beginStep(p.state);
    });
    tracker?.endBeat(p.state);
  }
  return { fp: fingerprint(p.state), tracker, offers: mateConsentSummary(p.state).offers };
};
const a = run(false);
const b = run(true);
console.log('指紋 呼び口なし', a.fp, '呼び口あり', b.fp, a.fp === b.fp ? '一致' : '不一致', '申し出', a.offers, b.offers);
const sum = b.tracker!.summary() as { pairs: { perBeat?: unknown[]; offers: unknown[]; formed: number | null; ha: unknown; ah: unknown }[]; formations: { snapshot: { roundTrip: boolean; diffKeys: string[]; keys: number }; static: unknown; tick: number }[]; after: unknown };
for (const x of sum.pairs) {
  const { perBeat, ...rest } = x as Record<string, unknown> & { perBeat?: { t: number; ha: { acc: boolean; v: number; gain: number; vBefore: number | null }; ah: { acc: boolean; v: number; gain: number; vBefore: number | null } }[] };
  console.log(JSON.stringify(rest));
  // 照合：蓄積した拍は v ＝ 直前の v ＋ gain（成立で記録が空になった拍を除く）
  let n = 0;
  let worst = 0;
  for (const r of perBeat ?? []) for (const d of [r.ha, r.ah]) if (d.acc && d.v > 0 && d.vBefore! > 0) (n++, (worst = Math.max(worst, Math.abs(d.v - (d.vBefore! + d.gain)))));
  console.log('v の照合 件数', n, '最大の差', worst);
}
for (const f of sum.formations) console.log('成立 tick', f.tick, '写しの往復', f.snapshot.roundTrip, f.snapshot.keys, JSON.stringify(f.snapshot.diffKeys), JSON.stringify(f.static));
console.log('成立後', JSON.stringify(sum.after));
