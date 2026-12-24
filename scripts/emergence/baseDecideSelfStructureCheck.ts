/**
 * B-04（2026-12-21 Muse 判断）：拠点を建てると決める drive を、決める本人の身体・蓄え・記憶と、相手について本人が持っている範囲だけで決める形の構造確認。
 * **実走の事例ではない**（状態・位置・霧・記憶を強制する）。Family.decidesToBuild と Family.ensureBase を直接通す。
 * 使い方: npx tsx scripts/emergence/baseDecideSelfStructureCheck.ts
 *  D1. 相手の本物の W・体力・蓄え・食料値・相手の側の接触記憶（relationTo の相手の側）を変えても、本人の判定の列（Tick 1〜T）は変わらない
 *  D2. 本人の推量（接触の記憶の guessW）の W4 を変えると、本人の判定の列が変わりうる（推量を読んでいる）。推量なしでは相手の W4 の項は 0
 *  D3. 本人の体力が BUILD_ENERGY(30) 未満なら決めない
 *  D4. 相手の住まい：本人が相手を知覚していれば使う／知覚せず記憶もなければ使わない／見えたものの記憶に残っていれば使う
 *  D5. ensureBase：母が決めなかった Tick に父が決めれば、父の体力が母より低くても父が builder（二人の体力の比較はしない）
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { decidesToBuild, ensureBase } from '../../src/engine/Family';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { remembersHomeOf } from '../../src/engine/space/Sight';
import { preservedFoodTotal, rawFoodTotal } from '../../src/models/EcosystemGrid';
import type { WorldAgent } from '../../src/models/WorldAgent';
import type { Dwelling } from '../../src/models/NecessityTypes';
import type { ContactMemory } from '../../src/models/RelationTypes';
import { runBeats } from '../timescale/clock';

declare const process: { exitCode?: number };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const M = state.scale.sizeM;
const out: string[] = [];
let fails = 0;
const ok = (c: boolean): string => {
  if (!c) fails++;
  return c ? '成立' : '【不成立】';
};
const pool = [...state.agents].sort((p, q) => p.id - q.id);
const [A, B] = pool;
if (!A || !B) throw new Error('個体が足りない（未検証）');
const cnt = (k: string): number => state.familyMeter.counts[k] ?? 0;

function prep(x: WorldAgent, sex: 'male' | 'female', species: 'highlander' | 'abyssal', partner: WorldAgent): void {
  x.partnerId = partner.id; x.energy = 80; x.satiety = 80; x.noise = 0; x.etherealness = 0; x.saltLevel = 0; x.wealth = 10;
  x.isRebel = false; x.job = null; x.task = null; x.hasWeapon = false; x.species = species; x.independent = true;
  x.genesis = species === 'highlander' ? 'conscious' : 'climbed';
  x.formerHuman = false; x.awareOf = null; x.cycleState = 'home';
  x.sex = sex; x.cooldown = 0; x.gestationTimer = 0; x.age = Math.floor(x.maxAge * 0.3);
  x.vx = 0; x.vy = 0; x.spatial.mist = 0; x.spatial.seen.clear(); x.homeward = null; x.forage = null;
  (x.spatial as { trapped: unknown }).trapped = null;
  x.dwelling = null; x.basePlan = null; x.contacts = []; x.w = [0.3, 0.2, 0.1, 0.4];
}
const contact = (fromId: number, influence: number, guessW?: [number, number, number, number]): ContactMemory =>
  ({ fromId, s: 0.5, influence, strength: 2, refreshed: state.tick, via: 'talk', ...(guessW ? { guessW } : {}) });
const dwell = (x: number, y: number): Dwelling => ({ x, y, integrity: 1, species: 'abyssal', builtTick: 1, fatigue: 0, sign: 0 as never, noticedSign: 0 as never });

const fill = (x: WorldAgent, n: number): void => { const f = x.larder.food as Record<string, number>; for (const k of Object.keys(f)) f[k] = n; };
function reset(): void {
  prep(A, 'female', 'highlander', B);
  prep(B, 'male', 'abyssal', A);
  fill(A, 0); fill(B, 0);
  A.x = 0.4; A.y = 0.5; B.x = 0.4; B.y = 0.5 + 100 / M;
  state.agents = [A, B] as typeof state.agents;
  state.agentGrid = null; state.threats = [];
  if (state.space.running) state.space.field.mist.fill(0);
}
const T0 = state.tick;
const N = 3000;
/** self の判定の列（Tick T0+1〜T0+N） */
function seq(self: WorldAgent, other: WorldAgent): string {
  let s = '';
  for (let t = 1; t <= N; t++) {
    state.tick = T0 + t;
    s += decidesToBuild(state, self, other) ? '1' : '0';
  }
  state.tick = T0;
  return s;
}
const ones = (s: string): number => s.split('').filter((c) => c === '1').length;

