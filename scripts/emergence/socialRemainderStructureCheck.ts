/**
 * 社会側の残り（通訳の全知参照・脅威の視界の接続・反応の通常移動化）の構造確認。**実走の事例ではない**（状態・位置・霧を強制する）。
 * 実際の followInterpreter／askInterpreter／tryGuide／processThreats／processInformation／applyAgentInteractionsAndMovement を通す。
 * 使い方: npx tsx scripts/emergence/socialRemainderStructureCheck.ts
 *  A. 通訳：知覚している通訳へは、その位置へ向かう点を置く／知覚の外の通訳の今の位置は使わず、本人が覚えている最後に見た場所だけへ／
 *     何も知らなければ点を置かない／覚えた場所に着いて通訳が見えなければ追尾しない／本人に脅威の情報がなければ寄らない（世界に脅威がいるかの全体の門は使わない）／
 *     通訳を頼る（askInterpreter）・語りかける（tryGuide）は知覚している通訳だけ
 *  B. 視界：既存の視界（見晴らし・霧）の外の脅威（見える距離の内でも）には直接反応せず、目撃の記憶も作らない／見えれば反応し、記憶も作る／記録の場所への反応は別に残る
 *  C. 通常移動：閉じ込められていれば反応の力は押さない／霧で押す力は弱まる（既存の歩みの倍率）／反応は本人の目標を書き換えない
 *  D. 配線：社会側の脅威反応・通訳の経路のソースに、座標への直接の書き込みが残っていない
 */
import { readFileSync } from 'node:fs';
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { processThreats } from '../../src/engine/ThreatSystem';
import { processInformation } from '../../src/engine/InformationSituations';
import { applyAgentInteractionsAndMovement } from '../../src/models/AgentInteraction';
import { computeEnvClocks } from '../../src/models/WorldState';
import { followInterpreter } from '../../src/engine/InterpreterFollow';
import { askInterpreter, tryGuide, INTERPRETER_NEAR } from '../../src/engine/BeastTalk';
import { personFix, perceivesPerson } from '../../src/engine/InterpreterSense';
import { threatSightReach } from '../../src/engine/ThreatPerception';
import { beginReactions, reactionPush, setReaction } from '../../src/engine/ReactionMove';
import { sightReach } from '../../src/engine/space/Sight';
import { coarseIndex } from '../../src/models/SpaceTypes';
import { infoDistance } from '../../src/data/informationChannels';
import { SeededRandom } from '../../src/utils/prng';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { homeland } from '../../src/models/Geography';
import { clampWorld } from '../../src/data/worldScale';
import { moveAgentFor } from '../../src/models/AgentMotion';
import { runBeats } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const rng = new SeededRandom(7);
const M = state.scale.sizeM;
const out: string[] = [];
const ok = (c: boolean): string => (c ? '成立' : '【不成立】');
const env = computeEnvClocks(state);
const pool = state.agents.filter((x) => x.species === 'abyssal').sort((p, q) => p.id - q.id);
const [A, I, B] = pool;
if (!A || !I || !B) throw new Error('個体が足りない（未検証）');
const SEE = infoDistance(state.scale, 'threatSee') * M;
// 置き場：始まりの土地の中ほど（座標の直書き (0.4, 0.5) は今の地理では標高約2300m の峰で、視界が想定より縮む）
const O = { x: homeland().x + 0.5, y: homeland().y + 0.5 };

