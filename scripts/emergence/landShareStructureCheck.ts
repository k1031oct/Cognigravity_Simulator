/**
 * 土地の開発度と労働力の合算・分け前の置き換え（2026-12-20 その2）の構造確認。**実走の事例ではない**（位置・職・Tick・区画の状態を強制する）。
 * 実際の LandPlots.workPlot／devHere／processEcologyAndSupply を通し、ソースも検査する。
 * 使い方: npx tsx scripts/emergence/landShareStructureCheck.ts
 *  L. 世界側の労働力の合算・式の分け前なしに、本人の働きが区画の開発度に積み上がり、本人の人日と区画の残りから取り分が進む
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { processEcologyAndSupply } from '../../src/engine/IndustrySupplyChainEngine';
import { CULTIVATION_PER_WORKER, LAND_CAPACITY, devHere, plotKey, workPlot } from '../../src/engine/LandPlots';
import { ROUND_WORK_TICKS } from '../../src/engine/WorkSettlement';
import { FOOD_DAY_TICKS } from '../../src/data/ecologyAndIndustries';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { runBeats } from '../timescale/clock';
import { geographyFor } from '../../src/models/Geography';

declare const process: { exitCode?: number };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const out: string[] = [];
let bad = 0;
const ok = (c: boolean): string => {
  if (!c) bad++;
  return c ? '成立' : '【不成立】';
};
const all = [...state.agents].sort((p, q) => p.id - q.id);
const [A, B, C] = all;
if (!A || !B || !C) throw new Error('個体が足りない（未検証）');
const src = (f: string): string => readFileSync(f, 'utf8');
// 区画の横の切り分け（DecomposerLayer.patchAt）は始まりの土地の x が起点。西と東の別の区画を、そこからの位置で取る
const WEST = geographyFor(1000).homeland.x + 0.1;
const EAST = geographyFor(1000).homeland.x + 0.9;
const near = (x: number, y: number): boolean => Math.abs(x - y) < 1e-9;

function prep(x: WorldAgent, job: WorldAgent['job'], px: number, py: number): void {
  x.species = 'human'; x.partnerId = null; x.energy = 80; x.satiety = 50; x.isRebel = false; x.task = null;
  x.age = Math.floor(x.maxAge * 0.3); x.job = job; x.workedJob = job; x.workedTicks = 0; x.atWorkTick = -9999;
  x.x = px; x.y = py; x.homeX = px; x.homeY = py; x.workSpot = null; x.supplyProgress = 0;
}
const reset = (): void => {
  state.ecosystem.plots = {};
};

// L1・L2：ソース
{
  const ind = src('src/engine/IndustrySupplyChainEngine.ts');
  const ja = src('src/engine/JobAssignment.ts');
  const eg = src('src/models/EcosystemGrid.ts');
  const lp = src('src/engine/LandPlots.ts');
  const noAgg = !/countJobLabor/.test(ind + ja) && !/landLabor|perLand|humansIn|updateDevelopment/.test(ind) && !/aquacultureLevel|farmlandLevel/.test(ind + eg);
  out.push(`L1. ソース：世界の職別労働力の合算（countJobLabor）・土地ごとの労働力の合算（landLabor/humansIn）・世界で一つの開発度（aquacultureLevel/farmlandLevel・updateDevelopment）がない ${ok(noAgg)}`);
  const lpCode = lp.replace(/\/\*\*[\s\S]*?\*\//g, '');
  const noShare = !/cultivated\(|FISHING_GROUNDS|share\(/.test(ind) && !/state\.agents/.test(lpCode);
  out.push(`L2. ソース：合計で割る分け前（cultivated(合計)÷合計・漁の 1/(1+土地の漁師/10)）がない・区画の取り分（LandPlots）は他の個体を読まない ${ok(noShare)}`);
}

// L3. 一人の本人：働いた分が本人のいる区画の開発度に積み上がり、別の区画は変わらない。取り分は本人の人日と区画の残りから
{
  reset();
  state.tick += 100;
  prep(A, 'farmer', WEST, 0.55);
  const kA = plotKey(state, 'farm', A.x, A.y);
  const kB = plotKey(state, 'farm', EAST, 0.55);
  const cap = LAND_CAPACITY.farmer * 0.3;
  const days = 1;
  const take = workPlot(state, A, 'farmer', days);
  const expect = cap * (1 - Math.exp((-days * CULTIVATION_PER_WORKER) / cap));
  const devA = state.ecosystem.plots[kA]?.dev ?? -1;
  out.push(`L3. 開発度0の区画で本人が1人日：取り分 ${take.toFixed(3)}（本人の人日と区画の残りからの式 ${expect.toFixed(3)}）、区画Aの開発度 0→${devA.toFixed(3)}、別の区画Bは ${state.ecosystem.plots[kB] ? '作られた' : '触れられていない'} ${ok(near(take, expect) && near(devA, 0.012) && !state.ecosystem.plots[kB])}`);
}

// L4. 同じ区画で同じティックに二人が順に取る：後の人は残りから取る（物理的な取り合い）。合計は以前の cultivated(合計) と同じ形
{
  reset();
  state.tick += 100;
  prep(A, 'farmer', WEST, 0.55); prep(B, 'farmer', WEST, 0.55);
  const t1 = workPlot(state, A, 'farmer', 1);
  // 2人目は1人目が積み上げた後の開発度で上限が決まるので、比べる式は開発度を0に固定した場合の合計と近い値になる
  const t2 = workPlot(state, B, 'farmer', 1);
  const cap = LAND_CAPACITY.farmer * 0.3;
  const joint = cap * (1 - Math.exp((-2 * CULTIVATION_PER_WORKER) / cap));
  out.push(`L4. 同じ区画・同じティックの二人：先 ${t1.toFixed(3)}、後 ${t2.toFixed(3)}（後は残りから）。合計 ${(t1 + t2).toFixed(3)}（合計労働を一度に入れた式 ${joint.toFixed(3)}） ${ok(t2 < t1 && Math.abs(t1 + t2 - joint) < 0.2)}`);
  // L5. 別の区画に何人いても、本人の取り分は変わらない（世界の合算を読まない）
  reset();
  state.tick += 100;
  prep(A, 'farmer', WEST, 0.55); prep(B, 'farmer', EAST, 0.55); prep(C, 'farmer', EAST, 0.55);
  workPlot(state, B, 'farmer', 5); workPlot(state, C, 'farmer', 5);
  const tA = workPlot(state, A, 'farmer', 1);
  const apart = plotKey(state, 'farm', A.x, A.y) !== plotKey(state, 'farm', B.x, B.y);
  reset();
  prep(A, 'farmer', WEST, 0.55);
  const tA0 = workPlot(state, A, 'farmer', 1);
  out.push(`L5. 別の区画で他の二人が5人日ずつ働いた時の本人の取り分 ${tA.toFixed(4)}、他に誰も働かない時 ${tA0.toFixed(4)}（区画は別 ${apart}） ${ok(apart && near(tA, tA0))}`);
}

// L6. 放置：最後に働かれてから1生活日、誰も働かなければ区画の時計で 0.01 荒れる。働いた本人の区画だけ荒れない
{
  reset();
  state.tick += 100;
  prep(A, 'farmer', WEST, 0.55);
  const k = plotKey(state, 'farm', A.x, A.y);
  state.ecosystem.plots[k] = { dev: 0.5, tended: state.tick, at: state.tick, stand: {} };
  state.tick += FOOD_DAY_TICKS + 1;
  const d1 = devHere(state, A, 'farm');
  const d1b = devHere(state, A, 'farm');
  out.push(`L6. 開発度0.5の区画を1生活日放置：${d1.toFixed(4)}（同じティックにもう一度読んでも ${d1b.toFixed(4)}） ${ok(near(d1, 0.49) && near(d1b, d1))}`);
}

// L7. 実際の processEcologyAndSupply：畑の本人が一巡りした時、潮待ち草は本人の区画から本人の人日の分だけ入る。他の区画の働き手の数は読まない
{
  reset();
  state.tick += 100;
  prep(A, 'farmer', WEST, 0.55); prep(B, 'farmer', EAST, 0.55); prep(C, 'farmer', EAST, 0.55);
  state.agents = [A, B, C] as typeof state.agents;
  state.agentGrid = null; state.threats = [];
  for (const w of [A, B, C]) { w.atWorkTick = state.tick; w.supplyProgress = 0.9999; w.larder.food.greens = 0; }
  processEcologyAndSupply(state, 0.5, 0.2);
  const gA = A.larder.food.greens;
  const keyA = plotKey(state, 'farm', A.x, A.y);
  const devA = state.ecosystem.plots[keyA]?.dev ?? 0;
  reset();
  prep(A, 'farmer', WEST, 0.55);
  state.agents = [A] as typeof state.agents;
  state.agentGrid = null;
  A.atWorkTick = state.tick; A.supplyProgress = 0.9999; A.larder.food.greens = 0;
  processEcologyAndSupply(state, 0.5, 0.2);
  const gAlone = A.larder.food.greens;
  out.push(`L7. processEcologyAndSupply：本人の潮待ち草 +${gA.toFixed(4)}（他の区画に二人いる時）、+${gAlone.toFixed(4)}（一人の時）、本人の区画の開発度 ${devA.toFixed(4)} ${ok(gA > 0 && near(gA, gAlone) && devA > 0)}`);
}

// L8. 養殖の潮珀：仕上げた時に本人のいる区画の開発度を読む（開発度0の区画で仕上げれば0、開発した区画なら >0）
{
  reset();
  state.tick += 100;
  prep(A, 'aquaculturist', WEST, 0.95);
  state.agents = [A] as typeof state.agents;
  state.agentGrid = null;
  const kDev = plotKey(state, 'aqua', EAST, 0.95);
  state.ecosystem.plots[kDev] = { dev: 1, tended: state.tick, at: state.tick, stand: {} };
  const settle = (): number => {
    A.workedTicks = ROUND_WORK_TICKS; A.atWorkTick = state.tick; A.supplyProgress = 0;
    const r0 = A.larder.rawShiohaku;
    processEcologyAndSupply(state, 0.5, 0.2);
    return A.larder.rawShiohaku - r0;
  };
  const s0 = settle();
  state.tick++;
  A.x = EAST;
  const s1 = settle();
  out.push(`L8. 養殖の潮珀：開発度0の区画で仕上げ +${s0.toFixed(4)}、開発度1の区画で仕上げ +${s1.toFixed(4)} ${ok(s0 === 0 && s1 > 0)}`);
}

console.log('# 土地の開発度と労働力の合算・分け前の置き換えの構造確認（強制した状態。実走の事例ではない）');
for (const l of out) console.log(l);
if (bad > 0) process.exitCode = 1;
