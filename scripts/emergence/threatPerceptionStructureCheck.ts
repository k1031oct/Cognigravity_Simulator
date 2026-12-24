/**
 * 社会の者の脅威反応の構造確認（知覚の経路）。**実走の事例ではない**（状態・位置・記憶を強制する）。
 * 実際の processThreats（ThreatReaction）→ 次の拍の通常移動（applyAgentInteractionsAndMovement が歩みを置き、moveAgent が拍1つ分歩かせる）と processSociety を通す。
 * 反応は座標を直接動かさない：processThreats は「向かう点・離れる点」（state.reactionGoals）だけを置き、次の拍の通常移動が押す（ReactionMove）。
 * run(a) はその全体（置いた点・直接動いた距離＝0であるべき・次の Tick の通常移動で動いた距離と向き）を返す。
 * 使い方: npx tsx scripts/emergence/threatPerceptionStructureCheck.ts
 *  1. 見えている脅威（既存の見える距離 threatSee の内）には、逃げる・向かうで反応する（置く点は見えている脅威の位置。座標は通常移動が動かす）
 *  2. 見えていない脅威（見える距離の外）と、場所の記録がない噂（使えない記憶・古い記憶・記憶なし）には、方向反応しない。獣を避けると決めただけの人にも向きは作らない
 *  3. 記憶に残る場所だけへ向かう（防衛・狩り）／避ける（逃走）。反応先は記録の座標で、実際の脅威の今の位置ではない
 *  4. 記憶の場所に着いて脅威が見えなくても、今の位置へ追尾しない
 *  5. 見えている脅威と古い記憶が同時にあれば、見えている脅威へ応じる（記憶の場所は現在位置で補正しない）
 *  6. 逃げる動き：y 0.7 の前後で座標が切られたり飛んだりせず、通常移動の歩幅の内で逃げる（y は地形の段ではない）。切れるのは通常移動の世界の物理境界だけ
 *  7. 討伐依頼の引き受け手の行き先は、依頼に記された場所のまま（脅威の今の位置へ書き換わらない）
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { processThreats } from '../../src/engine/ThreatSystem';
import { processSociety } from '../../src/engine/SocietySystem';
import { applyAgentInteractionsAndMovement } from '../../src/models/AgentInteraction';
import { moveAgent, moveAgentFor } from '../../src/models/AgentMotion';
import { BODY_DAMPING } from '../../src/data/timeScale';
import { SPACE_MEDIA } from '../../src/data/spaceMedia';
import { DESCENT_MAX } from '../../src/data/terrain';
import { WORLD_SPAN } from '../../src/data/worldScale';
import { threatSense } from '../../src/engine/ThreatPerception';
import { computeEnvClocks } from '../../src/models/WorldState';
import { bodySpeed, type ReactionGoal } from '../../src/engine/ReactionMove';
import { infoDistance } from '../../src/data/informationChannels';
import { SeededRandom } from '../../src/utils/prng';
import type { WorldAgent } from '../../src/models/WorldAgent';
import type { KnownMemory } from '../../src/models/InformationTypes';
import type { ThreatKind } from '../../src/data/threats';
import { runBeats, ticksPerBeat } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const rng = new SeededRandom(7);
const M = state.scale.sizeM;
const out: string[] = [];
const ok = (c: boolean): string => (c ? '成立' : '【不成立】');
const pool = state.agents.filter((x) => x.species === 'abyssal').sort((p, q) => p.id - q.id);
const [A, B] = pool;
if (!A || !B) throw new Error('個体が足りない（未検証）');
const SEE = infoDistance(state.scale, 'threatSee') * M;
const WARN = infoDistance(state.scale, 'threatWarn') * M;
const ARRIVE = infoDistance(state.scale, 'arrive') * M;
const baseEnv = computeEnvClocks(state);
// 歩幅の上限（src の定数から。旧い直接の一歩 0.005 ではない）：身体の速さ × 歩みの倍率の上限（流体の抵抗の最小と下りの軽さの最大）を押しとして、
// 静止からの最初の動作 Tick は 押し×減衰、拍1つ分は 終端の速さ（押し×減衰÷(1−減衰)）×拍の動作 Tick
const MAX_PACE = 1 / (Math.min(...Object.values(SPACE_MEDIA).flatMap((m) => Object.values(m.drag))) * (1 - DESCENT_MAX));
const firstMax = (a: WorldAgent): number => bodySpeed(a) * MAX_PACE * BODY_DAMPING * M;
const beatMax = (a: WorldAgent): number => (firstMax(a) / (1 - BODY_DAMPING)) * ticksPerBeat(state);
/** 拍の判断が置いた歩みで拍1つ分歩く。first は最初の動作 Tick の移動（m） */
function walkBeat(a: WorldAgent): number {
  const x0 = a.x, y0 = a.y;
  moveAgent(a, state, 1 / ticksPerBeat(state), false);
  const first = Math.hypot(a.x - x0, a.y - y0) * M;
  moveAgentFor(a, state, ticksPerBeat(state) - 1, 1 - 1 / ticksPerBeat(state), false);
  return first;
}

