/**
 * tick%40 の一斉減衰の置き換え（2026-12-20 その3）の構造確認。**実走の事例ではない**（年齢・Tick・覚え・手持ちを強制する）。
 * 実際の Trade.processUnsold／PopulationCarryingCapacity.processFoodConsumptionAndRegime／TradeLedger.fadeEntry・processLedgers を通し、ソースも検査する。
 * 使い方: npx tsx scripts/emergence/ownDayDecayStructureCheck.ts
 *  D. 世界の合図（tick%40）なしに、貯蓄の日の締め・言い値の覚え・取引の覚えの薄れが、本人・覚え自身の経過で進む
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { processUnsold, sellable } from '../../src/engine/Trade';
import { processFoodConsumptionAndRegime } from '../../src/engine/PopulationCarryingCapacity';
import { fadeEntry, processLedgers, recordTrade } from '../../src/engine/TradeLedger';
import { FOOD_DAY_TICKS } from '../../src/data/ecologyAndIndustries';
import { RAW_KINDS } from '../../src/models/CommerceTypes';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { runBeats } from '../timescale/clock';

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
const [A, B] = all;
if (!A || !B) throw new Error('個体が足りない（未検証）');
const src = (f: string): string => readFileSync(f, 'utf8').replace(/\/\*\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const near = (x: number, y: number): boolean => Math.abs(x - y) < 1e-9;
/** 本人の年齢を、1生活日の倍数（境目）か、境目でない値にする */
const ageAt = (x: WorldAgent, boundary: boolean): void => {
  const base = Math.floor((x.maxAge * 0.3) / FOOD_DAY_TICKS) * FOOD_DAY_TICKS;
  x.age = boundary ? base : base + 13;
};
/** world=true なら世界の tick%40==phase のティックへ、false なら外れたティックへ進める */
const tickAt = (world: boolean, phase = 0): void => {
  let t = state.tick + 1;
  while ((t % FOOD_DAY_TICKS === phase) !== world) t++;
  state.tick = t;
};

