/**
 * 川と、川がつくる地形（models/Geography の標高の場をつくる段階の1つ。乱数は使わない）
 *
 * 川は山地の高い所の源から、標高の最も急な下りをたどって海（または別の川）へ至り、谷を刻む。
 *  - 硬い岩の山地では余分に深く刻む（峡谷）
 *  - 上流の狭い谷が土砂で塞がれると、上流側に水がたまる（堰止湖）
 *  - 下流では土砂がたまって平らな沖積地になり、川べりは自然堤防で少し高く、その外は低い（後背地）
 *  - 流量の大きい川の下流には、いまの流れから離れた旧河道の曲がりの頂が三日月形に残る（三日月湖）
 */

import { WORLD_SCALE } from '../../data/worldScale';
import { VALLEYS } from '../../data/landforms';
import {
  CELLS, CELL_H_M, CELL_W_M, GEO_COLS, GEO_ROWS, cellX, cellY, colOf, geoIndex, hash, levelOfHeight, nearestFrom, neighbor, rowOf, smoothNoise, smoothRead, smoothstep, NEIGHBORS,
} from './GeoGrid';

/** 川の数（山地の高い所の源） */
const RIVER_SOURCES = 6;
/** 川の源の段（結晶峰の中ほど） */
const RIVER_SOURCE_LEVEL = 0.07;
/** 川が刻む谷の深さ（m）：平地で RIVER_DEPTH_M、高い所ほど深い（標高1mあたり RIVER_DEPTH_PER_M） */
export const RIVER_DEPTH_M = 2;
const RIVER_DEPTH_PER_M = 0.03;

export interface RiverPath {
  /** 源から海までの升（最後の升は海か、合流した川） */
  cells: number[];
  /** 陸の上の長さ（m） */
  lengthM: number;
  /** 海へ注いだか（false なら別の川へ合流した支流） */
  toSea: boolean;
}

/**
 * 源から、標高の最も急な下り（勾配の向き）を少しずつたどって、海（または既にある川）へ至る升の列。
 * 升の8方向ではなく勾配の向きそのものへ進むので、谷筋に沿って曲がる
 */
function traceRiver(elev: Float32Array, river: Uint8Array, startX: number, startY: number): { cells: number[]; toSea: boolean } {
  const stepM = 0.5 * Math.min(CELL_W_M, CELL_H_M);
  const ex = CELL_W_M / WORLD_SCALE.sizeM;
  const ey = CELL_H_M / WORLD_SCALE.sizeM;
  let x = startX;
  let y = startY;
  const cells = [geoIndex(x, y)];
  for (let step = 0; step < 20000; step++) {
    const i = cells[cells.length - 1];
    if (elev[i] < 0) return { cells, toSea: true };
    const gx = (smoothRead(elev, x + ex, y) - smoothRead(elev, x - ex, y)) / (2 * CELL_W_M);
    const gy = (smoothRead(elev, x, y + ey) - smoothRead(elev, x, y - ey)) / (2 * CELL_H_M);
    const g = Math.hypot(gx, gy);
    const ux = g > 1e-9 ? -gx / g : 0;
    const uy = g > 1e-9 ? -gy / g : 1;
    x = Math.min(1 - 1e-6, Math.max(0, x + (ux * stepM) / WORLD_SCALE.sizeM));
    y += (uy * stepM) / WORLD_SCALE.sizeM;
    if (y >= 1) return { cells, toSea: false };
    const j = geoIndex(x, y);
    if (j === i) continue;
    cells.push(j);
    if (river[j]) return { cells, toSea: false };
  }
  return { cells, toSea: false };
}

