/**
 * 川と、川がつくる地形（models/Geography の標高の場をつくる段階の1つ。乱数は使わない）
 *
 * 川の道筋は、骨組みの地形（Macro）の浸食でできた水の道そのもの。そこを細かい升に描き、谷を刻む。
 *  - 流域が大きいほど幅が広い。硬い岩の山地では余分に深く刻む（峡谷）
 *  - 谷が土砂で塞がれると上流側に水がたまる（堰止湖）。出口のない窪地にも水がたまる
 *  - 下流では土砂がたまって平らな沖積地になり、川べりは自然堤防で少し高く、その外は低い（後背地）
 *  - 大きな川の下流には、離れた旧河道の曲がりの頂が三日月形に残る（三日月湖）
 */

import { WORLD_SCALE, WORLD_SPAN } from '../../data/worldScale';
import { VALLEYS } from '../../data/landforms';
import {
  CELLS, CELL_H_M, CELL_W_M, GEO_COLS, NEIGHBORS, cellX, cellY, colOf, components, geoIndex, hash, levelOfHeight, neighbor, rowOf, smoothNoise, smoothstep,
} from './GeoGrid';
import { unwarp } from './Detail';
import { MACRO_N, type Macro } from './Macro';

const V = VALLEYS;
const PER = MACRO_N / WORLD_SPAN;
const CELL_KM2 = (CELL_W_M * CELL_H_M) / 1e6;

export interface RiverPath {
  /** 源から海までの升（最後の升は海か、合流した川） */
  cells: number[];
  /** 陸の上の長さ（m） */
  lengthM: number;
  /** 海へ注いだか（false なら別の川へ合流した支流） */
  toSea: boolean;
  /** 口での流域（km²） */
  areaKm2: number;
}

export interface RiverMap {
  river: Uint8Array;
  /** 升ごとの流量（流域 km² ÷ flowKm2） */
  flow: Float32Array;
  /** 川の升の底の高さ（m） */
  bed: Float32Array;
  rivers: RiverPath[];
}

/** 川の道筋を細かい升に描く（標高はまだ変えない）。本流から順に、口から上流へたどる */
export function drawRivers(seed: number, macro: Macro, rockAt: (x: number, y: number) => number): RiverMap {
  const N2 = MACRO_N * MACRO_N;
  const river = new Uint8Array(CELLS);
  const flow = new Float32Array(CELLS);
  const bed = new Float32Array(CELLS);
  const isRiver = (i: number): boolean => macro.receiver[i] >= 0 && macro.area[i] >= V.riverKm2;
  // 上流の隣（川だけ）
  const ups: number[][] = [];
  const heads: number[] = [];
  for (let i = 0; i < N2; i++) if (isRiver(i)) (ups[macro.receiver[i]] ??= []).push(i);
  for (let i = 0; i < N2; i++) if (isRiver(i) && macro.z[macro.receiver[i]] < 0) heads.push(i);
  // 節の位置：升の中心から少しずらす（升の8方向の折れを残さない）
  const at = new Map<number, [number, number]>();
  const pos = (i: number): [number, number] => {
    let p = at.get(i);
    if (!p) {
      p = unwarp(seed, ((i % MACRO_N) + 0.5 + 0.4 * (hash(seed ^ 0x51e7, i) - 0.5)) / PER, (Math.floor(i / MACRO_N) + 0.5 + 0.4 * (hash(seed ^ 0x51e8, i) - 0.5)) / PER);
      at.set(i, p);
    }
    return p;
  };
  const px = (i: number): number => pos(i)[0];
  const py = (i: number): number => pos(i)[1];
  const nodeBed = new Float32Array(N2).fill(NaN);
  const cutAt = (i: number): number => {
    const h = macro.z[i];
    const gorge = V.gorgeM * smoothstep(V.gorgeHeightM[0], V.gorgeHeightM[1], h) * rockAt(px(i), py(i));
    return Math.min(V.cutMaxM, V.cutM + V.cutPerM * h) + gorge * Math.min(1, macro.area[i] / 10);
  };
  const rivers: RiverPath[] = [];
  const queue = heads.sort((a, b) => macro.area[b] - macro.area[a] || a - b);
  for (let q = 0; q < queue.length; q++) {
    // 口から上流へ、流域の最も大きい枝をたどる。残りの枝は支流として後に回す
    const up = [queue[q]];
    for (;;) {
      const next = (ups[up[up.length - 1]] ?? []).slice().sort((a, b) => macro.area[b] - macro.area[a] || a - b);
      if (next.length === 0) break;
      up.push(next[0]);
      queue.push(...next.slice(1));
    }
    const mouth = macro.receiver[up[0]];
    const toSea = macro.z[mouth] < 0;
    let floor = toSea ? 0.2 : nodeBed[mouth];
    if (toSea) nodeBed[mouth] = 0.1;
    for (const i of up) {
      floor = Math.max(macro.z[i] - cutAt(i), floor + 0.05);
      nodeBed[i] = floor;
    }
    // 上流から下流へ、滑らかな曲線で描く
    const nodes = [...up].reverse().concat(mouth);
    const P = (k: number): number => nodes[Math.max(0, Math.min(nodes.length - 1, k))];
    const cells: number[] = [];
    let lengthM = 0;
    let lx = px(nodes[0]);
    let ly = py(nodes[0]);
    for (let k = 0; k < nodes.length - 1; k++) {
      const [a, b, c, d] = [P(k - 1), P(k), P(k + 1), P(k + 2)];
      const areaB = macro.area[b];
      for (let s = 0; s < 24; s++) {
        const t = (s + 1) / 24;
        const cr = (p0: number, p1: number, p2: number, p3: number): number =>
          0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
        const x = cr(px(a), px(b), px(c), px(d));
        const y = cr(py(a), py(b), py(c), py(d));
        lengthM += Math.hypot(x - lx, y - ly) * WORLD_SCALE.sizeM;
        lx = x;
        ly = y;
        if (x <= 0 || y <= 0 || x >= WORLD_SPAN || y >= WORLD_SPAN) continue;
        const h = nodeBed[b] + (nodeBed[c] - nodeBed[b]) * t;
        // 川幅：流域 500 km² で約 90 m
        const half = 2 * Math.sqrt(areaB);
        const w = Math.floor(half / CELL_W_M + 0.3);
        const v = Math.floor(half / CELL_H_M + 0.3);
        const i0 = geoIndex(x, y);
        if (cells[cells.length - 1] !== i0) cells.push(i0);
        for (let dr = -v; dr <= v; dr++)
          for (let dc = -w; dc <= w; dc++) {
            const j = neighbor(i0, dc, dr);
            if (j < 0) continue;
            if (!river[j] || h < bed[j]) bed[j] = h;
            river[j] = 1;
            flow[j] = Math.max(flow[j], areaB / V.flowKm2);
          }
      }
    }
    rivers.push({ cells, lengthM, toSea, areaKm2: macro.area[up[0]] });
  }
  return { river, flow, bed, rivers };
}

