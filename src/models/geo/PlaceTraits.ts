/**
 * 場所の性質（空間の側。models/Geography の classifyBiome が読む）と、自然洞窟のできる所
 *
 * 標高の場が出来上がった後に、升ごとの性質（水からの近さ、囲まれ方＝波の弱さ、湿り気、岩盤の露出など）を測る。
 * ここでは要素の名を決めない（決めるのは classifyBiome だけ）。乱数は使わない（揺らぎはシードの hash）。
 */

import { profileHeight } from '../../data/terrain';
import { openSwell, seaAroundOf } from './Swell';
import { WORLD_SCALE, WORLD_SPAN } from '../../data/worldScale';
import { CAVES, COAST, CORAL, DEEP_WALL, LANDFORM_RULES, LIMESTONE } from '../../data/landforms';
import {
  CELLS, CELL_H_M, CELL_W_M, GEO_COLS, NEIGHBORS, cellX, cellY, components, distanceFrom, hash, markWhere, nearestFrom, neighbor, smoothNoise, smoothstep,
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
/** 陸の突き出し方を見る距離（m。幅数 km の半島の三方の海が入る） */
const AROUND_M = 3500;
/** 海溝の底の標高（m。既存の基本勾配の下端 −600） */
const DEEPEST_M = profileHeight(1, 0.5);

export function measureTraits(f: {
  elevation: Float32Array; sea: Uint8Array; river: Uint8Array; flow: Float32Array; rock: Float32Array; sand: Uint8Array;
}): TraitFields {
  const { elevation, sea, river, flow, rock, sand } = f;
  // 波の弱さ：海の升で測り、陸の升は最も近い海の値を持つ
  const raw = openSwell(sea, COAST.rays);
  const calm = markWhere((i) => sea[i] === 1 && raw[i] <= LANDFORM_RULES.calmSwell);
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
  const diag = Math.hypot(CELL_W_M, CELL_H_M);
  for (let i = 0; i < CELLS; i++) {
    const c = i % GEO_COLS;
    const h = elevation[i];
    let s = 0;
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        const j = i + dr * GEO_COLS + dc;
        if (c + dc < 0 || c + dc >= GEO_COLS || j < 0 || j >= CELLS) continue;
        const g = (h - elevation[j]) / (dc === 0 ? CELL_H_M : dr === 0 ? CELL_W_M : diag);
        if (g > s) s = g;
      }
    slope[i] = s;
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

  const seaAround = seaAroundOf(sea, AROUND_M);

  // 陸のつながり：砂州を除いて本土とつながらない陸は島。砂州に触れる島は陸繋島
  const land = components(markWhere((i) => !sea[i] && !sand[i]));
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
    // 走向に直交する向きの位置（m）。帯は beltPitchM ごとに並ぶ
    const across = (y - L.strike * (x - WORLD_SPAN / 2)) * WORLD_SCALE.sizeM + L.wanderM * smoothNoise(seed ^ 0x2c1, x, y, 0.35, 0.35);
    const belt = Math.round(across / L.beltPitchM);
    const off = Math.abs(across - belt * L.beltPitchM);
    const lens = smoothNoise(seed ^ 0x11e5, x, belt + 0.5, L.lensFreq, 1);
    // レンズの中ほどで厚く、端で薄い
    if (lens > L.lensMin && off < L.halfWidthM * Math.sqrt(Math.min(1, (lens - L.lensMin) / 0.4))) out[i] = 1;
  }
  return out;
}

/**
 * 珊瑚の石灰岩体（地形生成の性質）：浅く（光が届き、干潮でも干上がらない）、穏やかで、川の濁りから離れた海の、固い岩の海底。
 * そのひとつながりが CORAL.minAreaKm2 以上の所だけ
 */
export function coralBody(f: { elevation: Float32Array; sea: Uint8Array; rock: Float32Array; swell: Float32Array; mouths: readonly { cell: number; flow: number }[] }): Uint8Array {
  const clear = new Uint8Array(CELLS).fill(1);
  for (const { cell: m, flow } of f.mouths) {
    const reach = CORAL.clearRiverM * Math.sqrt(Math.max(1, flow));
    const w = Math.ceil(reach / CELL_W_M);
    const h = Math.ceil(reach / CELL_H_M);
    const c0 = m % GEO_COLS;
    for (let dr = -h; dr <= h; dr++)
      for (let dc = -w; dc <= w; dc++) {
        const j = m + dr * GEO_COLS + dc;
        if (c0 + dc < 0 || c0 + dc >= GEO_COLS || j < 0 || j >= CELLS) continue;
        if (Math.hypot(dc * CELL_W_M, dr * CELL_H_M) < reach) clear[j] = 0;
      }
  }
  const [top, foot] = CORAL.depthM;
  const grows = markWhere((i) =>
    clear[i] === 1 && f.sea[i] === 1 && -f.elevation[i] >= top && -f.elevation[i] <= foot && f.swell[i] <= CORAL.maxSwell && f.rock[i] >= CORAL.minRock);
  const { label, sizes } = components(grows);
  return grows.map((v, i) => (v && sizes[label[i]] * CELL_KM2 >= CORAL.minAreaKm2 ? 1 : 0));
}

/**
 * 深海の岩壁（地形生成の性質）：海溝の深さで、堆積物がとどまれない急さに切れ落ちる海底。
 * 岩の硬さの場（rock）は隆起した尾根と山地の岩だけを表すので読まない（海溝の壁では、急さそのものが下の岩盤を露出させる）
 */
