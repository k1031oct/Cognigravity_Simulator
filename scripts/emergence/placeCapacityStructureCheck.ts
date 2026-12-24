/**
 * 砂絵・潮珀結節の場所ごとの容量（2026-12-20。設計判断項目5）の構造確認。**実走の事例ではない**（状態・位置・数を強制する）。
 * 実際の homeStage／awayStage（shedAmber）／onMemoryDisplaced／processEnvironmentMaintenance を通す。
 * 使い方: npx tsx scripts/emergence/placeCapacityStructureCheck.ts
 *  P0. 配線：src で sandArts.length／shiohakuNodes.length を読む行の洗い出し（ソースの文字列）
 *  P1. 砂絵（稜線の共鳴。BandStages.homeStage）：容量いっぱいの場所では描けない、別の場所では描ける（世界の総数が従来の上限以上でも）
 *  P2. 砂絵（押し出された記憶。RecordedMedia.onMemoryDisplaced）：同上
 *  P3. 潮珀（BandStages.awayStage→shedAmber）：容量いっぱいの場所では吐けない、別の場所では吐ける（世界の総数が従来の上限以上でも）
 *  P4. 深海結晶からの結節（FateAndMortalityProcessor.processEnvironmentMaintenance）：浮かぶ場所が容量いっぱいなら浮かばない、余地があれば浮かぶ
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw, readdirSync as readdirSyncRaw, statSync as statSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
const readdirSync = readdirSyncRaw as (d: string) => string[];
const statSync = statSyncRaw as (p: string) => { isDirectory(): boolean };
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { computeEnvClocks } from '../../src/models/WorldState';
import { awayStage, homeStage } from '../../src/models/BandStages';
import { bodyTermsOf } from '../../src/models/BodyTerms';
import { onMemoryDisplaced } from '../../src/engine/RecordedMedia';
import { processEnvironmentMaintenance } from '../../src/engine/FateAndMortalityProcessor';
import { newPacket } from '../../src/engine/InformationPropagation';
import { capacityPlaceOf, nodesAt, sandArtsAt, NODES_PER_PLACE, SAND_ARTS_PER_PLACE } from '../../src/engine/PlaceCapacity';
import { scaleCount } from '../../src/data/worldScale';
import { ABYSSAL_SHED_NOISE, SHIOHAKU_NODE_VALUE_MAX } from '../../src/data/worldConstants';
import { SeededRandom } from '../../src/utils/prng';
import type { KnownMemory } from '../../src/models/InformationTypes';
import { runBeats } from '../timescale/clock';
import { homelandAtLevel, homelandX } from '../../src/models/Geography';
import { amberRiseX } from '../../src/engine/space/AmberRise';

declare const process: { exitCode?: number };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const out: string[] = [];
const ok = (c: boolean): string => (c ? '成立' : '【不成立】');
const env = { ...computeEnvClocks(state), rhythmProgress: 0.4 };
// 2026-12-20 判断6：区画ごとの容量は素の基本値（populationFactor を掛けない）
const SAND_CAP = SAND_ARTS_PER_PLACE;
const NODE_CAP = NODES_PER_PLACE;
// 世界の総数の比べ（P1〜P4 の「世界の総数が従来の上限以上でも」）は、従来の世界の上限 scaleCount(基の値) を使う
const OLD_WORLD_SAND = scaleCount(state.scale, SAND_ARTS_PER_PLACE);
const OLD_WORLD_NODE = scaleCount(state.scale, NODES_PER_PLACE);
out.push(`容量（区画ごと）：砂絵 ${SAND_CAP}、結節 ${NODE_CAP}（素の基本値。populationFactor を掛けない）。従来の世界の上限：砂絵 ${OLD_WORLD_SAND}、結節 ${OLD_WORLD_NODE}`);

// P0
{
  const files: string[] = [];
  const walk = (d: string): void => {
    for (const e of readdirSync(d)) {
      const p = `${d}/${e}`;
      if (statSync(p).isDirectory()) walk(p);
      else if (p.endsWith('.ts')) files.push(p);
    }
  };
  walk('src');
  const hits = (re: RegExp): string[] =>
    files.flatMap((p) => readFileSync(p, 'utf8').split('\n').map((l, i) => [l, i] as const).filter(([l]) => re.test(l)).map(([l, i]) => `${p}:${i + 1}: ${l.trim().slice(0, 140)}`));
  const total = hits(/(sandArts|shiohakuNodes)\.length/);
  out.push(`P0. src で sandArts.length／shiohakuNodes.length を読む行：${total.length} 件`);
  for (const h of total) out.push(`    ${h}`);
  const capCmp = hits(/(sandArts|shiohakuNodes)\.length\s*(<|>=|>|<=)\s*scaleCount/);
  out.push(`P0. 世界の総数を上限（scaleCount）と比べる行：${capCmp.length} 件 ${ok(capCmp.length === 0)}`);
}

const [A, B] = state.agents;
const fillSand = (x: number, y: number, n: number): void => {
  for (let i = 0; i < n; i++) state.sandArts.push({ x, y, life: 100 });
};
const fillNodes = (x: number, y: number, n: number): void => {
  for (let i = 0; i < n; i++) state.shiohakuNodes.push({ x, y, value: 20, origin: 'initial', born: 0 });
};

// P1
{
  const h = A;
  h.species = 'highlander';
  h.genesis = 'climbed';
  h.partnerId = null; h.isRebel = false;
  state.agents = [h, B] as typeof state.agents;
  state.agentGrid = null;
  const FULL = { x: 0.31, y: 0.1 };
  const FREE = { x: 0.71, y: 0.1 };
  const pf = capacityPlaceOf(FULL.x, FULL.y);
  const pe = capacityPlaceOf(FREE.x, FREE.y);
  state.sandArts = [];
  fillSand(FULL.x, FULL.y, SAND_CAP);
  fillSand(0.5, 0.05, OLD_WORLD_SAND - SAND_CAP + 3); // 世界の総数を従来の世界の上限以上にする（別の場所）
  const run = (pos: { x: number; y: number }): { own: number; total: number } => {
    h.x = pos.x; h.y = pos.y; h.energy = 100;
    const place = capacityPlaceOf(pos.x, pos.y);
    const b = sandArtsAt(state, place);
    const t = state.sandArts.length;
    homeStage({ agent: h, env, state, rng: new SeededRandom(3), tide: 0.5, mist: 0.2, body: bodyTermsOf(h) });
    return { own: sandArtsAt(state, place) - b, total: state.sandArts.length - t };
  };
  const r1 = run(FULL);
  out.push(`P1. 稜線の共鳴：容量いっぱい（${SAND_CAP}）の場所 ${pf} で描こうとした：その場所の増分 ${r1.own}、世界の増分 ${r1.total} ${ok(r1.own === 0 && r1.total === 0)}`);
  const before = state.sandArts.length;
  const r2 = run(FREE);
  out.push(`P1. 稜線の共鳴：世界の総数 ${before}（従来の世界の上限 ${OLD_WORLD_SAND} 以上）で、空きのある場所 ${pe} で描いた：その場所の増分 ${r2.own}、世界の増分 ${r2.total} ${ok(r2.own === 1 && r2.total === 1)}`);
  // 同じ場所を容量まで描き重ねる
  let drew = 0;
  for (let i = 0; i < SAND_CAP + 3; i++) drew += run(FREE).own;
  out.push(`P1. 同じ場所 ${pe} で続けて ${SAND_CAP + 3} 回描こうとした：描けた ${drew} 回、その場所の数 ${sandArtsAt(state, pe)} ${ok(sandArtsAt(state, pe) === SAND_CAP)}`);
}

// P2
{
  const h = A;
  h.species = 'highlander';
  h.w[1] = 0; // 記録を書く人（canWrite）にしない
  const FULL = { x: 0.21, y: 0.15 };
  const FREE = { x: 0.81, y: 0.15 };
  state.sandArts = [];
  state.infoRecords = [];
  fillSand(FULL.x, FULL.y, SAND_CAP);
  fillSand(0.5, 0.05, OLD_WORLD_SAND - SAND_CAP + 3);
  const mem = (): KnownMemory => ({ packet: newPacket(state, 'vein', state.infoStats.nextPacketId, 0.5, 0.7, '潮珀鉱脈', 999), fidelity: 1, heardTick: state.tick, via: 'witness' });
  const run = (pos: { x: number; y: number }): { own: number; total: number } => {
    h.x = pos.x; h.y = pos.y; h.energy = 100;
    const place = capacityPlaceOf(pos.x, pos.y);
    const b = sandArtsAt(state, place);
    const t = state.sandArts.length;
    onMemoryDisplaced(state, h, mem());
    return { own: sandArtsAt(state, place) - b, total: state.sandArts.length - t };
  };
  const r1 = run(FULL);
  out.push(`P2. 押し出された記憶：容量いっぱいの場所 ${capacityPlaceOf(FULL.x, FULL.y)}：その場所の増分 ${r1.own}、世界の増分 ${r1.total} ${ok(r1.own === 0 && r1.total === 0)}`);
  const before = state.sandArts.length;
  const r2 = run(FREE);
  out.push(`P2. 押し出された記憶：世界の総数 ${before}（従来の世界の上限 ${OLD_WORLD_SAND} 以上）で、空きのある場所 ${capacityPlaceOf(FREE.x, FREE.y)}：その場所の増分 ${r2.own}、世界の増分 ${r2.total} ${ok(r2.own === 1 && r2.total === 1)}`);
  let drew = 0;
  // 同じ場所に重ねると「近くの同じ記録」の判断が先に効かないよう、毎回別の記憶（別の rootId）
  for (let i = 0; i < SAND_CAP + 3; i++) drew += run(FREE).own;
  const pe = capacityPlaceOf(FREE.x, FREE.y);
  out.push(`P2. 同じ場所 ${pe} で続けて ${SAND_CAP + 3} 回：描けた ${drew} 回、その場所の数 ${sandArtsAt(state, pe)} ${ok(sandArtsAt(state, pe) === SAND_CAP)}`);
}

// P3
{
  const s = B;
  s.species = 'abyssal';
  s.genesis = 'climbed';
  s.partnerId = null; s.isRebel = false;
  s.cycleState = 'excursion';
  s.homeward = null;
  state.agents = [A, s] as typeof state.agents;
  state.agentGrid = null;
  // 世界の座標の y は地形の段ではないので、潮間帯の段の場所を地形から引く
  const FULL = homelandAtLevel(homelandX(0.33), 0.6);
  const FREE = homelandAtLevel(homelandX(0.66), 0.6);
  const OTHER = homelandAtLevel(homelandX(0.5), 0.74);
  state.shiohakuNodes = [];
  fillNodes(FULL.x, FULL.y, NODE_CAP);
  fillNodes(OTHER.x, OTHER.y, OLD_WORLD_NODE - NODE_CAP + 3);
  const run = (pos: { x: number; y: number }): { own: number; total: number; zone: string } => {
    s.x = pos.x; s.y = pos.y; s.noise = ABYSSAL_SHED_NOISE + 10; s.cycleState = 'excursion';
    const place = capacityPlaceOf(pos.x, pos.y);
    const b = nodesAt(state, place);
    const t = state.shiohakuNodes.length;
    awayStage({ agent: s, env, state, rng: new SeededRandom(3), tide: 0.5, mist: 0.2, body: bodyTermsOf(s) });
    return { own: nodesAt(state, place) - b, total: state.shiohakuNodes.length - t, zone: s.getZone() };
  };
  const r1 = run(FULL);
  out.push(`P3. 潮珀：容量いっぱい（${NODE_CAP}）の場所 ${capacityPlaceOf(FULL.x, FULL.y)}（領域 ${r1.zone}）で吐こうとした：その場所の増分 ${r1.own}、世界の増分 ${r1.total}、吐けなかった印（shedBlockedTick=${s.shedBlockedTick}／今 ${state.tick}） ${ok(r1.zone === 'tidal' && r1.own === 0 && r1.total === 0 && s.shedBlockedTick === state.tick)}`);
  const before = state.shiohakuNodes.length;
  const r2 = run(FREE);
  out.push(`P3. 潮珀：世界の総数 ${before}（従来の世界の上限 ${OLD_WORLD_NODE} 以上）で、空きのある場所 ${capacityPlaceOf(FREE.x, FREE.y)}：その場所の増分 ${r2.own}、世界の増分 ${r2.total} ${ok(r2.own === 1 && r2.total === 1)}`);
  // 同じ場所を容量まで
  const pe = capacityPlaceOf(FREE.x, FREE.y);
  let shed = 0;
  for (let i = 0; i < NODE_CAP + 3; i++) shed += run(FREE).own;
  out.push(`P3. 同じ場所 ${pe} で続けて ${NODE_CAP + 3} 回：吐けた ${shed} 回、その場所の数 ${nodesAt(state, pe)} ${ok(nodesAt(state, pe) === NODE_CAP)}`);
}

// P4
{
  const SEED = 77;
  const peek = new SeededRandom(SEED);
  // processEnvironmentMaintenance と同じ順に乱数を読んで、浮かぶ場所を先に知る
  peek.range(16, SHIOHAKU_NODE_VALUE_MAX);
  const riseX = amberRiseX(state.worldSeed, peek.range(0, 1), homelandAtLevel);
  const { x, y } = homelandAtLevel(riseX, peek.range(0.69, 0.78));
  const place = capacityPlaceOf(x, y);
  const tryRise = (): { own: number; total: number; core: number } => {
    state.veinCredit = 1;
    state.coreMemory = 400;
    const b = nodesAt(state, place);
    const t = state.shiohakuNodes.length;
    processEnvironmentMaintenance(state, new SeededRandom(SEED), 0.5, 0.2, 0);
    return { own: nodesAt(state, place) - b, total: state.shiohakuNodes.length - t, core: state.coreMemory };
  };
  state.shiohakuNodes = [];
  fillNodes(x, y, NODE_CAP);
  const r1 = tryRise();
  out.push(`P4. 深海結晶：浮かぶ場所 ${place}（x ${x.toFixed(3)}, y ${y.toFixed(3)}）が容量いっぱい：その場所の増分 ${r1.own}、世界の増分 ${r1.total}、深海記憶 400→${r1.core} ${ok(r1.own === 0 && r1.total === 0 && r1.core === 400)}`);
  state.shiohakuNodes = [];
  const others = [0.2, 0.8, 0.5].map((u) => homelandAtLevel(homelandX(u), 0.72)).filter((p) => capacityPlaceOf(p.x, p.y) !== place);
  fillNodes(others[0].x, others[0].y, NODE_CAP);
  fillNodes(others[1].x, others[1].y, OLD_WORLD_NODE - NODE_CAP + 3);
  const before = state.shiohakuNodes.length;
  const r2 = tryRise();
  out.push(`P4. 深海結晶：世界の総数 ${before}（従来の世界の上限 ${OLD_WORLD_NODE} 以上。別の場所に）で、浮かぶ場所 ${place} は空き：その場所の増分 ${r2.own}、世界の増分 ${r2.total}、深海記憶 400→${r2.core.toFixed(2)} ${ok(r2.own === 1 && r2.total === 1 && r2.core < 400)}`);
}

for (const l of out) console.log(l);
const bad = out.filter((l) => l.includes('【不成立】')).length;
console.log(`不成立: ${bad}`);
if (bad > 0) process.exitCode = 1;
