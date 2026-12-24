/**
 * 居合わせの関係記憶と同行・護送の構造確認。**実走の事例ではない**（状態・位置・霧を強制する）。
 * 実際の applyAgentInteractionsAndMovement／seenById／attentionOf／noteInterpretation／trialWitnesses／processTrustChecks／followCaravan を通す。
 * 使い方: npx tsx scripts/emergence/copresenceStructureCheck.ts
 *  E. 関係の蓄積：同じ場所（既存の距離）にいて知覚できた相手とだけ積む／距離内でも霧で知覚できなければ積まない（伴侶形成の蓄積・伴侶の摩擦）
 *  F. 知覚外の現在位置：見える距離の内でも知覚できない相手の今の位置は返さない（seenById）。注意対象は最後に見た場所（保持場所）だけ
 *  G. 期待・信頼：担い手を知覚できた当人・目撃者だけに予期を積む。噂の脅威の確かめは知覚できた時だけ裏付け
 *  H. 同行：伴侶の接近維持は知覚中だけ。隊商の護衛は知覚中なら隊商の位置へ、知覚できなければ保持場所のまま、保持場所に着いて見えなければ追尾しない
 *  I. 配線：今回の経路のソースに、個体の座標への直接の書き込みがない
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { applyAgentInteractionsAndMovement } from '../../src/models/AgentInteraction';
import { moveAgent } from '../../src/models/AgentMotion';
import { threatSense } from '../../src/engine/ThreatPerception';
import { computeEnvClocks } from '../../src/models/WorldState';
import { seenById, attentionOf } from '../../src/engine/Attention';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { noteInterpretation, trialWitnesses } from '../../src/engine/InstitutionExpectation';
import { processTrustChecks } from '../../src/engine/SpeakerTrust';
import { followCaravan } from '../../src/engine/CaravanCompany';
import { beginReactions } from '../../src/engine/ReactionMove';
import { infoDistance } from '../../src/data/informationChannels';
import { SeededRandom } from '../../src/utils/prng';
import type { WorldAgent } from '../../src/models/WorldAgent';
import type { Caravan } from '../../src/models/SocietyTypes';
import { runBeats, ticksPerBeat } from '../timescale/clock';

declare const process: { exitCode?: number };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const rng = new SeededRandom(7);
const M = state.scale.sizeM;
const out: string[] = [];
const ok = (c: boolean): string => (c ? '成立' : '【不成立】');
const env = computeEnvClocks(state);
const pool = [...state.agents].sort((p, q) => p.id - q.id);
const [A, B, C, D] = pool;
if (!A || !B || !C || !D) throw new Error('個体が足りない（未検証）');
const cnt = (k: string): number => state.familyMeter.counts[k] ?? 0;

function prep(x: WorldAgent, sex: 'male' | 'female'): void {
  x.partnerId = null; x.energy = 80; x.satiety = 80; x.noise = 0; x.etherealness = 0; x.saltLevel = 0; x.wealth = 10;
  x.isRebel = false; x.job = null; x.task = null; x.hasWeapon = false; x.species = 'human'; x.independent = true; x.genesis = 'climbed';
  x.sex = sex; x.cooldown = 0; x.gestationTimer = 0; x.age = Math.floor(x.maxAge * 0.3); x.bondWith = []; x.contacts = []; x.expectations = [];
  x.knownMemories = {}; x.altMemories = {}; x.w = [0.2, 0.2, 0.2, 0.6]; x.scaleFactor = 1.6; x.partnerStrain = 0;
  x.vx = 0; x.vy = 0; x.spatial.mist = 0; x.spatial.seen.clear(); x.homeward = null; x.forage = null;
  (x.spatial as { trapped: unknown }).trapped = null;
}
function setup(dB: number, mist: number): void {
  prep(A, 'female'); prep(B, 'male'); prep(C, 'male'); prep(D, 'female');
  A.x = 0.4; A.y = 0.5; B.x = 0.4; B.y = 0.5 + dB / M; C.x = 0.9; C.y = 0.9; D.x = 0.1; D.y = 0.1;
  state.agents = [A, B, C, D] as typeof state.agents;
  state.agentGrid = null; state.threats = []; state.quests = [];
  if (state.space.running) state.space.field.mist.fill(mist);
  for (const x of [A, B, C, D]) x.spatial.mist = mist;
  beginReactions(state);
}
/**
 * 本人が相手について持つ推量（接触の記憶の guessW）を持たせる fixture（2026-12-21 判断24 の後始末）。
 * 判断24 以降、伴侶の摩擦は相手の本物の W ではなく本人の推量で読む（推量なしは W の項 0）。wGuessForceStructureCheck と同じ形で接触の記憶を直接置く
 */
