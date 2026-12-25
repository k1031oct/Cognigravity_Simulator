// the cells the carrier occupied in beats a..b, with offsets from base and shut bits. usage: npx tsx loopcells.ts <seed> <a> <b>
import * as fs from 'node:fs';
import { activeGeography, useGeography, geoIndex } from '../../src/models/Geography';
import { placeMapsOf, SHUT_E, SHUT_S, SHUT_W, SHUT_N } from '../../src/models/geo/PlaceMaps';
import { GEO_COLS, CELL_W_M, CELL_H_M } from '../../src/models/geo/GeoGrid';
import { newEngine } from '../../scripts/timescale/lib';
const [seed, a, b] = process.argv.slice(2).map(Number);
newEngine(seed); useGeography(seed);
const shut = placeMapsOf(activeGeography()).shut;
const tr = JSON.parse(fs.readFileSync(new URL(`./traj_${seed}.json`, import.meta.url), 'utf8'));
const cells: { t: number; c: number }[] = tr.cells.filter((x: { t: number }) => x.t >= a && x.t <= b);
const bc = geoIndex(tr.base.x, tr.base.y);
const count = new Map<number, number>(); for (const x of cells) count.set(x.c, (count.get(x.c) ?? 0) + 1);
const name = (s: number): string => [s & SHUT_E ? 'E' : '', s & SHUT_W ? 'W' : '', s & SHUT_S ? 'S' : '', s & SHUT_N ? 'N' : ''].join('') || '-';
for (const [c, n] of count) console.log(`cell ${c}: east ${(c % GEO_COLS - bc % GEO_COLS) * CELL_W_M} m, south ${Math.round((Math.floor(c / GEO_COLS) - Math.floor(bc / GEO_COLS)) * CELL_H_M)} m, shut=${name(shut[c])}, entries=${n}`);
console.log('first 16 cell sequence:', cells.slice(0, 16).map((x) => x.c - bc).join(' '));
