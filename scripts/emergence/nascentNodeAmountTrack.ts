/**
 * 既存の代謝の対象外の山の民（原型・人型・意識直後：genesis !== 'climbed'）の、本人のいる場所の霧の濃さと、届く範囲の潮珀の結節の量の測定。
 * **測定のみ・src を変えない・判断へ戻さない**。判断26の「割合」の取り方（結節の量の尺度）をユーザーが決めるための生の数字。
 * 使い方: npx tsx scripts/emergence/nascentNodeAmountTrack.ts <seed> <ticks>
 * runOne.ts と同じ条件（三機構すべて有効）。各拍（stepBeat）の後に外から数える。
 * 霧：本人の足元 a.spatial.mist（sensed のときだけ。場は 0〜1 に切られている CoarseField.ts:66）。
 * 結節：既存の2つの距離の定義を写して数える（値は既存の定数を写しただけ）
 *   - 0.07：NascentBody の AWARENESS_TOUCH（本人から結節までの直線距離 Math.hypot ≦ 0.07）
 *   - 0.1：NativeMetabolism の SHIOHAKU_REACH（x・y それぞれの差 ≦ 0.1。feedHighlander の走査と同じ形）
 *   それぞれ範囲内の結節の数・value の合計・value の最大（測定の都合で世界の結節を外から走査）。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { setMeterCompare } from '../../src/engine/MeterScope';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { stepBeat } from '../timescale/clock';

declare const process: { argv: string[]; env: Record<string, string | undefined> };
setMeterCompare(process.env.METER_COMPARE !== '0');
const [seedArg, ticksArg] = process.argv.slice(2);
const seed = Number(seedArg ?? 1000);
const ticks = Number(ticksArg ?? 3000);
setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const state = engine.getState();

type G = 'prototype' | 'humanoid' | 'conscious';
type Acc = { ticks: number; withNode: number; countHist: Record<string, number>; sumHist: Record<string, number>; maxSum: number; maxOne: number };
const mk = (): Acc => ({ ticks: 0, withNode: 0, countHist: {}, sumHist: {}, maxSum: 0, maxOne: 0 });
const acc: Record<string, Acc> = {};
const mistHist: Record<G, Record<string, number>> = { prototype: {}, humanoid: {}, conscious: {} };
let unsensed: Record<G, number> = { prototype: 0, humanoid: 0, conscious: 0 };
const bump = (o: Record<string, number>, k: string, v = 1): void => {
  o[k] = (o[k] ?? 0) + v;
};
const sumBucket = (s: number): string => (s <= 0 ? '0' : s <= 13 ? '(0,13]' : s <= 26 ? '(13,26]' : s <= 52 ? '(26,52]' : s <= 104 ? '(52,104]' : '>104');
const cntBucket = (n: number): string => (n <= 4 ? String(n) : n <= 9 ? '5-9' : n <= 19 ? '10-19' : '20+');
let worldMin = Infinity;
let worldMax = 0;
for (let i = 0; i < ticks; i++) {
  stepBeat(engine);
  for (const n of state.shiohakuNodes) {
    if (n.value > 0) worldMin = Math.min(worldMin, n.value);
    worldMax = Math.max(worldMax, n.value);
  }
  for (const a of state.agents as WorldAgent[]) {
    if (a.species !== 'highlander' || a.genesis === 'climbed') continue;
    const g = a.genesis as G;
    if (a.spatial.sensed) bump(mistHist[g], (Math.floor(Math.min(0.999, a.spatial.mist) * 10) / 10).toFixed(1));
    else unsensed[g]++;
    for (const [label, inReach] of [
      ['0.07直線', (x: number, y: number) => Math.hypot(x - a.x, y - a.y) <= 0.07],
      ['0.1箱', (x: number, y: number) => Math.abs(x - a.x) <= 0.1 && Math.abs(y - a.y) <= 0.1],
    ] as const) {
      const k = `${g}:${label}`;
      const o = (acc[k] ??= mk());
      let c = 0;
      let s = 0;
      let m = 0;
      for (const n of state.shiohakuNodes) {
        if (n.value <= 0 || !inReach(n.x, n.y)) continue;
        c++;
        s += n.value;
        m = Math.max(m, n.value);
      }
      o.ticks++;
      if (c > 0) o.withNode++;
      bump(o.countHist, cntBucket(c));
      bump(o.sumHist, sumBucket(s));
      o.maxSum = Math.max(o.maxSum, s);
      o.maxOne = Math.max(o.maxOne, m);
    }
  }
}
console.log(JSON.stringify({ seed, ticks, worldNodeValueSeen: { min: worldMin, max: worldMax }, mistAtFeetHistogram: mistHist, unsensedTicks: unsensed, nodesInReach: acc }, null, 1));