// D1：ソース
{
  const tr = src('src/engine/Trade.ts');
  const unsoldBody = tr.slice(tr.indexOf('export function processUnsold'), tr.indexOf('export function ownPriceSignal'));
  const fm = src('src/engine/FoodMarket.ts');
  const pcc = src('src/engine/PopulationCarryingCapacity.ts');
  const tl = src('src/engine/TradeLedger.ts');
  const ledBody = tl.slice(tl.indexOf('export function processLedgers'), tl.indexOf('function negotiate'));
  const noWorld =
    !/state\.tick\s*%\s*FOOD_DAY_TICKS/.test(unsoldBody) &&
    /isOwnDayBoundary\(a\)/.test(unsoldBody) &&
    !/isSavingsDayBoundary|tick\s*%\s*FOOD_DAY_TICKS/.test(fm) &&
    !/isSavingsDayBoundary|dayBoundary/.test(pcc) &&
    /if \(isOwnDayBoundary\(a\)\) \{\s*settleSavingsDay\(a\)/.test(pcc) &&
    !/recentObs\s*\*=|stress\s*\*=\s*0\.95/.test(ledBody);
  out.push(`D1. ソース：言い値の見直し（processUnsold）・貯蓄の日の締め（settleSavingsDay の呼び出し）が世界の tick%40 を読まず本人の日の区切り（isOwnDayBoundary）で進む。processLedgers に覚えの一斉の薄れ（recentObs×0.9・stress×0.95）がない ${ok(noWorld)}`);
}

// D2・D3：言い値の覚え（売れ残り）
const rawK = RAW_KINDS.find(() => true)!;
function prepSeller(x: WorldAgent): void {
  x.species = 'human'; x.isRebel = false; x.task = null; x.energy = 80; x.satiety = 100;
  x.lastSoldTick = -100000;
  (x.larder as unknown as Record<string, number>)[rawK] = 50;
}
{
  prepSeller(A);
  ageAt(A, false);
  tickAt(true, 0);
  const before = A.priceSeen[rawK];
  const left = sellable(A, rawK);
  processUnsold(state);
  const same = near(A.priceSeen[rawK], before);
  out.push(`D2. 世界の tick%40==0（tick ${state.tick}）・本人の日の境目でない（年齢 ${A.age}）・売れ残り ${left.toFixed(1)}：言い値の覚え ${before.toFixed(4)}→${A.priceSeen[rawK].toFixed(4)}（動かない） ${ok(left >= 1 && same)}`);
}
{
  prepSeller(A);
  ageAt(A, true);
  tickAt(false, 0);
  const before = A.priceSeen[rawK];
  processUnsold(state);
  out.push(`D3. 世界の tick%40!=0（tick ${state.tick}、%40=${state.tick % FOOD_DAY_TICKS}）・本人の日の境目（年齢 ${A.age}）・売れ残り：言い値の覚え ${before.toFixed(4)}→${A.priceSeen[rawK].toFixed(4)}（×0.95 の ${(before * 0.95).toFixed(4)}） ${ok(near(A.priceSeen[rawK], before * 0.95))}`);
}

// D4・D5：貯蓄の日の締め
function prepSaver(x: WorldAgent): void {
  x.species = 'human'; x.isRebel = false; x.task = null; x.energy = 80; x.satiety = 100;
  x.dayWealthStart = x.wealth - 1; x.daySpend = 0; x.dayExemptLoss = 0;
}
{
  prepSaver(A);
  ageAt(A, false);
  tickAt(true, 0);
  const w = A.w[3];
  const ds = A.dayWealthStart;
  processFoodConsumptionAndRegime(state);
  out.push(`D4. 世界の tick%40==0・本人の日の境目でない（年齢 ${A.age}）：w4 ${w.toFixed(4)}→${A.w[3].toFixed(4)}、日の帳簿の始まり ${ds.toFixed(3)}→${A.dayWealthStart.toFixed(3)}（締めない） ${ok(near(A.w[3], w) && near(A.dayWealthStart, ds))}`);
}
{
  prepSaver(A);
  ageAt(A, true);
  tickAt(false, 0);
  const w = A.w[3];
  processFoodConsumptionAndRegime(state);
  out.push(`D5. 世界の tick%40!=0（%40=${state.tick % FOOD_DAY_TICKS}）・本人の日の境目（年齢 ${A.age}）・その日の稼ぎ1：w4 ${w.toFixed(4)}→${A.w[3].toFixed(4)}、日の帳簿の始まり＝今の手持ち ${near(A.dayWealthStart, A.wealth) ? 'はい' : 'いいえ'} ${ok(A.w[3] > w && near(A.dayWealthStart, A.wealth))}`);
}

// D6〜D8：取引の覚えの薄れ
{
  A.ledger = [];
  tickAt(true, 5); // 覚えを置く tick（%40=5）
  const t0 = state.tick;
  recordTrade(state, A, B, 'obstruction', 'food', 1);
  const e = A.ledger[0];
  const r0 = e.recentObs;
  const s0 = e.stress;
  // 世界の合図（%40==17）が来ても、覚え自身の1生活日が経っていなければ薄れない
  state.tick = t0 + 12; // %40 == 17
  const savedT = A.territoryId;
  processLedgers(state);
  fadeEntry(state, e);
  const d6 = near(e.recentObs, r0) && near(e.stress, s0) && state.tick % FOOD_DAY_TICKS === 17;
  out.push(`D6. 覚えを tick ${t0} に置き、世界の tick%40==17（tick ${state.tick}）で processLedgers を通して読む：近ごろの妨害 ${r0.toFixed(3)}→${e.recentObs.toFixed(3)}、ストレス ${s0.toFixed(3)}→${e.stress.toFixed(3)}（薄れない） ${ok(d6)}`);
  state.tick = t0 + FOOD_DAY_TICKS; // %40 == 5（世界の合図の位相ではない）
  fadeEntry(state, e);
  const d7 = near(e.recentObs, r0 * 0.9) && near(e.stress, s0 * 0.95);
  out.push(`D7. 置いてから丸1生活日（tick ${state.tick}、%40=${state.tick % FOOD_DAY_TICKS}）で読む：近ごろの妨害 ${e.recentObs.toFixed(4)}（×0.9 の ${(r0 * 0.9).toFixed(4)}）、ストレス ${e.stress.toFixed(4)}（×0.95 の ${(s0 * 0.95).toFixed(4)}） ${ok(d7)}`);
  state.tick = t0 + FOOD_DAY_TICKS * 3 + 7;
  fadeEntry(state, e);
  const d8 = near(e.recentObs, r0 * 0.9 ** 3) && near(e.stress, s0 * 0.95 ** 3) && e.fadedTick === t0 + FOOD_DAY_TICKS * 3;
  out.push(`D8. 置いてから3生活日と7Tick（読まずに放置）：近ごろの妨害 ${e.recentObs.toFixed(4)}（×0.9^3 の ${(r0 * 0.9 ** 3).toFixed(4)}）、端数の7Tickは次へ持ち越し（起点 ${e.fadedTick}） ${ok(d8)}`);
  A.territoryId = savedT;
}

for (const l of out) console.log(l);
console.log(`不成立 ${bad}`);
if (bad > 0) process.exitCode = 1;
