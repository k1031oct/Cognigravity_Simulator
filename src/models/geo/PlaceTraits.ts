/**
 * 場所の性質（空間の側。models/Geography の classifyBiome が読む）と、自然洞窟のできる所
 *
 * 標高の場が出来上がった後に、升ごとの性質（水からの近さ、囲まれ方＝波の弱さ、湿り気、岩盤の露出など）を測る。
 * ここでは要素の名を決めない（決めるのは classifyBiome だけ）。乱数は使わない（揺らぎはシードの hash）。
 */

import { WORLD_SCALE } from '../../data/worldScale';
import { CAVES, COAST, LANDFORM_RULES, LIMESTONE } from '../../data/landforms';
import {
  CELLS, CELL_H_M, CELL_W_M, GEO_COLS, GEO_ROWS, NEIGHBORS, cellX, cellY, colOf, components, hash, nearestFrom, neighbor, openSwell, rowOf, smoothNoise, smoothstep,
} from './GeoGrid';

/** 升ごとの性質（classifyBiome が読むもののすべて） */
export interface PlaceTraits {
  /** 地形の段（0 山頂〜1 外洋） */
  level: number;
  /** 標高（m。湖では水面） */
  elevationM: number;
  sea: boolean;
  river: boolean;
  /** 湖の深さ（m。湖でなければ 0） */
  lakeDepthM: number;
  seaDistM: number;
  riverDistM: number;
  /** 最も近い海（海の升なら自分）に外海のうねりが届く向きの割合と、その海の穏やかな水のまとまりの広さ（km²） */
  swell: number;
  calmAreaKm2: number;
  /** 下りの勾配（隣の升への最も急な落ち） */
  slope: number;
  /** 岩盤の露出（0〜1。岩の硬さ × 堆積物がとどまれない度合い＝急な勾配・波の洗い） */
  bareRock: number;
  /** 沖積地の度合い（0〜1）と、最も近い川の面からの高さ（m） */
  alluvium: number;
  handM: number;
  /** 湿り気（0〜1。穏やかな暖かい海の湿気・川の水・低い所） */
  wetness: number;
  /** まわりの向きのうち、近くで海に当たる割合（陸の突き出し方） */
  seaAround: number;
  /** 陸のつながり：0 本土、1 海で隔てられた島、2 砂州だけで本土とつながる島 */
  landUnit: 0 | 1 | 2;
}

export interface TraitFields {
  swell: Float32Array;
  calmAreaKm2: Float32Array;
  slope: Float32Array;
  bareRock: Float32Array;
  handM: Float32Array;
  wetness: Float32Array;
  seaAround: Float32Array;
  landUnit: Uint8Array;
}

const CELL_KM2 = (CELL_W_M * CELL_H_M) / 1e6;
/** 陸の突き出し方を見る距離（m） */
const AROUND_M = 650;

export function measureTraits(f: {
  elevation: Float32Array; sea: Uint8Array; river: Uint8Array; flow: Uint8Array; rock: Float32Array; sand: Uint8Array;
}): TraitFields {
  const { elevation, sea, river, flow, rock, sand } = f;
  // 波の弱さ：海の升で測り、陸の升は最も近い海の値を持つ
  const raw = openSwell(sea, COAST.rays);
  const calm = Uint8Array.from(sea, (s, i) => (s && raw[i] <= LANDFORM_RULES.calmSwell ? 1 : 0));
  const body = components(calm);
  const coast = nearestFrom(sea);
  const swell = new Float32Array(CELLS);
  const calmAreaKm2 = new Float32Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    const j = coast.from[i];
    swell[i] = j < 0 ? 1 : raw[j];
    calmAreaKm2[i] = j >= 0 && body.label[j] >= 0 ? body.sizes[body.label[j]] * CELL_KM2 : 0;
  }

  const slope = new Float32Array(CELLS);
  for (let i = 0; i < CELLS; i++)
    for (const [dc, dr, m] of NEIGHBORS) {
      const j = neighbor(i, dc, dr);
      if (j >= 0) slope[i] = Math.max(slope[i], (elevation[i] - elevation[j]) / m);
    }
  const bareRock = new Float32Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    const washed = sea[i] ? smoothstep(0.08, 0.25, swell[i]) : 0;
    bareRock[i] = rock[i] * Math.max(Math.min(1, slope[i] / LANDFORM_RULES.bareGrade), washed);
  }

  const near = nearestFrom(river);
  const handM = new Float32Array(CELLS);
  const wetness = new Float32Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    const j = near.from[i];
    handM[i] = j < 0 ? Infinity : elevation[i] - elevation[j];
    if (sea[i]) {
      wetness[i] = 1;
      continue;
    }
    const isCalm = swell[i] <= LANDFORM_RULES.calmSwell;
    // 暖かい浅い海の湿気は、風の抜けない岸でこもる。川の水は流量の大きい川ほど遠くまで地面を湿らせる
    const fromSea = (isCalm ? 0.62 : 0.25) * Math.exp(-coast.dist[i] / 700);
    const fromRiver = j < 0 ? 0 : 0.55 * Math.exp(-near.dist[i] / (260 * Math.sqrt(flow[j])));
    const low = 0.25 * Math.exp(-Math.max(0, elevation[i]) / 15);
    wetness[i] = 1 - (1 - fromSea) * (1 - fromRiver) * (1 - low);
  }

  const seaAround = new Float32Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    if (sea[i] || coast.dist[i] > AROUND_M) continue;
    let n = 0;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      for (let d = CELL_W_M; d <= AROUND_M; d += CELL_W_M) {
        const c = Math.floor(colOf(i) + 0.5 + (Math.cos(a) * d) / CELL_W_M);
        const r = Math.floor(rowOf(i) + 0.5 + (Math.sin(a) * d) / CELL_H_M);
        if (c < 0 || c >= GEO_COLS || r < 0 || r >= GEO_ROWS) break;
        if (sea[r * GEO_COLS + c]) {
          n++;
          break;
        }
      }
    }
    seaAround[i] = n / 16;
  }

  // 陸のつながり：砂州を除いて本土とつながらない陸は島。砂州に触れる島は陸繋島
  const land = components(Uint8Array.from(sea, (s, i) => (s || sand[i] ? 0 : 1)));
  let main = 0;
  land.sizes.forEach((n, k) => {
    if (n > land.sizes[main]) main = k;
  });
  const touches = new Set<number>();
  for (let i = 0; i < CELLS; i++)
    if (sand[i])
      for (const [dc, dr] of NEIGHBORS) {
        const j = neighbor(i, dc, dr);
        if (j >= 0 && land.label[j] >= 0) touches.add(land.label[j]);
      }
  const landUnit = new Uint8Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    const l = land.label[i];
    if (sand[i]) landUnit[i] = 2;
    else if (l >= 0 && l !== main) landUnit[i] = touches.has(l) ? 2 : 1;
  }
  return { swell, calmAreaKm2, slope, bareRock, handM, wetness, seaAround, landUnit };
}