/** 谷を刻む：川の升を底の高さへ、両岸は谷壁の勾配より急に落ち込まないところまで */
export function carveValleys(elev: Float32Array, map: RiverMap, near: { dist: Float32Array; from: Int32Array }): void {
  for (let i = 0; i < CELLS; i++) {
    const d = near.dist[i];
    if (d > 400) continue;
    const h = map.bed[near.from[i]] + d * V.wallGrade;
    if (h < elev[i] && elev[i] > 0) elev[i] = Math.max(0.1, h);
    if (d === 0 && elev[i] > 0) elev[i] = Math.max(0.1, map.bed[i]);
  }
}

export interface DammedLake {
  cells: number[];
  /** 堰（谷を塞いだ土砂）の升 */
  dam: number[];
  surfaceM: number;
  damM: number;
}

/** 谷を塞ぐ土砂を置く（水は fillLakes でたまる）。山地の、流域が中ほどの谷に、間 damPitchM を空けて */
export function dropDams(seed: number, elev: Float32Array, map: RiverMap): { dam: number[]; damM: number; foot: number }[] {
  const sites: { i: number; k: number; tx: number; ty: number; order: number }[] = [];
  for (const p of map.rivers)
    for (let k = 20; k < p.cells.length - 20; k += 7) {
      const i = p.cells[k];
      const area = map.flow[i] * V.flowKm2;
      if (elev[i] < V.damHeightM[0] || elev[i] > V.damHeightM[1] || area < V.damAreaKm2[0] || area > V.damAreaKm2[1]) continue;
      const a = p.cells[k - 6];
      const b = p.cells[k + 6];
      const tx = (cellX(b) - cellX(a)) * WORLD_SCALE.sizeM;
      const ty = (cellY(b) - cellY(a)) * WORLD_SCALE.sizeM;
      const L = Math.hypot(tx, ty) || 1;
      sites.push({ i, k, tx: tx / L, ty: ty / L, order: hash(seed ^ 0xda3, i) });
    }
  sites.sort((a, b) => a.order - b.order || a.i - b.i);
  const out: { dam: number[]; damM: number; foot: number }[] = [];
  const pitch = V.damPitchM / WORLD_SCALE.sizeM;
  for (const s of sites) {
    if (out.some((o) => Math.hypot(cellX(o.foot) - cellX(s.i), cellY(o.foot) - cellY(s.i)) < pitch)) continue;
    const damM = V.damM[0] + (V.damM[1] - V.damM[0]) * hash(seed ^ 0xda4, s.i);
    const top = elev[s.i] + damM;
    const dam: number[] = [];
    const R = 500;
    for (let dr = -Math.ceil(R / CELL_H_M); dr <= R / CELL_H_M; dr++)
      for (let dc = -Math.ceil(R / CELL_W_M); dc <= R / CELL_W_M; dc++) {
        const along = Math.abs(dc * CELL_W_M * s.tx + dr * CELL_H_M * s.ty);
        const across = Math.abs(-dc * CELL_W_M * s.ty + dr * CELL_H_M * s.tx);
        if (across > R || along > damM * 3) continue;
        const j = neighbor(s.i, dc, dr);
        if (j < 0) continue;
        // 土砂の山：谷の軸に沿って両側へ下る（約 20°）。水は低い所（川の升）から越える
        const h = top + (map.river[j] ? 0 : 3) - along * 0.36;
        if (elev[j] < h) {
          elev[j] = h;
          dam.push(j);
        }
      }
    if (dam.length > 0) out.push({ dam, damM, foot: s.i });
  }
  return out;
}