function prep(x: WorldAgent): void {
  x.partnerId = null; x.energy = 80; x.satiety = 80; x.noise = 0; x.etherealness = 0; x.saltLevel = 0; x.wealth = 0;
  x.isRebel = false; x.job = null; x.task = null; x.hasWeapon = false;
  x.knownMemories = {}; x.altMemories = {};
  x.spatial.avoidBeastUntil = -1; x.spatial.raidUntil = -1;
  x.vx = 0; x.vy = 0; x.independent = true;
  x.age = Math.floor(x.maxAge * 0.3);
}
type Who = 'human' | 'highlander' | 'merc' | 'hunter';
function setup(who: Who, x: number, y: number): WorldAgent {
  prep(A); prep(B);
  A.species = who === 'hunter' ? 'abyssal' : who === 'highlander' ? 'highlander' : 'human';
  if (who === 'highlander') A.genesis = 'climbed';
  if (who === 'merc') A.job = 'mercenary';
  if (who === 'hunter') A.satiety = 40;
  A.x = x; A.y = y;
  B.x = 0.95; B.y = 0.95;
  state.agents = [A, B] as typeof state.agents;
  state.agentGrid = null;
  state.threats = [];
  state.quests = [];
  return A;
}
const threat = (id: number, x: number, y: number, kind: ThreatKind = 'salt_eel'): void => {
  state.threats.push({ id, kind, x, y, hp: 30, leaderId: null, fed: 0, retreating: false, bornTick: state.tick, homeY: y });
};
function remember(a: WorldAgent, x: number, y: number, o: { fidelity?: number; age?: number; kind?: string; via?: KnownMemory['via'] } = {}): void {
  a.knownMemories.threat = {
    packet: { id: 777, topic: 'threat', subject: 99, x, y, detail: o.kind ?? 'salt_eel', originTick: state.tick - (o.age ?? 0), originId: 0, rootId: 777, corrupted: false },
    fidelity: o.fidelity ?? 1, heardTick: state.tick, via: o.via ?? 'witness',
  };
}
const dist = (a: { x: number; y: number }, x: number, y: number): number => Math.hypot(a.x - x, a.y - y) * M;
interface RunResult { moved: number; first: number; x0: number; y0: number; goals: ReactionGoal[]; direct: number; vx: number; vy: number }
/** processThreats（点を置く）→ 次の拍の通常移動（歩みを置き、拍1つ分歩く）。direct は processThreats が座標を直接動かした距離（0であるべき）、moved は通常移動で動いた距離 */
const run = (a: WorldAgent): RunResult => {
  const x0 = a.x, y0 = a.y;
  processThreats(state, rng, 0.5, 0);
  const goals = [...(state.reactionGoals.get(a.id) ?? [])];
  const direct = Math.hypot(a.x - x0, a.y - y0) * M;
  state.tick++;
  applyAgentInteractionsAndMovement(a, { x: a.x, y: a.y }, baseEnv, state, rng);
  const first = walkBeat(a);
  const r = { moved: Math.hypot(a.x - x0, a.y - y0) * M, first, x0, y0, goals, direct, vx: a.x - x0, vy: a.y - y0 };
  state.tick--;
  return r;
};
// 脅威の種類ごとの動ける高さ（rangeY）の内に置く：塩食いウツボ 0.58〜0.82（cy）、霧狼 0.14〜0.5（wy）
// （2026-12-24 の地理の再構築で、y=0.7 の所は目の届く距離が約 65m になり 75m の脅威が見えないので、見える 0.6 に置く。前提は下で確かめる）
const cx = 0.4, cy = 0.6, wy = 0.2;
{
  const a = setup('human', cx, cy);
  const by = threatSense(state, a, { x: cx, y: cy + 75 / M, kind: 'salt_eel' }, 75 / M).by;
  out.push(`0. 前提：(${cx}, ${cy}) の人間は 75m の脅威を知覚する（経路=${by}） ${ok(by !== null)}`);
}

