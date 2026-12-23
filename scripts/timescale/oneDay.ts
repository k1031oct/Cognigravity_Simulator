/**
 * 1ゲーム日（86,400 Tick）の行動確認。使い方：tsx scripts/timescale/oneDay.ts [シード=1000] [Tick=86400] [刻み=1]
 * 出すのは生の数字だけ（合否は出さない）
 */
import { countOf, fingerprint, newEngine } from './lib';
import { isNight, travelled } from './movement';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const total = Number(process.argv[3] ?? 86400);
const dt = Number(process.argv[4] ?? 1);

const engine = newEngine(seed);
const state = engine.getState();
const sizeM = state.scale.sizeM;
const start = countOf(state);
let errors = 0;
const prev = travelled(state);
const hours: Record<string, { m: number; n: number }>[] = Array.from({ length: 24 }, () => ({}));
let maxSpeed = 0;
const hitTick = new Map<number, number>();
let minHitGap = Infinity;
const deaths: Record<string, number> = { highlander: 0, abyssal: 0, human: 0 };
let births = 0;
let ids = new Map(state.agents.map((a) => [a.id, a.species]));
let lastTick = 0;
const t0 = performance.now();
for (let t = 0; t < total; ) {
  const n = Math.min(dt, total - t);
  try {
    engine.step(n);
  } catch (e) {
    errors++;
    if (errors <= 3) console.log(`エラー Tick ${t}: ${e instanceof Error ? e.stack : String(e)}`);
    if (errors > 20) break;
  }
  t += n;
  const h = Math.floor(((state.calendarSec - 1) % 86400) / 3600);
  for (const a of state.agents) {
    const p = prev.get(a.id);
    if (p) {
      const d = Math.hypot(a.x - p.x, a.y - p.y) * sizeM;
      const c = (hours[h][a.species] ??= { m: 0, n: 0 });
      c.m += d;
      c.n += n;
      if (d / n > maxSpeed && d < 20 * n) maxSpeed = d / n;
      p.x = a.x;
      p.y = a.y;
    } else prev.set(a.id, { x: a.x, y: a.y });
  }
  for (const th of state.threats)
    if (th.nextHitTick !== undefined) {
      const was = hitTick.get(th.id);
      if (was !== undefined && was !== th.nextHitTick) minHitGap = Math.min(minHitGap, th.nextHitTick - was);
      hitTick.set(th.id, th.nextHitTick);
    }
  if (state.tick !== lastTick) {
    lastTick = state.tick;
    const now = new Map(state.agents.map((a) => [a.id, a.species]));
    for (const [id, sp] of ids) if (!now.has(id)) deaths[sp]++;
    for (const id of now.keys()) if (!ids.has(id)) births++;
    ids = now;
  }
  if (t % 21600 < n) console.log(`Tick ${t}  拍 ${state.tick}  人口 ${JSON.stringify(countOf(state))}  脅威 ${state.threats.length}  ${fingerprint(state)}`);
}
const sec = (performance.now() - t0) / 1000;
console.log(`シード ${seed}  刻み ${dt}  ${total} Tick  ${sec.toFixed(1)}秒（測定込み） ${Math.round(total / sec)} Tick/秒`);
console.log(`エラー ${errors}  暦秒 ${state.calendarSec}  暦の日 ${state.calendarSec / 86400}  拍 ${state.tick}`);
console.log(`人口 始め ${JSON.stringify(start)} → 終わり ${JSON.stringify(countOf(state))}  新しく現れた ${births}  いなくなった ${JSON.stringify(deaths)}`);
console.log(`1 Tick の最大の移動 ${maxSpeed.toFixed(3)} m/秒  脅威の傷の間隔の最小 ${minHitGap} Tick  傷の数 ${JSON.stringify(state.threatEncounters.hitsOn)}`);
console.log('時  山の民 m/秒  海の民 m/秒  夜');
for (let h = 0; h < 24; h++) {
  const v = (s: string): string => (hours[h][s] ? (hours[h][s].m / hours[h][s].n).toFixed(4) : '-');
  console.log(`${String(h).padStart(2, '0')}  ${v('highlander')}  ${v('abyssal')}  ${isNight((h + 0.5) / 24) ? '夜' : ''}`);
}
const e: Record<string, number[]> = {};
for (const a of state.agents) (e[a.species] ??= []).push(a.energy, a.satiety);
for (const [s, v] of Object.entries(e)) {
  const n = v.length / 2;
  console.log(`${s}  体力の平均 ${(v.filter((_, i) => i % 2 === 0).reduce((p, q) => p + q, 0) / n).toFixed(1)}  食料値の平均 ${(v.filter((_, i) => i % 2 === 1).reduce((p, q) => p + q, 0) / n).toFixed(1)}`);
}
