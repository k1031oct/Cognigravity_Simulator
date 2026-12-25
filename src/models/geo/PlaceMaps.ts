/**
 * 地理から一度だけ作る、場の計算の下地（2026-12-25 正本指示 第1部。すべてシードで決まり、乱数は使わない）
 *  - 場所の潮：囲まれた水は口の広さ・深さと水面の広さから、開いた海は外洋からの波の伝わる時間から、振幅比と遅れ
 *  - 噴火口：カルデラらしい窪みの候補と順位、溶岩湖と流出路、灰の厚さ、地熱
 *  - 土壌の上限：要素・沖積・氾濫原・灰から、地面の升ごとの被覆の上限
 *  - 通れない地形：升の辺ごとの通行の可否
 * 標高・帯域・要素など、地理の値は読むだけで変えない。
 */

import { ELEMENTS, LANDFORMS, LANDFORM_RULES, TIDE_M } from '../../data/landforms';
import { SOCIAL_TIDE_TICKS } from '../../data/worldConstants';
import { BEAT_SECONDS } from '../../data/timeScale';
import { BARRIER, SOIL, SOIL_CAP, VOLCANO, ashAt } from '../../data/fieldRules';
import { WORLD_SCALE, WORLD_SPAN } from '../../data/worldScale';
import type { Geography } from '../Geography';
import { CELLS, CELL_H_M, CELL_W_M, GEO_COLS, GEO_PER_X, GEO_PER_Y, GEO_ROWS, NEIGHBORS, cellX, cellY, components, geoIndex, markWhere, nearestFrom, neighbor } from './GeoGrid';

const G = 9.8;
const EL = Object.fromEntries(ELEMENTS.map((e, i) => [e, i])) as Record<(typeof ELEMENTS)[number], number>;

/** 地面の升（座標1単位あたり 48×72。models/SpaceTypes の GROUND_*。地理の升 4×4） */
const SUB = 4;
const MAP_COLS = GEO_COLS / SUB;
const MAP_ROWS = GEO_ROWS / SUB;
export const MAP_CELLS = MAP_COLS * MAP_ROWS;
const mapOf = (i: number): number => Math.floor(Math.floor(i / GEO_COLS) / SUB) * MAP_COLS + Math.floor((i % GEO_COLS) / SUB);

/* ─────────────── 場所の潮 ─────────────── */

export interface BasinTide {
  areaKm2: number;
  /** 口の断面（平均の海面での m²） */
  mouthM2: number;
  /** 潮の満ち引きが口を通りきれるか（Keulegan の充満係数。大きいほど外と同じ） */
  fill: number;
  ratio: number;
  lagBeats: number;
}

export interface TideMap {
  /** 地面の升ごとの振幅比と、遅れ（拍）。陸の升は最も近い海の値 */
  ratio: Float32Array;
  lag: Float32Array;
  basins: BasinTide[];
}

/** 開いた海を波が伝わる時間（秒。外洋の深い海＝棚の縁より深い所から）。二分ヒープの最短経路 */
function travelTime(g: Geography, from: (i: number) => boolean, through: (i: number) => boolean): Float32Array {
  const t = new Float32Array(CELLS).fill(Infinity);
  const heap: number[] = [];
  const key: number[] = [];
  const push = (i: number, v: number): void => {
    let k = heap.length;
    heap.push(i);
    key.push(v);
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (key[p] <= v) break;
      heap[k] = heap[p];
      key[k] = key[p];
      k = p;
    }
    heap[k] = i;
    key[k] = v;
  };
  const pop = (): [number, number] => {
    const i = heap[0];
    const v = key[0];
    const li = heap.pop() as number;
    const lv = key.pop() as number;
    const n = heap.length;
    if (n > 0) {
      let k = 0;
      for (;;) {
        let c = 2 * k + 1;
        if (c >= n) break;
        if (c + 1 < n && key[c + 1] < key[c]) c++;
        if (key[c] >= lv) break;
        heap[k] = heap[c];
        key[k] = key[c];
        k = c;
      }
      heap[k] = li;
      key[k] = lv;
    }
    return [i, v];
  };
  for (let i = 0; i < CELLS; i++)
    if (from(i)) {
      t[i] = 0;
      // 内側の升は広がらないので、縁の升だけを始まりにする
      if (NEIGHBORS.some(([dc, dr]) => { const j = neighbor(i, dc, dr); return j >= 0 && through(j) && !from(j); })) push(i, 0);
    }
  while (heap.length > 0) {
    const [i, v] = pop();
    if (v > t[i]) continue;
    for (const [dc, dr, d] of NEIGHBORS) {
      const j = neighbor(i, dc, dr);
      if (j < 0 || !through(j)) continue;
      // 長波の速さ √(g h)。干上がる浅瀬は潮の半幅の深さで読む
      const h = Math.max(TIDE_M / 2, -(g.elevation[i] + g.elevation[j]) / 2);
      const n = v + d / Math.sqrt(G * h);
      if (n < t[j]) {
        t[j] = n;
        push(j, n);
      }
    }
  }
  return t;
}