/** 川を流し、谷を刻む（elev を書き換える）。flow は升ごとの流量（合わさった源の数） */
export function carveRivers(seed: number, elev: Float32Array, rock: Float32Array): { river: Uint8Array; flow: Uint8Array; rivers: RiverPath[]; next: Int32Array } {
  const river = new Uint8Array(CELLS);
  const flow = new Uint8Array(CELLS);
  const next = new Int32Array(CELLS).fill(-1);
  const rivers: RiverPath[] = [];
  for (let k = 0; k < RIVER_SOURCES; k++) {
    const x = (k + 0.5 + (hash(seed ^ 0x51e7, k) - 0.5) * 0.6) / RIVER_SOURCES;
    const c = Math.min(GEO_COLS - 1, Math.max(0, Math.floor(x * GEO_COLS)));
    let r = 0;
    while (r < GEO_ROWS - 1 && levelOfHeight(elev[r * GEO_COLS + c]) < RIVER_SOURCE_LEVEL) r++;
    const start = r * GEO_COLS + c;
    if (river[start]) continue;
    const path = traceRiver(elev, river, x, (r + 0.5) / GEO_ROWS);
    // 谷を刻む：源から下流へ、必ず下るように、高い所ほど深く。硬い岩の山地では峡谷になる
    let prev = Infinity;
    let lengthM = 0;
    const last = path.cells.length - 1;
    // 合流する川は、合流先の川の面より低くは刻まない
    const mouth = path.toSea ? -Infinity : elev[path.cells[last]];
    path.cells.forEach((j, n) => {
      const joined = n === last && !path.toSea;
      if (!joined) {
        const h = elev[j];
        const [g0, g1] = VALLEYS.gorgeLevel;
        const L = levelOfHeight(h);
        const gorge = VALLEYS.gorgeM * rock[j] * smoothstep(g0 - 0.03, g0, L) * (1 - smoothstep(g1, g1 + 0.03, L));
        const cut = Math.max(h - (RIVER_DEPTH_M + RIVER_DEPTH_PER_M * Math.max(0, h) + Math.max(0, gorge)), mouth + 0.05 * (last - n));
        const carved = Math.min(cut, prev - 0.05);
        elev[j] = Math.min(h, carved);
        prev = elev[j];
        river[j] = 1;
        if (n < last) next[j] = path.cells[n + 1];
      }
      if (n > 0) {
        const a = path.cells[n - 1];
        if (!(elev[a] < 0)) lengthM += Math.hypot((colOf(j) - colOf(a)) * CELL_W_M, (rowOf(j) - rowOf(a)) * CELL_H_M);
      }
    });
    rivers.push({ cells: path.cells, lengthM, toSea: path.toSea });
  }
  // 流量：源ごとに、海まで下りながら1ずつ足す
  for (const p of rivers) for (let i = p.cells[0], guard = 0; i >= 0 && guard < CELLS; i = next[i], guard++) flow[i]++;
  return { river, flow, rivers, next };
}

export interface DammedLake {
  cells: number[];
  /** 堰（谷を塞いだ土砂）の升 */
  dam: number[];
  surfaceM: number;
  damM: number;
}

/**
 * 堰止湖：上流の谷で、土砂の堰（高さ damM）の上流側に水がたまる所を探す。両側の谷壁で水が収まる所にしかできない。
 * 収まる所のうち、最も広くなる所から damLakes か所（離れた谷に）
 */
export function damValleys(elev: Float32Array, river: Uint8Array, rivers: readonly RiverPath[], lakeDepth: Float32Array): DammedLake[] {
  const [l0, l1] = VALLEYS.damLevel;
  const found: DammedLake[] = [];
  const span = Math.round(420 / CELL_W_M);
  for (const p of rivers) {
    let best: DammedLake | null = null;
    for (const k of p.cells) {
      const L = levelOfHeight(elev[k]);
      if (!river[k] || L < l0 || L > l1) continue;
      for (const h of VALLEYS.damM) {
        const top = elev[k] + h;
        // 堰：川の升の行で、両側の谷壁が水面より高くなるまで
        const dam = [k];
        let closed = true;
        for (const s of [-1, 1]) {
          let j = k;
          let n = 0;
          for (;;) {
            j = neighbor(j, s, 0);
            if (j < 0 || ++n > span) {
              closed = false;
              break;
            }
            if (elev[j] >= top) break;
            // 別の川が通る所は塞がない
            if (river[j]) {
              closed = false;
              break;
            }
            dam.push(j);
          }
        }
        if (!closed) continue;
        // 水：堰のすぐ上流から、水面より低いひとつながりの升
        const rowMax = rowOf(k);
        const start = neighbor(k, 0, -1);
        if (start < 0 || elev[start] >= top) continue;
        const seen = new Set([start]);
        const stack = [start];
        while (stack.length > 0 && closed) {
          const i = stack.pop()!;
          for (const [dc, dr] of NEIGHBORS) {
            const j = neighbor(i, dc, dr);
            if (j < 0) {
              closed = false;
              break;
            }
            if (rowOf(j) >= rowMax || seen.has(j) || elev[j] >= top) continue;
            seen.add(j);
            stack.push(j);
          }
          if (seen.size > 900) closed = false;
        }
        if (!closed || seen.size < VALLEYS.damMinCells) continue;
        if (!best || seen.size > best.cells.length) best = { cells: [...seen], dam, surfaceM: top, damM: h };
        break;
      }
    }
    if (best) found.push(best);
  }
  found.sort((a, b) => b.cells.length - a.cells.length);
  const out: DammedLake[] = [];
  for (const f of found) {
    if (out.length >= VALLEYS.damLakes) break;
    if (out.some((o) => o.cells.some((i) => f.cells.includes(i) || f.dam.includes(i)))) continue;
    out.push(f);
  }
  for (const f of out) {
    // 堰の裾の浅い水際（深さ 5 m 未満で堰から2升以内）は土砂の側に入れる
    const damRow = rowOf(f.dam[0]);
    const rim = new Set(f.cells.filter((i) => !river[i] && f.surfaceM - elev[i] < 5 && damRow - rowOf(i) <= 2));
    f.cells = f.cells.filter((i) => !rim.has(i));
    f.dam.push(...rim);
    for (const i of f.cells) {
      lakeDepth[i] = f.surfaceM - elev[i];
      elev[i] = f.surfaceM;
      river[i] = 0;
    }
    // 堰の土砂。川の升だけは水が越える口（水面より少し低い）
    for (const i of f.dam) if (elev[i] < f.surfaceM + 3) elev[i] = f.surfaceM + 3;
    elev[f.dam[0]] = f.surfaceM - 0.5;
  }
  return out;
}

