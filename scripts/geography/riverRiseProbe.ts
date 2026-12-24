/**
 * 計測のみ（src は変えない）：川の道筋の「上り」「同じ高さ」の段が、生成のどの段階・どの描き方から来るか
 * （scripts/emergence の geography G5・landform L2 河川と同じ数え方）。
 *
 * generateGeography と同じ順に公開の段階の関数を呼び、各段階の後の標高の写しを取る（最後は全升一致を確かめる）。
 * drawRivers は「どの川のどの筆（標本）が底の高さを決めたか」を知るために、この中に写しを持つ（結果の一致を確かめる）。
 *
 * 使い方: npx tsx scripts/geography/riverRiseProbe.ts [--counterfactual] [seed ...]（既定 1000）
 */
import { VALLEYS } from '../../src/data/landforms';
import { WORLD_SCALE, WORLD_SPAN } from '../../src/data/worldScale';
import { generateGeography } from '../../src/models/Geography';
import { CELLS, CELL_H_M, CELL_W_M, GEO_COLS, NEIGHBORS, cellX, cellY, geoIndex, hash, markWhere, nearestFrom, neighbor, smoothstep, components } from '../../src/models/geo/GeoGrid';
import { MACRO_N, buildMacro, type Macro } from '../../src/models/geo/Macro';
import { macroRead, raiseTiedIsle, roughen, smoothSurface, unwarp } from '../../src/models/geo/Detail';
import { buildTombolo, erodeCoast, seaOf, settleMud } from '../../src/models/geo/CoastProcess';
import { carveValleys, depositPlain, drawRivers, dropDams, fillLakes, leaveOxbows, type RiverMap, type RiverPath } from '../../src/models/geo/RiverProcess';

declare const process: { argv: string[] };
const args = process.argv.slice(2);
const counterfactual = args.includes('--counterfactual');
const seeds = args.filter((a) => !a.startsWith('--')).map(Number);
if (seeds.length === 0) seeds.push(1000);

const col = (i: number): number => i % GEO_COLS;
const row = (i: number): number => Math.floor(i / GEO_COLS);
const adjacent = (a: number, b: number): boolean => a !== b && Math.abs(col(a) - col(b)) <= 1 && Math.abs(row(a) - row(b)) <= 1;

interface Traced {
  map: RiverMap;
  /** 升の底の高さを決めた筆：川の番号と、その川の cells の添字 */
  ownerRiver: Int32Array;
  ownerAt: Int32Array;
  /** 川ごと：cells の各添字の升に中心があった最後の標本の高さ（描くつもりだった底） */
  ownH: number[][];
  /** 川ごと：注ぐ先の川の番号（海なら −1） */
  parent: number[];
}

/** RiverProcess.drawRivers の写し（筆の持ち主を記録する。brush=false なら中心の升だけに描く＝反証用） */
function tracedRivers(seed: number, macro: Macro, rockAt: (x: number, y: number) => number): Traced {
  const V = VALLEYS;
  const PER = MACRO_N / WORLD_SPAN;
  const N2 = MACRO_N * MACRO_N;
  const river = new Uint8Array(CELLS);
  const flow = new Float32Array(CELLS);
  const bed = new Float32Array(CELLS);
  const ownerRiver = new Int32Array(CELLS).fill(-1);
  const ownerAt = new Int32Array(CELLS).fill(-1);
  const ownH: number[][] = [];
  const isRiver = (i: number): boolean => macro.receiver[i] >= 0 && macro.area[i] >= V.riverKm2;
  const ups: number[][] = [];
  const heads: number[] = [];
  for (let i = 0; i < N2; i++) if (isRiver(i)) (ups[macro.receiver[i]] ??= []).push(i);
  for (let i = 0; i < N2; i++) if (isRiver(i) && macro.z[macro.receiver[i]] < 0) heads.push(i);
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
  const nodeRiver = new Int32Array(N2).fill(-1);
  const parent: number[] = [];
  const queue = heads.sort((a, b) => macro.area[b] - macro.area[a] || a - b);
  for (let q = 0; q < queue.length; q++) {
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
    parent.push(toSea ? -1 : nodeRiver[mouth]);
    for (const i of up) {
      nodeRiver[i] = q;
      floor = Math.max(macro.z[i] - cutAt(i), floor + 0.05);
      nodeBed[i] = floor;
    }
    const nodes = [...up].reverse().concat(mouth);
    const P = (k: number): number => nodes[Math.max(0, Math.min(nodes.length - 1, k))];
    const cells: number[] = [];
    const own: number[] = [];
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
        const half = 2 * Math.sqrt(areaB);
        const w = Math.floor(half / CELL_W_M + 0.3);
        const v = Math.floor(half / CELL_H_M + 0.3);
        const i0 = geoIndex(x, y);
        if (cells[cells.length - 1] !== i0) cells.push(i0);
        own[cells.length - 1] = h;
        for (let dr = -v; dr <= v; dr++)
          for (let dc = -w; dc <= w; dc++) {
            const j = neighbor(i0, dc, dr);
            if (j < 0) continue;
            if (!river[j] || h < bed[j]) {
              bed[j] = h;
              ownerRiver[j] = q;
              ownerAt[j] = cells.length - 1;
            }
            river[j] = 1;
            flow[j] = Math.max(flow[j], areaB / V.flowKm2);
          }
      }
    }
    rivers.push({ cells, lengthM, toSea, areaKm2: macro.area[up[0]] });
    ownH.push(own);
  }
  return { map: { river, flow, bed, rivers }, ownerRiver, ownerAt, ownH, parent };
}

