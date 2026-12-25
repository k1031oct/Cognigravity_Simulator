// 反実：通れない辺を、規則を一つずつ外して作り直し、同じ配列へ上書きする（src は変えない。buildBarriers の写し）
import { activeGeography } from '../../src/models/Geography';
import { placeMapsOf } from '../../src/models/geo/PlaceMaps';
import { BARRIER } from '../../src/data/fieldRules';
import { ELEMENTS } from '../../src/data/landforms';
import { CELLS, CELL_H_M, CELL_W_M, GEO_COLS } from '../../src/models/geo/GeoGrid';
export function rebuild(mode: 'same' | 'nowall' | 'nostep' | 'none'): number {
  const g = activeGeography();
  const maps = placeMapsOf(g);
  const shut = new Uint8Array(CELLS);
  if (mode !== 'none') {
    const grade = BARRIER.stepM / BARRIER.spanM;
    const face = (i: number): number => Math.max(0, g.elevation[i]);
    const mouth = new Uint8Array(CELLS);
    for (const c of g.caves) mouth[c.cell] = 1;
    const cliff = ELEMENTS.indexOf('cliff');
    const wall = (i: number): boolean => (mode !== 'nowall' && g.element[i] === cliff && !mouth[i]) || maps.volcano.lava[i] === 1;
    const blocked = (i: number, j: number, d: number): boolean => (mode !== 'nostep' && !mouth[i] && !mouth[j] && Math.abs(face(i) - face(j)) / d > grade) || (wall(j) && !wall(i));
    for (let i = 0; i < CELLS; i++) {
      if ((i % GEO_COLS) + 1 < GEO_COLS) { if (blocked(i, i + 1, CELL_W_M)) shut[i] |= 1; if (blocked(i + 1, i, CELL_W_M)) shut[i + 1] |= 2; }
      if (i + GEO_COLS < CELLS) { if (blocked(i, i + GEO_COLS, CELL_H_M)) shut[i] |= 4; if (blocked(i + GEO_COLS, i, CELL_H_M)) shut[i + GEO_COLS] |= 8; }
    }
    for (let i = 0; i < CELLS; i++) {
      if (shut[i] !== 15) continue;
      let best = 0, least = Infinity;
      for (const [bit, j, d] of [[1, i + 1, CELL_W_M], [2, i - 1, CELL_W_M], [4, i + GEO_COLS, CELL_H_M], [8, i - GEO_COLS, CELL_H_M]]) {
        if (j < 0 || j >= CELLS) continue;
        const s = Math.abs(face(i) - face(j)) / d;
        if (s < least) { least = s; best = bit; }
      }
      shut[i] &= ~best;
    }
  }
  let diff = 0;
  for (let i = 0; i < CELLS; i++) if (shut[i] !== maps.shut[i]) diff++;
  maps.shut.set(shut);
  return diff;
}
