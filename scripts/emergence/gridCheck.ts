/**
 * 空間索引の一致確認（docs/emergence-meter-expectation-grid-fix-spec-2026-12-14.md 6章）
 *
 * 同じシードの世界を2つ並べて1 Tick ずつ進める：
 *   A = 既定の人数下限（規模の spatialIndexMinAgents）、B = 0人から空間索引を使う
 * - 毎 Tick、個体の顔ぶれ・位置・主な値と乱数の状態から作る軽いハッシュを比べ、最初に食い違った Tick と直前の一致した Tick を出す
 * - CHECKPOINT ごとに状態全体のハッシュ（scripts/parallel/stateHash.mjs。空間索引そのものは除く）を比べる
 * - B では問い合わせごとに、全員を順に調べた結果と索引の候補から選んだ結果（集合と順序）を比べる監査を有効にする
 * - 監査の後、終了時の状態で、ランダムでない決まった中心・半径の組について within() と全員走査を比べる
 * - 状態が最後まで一致した時だけ、同じ世界の Tick 時間として A と B の時間を並べる（一致しなければ時間は出すが比較には使わない）
 *
 * 使い方: npx tsx scripts/emergence/gridCheck.ts <シード> <Tick数>
 * 結果は @@RESULT@@ に続けて JSON で出す
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { gridAudit, resetGridAudit, setMechanisms } from '../../src/engine/Mechanisms';
import { SpatialGrid } from '../../src/utils/spatialGrid';
import type { WorldAgent } from '../../src/models/WorldAgent';
import type { SimulationWorldState } from '../../src/models/WorldState';
// @ts-expect-error 型定義のない .mjs
import { stateHash } from '../parallel/stateHash.mjs';
import { stepBeat } from '../timescale/clock';

declare const process: { argv: string[]; stdout: { write(s: string): void } };

const [seedArg, ticksArg] = process.argv.slice(2);
const seed = Number(seedArg ?? 1000);
const ticks = Number(ticksArg ?? 1500);
const CHECKPOINT = 500;

const mk = () => new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const A = mk();
const B = mk();

const f64 = new Float64Array(1);
const u32 = new Uint32Array(f64.buffer);
function quickHash(e: SimulationEngine): string {
  const st = e.getState();
  const buf: number[] = [st.tick, st.nextId, st.agents.length, (e as unknown as { rng: { state: number } }).rng.state];
  for (const a of st.agents) {
    for (const v of [a.id, a.x, a.y, a.energy, a.satiety, a.wealth, a.w[0], a.w[1], a.w[2], a.w[3]]) {
      f64[0] = v;
      buf.push(u32[0], u32[1]);
    }
  }
  // 2本の 32bit の掛け算ハッシュ（暗号的な強さは要らない。食い違いの検出だけ）
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (const x of buf) {
    h1 = Math.imul(h1 ^ (x >>> 0), 0x01000193);
    h2 = Math.imul(h2 + (x >>> 0), 0x5bd1e995) ^ (h2 >>> 13);
  }
  return `${(h1 >>> 0).toString(16)}${(h2 >>> 0).toString(16)}`;
}

function fullHash(e: SimulationEngine): string {
  const st = e.getState() as SimulationWorldState;
  const grid = st.agentGrid;
  st.agentGrid = null;
  try {
    return stateHash({ st, rng: (e as unknown as { rng: { state: number } }).rng.state });
  } finally {
    st.agentGrid = grid;
  }
}

const msA = new Float64Array(ticks);
const msB = new Float64Array(ticks);
let firstDiff = -1;
let lastMatch = 0;
const checkpoints: { tick: number; a: string; b: string; same: boolean }[] = [];
const popAt: number[] = [];
let gridOnFromA = -1;
resetGridAudit();
for (let i = 0; i < ticks; i++) {
  setMechanisms({});
  let t = performance.now();
  stepBeat(A);
  msA[i] = performance.now() - t;
  if (gridOnFromA < 0 && A.getState().agentGrid) gridOnFromA = A.getState().tick;
  setMechanisms({ gridMinAgents: 0, gridAudit: true });
  t = performance.now();
  stepBeat(B);
  msB[i] = performance.now() - t;
  const tick = A.getState().tick;
  popAt.push(A.getState().agents.length);
  if (firstDiff < 0) {
    if (quickHash(A) === quickHash(B)) lastMatch = tick;
    else firstDiff = tick;
  }
  if (tick % CHECKPOINT === 0 || i === ticks - 1) {
    const a = fullHash(A);
    const b = fullHash(B);
    checkpoints.push({ tick, a: a.slice(0, 16), b: b.slice(0, 16), same: a === b });
  }
}
setMechanisms({});

// 終了時の状態での within() と全員走査の比較（中心は格子状、半径は情報の距離の幅に合わせた数種）
const st = B.getState();
const grid = new SpatialGrid<WorldAgent>(0.02);
grid.rebuild(st.agents);
let probes = 0;
let probeSetDiff = 0;
let probeOrderDiff = 0;
for (let gx = 0.05; gx < 1; gx += 0.1) {
  for (let gy = 0.05; gy < 1; gy += 0.1) {
    for (const r of [0.001, 0.005, 0.02, 0.05, 0.12]) {
      probes++;
      const got = grid.within(gx, gy, r);
      const brute = st.agents.filter((o) => Math.hypot(o.x - gx, o.y - gy) <= r);
      const sameSet = got.length === brute.length && new Set(got).size === brute.filter((o) => got.includes(o)).length;
      if (!sameSet) probeSetDiff++;
      else if (got.some((o, k) => o !== brute[k])) probeOrderDiff++;
    }
  }
}

function stats(xs: Float64Array) {
  const s = Array.from(xs).sort((a, b) => a - b);
  return { median: s[Math.floor(s.length / 2)], p95: s[Math.floor(s.length * 0.95)], max: s[s.length - 1], total: s.reduce((p, q) => p + q, 0) };
}
const allSame = firstDiff < 0 && checkpoints.every((c) => c.same);
const out = {
  seed,
  ticks,
  gridOnFromA,
  firstDiffTick: firstDiff,
  lastMatchTick: lastMatch,
  checkpoints,
  allSame,
  audit: { ...gridAudit },
  probes: { probes, setDiff: probeSetDiff, orderDiff: probeOrderDiff },
  popMax: Math.max(...popAt),
  popEnd: popAt[popAt.length - 1],
  timeA: stats(msA),
  timeB: stats(msB),
  // B は監査（全員走査）を含むので、時間の比較は監査なしの別測定で行う（emergenceReport の grid 条件）
  timeNote: 'B の時間は監査（問い合わせごとの全員走査）を含む',
};
process.stdout.write(`@@RESULT@@${JSON.stringify(out)}\n`);