const guessContact = (o: WorldAgent, g: [number, number, number, number]) => ({
  fromId: o.id, s: 0.5, pull: 0, push: 0, influence: 0, strength: 1, refreshed: state.tick, via: 'talk' as const, guessW: [...g] as [number, number, number, number],
});
const reachAB = (): number => Math.hypot(B.x - A.x, B.y - A.y) * M;

// E. 関係の蓄積
{
  setup(115, 0);
  const seen1 = perceivesPerson(state, A, B);
  applyAgentInteractionsAndMovement(A, { x: A.x, y: A.y }, env, state, rng);
  const e1 = A.bondWith.find((x) => x.id === B.id);
  out.push(`E1. 晴れ・人間同士 ${reachAB().toFixed(0)}m（伴侶形成の距離 136m の内・影響圏の内）・知覚できる=${seen1}：A の B への蓄積=${e1 ? e1.v.toFixed(3) : 'なし'}、最後に見た場所の記録=${e1 ? e1.seen === state.tick : false} ${ok(seen1 && !!e1 && e1.v > 0 && e1.seen === state.tick)}`);
  setup(115, 1);
  const seen2 = perceivesPerson(state, A, B);
  const before = cnt('居合わせ:蓄積:伴侶形成の蓄積（人間同士）:距離内だが知覚できず積まなかった');
  applyAgentInteractionsAndMovement(A, { x: A.x, y: A.y }, env, state, rng);
  const e2 = A.bondWith.find((x) => x.id === B.id);
  out.push(`E2. 濃い霧（mist=1）・同じ ${reachAB().toFixed(0)}m・知覚できる=${seen2}：A の B への蓄積=${e2 ? e2.v.toFixed(3) : 'なし'}（距離内でも知覚できなければ積まない。「知覚できず積まなかった」+${cnt('居合わせ:蓄積:伴侶形成の蓄積（人間同士）:距離内だが知覚できず積まなかった') - before}） ${ok(!seen2 && !e2)}`);
  // 伴侶の摩擦（そばにいる1Tick）
  setup(115, 1);
  A.partnerId = B.id; B.partnerId = A.id; A.w = [0.2, 0.2, 0.2, 0.9]; B.w = [-0.9, 0.2, 0.2, -0.9];
  A.contacts = [guessContact(B, [-0.9, 0.2, 0.2, -0.9])] as typeof A.contacts;
  applyAgentInteractionsAndMovement(A, { x: A.x, y: A.y }, env, state, rng);
  const strainFog = A.partnerStrain;
  setup(115, 0);
  A.partnerId = B.id; B.partnerId = A.id; A.w = [0.2, 0.2, 0.2, 0.9]; B.w = [-0.9, 0.2, 0.2, -0.9];
  A.contacts = [guessContact(B, [-0.9, 0.2, 0.2, -0.9])] as typeof A.contacts;
  applyAgentInteractionsAndMovement(A, { x: A.x, y: A.y }, env, state, rng);
  const strainClear = A.partnerStrain;
  out.push(`E3. 伴侶の摩擦（W4 の差の大きい伴侶・115m）：晴れ（知覚できる）で ${strainClear.toFixed(4)}、濃い霧（知覚できない）で ${strainFog.toFixed(4)}（A は B について W4 の差の大きい推量を持つ。知覚できたそばの1Tickだけ溜まる） ${ok(strainClear > 0 && strainFog === 0)}`);
}