// 1. 見えている脅威には反応する（脅威は先に獲物へ寄るので、見える距離の内の 75m に置く。人は 152m（CONTACT）の内の脅威には、動かずその場で打ち合う）
{
  const a = setup('human', cx, cy);
  threat(1, cx, cy + 75 / M);
  const { moved, first, y0 } = run(a);
  out.push(`1. 人間の大人：見える距離（${SEE.toFixed(0)}m）の内、75m に脅威：逃げた（離れる向き）=${a.y < y0}、拍1つの移動 ${moved.toFixed(1)}m（上限 ${beatMax(a).toFixed(0)}m）・最初の動作 Tick ${first.toFixed(2)}m（上限 ${firstMax(a).toFixed(2)}m） ${ok(a.y < y0 && first <= firstMax(a) && moved <= beatMax(a) && moved > 0)}`);
  const m = setup('merc', cx, cy);
  threat(1, cx, cy + 75 / M);
  const hp0 = state.threats[0].hp;
  run(m);
  out.push(`1. 傭兵：75m に脅威：打ち合った（脅威の体力 ${hp0}→${state.threats[0].hp.toFixed(1)}）=${state.threats[0].hp < hp0} ${ok(state.threats[0].hp < hp0)}`);
  const h = setup('hunter', cx, wy);
  threat(1, cx, wy + 75 / M, 'mist_wolf');
  const hh0 = state.threats[0].hp;
  run(h);
  out.push(`1. 飢えた海の民の大人：75m に肉のある脅威：打ち合った（脅威の体力 ${hh0}→${state.threats[0].hp.toFixed(1)}）=${state.threats[0].hp < hh0} ${ok(state.threats[0].hp < hh0)}`);
  const hl = setup('highlander', cx, cy);
  threat(1, cx, cy + 75 / M);
  const rhl = run(hl);
  out.push(`1. 山の民：75m に脅威：逃げた=${hl.y < rhl.y0}、動いた距離 ${rhl.moved.toFixed(1)}m ${ok(hl.y < rhl.y0 && rhl.first <= firstMax(hl) && rhl.moved <= beatMax(hl))}`);
}

// 2. 見えていない脅威・場所の記録がない噂には方向反応しない
{
  const cases: { label: string; who: Who; d: number; setup?: (a: WorldAgent) => void; kind?: ThreatKind }[] = [
    { label: '人間の大人・脅威 150m（見える距離の外・記憶なし）', who: 'human', d: 150 },
    { label: '人間の大人・脅威 400m（従来の逃げる半径 488m の内）', who: 'human', d: 400 },
    { label: '獣を避けると決めた人間・脅威 400m（場所の記録なし）', who: 'human', d: 400, setup: (a) => { a.spatial.avoidBeastUntil = state.tick + 100; } },
    { label: '傭兵・脅威 1000m（従来の防衛半径 1830m の内）', who: 'merc', d: 1000 },
    { label: '襲撃を決めた人間・脅威 1000m', who: 'human', d: 1000, setup: (a) => { a.spatial.raidUntil = state.tick + 100; } },
    { label: '飢えた海の民・肉のある脅威 1500m（従来の狩り半径 2135m の内。高さ 0.2 から）', who: 'hunter', d: 1500, kind: 'mist_wolf' },
    { label: '山の民・脅威 300m', who: 'highlander', d: 300 },
  ];
  for (const c of cases) {
    const y = c.who === 'hunter' ? wy : cy;
    const a = setup(c.who, cx, y);
    c.setup?.(a);
    threat(1, cx, y + c.d / M, c.kind);
    const { moved } = run(a);
    out.push(`2. ${c.label}：動いた距離 ${moved.toFixed(3)}m ${ok(moved === 0)}`);
  }
  // 場所の記録がない噂：使えない記憶（確信が足りない）・古びた記憶
  for (const [label, o] of [['確信の足りない記憶（fidelity 0.3）', { fidelity: 0.3 }], ['古びた記憶（原因の出来事から 30 Tick。脅威の記憶の寿命は 24）', { age: 30 }]] as const) {
    for (const who of ['human', 'merc'] as const) {
      const a = setup(who, cx, cy);
      remember(a, cx, cy + 100 / M, o);
      threat(1, cx, cy + 1000 / M);
      const { moved } = run(a);
      out.push(`2. ${who === 'human' ? '人間の大人' : '傭兵'}・${label}（場所は 100m 先）・実際の脅威は 1000m：動いた距離 ${moved.toFixed(3)}m ${ok(moved === 0)}`);
    }
  }
}