export function deepWalls(f: { elevation: Float32Array; sea: Uint8Array; slope: Float32Array }): Uint8Array {
  return markWhere((i) => f.sea[i] === 1 && -f.elevation[i] >= DEEP_WALL.minDepthM && f.slope[i] >= DEEP_WALL.minGrade);
}

/**
 * 自然洞窟：鍾乳洞（石灰岩を地下水が溶かした洞）・海食洞（波が崖の基部をうがった洞）・
 * 珊瑚の海中洞窟（珊瑚の石灰岩体の中の洞）・海溝の海中洞窟（深海の岩壁の壁面の割れ目の洞）
 */
export type CaveKind = 'karst' | 'sea' | 'coral' | 'trench';

export interface CaveSite {
  kind: CaveKind;
  cell: number;
  x: number;
  y: number;
  depth: number;
  /** できやすさ（0〜1。深さはこれで決まる） */
  strength: number;
  /** 海食洞：波の届く崖の高さ（m。ほかは 0）と、うねりの割合。鍾乳洞：最も近い川までの距離（m） */
  cliffM: number;
  swell: number;
  riverDistM: number;
}

/**
 * 洞窟のできる所：条件を満たす升のうち、できやすい所から順に、間 CAVES.spacingM を空けて置く（数の目標は持たない）
 *  - 鍾乳洞：石灰岩体の中（湖・川の升を除く）。水の集まる谷に近いほどできやすい
 *  - 海食洞：岩壁（cliff）のうち、基部が波打ち際に接する所。うねりが強く、崖が高いほどできやすい
 *  - 珊瑚の海中洞窟：珊瑚の石灰岩体（coralRock）の中。岩体の縁から内へ入るほど（岩体が厚いほど）できやすい
 *  - 海溝の海中洞窟：深海の岩壁（deepWall）の壁面。壁が急で、深いほどできやすい
 * 陸の2種を先に置き、海中の2種はその後に、置いた洞窟すべてから間を空けて置く（海中の洞窟は陸の洞窟の位置を動かさない）
 */
export function caveSites(seed: number, f: {
  elevation: Float32Array; sea: Uint8Array; river: Uint8Array; lakeDepth: Float32Array; limestone: Uint8Array; cliff: Uint8Array;
  coralRock: Uint8Array; deepWall: Uint8Array; slope: Float32Array;
  seaDistM: Float32Array; riverDistM: Float32Array; swell: Float32Array;
}): CaveSite[] {
  const land: CaveSite[] = [];
  const under: CaveSite[] = [];
  const coralCoreM = distanceFrom(f.coralRock.map((v) => 1 - v));
  const span = ([a, b]: readonly [number, number], k: number): number => a + (b - a) * k;
  for (let i = 0; i < CELLS; i++) {
    const x = cellX(i);
    const y = cellY(i);
    if (x < CAVES.edge || x > WORLD_SPAN - CAVES.edge || y < CAVES.edge || y > WORLD_SPAN - CAVES.edge) continue;
    const base = { cell: i, x, y, swell: f.swell[i], riverDistM: f.riverDistM[i] };
    const jitter = hash(seed ^ 0xca7e, i);
    if (f.sea[i]) {
      if (f.coralRock[i]) {
        const strength = 0.7 * Math.min(1, coralCoreM[i] / CAVES.coralCoreM) + 0.3 * jitter;
        under.push({ ...base, kind: 'coral', strength, cliffM: 0, depth: span(CAVES.coralDepth, strength) });
      } else if (f.deepWall[i]) {
        const strength = 0.5 * Math.min(1, f.slope[i] - DEEP_WALL.minGrade) + 0.3 * Math.min(1, f.elevation[i] / DEEPEST_M) + 0.2 * jitter;
        under.push({ ...base, kind: 'trench', strength, cliffM: 0, depth: span(CAVES.trenchDepth, strength) });
      }
      continue;
    }
    if (f.limestone[i] && !f.river[i] && f.lakeDepth[i] <= 0) {
      const strength = 0.7 * Math.exp(-f.riverDistM[i] / 500) + 0.3 * jitter;
      land.push({ ...base, kind: 'karst', strength, cliffM: 0, depth: span(CAVES.karstDepth, strength) });
    }
    if (f.cliff[i] && f.seaDistM[i] <= CAVES.footM && f.elevation[i] >= CAVES.seaCliffM) {
      const strength = 0.5 * Math.min(1, f.swell[i] / 0.4) + 0.3 * Math.min(1, f.elevation[i] / 60) + 0.2 * jitter;
      land.push({ ...base, kind: 'sea', strength, cliffM: f.elevation[i], depth: span(CAVES.seaDepth, strength) });
    }
  }
  const out: CaveSite[] = [];
  // 間を空ける判定は、間隔の大きさの区切りで近くだけを見る
  const gap = CAVES.spacingM / WORLD_SCALE.sizeM;
  const near = new Map<number, CaveSite[]>();
  const keyOf = (cx: number, cy: number): number => cy * 100000 + cx;
  const crowded = (s: CaveSite): boolean => {
    const cx = Math.floor(s.x / gap);
    const cy = Math.floor(s.y / gap);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) for (const o of near.get(keyOf(cx + dx, cy + dy)) ?? []) if (Math.hypot(o.x - s.x, o.y - s.y) < gap) return true;
    return false;
  };
  const easiest = (v: CaveSite[]): CaveSite[] => v.sort((a, b) => b.strength - a.strength || a.cell - b.cell);
  for (const s of [...easiest(land), ...easiest(under)]) {
    if (crowded(s)) continue;
    out.push(s);
    const k = keyOf(Math.floor(s.x / gap), Math.floor(s.y / gap));
    const list = near.get(k);
    if (list) list.push(s);
    else near.set(k, [s]);
  }
  return out;
}