// F. 知覚外の現在位置
{
  const see = infoDistance(state.scale, 'deedSee');
  setup(130, 0);
  const s1 = seenById(state, A, B.id, see);
  setup(130, 1);
  const s2 = seenById(state, A, B.id, see);
  out.push(`F1. seenById（見える距離 ${(see * M).toFixed(0)}m の内の ${reachAB().toFixed(0)}m）：晴れで見えた=${s1 === B}、濃い霧で見えた=${s2 !== null}（距離だけでは今の位置を返さない） ${ok(s1 === B && s2 === null)}`);
  setup(130, 1);
  const heldX = 0.4, heldY = 0.5 + 60 / M;
  A.bondWith = [{ id: B.id, v: 5, t: state.tick, x: heldX, y: heldY, seen: state.tick - 50 }];
  state.tick++;
  const att = attentionOf(state, A);
  state.tick--;
  out.push(`F2. 注意対象（蓄積の相手 B。霧で知覚できない・見える距離の内の 130m）：見えている=${att?.visible}、使う場所は保持している最後に見た場所=${att !== null && att.x === heldX && att.y === heldY}、B の今の位置=${att !== null && att.x === B.x && att.y === B.y} ${ok(att !== null && !att.visible && att.x === heldX && att.y === heldY)}`);
  setup(130, 0);
  A.bondWith = [{ id: B.id, v: 5, t: state.tick, x: heldX, y: heldY, seen: state.tick - 50 }];
  state.tick += 2;
  const att2 = attentionOf(state, A);
  state.tick -= 2;
  out.push(`F3. 同じで晴れ（知覚できる）：見えている=${att2?.visible}、使う場所は B の今の位置=${att2 !== null && att2.x === B.x && att2.y === B.y}（知覚した時の再会） ${ok(att2 !== null && att2.visible && att2.x === B.x && att2.y === B.y)}`);
}

// G. 期待・信頼
{
  setup(50, 0);
  D.x = 0.4; D.y = 0.5 + 2000 / M; // 遠くの当人
  noteInterpretation(state, B, A, D, 1, 1, []);
  const ea = A.expectations.some((e) => e.role === 'interpret' && e.holderId === B.id);
  const ed = D.expectations.some((e) => e.role === 'interpret' && e.holderId === B.id);
  out.push(`G1. 通訳の利用者：そばで知覚できた当人 A に予期=${ea}、2000m 先の当人 D に予期=${ed}（遠くから取り持たれた当人には積まない） ${ok(ea && !ed)}`);
  const see = infoDistance(state.scale, 'deedSee');
  setup(50, 0);
  C.x = 0.4; C.y = 0.5 - 130 / M; // 裁き手 B から 180m 先（見える距離の外）→ A(50m) だけ候補。D を 130m に
  D.x = 0.4 + 130 / M; D.y = 0.5 + 50 / M;
  const w1 = trialWitnesses(state, B, C, see).map((x) => x.id);
  setup(50, 1);
  D.x = 0.4 + 130 / M; D.y = 0.5 + 50 / M;
  const w2 = trialWitnesses(state, B, C, see).map((x) => x.id);
  out.push(`G2. 裁きの目撃者（裁き手 B。A は 50m、D は 130m）：晴れ=[${w1.join(',')}]、濃い霧=[${w2.join(',')}]（知覚できた人だけ。領域の住人かは見ない） ${ok(w1.includes(A.id) && w1.includes(D.id) && w2.includes(A.id) && !w2.includes(D.id))}`);
  // 噂の脅威の確かめ
  const runTrust = (mist: number): { ok: number; ng: number } => {
    setup(50, mist);
    // 2026-12-24 の地理の再構築で (0.4, 0.5) は脅威を目で見て取れる距離が 60m に足りないので、この項目は足りる (0.4, 0.6) で行う
    A.y = 0.6;
    state.threats = [{ id: 5, kind: 'salt_eel', x: 0.4, y: A.y + 60 / M, hp: 30, leaderId: null, fed: 0, retreating: false, bornTick: state.tick, homeY: 0.5 } as never];
    A.knownMemories.threat = { packet: { id: 9, topic: 'threat', subject: 5, x: A.x, y: A.y, detail: 'salt_eel', originTick: state.tick, originId: C.id, rootId: 9, corrupted: false }, fidelity: 1, heardTick: state.tick, via: 'talk', src: C.id, confidence: 1 } as never;
    const okK = '居合わせ:信頼:噂の脅威の確かめ:脅威を知覚できた（裏付け）';
    const ngK = '居合わせ:信頼:噂の脅威の確かめ:脅威を知覚できなかった（外れ）';
    const o0 = cnt(okK), n0 = cnt(ngK);
    const t0 = state.tick;
    while ((state.tick + A.id) % 4 !== 0) state.tick++;
    processTrustChecks(state);
    state.tick = t0;
    return { ok: cnt(okK) - o0, ng: cnt(ngK) - n0 };
  };
  const tc = runTrust(0);
  const heard = threatSense(state, A, state.threats[0], 60 / M).by;
  const tf = runTrust(1);
  out.push(`G3. 噂の脅威（60m 先にいる）の確かめ：晴れで裏付け ${tc.ok}・外れ ${tc.ng}、濃い霧で裏付け ${tf.ok}・外れ ${tf.ng}（晴れの知覚の経路=${heard}。見えない脅威の今の位置では裏付けない） ${ok(tc.ok === 1 && tf.ok === 0 && tf.ng === 1)}`);
}