// 3. 記憶の場所だけへ向かう／避ける（実際の脅威は別の所）
{
  const a = setup('merc', cx, cy);
  remember(a, cx, cy + 600 / M);
  threat(1, cx, cy - 900 / M); // 実際の脅威は反対側
  const d0 = dist(a, cx, cy + 600 / M);
  const r = run(a);
  const d1 = dist(a, cx, cy + 600 / M);
  out.push(`3. 傭兵・記憶の場所は 600m 先（実際の脅威は反対側 900m）：記憶の場所へ ${d0.toFixed(0)}m→${d1.toFixed(0)}m、動いた距離 ${r.moved.toFixed(1)}m（拍1つの上限 ${beatMax(a).toFixed(0)}m 以内）、反対側へは動かない（y が増えた=${a.y > r.y0}） ${ok(d1 < d0 && a.y > r.y0 && r.first <= firstMax(a) && r.moved <= beatMax(a))}`);
  const h = setup('hunter', cx, wy);
  remember(h, cx, wy + 1200 / M, { kind: 'mist_wolf' });
  threat(1, cx, wy - 500 / M, 'mist_wolf');
  const hd0 = dist(h, cx, wy + 1200 / M);
  const rh = run(h);
  out.push(`3. 飢えた海の民・記憶の場所は 1200m 先（種類は記録のまま mist_wolf。実際の脅威は反対側）：${hd0.toFixed(0)}m→${dist(h, cx, wy + 1200 / M).toFixed(0)}m、動いた距離 ${rh.moved.toFixed(1)}m ${ok(dist(h, cx, wy + 1200 / M) < hd0 && h.y > rh.y0 && rh.first <= firstMax(h) && rh.moved <= beatMax(h))}`);
  const hk = setup('hunter', cx, wy);
  remember(hk, cx, wy + 1200 / M, { kind: 'memory_jelly' });
  const rk = run(hk);
  out.push(`3. 飢えた海の民・記憶の種類が肉のない脅威（memory_jelly）：狩りには向かわない（動いた距離 ${rk.moved.toFixed(3)}m。場所は 1200m 先で噂を行動に使う範囲の外） ${ok(rk.moved === 0)}`);
  const f = setup('human', cx, cy);
  remember(f, cx, cy + 200 / M);
  threat(1, cx, cy - 900 / M); // 実際の脅威は反対側
  const fd0 = dist(f, cx, cy + 200 / M);
  const rf = run(f);
  out.push(`3. 人間の大人・記憶の場所は 200m 先（噂を行動に使う範囲 ${WARN.toFixed(0)}m の内。実際の脅威は反対側 900m）：記憶の場所から ${fd0.toFixed(0)}m→${dist(f, cx, cy + 200 / M).toFixed(0)}m に離れた、動いた距離 ${rf.moved.toFixed(1)}m（拍1つの上限 ${beatMax(f).toFixed(0)}m） ${ok(dist(f, cx, cy + 200 / M) > fd0 && f.y < rf.y0 && rf.first <= firstMax(f) && rf.moved <= beatMax(f))}`);
  const g = setup('human', cx, cy);
  remember(g, cx, cy + 400 / M);
  const rg = run(g);
  out.push(`3. 人間の大人・記憶の場所が噂を行動に使う範囲（${WARN.toFixed(0)}m）の外（400m）：動いた距離 ${rg.moved.toFixed(3)}m ${ok(rg.moved === 0)}`);
  const hl = setup('highlander', cx, cy);
  remember(hl, cx, cy + 150 / M, { via: 'bone_flute' });
  const rhl = run(hl);
  out.push(`3. 山の民・骨笛で聞いた場所が 150m 先：離れる向きへ動いた=${hl.y < rhl.y0}、動いた距離 ${rhl.moved.toFixed(1)}m ${ok(hl.y < rhl.y0 && rhl.first <= firstMax(hl) && rhl.moved <= beatMax(hl))}`);
}