/** 沖積地：下流の川の両側に土砂がたまり、川の面に沿った平らな低地になる。alluvium は 0〜1（川から離れるほど元の地形） */
export function depositPlain(seed: number, elev: Float32Array, rock: Float32Array, river: Uint8Array, flow: Uint8Array): Float32Array {
  const alluvium = new Float32Array(CELLS);
  const { dist, from } = nearestFrom(river);
  const [l0, l1] = VALLEYS.plainLevel;
  for (let i = 0; i < CELLS; i++) {
    const j = from[i];
    if (j < 0 || river[i] || elev[i] < 0 || rock[i] >= 0.5) continue;
    const bed = elev[j];
    const L = levelOfHeight(bed);
    if (L < l0 || L > l1 + 0.06) continue;
    // 扇の要から水際へ広がり、所々でくびれる
    const spread = VALLEYS.plainApex + (1 - VALLEYS.plainApex) * smoothstep(l0, l1, L);
    const width = VALLEYS.plainWidthM * Math.sqrt(flow[j]) * spread * (1 + VALLEYS.plainWave * smoothNoise(seed ^ 0x9a1, cellX(i), cellY(i), 9, 9));
    const k = (1 - smoothstep(0.75, 1, dist[i] / width)) * smoothstep(l0, l0 + 0.03, L);
    if (k <= 0) continue;
    const levee = VALLEYS.leveeM * Math.exp(-((dist[i] / (VALLEYS.leveeShare * width)) ** 2));
    const target = Math.max(0.4, bed + RIVER_DEPTH_M + 0.2 + levee);
    elev[i] += (target - elev[i]) * k;
    alluvium[i] = k;
  }
  return alluvium;
}

/** 三日月湖：流量の最も大きい川の沖積地に、旧河道の曲がりの頂だけが水をたたえて残る */
export function leaveOxbows(
  seed: number, elev: Float32Array, alluvium: Float32Array, river: Uint8Array, flow: Uint8Array, rivers: readonly RiverPath[], lakeDepth: Float32Array
): number[][] {
  let trunk = rivers[0];
  const reach = (p: RiverPath): number => p.cells.reduce((s, i) => s + (alluvium[neighbor(i, 2, 0)] > 0 || alluvium[neighbor(i, -2, 0)] > 0 ? flow[i] : 0), 0);
  for (const p of rivers) if (reach(p) > reach(trunk)) trunk = p;
  const { dist } = nearestFrom(river);
  const V = VALLEYS;
  const phase = hash(seed ^ 0x0b0, 1) * Math.PI * 2;
  const out: number[][] = [];
  let s = 0;
  let now: number[] = [];
  const close = (): void => {
    const cells = [...new Set(now)];
    if (cells.length >= 4) out.push(cells);
    now = [];
  };
  const pts = trunk.cells.filter((i) => river[i]);
  for (let n = 6; n < pts.length - 6; n++) {
    const a = pts[n - 6];
    const b = pts[n + 6];
    const tx = (cellX(b) - cellX(a)) * WORLD_SCALE.sizeM;
    const ty = (cellY(b) - cellY(a)) * WORLD_SCALE.sizeM;
    const tl = Math.hypot(tx, ty) || 1;
    s += Math.hypot((colOf(pts[n]) - colOf(pts[n - 1])) * CELL_W_M, (rowOf(pts[n]) - rowOf(pts[n - 1])) * CELL_H_M);
    const w = (s / V.meanderLengthM) * Math.PI * 2 + phase;
    const swing = Math.sin(w);
    if (Math.abs(swing) < V.oxbowApex) {
      close();
      continue;
    }
    // 曲がりの頂：蛇行した川の曲がりは、流れの向きにも張り出す
    const side = V.meanderM * Math.sign(swing) * (0.45 + (0.55 * (Math.abs(swing) - V.oxbowApex)) / (1 - V.oxbowApex));
    const x = cellX(pts[n]) + (-ty / tl) * (side / WORLD_SCALE.sizeM);
    const y = cellY(pts[n]) + (tx / tl) * (side / WORLD_SCALE.sizeM);
    if (x <= 0 || x >= 1 || y <= 0 || y >= 1) continue;
    const i = geoIndex(x, y);
    if (levelOfHeight(elev[pts[n]]) >= V.oxbowLevel && alluvium[i] > 0.6 && !river[i] && dist[i] > CELL_W_M * 1.5) now.push(i);
  }
  close();
  for (const cells of out)
    for (const i of cells) {
      elev[i] = Math.max(0.3, elev[i] - 1);
      lakeDepth[i] = 2;
    }
  return out;
}