// H. 同行
{
  const k = '同行:伴侶の接近維持:人間:箱の内だが知覚できず引かなかった（旧なら現在位置へ引いていた）';
  // 相互作用は歩みの決めごとを置くだけ。引く力と「知覚中で引いた」の計数は動作の移動（拍の Tick の moveAgent）が行う
  const holdOnce = (mist: number): { movedM: number } => {
    setup(115, mist);
    A.partnerId = B.id; B.partnerId = A.id;
    const y0 = A.y;
    applyAgentInteractionsAndMovement(A, { x: A.x, y: A.y }, env, state, rng);
    moveAgent(A, state, 1 / ticksPerBeat(state), true);
    return { movedM: (A.y - y0) * M };
  };
  const n0 = cnt(k);
  const fog = holdOnce(1);
  const fogN = cnt(k) - n0;
  const p0 = cnt('同行:伴侶の接近維持:人間:知覚中で引いた');
  const clear = holdOnce(0);
  const clearN = cnt('同行:伴侶の接近維持:人間:知覚中で引いた') - p0;
  out.push(`H1. 伴侶の接近維持（115m）：濃い霧で「知覚できず引かなかった」+${fogN}（伴侶の方への移動 ${fog.movedM.toFixed(3)}m）、晴れで「知覚中で引いた」+${clearN}（移動 ${clear.movedM.toFixed(3)}m） ${ok(fogN === 1 && clearN === 1 && fog.movedM === 0 && clear.movedM > 0)}`);
  // 隊商
  const mk = (dy: number): Caravan => ({ id: 77, fromId: 0, toId: 1, fromName: '', toName: '', x: 0.4, y: 0.5 + dy / M, cargo: {}, leaderId: null, escortIds: [A.id], departedTick: state.tick, attacks: 0, lost: 0 });
  setup(1, 0);
  A.task = { kind: 'caravan', refId: 77, x: 0.4, y: 0.5, until: state.tick + 400, intent: '' };
  const c1 = mk(100);
  followCaravan(state, A, c1);
  const h2 = A.task.x === c1.x && A.task.y === c1.y;
  setup(1, 1);
  A.task = { kind: 'caravan', refId: 77, x: 0.4, y: 0.45, until: state.tick + 400, intent: '' };
  const c2 = mk(300);
  const ax = A.x, ay = A.y;
  followCaravan(state, A, c2);
  const h3 = A.task.x === 0.4 && A.task.y === 0.45;
  setup(1, 1);
  A.task = { kind: 'caravan', refId: 77, x: 0.4, y: 0.5, until: state.tick + 400, intent: '' };
  const absK = '同行:隊商:護衛（守りの契約）:到着時不在（保持している場所に着いたが隊商が見えない。追尾しない）';
  const a0 = cnt(absK);
  followCaravan(state, A, mk(300));
  const h4 = A.task.x === 0.4 && A.task.y === 0.5 && cnt(absK) - a0 === 1;
  out.push(`H2. 隊商の護衛：晴れ・100m 先の隊商（知覚できる）→行き先は隊商の位置=${h2} ${ok(h2)}`);
  out.push(`H3. 濃い霧・300m 先の隊商（知覚できない）→行き先は保持している場所のまま=${h3}、本人の座標は不変=${A.x === ax && A.y === ay} ${ok(h3 && A.x === ax && A.y === ay)}`);
  out.push(`H4. 保持している場所に着いている・隊商は知覚できない→行き先は変えず（追尾しない）、「到着時不在」+1=${h4} ${ok(h4)}`);
}

