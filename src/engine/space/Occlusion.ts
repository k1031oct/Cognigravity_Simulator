/**
 * 視界の遮蔽（docs/vision-occlusion-spec-2026-12-12.md。DATA_FLOW.md 7章）
 *
 * 見る人の目から対象のてっぺんまでの見通し線を、間の地面（Terrain）か建物（施設・住まい）が越えていれば、目では見えない。
 * 霧の曇りとは別のもので、音は遮らない。乱数は使わない。
 * 建物は地面の升ごとに引けるようにしておき、線の通る升にあるものだけを調べる（呼ばれる回数が多いため）。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import { GROUND_COLS, GROUND_PER_X, GROUND_PER_Y, GROUND_ROWS } from '../../models/SpaceTypes';
import type { Blocker, ShadeCause } from '../../models/OcclusionTypes';
import type { Dwelling } from '../../models/NecessityTypes';
import { FACILITY_HALF_M, HOME_HALF_M } from '../../data/occlusion';
import { SEEN_SIZE } from '../../data/senses';
import { metersToNorm } from '../../data/worldScale';
import { clamp } from '../../utils/math';
import { EYE_M, groundBlocks, surfaceAt } from './Terrain';

const colOf = (x: number): number => clamp(Math.floor(x * GROUND_PER_X), 0, GROUND_COLS - 1);
const rowOf = (y: number): number => clamp(Math.floor(y * GROUND_PER_Y), 0, GROUND_ROWS - 1);

/** 視線を遮る建物を集め直す */
export function refreshBlockers(state: SimulationWorldState): void {
  const cells = state.space.occlusion.cells;
  cells.clear();
  const add = (x: number, y: number, half: number, tall: number): void => {
    const b: Blocker = { x, y, half, tall };
    for (let r = rowOf(y - half); r <= rowOf(y + half); r++)
      for (let c = colOf(x - half); c <= colOf(x + half); c++) {
        const list = cells.get(r * GROUND_COLS + c);
        if (list) list.push(b);
        else cells.set(r * GROUND_COLS + c, [b]);
      }
  };
  const facility = metersToNorm(state.scale, FACILITY_HALF_M);
  for (const b of state.buildings) add(b.x, b.y, facility, SEEN_SIZE.facility.tall);
  // 住まいは家族で分け合うので、1軒を1度だけ数える
  const home = metersToNorm(state.scale, HOME_HALF_M);
  const counted = new Set<Dwelling>();
  for (const a of state.agents) {
    const d = a.dwelling;
    if (!d || counted.has(d)) continue;
    counted.add(d);
    add(d.x, d.y, home, SEEN_SIZE.home.tall);
  }
}

/** 線の通る升を順にたどり、見通し線を越える建物があるか。見る人か対象に重なっている建物は遮らない */
function buildingBlocks(state: SimulationWorldState, a: { x: number; y: number }, x: number, y: number, tall: number): boolean {
  const cells = state.space.occlusion.cells;
  if (cells.size === 0) return false;
  const dx = x - a.x;
  const dy = y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return false;
  const from = surfaceAt(state, a.x, a.y) + EYE_M;
  const to = surfaceAt(state, x, y) + tall;
  const over = (b: Blocker): boolean => {
    const k = ((b.x - a.x) * dx + (b.y - a.y) * dy) / len2;
    if (k <= 0 || k >= 1) return false;
    if (Math.hypot(b.x - a.x - dx * k, b.y - a.y - dy * k) > b.half) return false;
    if (Math.hypot(b.x - a.x, b.y - a.y) <= b.half || Math.hypot(b.x - x, b.y - y) <= b.half) return false;
    return surfaceAt(state, b.x, b.y) + b.tall > from + (to - from) * k;
  };
  let c = colOf(a.x);
  let r = rowOf(a.y);
  const c1 = colOf(x);
  const r1 = rowOf(y);
  const sc = dx > 0 ? 1 : -1;
  const sr = dy > 0 ? 1 : -1;
  // 次の升の境までの、線の上の割合
  let kc = dx === 0 ? Infinity : ((c + (dx > 0 ? 1 : 0)) / GROUND_PER_X - a.x) / dx;
  let kr = dy === 0 ? Infinity : ((r + (dy > 0 ? 1 : 0)) / GROUND_PER_Y - a.y) / dy;
  const stepC = dx === 0 ? Infinity : 1 / GROUND_PER_X / Math.abs(dx);
  const stepR = dy === 0 ? Infinity : 1 / GROUND_PER_Y / Math.abs(dy);
  for (let left = Math.abs(c1 - c) + Math.abs(r1 - r); ; left--) {
    const list = cells.get(r * GROUND_COLS + c);
    if (list) for (const b of list) if (over(b)) return true;
    if (left <= 0) return false;
    if (kc < kr) {
      c += sc;
      kc += stepC;
    } else {
      r += sr;
      kr += stepR;
    }
  }
}

/** a から、高さ tall（m）のものが (x, y) にあるのを遮っているもの（なければ null） */
export function shadeOf(state: SimulationWorldState, a: { x: number; y: number }, x: number, y: number, tall: number): ShadeCause | null {
  if (groundBlocks(state, a, x, y, tall)) return 'ground';
  return buildingBlocks(state, a, x, y, tall) ? 'building' : null;
}
