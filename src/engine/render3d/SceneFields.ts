/**
 * 3D の場面の「場」：窓の中の升ごとの風・気温・嵐・海面の高さ・海草床・灰・溶岩（描画の値。three.js に依存しない）
 *
 * 世界の状態は読むだけ。気温・潮の場所差は、社会の側が使うのと同じ式（space/CoarseField.temperatureAt・space/Terrain.seaAt）で読む
 * （どれも集計を足さない。下地の表は地理・シードごとに一度だけ作る、決定論のもの）。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import {
  COARSE_PER_X, COARSE_PER_Y, GROUND_COLS, GROUND_PER_X, GROUND_PER_Y, coarseIndex, groundIndex,
} from '../../models/SpaceTypes';
import { activeGeography, GEO_COLS, GEO_PER_X, GEO_PER_Y, GEO_ROWS, type Geography } from '../../models/Geography';
import { placeMapsOf } from '../../models/geo/PlaceMaps';
import { dayOfYearAt } from '../../models/SkyClock';
import { temperatureAt, windSpeedAt } from '../space/CoarseField';
import { seaAt } from '../space/Terrain';
import { coverAt } from '../space/Vegetation';
import { PLACE_PHYSICS, VOLCANO } from '../../data/fieldRules';

export interface SceneFields {
  /** 粗い層の升（窓の中。行×列） */
  cols: number;
  rows: number;
  /** 風（x は東、y は海の方。大きさ 1 が強風） */
  windX: number[];
  windY: number[];
  /** 気温（°C） */
  temperatureC: number[];
  /** 嵐の升（1）：曝露の嵐と同じ線（data/fieldRules.PLACE_PHYSICS の stormWind 以上かつ stormC 以下） */
  storm: number[];
  /** 地面の升（窓の中。行×列） */
  groundCols: number;
  groundRows: number;
  /** その場所の海面の高さ（m。内海・湾は外洋より遅れて小さく動く） */
  seaM: number[];
  /** 海草床の被覆（0〜1。土壌の種類 2 の升だけ） */
  seagrass: number[];
  /** 灰の濃さ（0〜1。VOLCANO.ashThickM で 1。地面の升ごと） */
  ash: readonly number[];
  /** 溶岩（0/1。地理の升ごと＝場面の地形の elementCols×elementRows。流出路は地理の升1つの幅しかない） */
  lava: readonly number[];
}

/** 土壌の種類の番号（models/geo/PlaceMaps の SoilMap.kind） */
const SEAGRASS_KIND = 2;
/** 地面の升1辺に並ぶ地理の升の数（4） */
const SUB_X = GEO_PER_X / GROUND_PER_X;
const SUB_Y = GEO_PER_Y / GROUND_PER_Y;
const ashShare = (thicknessM: number): number => Math.min(1, thicknessM / VOLCANO.ashThickM);

/** 灰と溶岩は地理で決まるので、地理ごとに一度だけ切り出す */
const groundCache = new WeakMap<Geography, { ash: number[]; lava: number[] }>();
function volcanicOf(origin: { x: number; y: number }): { ash: number[]; lava: number[] } {
  const geo = activeGeography();
  let v = groundCache.get(geo);
  if (v) return v;
  const maps = placeMapsOf(geo);
  const ash: number[] = [];
  const lava: number[] = [];
  const c0 = Math.round(origin.x * GROUND_PER_X);
  const r0 = Math.round(origin.y * GROUND_PER_Y);
  for (let r = r0; r < r0 + GROUND_PER_Y; r++)
    for (let c = c0; c < c0 + GROUND_PER_X; c++) {
      ash.push(ashShare(maps.soil.ash[r * GROUND_COLS + c]));
    }
  for (let r = r0 * SUB_Y; r < (r0 + GROUND_PER_Y) * SUB_Y; r++)
    for (let c = c0 * SUB_X; c < (c0 + GROUND_PER_X) * SUB_X; c++) lava.push(maps.volcano.lava[r * GEO_COLS + c]);
  v = { ash, lava };
  groundCache.set(geo, v);
  return v;
}

/**
 * 遠景の1点が受け持つ範囲（点のまわり ±half 地面の升）の溶岩と灰。
 * 点と点の間（数百 m）に火口の溶岩が落ちないよう、範囲のどこかに溶岩があれば立てる。灰は範囲の平均
 */
export function volcanoAround(x: number, y: number, half: number): { lava: number; ash: number } {
  const maps = placeMapsOf(activeGeography());
  const gx = Math.round(x * GEO_PER_X);
  const gy = Math.round(y * GEO_PER_Y);
  let lava = 0;
  for (let r = Math.max(0, gy - Math.floor(half * SUB_Y)); r < Math.min(GEO_ROWS, gy + Math.ceil(half * SUB_Y)) && !lava; r++)
    for (let c = Math.max(0, gx - Math.floor(half * SUB_X)); c < Math.min(GEO_COLS, gx + Math.ceil(half * SUB_X)); c++)
      if (maps.volcano.lava[r * GEO_COLS + c]) {
        lava = 1;
        break;
      }
  let sum = 0;
  let n = 0;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      sum += ashShare(maps.soil.ash[groundIndex(x + dx / GROUND_PER_X, y + dy / GROUND_PER_Y)]);
      n++;
    }
  return { lava, ash: sum / n };
}

export function fieldsOf(state: SimulationWorldState, origin: { x: number; y: number }): SceneFields {
  const f = state.space.field;
  const doy = dayOfYearAt(state.calendarSec);
  const windX: number[] = [];
  const windY: number[] = [];
  const temperatureC: number[] = [];
  const storm: number[] = [];
  for (let r = 0; r < COARSE_PER_Y; r++)
    for (let c = 0; c < COARSE_PER_X; c++) {
      const i = coarseIndex(origin.x + (c + 0.5) / COARSE_PER_X, origin.y + (r + 0.5) / COARSE_PER_Y);
      // 升の気温は、場の熱から読む（space/Climate.airOf と同じ呼び方）
      const t = temperatureAt(state.worldSeed, i, f.heat[i], doy);
      windX.push(f.windX[i]);
      windY.push(f.windY[i]);
      temperatureC.push(t);
      storm.push(windSpeedAt(f, i) >= PLACE_PHYSICS.stormWind && t <= PLACE_PHYSICS.stormC ? 1 : 0);
    }
  const soil = placeMapsOf(activeGeography()).soil;
  const seaM: number[] = [];
  const seagrass: number[] = [];
  for (let r = 0; r < GROUND_PER_Y; r++)
    for (let c = 0; c < GROUND_PER_X; c++) {
      const x = origin.x + (c + 0.5) / GROUND_PER_X;
      const y = origin.y + (r + 0.5) / GROUND_PER_Y;
      const cell = groundIndex(x, y);
      seaM.push(seaAt(state, x, y));
      seagrass.push(soil.kind[cell] === SEAGRASS_KIND ? Math.min(1, coverAt(state, cell)) : 0);
    }
  return {
    cols: COARSE_PER_X, rows: COARSE_PER_Y, windX, windY, temperatureC, storm,
    groundCols: GROUND_PER_X, groundRows: GROUND_PER_Y, seaM, seagrass, ...volcanicOf(origin),
  };
}