function prep(x: WorldAgent): void {
  x.partnerId = null; x.energy = 80; x.satiety = 80; x.noise = 0; x.etherealness = 0; x.saltLevel = 0; x.wealth = 0;
  x.isRebel = false; x.job = null; x.task = null; x.hasWeapon = false; x.species = 'human'; x.independent = true;
  x.knownMemories = {}; x.altMemories = {}; x.age = Math.floor(x.maxAge * 0.3);
  x.vx = 0; x.vy = 0; x.spatial.mist = 0; x.spatial.avoidBeastUntil = -1; x.spatial.raidUntil = -1;
  x.spatial.interpreterId = null; x.spatial.interpreterUntil = -1; x.spatial.seen.clear();
  (x.spatial as { trapped: unknown }).trapped = null;
}
function setup(ax: number, ay: number, ix: number, iy: number): void {
  for (const q of [A, I, B]) prep(q);
  A.x = ax; A.y = ay; I.x = ix; I.y = iy; B.x = O.x + 0.55; B.y = O.y + 0.55;
  I.species = 'highlander'; I.genesis = 'climbed'; I.spatial.beastTongue = 1;
  state.agents = [A, I, B] as typeof state.agents;
  state.agentGrid = null; state.threats = []; state.quests = [];
  if (state.space.running) state.space.field.mist.fill(0);
  beginReactions(state);
}
function seeing(x: WorldAgent, o: WorldAgent): void {
  x.spatial.seen.set(o.id, { key: o.id, kind: 'person', x: o.x, y: o.y, tick: state.tick, load: false, clothed: false, unsure: false, mistaken: false } as never);
}
const goalOf = (x: WorldAgent) => state.reactionGoals.get(x.id)?.filter((g) => g.kind.startsWith('通訳')) ?? [];

