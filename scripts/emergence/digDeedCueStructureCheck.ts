/**
 * 見た行いの手がかり「潮珀・結節を掘り集める → 推量の w3 ≥ 0.3」（2026-12-21 ユーザー判断。停止報告 44859f8 の判断2）の構造確認。
 * **実走の事例ではない**（状態・位置・霧・記憶・Tick を強制する）。D1・D2 は実際の applyAgentInteractionsAndMovement（AgentInteraction）を通す。
 * 使い方: npx tsx scripts/emergence/digDeedCueStructureCheck.ts
 *  D1. A が掘り集めている（採掘の巡り rawShiohaku・いま仕事場で働いた）。B が A を知覚し、B の器に A がいる：B の推量の w3 は 0.3 へ 1/3 寄る
 *  D2. 同じ状態で、B が A を知覚していない（霧を強制）：推量は動かない（推量も作られない）
 *  D3. 推量の w3 が既に 0.3 以上：動かない（閾値を超えて押し上げない）。下から何度見ても 0.3 を越えない
 *  D4. 掘り集めていない相手（巡りなし・巡りが別の種類・atWorkTick が古い）には手がかりが出ない
 *  D5. 手がかりで A・B の実際の W は変わらない（seeDeed を直に呼ぶ）。推量の w3 以外の成分も動かない
 *  D6. 既存の手がかり（銀行家 w3 ≥ 0.65、傭兵 w1 ≥ 0.45）の deedCue の本文が基準（8edcdd0）と同じで、値も同じ
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { applyAgentInteractionsAndMovement } from '../../src/models/AgentInteraction';
import { computeEnvClocks } from '../../src/models/WorldState';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { beginReactions } from '../../src/engine/ReactionMove';
import { deedCue, digDeedCue, seeDeed, DIG_DEED_W3 } from '../../src/engine/WInference';
import { SeededRandom } from '../../src/utils/prng';
import type { WorldAgent } from '../../src/models/WorldAgent';
import type { ContactMemory } from '../../src/models/RelationTypes';
import { runBeats } from '../timescale/clock';

declare const process: { exitCode?: number };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const rng = new SeededRandom(7);
const M = state.scale.sizeM;
const out: string[] = [];
let fails = 0;
const ok = (c: boolean): string => {
  if (!c) fails++;
  return c ? '成立' : '【不成立】';
};
const near = (x: number, y: number): boolean => Math.abs(x - y) < 1e-9;
const all = [...state.agents].sort((p, q) => p.id - q.id);
const [A, B] = all;
if (!A || !B) throw new Error('個体が足りない（未検証）');

function prep(x: WorldAgent, species: 'highlander' | 'abyssal', sex: 'male' | 'female'): void {
  x.partnerId = null; x.energy = 80; x.satiety = 80; x.noise = 0; x.etherealness = 0; x.saltLevel = 0; x.wealth = 10;
  x.isRebel = false; x.job = null; x.task = null; x.hasWeapon = false; x.species = species; x.independent = true;
  x.genesis = species === 'highlander' ? 'conscious' : 'climbed';
  x.formerHuman = false; x.awareOf = null; x.sex = sex; x.cooldown = 0; x.gestationTimer = 0;
  x.age = Math.floor(x.maxAge * 0.3); x.bondWith = []; x.contacts = []; x.seenPending = []; x.scaleFactor = 1; x.cycleState = 'home';
  x.vx = 0; x.vy = 0; x.spatial.mist = 0; x.spatial.seen.clear(); x.homeward = null; x.forage = null;
  x.workRound = null; x.atWorkTick = -9999;
  (x.spatial as { trapped: unknown }).trapped = null;
}
const mem = (fromId: number, guessW?: [number, number, number, number]): ContactMemory => ({ fromId, s: 0.5, pull: 0, push: 0, influence: 0, strength: 3, refreshed: state.tick, via: 'talk', ...(guessW ? { guessW } : {}) });
function reset(): void {
  prep(A, 'abyssal', 'male');
  prep(B, 'highlander', 'female');
  state.agents = [A, B] as typeof state.agents;
  state.agentGrid = null; state.threats = []; state.quests = [];
  A.w = [0.1, 0.2, -0.4, 0.1];
  B.w = [0.0, 0.0, -0.2, 0.0];
}
/** A を掘り集めている状態にする（採掘の巡り rawShiohaku、いまの Tick に仕事場で働いた） */
function digging(x: WorldAgent): void {
  x.workRound = { job: 'miner', route: 'dig', kind: 'rawShiohaku', start: state.tick, x: x.x, y: x.y, worked: 1, made: 0.5, last: state.tick };
  x.atWorkTick = state.tick;
}
let fogSet = { d: 40, m: 1, f: 1 };
function place(d: number, m: number, f: number): void {
  A.x = 0.4; A.y = 0.5; B.x = 0.4; B.y = 0.5 + d / M; A.vx = A.vy = B.vx = B.vy = 0;
  if (state.space.running) state.space.field.mist.fill(f);
  A.spatial.mist = m; B.spatial.mist = m;
  B.spatial.seen.clear();
}
/** 1 Tick 進めて A の番を1回通す（A の番で、受け手 B が A を知覚していれば seeDeed(B, A)）。B が A を知覚していたかを返す */
function tickA(fog = false): boolean {
  state.tick++;
  if (fog) place(fogSet.d, fogSet.m, fogSet.f);
  else place(40, 0, 0);
  digging(A);
  beginReactions(state);
  const sees = perceivesPerson(state, B, A);
  applyAgentInteractionsAndMovement(A, { x: A.x, y: A.y }, computeEnvClocks(state), state, rng);
  return sees;
}
const guessBA = (): number[] | null => B.contacts.find((x) => x.fromId === A.id)?.guessW ?? null;

