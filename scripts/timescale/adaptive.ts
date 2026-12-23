/**
 * 適応的な早送りと細かい刻み（1秒）の比較。1ゲーム日ごとの生の数字と、先に置いた許容差の内か外か。
 * 使い方：tsx scripts/timescale/adaptive.ts [シード=1000] [日数=1] [fine|fast|both=both]
 * 許容差：人口 ±10%、種別 ±15%、死亡 ±25%（細かい刻みに対する割合）。傷は対象に入れない
 */
import { STEP_WIDTHS } from '../../src/engine/FastForward';
import type { SimulationEngine } from '../../src/engine/SimulationEngine';
import type { SimulationWorldState } from '../../src/models/WorldState';
import { countOf, fingerprint, newEngine } from './lib';

declare const process: { argv: string[] };
const TOLERANCE = { 人口: 0.1, 種別: 0.15, 死亡: 0.25 };
const DAY = 86400;
const seed = Number(process.argv[2] ?? 1000);
const days = Number(process.argv[3] ?? 1);
const mode = process.argv[4] ?? 'both';

interface Reading {
  pop: Record<string, number>;
  /** その日の数 */
  deaths: number;
  births: number;
  hits: number;
}

function run(fast: boolean): Reading[] {
  const e: SimulationEngine = newEngine(seed);
  const s: SimulationWorldState = e.getState();
  const out: Reading[] = [];
  let ids = new Set(s.agents.map((a) => a.id));
  let hits = 0;
  for (let d = 0; d < days; d++) {
    let deaths = 0;
    let births = 0;
    let steps = 0;
    const spent: Record<number, number> = {};
    const broken: Record<string, number> = {};
    let sec = 0;
    for (let t = 0; t < DAY; ) {
      const beat = s.tick;
      const t0 = performance.now();
      let n = 1;
      if (fast) {
        const r = e.stepFast(DAY - t);
        n = r.ticks;
        for (const k of r.broken) broken[k] = (broken[k] ?? 0) + 1;
        const w = STEP_WIDTHS.find((x) => x >= n) ?? n;
        spent[w] = (spent[w] ?? 0) + n;
      } else e.step();
      sec += (performance.now() - t0) / 1000;
      t += n;
      steps++;
      if (s.tick !== beat) {
        const now = new Set(s.agents.map((a) => a.id));
        for (const id of ids) if (!now.has(id)) deaths++;
        for (const id of now) if (!ids.has(id)) births++;
        ids = now;
      }
    }
    const h = Object.values(s.threatEncounters.hitsOn).reduce((p, q) => p + q, 0);
    out.push({ pop: countOf(s), deaths, births, hits: h - hits });
    hits = h;
    console.log(
      `${fast ? '早送り' : '刻み1 '} シード ${seed} ${d + 1}日目 歩 ${steps} ${Math.round(DAY / sec)} Tick/秒 ${fingerprint(s)} 人口 ${JSON.stringify(countOf(s))} 死亡 ${deaths} 現れた ${births} 傷 ${out[d].hits} 拍 ${s.tick} 暦秒 ${s.calendarSec}` +
        (fast ? ` 刻みごとの Tick ${JSON.stringify(spent)} 静けさを破った歩 ${JSON.stringify(broken)}` : '')
    );
  }
  return out;
}

const fine = mode === 'fast' ? null : run(false);
const fast = mode === 'fine' ? null : run(true);
if (fine && fast) {
  const line = (name: string, a: number, b: number, tol: number): void => {
    const diff = a === b ? 0 : a === 0 ? Infinity : (b - a) / a;
    console.log(`  ${name}: ${a} → ${b}（${(diff * 100).toFixed(1)}%） 許容差 ±${tol * 100}% の${Math.abs(diff) <= tol ? '内' : '外'}`);
  };
  const total = (r: Reading): number => Object.values(r.pop).reduce((p, q) => p + q, 0);
  for (let d = 0; d < days; d++) {
    console.log(`シード ${seed} ${d + 1}日目（刻み1 → 早送り）`);
    line('人口', total(fine[d]), total(fast[d]), TOLERANCE.人口);
    for (const sp of Object.keys(fine[d].pop)) line(`種別 ${sp}`, fine[d].pop[sp], fast[d].pop[sp], TOLERANCE.種別);
    line('その日の死亡', fine[d].deaths, fast[d].deaths, TOLERANCE.死亡);
    console.log(`  許容差の対象外：傷 ${fine[d].hits} → ${fast[d].hits}、現れた ${fine[d].births} → ${fast[d].births}`);
  }
}