// A. 通訳
{
  setup(O.x, O.y, O.x, O.y);
  const reach = sightReach(state, A, 'person', I.x, I.y) * M;
  // 近く（reach の 1/3 と INTERPRETER_NEAR の外）で知覚している通訳
  const dNear = Math.min(reach / 2, 0.15 * M); // 止まる距離（INTERPRETER_NEAR の半分）の外
  I.y = A.y + dNear / M;
  A.spatial.interpreterId = I.id; A.spatial.interpreterUntil = state.tick + 100;
  followInterpreter(state, A, true);
  const g = goalOf(A)[0];
  out.push(`A1. 知覚している通訳（${dNear.toFixed(0)}m。人として見える距離 ${reach.toFixed(0)}m の内）：置かれた点 ${goalOf(A).length} 個、種類=${g?.kind}、点は通訳の位置=${g !== undefined && g.x === I.x && g.y === I.y}、向かう=${g?.mode === 'approach'} ${ok(g !== undefined && g.kind === '通訳（見えている）' && g.x === I.x && g.y === I.y && g.mode === 'approach')}`);

  // 知覚の外：通訳は 1.5×reach の先。本人は最後に見た場所を覚えている
  setup(O.x, O.y, O.x, O.y);
  const reach2 = sightReach(state, A, 'person', O.x, O.y + 0.1) * M;
  const far = Math.min(Math.max(reach2 * 1.5, reach2 + 20), 0.18 * M);
  I.y = A.y + far / M;
  A.spatial.interpreterId = I.id; A.spatial.interpreterUntil = state.tick + 100;
  const perceived = perceivesPerson(state, A, I);
  const heldY = A.y + (far * 0.6) / M; // 本人が最後に見た場所（通訳の今の位置とは違う）
  seeing(A, I); A.spatial.seen.get(I.id)!.x = A.x; A.spatial.seen.get(I.id)!.y = heldY;
  followInterpreter(state, A, true);
  const g2 = goalOf(A)[0];
  out.push(`A2. 知覚の外の通訳（${far.toFixed(0)}m。見える距離 ${reach2.toFixed(0)}m の外、知覚している=${perceived}）・本人の覚えている最後に見た場所は ${(far * 0.6).toFixed(0)}m 先：置かれた点 ${goalOf(A).length} 個、種類=${g2?.kind}、点は覚えている場所=${g2 !== undefined && g2.y === heldY}、通訳の今の位置への点=${g2 !== undefined && g2.y === I.y} ${ok(!perceived && g2 !== undefined && g2.kind === '通訳（最後に見た場所）' && g2.y === heldY && g2.y !== I.y)}`);

  // 何も知らない（見えず、覚えてもいない）
  setup(O.x, O.y, O.x, O.y);
  I.y = A.y + far / M;
  A.spatial.interpreterId = I.id; A.spatial.interpreterUntil = state.tick + 100;
  followInterpreter(state, A, true);
  out.push(`A3. 知覚の外で最後に見た記録もない通訳：置かれた点 ${goalOf(A).length} 個（情報なし＝方向を作らない） ${ok(goalOf(A).length === 0)}`);

  // 覚えた場所に着いた（通訳は見えない）：追尾しない
  setup(O.x, O.y, O.x, O.y);
  I.y = A.y + far / M;
  A.spatial.interpreterId = I.id; A.spatial.interpreterUntil = state.tick + 100;
  seeing(A, I); A.spatial.seen.get(I.id)!.x = A.x; A.spatial.seen.get(I.id)!.y = A.y + (INTERPRETER_NEAR * 0.3);
  followInterpreter(state, A, true);
  out.push(`A4. 覚えた場所に着いている（止まる距離の内）・通訳は知覚の外の ${far.toFixed(0)}m 先：置かれた点 ${goalOf(A).length} 個（着いたら追尾しない） ${ok(goalOf(A).length === 0)}`);

  // 本人の脅威の情報がない：全体の門（世界に脅威がいるか）を使わず、寄らない
  setup(O.x, O.y, O.x, O.y);
  I.y = A.y + dNear / M;
  A.spatial.interpreterId = I.id; A.spatial.interpreterUntil = state.tick + 100;
  state.threats = [{ id: 1, kind: 'salt_eel', x: O.x, y: O.y + 0.2, hp: 30, leaderId: null, fed: 0, retreating: false, bornTick: state.tick, homeY: O.y + 0.2 }];
  followInterpreter(state, A, false);
  out.push(`A5. 通訳は知覚しているが、本人に見えている脅威も記録の場所もない（世界のどこかに脅威はいる）：置かれた点 ${goalOf(A).length} 個 ${ok(goalOf(A).length === 0)}`);

  // 通訳を頼る・語りかける：知覚している者だけ
  setup(O.x, O.y, O.x, O.y);
  I.y = A.y + far / M;
  const asked = askInterpreter(state, A, state.tick + 100);
  out.push(`A6. 400m の内でも知覚の外（${far.toFixed(0)}m）にいる自分より通じる者へ通訳を頼む：頼めた=${asked} ${ok(!asked)}`);
  setup(O.x, O.y, O.x, O.y);
  I.y = A.y + 30 / M;
  const asked2 = askInterpreter(state, A, state.tick + 100);
  out.push(`A6. 知覚している（30m）自分より通じる者へ通訳を頼む：頼めた=${asked2}（通訳 id=${A.spatial.interpreterId === I.id}） ${ok(asked2 && A.spatial.interpreterId === I.id)}`);
  // tryGuide：知覚の外の通訳は、そばにいるとは数えない（本人の言葉は通じない）
  setup(O.x, O.y, O.x, O.y);
  A.spatial.interpreterId = I.id; A.spatial.interpreterUntil = state.tick + 100; A.spatial.talkTick = -1000;
  I.x = A.x; I.y = A.y + far / M;
  const t = { id: 1, kind: 'salt_eel', x: A.x, y: A.y + 40 / M, hp: 30, leaderId: null, fed: 0, retreating: false, bornTick: state.tick, homeY: O.y + 0.2 } as (typeof state.threats)[number];
  const viaBefore = state.threatEncounters.talkViaInterpreter;
  tryGuide(state, A, t);
  out.push(`A7. 通訳は近い位置（今の位置は ${INTERPRETER_NEAR * M > far ? 'INTERPRETER_NEAR の内' : 'INTERPRETER_NEAR の外'}）でも知覚の外：語りかけを通訳経由に数えない（通訳経由の語りかけ ${state.threatEncounters.talkViaInterpreter - viaBefore} 回） ${ok(state.threatEncounters.talkViaInterpreter === viaBefore)}`);
  void personFix;
}