// D1：父 B が本人。相手（母 A）の本物の内部状態を変えても列は同じ
reset();
B.contacts = [contact(A.id, 0.3)];
const base = seq(B, A);
const variants: [string, () => void][] = [
  ['相手の W を [1,1,1,1]', () => { A.w = [1, 1, 1, 1]; }],
  ['相手の W を [-1,-1,-1,-1]', () => { A.w = [-1, -1, -1, -1]; }],
  ['相手の体力 5', () => { A.energy = 5; }],
  ['相手の体力 100', () => { A.energy = 100; }],
  ['相手の食料値 0', () => { A.satiety = 0; }],
  ['相手の食料値 100', () => { A.satiety = 100; }],
  ['相手の蓄え（larder の食料を各50）', () => { fill(A, 50); }],
  ['相手の側の接触記憶（相手→本人 influence 1）', () => { A.contacts = [contact(B.id, 1)]; }],
  ['相手の側の接触記憶（相手→本人 influence -1）', () => { A.contacts = [contact(B.id, -1)]; }],
];
for (const [label, f] of variants) {
  reset();
  B.contacts = [contact(A.id, 0.3)];
  f();
  const s = seq(B, A);
  out.push(`D1. ${label}：本人（父）の判定の列 ${s === base ? '同じ' : '違う'}（決めた ${ones(s)}／基準 ${ones(base)}、${N} Tick） ${ok(s === base)}`);
}
// 本人の側を変えれば列は動く（読んでいることの確認）
reset(); B.contacts = [contact(A.id, 0.3)]; B.w = [0, 0, 0, 1];
const selfW = seq(B, A);
out.push(`D1b. 本人（父）の W4 を 1 にした：決めた ${ones(selfW)}／基準 ${ones(base)}（本人の W4 は読む） ${ok(selfW !== base)}`);
reset(); B.contacts = [contact(A.id, 1)];
const selfRel = seq(B, A);
out.push(`D1c. 本人（父）→相手の接触記憶 influence 1：決めた ${ones(selfRel)}／基準 ${ones(base)}（relationTo の本人の側は読む） ${ok(selfRel !== base)}`);

reset(); B.contacts = [contact(A.id, 0.3)]; fill(A, 50);
out.push(`    （相手の蓄えを変えた後の相手の蓄え合計 ${rawFoodTotal(A.larder) + preservedFoodTotal(A.larder)}）`);
reset(); B.contacts = [contact(A.id, 0.3)]; fill(B, 50); B.satiety = 0;
const selfFood = seq(B, A);
out.push(`D1d. 本人（父）の蓄えを各50・食料値0：決めた ${ones(selfFood)}／基準 ${ones(base)}（本人の蓄え・食料値は読む） ${ok(selfFood !== base)}`);

// D2：推量
reset(); B.contacts = [contact(A.id, 0.3)]; A.w = [0, 0, 0, 1];
const noGuess = seq(B, A);
reset(); B.contacts = [contact(A.id, 0.3, [0, 0, 0, 0])]; A.w = [0, 0, 0, 1];
const guess0 = seq(B, A);
reset(); B.contacts = [contact(A.id, 0.3, [0, 0, 0, 1])]; A.w = [0, 0, 0, 0];
const guess1 = seq(B, A);
const g0 = cnt('拠点の決定(B-04):相手のW4:推量を使った');
out.push(`D2. 推量なし（相手の本物の W4=1）：決めた ${ones(noGuess)}、推量 W4=0（本物 1）：決めた ${ones(guess0)}、推量 W4=1（本物 0）：決めた ${ones(guess1)}。推量なし＝推量 W4 0 と同じ列 ${ok(noGuess === guess0)}、推量 W4=1 で列が変わる ${ok(guess1 !== guess0)}（累計「推量を使った」${g0}）`);

// D3：体力
reset(); B.contacts = [contact(A.id, 0.3)]; B.energy = 29;
const tired = seq(B, A);
out.push(`D3. 本人の体力 29：決めた ${ones(tired)} ${ok(ones(tired) === 0)}`);

