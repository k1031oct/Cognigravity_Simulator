/**
 * 刻み1の費用の内訳：拍の Tick と移動だけの Tick の時間、拍の時点の個体の状態（力がなく止まっている・近くに誰もいない）。
 * 使い方：tsx scripts/timescale/cost.ts [シード=1000] [Tick=86400]
 */
import { newEngine } from './lib';
import { forceScale, minSpaceOf } from '../../src/models/AgentMotion';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const total = Number(process.argv[3] ?? 86400);
const engine = newEngine(seed);
const s = engine.getState();
let beatMs = 0;
let moveMs = 0;
let beats = 0;
let samples = 0;
let resting = 0;
let alone = 0;
let reacting = 0;
let withThreat = 0;
for (let t = 0; t < total; t++) {
  const tick = s.tick;
  const t0 = performance.now();
  engine.step(1);
  const ms = performance.now() - t0;
  if (s.tick !== tick) {
    beatMs += ms;
    beats++;
  } else moveMs += ms;
  // 拍と拍の中ほどで標本を取る
  if (t % 360 === 180) {
    const k = forceScale(s);
    for (const a of s.agents) {
      samples++;
      if (Math.hypot(a.vx, a.vy) < 1e-7) resting++;
      const reach = minSpaceOf(0, 1, a.getRepulsion(), k);
      if (!s.agents.some((o) => o !== a && o.id !== a.partnerId && Math.hypot(o.x - a.x, o.y - a.y) < reach)) alone++;
      if (s.reactionGoals.has(a.id)) reacting++;
    }
    if (s.threats.length > 0) withThreat++;
  }
}
const pct = (n: number): string => `${((100 * n) / samples).toFixed(1)}%`;
console.log(`シード ${seed} ${total} Tick 人口 ${s.agents.length}`);
console.log(`拍の Tick ${beats}回 ${(beatMs / 1000).toFixed(1)}秒（1回 ${(beatMs / beats).toFixed(1)}ms）  移動だけの Tick ${total - beats}回 ${(moveMs / 1000).toFixed(1)}秒`);
console.log(`個体の標本：速度がほぼ0 ${pct(resting)}  間合いの半径内に誰もいない ${pct(alone)}  反応の目標あり ${pct(reacting)}  脅威のいた標本時刻 ${withThreat}/${Math.floor(total / 360)}`);