// D1
reset();
B.contacts = [mem(A.id)];
const b0 = B.w[2];
const d1sees = tickA();
const g1 = guessBA();
const expect1 = b0 + (DIG_DEED_W3 - b0) / 3;
out.push(`D1. A が掘り集めている・B が A を知覚（${d1sees}）・器に A（推量なし）：推量=${JSON.stringify(g1?.map((v) => +v.toFixed(4)))}、w3 期待 ${expect1.toFixed(4)}（Tick の前の本人 B の W ${b0} から 0.3 へ 1/3。B の W はその後、既存の伝播で推量へ寄る：${B.w[2].toFixed(4)}） ${ok(d1sees && !!g1 && near(g1[2], expect1))}`);

// D2
reset();
B.contacts = [mem(A.id)];
let found = false;
for (const d of [40, 60, 80, 100]) {
  for (const m of [1, 0.75, 0.5]) for (const f of [1, 0.5, 0]) {
    if (found) break;
    place(d, m, f);
    if (!perceivesPerson(state, B, A)) { fogSet = { d, m, f }; found = true; }
  }
}
const d2sees = tickA(true);
out.push(`D2. 同じ状態で霧（${fogSet.d}m・霧 本人 ${fogSet.m}・場 ${fogSet.f}。見つかった=${found}）：B が A を知覚=${d2sees}、推量=${JSON.stringify(guessBA())} ${ok(found && !d2sees && guessBA() === null)}`);

// D3
reset();
B.contacts = [mem(A.id, [0, 0, 0.5, 0])];
tickA();
const g3a = guessBA()!;
const okA = near(g3a[2], 0.5);
reset();
B.contacts = [mem(A.id, [0, 0, -0.9, 0])];
let maxW3 = -1;
for (let i = 0; i < 60; i++) {
  tickA();
  maxW3 = Math.max(maxW3, guessBA()![2]);
}
out.push(`D3. 推量の w3=0.5 で掘りを見た：w3=${g3a[2]}（動かない）／w3=−0.9 から 60 Tick 見続けた：最大 ${maxW3.toFixed(6)}（0.3 を越えない） ${ok(okA && maxW3 <= DIG_DEED_W3 + 1e-12 && maxW3 > 0.29)}`);

// D4
reset();
const none1 = digDeedCue(state, A);
A.workRound = { job: 'miner', route: 'dig', kind: 'rawShiohaku', start: state.tick, x: 0, y: 0, worked: 0, made: 0, last: state.tick };
A.atWorkTick = state.tick - 5;
const none2 = digDeedCue(state, A);
A.workRound = { job: 'fisher' as never, route: 'x', kind: 'materials', start: state.tick, x: 0, y: 0, worked: 0, made: 0, last: state.tick };
A.atWorkTick = state.tick;
const none3 = digDeedCue(state, A);
digging(A);
const some = digDeedCue(state, A);
out.push(`D4. 巡りなし=${none1}、採掘の巡りだが atWorkTick が 5 Tick 前=${none2}、別の種類の巡り（materials）で働いた=${none3}、掘り集めている=${some ? 'あり' : 'なし'} ${ok(none1 === null && none2 === null && none3 === null && !!some)}`);

// D5
reset();
B.contacts = [mem(A.id, [0.11, -0.22, -0.5, 0.33])];
digging(A);
const aw = [...A.w];
const bw = [...B.w];
seeDeed(state, B, A);
const g5 = guessBA()!;
out.push(`D5. seeDeed を直に：A の W ${JSON.stringify(aw)}→${JSON.stringify(A.w)}、B の W ${JSON.stringify(bw)}→${JSON.stringify(B.w)}、推量 ${JSON.stringify(g5.map((v) => +v.toFixed(4)))}（w3 期待 ${(-0.5 + 0.8 / 3).toFixed(4)}・他は不変） ${ok(A.w.every((v, i) => v === aw[i]) && B.w.every((v, i) => v === bw[i]) && near(g5[2], -0.5 + 0.8 / 3) && g5[0] === 0.11 && g5[1] === -0.22 && g5[3] === 0.33)}`);

// D6
{
  const src = readFileSync('src/engine/WInference.ts', 'utf8');
  const BASE = `export function deedCue(o: WorldAgent): WCue | null {
  if (o.job === 'banker') return { how: '見た行い', target: (g) => { const t = copy(g); t[2] = Math.max(t[2], BANKER_W3); return t; } };
  if (o.job === 'mercenary') return { how: '見た行い', target: (g) => { const t = copy(g); t[0] = Math.max(t[0], MERCENARY_W1); return t; } };
  return null;
}`;
  const body = src.slice(src.indexOf('export function deedCue('), src.indexOf('}\n', src.indexOf('  return null;', src.indexOf('export function deedCue('))) + 1);
  const consts = ['const SILENT_W2 = -0.3;', 'const HOARD_W3 = 0.3;', 'const BANKER_W3 = 0.65;', 'const MERCENARY_W1 = 0.45;'].map((x) => src.includes(x));
  reset();
  A.job = 'banker';
  const tb = deedCue(A)!.target([0, 0, 0, 0]);
  A.job = 'mercenary';
  const tm = deedCue(A)!.target([0, 0, 0, 0]);
  out.push(`D6. deedCue の本文が基準と同じ=${body === BASE}、定数=${JSON.stringify(consts)}、銀行家の寄せ先=${JSON.stringify(tb)}、傭兵の寄せ先=${JSON.stringify(tm)} ${ok(body === BASE && consts.every(Boolean) && tb[2] === 0.65 && tm[0] === 0.45)}`);
}

console.log(out.join('\n'));
console.log(fails === 0 ? 'すべて成立' : `不成立 ${fails} 件`);
if (fails) process.exitCode = 1;