/**
 * 出口のない窪地を水で満たす：海から、水位の低い順に陸へ広げ、越え口より低い所を越え口の高さにする（升から升へごくわずかに下る）。
 * 満ちた深さと広さが下限より大きいひとつながりは湖（lakeDepth）、小さい窪みは土砂で埋まる。どの陸の升からも水は海へ出られる
 */
export function fillLakes(elev: Float32Array, lakeDepth: Float32Array, dams: readonly { dam: number[] }[]): { label: Int32Array; sizes: number[]; filledCells: number } {
  const STEP = 0.1;
  let top = 0;
  for (let i = 0; i < CELLS; i++) if (elev[i] > top) top = elev[i];
  const buckets = new Int32Array(Math.ceil(top / STEP) + 20000).fill(-1);
  const next = new Int32Array(CELLS).fill(-1);
  const water = new Float32Array(CELLS);
  const seen = new Uint8Array(CELLS);
  const put = (i: number, h: number): void => {
    water[i] = h;
    seen[i] = 1;
    const b = Math.floor(h / STEP);
    next[i] = buckets[b];
    buckets[b] = i;
  };
  const visit = (i: number, from: number): void => {
    const c = i % GEO_COLS;
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        const j = i + dr * GEO_COLS + dc;
        if (c + dc < 0 || c + dc >= GEO_COLS || j < 0 || j >= CELLS || seen[j]) continue;
        put(j, Math.max(elev[j], from + 5e-4));
      }
  };
  for (let i = 0; i < CELLS; i++) if (elev[i] < 0) seen[i] = 1;
  for (let i = 0; i < CELLS; i++) if (elev[i] < 0) visit(i, 0);
  for (let b = 0; b < buckets.length; b++)
    while (buckets[b] >= 0) {
      const i = buckets[b];
      buckets[b] = next[i];
      visit(i, water[i]);
    }
  const deep = new Uint8Array(CELLS);
  for (let i = 0; i < CELLS; i++) if (elev[i] >= 0 && water[i] - elev[i] > 0.05) deep[i] = 1;
  const { label, sizes } = components(deep);
  const most = new Float32Array(sizes.length);
  for (let i = 0; i < CELLS; i++) if (label[i] >= 0) most[label[i]] = Math.max(most[label[i]], water[i] - elev[i]);
  const dammed = new Uint8Array(sizes.length);
  for (const d of dams)
    for (const i of d.dam)
      for (const [dc, dr] of NEIGHBORS) {
        const j = neighbor(i, dc, dr);
        if (j >= 0 && label[j] >= 0) dammed[label[j]] = 1;
      }
  let filledCells = 0;
  for (let i = 0; i < CELLS; i++) {
    if (elev[i] < 0) continue;
    const l = label[i];
    if (l >= 0) {
      filledCells++;
      if (most[l] >= V.lakeMinDepthM && sizes[l] * CELL_KM2 >= (dammed[l] ? V.damLakeMinKm2 : V.lakeMinKm2)) lakeDepth[i] = Math.max(0.05, water[i] - elev[i]);
      else label[i] = -1;
    }
    elev[i] = water[i];
  }
  return { label, sizes, filledCells };
}

