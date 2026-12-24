/**
 * 異種の形成の接触蓄積：増分と閾値の配分の候補を式だけで比べる（世界を進めない。src は変えない）
 *  増分 = (土台 + W係数×(駆動+引力)) × (1 − 0.5×(摩擦+斥力)) × 残留の係数 × 倍率。薄れは src の BOND_FADE_TICKS
 *  実際の蓄積拍は、満潮の窓60拍で59拍、佇み69拍で69拍（formationDrivers の場面5・3 の実測）
 * 使い方: npx tsx scripts/formation/accumulationLevels.ts [シード=1000]
 */
import { newWorld } from './pair';
import { BOND_FADE_TICKS } from '../../src/engine/MateBonds';
import { mateDrive, mateFriction, wForce } from '../../src/engine/WForces';
import { clamp } from '../../src/utils/math';
import type { WorldAgent } from '../../src/models/WorldAgent';

declare const process: { argv: string[] };
interface Level { name: string; base: number; w: number; apart: number; rate: number; thr: number }
const now = { base: 0.35, w: 1.7, apart: 0.6, rate: 1, thr: 20 };
const LEVELS: Level[] = [
  { name: '現行', ...now },
  { name: 'A 増分全体×5/3', ...now, rate: 5 / 3 },
  { name: 'B 増分全体×2', ...now, rate: 2 },
  { name: 'C 閾値だけ 20→12', ...now, thr: 12 },
  { name: 'D 閾値だけ 20→10', ...now, thr: 10 },
  { name: 'E 折半 増分×1.4・閾値14', ...now, rate: 1.4, thr: 14 },
  { name: 'F 土台だけ 0.35→0.70', ...now, base: 0.7 },
  { name: 'G 残留でない時の係数だけ 0.6→1', ...now, apart: 1 },
];
const r = Math.exp(-1 / BOND_FADE_TICKS);
const beatsTo = (gain: number, thr: number): number => {
  let v = 0;
  for (let n = 1; n <= 5000; n++) if ((v = v * r + gain) >= thr) return n;
  return Infinity;
};
const reach = (gain: number, n: number): number => (gain * (1 - r ** n)) / (1 - r);
const terms = (a: WorldAgent, b: WorldAgent): [number, number] => {
  const f = wForce(a.w, b.w);
  return [mateDrive(a.w, b.w) + f.pull, clamp(mateFriction(a.w, b.w) + f.push, 0, 1)];
};
const { state } = newWorld(Number(process.argv[2] ?? 1000));
const pairs: [number, number][][] = [];
for (const h of state.agents) for (const a of state.agents)
  if (h.species === 'highlander' && a.species === 'abyssal' && h.sex !== a.sex) pairs.push([terms(h, a), terms(a, h)]);

console.log(`窓に収まるのに要る増分／閾値：59拍 ${(1 / reach(1, 59)).toFixed(5)}、60拍 ${(1 / reach(1, 60)).toFixed(5)}、69拍 ${(1 / reach(1, 69)).toFixed(5)}`);
console.log(`シード${process.argv[2] ?? 1000}・生成時の個体・異性の組 ${pairs.length}。「正しい推量」は互いの本物の W を正しく推量していると置いた参考（実際の推量ではない）`);
for (const l of LEVELS) {
  const gain = ([pull, fr]: [number, number], stranded = false): number => (l.base + l.w * pull) * (1 - 0.5 * fr) * (stranded ? 1 : l.apart) * l.rate;
  const none = gain([0, 0]);
  const need = pairs.map((p) => Math.max(...p.map((t) => beatsTo(gain(t), l.thr)))).sort((x, y) => x - y);
  const share = (n: number): string => ((100 * need.filter((x) => x <= n).length) / need.length).toFixed(1) + '%';
  console.log(JSON.stringify({
    候補: l.name, 閾値: l.thr, '推量なしの増分': +none.toFixed(4), '推量なしの拍': beatsTo(none, l.thr), '59拍で積む': +reach(none, 59).toFixed(2), '60拍で積む': +reach(none, 60).toFixed(2), '69拍で積む': +reach(none, 69).toFixed(2),
    双方残留の拍: beatsTo(gain([0, 0], true), l.thr), 式の上限の拍: beatsTo(gain([2, 0]), l.thr),
    '正しい推量の拍 10・50・90%・最大': [0.1, 0.5, 0.9, 1].map((q) => need[Math.min(need.length - 1, Math.floor(q * need.length))]), '59拍以内の組': share(59), '69拍以内の組': share(69),
  }));
}
