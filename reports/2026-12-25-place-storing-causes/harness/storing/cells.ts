// 跡の升の、通れない向き・地形の要素・標高
import { readFileSync } from 'node:fs';
import { cellInfo } from './static';
import { GEO_COLS } from '../../src/models/geo/GeoGrid';
import { ELEMENTS } from '../../src/data/landforms';
declare const process: { argv: string[] };
const G = cellInfo(1001);
const R = readFileSync(process.argv[2], 'utf8').split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l));
const s = (i: number): string => [1, 8, 2, 4].map((b, k) => (G.shut[i] & b ? 'ENWS'[k] : '')).join('');
for (const id of [217, 119, 116, 274]) {
  const rows = R.filter((r) => r.id === id && !r.gone && r.intent.includes('食べに戻る'));
  if (!rows.length) continue;
  const n = new Map<number, number>();
  for (const r of rows) n.set(r.cell, (n.get(r.cell) ?? 0) + 1);
  const top = [...n].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([c, k]) => `${c % GEO_COLS},${Math.floor(c / GEO_COLS)}:${ELEMENTS[G.g.element[c]]} 標高${G.g.elevation[c].toFixed(0)} 塞${s(c)} ${k}拍`);
  const sea = rows.map((r) => r.dTarget);
  console.log(id, '食べに戻る拍', rows.length, '行き先まで', Math.min(...sea), '-', Math.max(...sea), 'm', top.join(' | '), '洞窟の口', G.g.caves.some((c: any) => n.has(c.cell)));
  if (n.size === 1) {
    const c = rows[0].cell;
    for (const [name, d] of [['E', 1], ['W', -1], ['S', GEO_COLS], ['N', -GEO_COLS]] as const) console.log('  隣', name, ELEMENTS[G.g.element[c + d]], G.g.elevation[c + d].toFixed(0), '塞', s(c + d));
    console.log('  位置', rows.slice(0, 5).map((r) => [r.x, r.y, r.det]));
  }
}