/** 沖積地：下流の川の両側に土砂がたまり、川の面に沿った平らな低地になる。alluvium は 0〜1（川から離れるほど元の地形） */
export function depositPlain(seed: number, elev: Float32Array, rock: Float32Array, map: RiverMap, near: { dist: Float32Array; from: Int32Array }): Float32Array {
  const alluvium = new Float32Array(CELLS);
  const { dist, from } = near;
  const [l0, l1] = V.plainLevel;
  for (let i = 0; i < CELLS; i++) {
    const j = from[i];
    if (j < 0 || map.river[i] || elev[i] < 0 || elev[j] < 0 || rock[i] >= 0.5 || dist[i] > 6000) continue;
    const bed = elev[j];
    const L = levelOfHeight(bed);
    if (L < l0 || L > l1 + 0.06) continue;
    // 扇の要から水際へ広がり、所々でくびれる
    const spread = V.plainApex + (1 - V.plainApex) * smoothstep(l0, l1, L);
    const width = V.plainWidthM * Math.sqrt(map.flow[j]) * spread * (1 + V.plainWave * smoothNoise(seed ^ 0x9a1, cellX(i), cellY(i), 6, 6));
    const rise = 1 - smoothstep(V.plainMaxRiseM[0], V.plainMaxRiseM[1], elev[i] - bed);
    const k = (1 - smoothstep(0.75, 1, dist[i] / width)) * smoothstep(l0, l0 + 0.03, L) * rise;
    if (k <= 0) continue;
    const levee = V.leveeM * Math.exp(-((dist[i] / (V.leveeShare * width)) ** 2));
    const target = Math.max(0.4, bed + V.cutM + 0.2 + levee);
    elev[i] += (target - elev[i]) * k;
    alluvium[i] = k;
  }
  return alluvium;
}

/** 三日月湖：大きな川の沖積地に、旧河道の曲がりの頂だけが水をたたえて残る */
export function leaveOxbows(seed: number, elev: Float32Array, alluvium: Float32Array, map: RiverMap, dist: Float32Array, lakeDepth: Float32Array): number[][] {
  const out: number[][] = [];
  map.rivers.forEach((p, n0) => {
    if (!p.toSea || p.areaKm2 < V.oxbowKm2) return;
    const phase = hash(seed ^ 0x0b0, n0) * Math.PI * 2;
    let s = 0;
    let now: number[] = [];
    const close = (): void => {
      const cells = [...new Set(now)];
      if (cells.length >= 4) out.push(cells);
      now = [];
    };
    const pts = p.cells.filter((i) => map.river[i] && elev[i] >= 0);
    for (let n = 6; n < pts.length - 6; n++) {
      const scale = Math.sqrt(map.flow[pts[n]]);
      const tx = (cellX(pts[n + 6]) - cellX(pts[n - 6])) * WORLD_SCALE.sizeM;
      const ty = (cellY(pts[n + 6]) - cellY(pts[n - 6])) * WORLD_SCALE.sizeM;
      const tl = Math.hypot(tx, ty) || 1;
      s += Math.hypot((colOf(pts[n]) - colOf(pts[n - 1])) * CELL_W_M, (rowOf(pts[n]) - rowOf(pts[n - 1])) * CELL_H_M) / scale;
      const swing = Math.sin((s / V.meanderLengthM) * Math.PI * 2 + phase);
      // 曲がりのすべてではなく、切り離された所だけが残る
      const cut = hash(seed ^ 0x0b1, n0 * 1000 + Math.floor((s / V.meanderLengthM) * 2 + phase / Math.PI)) < 0.35;
      if (!cut || Math.abs(swing) < V.oxbowApex) {
        close();
        continue;
      }
      // 曲がりの頂：蛇行した川の曲がりは、流れの向きにも張り出す
      const side = V.meanderM * scale * Math.sign(swing) * (0.45 + (0.55 * (Math.abs(swing) - V.oxbowApex)) / (1 - V.oxbowApex));
      const x = cellX(pts[n]) + (-ty / tl) * (side / WORLD_SCALE.sizeM);
      const y = cellY(pts[n]) + (tx / tl) * (side / WORLD_SCALE.sizeM);
      if (x <= 0 || x >= WORLD_SPAN || y <= 0 || y >= WORLD_SPAN) continue;
      const i = geoIndex(x, y);
      if (levelOfHeight(elev[pts[n]]) >= V.oxbowLevel && alluvium[i] > 0.6 && !map.river[i] && dist[i] > CELL_W_M * 1.5) now.push(i);
    }
    close();
  });
  for (const cells of out)
    for (const i of cells) {
      elev[i] = Math.max(0.3, elev[i] - 1);
      lakeDepth[i] = 2;
    }
  return out;
}