// B. 視界（見晴らし・霧）
{
  setup(O.x, O.y, O.x + 0.5, O.y + 0.5);
  const tAt = (d: number): void => { state.threats = [{ id: 1, kind: 'salt_eel', x: O.x, y: O.y + d / M, hp: 30, leaderId: null, fed: 0, retreating: false, bornTick: state.tick, homeY: O.y + d / M }]; };
  // 脅威は先に動く（獲物へ寄る）ので、反応の時点の距離と視界は processThreats の後の位置で測る
  const after = (a: WorldAgent): { d: number; reach: number } => ({ d: Math.hypot(state.threats[0].x - a.x, state.threats[0].y - a.y) * M, reach: threatSightReach(state, a, state.threats[0]) * M });
  const setMist = (a: WorldAgent, v: number): void => {
    a.spatial.mist = v;
    if (state.space.running) state.space.field.mist[coarseIndex(a.x, a.y)] = v;
    if (state.space.running) state.space.field.mist[coarseIndex(O.x, O.y + 60 / M)] = v;
  };
  // 霧が濃い：見える距離（80m）の内の 60m でも、既存の霧の定義で縮んだ視界の外
  setMist(A, 1);
  tAt(79);
  beginReactions(state);
  processThreats(state, rng, 0.5, 0);
  const fogNow = after(A);
  const reachFog = fogNow.reach;
  const goalsFog = state.reactionGoals.get(A.id)?.length ?? 0;
  processInformation(state, env);
  const memFog = A.knownMemories.threat !== undefined;
  out.push(`B1. 霧が濃い（mist=1。threatSee の土台 ${SEE.toFixed(0)}m・実際に見える距離 ${reachFog.toFixed(1)}m）の中の脅威（最初は 79m。反応の時点は ${fogNow.d.toFixed(1)}m）：反応の点 ${goalsFog} 個、目撃の記憶=${memFog}（見えていない脅威の今の位置へは反応しない） ${ok(reachFog < fogNow.d && goalsFog === 0 && !memFog)}`);
  // 霧がない：見える
  setup(O.x, O.y, O.x + 0.5, O.y + 0.5);
  setMist(A, 0);
  tAt(60);
  beginReactions(state);
  processThreats(state, rng, 0.5, 0);
  const clearNow = after(A);
  const reachClear = clearNow.reach;
  const goalsClear = state.reactionGoals.get(A.id)?.length ?? 0;
  processInformation(state, env);
  const memClear = A.knownMemories.threat !== undefined;
  out.push(`B2. 霧がない（見える距離 ${reachClear.toFixed(1)}m）の脅威（反応の時点 ${clearNow.d.toFixed(1)}m）：反応の点 ${goalsClear} 個、目撃の記憶=${memClear}（見える距離の内なら反応し記憶を作る。外なら作らない：どちらも視界の定義どおり） ${ok(clearNow.d <= reachClear ? goalsClear >= 1 && memClear : goalsClear === 0 && !memClear)}`);
  // 霧で見えなくても、本人の記録の場所への反応は別に残る
  setup(O.x, O.y, O.x + 0.5, O.y + 0.5);
  setMist(A, 1);
  tAt(79);
  A.knownMemories.threat = {
    packet: { id: 777, topic: 'threat', subject: 99, x: O.x, y: O.y + 200 / M, detail: 'salt_eel', originTick: state.tick, originId: 0, rootId: 777, corrupted: false },
    fidelity: 1, heardTick: state.tick, via: 'witness',
  } as never;
  beginReactions(state);
  processThreats(state, rng, 0.5, 0);
  const gs = state.reactionGoals.get(A.id) ?? [];
  const b3 = after(A);
  out.push(`B3. 霧で見えない脅威（反応の時点 ${b3.d.toFixed(1)}m、見える距離 ${b3.reach.toFixed(1)}m）と、本人の記録の場所（200m 先）：置かれた点 ${gs.length} 個、種類=${gs[0]?.kind}、点は記録の場所=${gs[0] !== undefined && Math.abs(gs[0].y - (O.y + 200 / M)) < 1e-12}（霧で見えない脅威の今の位置へは置かない） ${ok(gs.length === 1 && gs[0].kind === '記録の場所' && Math.abs(gs[0].y - (O.y + 200 / M)) < 1e-12)}`);
}