const STAGES = ['smooth', 'rough', 'carve', 'tied', 'erode', 'plain', 'dams', 'fill', 'oxbow', 'mud', 'tombolo'] as const;
type Stage = (typeof STAGES)[number];
const CARVE = 2;

type Skip = 'none' | 'rough' | 'carve' | 'erode' | 'plain' | 'dams' | 'fill' | 'oxbow' | 'mud' | 'dams+fill' | 'bed:centerline' | 'bed:monotone' | 'fill:heap' | 'bed:centerline+fill:heap';

function pipeline(seed: number, macro: Macro, skip: Skip, keep: boolean) {
  const elevation = smoothSurface(seed, macro);
  const snaps: Float32Array[] = [];
  const snap = (): void => {
    if (keep) snaps.push(elevation.slice());
  };
  snap();
  const rockAt = (x: number, y: number): number =>
    Math.max(0.9 * smoothstep(60, 150, macroRead(macro.z, x, y)), smoothstep(22, 50, macroRead(macro.uplift, x, y)));
  const traced = tracedRivers(seed, macro, rockAt);
  const map: RiverMap = { river: traced.map.river.slice(), flow: traced.map.flow.slice(), bed: traced.map.bed.slice(), rivers: traced.map.rivers };
  // 反証用の底の描き方：中心の升は「その升の標本の高さ」（centerline）、または道筋に沿った最小の累積（monotone）
  if (skip.startsWith('bed:centerline')) {
    const low = new Map<number, number>();
    map.rivers.forEach((p, n) => p.cells.forEach((i, k) => low.set(i, Math.min(low.get(i) ?? Infinity, traced.ownH[n][k]))));
    for (const [i, h] of low) map.bed[i] = h;
  }
  if (skip === 'bed:monotone') {
    // 本流が先に並ぶので、逆順（支流から）にはせず、収束するまで上流→下流で底を下げる
    for (let pass = 0; pass < 20; pass++) {
      let changed = 0;
      for (const p of map.rivers)
        for (let k = 1; k < p.cells.length; k++) {
          const a = map.bed[p.cells[k - 1]];
          if (map.bed[p.cells[k]] >= a) {
            const v = a - 0.001;
            if (map.bed[p.cells[k]] !== Math.fround(v)) {
              map.bed[p.cells[k]] = v;
              changed++;
            }
          }
        }
      if (changed === 0) break;
    }
  }
  const { river, rivers } = map;
  const near = nearestFrom(river);
  if (skip !== 'rough') roughen(seed, elevation, macro, near.dist);
  snap();
  const rock = new Float32Array(CELLS);
  for (let i = 0; i < CELLS; i++) rock[i] = rockAt(cellX(i), cellY(i));
  if (skip !== 'carve') carveValleys(elevation, map, near);
  snap();
  const tied = raiseTiedIsle(seed, elevation, rock, macro.peninsulaTip);
  snap();
  if (skip !== 'erode') erodeCoast(elevation, rock);
  snap();
  const alluvium = skip !== 'plain' ? depositPlain(seed, elevation, rock, map, near) : new Float32Array(CELLS);
  snap();
  const lakeDepth = new Float32Array(CELLS);
  const dams = skip !== 'dams' && skip !== 'dams+fill' ? dropDams(seed, elevation, map) : [];
  snap();
  if (skip !== 'fill' && skip !== 'dams+fill') {
    if (skip.endsWith('fill:heap')) fillHeap(elevation, lakeDepth, dams);
    else fillLakes(elevation, lakeDepth, dams);
    for (let i = 0; i < CELLS; i++)
      if (lakeDepth[i] > 0) {
        river[i] = 0;
        alluvium[i] = 0;
      }
  }
  snap();
  if (skip !== 'oxbow') leaveOxbows(seed, elevation, alluvium, map, near.dist, lakeDepth);
  snap();
  if (skip !== 'mud') settleMud(elevation);
  snap();
  buildTombolo(elevation, tied);
  snap();
  const sea = seaOf(elevation);
  for (let i = 0; i < CELLS; i++) if (sea[i]) river[i] = 0;
  return { elevation, river, lakeDepth, rivers, snaps, traced, dams };
}