// 4. 記憶の場所に着いて見えなくても、今の位置へ追尾しない
{
  const a = setup('merc', cx, cy);
  remember(a, cx, cy + 5 / M);
  threat(1, cx, cy + 400 / M);
  const r = run(a);
  out.push(`4. 傭兵・記憶の場所に着いている（5m。着いたとみなす距離 ${ARRIVE.toFixed(0)}m の内）・実際の脅威は 400m 先：動いた距離 ${r.moved.toFixed(3)}m（追尾しない） ${ok(r.moved === 0)}`);
  const b = setup('merc', cx, cy);
  remember(b, cx, cy + 80 / M);
  threat(1, cx, cy + 80 / M + 300 / M); // 記録の場所から先へ動いた脅威
  // 通常移動で 40 拍進める（拍ごとに processThreats が点を置き、次の拍の通常移動が押す）。点を置くのは記録の場所だけ＝脅威の今の位置（さらに 300m 先）へは追尾しない
  const placeY = cy + 80 / M, threatY0 = placeY + 300 / M;
  let maxY = b.y, goalsAtThreat = 0, goalTicks = 0, direct = 0;
  const savedTick = state.tick;
  for (let i = 0; i < 40; i++) {
    const yb = b.y, xb = b.x;
    processThreats(state, rng, 0.5, 0);
    direct += Math.hypot(b.x - xb, b.y - yb) * M;
    for (const g of state.reactionGoals.get(b.id) ?? []) { goalTicks++; if (Math.abs(g.y - threatY0) < 1e-9 || Math.abs(g.y - state.threats[0].y) < 1e-9) goalsAtThreat++; }
    state.tick++;
    applyAgentInteractionsAndMovement(b, { x: b.x, y: b.y }, baseEnv, state, rng);
    walkBeat(b);
    maxY = Math.max(maxY, b.y);
  }
  state.tick = savedTick;
  const finalToPlace = Math.abs(b.y - placeY) * M;
  out.push(`4. 傭兵・記憶の場所は 80m 先・脅威は記録の場所のさらに 300m 先：40 拍（通常移動）で置かれた点 ${goalTicks} 回のうち脅威の今の位置への点 ${goalsAtThreat} 回、processThreats が座標を直接動かした距離の計 ${direct.toFixed(3)}m、到達した最大の y は記録の場所（${placeY.toFixed(4)}）に対し ${((maxY - placeY) * M).toFixed(1)}m（通常移動の慣性による行き過ぎ。脅威の今の位置までは ${(((threatY0 - placeY) * M)).toFixed(0)}m）、40 拍後の記録の場所との距離 ${finalToPlace.toFixed(1)}m ${ok(goalsAtThreat === 0 && direct === 0 && goalTicks > 0 && finalToPlace < 80 - 1 && maxY < threatY0 - 100 / M)}`);
}

// 5. 見えている脅威と古い記憶が同時
{
  const a = setup('human', cx, cy);
  remember(a, cx, cy - 150 / M, { age: 10 });
  threat(1, cx, cy + 50 / M); // 見えている脅威は反対側
  const r = run(a);
  out.push(`5. 人間の大人・記憶の場所は 150m 北、見えている脅威は 50m 南：見えている脅威から離れた（北へ動いた）=${a.y < r.y0}、動いた距離 ${r.moved.toFixed(1)}m ${ok(a.y < r.y0 && r.first <= firstMax(a) && r.moved <= beatMax(a))}`);
}

