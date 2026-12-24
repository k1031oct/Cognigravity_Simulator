/**
 * 言動から W を推し量る仕組み（2026-12-20。設計判断項目4）の構造確認。**実走の事例ではない**（状態・位置・霧・W・推量を強制する）。
 * 実際の utter（InformationPropagation）・noteContact（Relations）・applyAgentInteractionsAndMovement（AgentInteraction）を通す。
 * 使い方: npx tsx scripts/emergence/wInferenceStructureCheck.ts
 *  W0. 配線：会話・接触・伝播の判断に、話し手・仲介者・送り手の本物の W を渡す行がない（ソースの文字列）
 *  W1. 知覚していない相手の推量は動かない（noteContact に perceived=偽／濃い霧の伝播で受け手が送り手を知覚しない）
 *  W2. 聞き取れた語りでだけ推量が動き、一度では本物の W と一致しない（聞き取れない距離の語りでは動かない）
 *  W3. 判断（確信・接触・伝播）は本物の W ではなく推量を読む（推量を同じにして本物の W だけ変えると結果が同じ。推量を変えると結果が変わる）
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
import { newPacket, utter } from '../../src/engine/InformationPropagation';
import { noteContact } from '../../src/engine/Relations';
import { speechCue } from '../../src/engine/WInference';
import { SeededRandom } from '../../src/utils/prng';
import type { WorldAgent } from '../../src/models/WorldAgent';
import type { CognitionVector } from '../../src/models/types';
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
const pool = [...state.agents].filter((x) => x.species === 'human').sort((p, q) => p.id - q.id);
const all = [...state.agents].sort((p, q) => p.id - q.id);
const [A, B] = pool.length >= 2 ? pool : all;
if (!A || !B) throw new Error('個体が足りない（未検証）');
const fmt = (v: readonly number[] | undefined): string => (v ? `[${v.map((x) => x.toFixed(4)).join(', ')}]` : 'なし');

function prep(x: WorldAgent, w: CognitionVector): void {
  x.partnerId = null; x.energy = 80; x.satiety = 80; x.noise = 0; x.etherealness = 0; x.saltLevel = 0; x.wealth = 10;
  x.isRebel = false; x.job = null; x.task = null; x.hasWeapon = false; x.species = 'human'; x.independent = true; x.isMute = false;
  x.formerHuman = false; x.awareOf = null; x.sex = x === A ? 'female' : 'male'; x.cooldown = 0; x.gestationTimer = 0;
  x.age = Math.floor(x.maxAge * 0.3); x.bondWith = []; x.contacts = []; x.expectations = []; x.ownWants = [];
  x.knownMemories = {}; x.altMemories = {}; x.w = [...w] as CognitionVector; x.scaleFactor = 1; x.partnerStrain = 0;
  x.vx = 0; x.vy = 0; x.spatial.mist = 0; x.spatial.seen.clear(); x.homeward = null; x.forage = null;
  (x.spatial as { trapped: unknown }).trapped = null;
}
function setup(dB: number, mist: number, wa: CognitionVector, wb: CognitionVector): void {
  prep(A, wa);
  prep(B, wb);
  A.x = 0.4; A.y = 0.5; B.x = 0.4; B.y = 0.5 + dB / M;
  state.agents = [A, B] as typeof state.agents;
  state.agentGrid = null; state.threats = []; state.quests = [];
  if (state.space.running) state.space.field.mist.fill(mist);
  for (const x of [A, B]) x.spatial.mist = mist;
  beginReactions(state);
}
const contactOf = (x: WorldAgent, o: WorldAgent) => x.contacts.find((c) => c.fromId === o.id);
const speak = (topic: 'vein' | 'threat'): void => {
  const env = computeEnvClocks(state);
  const p = newPacket(state, topic, 0, A.x, A.y, topic === 'vein' ? '潮珀鉱脈' : 'x', A.id);
  utter(state, env, A, p, 1, 'voice');
};

// W0. 配線
{
  const ip = readFileSync('src/engine/InformationPropagation.ts', 'utf8');
  const rel = readFileSync('src/engine/Relations.ts', 'utf8');
  const st = readFileSync('src/engine/SpeakerTrust.ts', 'utf8');
  const ai = readFileSync('src/models/AgentInteraction.ts', 'utf8');
  const ipDirect = /noteContact\([^)]*(speaker|viaMediator)\.w\b/.test(ip) || /speakerW/.test(ip);
  out.push(`W0a. InformationPropagation.ts：noteContact・HeardFrom に話し手・仲介者の .w を渡す行=${ipDirect} ${ok(!ipDirect)}`);
  const relSender = /senderW/.test(rel);
  out.push(`W0b. Relations.noteContact に送り手の W の引数（senderW）=${relSender}（S・引力斥力・重み・寄りは c.guessW から） ${ok(!relSender && /calcAffinity\(listener\.w, g\)/.test(rel))}`);
  const stDirect = /speakerW/.test(st);
  out.push(`W0c. SpeakerTrust.initialConfidence の W の項：speakerW の参照=${stDirect}、guessW から=${/wForce\(a\.w, from\.guessW\)/.test(st)} ${ok(!stDirect && /wForce\(a\.w, from\.guessW\)/.test(st))}`);
  const aiDirect = /\(agent\.w\[k\] - other\.w\[k\]\)/.test(ai) || /asymmetricInfluence\(other\.w, agent\.w\)/.test(ai);
  const bm = readFileSync('src/engine/BeliefMissions.ts', 'utf8');
  const bmDirect = /wForce\(target\.w, a\.w\)/.test(bm) || /\(a\.w\[i\] - target\.w\[i\]\)/.test(bm);
  out.push(`W0e. BeliefMissions の説法：聞く側の引力・W の寄る先に説く人の本物の W（a.w）=${bmDirect} ${ok(!bmDirect && /wForce\(target\.w, g\)/.test(bm))}`);
  out.push(`W0d. AgentInteraction の W の伝播：寄せる先・重みに送り手の本物の W（agent.w）=${aiDirect} ${ok(!aiDirect && /\(g\[k\] - other\.w\[k\]\)/.test(ai))}`);
}

const WL: CognitionVector = [0, -0.6, 0.5, 0];
const WS: CognitionVector = [0.1, 0.5, 0.9, 0.2];

// W1. 知覚していない相手の推量は動かない
{
  setup(5, 0, WS, WL);
  noteContact(state, B, A.id, speechCue('vein', 'voice'), 'talk', true, 1, false);
  const c = contactOf(B, A);
  out.push(`W1a. noteContact（手がかりあり・perceived=偽）：B の A への接触の記憶=${!!c}、推量=${fmt(c?.guessW)}、重み=${c?.influence} ${ok(!!c && !c.guessW && c.influence === 0)}`);
  // 伝播：濃い霧で B が A を知覚しない。推量 G を持たせておく
  setup(115, 1, WS, WL);
  A.job = 'mercenary';
  B.contacts = [{ fromId: A.id, s: 0.5, pull: 0, push: 0, influence: 0, strength: 1, refreshed: state.tick, via: 'talk', guessW: [0.3, 0.3, 0.3, 0.3] }];
  const seen = perceivesPerson(state, B, A);
  const before = [...B.w];
  const cnt = (): number => Object.entries(state.familyMeter.counts).filter(([k]) => k.endsWith('12 Wの伝播:影響圏の内だが受け手が送り手を知覚していない（寄せない。Tick×組）')).reduce((s2, [, v]) => s2 + v, 0);
  const c0 = cnt();
  applyAgentInteractionsAndMovement(A, { x: A.x, y: A.y }, computeEnvClocks(state), state, rng);
  const inside = cnt() - c0;
  const g = contactOf(B, A)?.guessW;
  out.push(`W1b. 伝播・濃い霧・115m（B が A を知覚できる=${seen}。A は mercenary＝見た行いの手がかりあり。影響圏の内で知覚していない組として数えられた=${inside}）：B の推量=${fmt(g)}（[0.3,0.3,0.3,0.3] から）、B の W=${fmt(B.w)}（${fmt(before)} から） ${ok(!seen && inside === 1 && !!g && g.every((x) => x === 0.3) && B.w.every((x, i) => x === before[i]))}`);
}

// W2. 聞き取れた語りでだけ推量が動き、本物の W と一致しない
{
  setup(5, 0, WS, WL);
  speak('vein');
  const c = contactOf(B, A);
  const g = c?.guessW;
  const equal = !!g && g.every((x, i) => Math.abs(x - A.w[i]) < 1e-9);
  out.push(`W2a. 晴れ・5m・同じ言葉で A が鉱脈を語る（B が A を知覚=${perceivesPerson(state, B, A)}）：B の推量=${fmt(g)}、A の本物の W=${fmt(A.w)}、B 自身の W=${fmt(WL)}、一致=${equal} ${ok(!!g && !equal && g.some((x, i) => x !== WL[i]))}`);
  // 繰り返し聞く
  for (let i = 0; i < 20; i++) speak('vein');
  const g20 = contactOf(B, A)?.guessW;
  const eq20 = !!g20 && g20.every((x, i) => Math.abs(x - A.w[i]) < 1e-9);
  out.push(`W2b. 同じ語りをさらに20回：B の推量=${fmt(g20)}、本物の W と一致=${eq20}（語りから読めるのは w2>−0.3・w3≦max(0.3,w2) の範囲だけ） ${ok(!eq20)}`);
  // 聞き取れない距離
  setup(400, 0, WS, WL);
  speak('vein');
  out.push(`W2c. 400m 離れて語る（声の届く範囲の外）：B の接触の記憶=${!!contactOf(B, A)}、推量=${fmt(contactOf(B, A)?.guessW)} ${ok(!contactOf(B, A)?.guessW)}`);
  // 緊急の話題（手がかりなし）
  setup(5, 0, WS, WL);
  speak('threat');
  const ct = contactOf(B, A);
  out.push(`W2d. 脅威の警告（誰でも語る話題。手がかりなし）：B の接触の記憶=${!!ct}、推量=${fmt(ct?.guessW)}、重み=${ct?.influence} ${ok(!ct?.guessW && (!ct || ct.influence === 0))}`);
}

// W3. 判断は推量を読む
{
  const G: CognitionVector = [0.4, -0.2, 0.1, 0.6];
  const run = (wA: CognitionVector, guess: CognitionVector) => {
    setup(5, 0, wA, WL);
    B.contacts = [{ fromId: A.id, s: 0.5, pull: 0, push: 0, influence: 0, strength: 1, refreshed: state.tick, via: 'talk', guessW: [...guess] as CognitionVector }];
    speak('threat'); // 手がかりなしの話題：推量は動かず、判断だけが推量を読む
    const c = contactOf(B, A)!;
    return { conf: B.knownMemories.threat?.confidence, infl: c.influence, pull: c.pull, push: c.push, w: [...B.w] };
  };
  const r1 = run([0.9, 0.5, -0.9, 0.9], G);
  const r2 = run([-0.9, 0.5, 0.9, -0.9], G);
  const r3 = run([0.9, 0.5, -0.9, 0.9], [-0.8, 0.8, 0.9, -0.8]);
  const same = r1.conf === r2.conf && r1.infl === r2.infl && r1.pull === r2.pull && r1.push === r2.push && r1.w.every((x, i) => x === r2.w[i]);
  const diff = r1.conf !== r3.conf || r1.infl !== r3.infl || r1.w.some((x, i) => x !== r3.w[i]);
  out.push(`W3a. 会話（確信・接触）：推量を同じにして A の本物の W だけ変えた → 確信 ${r1.conf?.toFixed(4)}/${r2.conf?.toFixed(4)}、重み ${r1.infl.toFixed(4)}/${r2.infl.toFixed(4)}、引力 ${(r1.pull ?? 0).toFixed(4)}/${(r2.pull ?? 0).toFixed(4)}、B の W ${fmt(r1.w)}/${fmt(r2.w)}：同じ=${same} ${ok(same)}`);
  out.push(`W3b. 会話：本物の W を同じにして推量を変えた → 確信 ${r1.conf?.toFixed(4)}/${r3.conf?.toFixed(4)}、重み ${r1.infl.toFixed(4)}/${r3.infl.toFixed(4)}：変わった=${diff} ${ok(diff)}`);
  // 推量なし
  setup(5, 0, [0.9, 0.5, -0.9, 0.9], WL);
  speak('threat');
  const cn = contactOf(B, A);
  out.push(`W3c. 会話・推量なし（手がかりなしの話題）：確信=${B.knownMemories.threat?.confidence?.toFixed(4)}、重み=${cn?.influence}、B の W=${fmt(B.w)}（${fmt(WL)} のまま） ${ok(!!cn && cn.influence === 0 && B.w.every((x, i) => x === WL[i]))}`);

  // 伝播
  const prop = (wA: CognitionVector, guess: CognitionVector | null) => {
    setup(20, 0, wA, WL);
    if (guess) B.contacts = [{ fromId: A.id, s: 0.5, pull: 0, push: 0, influence: 0, strength: 1, refreshed: state.tick, via: 'talk', guessW: [...guess] as CognitionVector }];
    const seen = perceivesPerson(state, B, A);
    applyAgentInteractionsAndMovement(A, { x: A.x, y: A.y }, computeEnvClocks(state), state, rng);
    return { seen, w: [...B.w] };
  };
  const p1 = prop([0.9, 0.5, -0.9, 0.9], G);
  const p2 = prop([-0.9, -0.5, 0.9, -0.9], G);
  const p3 = prop([0.9, 0.5, -0.9, 0.9], [-0.8, 0.8, 0.9, -0.8]);
  const p4 = prop([0.9, 0.5, -0.9, 0.9], null);
  const pSame = p1.w.every((x, i) => x === p2.w[i]);
  const pDiff = p1.w.some((x, i) => x !== p3.w[i]);
  const moved = p1.w.some((x, i) => x !== WL[i]);
  out.push(`W3d. 伝播（B が A を知覚=${p1.seen}）：推量を同じにして A の本物の W だけ変えた → B の W ${fmt(p1.w)}/${fmt(p2.w)}：同じ=${pSame}、寄った=${moved} ${ok(p1.seen && pSame && moved)}`);
  out.push(`W3e. 伝播：本物の W を同じにして推量を変えた → B の W ${fmt(p1.w)}/${fmt(p3.w)}：変わった=${pDiff} ${ok(pDiff)}`);
  out.push(`W3f. 伝播・推量なし（B が A を知覚=${p4.seen}）：B の W=${fmt(p4.w)}（${fmt(WL)} のまま=${p4.w.every((x, i) => x === WL[i])}） ${ok(p4.seen && p4.w.every((x, i) => x === WL[i]))}`);
}

console.log(out.join('\n'));
console.log(`不成立：${fails}`);
if (fails > 0) process.exitCode = 1;
