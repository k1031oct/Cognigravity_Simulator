/**
 * 波の浸食と堆積（models/Geography の標高の場をつくる段階の1つ。乱数は使わない）
 *
 * うねりの届く海に面した岩は、基部を削られて後退し、崖と、その前の平らな岩の浅瀬（波食台。傾いた硬軟の地層が筋に残る）になる。
 * うねりの届かない海では、泥と砂がたまって海底が浅くなり、岸に干潟が広がる。岸に近い島の陰には砂がたまって砂州が岸とつなぐ。
 */

import { COAST } from '../../data/landforms';
import { WORLD_SCALE } from '../../data/worldScale';
import { CELLS, cellX, cellY, components, geoIndex, nearestFrom, openSwell, smoothstep } from './GeoGrid';

export const seaOf = (elev: Float32Array): Uint8Array => Uint8Array.from(elev, (h) => (h < 0 ? 1 : 0));

/** 地層の筋（−1〜1）：硬い層と軟らかい層が交互に、岸へ斜めに走る */
export function strataAt(x: number, y: number): number {
  const across = (x * 0.42 + y * 0.91) * WORLD_SCALE.sizeM;
  return Math.sin((across / COAST.strataSpacingM) * Math.PI * 2);
}

/** 波が岩の岸を削る：後退した跡は波食台になり、削り残りとの境が崖になる。削った升に 1 */
export function erodeCoast(elev: Float32Array, rock: Float32Array): Uint8Array {
  const sea = seaOf(elev);
  const swell = openSwell(sea, COAST.rays);
  const { dist, from } = nearestFrom(sea);
  const cut = new Uint8Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    if (sea[i] || rock[i] < 0.5 || elev[i] >= COAST.notchM) continue;
    const reach = COAST.retreatM + COAST.retreatSwellM * swell[from[i]];
    if (dist[i] >= reach) continue;
    const [top, foot] = COAST.platformM;
    const depth = foot + (top - foot) * (dist[i] / reach) - COAST.strataM * strataAt(cellX(i), cellY(i));
    elev[i] = -Math.max(0.2, depth);
    cut[i] = 1;
  }
  return cut;
}

/** うねりの届かない海に泥と砂がたまる（海底を浅くする。陸にはしない） */
export function settleMud(elev: Float32Array): void {
  const sea = seaOf(elev);
  const swell = openSwell(sea, COAST.rays);
  const land = Uint8Array.from(sea, (s) => 1 - s);
  const { dist } = nearestFrom(land);
  for (let i = 0; i < CELLS; i++) {
    if (!sea[i]) continue;
    const calm = 1 - smoothstep(COAST.settleSwell[0], COAST.settleSwell[1], swell[i]);
    if (calm <= 0) continue;
    const d = dist[i];
    const floor = d < COAST.mudFlatM
      ? -(0.4 + 3.6 * (d / COAST.mudFlatM) ** 1.5)
      : -(4 + (COAST.basinM - 4) * Math.min(1, (d - COAST.mudFlatM) / COAST.basinReachM));
    if (floor > elev[i]) elev[i] += (floor - elev[i]) * calm;
  }
}

/** 岸に近い島の波の陰に砂がたまり、岸とつなぐ（陸繋砂州）。砂州の升に 1 */
export function buildTombolo(elev: Float32Array, tied: { x: number; y: number } | null): Uint8Array {
  const sand = new Uint8Array(CELLS);
  if (!tied) return sand;
  const land = Uint8Array.from(elev, (h) => (h >= 0 ? 1 : 0));
  const { label, sizes } = components(land);
  let main = 0;
  sizes.forEach((n, k) => {
    if (n > sizes[main]) main = k;
  });
  // 島の中心の升（削られて残った岩）
  let isle = label[geoIndex(tied.x, tied.y)];
  if (isle < 0 || isle === main) return sand;
  const near = (id: number): Float32Array => nearestFrom(Uint8Array.from(label, (l) => (l === id ? 1 : 0))).dist;
  const dIsle = near(isle);
  const dMain = near(main);
  let gap = Infinity;
  for (let i = 0; i < CELLS; i++) if (!land[i]) gap = Math.min(gap, dIsle[i] + dMain[i]);
  for (let i = 0; i < CELLS; i++) {
    if (land[i] || dIsle[i] + dMain[i] > gap + 14) continue;
    elev[i] = COAST.tomboloM;
    sand[i] = 1;
  }
  return sand;
}
