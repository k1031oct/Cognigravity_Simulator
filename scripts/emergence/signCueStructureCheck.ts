/**
 * 手話の手がかり「相手の手話の使用を知覚した → 見た側の推量の w2 ≥ 0.3（見た行い）」（2026-12-22 ユーザー判断。報告 e954596 の内訳への決定）の構造確認。
 * **実走の事例ではない**（状態・位置・言葉の習熟・記憶・Tick を強制する）。S1・S3〜S7 は実際の InformationPropagation.utter を通す。
 * 使い方: npx tsx scripts/emergence/signCueStructureCheck.ts
 *  S1. 山の民 A が手話で出来事（event）を語り、そばの海の民 B（器に A・推量 w2=−0.6）が見る：w2 は 0.3 へ 1/3 寄る（−0.3）。言葉で取れたかは問わない
 *  S2. 知覚していない（seeSign に perceived=偽）：推量は動かない
 *  S3. 器に話し手がいない：推量は動かず、器も作られない／届かない遠さ（200m）：動かない
 *  S4. 緊急の話題（threat・sos）の手話：推量は動かない（signCue=null）
 *  S5. 推量の w2 が既に 0.5：動かない／−0.9 から 60 回見ても 0.3 を越えない
 *  S6. 話し手 A・見る側 B の実際の W は utter の前後で変わらない。推量の w2 以外の成分も（この話題では）動かない
 *  S7. 手話でない様式（共鳴）：seeSign は何もしない（signCue=null）。声の手がかりは従来どおり（w2 → −0.3）。手話の発話で voiceCue は null のまま
 *  S8. 既存の手がかり（speechCue・voiceCue・hearVoice・deedCue・digDeedCue・recordCue・moveGuess・seeDeed）の本文と定数が基準 e954596 と同じ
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
import { seeSign, signCue, voiceCue, SIGN_W2 } from '../../src/engine/WInference';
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
const counts = (): Record<string, number> => state.familyMeter.counts as Record<string, number>;
const cnt = (k: string): number => counts()['W推量:' + k] ?? 0;

function prep(x: WorldAgent, species: 'highlander' | 'abyssal'): void {
  x.partnerId = null; x.energy = 80; x.satiety = 80; x.noise = 0; x.etherealness = 0; x.saltLevel = 0;
  x.species = species; x.genesis = species === 'highlander' ? 'conscious' : 'climbed'; x.formerHuman = false;
  x.age = Math.floor(x.maxAge * 0.3); x.contacts = []; x.seenPending = []; x.bondWith = [];
  x.spatial.mist = 0; x.spatial.seen.clear(); x.knownMemories = {} as typeof x.knownMemories;
  (x.spatial as { trapped: unknown }).trapped = null;
}
const mem = (fromId: number, guessW?: [number, number, number, number]): ContactMemory => ({ fromId, s: 0.5, pull: 0, push: 0, influence: 0, strength: 3, refreshed: state.tick, via: 'talk', ...(guessW ? { guessW } : {}) });
/** A＝話し手（既定は山の民・手話）、B＝見る側（既定は海の民） */
function reset(aSpecies: 'highlander' | 'abyssal' = 'highlander', dM = 5): void {
  prep(A, aSpecies);
  prep(B, 'abyssal');
  state.agents = [A, B] as typeof state.agents;
  state.agentGrid = null; state.threats = []; state.quests = [];
  if (state.space.running) state.space.field.mist.fill(0);
  A.x = 0.4; A.y = 0.5; B.x = 0.4; B.y = 0.5 + dM / M;
  A.w = [0.1, 0.2, -0.4, 0.1];
  B.w = [0.0, 0.0, -0.2, 0.0];
}
function speak(topic: InfoTopic, channel: CommChannel = 'finger_sign'): WorldAgent[] {
  state.tick++;
  const p = newPacket(state, topic, topic === 'vein' ? 1 : 0, A.x, A.y, topic === 'recipe' ? 'tool' : 'x', A.id);
  return utter(state, computeEnvClocks(state), A, p, 1, channel);
}
const gBA = (): number[] | null => B.contacts.find((x) => x.fromId === A.id)?.guessW ?? null;
const fmt = (g: number[] | null): string => JSON.stringify(g?.map((v) => +v.toFixed(4)) ?? null);
const step = -0.6 + 0.9 / 3;

