/**
 * 個体パーキングの早送りと刻み1の比較に使う生の数字（合否は出さない）。使い方：
 *   tsx scripts/timescale/parked.ts [シード=1000] [日=1] [exact|approx|fine=exact] [区切り=16] [approx で切る項目: sleep,stride,pace,body]
 *  exact は stepParked の既定（近似なし。移動は刻み1と同じ計算になるはず）、approx は近似あり（PARKED_APPROX。parked とも書ける）、fine は刻み1。日ごとに1行出す
 */
import { countOf, fingerprint, newEngine } from './lib';
import { PARKED_APPROX, type ParkedOptions, type ParkedStats } from '../../src/engine/ParkedMotion';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const days = Number(process.argv[3] ?? 1);
const mode = process.argv[4] === 'parked' ? 'approx' : (process.argv[4] ?? 'exact');
if (!['exact', 'approx', 'fine'].includes(mode)) throw new Error(`知らない形：${mode}`);
const options: Partial<ParkedOptions> = mode === 'approx' ? { ...PARKED_APPROX } : {};
if (process.argv[5]) options.refresh = Number(process.argv[5]);
for (const off of (process.argv[6] ?? '').split(',')) {
  if (off === 'sleep') options.sleep = false;
  if (off === 'stride') options.stride = false;
  if (off === 'pace') options.reusePace = false;
  if (off === 'body') options.bodyEveryTick = true;
}

const total = Math.round(days * 86400);
const engine = newEngine(seed);
const s = engine.getState();
let ids = new Map(s.agents.map((a) => [a.id, a.species as string]));
const deaths: Record<string, number> = { highlander: 0, abyssal: 0, human: 0 };
let born = 0;
const stats: ParkedStats = { moved: 0, slept: 0, strode: 0 };
let chunkMs = 0;
let beatMs = 0;
let tick = s.tick;
for (let t = 0; t < total; ) {
  const t0 = performance.now();
  let n = 1;
  if (mode === 'fine') engine.step(1);
  else n = engine.stepParked(total - t, options, stats).ticks;
  const ms = performance.now() - t0;
  t += n;
  if (s.tick !== tick) {
    tick = s.tick;
    beatMs += ms;
    const now = new Map(s.agents.map((a) => [a.id, a.species as string]));
    for (const [id, sp] of ids) if (!now.has(id)) deaths[sp]++;
    for (const id of now.keys()) if (!ids.has(id)) born++;
    ids = now;
  } else chunkMs += ms;
  if (t % 86400 === 0 || t === total || (days < 1 && t % 3600 === 0)) {
    const sum = (chunkMs + beatMs) / 1000;
    console.log(
      `${mode} シード ${seed} 日 ${+(t / 86400).toFixed(3)} 人口 ${s.agents.length} ${JSON.stringify(countOf(s))} 現れた ${born} 死亡 ${JSON.stringify(deaths)} ` +
        `脅威の出現 ${s.threatStats.appeared} 傷 ${JSON.stringify(s.threatEncounters.hitsOn)} ${fingerprint(s)} 累計 ${sum.toFixed(1)}秒（拍の Tick ${(beatMs / 1000).toFixed(1)}秒）`,
    );
  }
}
console.log(`個体×Tick：毎 Tick で進めた ${stats.moved}、眠り ${stats.slept}、一歩 ${stats.strode}`);
