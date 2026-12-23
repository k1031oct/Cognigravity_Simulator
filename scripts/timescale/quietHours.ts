/** 静けさの内訳：1時間ごとの歩の数・静けさを破った条件・平均の移動量・動いている個体の割合。使い方：tsx scripts/timescale/quietHours.ts [シード=1000] [fine|fast=fast] [Tick=86400] */
import { newEngine } from './lib';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const fast = (process.argv[3] ?? 'fast') === 'fast';
const total = Number(process.argv[4] ?? 86400);
const e = newEngine(seed);
const s = e.getState();
const M = s.scale.sizeM;
for (let h = 0; h * 3600 < total; h++) {
  const end = Math.min(total, (h + 1) * 3600);
  const why: Record<string, number> = {};
  let steps = 0;
  let moved = 0;
  let share = 0;
  let quietAB = 0;
  while (s.motionTick < end) {
    const p = new Map(s.agents.map((a) => [a, [a.x, a.y]]));
    const t0 = s.motionTick;
    if (fast) for (const k of e.stepFast(end - s.motionTick).broken) why[k] = (why[k] ?? 0) + 1;
    else e.step();
    const n = s.motionTick - t0;
    steps++;
    let d = 0;
    for (const [a, q] of p) d += Math.hypot(a.x - q[0], a.y - q[1]) * M;
    const mean = d / p.size / n;
    const mv = s.agents.filter((a) => Math.hypot(a.vx, a.vy) * M >= 0.3).length / s.agents.length;
    moved += mean * n;
    share += mv * n;
    if (mean < 0.02 && mv < 0.02) quietAB += n;
  }
  console.log(`${String(h).padStart(2, '0')}時 歩 ${steps} 平均 ${(moved / 3600).toFixed(4)} m/秒 0.3m/秒以上 ${((share / 3600) * 100).toFixed(1)}% (a)(b)が静かな Tick ${quietAB} 破った条件 ${JSON.stringify(why)}`);
}