// 6. 逃げる一歩の範囲：y 0.7 の前後でも座標が切れず飛ばず歩幅の内、世界の物理境界だけで切れる
{
  const a = setup('human', cx, 0.699);
  threat(1, cx, 0.699 + 30 / M);
  const r = run(a);
  // 脅威は先に寄ってくるので、人は +y と反対（y の小さい側）へ逃げる。y 0.7 をまたぐ向きは次の設定で確かめる
  const b = setup('human', cx, 0.699);
  threat(2, cx, 0.699 - 60 / M);
  const rb = run(b);
  out.push(`6. y=0.699 の人間の大人が、脅威（y が小さい側 60m）から y の大きい側へ逃げる時、y 0.7 の前後で座標が切れず飛ばず、歩幅の内：y ${rb.y0.toFixed(4)}→${b.y.toFixed(4)}、動いた距離 ${rb.moved.toFixed(1)}m（拍1つの上限 ${beatMax(b).toFixed(0)}m 以内）、y=0.7 を越えた=${b.y > 0.7} ${ok(b.y > 0.7 && rb.first <= firstMax(b) && rb.moved <= beatMax(b) && rb.moved > 0)}`);
  void a; void r;
  const w = setup('human', cx, 0.8);
  threat(1, cx, 0.8 - 60 / M);
  const rw = run(w);
  out.push(`6. 帯の外（y=0.8）の人間の大人：座標が帯の中へ飛ばない（y ${rw.y0.toFixed(4)}→${w.y.toFixed(4)}）、動いた距離 ${rw.moved.toFixed(1)}m ${ok(w.y > 0.8 && rw.first <= firstMax(w) && rw.moved <= beatMax(w))}`);
  // 世界は 0〜WORLD_SPAN（2026-12-24 地理の再構築。以前は 0〜1）。端の外寄り（物理境界 WORLD_SPAN-0.04 の外）に置く
  const edge = WORLD_SPAN - 0.04;
  const e = setup('human', cx, WORLD_SPAN - 0.0205);
  threat(1, cx, WORLD_SPAN - 0.03, 'abyss_wyrm');
  const re = run(e);
  out.push(`6. 世界の端の近く（y=${re.y0.toFixed(4)}）で端へ向かって逃げる：置かれた点 ${re.goals.length} 個、y ${re.y0.toFixed(4)}→${e.y.toFixed(4)}（通常移動の世界の物理境界 ${edge.toFixed(2)} を越えない。外にいた者は通常移動が境界へ戻す＝反応の力ではない）、反応が直接動かした距離 ${re.direct.toFixed(3)}m ${ok(re.goals.length >= 1 && e.y <= edge + 1e-12 && re.direct === 0)}`);
  const c = setup('human', cx, 0.6);
  threat(1, cx, 0.6 + 60 / M);
  const rc = run(c);
  out.push(`6. 帯の中（y=0.6）の人間の大人が帯の中で逃げる：動いた距離 ${rc.moved.toFixed(1)}m（歩幅の内） ${ok(rc.first <= firstMax(c) && rc.moved <= beatMax(c) && c.y < 0.6)}`);
}

// 7. 討伐依頼の引き受け手の行き先は依頼に記された場所のまま
{
  const a = setup('merc', cx, cy);
  threat(5, cx, cy + 600 / M);
  a.territoryId = 1; // 領域の住民として扱われるための最小の印（実際の判定は processSociety の isResident）
  const q = {
    id: 9, kind: 'hunt', poster: '構造確認', payer: { kind: 'person', agentId: B.id, escrow: 0 }, boardId: null, territoryId: 1, targetId: 5,
    x: cx, y: cy + 600 / M, reward: 1, slots: 3, takerIds: [a.id], postedTick: state.tick, expiresTick: state.tick + 500, status: 'taken', text: '構造確認',
  } as unknown as (typeof state.quests)[number];
  state.quests = [q];
  a.task = { kind: 'quest', refId: 9, x: q.x, y: q.y, until: state.tick + 500 } as typeof a.task;
  state.threats[0].y = cy + 900 / M; // 脅威が動いた
  const before = { qx: q.x, qy: q.y, tx: a.task!.x, ty: a.task!.y };
  processSociety(state);
  const stayed = q.x === before.qx && q.y === before.qy && a.task !== null && a.task.x === before.tx && a.task.y === before.ty;
  out.push(`7. 討伐依頼（引き受け済み）の脅威が 300m 動いた後の processSociety：依頼の場所・引き受け手の行き先は記されたまま=${stayed}（依頼の状態 ${q.status}） ${ok(stayed)}`);
}

