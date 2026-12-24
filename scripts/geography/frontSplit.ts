/**
 * 新しく占めた升を「前線の広がり」と「内側を埋めた分」に分ける。使い方：tsx scripts/geography/frontSplit.ts <拡散の .jsonl>...
 * 分け方は2通り（どちらも前の日までに占めた升だけを基準にする）：
 *  - 方角：始まりの土地の中心から見た 10° ごとの方角で、前の日までの最も遠い升より遠ければ前線
 *  - 凸包：前の日までに占めた升の中心を囲む凸包の外なら前線
 * あわせて最大到達の更新日と、日ごとの最大到達（.csv）の要約
 */
// @ts-expect-error node の型は入れていない
import * as fs from 'node:fs';
import { COARSE_CELLS, COARSE_COLS, COARSE_ROWS } from '../../src/models/SpaceTypes';
import { WORLD_M, WORLD_SPAN } from '../../src/data/worldScale';

declare const process: { argv: string[] };
type P = [number, number];
const SIDE_KM = WORLD_M / 1000;
const COLS = COARSE_COLS;
const ROWS = COARSE_ROWS;
const CELL_KM2 = SIDE_KM ** 2 / COARSE_CELLS;
const SECTORS = 36;
const cross = (o: P, a: P, b: P): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
function hull(pts: P[]): P[] {
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (s.length < 3) return s;
  const half = (list: P[]): P[] => {
    const out: P[] = [];
    for (const p of list) {
      while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(s), ...half(s.reverse())];
}
const insideHull = (h: P[], p: P): boolean => h.length > 2 && h.every((a, i) => cross(a, h[(i + 1) % h.length], p) >= -1e-9);

for (const file of process.argv.slice(2)) {
  const lines = (fs.readFileSync(file, 'utf8') as string).trim().split('\n').map((l) => JSON.parse(l));
  const start = lines.find((l) => l.kind === 'start');
  const k = SIDE_KM / WORLD_SPAN;
  const center: P = [(start.homeland.x + 0.5) * k, (start.homeland.y + 0.5) * k];
  const fresh = lines.filter((l) => l.kind === 'fresh');
  const csv = (fs.readFileSync(file.replace(/\.jsonl$/, '.csv'), 'utf8') as string).trim().split('\n').map((l) => l.split(','));
  const col = (name: string): number => csv[0].indexOf(name);
  console.log(`\n# ${file}`);
  for (const s of ['highlander', 'abyssal', 'human']) {
    const all: P[] = [];
    const far = new Array<number>(SECTORS).fill(0);
    const days: { day: number; n: number; sector: number; hull: number }[] = [];
    for (const f of fresh) {
      const pts: P[] = f.cells[s].map((i: number): P => [((i % COLS) + 0.5) * (SIDE_KM / COLS), (Math.floor(i / COLS) + 0.5) * (SIDE_KM / ROWS)]);
      const h = hull(all);
      const sectorOf = (p: P): number => Math.floor(((Math.atan2(p[1] - center[1], p[0] - center[0]) / (2 * Math.PI) + 1) % 1) * SECTORS) % SECTORS;
      const dist = (p: P): number => Math.hypot(p[0] - center[0], p[1] - center[1]);
      days.push({ day: f.day, n: pts.length, sector: pts.filter((p) => dist(p) > far[sectorOf(p)]).length, hull: pts.filter((p) => !insideHull(h, p)).length });
      for (const p of pts) {
        far[sectorOf(p)] = Math.max(far[sectorOf(p)], dist(p));
        all.push(p);
      }
    }
    if (all.length === 0) continue;
    const end = days[days.length - 1].day;
    const cuts = [0, 1, 10, 20, 30, 40, 50, 60, 70, 80, 90, 120, 150].filter((d) => d < end).concat(end);
    console.log(`\n${s}\n| 期間（日目） | 新しい面積 km² | 方角：前線／内側 | 凸包：前線／内側 | 窓の終わりの人数・土地の外 | その日の面積／累計 | 中央・その日の最大・累計の最大 km |\n| --- | --- | --- | --- | --- | --- | --- |`);
    const km2 = (n: number): string => (n * CELL_KM2).toFixed(1);
    cuts.forEach((to, i) => {
      const from = i === 0 ? -1 : cuts[i - 1];
      const part = days.filter((d) => d.day > from && d.day <= to);
      const sum = (g: (d: (typeof days)[number]) => number): number => part.reduce((a, d) => a + g(d), 0);
      const n = sum((d) => d.n);
      const a = sum((d) => d.sector);
      const b = sum((d) => d.hull);
      const r = csv.find((c) => Number(c[0]) === to)!;
      const v = (name: string): string => Number(r[col(`${s}_${name}`)]).toFixed(1);
      console.log(`| ${from + 1 === to ? to : `${from + 1}〜${to}`} | ${km2(n)} | ${to === 0 ? '—' : `${km2(a)}／${km2(n - a)}`} | ${to === 0 ? '—' : `${km2(b)}／${km2(n - b)}`} | ${r[col(`${s}_n`)]}・${r[col(`${s}_outside`)]} | ${v('area_day_km2')}／${v('area_ever_km2')} | ${v('median_km')}・${v('max_day_km')}・${v('max_ever_km')} |`);
    });
    const steps: string[] = [];
    let last = -1;
    for (const r of csv.slice(1)) {
      const m = Number(r[col(`${s}_max_ever_km`)]);
      if (m > last + 1e-9) steps.push(`${r[0]}日 ${m.toFixed(2)}`);
      last = Math.max(last, m);
    }
    console.log(`最大到達の更新：${steps.join('、')}`);
  }
}