export function buildTide(g: Geography): TideMap {
  const ENCLOSED = LANDFORMS.indexOf('enclosed_water');
  const shelf = 130;
  const periodSec = SOCIAL_TIDE_TICKS * BEAT_SECONDS;
  const enclosed = (i: number): boolean => g.landform[i] === ENCLOSED;
  const sec = travelTime(g, (i) => g.sea[i] === 1 && g.elevation[i] <= -shelf && !enclosed(i), (i) => g.sea[i] === 1 && !enclosed(i));
  const { label, sizes } = components(markWhere((i) => enclosed(i)));
  const mouthM2 = new Float64Array(sizes.length);
  const mouthSec = new Float64Array(sizes.length).fill(Infinity);
  for (let i = 0; i < CELLS; i++) {
    const b = label[i];
    if (b < 0) continue;
    for (const [dc, dr, width] of [[1, 0, CELL_H_M], [-1, 0, CELL_H_M], [0, 1, CELL_W_M], [0, -1, CELL_W_M]] as const) {
      const j = neighbor(i, dc, dr);
      if (j < 0 || !g.sea[j] || enclosed(j)) continue;
      mouthM2[b] += width * Math.max(0.1, -(g.elevation[i] + g.elevation[j]) / 2);
      mouthSec[b] = Math.min(mouthSec[b], sec[j]);
    }
  }
  const cellM2 = CELL_W_M * CELL_H_M;
  const basins: BasinTide[] = sizes.map((n, b) => {
    const area = n * cellM2;
    // 口が狭く水面が広いほど、中の水位は外に遅れて小さく動く：K ＝ T/(2πa)・(口の断面／水面)・√(2 g a)。振幅比は遅れの余弦（満潮・干潮は外の水位と出会う時に来る）
    const fill = (periodSec / (2 * Math.PI * TIDE_M)) * (mouthM2[b] / area) * Math.sqrt(2 * G * TIDE_M);
    const phase = Math.atan2(1, fill);
    const outer = Number.isFinite(mouthSec[b]) ? mouthSec[b] : 0;
    return { areaKm2: area / 1e6, mouthM2: mouthM2[b], fill, ratio: Math.cos(phase), lagBeats: ((phase / (2 * Math.PI)) * periodSec + outer) / BEAT_SECONDS };
  });
  const near = nearestFrom(g.sea).from;
  const ratio = new Float32Array(MAP_CELLS).fill(1);
  const lag = new Float32Array(MAP_CELLS);
  for (let r = 0; r < MAP_ROWS; r++)
    for (let c = 0; c < MAP_COLS; c++) {
      const m = r * MAP_COLS + c;
      const j = near[(r * SUB + SUB / 2) * GEO_COLS + c * SUB + SUB / 2];
      if (j < 0) continue;
      const b = label[j];
      if (b >= 0) {
        ratio[m] = basins[b].ratio;
        lag[m] = basins[b].lagBeats;
      } else if (Number.isFinite(sec[j])) lag[m] = sec[j] / BEAT_SECONDS;
    }
  return { ratio, lag, basins };
}

/* ─────────────── 霧の源と流れ（粗い層） ─────────────── */

/** 霧の源の強さ（0〜1。水上 1、湿った密林・沼地は湿り気）と、霧が流れ下る隣の升・勾配 */
export interface MistMap {
  source: Float32Array;
  /** 最も急に下る隣の粗い升（なければ −1）と、その勾配。海面より下は海面で測る */
  down: Int32Array;
  grade: Float32Array;
  /** 水の割合と、標高の平均（m。海は 0） */
  water: Float32Array;
  heightM: Float32Array;
}