// C. 通常移動
{
  setup(O.x, O.y, O.x + 0.5, O.y + 0.5);
  const target = { x: O.x, y: O.y };
  beginReactions(state);
  setReaction(state, A, { x: O.x, y: O.y + 60 / M, mode: 'flee', stop: 0, kind: '見えている脅威', action: '構造確認' });
  state.tick++;
  const p = reactionPush(state, A);
  const mag = p ? Math.hypot(p.dx, p.dy) : 0;
  // 濃い霧の中：既存の歩みの倍率が下がる（足元の霧で押す力は弱まる。bodyPace）
  const pace0 = mag;
  A.spatial.mist = 1;
  const p2 = reactionPush(state, A);
  const mag2 = p2 ? Math.hypot(p2.dx, p2.dy) : 0;
  A.spatial.mist = 0;
  (A.spatial as { trapped: unknown }).trapped = { until: state.tick + 100 };
  const p3 = reactionPush(state, A);
  (A.spatial as { trapped: unknown }).trapped = null;
  out.push(`C1. 反応の力：霧なし ${pace0.toFixed(5)}、濃い霧（mist=1） ${mag2.toFixed(5)}（既存の歩みの倍率で弱まる=${mag2 < pace0}）、閉じ込められていれば押さない=${p3 === null || (p3.dx === 0 && p3.dy === 0)}（点 ${p3?.trapped ?? 0} 個が押せなかった） ${ok(pace0 > 0 && mag2 < pace0 && (p3 === null || (p3.dx === 0 && p3.dy === 0)))}`);
  // 世界の物理境界：通常移動は世界の縁の内側 0.04 で切れる（clampWorld）。歩みを置いた後、動作の Tick を1つ進める
  const edge = clampWorld(Infinity, 0.04);
  A.y = edge - 0.005; A.vy = 0.05; A.vx = 0;
  beginReactions(state); state.tick--;
  setReaction(state, A, { x: A.x, y: edge - 0.06, mode: 'approach', stop: 0, kind: '見えている脅威', action: '構造確認' });
  state.tick++;
  const startY = A.y;
  applyAgentInteractionsAndMovement(A, { x: A.x, y: A.y }, env, state, rng);
  A.vy = 0.05; // 拍の判断が残す速度に依らず、外向きの速度で歩き始めさせる
  moveAgentFor(A, state, 1, 1, false);
  const reached = A.y;
  out.push(`C2. 世界の端（y=${startY.toFixed(3)}・外向きの速度あり）：通常移動の後の y=${reached.toFixed(4)}（外へ ${edge.toFixed(2)} を越える速度でも縁で止まる） ${ok(Math.abs(reached - edge) < 1e-12)}`);
  state.tick--;
  // 目標を書き換えない
  setup(O.x, O.y, O.x + 0.5, O.y + 0.5);
  const goal0 = { x: O.x + 0.05, y: O.y };
  beginReactions(state);
  setReaction(state, A, { x: O.x, y: O.y + 60 / M, mode: 'flee', stop: 0, kind: '見えている脅威', action: '構造確認' });
  state.tick++;
  applyAgentInteractionsAndMovement(A, goal0, env, state, rng);
  state.tick--;
  out.push(`C3. 反応の点と本人の目標が同時にある：目標は呼び出し側の値のまま（goal0=${goal0.x},${goal0.y}。反応は力として足すだけ。目標への書き込みなし） ${ok(goal0.x === O.x + 0.05 && goal0.y === O.y)}`);
  void target;
}

// D. 配線：座標への直接の書き込みが残っていない
{
  const files = ['src/engine/ThreatReaction.ts', 'src/engine/BeastTalk.ts', 'src/engine/InterpreterFollow.ts', 'src/engine/InterpreterSense.ts', 'src/engine/ReactionMove.ts', 'src/engine/ThreatPerception.ts'];
  const re = /\b\w+\.(x|y)\s*(\+=|-=|\*=|=(?!=))/g;
  const hits: string[] = [];
  for (const f of files) {
    const src = readFileSync(f, 'utf8').split('\n');
    src.forEach((line, i) => {
      const code = line.replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, '');
      if (/^\s*\*/.test(line)) return;
      if (re.test(code)) hits.push(`${f}:${i + 1}: ${line.trim()}`);
      re.lastIndex = 0;
    });
  }
  const engineSrc = readFileSync('src/engine/SimulationEngine.ts', 'utf8');
  const callHit = /followInterpreters\s*\(/.test(engineSrc) || /followInterpreters\s*\(/.test(readFileSync('src/engine/BeastTalk.ts', 'utf8'));
  out.push(`D1. 社会側の脅威反応・通訳の経路（${files.length} ファイル）の座標への直接の書き込み ${hits.length} 件${hits.length ? '：' + hits.join(' / ') : ''}、旧 followInterpreters（全体の門・直接の一歩）の呼び出しの残り=${callHit} ${ok(hits.length === 0 && !callHit)}`);
}

console.log('# 社会側の残りの構造確認（強制した状態。実走の事例ではない）');
for (const l of out) console.log(l);