/** 石灰岩体（地形生成の性質）：山地を横切る帯の中に、レンズの形で並ぶ。山間部の高さの所だけ */
export function limestoneBody(seed: number, elevation: Float32Array): Uint8Array {
  const L = LIMESTONE;
  const out = new Uint8Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    const x = cellX(i);
    const y = cellY(i);
    if (elevation[i] < L.minHeightM) continue;
    const off = Math.abs(y - (L.y + L.strike * (x - 0.5))) * WORLD_SCALE.sizeM;
    const lens = smoothNoise(seed ^ 0x11e5, x, 0.5, L.lensFreq, 1);
    // レンズの中ほどで厚く、端で薄い
    if (lens > L.lensMin && off < L.halfWidthM * Math.sqrt(Math.min(1, (lens - L.lensMin) / 0.4))) out[i] = 1;
  }
  return out;
}

/** 自然洞窟：鍾乳洞（石灰岩を地下水が溶かした洞）・海食洞（波が崖の基部をうがった洞） */
export type CaveKind = 'karst' | 'sea';

export interface CaveSite {
  kind: CaveKind;
  cell: number;
  x: number;
  y: number;
  depth: number;
  /** できやすさ（0〜1。深さはこれで決まる） */
  strength: number;
  /** 海食洞：波の届く崖の高さ（m）と、うねりの割合。鍾乳洞：最も近い川までの距離（m） */
  cliffM: number;
  swell: number;
  riverDistM: number;
}

/**
 * 洞窟のできる所：条件を満たす升のうち、できやすい所から順に、間 CAVES.spacingM を空けて置く（数の目標は持たない）
 *  - 鍾乳洞：石灰岩体の中（湖・川の升を除く）。水の集まる谷に近いほどできやすい
 *  - 海食洞：岩壁（cliff）のうち、基部が波打ち際に接する所。うねりが強く、崖が高いほどできやすい
 */
export function caveSites(seed: number, f: {
  elevation: Float32Array; sea: Uint8Array; river: Uint8Array; lakeDepth: Float32Array; limestone: Uint8Array; cliff: Uint8Array;
  seaDistM: Float32Array; riverDistM: Float32Array; swell: Float32Array;
}): CaveSite[] {
  const all: CaveSite[] = [];
  const span = ([a, b]: readonly [number, number], k: number): number => a + (b - a) * k;
  for (let i = 0; i < CELLS; i++) {
    const x = cellX(i);
    const y = cellY(i);
    if (f.sea[i] || x < CAVES.edge || x > 1 - CAVES.edge || y < CAVES.edge || y > 1 - CAVES.edge) continue;
    const base = { cell: i, x, y, swell: f.swell[i], riverDistM: f.riverDistM[i] };
    const jitter = hash(seed ^ 0xca7e, i);
    if (f.limestone[i] && !f.river[i] && f.lakeDepth[i] <= 0) {
      const strength = 0.7 * Math.exp(-f.riverDistM[i] / 500) + 0.3 * jitter;
      all.push({ ...base, kind: 'karst', strength, cliffM: 0, depth: span(CAVES.karstDepth, strength) });
    }
    if (f.cliff[i] && f.seaDistM[i] <= CAVES.footM && f.elevation[i] >= CAVES.seaCliffM) {
      const strength = 0.5 * Math.min(1, f.swell[i] / 0.4) + 0.3 * Math.min(1, f.elevation[i] / 60) + 0.2 * jitter;
      all.push({ ...base, kind: 'sea', strength, cliffM: f.elevation[i], depth: span(CAVES.seaDepth, strength) });
    }
  }
  all.sort((a, b) => b.strength - a.strength || a.cell - b.cell);
  const out: CaveSite[] = [];
  for (const s of all) if (!out.some((o) => Math.hypot(o.x - s.x, o.y - s.y) * WORLD_SCALE.sizeM < CAVES.spacingM)) out.push(s);
  return out;
}
