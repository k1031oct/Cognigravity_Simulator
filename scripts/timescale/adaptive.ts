/**
 * 早送り（適応的な刻み）と刻み1の比較に使う生の数字。使い方：
 *   tsx scripts/timescale/adaptive.ts [シード=1000] [Tick=86400] [adaptive|fine=adaptive]
 * 両方のモードで同じ項目を出す。合否は出さない
 */
import { countOf, fingerprint, newEngine } from './lib';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const total = Number(process.argv[3] ?? 86400);
const fine = process.argv[4] === 'fine';

const engine = newEngine(seed);
const s = engine.getState();
let ids = new Map(s.agents.map((a) => [a.id, a.species as string]));
const deaths: Record<string, number> = { highlander: 0, abyssal: 0, human: 0 };
let born = 0;
let steps = 0;
let errors = 0;
const width: Record<string, { steps: number; ticks: number; hits: number }> = {};
const broke: Record<string, number> = {};
const hitsNow = (): number => Object.values(s.threatEncounters.hitsOn).reduce((p, q) => p + q, 0);
let sim = 0;
for (let t = 0; t < total; ) {
  const tick = s.tick;
  const hits = hitsNow();
  const t0 = performance.now();
  let n = 1;
  try {
    if (fine) engine.step(1);
    else {
      const r = engine.stepAdaptive(total - t);
      n = r.ticks;
      const k = r.activity.join('') || '静か';
      broke[k] = (broke[k] ?? 0) + 1;
    }
  } catch (e) {
    errors++;
    console.log(`エラー Tick ${t}: ${e instanceof Error ? e.stack : String(e)}`);
    break;
  }
  sim += performance.now() - t0;
  t += n;
  steps++;
  const w = (width[n] ??= { steps: 0, ticks: 0, hits: 0 });
  w.steps++;
  w.ticks += n;
  w.hits += hitsNow() - hits;
  if (s.tick !== tick) {
    const now = new Map(s.agents.map((a) => [a.id, a.species as string]));
    for (const [id, sp] of ids) if (!now.has(id)) deaths[sp]++;
    for (const id of now.keys()) if (!ids.has(id)) born++;
    ids = now;
  }
}
/** 粗い場（霧・熱・風）のハッシュ。拍が同じ暦秒に来ていれば刻み幅によらない */
const f = s.space.field;
let h = 0x811c9dc5;
for (const v of [f.mist, f.heat, f.windX, f.windY]) for (const c of Array.from(v).join(',')) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
console.log(`${fine ? '刻み1' : '早送り'} シード ${seed} ${total} Tick ステップ ${steps} エラー ${errors} 暦の日 ${s.calendarSec / 86400} 拍 ${s.tick}`);
console.log(`人口 ${JSON.stringify(countOf(s))} 新しく現れた個体 ${born} 死亡 ${JSON.stringify(deaths)} 脅威の出現 ${s.threatStats.appeared}`);
console.log(`傷 ${JSON.stringify(s.threatEncounters.hitsOn)} フィンガープリント ${fingerprint(s)} 粗い場 ${(h >>> 0).toString(16)}`);
console.log(`刻み幅ごと ${JSON.stringify(width)}`);
if (!fine) console.log(`静けさを破った条件（ステップ数） ${JSON.stringify(broke)}`);
console.log(`時間 ${(sim / 1000).toFixed(1)}秒 ${Math.round(total / (sim / 1000))} Tick/秒`);
