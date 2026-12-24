/**
 * 第1段階の追加修正（2026-12-20）の構造確認。**実走の事例ではない**（状態・位置・霧・Tick を強制する）。
 * 実際の behaveNascentHighlander／feedSelf／processWorldObjects／processEcologyAndSupply／fieldSpot を通し、ソースも検査する。
 * 使い方: npx tsx scripts/emergence/stage1EconomyStructureCheck.ts
 *  P. 人型の山の民：知覚していない海の民の今の位置を目標にしない／最後に見た場所へ向かう／どちらもなければ徘徊／主は知覚した相手だけ
 *  Q. 測定の漏れ4経路：判断が測定値（traceTrigger の戻り値・測定器の dyingOfAge・chronicleId・speciesTraits.eaten）を読まない
 *  R. 経済・産業：世界の集計・一斉リセットなしに、本人の一巡りで産業が進む／野の仕事の職場を id の式で決めない
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { computeEnvClocks } from '../../src/models/WorldState';
import { behaveNascentHighlander } from '../../src/models/AgentBehavior';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { clearReach } from '../../src/engine/space/Sight';
import { refreshBlockers } from '../../src/engine/space/Occlusion';
import { feedSelf } from '../../src/engine/NativeMetabolism';
import { homelandAtLevel, homelandX, nearestAtLevel } from '../../src/models/Geography';
import { processWorldObjects, type WorldObject } from '../../src/engine/WorldObjects';
import { processEcologyAndSupply } from '../../src/engine/IndustrySupplyChainEngine';
import { fieldSpot, ROUND_WORK_TICKS } from '../../src/engine/WorkSettlement';
import { ECOLOGY_MACRO_TICK } from '../../src/data/ecologyAndIndustries';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { runBeats } from '../timescale/clock';

declare const process: { exitCode?: number };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const M = state.scale.sizeM;
const out: string[] = [];
let bad = 0;
const ok = (c: boolean): string => {
  if (!c) bad++;
  return c ? '成立' : '【不成立】';
};
const all = [...state.agents].sort((p, q) => p.id - q.id);
const [H, X, W1, W2] = all;
if (!H || !X || !W1 || !W2) throw new Error('個体が足りない（未検証）');
const cnt = (k: string): number => state.familyMeter.counts[k] ?? 0;
const src = (f: string): string => readFileSync(f, 'utf8');
const savedNodes = [...state.shiohakuNodes];

function prep(x: WorldAgent, species: WorldAgent['species']): void {
  x.species = species; x.partnerId = null; x.energy = 80; x.satiety = 50; x.noise = 0; x.etherealness = 0; x.wealth = 10;
  x.isRebel = false; x.job = null; x.task = null; x.genesis = 'climbed'; x.age = Math.floor(x.maxAge * 0.3);
  x.spatial.mist = 0; x.spatial.seen.clear(); x.homeward = null; x.forage = null; x.dwelling = null;
  x.workedTicks = 0; x.workedJob = null; x.atWorkTick = -9999; x.workSpot = null; x.workWaitUntil = -1;
  (x.spatial as { trapped: unknown }).trapped = null;
}
function place(mist: number, ...xs: [WorldAgent, number, number][]): void {
  for (const [x, px, py] of xs) {
    x.x = px; x.y = py; x.homeX = px; x.homeY = py; x.spatial.mist = mist;
  }
  state.agents = xs.map(([x]) => x) as typeof state.agents;
  state.agentGrid = null; state.threats = []; state.buildings = [];
  if (state.space.running) state.space.field.mist.fill(mist);
  refreshBlockers(state);
}
function humanoid(h: WorldAgent): void {
  prep(h, 'highlander');
  h.genesis = 'humanoid'; h.awareness = 0; h.awareOf = null; h.seekSeen = -1;
}

// P. 人型の山の民
{
  state.shiohakuNodes = [];
  humanoid(H); prep(X, 'abyssal');
  // 東へ 0.07（触れる距離）より先まで見通しのきく低地。(0.5,0.55) は今の地形では尾根の陰で、P4 が霧でなく地形で成り立つ
  const hx = 2;
  const hy = 5;
  place(0, [H, hx, hy]);
  const reach = clearReach(state, H, 'person');
  // P1. 知覚の外（晴れていても届かない距離）の海の民、最後に見た場所なし、結節なし → 徘徊（既存の行き先）
  place(0, [H, hx, hy], [X, hx + reach * 1.5, hy]);
  const pX = perceivesPerson(state, H, X);
  const wander = nearestAtLevel(H.x, H.y, 0.5); // 徘徊：本人の今いる所から四方で最も近い段0.5
  const t1 = behaveNascentHighlander(H, state);
  out.push(`P1. 知覚外の海の民（${(reach * 1.5 * M).toFixed(0)}m、知覚=${pX}）・記憶なし・結節なし：行き先 (${t1.x.toFixed(3)},${t1.y.toFixed(3)})、海の民の位置 (${X.x.toFixed(3)},${X.y.toFixed(3)}) ${ok(!pX && t1.x === wander.x && t1.y === wander.y && !(t1.x === X.x && t1.y === X.y))}`);
  // P2. 知覚外の海の民・最後に見た場所あり → 最後に見た場所へ（海の民の今の位置ではない）
  H.seekX = hx - 0.05; H.seekY = hy + 0.05; H.seekSeen = state.tick - 3;
  const t2 = behaveNascentHighlander(H, state);
  out.push(`P2. 知覚外の海の民・最後に見た場所 (${H.seekX.toFixed(3)},${H.seekY.toFixed(3)})：行き先 (${t2.x.toFixed(3)},${t2.y.toFixed(3)}) ${ok(t2.x === hx - 0.05 && t2.y === hy + 0.05)}`);
  // P3. 知覚できる距離の海の民 → その海の民の今の位置、最後に見た場所を覚え直す
  place(0, [H, hx, hy], [X, hx + reach * 0.3, hy]);
  const pX3 = perceivesPerson(state, H, X);
  const t3 = behaveNascentHighlander(H, state);
  out.push(`P3. 知覚できる海の民（${(reach * 0.3 * M).toFixed(0)}m、知覚=${pX3}）：行き先＝海の民の位置 ${t3.x === X.x && t3.y === X.y}、最後に見た場所の更新 ${H.seekSeen === state.tick} ${ok(pX3 && t3.x === X.x && t3.y === X.y && H.seekSeen === state.tick)}`);
  // P4. 意識が満ちる直前、触れる距離の内の海の民でも知覚できなければ（霧と見えない距離を強制）意識は満ちず、主にもしない
  humanoid(H); H.awareness = 0.99;
  const touchM = 0.07 * M;
  place(0, [H, hx, hy], [X, hx + 0.069, hy]);
  const clear4 = perceivesPerson(state, H, X); // 対照：霧がなければ同じ距離で知覚できる
  place(1, [H, hx, hy], [X, hx + 0.069, hy]);
  const pX4 = perceivesPerson(state, H, X);
  behaveNascentHighlander(H, state);
  if (pX4) out.push(`P4. 触れる距離（${touchM.toFixed(0)}m）の内で知覚できない状態を霧で強制できなかった（知覚=${pX4}）：未検証`);
  else out.push(`P4. 触れる距離の内（${(0.069 * M).toFixed(0)}m）だが知覚できない海の民（霧1。霧なしでは知覚 ${clear4}）：意識 ${H.awareness.toFixed(2)}・主 ${JSON.stringify(H.awareOf)} ${ok(clear4 && H.awareness < 1 && H.awareOf === null && H.genesis === 'humanoid')}`);
  // P5. 触れる距離の内で知覚できる海の民 → 主として覚える
  humanoid(H); H.awareness = 0.99;
  place(0, [H, hx, hy], [X, hx + Math.min(0.069, reach * 0.3), hy]);
  const pX5 = perceivesPerson(state, H, X);
  const k5 = cnt('人型:主:海の民:知覚した相手');
  behaveNascentHighlander(H, state);
  out.push(`P5. 触れる距離の内で知覚できる海の民（知覚=${pX5}）：主 ${JSON.stringify(H.awareOf)}、「人型:主:海の民:知覚した相手」+${cnt('人型:主:海の民:知覚した相手') - k5} ${ok(pX5 && H.awareOf?.kind === 'abyssal' && H.awareOf.id === X.id)}`);
  // P6. ソース：人型の行き先に全個体の走査（state.agents）を使わない
  // 2026-12-20 decideTarget の種族切替の統合で、人型の分岐は NascentBody.ts へ移った
  const ab = src('src/models/NascentBody.ts');
  const body = ab.slice(ab.indexOf("if (agent.genesis === 'humanoid')"), ab.indexOf('// conscious：伴侶がいれば'));
  out.push(`P6. ソース：人型の分岐の判断に state.agents の走査がない（測定の nearForMeter は別ファイル） ${ok(!body.includes('state.agents') && body.includes('nearestPerceivedAbyssal'))}`);
  state.shiohakuNodes = savedNodes;
}

// Q. 測定の漏れ4経路
{
  const tl = src('src/engine/TradeLedger.ts');
  const tt = src('src/engine/TradeTrace.ts');
  out.push(`Q1. 交渉の引き金：traceTrigger は void（戻り値なし）、TradeLedger は ready を本人・住人の覚えから計算して渡す ${ok(/export function traceTrigger\([^)]*\): void/.test(tt.replace(/\n/g, ' ')) && !/=\s*traceTrigger\(/.test(tl) && (tl.match(/const ready = c\.ok && c\.obstructed && c\.recent && c\.stress && c\.loss;/g) ?? []).length === 2)}`);
  const bb = src('src/engine/BaseBuilding.ts');
  const bm = src('src/engine/BaseBuildMeter.ts');
  out.push(`Q2. 老い：BaseBuilding は測定器から dyingOfAge を読まず、本人の体の AgeRest.headingToRest を読む（測定器も同じ関数を読む） ${ok(!bb.includes('dyingOfAge') && !bm.includes('export function dyingOfAge') && bb.includes("from '../models/AgeRest'") && /import \{ bump, whyNotAdvanced \} from '\.\/BaseBuildMeter'/.test(bb))}`);
  // Q3. 拾った物：年代記に記された物（chronicleId あり）でも、名声0・本人が物語を知らなければ物語なしとして語る
  const F = W1;
  prep(F, 'human');
  place(0, [F, 0.5, 0.5]);
  F.heldObjectId = null; F.eventMemories = [];
  const obj = {
    id: 777001, name: '試しの物', material: '石', lore: '', x: 0.5, y: 0.5, holderId: null, wear: 0, originCycle: 0, origin: 'relic', sourceName: '', storyW: [0, 0, 0, 0], chronicleId: 'legend_test',
  } as unknown as WorldObject;
  state.worldObjects = [obj];
  delete state.renown['o777001'];
  while (state.tick % 10 !== 3) state.tick++;
  const kQ = '漏れ:拾った物の物語:年代記に記された物だが、本人が覚えておらず名声もなく、物語なしとした';
  const b3 = cnt(kQ);
  processWorldObjects(state, computeEnvClocks(state));
  out.push(`Q3. 年代記の記録あり・名声0・拾い手は物語を知らない：拾った=${obj.holderId === F.id}、物語なしとして語った +${cnt(kQ) - b3} ${ok(obj.holderId === F.id && cnt(kQ) - b3 === 1)}`);
  state.worldObjects = [];
  // Q4. 自立欲の食事：統計 speciesTraits.eaten を極端な値にしても、本人が食べた量を返す
  const Hh = W2;
  prep(Hh, 'highlander');
  Hh.satiety = 20;
  const ridge = homelandAtLevel(homelandX(0.5), 0.14);
  place(0, [Hh, ridge.x, ridge.y]);
  state.speciesTraits.eaten.highlander = 1e300;
  const sat0 = Hh.satiety;
  const ate = feedSelf(state, Hh, 1);
  out.push(`Q4. eaten=1e300 に強制：feedSelf の戻り値 ${ate.toFixed(4)}（食料値 ${sat0.toFixed(1)}→${Hh.satiety.toFixed(1)}）。以前の前後差なら 0 になる ${ok(ate > 0 && Hh.satiety > sat0)}`);
  const nm = src('src/engine/NativeMetabolism.ts');
  const fs = nm.slice(nm.indexOf('export function feedSelf'), nm.indexOf('/** 毎ティック：海・山の民の食料値が減り'));
  out.push(`Q5. ソース：feedSelf は speciesTraits.eaten を読まない ${ok(!fs.includes('speciesTraits'))}`);
}

// R. 経済・産業
{
  const ind = src('src/engine/IndustrySupplyChainEngine.ts');
  out.push(`R1. ソース：workedTicks を世界が一斉に0にする処理がない・MacroTick の後に産業の一括処理がない ${ok(!/workedTicks = 0/.test(ind) && !/MACRO_TICK !== 0\) return;[\s\S]*runPrimaryIndustry\(state, workers\)/.test(ind))}`);
  prep(W1, 'human'); prep(W2, 'human');
  place(0, [W1, 0.5, 0.5], [W2, 0.52, 0.5]);
  for (const w of [W1, W2]) {
    w.job = 'minter'; w.workedJob = 'minter'; w.larder.rawShiohaku = 10;
  }
  // R2. MacroTick の境目：一巡り分たまっていない W1 の workedTicks は世界に消されない。たまった W2 は自分で仕上げ、仕上げた分だけ減る
  while (state.tick % ECOLOGY_MACRO_TICK !== 0) state.tick++;
  W1.workedTicks = ROUND_WORK_TICKS - 1; W1.atWorkTick = state.tick;
  W2.workedTicks = ROUND_WORK_TICKS; W2.atWorkTick = state.tick;
  const w1c = W1.wealth, w2c = W2.wealth;
  processEcologyAndSupply(state, 0.5, 0.2);
  out.push(`R2. MacroTick の Tick：W1 workedTicks ${ROUND_WORK_TICKS - 1}→${W1.workedTicks}（塩貨 +${(W1.wealth - w1c).toFixed(2)}）、W2 ${ROUND_WORK_TICKS}→${W2.workedTicks}（塩貨 +${(W2.wealth - w2c).toFixed(2)}） ${ok(W1.workedTicks === ROUND_WORK_TICKS - 1 && W1.wealth === w1c && W2.workedTicks === 0 && W2.wealth > w2c)}`);
  // R3. MacroTick でない Tick：一巡り分たまった本人は、その Tick に仕上げる（世界の集計値なしに進む）
  state.tick++;
  W1.workedTicks = ROUND_WORK_TICKS; W1.atWorkTick = state.tick;
  const w1d = W1.wealth;
  processEcologyAndSupply(state, 0.5, 0.2);
  out.push(`R3. MacroTick でない Tick（tick%${ECOLOGY_MACRO_TICK}=${state.tick % ECOLOGY_MACRO_TICK}）：W1 が仕上げた 塩貨 +${(W1.wealth - w1d).toFixed(2)}、workedTicks ${W1.workedTicks} ${ok(W1.wealth > w1d && W1.workedTicks === 0)}`);
  // R4. 仕事場にいない Tick（atWorkTick が前）には、たまっていても仕上げない
  state.tick++;
  W1.workedTicks = ROUND_WORK_TICKS; W1.atWorkTick = state.tick - 1;
  const w1e = W1.wealth;
  processEcologyAndSupply(state, 0.5, 0.2);
  out.push(`R4. 仕事場にいない Tick：塩貨 +${(W1.wealth - w1e).toFixed(2)}、workedTicks ${W1.workedTicks} ${ok(W1.wealth === w1e && W1.workedTicks === ROUND_WORK_TICKS)}`);
  // R5. 野の仕事の職場：同じ住まいの二人（id が違う）は、覚えがなければ同じ基点。覚えがあれば本人の覚えた場所
  prep(W1, 'human'); prep(W2, 'human');
  W1.homeX = W2.homeX = 0.4;
  const s1 = fieldSpot(state, W1, 'farmer', 0.4, 0.4);
  const s2 = fieldSpot(state, W2, 'farmer', 0.4, 0.4);
  W2.workSpot = { job: 'farmer', x: 0.41, y: 0.42 };
  const s3 = fieldSpot(state, W2, 'farmer', 0.4, 0.4);
  out.push(`R5. 野の仕事の職場：id ${W1.id} と ${W2.id} の基点 (${s1.x},${s1.y}) と (${s2.x},${s2.y})、覚えのある W2 は (${s3.x},${s3.y}) ${ok(s1.x === s2.x && s1.y === s2.y && s3.x === 0.41 && s3.y === 0.42)}`);
  const hb = src('src/models/HumanBehavior.ts');
  out.push(`R6. ソース：id から作る職場の式（id % 7・id % 5）が HumanBehavior にない ${ok(!/agent\.id % 7\) - 3/.test(hb) && !/agent\.id % 5\) - 2/.test(hb))}`);
}

console.log('# 第1段階の追加修正（人型の知覚・測定の漏れ・経済の一巡り）の構造確認（強制した状態。実走の事例ではない）');
for (const l of out) console.log(l);
if (bad > 0) process.exitCode = 1;
