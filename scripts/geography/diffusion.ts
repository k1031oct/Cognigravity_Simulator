/**
 * 拡散テスト（第2段）。使い方：tsx scripts/geography/diffusion.ts <シード> <日数> <刻み：1 か fast> <書き出し先> [打ち切りの分=110]
 * 1日ごとに、種ごとの占有面積・始まりの土地の中心からの距離・土地の外にいる数を CSV へ書き、途中で止まっても残る。
 * 新しく占めた升は、日ごと・種ごとに .jsonl の fresh へ残す（前線の広がりと内側の埋まりを frontSplit.ts で分ける材料）
 * 刻み fast は正本の早送り（stepAdaptive）。30日ごとに節目として指紋・人口も書く（刻みの違う走りと並べて、離れ方を途中で見る）
 */
// @ts-expect-error node の型は入れていない
import * as fs from 'node:fs';
import { countOf, fingerprint, newEngine } from '../timescale/lib';
import { homeland } from '../../src/models/Geography';
import { coarseIndex, COARSE_CELLS } from '../../src/models/SpaceTypes';
import { WORLD_M } from '../../src/data/worldScale';

declare const process: { argv: string[]; version: string };

const [seedArg, daysArg, dt, dir, limitArg] = process.argv.slice(2);
const seed = Number(seedArg);
const days = Number(daysArg);
const limitMs = Number(limitArg ?? 110) * 60000;
const DAY = 86400;
const CHECK = 30;
fs.mkdirSync(dir, { recursive: true });
const base = `${dir}/seed${seed}-${dt}`;
const t0 = performance.now();
const engine = newEngine(seed);
const genesisMs = performance.now() - t0;
const state = engine.getState();
const M = state.scale.sizeM / 1000;
const h = { ...homeland() };
const center = { x: h.x + 0.5, y: h.y + 0.5 };
const cellKm2 = (WORLD_M / 1000) ** 2 / COARSE_CELLS;
const SPECIES = ['highlander', 'abyssal', 'human'] as const;
type S = (typeof SPECIES)[number];
const ever: Record<S, Set<number>> = { highlander: new Set(), abyssal: new Set(), human: new Set() };
const farEver: Record<S, number> = { highlander: 0, abyssal: 0, human: 0 };
const today: Record<S, Set<number>> = { highlander: new Set(), abyssal: new Set(), human: new Set() };
const farToday: Record<S, number> = { highlander: 0, abyssal: 0, human: 0 };
const fresh: Record<S, number[]> = { highlander: [], abyssal: [], human: [] };
let errors = 0;
const firstErrors: string[] = [];
const head = ['day', 'sec', 'steps', 'errors', 'threats', 'places'];
for (const s of SPECIES) head.push(`${s}_n`, `${s}_outside`, `${s}_area_now_km2`, `${s}_area_day_km2`, `${s}_area_ever_km2`, `${s}_median_km`, `${s}_p95_km`, `${s}_max_now_km`, `${s}_max_day_km`, `${s}_max_ever_km`);
fs.writeFileSync(`${base}.csv`, `${head.join(',')}\n`);
const note = (o: unknown): void => fs.appendFileSync(`${base}.jsonl`, `${JSON.stringify(o)}\n`);
fs.writeFileSync(`${base}.jsonl`, '');
note({ kind: 'start', seed, dt, days, homeland: h, genesisMs: Math.round(genesisMs), count: countOf(state), node: process.version });

let steps = 0;
let coarse = 0;
const observe = (): void => {
  for (const a of state.agents) {
    const s = a.species as S;
    const c = coarseIndex(a.x, a.y);
    today[s].add(c);
    if (!ever[s].has(c)) {
      ever[s].add(c);
      fresh[s].push(c);
    }
    const d = Math.hypot(a.x - center.x, a.y - center.y) * M;
    if (d > farToday[s]) farToday[s] = d;
    if (d > farEver[s]) farEver[s] = d;
  }
};
const row = (day: number): void => {
  const v: (number | string)[] = [day, ((performance.now() - t0) / 1000).toFixed(1), steps, errors, state.threats.length, state.space.places.length];
  for (const s of SPECIES) {
    const list = state.agents.filter((a) => a.species === s);
    const d = list.map((a) => Math.hypot(a.x - center.x, a.y - center.y) * M).sort((p, q) => p - q);
    const at = (q: number): string => (d.length ? d[Math.min(d.length - 1, Math.floor(q * d.length))].toFixed(3) : '');
    const outside = list.filter((a) => a.x < h.x || a.y < h.y || a.x > h.x + 1 || a.y > h.y + 1).length;
    const now = new Set(list.map((a) => coarseIndex(a.x, a.y))).size;
    v.push(list.length, outside, (now * cellKm2).toFixed(3), (today[s].size * cellKm2).toFixed(3), (ever[s].size * cellKm2).toFixed(3), at(0.5), at(0.95), d.length ? d[d.length - 1].toFixed(3) : '', farToday[s].toFixed(3), farEver[s].toFixed(3));
    today[s].clear();
    farToday[s] = 0;
  }
  fs.appendFileSync(`${base}.csv`, `${v.join(',')}\n`);
  note({ kind: 'fresh', day, cells: { ...fresh } });
  for (const s of SPECIES) fresh[s] = [];
};
observe();
row(0);
let stopped = '';
for (let day = 1; day <= days && !stopped; day++) {
  let beat = state.tick;
  for (let t = 0; t < DAY; ) {
    let n = 1;
    try {
      if (dt === 'fast') n = engine.stepAdaptive(DAY - t).ticks;
      else engine.step(1);
    } catch (e) {
      errors++;
      if (firstErrors.length < 5) {
        firstErrors.push(String(e));
        note({ kind: 'error', day, t, text: e instanceof Error ? e.stack : String(e) });
      }
      if (errors > 50) {
        stopped = 'エラーが 50 を超えた';
        break;
      }
    }
    t += n;
    steps++;
    if (n > 1) coarse += n;
    if (state.tick !== beat) {
      beat = state.tick;
      observe();
    }
  }
  row(day);
  if (day % CHECK === 0 || day === days || day === 1) note({ kind: 'check', day, sec: Math.round((performance.now() - t0) / 1000), count: countOf(state), fingerprint: fingerprint(state), steps, coarseTicks: coarse, errors, farEver });
  if (performance.now() - t0 > limitMs) stopped = stopped || `時間の上限 ${limitMs / 60000} 分`;
  if (stopped) note({ kind: 'stopped', day, why: stopped, count: countOf(state), fingerprint: fingerprint(state), steps, coarseTicks: coarse, errors, farEver });
}
note({ kind: 'end', sec: Math.round((performance.now() - t0) / 1000), positions: state.agents.map((a) => [a.species[0], +a.x.toFixed(4), +a.y.toFixed(4)]) });
