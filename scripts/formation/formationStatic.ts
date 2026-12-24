/**
 * 異種の形成停止の切り分け：静的計算（世界を1拍も進めない。src は読むだけ）
 *  A 蓄積の式から閾値までの拍数　B 潮の相（感じた潮）の長さ　C 拍あたりの歩みと、接触圏を出るまでの拍　D 生成時の個体の W から、変更前（本物の W）の増分の分布
 * 変換前の版（git worktree の 0c5d320）でも同じファイルを置いて走らせる。版の違いは存在する関数だけで分ける。
 * 使い方: npx tsx scripts/formation/formationStatic.ts [シード=1000]
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { computeEnvClocks } from '../../src/models/WorldState';
import { feltTide } from '../../src/engine/space/Perception';
import { BOND_FADE_TICKS } from '../../src/engine/MateBonds';
import { mateDrive, mateFriction, wForce } from '../../src/engine/WForces';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const say = (k: string, o: unknown): void => console.log(`${k} ${JSON.stringify(o)}`);

/* A：毎拍 gain、拍の間の薄れ exp(-1/1000)。src の CROSS_BOND_THRESHOLD（公開されていない）の写し */
const THRESHOLD = 20;
const beatsTo = (gain: number, thr = THRESHOLD): number => {
  const r = Math.exp(-1 / BOND_FADE_TICKS);
  let v = 0;
  for (let n = 1; n <= 5000; n++) {
    v = v * r + gain;
    if (v >= thr) return n;
  }
  return Infinity;
};
const reach = (gain: number, n: number): number => { const r = Math.exp(-1 / BOND_FADE_TICKS); return (gain * (1 - r ** n)) / (1 - r); };
const needed = (n: number): number => THRESHOLD / reach(1, n);
say('A 増分と拍', { '推量なし 0.35×0.6': [0.21, beatsTo(0.21)], '双方残留 0.35×1': [0.35, beatsTo(0.35)], '上限 (0.35+1.7×2)×0.6': [2.25, beatsTo(2.25)] });
say('A 窓の中で積める量（推量なし）', { '佇み69拍': +reach(0.21, 69).toFixed(2), '満潮60拍': +reach(0.21, 60).toFixed(2) });
say('A 窓の中で届くのに要る増分/拍', { '佇み69拍': +needed(69).toFixed(4), '満潮60拍': +needed(60).toFixed(4) });

/* B：感じた潮が満潮（海の民の線 0.52 より上）である連続の拍。変換前は tick、後は calendarSec から */
{
  const runs: string[] = [];
  let from = 0;
  let high = false;
  for (let n = 1; n <= 480; n++) {
    const env = computeEnvClocks({ tick: n, calendarSec: (n - 1) * 360 + 1, mistBoost: 0 } as never);
    const now = feltTide(env) > 0.52;
    if (n === 1) high = now;
    else if (now !== high) { runs.push(`${high ? '満' : '干'}${from + 1}-${n - 1}(${n - 1 - from})`); from = n - 1; high = now; }
  }
  say('B 感じた潮の相', runs);
}

/* C：静止から目標へ押し続けた時の歩み（足元の倍率1、速さ係数 sf） */
{
  const M = 6100;
  const D = 0.84;
  const legs: [string, number, number][] = [['変換前 0.0045・1 Tick/拍', 0.0045, 1], ['変換後 0.0000328・360 Tick/拍', 0.0000328, 360]];
  for (const [name, push, n] of legs) {
    const out: Record<string, unknown> = { '定常 m/拍': +((push * D) / (1 - D) * M * n).toFixed(1) };
    for (const sf of [0.8, 1, 1.25]) {
      let v = 0, x = 0;
      const at: number[] = [];
      for (let b = 0; b < 6; b++) {
        for (let i = 0; i < n; i++) { v = (v + push * sf) * D; x += v; }
        at.push(+(x * M).toFixed(0));
      }
      out[`速さ係数${sf}：1〜6拍後の m`] = at;
    }
    say(`C ${name}`, out);
  }
  say('C 接触圏の m', { '蓄積 0.085k': 0.085 * 1600, '影響圏 0.075√scale k（scale 1／4.5）': [0.075 * 1600, Math.min(136, +(0.075 * Math.sqrt(4.5) * 1600).toFixed(0))], '目撃 deedSee': 150, '押す力の止まる 0.015': 0.015 * M });
}

/* D：生成直後の世界（進めない）の山の民×海の民。判断24（9d70561）前の式は本物の W、今は推量（なければ W の項0） */
{
  const s = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed).getState();
  const H = s.agents.filter((a) => a.species === 'highlander');
  const A = s.agents.filter((a) => a.species === 'abyssal');
  const g: number[] = [];
  const pair: number[] = [];
  const clamp1 = (v: number): number => Math.max(0, Math.min(1, v));
  const gain = (a: typeof H[0], b: typeof H[0]): number => {
    const f = wForce(a.w, b.w);
    return (0.35 + 1.7 * (mateDrive(a.w, b.w) + f.pull)) * (1 - 0.5 * clamp1(mateFriction(a.w, b.w) + f.push)) * 0.6;
  };
  for (const h of H) for (const a of A) if (h.sex !== a.sex) { const x = gain(h, a), y = gain(a, h); g.push(x, y); pair.push(Math.min(x, y)); }
  const q = (v: number[], p: number): number => +[...v].sort((x, y) => x - y)[Math.min(v.length - 1, Math.floor(p * v.length))].toFixed(3);
  say(`D シード${seed} 本物の W で読んだ時の増分/拍 10・50・90%`, { 片側: [q(g, 0.1), q(g, 0.5), q(g, 0.9)], '組の遅い側': [q(pair, 0.1), q(pair, 0.5), q(pair, 0.9)], 組: pair.length });
  const share = (n: number): string => ((100 * pair.filter((x) => beatsTo(x) <= n).length) / pair.length).toFixed(1) + '%';
  say('D 居続ければ双方が閾値に届く組の割合（本物の W）', { '60拍以内': share(60), '69拍以内': share(69), '101拍以内': share(101) });
}