// I. 配線
{
  const files = ['src/engine/CaravanCompany.ts', 'src/engine/CopresenceMeter.ts', 'src/engine/Attention.ts', 'src/engine/MateBonds.ts', 'src/engine/InstitutionExpectation.ts', 'src/engine/InterpreterSense.ts'];
  // 個体の座標への書き込み（t＝務めの行き先、e＝本人の記憶の項目、c＝隊商そのものは別に数える）
  const re = /\b(?!(?:c|t|e)\.)\w+\.(x|y)\s*(\+=|-=|\*=|=(?!=))/g;
  const other = /\b(t|e)\.(x|y)\s*=(?!=)/;
  const hits: string[] = [];
  const memo: string[] = [];
  const scan = (f: string, lines: string[], off = 0): void => {
    lines.forEach((line, i) => {
      const code = line.replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, '');
      if (/^\s*\*/.test(line)) return;
      if (re.test(code)) hits.push(`${f}:${i + 1 + off}: ${line.trim()}`);
      else if (other.test(code)) memo.push(`${f}:${i + 1 + off}: ${line.trim()}`);
      re.lastIndex = 0;
    });
  };
  for (const f of files) scan(f, readFileSync(f, 'utf8').split('\n'));
  // 隊商の移動（moveCaravans）：書いてよいのは隊商そのもの（c.x・c.y）だけ。隊の者の座標は書かない
  const soc = readFileSync('src/engine/SocietySystem.ts', 'utf8').split('\n');
  const s0 = soc.findIndex((l) => l.startsWith('function moveCaravans'));
  const s1 = soc.findIndex((l, i) => i > s0 && l.startsWith('}'));
  scan('src/engine/SocietySystem.ts(moveCaravans)', soc.slice(s0, s1 + 1), s0);
  const taskWrites = soc.filter((l) => /task!?\.(x|y)\s*=(?!=)/.test(l.replace(/\/\/.*$/, ''))).length;
  out.push(`I1. 今回の経路（${files.length} ファイル＋moveCaravans）の個体の座標への直接の書き込み ${hits.length} 件${hits.length ? '：' + hits.join(' / ') : ''}（隊商そのものの c.x・c.y は除く）。座標ではない書き込み（本人の記憶の場所・務めの行き先）${memo.length} 件：${memo.join(' / ')}。SocietySystem.ts で務めの行き先（task.x・task.y）を直接書く行 ${taskWrites} 件（隊商の追随は CaravanCompany の知覚中の分岐だけ） ${ok(hits.length === 0)}`);
}

console.log('# 居合わせの関係記憶と同行・護送の構造確認（強制した状態。実走の事例ではない）');
for (const l of out) console.log(l);
if (out.some((l) => l.includes('【不成立】'))) process.exitCode = 1;