// S1
reset();
B.contacts = [mem(A.id, [0, -0.6, 0, 0])];
const n1 = cnt('見た行い:推量が動いた:手話');
const v1 = cnt('声:届いたが手がかりにしない:手話');
const u1 = speak('event');
const g1 = gBA();
out.push(`S1. 山の民→海の民・event・手話（言葉で取れた=${u1.includes(B)}）：推量 [0,-0.6,0,0]→${fmt(g1)}（w2 期待 ${step.toFixed(4)}）、「見た行い:推量が動いた:手話」+${cnt('見た行い:推量が動いた:手話') - n1}、「声:届いたが手がかりにしない:手話」+${cnt('声:届いたが手がかりにしない:手話') - v1} ${ok(!!g1 && near(g1[1], step) && cnt('見た行い:推量が動いた:手話') - n1 === 1 && cnt('声:届いたが手がかりにしない:手話') - v1 === 1)}`);

// S2
reset();
B.contacts = [mem(A.id, [0, -0.6, 0, 0])];
const s2 = cnt('見た行い:手がかりはあるが本人が話し手を知覚していない（推量は動かない）:手話');
seeSign(state, B, A, 'event', 'finger_sign', () => false);
const g2 = gBA()!;
out.push(`S2. 知覚していない（perceived=偽）：w2=${g2[1]}（動かない）、知覚していない欄 +${cnt('見た行い:手がかりはあるが本人が話し手を知覚していない（推量は動かない）:手話') - s2} ${ok(g2[1] === -0.6 && cnt('見た行い:手がかりはあるが本人が話し手を知覚していない（推量は動かない）:手話') - s2 === 1)}`);

// S3
reset();
B.contacts = [];
speak('vein');
const n3 = B.contacts.length;
reset('highlander', 200);
B.contacts = [mem(A.id, [0, -0.6, 0, 0])];
const u3 = speak('event');
const g3 = gBA()!;
out.push(`S3. 器に A がいない B が手話を見た：B の器の数=${n3}（作られない）／200m 先の B・event：言葉で取れた=${u3.includes(B)}、w2=${g3[1]}（動かない） ${ok(n3 === 0 && g3[1] === -0.6)}`);

// S4
const v4: string[] = [];
let v4ok = true;
for (const topic of ['threat', 'sos'] as InfoTopic[]) {
  reset();
  B.contacts = [mem(A.id, [0, -0.6, 0, 0])];
  const e0 = cnt('見た行い:手話が届いたが手がかりにしない:緊急の話題');
  speak(topic);
  const g = gBA()!;
  const de = cnt('見た行い:手話が届いたが手がかりにしない:緊急の話題') - e0;
  v4ok = v4ok && g[1] === -0.6 && signCue(topic, 'finger_sign') === null && de === 1;
  v4.push(`${topic}/finger_sign：w2=${g[1]}・緊急の欄+${de}`);
}
out.push(`S4. 緊急の話題の手話：${v4.join('、')}（w2 は動かない・signCue=null） ${ok(v4ok)}`);

// S5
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
out.push(`S5. 推量の w2=0.5 で手話を見た：w2=${g5a[1]}（動かない）／w2=−0.9 から 60 回見た：最大 ${maxW2.toFixed(6)}（0.3 を越えない） ${ok(g5a[1] === 0.5 && maxW2 <= SIGN_W2 + 1e-12 && maxW2 > 0.29)}`);

