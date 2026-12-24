/**
 * 声の手がかり「ふだんの語り・呼びかけの声を聞いた → 推量の w2 ≥ 0.3」（2026-12-21 ユーザー判断。報告 3d62637 の質問への決定）の構造確認。
 * **実走の事例ではない**（状態・位置・言葉の習熟・記憶・Tick を強制する）。V1〜V6 は実際の InformationPropagation.utter を通す。
 * 使い方: npx tsx scripts/emergence/voiceCueStructureCheck.ts
 *  V1. 海の民 A が共鳴で鉱脈（vein）を語り、そばの海の民 B（言葉が通じる・器に A・推量 w2=−0.6）が聞く：w2 は 0.3 へ 1/3 寄る（−0.3）
 *  V2. 言葉の通じない山の民 B（習熟0・仲介者なし）でも、声が届けば w2 は 0.3 へ 1/3 寄る（理解は問わない）。届いたが取れなかった（garbled）こと
 *  V3. 声の届かない遠さ（200m）の B：推量は動かない
 *  V4. 緊急の話題（sos・threat）は声でも手話でも推量の w2 が動かない。手話（finger_sign）の vein・recipe・event は、見る側が話し手を知覚していれば
 *      w2 が 0.3 へ 1/3 寄り（2026-12-22 ユーザー判断。コミット f039a27 の WInference.seeSign。声の手がかり voiceCue は手話では null のまま）、知覚していなければ動かない
 *  V5. 推量の w2 が既に 0.5：動かない／−0.9 から 60 回聞いても 0.3 を越えない
 *  V6. 話し手 A・聞き手 B の実際の W は utter の前後で変わらない。推量の w2 以外の成分も（この話題では）動かない
 *  V7. 知覚していない（hearVoice に perceived=偽）・器に話し手がいない：推量は動かず、器も作られない
 *  V8. 既存の手がかり（speechCue・deedCue・digDeedCue・recordCue・moveGuess）の本文と定数が基準 3d62637 と同じ
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw } from 'node:fs';
// @ts-ignore 同上
import { execSync as execSyncRaw } from 'node:child_process';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
const execSync = execSyncRaw as (c: string, o: { encoding: string }) => string;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { computeEnvClocks } from '../../src/models/WorldState';
import { newPacket, utter } from '../../src/engine/InformationPropagation';
import { hearVoice, seeSign, signCue, voiceCue, SIGN_W2, VOICE_W2 } from '../../src/engine/WInference';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import type { WorldAgent } from '../../src/models/WorldAgent';
import type { ContactMemory } from '../../src/models/RelationTypes';
import type { CommChannel, InfoTopic } from '../../src/models/InformationTypes';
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
const near = (x: number, y: number): boolean => Math.abs(x - y) < 1e-9;
const all = [...state.agents].sort((p, q) => p.id - q.id);
const [A, B] = all;
if (!A || !B) throw new Error('個体が足りない（未検証）');
const lostBefore = (): number => state.languages.talkLost;

function prep(x: WorldAgent, species: 'highlander' | 'abyssal'): void {
  x.partnerId = null; x.energy = 80; x.satiety = 80; x.noise = 0; x.etherealness = 0; x.saltLevel = 0;
  x.species = species; x.genesis = species === 'highlander' ? 'conscious' : 'climbed'; x.formerHuman = false;
  x.age = Math.floor(x.maxAge * 0.3); x.contacts = []; x.seenPending = []; x.bondWith = [];
  x.spatial.mist = 0; x.spatial.seen.clear(); x.knownMemories = {} as typeof x.knownMemories;
  (x.spatial as { trapped: unknown }).trapped = null;
}
const mem = (fromId: number, guessW?: [number, number, number, number]): ContactMemory => ({ fromId, s: 0.5, pull: 0, push: 0, influence: 0, strength: 3, refreshed: state.tick, via: 'talk', ...(guessW ? { guessW } : {}) });
function reset(bSpecies: 'highlander' | 'abyssal' = 'abyssal', dM = 5): void {
  prep(A, 'abyssal');
  prep(B, bSpecies);
  state.agents = [A, B] as typeof state.agents;
  state.agentGrid = null; state.threats = []; state.quests = [];
  if (state.space.running) state.space.field.mist.fill(0);
  A.x = 0.4; A.y = 0.5; B.x = 0.4; B.y = 0.5 + dM / M;
  A.w = [0.1, 0.2, -0.4, 0.1];
  B.w = [0.0, 0.0, -0.2, 0.0];
  if (bSpecies === 'highlander') B.langSkill = B.langSkill.map(() => 0);
}
function speak(topic: InfoTopic, channel: CommChannel = 'resonance'): WorldAgent[] {
  state.tick++;
  const p = newPacket(state, topic, topic === 'vein' ? 1 : 0, A.x, A.y, topic === 'recipe' ? 'tool' : 'x', A.id);
  return utter(state, computeEnvClocks(state), A, p, 1, channel);
}
const gBA = (): number[] | null => B.contacts.find((x) => x.fromId === A.id)?.guessW ?? null;
const fmt = (g: number[] | null): string => JSON.stringify(g?.map((v) => +v.toFixed(4)) ?? null);

// V1
reset();
B.contacts = [mem(A.id, [0, -0.6, 0, 0])];
const u1 = speak('vein');
const g1 = gBA();
out.push(`V1. 海の民→海の民・vein・共鳴（聞き取れた=${u1.includes(B)}）：推量 [0,-0.6,0,0]→${fmt(g1)}（w2 期待 ${(-0.6 + 0.9 / 3).toFixed(4)}） ${ok(u1.includes(B) && !!g1 && near(g1[1], -0.6 + 0.9 / 3))}`);

// V2
reset('highlander');
B.contacts = [mem(A.id, [0, -0.6, 0, 0])];
const lost0 = lostBefore();
const u2 = speak('vein');
const g2 = gBA();
const lost2 = lostBefore() - lost0;
out.push(`V2. 海の民→言葉の通じない山の民（習熟0・仲介者なし）・vein：聞き取れた=${u2.includes(B)}、声は届いたが言葉で取れなかった（talkLost の増え）=${lost2}、推量→${fmt(g2)}（w2 期待 ${(-0.6 + 0.9 / 3).toFixed(4)}） ${ok(!u2.includes(B) && lost2 === 1 && !!g2 && near(g2[1], -0.6 + 0.9 / 3))}`);

// V3
reset('abyssal', 200);
B.contacts = [mem(A.id, [0, -0.6, 0, 0])];
const u3 = speak('event');
const g3 = gBA();
out.push(`V3. 200m 先の B・event：聞き取れた=${u3.includes(B)}、推量→${fmt(g3)}（動かない） ${ok(!u3.includes(B) && !!g3 && g3[1] === -0.6)}`);

// V4
const emergencySigns = (): number => state.familyMeter.counts['W推量:見た行い:手話が届いたが手がかりにしない:緊急の話題'] ?? 0;
const v4: string[] = [];
let v4ok = true;
const v4cases: [InfoTopic, CommChannel, 'highlander' | 'abyssal'][] = [
  ['sos', 'resonance', 'abyssal'], ['threat', 'resonance', 'abyssal'], ['sos', 'finger_sign', 'highlander'], ['threat', 'finger_sign', 'highlander'],
];
for (const [topic, channel, sp] of v4cases) {
  reset();
  prep(A, sp);
  B.contacts = [mem(A.id, [0, -0.6, 0, 0])];
  const skip0 = emergencySigns();
  const u = speak(topic, channel);
  const g = gBA()!;
  // 届いたことの確かめ：声は聞き取れた相手の一覧、手話は「緊急の話題の手話が届いた」の測定の件数（手話は言葉で取れなくても届く）
  const reached = channel === 'finger_sign' ? emergencySigns() - skip0 === 1 : u.includes(B);
  v4ok = v4ok && reached && g[1] === -0.6 && voiceCue(topic, channel) === null && signCue(topic, channel) === null;
  v4.push(`${topic}/${channel}：届いた=${reached}・w2=${g[1]}`);
}
out.push(`V4. 緊急の話題（声・手話）：${v4.join('、')}（届いても w2 は動かない・voiceCue も signCue も null） ${ok(v4ok)}`);
// 手話：知覚していれば w2 が寄る
const v4s: string[] = [];
let v4sok = true;
const toward = -0.6 + (SIGN_W2 + 0.6) / 3;
for (const topic of ['vein', 'recipe', 'event'] as InfoTopic[]) {
  reset();
  prep(A, 'highlander');
  B.contacts = [mem(A.id, [0, -0.6, 0, 0])];
  const sees = perceivesPerson(state, B, A);
  const u = speak(topic, 'finger_sign');
  const g = gBA()!;
  v4sok = v4sok && sees && near(g[1], toward) && voiceCue(topic, 'finger_sign') === null;
  v4s.push(`${topic}：言葉で取れた=${u.includes(B)}・知覚=${sees}・w2=${+g[1].toFixed(4)}`);
}
out.push(`V4. 手話を知覚して見た：${v4s.join('、')}（w2 期待 ${toward.toFixed(4)}・voiceCue=null） ${ok(v4sok)}`);
// 対照：同じ置き方で、見えていない（perceived=偽）なら動かず、見えている（perceived=真）なら同じ呼び出しで動く
const signDirect = (seen: boolean): number => {
  reset();
  prep(A, 'highlander');
  B.contacts = [mem(A.id, [0, -0.6, 0, 0])];
  seeSign(state, B, A, 'vein', 'finger_sign', () => seen);
  return gBA()![1];
};
const unseen = signDirect(false);
const seen = signDirect(true);
out.push(`V4. 手話の対照：見えていない（perceived=偽）w2=${unseen}（動かない）／見えている（perceived=真）w2=${+seen.toFixed(4)} ${ok(unseen === -0.6 && near(seen, toward))}`);

// V5
reset();
B.contacts = [mem(A.id, [0, 0.5, 0, 0])];
speak('recipe');
const g5a = gBA()!;
reset();
B.contacts = [mem(A.id, [0, -0.9, 0, 0])];
let maxW2 = -1;
for (let i = 0; i < 60; i++) {
  speak(i % 2 ? 'event' : 'recipe');
  maxW2 = Math.max(maxW2, gBA()![1]);
}
out.push(`V5. 推量の w2=0.5 で声を聞いた：w2=${g5a[1]}（動かない）／w2=−0.9 から 60 回聞いた：最大 ${maxW2.toFixed(6)}（0.3 を越えない） ${ok(g5a[1] === 0.5 && maxW2 <= VOICE_W2 + 1e-12 && maxW2 > 0.29)}`);

// V6
reset('highlander');
B.contacts = [mem(A.id, [0.11, -0.6, -0.2, 0.33])];
const aw = [...A.w];
const bw = [...B.w];
speak('event');
const g6 = gBA()!;
out.push(`V6. utter の前後：A の W ${JSON.stringify(aw)}→${JSON.stringify(A.w)}、B の W ${JSON.stringify(bw)}→${JSON.stringify(B.w)}、推量→${fmt(g6)}（w2 だけ動く） ${ok(A.w.every((v, i) => v === aw[i]) && B.w.every((v, i) => v === bw[i]) && g6[0] === 0.11 && g6[2] === -0.2 && g6[3] === 0.33 && near(g6[1], -0.6 + 0.9 / 3))}`);

// V7
reset();
B.contacts = [mem(A.id, [0, -0.6, 0, 0])];
hearVoice(state, B, A, 'vein', 'resonance', () => false);
const g7a = gBA()!;
reset('highlander');
B.contacts = [];
speak('vein');
const n7 = B.contacts.length;
out.push(`V7. 知覚していない（perceived=偽）：w2=${g7a[1]}（動かない）／器に A がいない言葉の通じない B が声を聞いた：B の器の数=${n7}（作られない） ${ok(g7a[1] === -0.6 && n7 === 0)}`);

// V8
{
  const cur = readFileSync('src/engine/WInference.ts', 'utf8');
  const base = execSync('git show 3d62637:src/engine/WInference.ts', { encoding: 'utf8' });
  const body = (src: string, head: string): string => {
    const i = src.indexOf(head);
    return i < 0 ? '' : src.slice(i, src.indexOf('\n}\n', i) + 2);
  };
  const heads = ['export function speechCue(', 'export function deedCue(', 'export function digDeedCue(', 'export function recordCue(', 'export function moveGuess(', 'export function seeDeed('];
  const same = heads.map((h) => body(cur, h) !== '' && body(cur, h) === body(base, h));
  const consts = ['const SILENT_W2 = -0.3;', 'const HOARD_W3 = 0.3;', 'const BANKER_W3 = 0.65;', 'const MERCENARY_W1 = 0.45;', 'export const DIG_DEED_W3 = 0.3;'].map((x) => cur.includes(x));
  out.push(`V8. 本文が基準 3d62637 と同じ（speechCue・deedCue・digDeedCue・recordCue・moveGuess・seeDeed）=${JSON.stringify(same)}、定数=${JSON.stringify(consts)} ${ok(same.every(Boolean) && consts.every(Boolean))}`);
}

console.log(out.join('\n'));
console.log(fails === 0 ? 'すべて成立' : `不成立 ${fails} 件`);
if (fails) process.exitCode = 1;
