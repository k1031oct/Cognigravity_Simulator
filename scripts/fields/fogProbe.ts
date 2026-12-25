/**
 * 霧の場だけを暦の日数ぶん進めて、総量と分布を測る（民・生態系は動かさない）。使い方：tsx scripts/fields/fogProbe.ts [シード=1000] [日数=3]
 * 前後の比較のため、足した場（湿り気・気温）がない版でも動く
 */
import { computeEnvClocks, createInitialWorldState } from '../../src/models/WorldState';
import * as Coarse from '../../src/engine/space/CoarseField';
import { COARSE_CELLS, COARSE_COLS, COARSE_PER_X, COARSE_PER_Y } from '../../src/models/SpaceTypes';
import { bandAt, elementAt, geographyFor, inHomeland } from '../../src/models/Geography';
import { BEAT_SECONDS } from '../../src/data/timeScale';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const days = Number(process.argv[3] ?? 3);
const state = createInitialWorldState(seed);
geographyFor(seed);
const f = state.space.field;
const at = (i: number): { x: number; y: number } => ({ x: ((i % COARSE_COLS) + 0.5) / COARSE_PER_X, y: (Math.floor(i / COARSE_COLS) + 0.5) / COARSE_PER_Y });
const groups: Record<string, number[]> = {};
const put = (k: string, i: number): void => { (groups[k] ??= []).push(i); };
for (let i = 0; i < COARSE_CELLS; i++) {
  const p = at(i);
  const b = bandAt(p.x, p.y);
  put('世界', i);
  put(`世界 帯${b}`, i);
  if (elementAt(p.x, p.y) === 'jungle') put('世界 密林', i);
  if (b <= 2) put(f.hollow[i] > 0.65 ? '世界 山の窪地' : f.hollow[i] < 0.35 ? '世界 山の尾根' : '世界 山の中ほど', i);
  if (inHomeland(p)) {
    put('故郷', i);
    put(`故郷 帯${b}`, i);
  }
}
const sum: Record<string, { m: number; peak: number; thick: number; n: number }> = {};
const T = (Coarse as unknown as { temperatureAt?: (s: number, i: number, h: number, d: number) => number }).temperatureAt;
let cost = 0;
let storm = 0;
let samples = 0;
let tMin = Infinity;
let tMax = -Infinity;
let windy = 0;
for (let t = 1; t <= days * 240; t++) {
  state.tick = t;
  state.calendarSec = t * BEAT_SECONDS;
  const env = computeEnvClocks(state, false);
  const t0 = performance.now();
  Coarse.stepCoarseField(state.space, env, seed, t);
  cost += performance.now() - t0;
  if (t <= (days - 1) * 240) continue;
  for (const k of Object.keys(groups)) {
    let m = 0;
    let thick = 0;
    for (const i of groups[k]) {
      m += f.mist[i];
      if (f.mist[i] > 0.45) thick++;
    }
    const s = (sum[k] ??= { m: 0, peak: 0, thick: 0, n: 0 });
    m /= groups[k].length;
    s.m += m;
    s.peak = Math.max(s.peak, m);
    s.thick += thick / groups[k].length;
    s.n++;
  }
  for (const i of groups['故郷']) {
    samples++;
    const w = Coarse.windSpeedAt(f, i);
    if (w >= 0.55) windy++;
    if (T) {
      const c = T(seed, i, f.heat[i], (t / 240) % 365);
      tMin = Math.min(tMin, c);
      tMax = Math.max(tMax, c);
      if (w >= 0.55 && c <= 10) storm++;
    }
  }
}
console.log(`シード ${seed} ${days}日目  1拍の費用 ${(cost / (days * 240)).toFixed(2)} ms`);
for (const [k, s] of Object.entries(sum)) console.log(`  ${k}（${groups[k].length}升） 平均 ${(s.m / s.n).toFixed(3)} 頂点 ${s.peak.toFixed(3)} 濃霧(>0.45)の割合 ${((100 * s.thick) / s.n).toFixed(1)}%`);
console.log(`  故郷 風≥0.55 ${((100 * windy) / samples).toFixed(1)}%${T ? `  気温 ${tMin.toFixed(1)}〜${tMax.toFixed(1)}°C  嵐（風≥0.55・≤10°C） ${((100 * storm) / samples).toFixed(1)}%` : ''}`);