// S6（言葉で取れた聞き手は既存の noteContact が推量から W を寄せるので、言葉の習熟を0にして手話の手がかりだけを見る。V6 と同じ置き方）
reset();
B.langSkill = B.langSkill.map(() => 0);
B.contacts = [mem(A.id, [0.11, -0.6, -0.2, 0.33])];
const aw = [...A.w];
const bw = [...B.w];
const u6 = speak('event');
const g6 = gBA()!;
reset();
B.contacts = [mem(A.id, [0.11, -0.6, -0.2, 0.33])];
const bw6b = [...B.w];
seeSign(state, B, A, 'event', 'finger_sign', () => true);
const sameDirect = B.w.every((v, i) => v === bw6b[i]);
out.push(`S6. seeSign だけを呼んだ前後で B の W が同じ=${sameDirect}／utter（言葉で取れた=${u6.includes(B)}）の前後：A の W ${JSON.stringify(aw)}→${JSON.stringify(A.w)}、B の W ${JSON.stringify(bw)}→${JSON.stringify(B.w)}、推量→${fmt(g6)}（w2 だけ動く） ${ok(sameDirect && !u6.includes(B) && A.w.every((v, i) => v === aw[i]) && B.w.every((v, i) => v === bw[i]) && g6[0] === 0.11 && g6[2] === -0.2 && g6[3] === 0.33 && near(g6[1], step))}`);

// S7
reset('abyssal');
B.contacts = [mem(A.id, [0, -0.6, 0, 0])];
const n7 = cnt('見た行い:手がかりが出た:手話');
speak('event', 'resonance');
const g7 = gBA()!;
const d7 = cnt('見た行い:手がかりが出た:手話') - n7;
reset();
B.contacts = [mem(A.id, [0, -0.6, 0, 0])];
seeSign(state, B, A, 'event', 'resonance', () => true);
const g7b = gBA()!;
out.push(`S7. 共鳴の event：w2→${g7[1].toFixed(4)}（声の手がかりで ${step.toFixed(4)}）・手話の欄+${d7}／seeSign に共鳴を渡す：w2=${g7b[1]}（動かない）／signCue(event,resonance)=${signCue('event', 'resonance')}・signCue(event,voice)=${signCue('event', 'voice')}・voiceCue(event,finger_sign)=${voiceCue('event', 'finger_sign')} ${ok(near(g7[1], step) && d7 === 0 && g7b[1] === -0.6 && signCue('event', 'resonance') === null && signCue('event', 'voice') === null && voiceCue('event', 'finger_sign') === null)}`);

// S8
{
  const cur = readFileSync('src/engine/WInference.ts', 'utf8');
  const base = execSync('git show e954596:src/engine/WInference.ts', { encoding: 'utf8' });
  const body = (src: string, head: string): string => {
    const i = src.indexOf(head);
    return i < 0 ? '' : src.slice(i, src.indexOf('\n}\n', i) + 2);
  };
  const heads = ['export function speechCue(', 'export function voiceCue(', 'export function hearVoice(', 'export function deedCue(', 'export function digDeedCue(', 'export function recordCue(', 'export function moveGuess(', 'export function seeDeed('];
  const same = heads.map((h) => body(cur, h) !== '' && body(cur, h) === body(base, h));
  const consts = ['const SILENT_W2 = -0.3;', 'const HOARD_W3 = 0.3;', 'const BANKER_W3 = 0.65;', 'const MERCENARY_W1 = 0.45;', 'export const DIG_DEED_W3 = 0.3;', 'export const VOICE_W2 = 0.3;'].map((x) => cur.includes(x) && base.includes(x));
  out.push(`S8. 本文が基準 e954596 と同じ（speechCue・voiceCue・hearVoice・deedCue・digDeedCue・recordCue・moveGuess・seeDeed）=${JSON.stringify(same)}、定数=${JSON.stringify(consts)} ${ok(same.every(Boolean) && consts.every(Boolean))}`);
}

console.log(out.join('\n'));
console.log(fails === 0 ? 'すべて成立' : `不成立 ${fails} 件`);
if (fails) process.exitCode = 1;
