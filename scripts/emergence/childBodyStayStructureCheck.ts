/**
 * 年齢由来でまだ働けない独り立ち前の子の、身体・環境経路と夕べ・夜の効果と座標の動きの構造確認。**実走の事例ではない**（状態・位置・時間帯を強制する）。
 * 実際の decideAgentTarget／behaveHuman／applyAgentInteractionsAndMovement／processThreats を通す。
 * 使い方: npx tsx scripts/emergence/childBodyStayStructureCheck.ts
 *  1. 身体・環境経路（体力35未満の食事・自宅休息／塩化の診療所・塩剥ぎ師・自宅／神殿／山寄り・海寄りの混血周期）：働けない子の目標は今いる場所。同じ状態の独り立ち済みの大人と、働ける力が出た子は既存の遠い行き先のまま
 *  2. 場所に結びつく処理は残る：体力35未満で自宅の近くなら休息で体力が戻る（遠ければ戻らない）／自宅の近くで神殿・診療所に着いていれば既存の処理が起きる
 *  3. 夕べ・夜の効果：大人も働けない子も、実際にその場所（夜は自宅の近く、夕べは席の近く）にいる時だけ受け、遠ければ受けない（目標へ向かっているだけでは受けない）
 *  4. 実際の危険への反応は残る（座標を直接動かさず、反応の点を置いて次の拍の通常移動が押す）：脅威が近ければ子も大人も（山の民も）離れる向きへ動き（身体の速さの内）、y が 0.3〜0.7 の外の人の座標もその範囲へ飛ばない。y 0.7 の前後で座標が切られたり飛んだりせず、通常移動の歩幅の内で逃げる（y は地形の段ではない）。傭兵が脅威へ向かう反応も同じ
 *  5. 見えない人（見える範囲の外）は、留まる子を動かさない
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { computeEnvClocks } from '../../src/models/WorldState';
import { decideAgentTarget } from '../../src/models/AgentBehavior';
import { behaveHuman } from '../../src/models/HumanBehavior';
import { applyAgentInteractionsAndMovement } from '../../src/models/AgentInteraction';
import { processThreats } from '../../src/engine/ThreatSystem';
import { bodySpeed } from '../../src/engine/ReactionMove';
import { moveAgent, moveAgentFor } from '../../src/models/AgentMotion';
import { BODY_DAMPING } from '../../src/data/timeScale';
import { SPACE_MEDIA } from '../../src/data/spaceMedia';
import { DESCENT_MAX } from '../../src/data/terrain';
import { newDwelling } from '../../src/engine/Exposure';
import { moveIn } from '../../src/engine/Family';
import { SeededRandom } from '../../src/utils/prng';
import type { WorldAgent } from '../../src/models/WorldAgent';
import type { VenueKind } from '../../src/models/VenueTypes';
import { moveOneBeat, runBeats, ticksPerBeat } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const rng = new SeededRandom(7);
const out: string[] = [];
const ok = (c: boolean): string => (c ? '成立' : '【不成立】');
const pool = state.agents.filter((x) => x.species === 'abyssal').sort((p, q) => p.id - q.id);
const [KID, ADULT, MOM, OTHER] = pool;
if (!KID || !ADULT || !MOM || !OTHER) throw new Error('個体が足りない（未検証）');
const baseEnv = computeEnvClocks(state);
const env = (r: number) => ({ ...baseEnv, rhythmProgress: r });
const base = newDwelling(state, MOM, 0.5, 0.47);
const M = state.scale.sizeM;
const DAY = 0.4, EVE = 0.7, NIGHT = 0.9;
const same = (a: WorldAgent, t: { x: number; y: number }): boolean => t.x === a.x && t.y === a.y;

function prep(x: WorldAgent): void {
  x.species = 'human'; x.partnerId = null; x.energy = 80; x.satiety = 80; x.noise = 0; x.etherealness = 0; x.saltLevel = 0; x.wealth = 0;
  x.isRebel = false; x.forage = null; x.homeward = null; x.cycleState = 'home'; x.basePlan = null; x.provision = null; x.job = null; x.task = null; x.workRound = null;
  x.humanAutonomy = 0.9; x.heritage = 0; x.vx = 0; x.vy = 0; (x.spatial as { trapped: unknown }).trapped = null;
}
for (const x of [KID, ADULT, MOM, OTHER]) prep(x);
function place(who: 'kid' | 'ableKid' | 'adult', x: number, y: number): WorldAgent {
  for (const q of [KID, ADULT, MOM, OTHER]) prep(q);
  const a = who === 'adult' ? ADULT : KID;
  a.age = Math.floor(a.maxAge * (who === 'kid' ? 0.04 : who === 'ableKid' ? 0.10 : 0.30));
  a.independent = who === 'adult';
  a.motherId = MOM.id; a.fatherId = -1;
  moveIn(a, base); moveIn(MOM, base);
  a.x = x; a.y = y;
  MOM.x = 0.92; MOM.y = 0.92; OTHER.x = 0.06; OTHER.y = 0.06;
  state.agents = [a, MOM, OTHER] as typeof state.agents;
  state.agentGrid = null;
  state.venues.venues = [];
  state.threats = [];
  return a;
}
function addVenue(kind: VenueKind, x: number, y: number): void {
  state.venues.venues.push({ id: 9000 + state.venues.venues.length, kind, x, y, generic: kind, name: kind, foundedTick: 0, uses: 0, lastUsedTick: 0, built: false });
}
const FAR = { x: 0.2, y: 0.55 };

// 1. 身体・環境経路
type Case = { name: string; setup: (a: WorldAgent) => void; r: number };
const cases: Case[] = [
  { name: '体力35未満・自分の蓄えか塩貨あり（集まり場・酒場へ食事に）', setup: (a) => { a.energy = 20; a.wealth = 5; }, r: DAY },
  { name: '体力35未満・蓄えなし（自宅へ休息に）', setup: (a) => { a.energy = 20; }, r: DAY },
  { name: '塩化25以上・診療所あり', setup: (a) => { a.saltLevel = 40; addVenue('clinic', 0.45, 0.5); }, r: DAY },
  { name: '塩化25以上・診療所も塩剥ぎ師もない（自宅へ）', setup: (a) => { a.saltLevel = 40; }, r: DAY },
  { name: '濁り85以上・塩貨8以上・神殿あり', setup: (a) => { a.noise = 90; a.wealth = 10; addVenue('shrine', 0.45, 0.5); }, r: DAY },
];
for (const c of cases) {
  const res: string[] = [];
  let all = true;
  for (const who of ['kid', 'ableKid', 'adult'] as const) {
    const a = place(who, FAR.x, FAR.y);
    c.setup(a);
    const t = decideAgentTarget(a, env(c.r), state, rng);
    const stays = same(a, t);
    const expect = who === 'kid';
    all = all && stays === expect;
    res.push(`${who === 'kid' ? '働けない子' : who === 'ableKid' ? '働ける力が出た子' : '大人'}：${stays ? '今いる場所' : `(${t.x.toFixed(2)}, ${t.y.toFixed(2)})へ`}`);
  }
  out.push(`1. ${c.name}：${res.join('／')} ${ok(all)}`);
}
for (const [label, her, mist, tide] of [['山寄り混血周期（heritage<-0.25・霧0.5）', -0.5, 0.5, 0.3], ['海寄り混血周期（heritage>0.25・潮0.6）', 0.5, 0.0, 0.6]] as const) {
  const res: string[] = [];
  let all = true;
  for (const who of ['kid', 'ableKid', 'adult'] as const) {
    const a = place(who, FAR.x, FAR.y);
    a.humanAutonomy = 0.3; a.heritage = her;
    const t = behaveHuman(a, DAY, tide, mist, state, rng);
    const stays = same(a, t);
    all = all && stays === (who === 'kid');
    res.push(`${who === 'kid' ? '働けない子' : who === 'ableKid' ? '働ける力が出た子' : '大人'}：${stays ? '今いる場所' : `(${t.x.toFixed(2)}, ${t.y.toFixed(2)})へ`}`);
  }
  out.push(`1. ${label}：${res.join('／')} ${ok(all)}`);
}

// 2. 場所に結びつく処理は残る
{
  const near = place('kid', base.x + 0.01, base.y); near.energy = 20; const e0 = near.energy;
  decideAgentTarget(near, env(DAY), state, rng);
  // 基本代謝は判断では引かれない（連続の率として AgentMotion.advanceBody が進める）ので、判断の前後の差がそのまま戻り
  const gainNear = near.energy - e0;
  const far = place('kid', FAR.x, FAR.y); far.energy = 20; const f0 = far.energy;
  decideAgentTarget(far, env(DAY), state, rng);
  const gainFar = far.energy - f0;
  out.push(`2. 体力35未満の働けない子：自宅の近く（約 ${(0.01 * M).toFixed(0)}m）で体力の戻り ${gainNear.toFixed(2)}、遠く（約 ${(Math.hypot(FAR.x - base.x, FAR.y - base.y) * M).toFixed(0)}m）で ${gainFar.toFixed(2)}（既存の自宅休息の近さの内だけ戻る） ${ok(gainNear > 0.2 && Math.abs(gainFar) < 1e-9)}`);
  const sh = place('kid', 0.45, 0.5); sh.noise = 90; sh.wealth = 10; addVenue('shrine', 0.45, 0.5); state.kirimizuPlaces.fill(5);
  const n0 = sh.noise; const w0 = sh.wealth;
  decideAgentTarget(sh, env(DAY), state, rng);
  out.push(`2. 濁り85以上の働けない子が神殿にいる：濁り ${n0}→${sh.noise.toFixed(1)}、塩貨 ${w0}→${sh.wealth}（着いていれば既存の処理が起きる） ${ok(sh.noise < n0 - 40 && sh.wealth < w0)}`);
}

// 3. 夕べ・夜の効果：大人も働けない子も、実際にその場所にいる時だけ受ける
{
  let companionAt = { x: 0, y: 0 };
  const effectOf = (tag: 'night' | 'eve', who: 'kid' | 'adult', x: number, y: number): boolean => {
    const a = place(who, x, y);
    if (tag === 'night') a.energy = 50; else a.noise = 30;
    // 夕べの濁り・W は、席で知覚した人と共にした時だけ掛かる（SharedActivity.sharedHere）。連れの大人を席に置く
    if (tag === 'eve') { OTHER.x = companionAt.x; OTHER.y = companionAt.y; }
    const e0 = a.energy, n0 = a.noise, w0 = a.w[1];
    decideAgentTarget(a, env(tag === 'night' ? NIGHT : EVE), state, rng);
    return tag === 'night' ? a.energy - e0 > 0.1 : a.noise < n0 - 0.05 && a.w[1] - w0 > 0.004;
  };
  const homeNear = { x: base.x + 0.005, y: base.y };
  const nightRes = (['kid', 'adult'] as const).map((who) => [who, effectOf('night', who, homeNear.x, homeNear.y), effectOf('night', who, FAR.x, FAR.y)] as const);
  out.push(`3. 夜の体力回復：${nightRes.map(([w, n, f]) => `${w === 'kid' ? '働けない子' : '大人'} 自宅の近く ${n ? '受けた' : '受けなかった'}・遠く ${f ? '受けた' : '受けなかった'}`).join('／')} ${ok(nightRes.every(([, n, f]) => n && !f))}`);
  // 夕べの席は、同じ状態の大人（実際の席へ向かう目標）から取る
  const ad = place('adult', FAR.x, FAR.y);
  const seat = decideAgentTarget(ad, env(EVE), state, rng);
  companionAt = { x: seat.x, y: seat.y };
  const eveRes = (['kid', 'adult'] as const).map((who) => [who, effectOf('eve', who, seat.x, seat.y), effectOf('eve', who, FAR.x, FAR.y)] as const);
  out.push(`3. 夕べの濁り・W：${eveRes.map(([w, n, f]) => `${w === 'kid' ? '働けない子' : '大人'} 席の位置 ${n ? '受けた' : '受けなかった'}・遠く ${f ? '受けた' : '受けなかった'}`).join('／')} ${ok(eveRes.every(([, n, f]) => n && !f))}`);
  // 目標へ向かっているだけでは受けない：大人は遠くにいても目標は席・自宅（働けない子と違い今いる場所ではない）
  const far = place('adult', FAR.x, FAR.y);
  const t = decideAgentTarget(far, env(NIGHT), state, rng);
  out.push(`3. 夜、遠くの大人の目標は自宅（今いる場所ではない＝向かっている）：目標 (${t.x.toFixed(2)}, ${t.y.toFixed(2)}) で、受けるのは着いてから（上の「遠く 受けなかった」） ${ok(!same(far, t))}`);
}

// 4. 実際の危険への即時反応は残る（見えている脅威。y が 0.3〜0.7 の外の座標もその範囲へ飛ばない。逃げる一歩は既存の歩幅の内）
// 脅威は見える距離（threatSee 80m）の内にいる時だけ見える。知覚の全体は threatPerceptionStructureCheck.ts
// 歩幅の上限（src の定数から）：身体の速さ × 歩みの倍率の上限（流体の抵抗の最小と下りの軽さの最大）を押しとして、
// 静止からの最初の動作 Tick は 押し×減衰、拍1つ分は 終端の速さ（押し×減衰÷(1−減衰)）×拍の動作 Tick
const MAX_PACE = 1 / (Math.min(...Object.values(SPACE_MEDIA).flatMap((m) => Object.values(m.drag))) * (1 - DESCENT_MAX));
const firstMax = (a: WorldAgent): number => bodySpeed(a) * MAX_PACE * BODY_DAMPING * M;
const beatMax = (a: WorldAgent): number => (firstMax(a) / (1 - BODY_DAMPING)) * ticksPerBeat(state);
/** processThreats（点を置く）→ 次の拍の通常移動（歩みを置き、拍1つ分歩く）。direct は processThreats が座標を直接動かした距離（0であるべき）、first は最初の動作 Tick の移動 */
function react(a: WorldAgent): { moved: number; first: number; direct: number; goals: number } {
  const x1 = a.x, y1 = a.y;
  processThreats(state, rng, 0.5, 0);
  const direct = Math.hypot(a.x - x1, a.y - y1) * M;
  const goals = state.reactionGoals.get(a.id)?.length ?? 0;
  state.tick++;
  applyAgentInteractionsAndMovement(a, { x: a.x, y: a.y }, env(DAY), state, rng);
  moveAgent(a, state, 1 / ticksPerBeat(state), false);
  const first = Math.hypot(a.x - x1, a.y - y1) * M;
  moveAgentFor(a, state, ticksPerBeat(state) - 1, 1 - 1 / ticksPerBeat(state), false);
  const moved = Math.hypot(a.x - x1, a.y - y1) * M;
  state.tick--;
  return { moved, first, direct, goals };
}
for (const [who, label, sp, y0, ty] of [['kid', '働けない子（帯の外 y=0.76）', 'human', 0.76, 0.76 + 70 / M], ['adult', '大人（帯の外 y=0.76）', 'human', 0.76, 0.76 + 70 / M], ['adult', '山の民の大人（y=0.60）', 'highlander', 0.60, 0.60 + 70 / M], ['adult', '大人（帯の中 y=0.6）', 'human', 0.60, 0.60 + 70 / M]] as const) {
  const a = place(who, 0.4, y0);
  a.species = sp;
  state.threats = [{ id: 1, kind: 'salt_eel', x: 0.4, y: ty, hp: 30, leaderId: null, fed: 0, retreating: false, bornTick: state.tick, homeY: ty }];
  const y1 = a.y;
  const r = react(a);
  const fled = a.y < y1;
  out.push(`4. ${label}の近く（約 ${(Math.abs(ty - y0) * M).toFixed(0)}m。見える距離の内）に脅威：置かれた反応の点 ${r.goals} 個、processThreats が直接動かした距離 ${r.direct.toFixed(3)}m、次の拍の通常移動で離れる向きへ動いた=${fled}、最初の動作 Tick ${r.first.toFixed(2)}m（上限 ${firstMax(a).toFixed(2)}m）・拍1つで ${r.moved.toFixed(1)}m（上限 ${beatMax(a).toFixed(0)}m） ${ok(fled && r.direct === 0 && r.goals >= 1 && r.first > 0 && r.first <= firstMax(a) && r.moved <= beatMax(a))}`);
}
{
  // y 0.7 の前後で座標が切られたり飛んだりせず、通常移動の歩幅の内で逃げる（以前は y 0.7 で切っていた）
  const a = place('adult', 0.4, 0.699);
  state.threats = [{ id: 1, kind: 'salt_eel', x: 0.4, y: 0.699 - 60 / M, hp: 30, leaderId: null, fed: 0, retreating: false, bornTick: state.tick, homeY: 0.66 }];
  a.energy = 80;
  const y1 = a.y;
  const r = react(a);
  out.push(`4. y=0.699 の大人が y の大きい側へ逃げる時、y 0.7 の前後で座標が切れず飛ばず、通常移動の歩幅の内：y ${y1.toFixed(4)}→${a.y.toFixed(4)}（0.7 を越えられる。拍1つの移動 ${r.moved.toFixed(1)}m は上限 ${beatMax(a).toFixed(0)}m の内、直接動かした距離 ${r.direct.toFixed(3)}m） ${ok(a.y > 0.7 && r.first <= firstMax(a) && r.moved <= beatMax(a) && r.direct === 0)}`);
}
{
  // 傭兵が見えている脅威と打ち合う（脅威が 152m（CONTACT）の内なら、その場で向かい合って戦う）
  const a = place('adult', 0.4, 0.76);
  a.job = 'mercenary';
  state.threats = [{ id: 1, kind: 'salt_eel', x: 0.4, y: 0.76 + 70 / M, hp: 30, leaderId: null, fed: 0, retreating: false, bornTick: state.tick, homeY: 0.8 }];
  processThreats(state, rng, 0.5, 0);
  out.push(`4. 傭兵の大人が見える距離の内（約 70m）の脅威と打ち合う：脅威の体力 30→${state.threats[0].hp.toFixed(1)} ${ok(state.threats[0].hp < 30)}`);
}

// 5. 見えない人（拍ごとに歩みを置き、拍1つ分歩かせる）。間合いの内の人なら動くこと（対照）も見る
{
  const walk = (otherM: number): number => {
    const a = place('kid', 0.4, 0.5);
    OTHER.x = 0.4 + otherM / M; OTHER.y = 0.5;
    for (let i = 0; i < 10; i++) {
      decideAgentTarget(a, env(DAY), state, rng);
      applyAgentInteractionsAndMovement(a, { x: a.x, y: a.y }, env(DAY), state, rng);
      moveOneBeat(state, a);
    }
    return Math.hypot(a.x - 0.4, a.y - 0.5) * M;
  };
  const mv = walk(300);
  const control = walk(12);
  out.push(`5. 約 300m（見える範囲 150m の外）に人がいる働けない子：10 拍の移動 ${mv.toFixed(2)}m（約 12m の間合いの内なら ${control.toFixed(2)}m） ${ok(mv < 1e-6 && control > 0)}`);
}

console.log('# 働けない子の身体・環境経路と夕べ・夜の構造確認（強制した状態。実走の事例ではない）');
for (const l of out) console.log(l);