export function buildMist(g: Geography, cols: number, rows: number): MistMap {
  const n = cols * rows;
  const sx = GEO_COLS / cols;
  const sy = GEO_ROWS / rows;
  const out: MistMap = { source: new Float32Array(n), down: new Int32Array(n).fill(-1), grade: new Float32Array(n), water: new Float32Array(n), heightM: new Float32Array(n) };
  for (let i = 0; i < CELLS; i++) {
    const q = Math.floor(Math.floor(i / GEO_COLS) / sy) * cols + Math.floor((i % GEO_COLS) / sx);
    const wet = g.sea[i] === 1 || g.river[i] === 1 || g.lakeDepth[i] > 0;
    const e = g.element[i];
    out.source[q] += (wet ? 1 : e === EL.jungle || e === EL.marsh ? g.wetness[i] : 0) / (sx * sy);
    if (wet) out.water[q] += 1 / (sx * sy);
    out.heightM[q] += Math.max(0, g.elevation[i]) / (sx * sy);
  }
  const w = (WORLD_SCALE.sizeM * WORLD_SPAN) / cols;
  const h = (WORLD_SCALE.sizeM * WORLD_SPAN) / rows;
  for (let i = 0; i < n; i++) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    for (const [dc, dr] of NEIGHBORS) {
      if (c + dc < 0 || c + dc >= cols || r + dr < 0 || r + dr >= rows) continue;
      const j = (r + dr) * cols + c + dc;
      const s = (out.heightM[i] - out.heightM[j]) / Math.hypot(dc * w, dr * h);
      if (s > out.grade[i]) {
        out.grade[i] = s;
        out.down[i] = j;
      }
    }
  }
  return out;
}

/* ─────────────── 噴火口・溶岩・灰 ─────────────── */

export interface CraterSite {
  cell: number;
  x: number;
  y: number;
  elevationM: number;
  /** 輪の向きのうち、中心より通れない段差（12 m）以上高い向きの割合と、縁の高さの平均（中心から、m）・最も低い縁（m） */
  enclosed: number;
  rimM: number;
  outletM: number;
  score: number;
}

export interface VolcanoMap {
  sites: CraterSite[];
  crater: CraterSite;
  /** 溶岩（湖と流出路）の地理の升 */
  lava: Uint8Array;
  lakeCells: number;
  /** 流出路の升（火口から下流へ）と、その長さ（m）・終わり方 */
  path: number[];
  pathM: number;
  pathEnd: '水' | '緩い所' | '窪み' | '縁';
}