// D4：相手の住まい
reset(); B.contacts = [contact(A.id, 0.3)]; A.dwelling = dwell(0.4, 0.45);
const sees = perceivesPerson(state, B, A);
const withSeen = seq(B, A);
out.push(`D4a. 相手に使える住まいがあり、本人が相手を知覚（${sees}）：決めた ${ones(withSeen)}／相手の住まいなし ${ones(base)}（hasElsewhere で 0.6 倍） ${ok(sees && ones(withSeen) < ones(base))}`);
// 知覚させない：遠ざけて濃い霧
reset(); B.contacts = [contact(A.id, 0.3)]; A.dwelling = dwell(0.4, 0.45);
A.x = 0.4; A.y = 0.5 + 3000 / M; if (state.space.running) state.space.field.mist.fill(1); A.spatial.mist = 1; B.spatial.mist = 1;
const sees2 = perceivesPerson(state, B, A);
const unseen = seq(B, A);
reset(); B.contacts = [contact(A.id, 0.3)];
A.x = 0.4; A.y = 0.5 + 3000 / M; if (state.space.running) state.space.field.mist.fill(1); A.spatial.mist = 1; B.spatial.mist = 1;
const unseenNoHome = seq(B, A);
out.push(`D4b. 相手を知覚せず（${sees2}）、住まいの記憶なし：相手の住まいあり ${ones(unseen)}／なし ${ones(unseenNoHome)}（同じ列＝相手の住まいを使わない） ${ok(!sees2 && unseen === unseenNoHome)}`);
reset(); B.contacts = [contact(A.id, 0.3)]; A.dwelling = dwell(0.4, 0.45); A.homeX = 0.4; A.homeY = 0.45;
A.x = 0.4; A.y = 0.5 + 3000 / M; if (state.space.running) state.space.field.mist.fill(1); A.spatial.mist = 1; B.spatial.mist = 1;
B.spatial.seen.set(3e8 + A.id, { key: 3e8 + A.id, kind: 'home', x: 0.4, y: 0.45, tick: T0, load: false, clothed: false, unsure: false, wrong: false } as never);
state.tick = T0 + 1; const rem = remembersHomeOf(state, B, A.id); state.tick = T0;
let held = '';
for (let t = 1; t <= 200; t++) { state.tick = T0 + t; B.spatial.seen.get(3e8 + A.id)!.tick = state.tick; held += decidesToBuild(state, B, A) ? '1' : '0'; }
state.tick = T0;
reset(); B.contacts = [contact(A.id, 0.3)];
A.x = 0.4; A.y = 0.5 + 3000 / M; if (state.space.running) state.space.field.mist.fill(1); A.spatial.mist = 1; B.spatial.mist = 1;
let notHeld = '';
for (let t = 1; t <= 200; t++) { state.tick = T0 + t; notHeld += decidesToBuild(state, B, A) ? '1' : '0'; }
state.tick = T0;
out.push(`D4c. 相手を知覚せず、見えたものの記憶に相手の住まい（remembersHomeOf=${rem}）：決めた ${ones(held)}／記憶なし ${ones(notHeld)}（200 Tick） ${ok(rem && ones(held) <= ones(notHeld))}`);
out.push(`    相手の住まいの読み方（累計）：知覚 ${cnt('拠点の決定(B-04):相手の住まい:知覚')}、保持 ${cnt('拠点の決定(B-04):相手の住まい:保持')}、読まなかった ${cnt('拠点の決定(B-04):相手の住まい:読まなかった（知覚も記憶もない）')}、相手に住まいなし ${cnt('拠点の決定(B-04):相手の住まい:相手に住まいなし')}`);

// D5：ensureBase の builder
reset(); A.contacts = [contact(B.id, 0.3)]; B.contacts = [contact(A.id, 0.3)];
A.energy = 90; B.energy = 40;
let found = -1;
for (let t = 1; t <= N; t++) {
  state.tick = T0 + t;
  if (!decidesToBuild(state, A, B) && decidesToBuild(state, B, A)) { found = state.tick; break; }
}
if (found < 0) out.push('D5. 母が決めず父が決める Tick が見つからなかった（未検証）');
else {
  state.tick = found;
  const f0 = cnt('拠点の決定(B-04):呼び出し:父が決めた');
  const r = ensureBase(state, A, B);
  const byFather = cnt('拠点の決定(B-04):呼び出し:父が決めた') - f0;
  out.push(`D5. Tick ${found}：母の体力 90・父の体力 40、母は決めず父が決めた → ensureBase=${r}、「父が決めた」+${byFather}、二人の記憶（basePlan）${!!A.basePlan && !!B.basePlan} ${ok(!r && byFather === 1 && !!A.basePlan && !!B.basePlan)}`);
  state.tick = T0;
}

out.push(`不成立 ${fails}`);
console.log(out.join('\n'));
if (fails) process.exitCode = 1;
