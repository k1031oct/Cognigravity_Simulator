// ASCII map of cell walls around the scene base, with cells visited while carrying. usage: npx tsx basemap.ts <seed>
import * as fs from 'node:fs';
import { activeGeography, useGeography, geoIndex, bandAt, levelOf } from '../../src/models/Geography';
import { placeMapsOf, SHUT_E, SHUT_S, SHUT_W, SHUT_N } from '../../src/models/geo/PlaceMaps';
import { GEO_COLS, GEO_PER_X, GEO_PER_Y } from '../../src/models/geo/GeoGrid';
import { newEngine } from '../../scripts/timescale/lib';
const seed = Number(process.argv[2]);
newEngine(seed); useGeography(seed);
const shut = placeMapsOf(activeGeography()).shut;
const tr = JSON.parse(fs.readFileSync(new URL(`./traj_${seed}.json`, import.meta.url), 'utf8'));
const end = tr.gone >= 0 ? tr.gone : 1e9;
const [t0, t1] = [Number(process.argv[3] ?? tr.haulStart + 1), Number(process.argv[4] ?? end)];
const visited = new Set<number>(tr.cells.filter((c: { t: number }) => c.t >= t0 && c.t <= t1).map((c: { c: number }) => c.c));
const bc = geoIndex(tr.base.x, tr.base.y), bx = bc % GEO_COLS, by = Math.floor(bc / GEO_COLS);
const R = 9, C = 9;
const out: string[] = [`seed ${seed}: '|' or '---' = blocked in at least one direction ('>' '<' 'v' '^' = one-way, arrow = passable direction). B=base o=visited in beats ${process.argv[3] ?? "carry"}-${process.argv[4] ?? "end"} number=band. cell 31.8 x 21.2 m`];
for (let r = -R; r <= R; r++) {
  let row = '', below = '';
  for (let c = -C; c <= C; c++) {
    const i = (by + r) * GEO_COLS + bx + c;
    const band = bandAt(((bx + c) + 0.5) / GEO_PER_X, ((by + r) + 0.5) / GEO_PER_Y);
    row += i === bc ? ` B` : visited.has(i) ? ` o` : ` ${band}`;
    const e = !!(shut[i] & SHUT_E), w = !!(shut[i + 1] & SHUT_W);
    row += e && w ? ' |' : e ? ' <' : w ? ' >' : '  ';
    const s = !!(shut[i] & SHUT_S), n = !!(shut[i + GEO_COLS] & SHUT_N);
    below += (s && n ? '--' : s ? '^^' : n ? 'vv' : '  ') + '  ';
  }
  out.push(row, below);
}
fs.writeFileSync(new URL(`./basemap_${seed}${process.argv[3] ? "_" + process.argv[3] : ""}.txt`, import.meta.url), out.join('\n') + '\n');
console.log(out.join('\n'));
