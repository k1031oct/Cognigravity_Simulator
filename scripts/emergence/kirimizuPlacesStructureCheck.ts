/**
 * 霧水の場所ごとの在庫（2026-12-20）の構造確認。**実走の事例ではない**（状態・位置・霧を強制する）。
 * 実際の condenseAndEvaporateByPlace／behaveHuman（decideAgentTarget 経由）／executeCountermeasure（drink_mist_water）／mistStage を通す。
 * 使い方: npx tsx scripts/emergence/kirimizuPlacesStructureCheck.ts
 *  K0. 世界で一つの在庫（state.kirimizuStock）がない。src の読み手・書き手の洗い出し（ソースの文字列）
 *  K1. 霧の濃い場所と薄い場所で在庫の付き方が違う（同じ初期値50から、同じ回数の凝結・蒸発）
 *  K2. 神殿（HumanBehavior）：着いた神殿の場所の在庫だけが1減る。遠くの神殿の場所・他の場所は動かない。着く前は何も動かない
 *  K3. 神殿の代替（LearningCountermeasures の drink_mist_water）：同上。神殿に着いていなければ何も動かない
 *  K4. 山の民の恵み（BandStages.mistStage）：本人のいる場所の在庫にだけ付く
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { computeEnvClocks } from '../../src/models/WorldState';
import { decideAgentTarget } from '../../src/models/AgentBehavior';
import { executeCountermeasure } from '../../src/engine/LearningCountermeasures';
import { mistStage } from '../../src/models/BandStages';
import { bodyTermsOf } from '../../src/models/BodyTerms';
import { condenseAndEvaporateByPlace, kirimizuPlaceOf } from '../../src/engine/KirimizuPlaces';
import { SeededRandom } from '../../src/utils/prng';
import type { WorldAgent } from '../../src/models/WorldAgent';
import type { VenueKind } from '../../src/models/VenueTypes';
import { runBeats } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const out: string[] = [];
const ok = (c: boolean): string => (c ? '成立' : '【不成立】');
const baseEnv = computeEnvClocks(state);
const DAY = { ...baseEnv, rhythmProgress: 0.4 };
const S = state.kirimizuPlaces;
const changed = (before: number[], except: number[]): number => S.reduce((n, v, i) => n + (!except.includes(i) && v !== before[i] ? 1 : 0), 0);

// K0（node:fs は型の宣言がないので、型を持たない動的な読み込みで使う）
{
  const fsName: string = 'node:fs';
  const fs = (await import(fsName)) as { readFileSync(p: string, e: string): string; readdirSync(d: string): string[]; statSync(p: string): { isDirectory(): boolean } };
  const { readFileSync, readdirSync, statSync } = fs;
  const join = (a: string, b: string): string => `${a}/${b}`;
  const files: string[] = [];
  const walk = (d: string): void => {
    for (const e of readdirSync(d)) {
      const p = join(d, e);
      if (statSync(p).isDirectory()) walk(p);
      else if (p.endsWith('.ts')) files.push(p);
    }
  };
  walk('src');
  const hits = (re: RegExp): string[] => files.flatMap((p) => readFileSync(p, 'utf8').split('\n').map((l, i) => [l, i] as const).filter(([l]) => re.test(l)).map(([l, i]) => `${p}:${i + 1}: ${l.trim().slice(0, 110)}`));
  const stateStock = hits(/state\.kirimizuStock/);
  out.push(`K0. state.kirimizuStock の読み書き（src）：${stateStock.length} 件 ${ok(stateStock.length === 0)}`);
  out.push(`K0. 世界の状態に kirimizuStock の欄があるか：${'kirimizuStock' in state ? 'ある' : 'ない'} ${ok(!('kirimizuStock' in state))}`);
  out.push('K0. src の「kirimizuStock」の残り（履歴・表示の欄の名前）：');
  for (const h of hits(/kirimizuStock/)) out.push(`    ${h}`);
  out.push('K0. src の「kirimizuPlaces」の読み手・書き手：');
  for (const h of hits(/kirimizuPlaces/)) out.push(`    ${h}`);
}

// K1
{
  const field = state.space.field;
  const wasRunning = state.space.running;
  state.space.running = true;
  const DENSE = kirimizuPlaceOf(0.53, 0.06);
  const THIN = kirimizuPlaceOf(0.53, 0.5);
  const mist0 = field.mist.slice();
  S.fill(50);
  const before = S.slice();
  for (let t = 0; t < 200; t++) {
    field.mist[DENSE] = 0.9;
    field.mist[THIN] = 0.1;
    condenseAndEvaporateByPlace(state, { mistLevel: 0.5, windLevel: 0.2 });
  }
  out.push(`K1. 霧0.9に固定した場所 ${DENSE}：在庫 50→${S[DENSE].toFixed(2)}／霧0.1に固定した場所 ${THIN}：在庫 50→${S[THIN].toFixed(2)}（200回、世界の霧の時計は 0.5 のまま） ${ok(S[DENSE] > before[DENSE] && S[THIN] < before[THIN])}`);
  for (let i = 0; i < mist0.length; i++) field.mist[i] = mist0[i];
  state.space.running = wasRunning;
}

// 個体の準備
const pool = state.agents.filter((x) => x.species === 'abyssal').sort((p, q) => p.id - q.id);
const [A, B] = pool;
if (!A || !B) throw new Error('個体が足りない（未検証）');
function prepHuman(a: WorldAgent, x: number, y: number): void {
  a.species = 'human'; a.partnerId = null; a.energy = 80; a.satiety = 80; a.noise = 90; a.etherealness = 0; a.saltLevel = 0; a.wealth = 20;
  a.isRebel = false; a.forage = null; a.homeward = null; a.cycleState = 'home'; a.basePlan = null; a.provision = null; a.job = null; a.task = null; a.workRound = null;
  a.humanAutonomy = 0.9; a.heritage = 0; a.vx = 0; a.vy = 0; a.independent = true; a.age = Math.floor(a.maxAge * 0.3);
  a.homeX = x; a.homeY = y; a.x = x; a.y = y;
  (a.spatial as { trapped: unknown }).trapped = null;
}
function addVenue(kind: VenueKind, x: number, y: number): void {
  state.venues.venues.push({ id: 9000 + state.venues.venues.length, kind, x, y, generic: kind, name: kind, foundedTick: 0, uses: 0, lastUsedTick: 0, built: false });
}
const NEAR = { x: 0.45, y: 0.5 };
const FAR = { x: 0.85, y: 0.3 };
const pNear = kirimizuPlaceOf(NEAR.x, NEAR.y);
const pFar = kirimizuPlaceOf(FAR.x, FAR.y);

// K2
{
  const run = (atShrine: boolean): string => {
    prepHuman(A, atShrine ? NEAR.x : NEAR.x - 0.01, NEAR.y);
    B.x = 0.06; B.y = 0.06;
    state.agents = [A, B] as typeof state.agents;
    state.agentGrid = null;
    state.venues.venues = [];
    addVenue('shrine', NEAR.x, NEAR.y);
    addVenue('shrine', FAR.x, FAR.y);
    S.fill(10);
    const before = S.slice();
    const w0 = A.wealth;
    const n0 = A.noise;
    decideAgentTarget(A, DAY, state, new SeededRandom(7));
    const others = changed(before, [pNear]);
    if (atShrine)
      return `K2. 神殿（HumanBehavior）に着いている：着いた神殿の場所 ${pNear} 10→${S[pNear]}、遠くの神殿の場所 ${pFar} 10→${S[pFar]}、他に動いた場所 ${others}、塩貨 ${w0}→${A.wealth}、濁り ${n0}→${A.noise} ${ok(S[pNear] === 9 && S[pFar] === 10 && others === 0 && A.noise < n0)}`;
    return `K2. 神殿（HumanBehavior）へ向かうが着いていない（約 ${(0.01 * state.scale.sizeM).toFixed(0)}m 手前）：着く先の場所 ${pNear} 10→${S[pNear]}、他に動いた場所 ${others}、塩貨 ${w0}→${A.wealth}（decideTarget の前の塩貨の溶け方の分だけ。支払い8は起きていない）、濁り ${n0}→${A.noise} ${ok(S[pNear] === 10 && others === 0 && w0 - A.wealth < 1 && A.noise === n0)}`;
  };
  out.push(run(true));
  out.push(run(false));
}

// K3
{
  const run = (atShrine: boolean): string => {
    prepHuman(A, atShrine ? NEAR.x : NEAR.x - 0.05, NEAR.y);
    A.species = 'abyssal';
    A.noise = 70;
    B.x = 0.06; B.y = 0.06;
    state.agents = [A, B] as typeof state.agents;
    state.agentGrid = null;
    state.venues.venues = [];
    addVenue('shrine', NEAR.x, NEAR.y);
    addVenue('shrine', FAR.x, FAR.y);
    S.fill(10);
    const before = S.slice();
    const w0 = A.wealth;
    const n0 = A.noise;
    const res = executeCountermeasure(state, 'drink_mist_water', A, A, 'murk', 50);
    const others = changed(before, [pNear]);
    if (atShrine)
      return `K3. 神殿の代替（drink_mist_water）・神殿に着いている：結果 ${res}、着いた神殿の場所 ${pNear} 10→${S[pNear]}、遠くの神殿の場所 ${pFar} 10→${S[pFar]}、他に動いた場所 ${others}、塩貨 ${w0}→${A.wealth}、濁り ${n0}→${A.noise} ${ok(res === true && S[pNear] === 9 && S[pFar] === 10 && others === 0)}`;
    return `K3. 神殿の代替（drink_mist_water）・神殿に着いていない：結果 ${res}、神殿の場所 ${pNear} 10→${S[pNear]}、他に動いた場所 ${others}、塩貨 ${w0}→${A.wealth}、濁り ${n0}→${A.noise} ${ok(res === false && S[pNear] === 10 && others === 0 && A.wealth === w0 && A.noise === n0)}`;
  };
  out.push(run(true));
  out.push(run(false));
}

// K4
{
  for (const pos of [{ x: 0.3, y: 0.1 }, { x: 0.7, y: 0.2 }]) {
    const h = A;
    h.species = 'highlander';
    h.genesis = 'climbed';
    h.partnerId = null; h.isRebel = false; h.learning = null as unknown as typeof h.learning;
    h.x = pos.x; h.y = pos.y; h.etherealness = 0; h.energy = 80;
    state.agents = [h, B] as typeof state.agents;
    state.agentGrid = null;
    S.fill(10);
    const before = S.slice();
    const own = kirimizuPlaceOf(h.x, h.y);
    const env = { ...DAY, mistLevel: 0.8 };
    mistStage({ agent: h, env, state, rng: new SeededRandom(3), tide: 0.5, mist: 0.8, body: bodyTermsOf(h) });
    const others = changed(before, [own]);
    out.push(`K4. 山の民（x ${pos.x}, y ${pos.y}）が濃い霧（0.8）で恵む：本人のいる場所 ${own} 10→${S[own].toFixed(2)}（0.1×0.8＝0.08 の写し）、他に動いた場所 ${others} ${ok(Math.abs(S[own] - 10.08) < 1e-9 && others === 0)}`);
  }
}

for (const l of out) console.log(l);
console.log(`不成立: ${out.filter((l) => l.includes('【不成立】')).length}`);