/** カルデラらしさ：山の高さにあり、まわりの多くの向きを高い縁に囲まれた窪み。地形だけから選ぶ（地形は変えない） */
export function buildVolcano(g: Geography): VolcanoMap {
  const V = VOLCANO;
  const m = WORLD_SCALE.sizeM;
  const sites: CraterSite[] = [];
  const edge = V.ashEdgeM / m;
  for (let r = SUB / 2; r < GEO_ROWS; r += SUB)
    for (let c = SUB / 2; c < GEO_COLS; c += SUB) {
      const i = r * GEO_COLS + c;
      // 川の刻んだ谷底は噴火口に数えない（火口湖の縁に川が接しない所だけ）
      if (g.sea[i] || g.band[i] > 1 || g.riverDistM[i] <= 2 * V.lakeM) continue;
      const x = cellX(i);
      const y = cellY(i);
      if (x < edge || y < edge || x > WORLD_SPAN - edge || y > WORLD_SPAN - edge) continue;
      const z = g.elevation[i];
      let up = 0;
      let sum = 0;
      let low = Infinity;
      for (let k = 0; k < V.rimDirs; k++) {
        const a = (k / V.rimDirs) * Math.PI * 2;
        // 縁は、輪までの間でいちばん高い所
        let top = -Infinity;
        for (const s of [0.5, 0.75, 1]) top = Math.max(top, g.elevation[geoIndex(x + (Math.cos(a) * V.rimM * s) / m, y + (Math.sin(a) * V.rimM * s) / m)] - z);
        if (top >= BARRIER.stepM) up++;
        sum += top;
        low = Math.min(low, top);
      }
      const enclosed = up / V.rimDirs;
      const rim = sum / V.rimDirs;
      if (rim <= 0) continue;
      sites.push({ cell: i, x, y, elevationM: z, enclosed, rimM: rim, outletM: low, score: enclosed * enclosed * rim });
    }
  sites.sort((a, b) => b.score - a.score || a.cell - b.cell);
  const kept: CraterSite[] = [];
  for (const s of sites) {
    if (kept.length >= 8) break;
    if (kept.every((k) => Math.hypot(k.x - s.x, k.y - s.y) * m > 2 * V.rimM)) kept.push(s);
  }
  const crater = kept[0];
  const lava = new Uint8Array(CELLS);
  let lakeCells = 0;
  const wc = Math.ceil(V.lakeM / CELL_W_M);
  const wr = Math.ceil(V.lakeM / CELL_H_M);
  for (let dr = -wr; dr <= wr; dr++)
    for (let dc = -wc; dc <= wc; dc++) {
      const j = neighbor(crater.cell, dc, dr);
      if (j < 0 || Math.hypot(dc * CELL_W_M, dr * CELL_H_M) > V.lakeM) continue;
      lava[j] = 1;
      lakeCells++;
    }
  // 流出路：火口から最も急に下る隣へ。水に入る・緩い所で広がって止まる・窪みに溜まるまで
  const path: number[] = [];
  let pathM = 0;
  let pathEnd: VolcanoMap['pathEnd'] = '窪み';
  const seen = new Set<number>();
  for (let i = crater.cell; ; ) {
    seen.add(i);
    let best = -1;
    let steep = 0;
    let len = 0;
    for (const [dc, dr, d] of NEIGHBORS) {
      const j = neighbor(i, dc, dr);
      if (j < 0 || seen.has(j)) continue;
      const s = (g.elevation[i] - g.elevation[j]) / d;
      if (s > steep) {
        steep = s;
        best = j;
        len = d;
      }
    }
    if (best < 0) break;
    const inLake = lava[best] === 1 && path.length === 0;
    if (!inLake) {
      if (g.sea[best] || g.river[best] || g.lakeDepth[best] > 0) {
        pathEnd = '水';
        break;
      }
      if (steep < V.flowStopGrade) {
        pathEnd = '緩い所';
        break;
      }
      path.push(best);
      pathM += len;
    }
    i = best;
  }
  for (const i of path) lava[i] = 1;
  return { sites: kept, crater, lava, lakeCells, path, pathM, pathEnd };
}

/* ─────────────── 土壌の上限 ─────────────── */

export interface SoilMap {
  /** 地面の升ごとの被覆の上限（＝再生の目標）。海は海草床（深さ 25 m まで）だけ */
  cap: Float32Array;
  /** 再生の種類：0 なし（深い海・溶岩）、1 陸、2 海草、3 灰 */
  kind: Uint8Array;
  /** 灰の厚さ（m） */
  ash: Float32Array;
}

export function buildSoil(g: Geography, v: VolcanoMap): SoilMap {
  const cap = new Float32Array(MAP_CELLS);
  const kind = new Uint8Array(MAP_CELLS);
  const ash = new Float32Array(MAP_CELLS);
  const seaN = new Uint8Array(MAP_CELLS);
  const ashN = new Uint8Array(MAP_CELLS);
  const lavaN = new Uint8Array(MAP_CELLS);
  const m = WORLD_SCALE.sizeM;
  const n = SUB * SUB;
  for (let i = 0; i < CELLS; i++) {
    const q = mapOf(i);
    if (v.lava[i]) {
      lavaN[q]++;
      continue;
    }
    if (g.sea[i]) {
      seaN[q]++;
      if (-g.elevation[i] <= SOIL.seagrassM) cap[q] += SOIL.seagrass / n;
      continue;
    }
    const e = g.element[i];
    let k = g.lakeDepth[i] > 0 ? 0 : SOIL_CAP[ELEMENTS[e]] ?? 0;
    if (e === EL.grassland && g.elevation[i] < LANDFORM_RULES.lowlandM) k = SOIL.otherPlain;
    if (g.alluvium[i] >= 0.5 && !g.river[i] && g.handM[i] <= SOIL.floodM) k = Math.max(k, SOIL.flood);
    const t = ashAt(Math.hypot(cellX(i) - v.crater.x, cellY(i) - v.crater.y) * m);
    if (t >= VOLCANO.ashThinM && g.lakeDepth[i] <= 0) {
      k = SOIL.ash[0] + (SOIL.ash[1] - SOIL.ash[0]) * Math.min(1, (t - VOLCANO.ashThinM) / (VOLCANO.ashThickM - VOLCANO.ashThinM));
      ash[q] += t / n;
      ashN[q]++;
    }
    cap[q] += Math.min(SOIL.range[1], Math.max(SOIL.range[0], k)) / n;
  }
  for (let q = 0; q < MAP_CELLS; q++) kind[q] = cap[q] <= 0 ? 0 : ashN[q] * 2 > n ? 3 : seaN[q] * 2 > n ? 2 : 1;
  for (let q = 0; q < MAP_CELLS; q++) if (lavaN[q] * 2 > n) { cap[q] = 0; kind[q] = 0; }
  return { cap, kind, ash };
}