// 8. 置かれる点：見えている脅威の位置／記録の場所だけ。見えていない脅威の今の位置・情報なしには置かない。processThreats は座標を直接動かさない
{
  const a = setup('human', cx, cy);
  threat(1, cx, cy + 75 / M);
  const r = run(a);
  const t = state.threats[0];
  const g = r.goals[0];
  out.push(`8. 見えている脅威（75m）：置かれた点 ${r.goals.length} 個、種類=${g?.kind}・離れる向き=${g?.mode === 'flee'}、点は脅威のこの Tick の位置と一致=${g !== undefined && Math.abs(g.x - t.x) < 1e-12 && Math.abs(g.y - t.y) < 1e-12}、processThreats が直接動かした距離 ${r.direct.toFixed(3)}m ${ok(r.goals.length === 1 && g.kind === '見えている脅威' && g.mode === 'flee' && Math.abs(g.y - t.y) < 1e-12 && r.direct === 0)}`);
  const f = setup('human', cx, cy);
  remember(f, cx, cy + 200 / M);
  threat(1, cx, cy - 900 / M);
  const rf = run(f);
  const gf = rf.goals[0];
  out.push(`8. 記録の場所（200m 先）だけがある人間の大人（実際の脅威は反対側 900m）：置かれた点 ${rf.goals.length} 個、種類=${gf?.kind}、点は記録の場所（y ${(cy + 200 / M).toFixed(4)}）=${gf !== undefined && Math.abs(gf.y - (cy + 200 / M)) < 1e-12}、脅威の今の位置への点=0 ${ok(rf.goals.length === 1 && gf.kind === '記録の場所' && Math.abs(gf.y - (cy + 200 / M)) < 1e-12)}`);
  const n = setup('human', cx, cy);
  threat(1, cx, cy + 400 / M);
  const rn = run(n);
  out.push(`8. 見えていない脅威（400m）・記録なし：置かれた点 ${rn.goals.length} 個（情報なし＝点を置かない）、直接動いた距離 ${rn.direct.toFixed(3)}m ${ok(rn.goals.length === 0 && rn.direct === 0)}`);
  const w = setup('merc', cx, cy);
  remember(w, cx, cy + 5 / M);
  threat(1, cx, cy + 400 / M);
  const rw = run(w);
  out.push(`8. 傭兵・記録の場所に着いている（5m）・実際の脅威は 400m 先：置かれた点 ${rw.goals.length} 個（着いたら追尾しない。着いたとみなす距離の内は押さない） ${ok(rw.moved === 0)}`);
  // 見えている脅威には、座標を動かす直接の書き込みがなく、次の Tick の通常移動で押される力が身体の速さ以下
  const tr = setup('human', cx, cy);
  threat(1, cx, cy + 75 / M);
  (tr.spatial as { trapped: unknown }).trapped = { until: state.tick + 100 };
  const rt = run(tr);
  out.push(`8. 崩れた穴に閉じ込められている人間の大人（見えている脅威 75m）：置かれた点 ${rt.goals.length} 個、通常移動の動いた距離 ${rt.moved.toFixed(3)}m（閉じ込められていれば動けないまま。反応が押さない） ${ok(rt.goals.length >= 1 && rt.moved < 0.001)}`);
  (tr.spatial as { trapped: unknown }).trapped = null;
  const fr = setup('human', cx, cy);
  threat(1, cx, cy + 75 / M);
  const rfr = run(fr);
  out.push(`8. 同じ配置で閉じ込めを外せば、通常移動で動く（対照）：${rfr.moved.toFixed(1)}m ${ok(rfr.moved > 0.001)}`);
}

console.log('# 脅威の知覚の構造確認（強制した状態。実走の事例ではない）');
console.log(`- 既存の定義：見える距離（threatSee）${SEE.toFixed(0)}m、噂を行動に使う範囲（threatWarn）${WARN.toFixed(0)}m、着いたとみなす距離（arrive）${ARRIVE.toFixed(0)}m`);
for (const l of out) console.log(l);