/** 反証用：fillLakes と同じ規則で、水位の低い順を二分ヒープで厳密に守る（本物は 0.1 m の束の中を後入れ先出し） */
function fillHeap(elev: Float32Array, lakeDepth: Float32Array, dams: readonly { dam: number[] }[]): void {
  const heap: number[] = [];
  const water = new Float32Array(CELLS);
  const seq = new Int32Array(CELLS);
  let n = 0;
  const less = (a: number, b: number): boolean => water[a] < water[b] || (water[a] === water[b] && seq[a] < seq[b]);
  const seen = new Uint8Array(CELLS);
  const push = (i: number): void => {
    seq[i] = n++;
    let k = heap.length;
    heap.push(i);
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (!less(i, heap[p])) break;
      heap[k] = heap[p];
      k = p;
    }
    heap[k] = i;
  };
  const pop = (): number => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      let k = 0;
      for (;;) {
        let q = 2 * k + 1;
        if (q >= heap.length) break;
        if (q + 1 < heap.length && less(heap[q + 1], heap[q])) q++;
        if (!less(heap[q], last)) break;
        heap[k] = heap[q];
        k = q;
      }
      heap[k] = last;
    }
    return top;
  };
  const visit = (i: number, from: number): void => {
    for (const [dc, dr] of NEIGHBORS) {
      const j = neighbor(i, dc, dr);
      if (j < 0 || seen[j]) continue;
      seen[j] = 1;
      water[j] = Math.max(elev[j], from + 5e-4);
      push(j);
    }
  };
  for (let i = 0; i < CELLS; i++) if (elev[i] < 0) seen[i] = 1;
  for (let i = 0; i < CELLS; i++) if (elev[i] < 0) visit(i, 0);
  while (heap.length) {
    const i = pop();
    visit(i, water[i]);
  }
  const { label, sizes } = components(markWhere((i) => elev[i] >= 0 && water[i] - elev[i] > 0.05));
  const most = new Float32Array(sizes.length);
  for (let i = 0; i < CELLS; i++) if (label[i] >= 0) most[label[i]] = Math.max(most[label[i]], water[i] - elev[i]);
  const dammed = new Uint8Array(sizes.length);
  for (const d of dams) for (const i of d.dam) for (const [dc, dr] of NEIGHBORS) {
    const j = neighbor(i, dc, dr);
    if (j >= 0 && label[j] >= 0) dammed[label[j]] = 1;
  }
  const km2 = (CELL_W_M * CELL_H_M) / 1e6;
  for (let i = 0; i < CELLS; i++) {
    if (elev[i] < 0) continue;
    const l = label[i];
    if (l >= 0 && most[l] >= VALLEYS.lakeMinDepthM && sizes[l] * km2 >= (dammed[l] ? VALLEYS.damLakeMinKm2 : VALLEYS.lakeMinKm2)) lakeDepth[i] = Math.max(0.05, water[i] - elev[i]);
    elev[i] = water[i];
  }
}

interface Step {
  river: number;
  a: number;
  b: number;
  /** 元の cells の添字 */
  ka: number;
  kb: number;
}

function stepsOf(rivers: RiverPath[], mask: Uint8Array): Step[] {
  const out: Step[] = [];
  rivers.forEach((r, n) => {
    let prev = -1;
    r.cells.forEach((i, k) => {
      if (mask[i] !== 1) return;
      if (prev >= 0) out.push({ river: n, a: r.cells[prev], b: i, ka: prev, kb: k });
      prev = k;
    });
  });
  return out;
}

const count = (steps: Step[], e: Float32Array) => {
  let up = 0;
  let flat = 0;
  let max = 0;
  for (const s of steps) {
    const d = e[s.b] - e[s.a];
    if (d < 0) continue;
    if (d > 0) up++;
    else flat++;
    max = Math.max(max, d);
  }
  return { steps: steps.length, up, flat, max: +max.toFixed(2) };
};

const sizeBin = (d: number): string => (d < 0.01 ? '<0.01' : d < 0.1 ? '0.01-0.1' : d < 1 ? '0.1-1' : d < 5 ? '1-5' : '>=5');
const BINS = ['<0.01', '0.01-0.1', '0.1-1', '1-5', '>=5'];
const bump = <K extends string>(m: Map<K, number>, k: K): void => void m.set(k, (m.get(k) ?? 0) + 1);

