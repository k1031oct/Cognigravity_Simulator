/**
 * 本検証（docs/necessities-commerce-spec-2026-12-11.md 段階9）
 *
 * 使い方: tsx scripts/finalReport.ts [シード数] [Tick数] [目視用の書き出し先]
 *   既定は 4シード×8000Tick。速報は `tsx scripts/finalReport.ts 1 3000`。
 * 複数シード実測と同じ集計（人口・飢え・市隊商街道・三言語・協定と妨害・相続・3種族の社会）を、
 * 合否の判定なしで出力する。書き出し先を渡すと、建物数の推移と終了時の写しをシードごとに置く（inspection/）。
 */
import { runMultiSeedVerification } from './multiSeedVerification';
import { createInspection } from './inspection/collect';

const ALL = [1000, 1148, 1296, 1333, 1703, 2026, 4242, 7, 4446];
declare const process: { argv: string[] };
const n = Math.max(1, Math.min(ALL.length, Number(process.argv[2] ?? 4)));
const ticks = Math.max(100, Number(process.argv[3] ?? 8000));
const t0 = Date.now();
const look = process.argv[4] ? createInspection(process.argv[4]) : null;
runMultiSeedVerification(ALL.slice(0, n), ticks, false, look?.onSeedEnd, look?.onStep);
console.log(`     所要 ${((Date.now() - t0) / 1000).toFixed(0)}秒`);
