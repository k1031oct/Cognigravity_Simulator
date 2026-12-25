// one-way steps on the scene trajectory up to carry start, and whether the reversed outward cell path is walkable
import * as fs from 'node:fs';
import { activeGeography, useGeography, geoIndex } from '../../src/models/Geography';
import { placeMapsOf, SHUT_E, SHUT_S, SHUT_W, SHUT_N } from '../../src/models/geo/PlaceMaps';
import { GEO_COLS, CELL_W_M, CELL_H_M } from '../../src/models/geo/GeoGrid';
import { newEngine } from '../../scripts/timescale/lib';
for (const seed of [1000, 1001, 1296]) {
  newEngine(seed); useGeography(seed);
  const shut = placeMapsOf(activeGeography()).shut;
  const tr = JSON.parse(fs.readFileSync(new URL(`./traj_${seed}.json`, import.meta.url), 'utf8'));
  const cells: { t: number; c: number }[] = tr.cells.filter((x: { t: number }) => x.t <= tr.haulStart);
  const bc = geoIndex(tr.base.x, tr.base.y);
  const off = (c: number) => `E${(((c % GEO_COLS) - (bc % GEO_COLS)) * CELL_W_M).toFixed(0)} S${((Math.floor(c / GEO_COLS) - Math.floor(bc / GEO_COLS)) * CELL_H_M).toFixed(0)}`;
  const bad: string[] = []; let diag = 0;
  for (let i = 1; i < cells.length; i++) {
    const a = cells[i - 1].c, b = cells[i].c, d = b - a;
    const rev = d === 1 ? SHUT_W : d === -1 ? SHUT_E : d === GEO_COLS ? SHUT_N : d === -GEO_COLS ? SHUT_S : 0;
    if (!rev) diag++; else if (shut[b] & rev) bad.push(`beat ${cells[i].t}: from base ${off(a)} -> ${off(b)}`);
  }
  console.log(`seed ${seed}: outward cell changes ${cells.length - 1} (non-adjacent samples ${diag}), one-way steps ${bad.length} ${bad.join('; ')}`);
}