for (const seed of seeds) {
  const t0 = Date.now();
  const real = generateGeography(seed);
  const macro = buildMacro(seed);
  const run = pipeline(seed, macro, 'none', true);
  const E = run.snaps;
  let diffE = 0;
  let diffR = 0;
  let diffL = 0;
  for (let i = 0; i < CELLS; i++) {
    if (!Object.is(real.elevation[i], run.elevation[i])) diffE++;
    if (real.river[i] !== run.river[i]) diffR++;
    if (real.lakeDepth[i] !== run.lakeDepth[i]) diffL++;
  }
  const pathsSame = real.rivers.length === run.rivers.length && real.rivers.every((r, n) => r.cells.length === run.rivers[n].cells.length && r.cells.every((c, k) => c === run.rivers[n].cells[k]));
  // drawRivers の写しが本物と同じか
  const rockAt = (x: number, y: number): number => Math.max(0.9 * smoothstep(60, 150, macroRead(macro.z, x, y)), smoothstep(22, 50, macroRead(macro.uplift, x, y)));
  const orig = drawRivers(seed, macro, rockAt);
  let diffBed = 0;
  for (let i = 0; i < CELLS; i++) if (orig.bed[i] !== run.traced.map.bed[i] || orig.river[i] !== run.traced.map.river[i] || orig.flow[i] !== run.traced.map.flow[i]) diffBed++;
  console.log(`\n===== シード${seed} =====`);
  console.log(`再現：標高の違う升 ${diffE}・川の違う升 ${diffR}・湖の違う升 ${diffL}・川の道筋の一致 ${pathsSame}・drawRivers の写しの違う升 ${diffBed}（全 ${CELLS} 升）`);

  const final = run.elevation;
  const steps = stepsOf(run.rivers, run.river);
  console.log(`川 ${run.rivers.length} 本。最終の数え（チェックと同じ）：${JSON.stringify(count(steps, final))}`);

  // 段階ごと：同じ道筋の列を各段階の標高で数える
  console.log('\n[段階ごと] 最終の道筋の列を各段階の後の標高で数える / 直前の段階との差');
  console.log('段階\t上り\t同じ\t最大m\t新しい上り\t消えた上り\t大きくなった\t小さくなった');
  STAGES.forEach((name, s) => {
    const c = count(steps, E[s]);
    let born = 0;
    let gone = 0;
    let grew = 0;
    let shrank = 0;
    if (s > 0)
      for (const q of steps) {
        const p = E[s - 1][q.b] - E[s - 1][q.a];
        const d = E[s][q.b] - E[s][q.a];
        if (p <= 0 && d > 0) born++;
        else if (p > 0 && d <= 0) gone++;
        else if (p > 0 && d > p) grew++;
        else if (p > 0 && d < p) shrank++;
      }
    console.log(`${name}\t${c.up}\t${c.flat}\t${c.max}\t${born}\t${gone}\t${grew}\t${shrank}`);
  });
  // 川の印を描いた直後（湖・海を除く前）の列
  const rawSteps = stepsOf(run.rivers, run.traced.map.river);
  console.log('参考：湖・海の升を除く前の全道筋 → carve 後', JSON.stringify(count(rawSteps, E[CARVE])), '最終の標高', JSON.stringify(count(rawSteps, final)));
  console.log('参考：描くつもりの底（各升の標本の高さ ownH）で数えた上り', (() => {
    let up = 0;
    let flat = 0;
    for (const q of rawSteps) {
      const d = run.traced.ownH[q.river][q.kb] - run.traced.ownH[q.river][q.ka];
      if (d > 0) up++;
      else if (d === 0) flat++;
    }
    return `上り ${up}・同じ ${flat}`;
  })());

  // 原因の分類
  const damCells = new Uint8Array(CELLS);
  for (const d of run.dams) for (const i of d.dam) damCells[i] = 1;
  const damDist = run.dams.length ? nearestFrom(damCells).dist : new Float32Array(CELLS).fill(Infinity);
  const bed = run.traced.map.bed;
  const onsetOf = (q: Step, test: (d: number) => boolean): Stage => {
    // この段階から最後までずっと当てはまる、最も早い段階（carve より前は川を刻む前なので carve から）
    let s = STAGES.length - 1;
    while (s > CARVE && test(E[s - 1][q.b] - E[s - 1][q.a])) s--;
    return STAGES[s];
  };
  const gapKind = (q: Step): string => {
    if (adjacent(q.a, q.b)) return '隣';
    const between = run.rivers[q.river].cells.slice(q.ka + 1, q.kb);
    if (between.length === 0) return q.a === q.b ? '同じ升' : '飛び（元の道筋が非隣接）';
    const lake = between.some((i) => run.lakeDepth[i] > 0);
    const sea = between.some((i) => final[i] < 0);
    return `飛び（間の升を除いた：${lake && sea ? '湖と海' : lake ? '湖' : sea ? '海' : 'その他'}）`;
  };
  const brushSide = (q: Step): string => {
    const own = run.traced.ownerRiver[q.a];
    if (own !== q.river) {
      const P = run.traced.parent;
      const rel = P[q.river] === own ? '注ぐ先の川' : P[own] === q.river ? '自分へ注ぐ支流' : P[own] === P[q.river] && P[own] >= 0 ? '同じ川へ注ぐ別の支流' : '直接の関係がない川';
      return `別の川（${rel}）の筆が上流側の升を低くした`;
    }
    if (run.traced.ownerRiver[q.b] !== q.river) return `下流側の升は別の川の筆`;
    const lag = run.traced.ownerAt[q.a] - q.kb;
    return lag > 12 ? '同じ川の離れた下流の筆（折り返し）' : '同じ川の近くの筆（曲がり・筆の四角形）';
  };
  const causeOf = (q: Step, flat: boolean): string => {
    const test = flat ? (d: number) => d === 0 : (d: number) => d > 0;
    const g = gapKind(q);
    const onset = onsetOf(q, test);
    let why: string;
    if (onset === 'carve') {
      const bd = bed[q.b] - bed[q.a];
      if (E[CARVE][q.a] === Math.fround(0.1) && E[CARVE][q.b] === Math.fround(0.1)) why = '底が下限0.1mに揃う';
      else if (bd > 0) why = brushSide(q);
      else if (bd === 0) why = run.traced.ownerRiver[q.a] === run.traced.ownerRiver[q.b] && run.traced.ownerAt[q.a] === run.traced.ownerAt[q.b] ? '同じ筆（標本）が両方の升の底を決めた' : '別の筆だが底の値が同じ';
      else why = `刻み残し（標高が底と違う：a=${E[CARVE][q.a] <= 0 ? '≤0' : '>0'} b=${E[CARVE][q.b] <= 0 ? '≤0' : '>0'}）`;
    } else why = '';
    return `${g === '隣' ? '' : g + '・'}${onset}${why ? '：' + why : ''}`;
  };

  for (const flat of [false, true]) {
    const hit = steps.filter((q) => (flat ? final[q.b] === final[q.a] : final[q.b] > final[q.a]));
    const table = new Map<string, number[]>();
    for (const q of hit) {
      const k = causeOf(q, flat);
      const row_ = table.get(k) ?? BINS.map(() => 0).concat([0]);
      const d = final[q.b] - final[q.a];
      if (!flat) row_[BINS.indexOf(sizeBin(d))]++;
      row_[5]++;
      table.set(k, row_);
    }
    console.log(`\n[原因別 ${flat ? '同じ高さ' : '上り'}] ${hit.length} 段（原因＝「最後までその状態になった最初の段階」、carve なら底の描き方の内訳）`);
    console.log(flat ? '原因\t計' : `原因\t${BINS.join('\t')}\t計\t最大m`);
    for (const [k, v] of [...table].sort((x, y) => y[1][5] - x[1][5])) {
      const mx = flat ? 0 : Math.max(...hit.filter((q) => causeOf(q, flat) === k).map((q) => final[q.b] - final[q.a]));
      console.log(flat ? `${k}\t${v[5]}` : `${k}\t${v.join('\t')}\t${mx.toFixed(2)}`);
    }
  }

  // 道筋そのものの形
  let nonAdjRaw = 0;
  let nonAdjFiltered = 0;
  let revisit = 0;
  let aba = 0;
  const riverOf = new Map<number, Set<number>>();
  let selfCross = 0;
  run.rivers.forEach((r, n) => {
    for (let k = 1; k < r.cells.length; k++) if (!adjacent(r.cells[k - 1], r.cells[k])) nonAdjRaw++;
    const seen = new Set<number>();
    r.cells.forEach((c, k) => {
      if (seen.has(c)) {
        revisit++;
        if (r.cells[k - 2] === c) aba++;
        else selfCross++;
      }
      seen.add(c);
      (riverOf.get(c) ?? riverOf.set(c, new Set()).get(c)!).add(n);
    });
  });
  for (const q of steps) if (!adjacent(q.a, q.b)) nonAdjFiltered++;
  const shared = [...riverOf.values()].filter((v) => v.size > 1).length;
  const upHit = steps.filter((q) => final[q.b] > final[q.a]);
  const revisitCells = new Set<string>();
  run.rivers.forEach((r, n) => r.cells.forEach((c, k) => r.cells.indexOf(c) !== k && revisitCells.add(`${n}:${c}`)));
  console.log(`\n[道筋の形] 元の道筋で8隣でない段 ${nonAdjRaw}、湖・海を除いた列で8隣でない段 ${nonAdjFiltered}（うち上り ${upHit.filter((q) => !adjacent(q.a, q.b)).length}）、同じ川が同じ升へ戻る回数 ${revisit}（うち A→B→A ${aba}・それ以外 ${selfCross}）、戻る升に触れる上り段 ${upHit.filter((q) => revisitCells.has(`${q.river}:${q.a}`) || revisitCells.has(`${q.river}:${q.b}`)).length}、2本以上の川の道筋が通る升 ${shared}、そこに触れる上り段 ${upHit.filter((q) => riverOf.get(q.a)!.size > 1 || riverOf.get(q.b)!.size > 1).length}`);
  console.log(`上りのある川の数 ${new Set(upHit.map((q) => q.river)).size}/${run.rivers.length}、堰 ${run.dams.length} か所。上りの段の堰までの距離：500m以内 ${upHit.filter((q) => damDist[q.b] <= 500).length}・500m超 ${upHit.filter((q) => damDist[q.b] > 500).length}。上り段の升がどれも異なる組 ${new Set(upHit.map((q) => `${q.a}-${q.b}`)).size}`);

  console.log('\n[上り 上位20]（x y は世界の座標。各段階の値は 上流→下流 の標高 m）');
  for (const q of [...upHit].sort((x, y) => final[y.b] - final[y.a] - (final[x.b] - final[x.a])).slice(0, 20)) {
    const d = final[q.b] - final[q.a];
    const lakeNear = [q.a, q.b].map((i) => NEIGHBORS.some(([dc, dr]) => { const j = neighbor(i, dc, dr); return j >= 0 && run.lakeDepth[j] > 0; }) ? '湖隣' : '-');
    console.log(`+${d.toFixed(2)}m 川${q.river}(${run.rivers[q.river].toSea ? '海' : '支'} ${run.rivers[q.river].areaKm2.toFixed(1)}km²) 添字${q.ka}->${q.kb}/${run.rivers[q.river].cells.length} a(${cellX(q.a).toFixed(4)},${cellY(q.a).toFixed(4)}) b(${cellX(q.b).toFixed(4)},${cellY(q.b).toFixed(4)}) 堰 ${Math.round(damDist[q.a])}/${Math.round(damDist[q.b])}m ${lakeNear.join('/')} 原因 ${causeOf(q, false)}`);
    console.log('    ' + STAGES.map((n, s) => `${n} ${E[s][q.a].toFixed(1)}→${E[s][q.b].toFixed(1)}`).join(' | ') + ` | bed ${bed[q.a].toFixed(2)}→${bed[q.b].toFixed(2)} own ${run.traced.ownH[q.river][q.ka].toFixed(2)}→${run.traced.ownH[q.river][q.kb].toFixed(2)}`);
  }

  // 底の上り（carve）で別の川の筆が効いた段：上流側の升 a がその川の中心線の升か、筆の幅だけがかかった升か
  {
    let onCentre = 0;
    let brushOnly = 0;
    for (const q of steps) {
      if (!(final[q.b] > final[q.a]) || onsetOf(q, (d) => d > 0) !== 'carve') continue;
      const own = run.traced.ownerRiver[q.a];
      if (own === q.river) continue;
      if (run.rivers[own].cells.includes(q.a)) onCentre++;
      else brushOnly++;
    }
    console.log(`\n[別の川の筆の上り] 上流側の升がその川の中心線 ${onCentre}・筆の幅だけ ${brushOnly}`);
  }

  // fill で生まれた上り・同じ高さ：b から水の下る向きにたどり、水位で持ち上げられていない最初の升（越え口）が何か
  {
    const before = E[CARVE + 4]; // dams の後（fill の直前）
    const riverSet = run.traced.map.river;
    const sill = new Map<string, number>();
    let lost = 0;
    for (const q of steps) {
      if (!(final[q.b] >= final[q.a]) || onsetOf(q, final[q.b] > final[q.a] ? (d) => d > 0 : (d) => d === 0) !== 'fill') continue;
      let i = final[q.b] > final[q.a] ? q.b : q.a;
      for (let k = 0; k < 100000 && E[CARVE + 5][i] > before[i] && final[i] >= 0; k++) {
        let best = -1;
        for (const [dc, dr] of NEIGHBORS) {
          const j = neighbor(i, dc, dr);
          if (j >= 0 && E[CARVE + 5][j] < E[CARVE + 5][i] && (best < 0 || E[CARVE + 5][j] < E[CARVE + 5][best])) best = j;
        }
        if (best < 0) {
          lost++;
          break;
        }
        i = best;
      }
      const what = damCells[i] ? '堰の土砂' : final[i] < 0 ? '海' : riverSet[i] ? (bed[i] === before[i] ? '川の升（底のまま）' : '川の升（底と違う）') : before[i] !== E[CARVE][i] ? '川でない升（carve の後に変わった）' : E[CARVE][i] !== E[1][i] ? '川でない升（谷壁の刻み）' : '川でない升（元の地形）';
      bump(sill, what);
    }
    console.log(`\n[fill で生まれた上り・同じ高さの越え口] ${JSON.stringify(Object.fromEntries(sill))} 下る先なし ${lost}`);
  }

  // 堰と、堰・湖で生まれた 1 m 以上の上り：上流側の升 a から最も急に下ると、どこへ出るか
  {
    console.log('\n[堰] 番号\t高さm\t土砂の升\t道筋の升のうち土砂\t隣の湖の升（連なり全体）');
    run.dams.forEach((d, n) => {
      const onPath = new Set(run.rivers.flatMap((r) => r.cells.filter((c) => d.dam.includes(c)))).size;
      const lake = new Set<number>();
      const stack: number[] = [];
      for (const i of d.dam) for (const [dc, dr] of NEIGHBORS) {
        const j = neighbor(i, dc, dr);
        if (j >= 0 && run.lakeDepth[j] > 0 && !lake.has(j)) lake.add(j), stack.push(j);
      }
      while (stack.length) {
        const i = stack.pop()!;
        for (const [dc, dr] of NEIGHBORS) {
          const j = neighbor(i, dc, dr);
          if (j >= 0 && run.lakeDepth[j] > 0 && !lake.has(j)) lake.add(j), stack.push(j);
        }
      }
      console.log(`${n}\t${d.damM.toFixed(1)}\t${d.dam.length}\t${onPath}\t${lake.size}`);
    });
    console.log('[1m以上の上り（原因 dams）] a から最急降下でたどった行き先');
    for (const q of steps) {
      if (!(final[q.b] - final[q.a] >= 1) || onsetOf(q, (d) => d > 0) !== 'dams') continue;
      const cells = run.rivers[q.river].cells;
      const where = new Map<number, number>();
      cells.forEach((c, k) => where.set(c, k));
      let i = q.a;
      let viaDam = 0;
      let rejoin = -1;
      let n = 0;
      let off = 0;
      let firstOff = '';
      for (; n < 200000 && final[i] >= 0; n++) {
        let best = -1;
        let steep = 0;
        for (const [dc, dr, m] of NEIGHBORS) {
          const j = neighbor(i, dc, dr);
          if (j >= 0 && (final[i] - final[j]) / m > steep) (steep = (final[i] - final[j]) / m), (best = j);
        }
        if (best < 0) break;
        i = best;
        if (damCells[i]) viaDam++;
        const k = where.get(i);
        if (k === undefined) {
          if (!firstOff) {
            const others = run.rivers.flatMap((r, m) => (r.cells.includes(i) ? [m] : []));
            firstOff = `歩 ${n + 1} 標高 ${final[i].toFixed(1)}（a は ${final[q.a].toFixed(1)}） ${damCells[i] ? '土砂' : others.length ? `川${others.join(',')}の中心線` : run.traced.map.river[i] ? '川の幅の升' : '川でない升'}`;
          }
          off++;
        }
        else if (k >= q.kb && rejoin < 0 && off > 0) rejoin = k;
      }
      console.log(`川${q.river} 添字${q.ka}->${q.kb} +${(final[q.b] - final[q.a]).toFixed(2)}m: ${final[i] < 0 ? '海に着く' : '行き止まり'} 歩数 ${n}・道筋を外れた升 ${off}・通った土砂の升 ${viaDam}・道筋の下流へ戻る添字 ${rejoin}・最初に道筋を外れる所 ${firstOff}`);
    }
  }

  // 堰の土砂の形：最大の堰の上り（3段まで）の前後の道筋の升が、堰の土砂かどうかと、谷の軸に沿った距離（dropDams と同じ式）
  {
    const shown = steps.filter((q) => final[q.b] - final[q.a] >= 1 && adjacent(q.a, q.b) && onsetOf(q, (d) => d > 0) === 'dams').sort((x, y) => final[y.b] - final[y.a] - (final[x.b] - final[x.a])).slice(0, 3);
    console.log('\n[堰の形] 添字:土砂か(D/-) 軸沿いm/横m 刻み後→堰の後の標高');
    for (const q of shown) {
      const d = run.dams.find((o) => o.dam.includes(q.b))!;
      const cells = run.rivers[q.river].cells;
      // 軸は堰を置いた川の道筋の ±6 添字（foot を持つ最初の川）
      const host = run.rivers.find((r) => r.cells.includes((d as unknown as { foot: number }).foot))!;
      const foot = (d as unknown as { foot: number }).foot;
      const k = host.cells.indexOf(foot);
      const tx = (cellX(host.cells[k + 6]) - cellX(host.cells[k - 6])) * WORLD_SCALE.sizeM;
      const ty = (cellY(host.cells[k + 6]) - cellY(host.cells[k - 6])) * WORLD_SCALE.sizeM;
      const L = Math.hypot(tx, ty) || 1;
      console.log(`川${q.river} 添字${q.ka}->${q.kb}（堰の高さ ${d.damM.toFixed(1)}m・軸沿いの上限 ${(d.damM * 3).toFixed(0)}m・足の標高 ${E[CARVE + 3][foot].toFixed(1)}）`);
      console.log('  ' + Array.from({ length: 17 }, (_, n) => q.ka - 8 + n).filter((n) => n >= 0 && n < cells.length).map((n) => {
        const i = cells[n];
        const dc = (col(i) - col(foot)) * CELL_W_M;
        const dr = (row(i) - row(foot)) * CELL_H_M;
        return `${n}:${d.dam.includes(i) ? 'D' : '-'} ${Math.round(Math.abs((dc * tx + dr * ty) / L))}/${Math.round(Math.abs((-dc * ty + dr * tx) / L))} ${E[CARVE + 3][i].toFixed(1)}→${E[CARVE + 4][i].toFixed(1)}`;
      }).join(' ; '));
    }
  }

  // 原因が堰の段（飛びを含む）：堰の軸に対する位置。軸沿いの距離は下流が正（dropDams と同じ軸）
  {
    const by = new Map<string, number>();
    for (const q of steps) {
      if (!(final[q.b] > final[q.a]) || onsetOf(q, (d) => d > 0) !== 'dams') continue;
      const d = run.dams.find((o) => o.dam.includes(q.b));
      if (!d) {
        bump(by, 'b が土砂でない');
        continue;
      }
      const foot = (d as unknown as { foot: number }).foot;
      const host = run.rivers.find((r) => r.cells.includes(foot))!;
      const k = host.cells.indexOf(foot);
      const tx = (cellX(host.cells[k + 6]) - cellX(host.cells[k - 6])) * WORLD_SCALE.sizeM;
      const ty = (cellY(host.cells[k + 6]) - cellY(host.cells[k - 6])) * WORLD_SCALE.sizeM;
      const L = Math.hypot(tx, ty) || 1;
      const along = (i: number): number => ((col(i) - col(foot)) * CELL_W_M * tx + (row(i) - row(foot)) * CELL_H_M * ty) / L;
      const side = along(q.b) > 0 ? '下流側の面' : '上流側の面';
      const move = along(q.b) > 0 ? (Math.abs(along(q.b)) < Math.abs(along(q.a)) ? '道筋が軸沿いに足へ戻る' : '道筋は足から離れる') : '道筋が足へ近づく（面を登る）';
      bump(by, `${side}・${move}・a は${d.dam.includes(q.a) ? '土砂' : '土砂の外'}${adjacent(q.a, q.b) ? '' : '・飛び'}`);
    }
    console.log(`\n[堰の上りの位置] ${JSON.stringify(Object.fromEntries(by))}`);
  }

  if (counterfactual) {
    console.log('\n[反証] 段階を1つ飛ばす／底の描き方を変える（飛ばした後の段階も変わる）');
    console.log('条件\t段\t上り\t同じ\t最大m\t上り<0.1\t0.1-5\t>=5\t湖の升');
    for (const skip of ['none', 'rough', 'erode', 'plain', 'dams', 'fill', 'dams+fill', 'oxbow', 'mud', 'carve', 'fill:heap', 'bed:centerline', 'bed:centerline+fill:heap', 'bed:monotone'] as Skip[]) {
      const r = pipeline(seed, macro, skip, false);
      const st = stepsOf(r.rivers, r.river);
      const c = count(st, r.elevation);
      const ds = st.map((q) => r.elevation[q.b] - r.elevation[q.a]).filter((d) => d > 0);
      console.log(`${skip}\t${c.steps}\t${c.up}\t${c.flat}\t${c.max}\t${ds.filter((d) => d < 0.1).length}\t${ds.filter((d) => d >= 0.1 && d < 5).length}\t${ds.filter((d) => d >= 5).length}\t${r.lakeDepth.reduce((s, v) => s + (v > 0 ? 1 : 0), 0)}`);
    }
  }
  console.log(`（${((Date.now() - t0) / 1000).toFixed(0)} 秒）`);
}
