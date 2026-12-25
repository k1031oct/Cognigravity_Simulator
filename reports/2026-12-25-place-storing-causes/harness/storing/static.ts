// 静的な調べ：拠点の升・行き来できるつながり・直線と通り道の長さ・60m 以内の升に入れるか（世界は進めない。地理と通れない地形だけ）
import { candidates } from './scene';
import { useGeography, activeGeography, geoIndex, bandAt, levelOf, isSeaAt, nearestAtLevel } from '../../src/models/Geography';
import { placeMapsOf } from '../../src/models/geo/PlaceMaps';
import { ELEMENTS } from '../../src/data/landforms';
import { GEO_COLS, GEO_ROWS, GEO_PER_X, GEO_PER_Y } from '../../src/models/geo/GeoGrid';
import { walkTo } from '../../src/engine/space/Barriers';
import { WORLD_SCALE } from '../../src/data/worldScale';
declare const process: { argv: string[] };
const M = WORLD_SCALE.sizeM;
const CW = M / GEO_PER_X, CH = M / GEO_PER_Y;
export function cellInfo(seed: number) {
  useGeography(seed);
  const g = activeGeography();
  const shut = placeMapsOf(g).shut;
  const cliff = ELEMENTS.indexOf('cliff');
  const bits = [1, 2, 4, 8], dc = [1, -1, 0, 0], dr = [0, 0, 1, -1], len = [CW, CW, CH, CH], rev = [2, 1, 8, 4];
  /** 出発の升から（reverse なら到着の升へ）の 4 方向の最短の道のり（m）。半径の外は切る */
  const dij = (start: number, reverse: boolean, limitM = 6000): Map<number, number> => {
    const best = new Map<number, number>([[start, 0]]);
    const heap: [number, number][] = [[0, start]];
    const push = (x: [number, number]) => { heap.push(x); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { let k = 2 * i + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[k][0] >= heap[i][0]) break; [heap[i], heap[k]] = [heap[k], heap[i]]; i = k; } } return top; };
    while (heap.length) {
      const [d, i] = pop();
      if (d > best.get(i)!) continue;
      const c = i % GEO_COLS, r = Math.floor(i / GEO_COLS);
      for (let k = 0; k < 4; k++) {
        const nc = c + dc[k], nr = r + dr[k];
        if (nc < 0 || nr < 0 || nc >= GEO_COLS || nr >= GEO_ROWS) continue;
        const j = nr * GEO_COLS + nc;
        const open = reverse ? (shut[j] & rev[k]) === 0 : (shut[i] & bits[k]) === 0;
        if (!open) continue;
        const nd = d + len[k];
        if (nd > limitM) continue;
        if (nd < (best.get(j) ?? Infinity)) { best.set(j, nd); push([nd, j]); }
      }
    }
    return best;
  };
  /** 点 p から 60m 以内にある升（中心が 60m 以内） */
  const near60 = (p: { x: number; y: number }): number[] => {
    const out: number[] = [];
    const bi = geoIndex(p.x, p.y), c = bi % GEO_COLS, r = Math.floor(bi / GEO_COLS);
    for (let rr = r - 4; rr <= r + 4; rr++) for (let cc = c - 3; cc <= c + 3; cc++)
      if (Math.hypot((cc + 0.5) / GEO_PER_X - p.x, (rr + 0.5) / GEO_PER_Y - p.y) * M <= 60) out.push(rr * GEO_COLS + cc);
    return out;
  };
  const info = (p: { x: number; y: number }) => {
    const i = geoIndex(p.x, p.y);
    const tide = placeMapsOf(g).tide as any;
    const mi = Math.floor(Math.floor(i / GEO_COLS) / 4) * (GEO_COLS / 4) + Math.floor((i % GEO_COLS) / 4);
    return { cell: i, elem: ELEMENTS[g.element[i]], cliff: g.element[i] === cliff, band: bandAt(p.x, p.y), sea: isSeaAt(p.x, p.y), level: +levelOf(p).toFixed(3), elev: +g.elevation[i].toFixed(1), shut: shut[i], shutStr: [1, 8, 2, 4].map((b, k) => (shut[i] & b ? 'ENWS'[k] : '')).join(''), tideRatio: +tide.ratio[mi].toFixed(2) };
  };
  return { g, shut, dij, near60, info, cliffIdx: cliff };
}
export function analyze(G: ReturnType<typeof cellInfo>, p: { x: number; y: number }, from?: { x: number; y: number }) {
  const bi = geoIndex(p.x, p.y);
  const rIn = G.dij(bi, true);   // そこから拠点の升へ行ける升
  const rOut = G.dij(bi, false); // 拠点の升から行ける升
  const near = G.near60(p);
  // 60m の輪の中の升のうち、拠点から出て行ける外（直線 200m 超）の升から入れるもの
  const sea = from ?? nearestAtLevel(p.x, p.y, 0.88);
  const si = geoIndex(sea.x, sea.y);
  const toNear = near.map((n) => ({ n, d: G.dij(n, true).get(si) })).filter((x) => x.d !== undefined);
  const fromBase = rOut.get(si);
  const toBaseCell = rIn.get(si);
  return {
    straight: Math.round(Math.hypot(sea.x - p.x, sea.y - p.y) * M),
    outPath: fromBase === undefined ? null : Math.round(fromBase),
    backPathToBaseCell: toBaseCell === undefined ? null : Math.round(toBaseCell),
    backPathTo60m: toNear.length ? Math.round(Math.min(...toNear.map((x) => x.d!))) : null,
    reachIn: rIn.size, reachOut: rOut.size, near: near.length, nearReachableFromSea: toNear.length,
    lineOut: walkTo(p.x, p.y, sea.x, sea.y).hit, lineBack: walkTo(sea.x, sea.y, p.x, p.y).hit,
  };
}
if (process.argv[1].endsWith('static.ts')) {
  const seed = Number(process.argv[2]);
  const n = Number(process.argv[3] ?? 20);
  const G = cellInfo(seed);
  const cs = candidates(seed);
  console.log(`シード ${seed} 候補 ${cs.length} 点。直線＝拠点→海の食べる段(0.88)。通り道は4方向の升づたい(上限6km)`);
  const gx = [0, 0, 0];
  for (const c of cs) { const i = G.info(c); gx[0]++; if (i.cliff) gx[1]++; }
  console.log(`候補のうち岩壁(cliff)の升 ${gx[1]}/${gx[0]}`);
  cs.slice(0, n).forEach((c, k) => console.log(JSON.stringify({ rank: k, x: +c.x.toFixed(5), y: +c.y.toFixed(5), ...G.info(c), ...analyze(G, c) })));
}