/* ─────────────── 通れない地形 ─────────────── */

/** 通れない辺の印：東・西・南・北へ出られない */
export const SHUT_E = 1;
export const SHUT_W = 2;
export const SHUT_S = 4;
export const SHUT_N = 8;

export function buildBarriers(g: Geography, v: VolcanoMap): Uint8Array {
  const shut = new Uint8Array(CELLS);
  const grade = BARRIER.stepM / BARRIER.spanM;
  const face = (i: number): number => Math.max(0, g.elevation[i]);
  // 洞窟の口は岩壁の中にあっても通れる（崖の付け根の海食洞など）
  const mouth = new Uint8Array(CELLS);
  for (const c of g.caves) mouth[c.cell] = 1;
  // 岩壁・溶岩には外から入れない（中に立った者は出られる）
  const wall = (i: number): boolean => (g.element[i] === EL.cliff && !mouth[i]) || v.lava[i] === 1;
  const blocked = (i: number, j: number, d: number): boolean => (!mouth[i] && !mouth[j] && Math.abs(face(i) - face(j)) / d > grade) || (wall(j) && !wall(i));
  for (let i = 0; i < CELLS; i++) {
    const c = i % GEO_COLS;
    if (c + 1 < GEO_COLS) {
      if (blocked(i, i + 1, CELL_W_M)) shut[i] |= SHUT_E;
      if (blocked(i + 1, i, CELL_W_M)) shut[i + 1] |= SHUT_W;
    }
    if (i + GEO_COLS < CELLS) {
      if (blocked(i, i + GEO_COLS, CELL_H_M)) shut[i] |= SHUT_S;
      if (blocked(i + GEO_COLS, i, CELL_H_M)) shut[i + GEO_COLS] |= SHUT_N;
    }
  }
  // 四方とも出られない升：いちばん低い差の辺だけ、出る向きに通す（岩の上に立った者が永久に閉じ込められない）
  for (let i = 0; i < CELLS; i++) {
    if (shut[i] !== 15) continue;
    let best = 0;
    let least = Infinity;
    for (const [bit, dc, dr, d] of [[SHUT_E, 1, 0, CELL_W_M], [SHUT_W, -1, 0, CELL_W_M], [SHUT_S, 0, 1, CELL_H_M], [SHUT_N, 0, -1, CELL_H_M]] as const) {
      const j = neighbor(i, dc, dr);
      if (j < 0) continue;
      const s = Math.abs(face(i) - face(j)) / d;
      if (s < least) {
        least = s;
        best = bit;
      }
    }
    shut[i] &= ~best;
  }
  return shut;
}

/* ─────────────── まとめ ─────────────── */

export interface PlaceMaps {
  tide: TideMap;
  volcano: VolcanoMap;
  soil: SoilMap;
  shut: Uint8Array;
}

const made = new WeakMap<Geography, PlaceMaps>();

/** 地理の下地（同じ地理では一度だけ作る） */
export function placeMapsOf(g: Geography): PlaceMaps {
  let p = made.get(g);
  if (!p) {
    const volcano = buildVolcano(g);
    p = { tide: buildTide(g), volcano, soil: buildSoil(g, volcano), shut: buildBarriers(g, volcano) };
    made.set(g, p);
  }
  return p;
}

export { GEO_PER_X, GEO_PER_Y };
