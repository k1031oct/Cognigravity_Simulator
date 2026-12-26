/**
 * 知覚した居合わせ → 接触の記憶の経路と、伴侶の蓄積のゲート（2026-12-21 ユーザー判断）の構造確認。
 * **実走の事例ではない**（状態・位置・霧・記憶を強制する）。実際の applyAgentInteractionsAndMovement（AgentInteraction）を通す。
 * 使い方: npx tsx scripts/emergence/perceivedContactStructureCheck.ts
 *  P1. 範囲の内（影響圏の内かつ 0.085k の内）で本人 A が相手 B を知覚：A の記憶に B が via 'seen'・強さ 0.3 で載り、同じ番の蓄積が進む
 *      （ゲートの「載っていた」が1）。B の記憶には A は書かれない（A の番は A の知覚だけで A の記憶に書く。世界の側からの一括書き込みでない）
 *  P2. 範囲の内だが A が B を知覚していない（霧を強制）：A の記憶に B は載らず、蓄積も進まない
 *  P3. 知覚しているが範囲の外：A の記憶に B は載らない
 *  P4. A の器が強い記憶8件で満杯：書いた B の記憶がいちばん薄く、その場で押し出される → ゲートで蓄積が進まない（「載っておらず」が1）
 *  P5. 言葉の理解は条件にしない：A の B の言葉の理解が既定（隔たり 0→4）でも P1 が成り立つ（理解の値を出す）
 *  P7. P4 と同じ満杯の器で、A に B との蓄積の記録がある（2026-12-26 利用者の判断）：B の記憶は載らないまま、蓄積は進む
 *  P8. P4 と同じ満杯の器で、蓄積の記録が別の相手とのものだけ、または B の側だけにある：蓄積は進まない（本人の、その相手との記録だけを読む）
 *  P6. 配線（ソースの文字列）：notePerceivedPresence の呼び出しは AgentInteraction の1か所だけ。既存3経路の呼び出し側
 *      （InformationPropagation・RecordedMedia）の noteContact の呼び出しは 'talk'／'record' のまま
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { applyAgentInteractionsAndMovement, FORCE_REFERENCE_SIDE_M } from '../../src/models/AgentInteraction';
import { computeEnvClocks } from '../../src/models/WorldState';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { beginReactions } from '../../src/engine/ReactionMove';
import { PERCEIVED_PRESENCE_STRENGTH } from '../../src/engine/Relations';
import { understanding } from '../../src/models/LanguageTypes';
import { langOf } from '../../src/models/WorldAgent';
import { SeededRandom } from '../../src/utils/prng';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { runBeats } from '../timescale/clock';

declare const process: { exitCode?: number };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const rng = new SeededRandom(7);
const M = state.scale.sizeM;
const k = FORCE_REFERENCE_SIDE_M / M;
const out: string[] = [];
let fails = 0;
const ok = (c: boolean): string => {
  if (!c) fails++;
  return c ? '成立' : '【不成立】';
};
const all = [...state.agents].sort((p, q) => p.id - q.id);
const [A, B] = all;
if (!A || !B) throw new Error('個体が足りない（未検証）');

function prep(x: WorldAgent, species: 'highlander' | 'abyssal', sex: 'male' | 'female'): void {
  x.partnerId = null; x.energy = 80; x.satiety = 80; x.noise = 0; x.etherealness = 0; x.saltLevel = 0; x.wealth = 10;
  x.isRebel = false; x.job = null; x.task = null; x.hasWeapon = false; x.species = species; x.independent = true;
  x.genesis = species === 'highlander' ? 'conscious' : 'climbed';
  x.formerHuman = false; x.awareOf = null; x.sex = sex; x.cooldown = 0; x.gestationTimer = 0;
  x.age = Math.floor(x.maxAge * 0.3); x.bondWith = []; x.contacts = []; x.scaleFactor = 1; x.cycleState = 'home';
  x.vx = 0; x.vy = 0; x.spatial.mist = 0; x.spatial.seen.clear(); x.homeward = null; x.forage = null;
  (x.spatial as { trapped: unknown }).trapped = null;
}
function setup(dM: number, mist: { a: number; b: number; field: number }): void {
  prep(A, 'highlander', 'female');
  prep(B, 'abyssal', 'male');
  A.x = 0.4; A.y = 0.5; B.x = 0.4; B.y = 0.5 + dM / M;
  state.agents = [A, B] as typeof state.agents;
  state.agentGrid = null; state.threats = []; state.quests = [];
  if (state.space.running) state.space.field.mist.fill(mist.field);
  A.spatial.mist = mist.a; B.spatial.mist = mist.b;
  beginReactions(state);
}
const counts = (): Record<string, number> => ({ ...state.familyMeter.counts });
const diff = (before: Record<string, number>, prefix: string): Record<string, number> => {
  const o: Record<string, number> = {};
  for (const [key, v] of Object.entries(state.familyMeter.counts)) if (key.startsWith(prefix) && v !== (before[key] ?? 0)) o[key.slice(prefix.length)] = v - (before[key] ?? 0);
  return o;
};
const GATE = '居合わせ:蓄積のゲート:意識直後の異種:山の民:';
const WRITE = '居合わせ:知覚した居合わせ:山の民→海の民:';
interface Res { sees: boolean; aHasB: string; bHasA: boolean; bond: number; gate: Record<string, number>; write: Record<string, number> }
function runA(): Res {
  const sees = perceivesPerson(state, A, B);
  const c0 = counts();
  applyAgentInteractionsAndMovement(A, { x: A.x, y: A.y }, computeEnvClocks(state), state, rng);
  const c = A.contacts.find((x) => x.fromId === B.id);
  return {
    sees,
    aHasB: c ? `via ${c.via}・強さ ${c.strength}` : 'なし',
    bHasA: B.contacts.some((x) => x.fromId === A.id),
    bond: A.bondWith.find((x) => x.id === B.id)?.v ?? 0,
    gate: diff(c0, GATE),
    write: diff(c0, WRITE),
  };
}
const show = (r: Res): string => `A が B を知覚=${r.sees}、A の記憶の B=${r.aHasB}、B の記憶に A=${r.bHasA}、A の B への蓄積=${r.bond.toFixed(4)}、ゲート ${JSON.stringify(r.gate)}、書き込み ${JSON.stringify(r.write)}`;
const clear = { a: 0, b: 0, field: 0 };
const rangeM = Math.min(0.075 * k, 0.085 * k) * M;
out.push(`P0. k=${k.toFixed(4)}、範囲＝影響圏 0.075×k（scaleFactor 1）と 0.085×k の内 = ${rangeM.toFixed(1)}m。一回の強さ PERCEIVED_PRESENCE_STRENGTH=${PERCEIVED_PRESENCE_STRENGTH}`);

const p1 = (setup(40, clear), runA());
const u = understanding(A, langOf(B));
out.push(`P1. 40m・晴れ：${show(p1)} ${ok(p1.sees && p1.aHasB === `via seen・強さ ${PERCEIVED_PRESENCE_STRENGTH}` && !p1.bHasA && p1.bond > 0 && p1.gate['接触の記憶に載っていた（積んだ）'] === 1 && p1.write['新しく器に入れた'] === 1)}`);
out.push(`P5. P1 の時の A の B の言葉への理解=${u.toFixed(3)}（言葉 ${langOf(A)}→${langOf(B)}。既存3経路の 0.30 に届かなくても書かれた） ${ok(u < 0.3 && p1.aHasB !== 'なし')}`);

// P2. 範囲の内で知覚しない（霧を強制。作れなければ未検証）
let p2: Res | null = null;
let p2How = '';
for (const d of [40, 60, 80, 100]) {
  for (const m of [1, 0.75, 0.5]) for (const f of [1, 0.5, 0]) {
    setup(d, { a: m, b: m, field: f });
    if (!perceivesPerson(state, A, B)) { p2 = runA(); p2How = `${d}m・霧 本人 ${m}・場 ${f}`; break; }
  }
  if (p2) break;
}
out.push(p2 ? `P2. 範囲の内・知覚しない（${p2How}）：${show(p2)} ${ok(!p2.sees && p2.aHasB === 'なし' && p2.bond === 0 && Object.keys(p2.write).length === 0)}` : 'P2. 範囲の内で A が B を知覚しない状態を霧の強制で作れなかった（未検証）');

// P3. 知覚しているが範囲の外
const p3 = (setup(Math.ceil(rangeM) + 20, clear), runA());
out.push(`P3. ${Math.ceil(rangeM) + 20}m・晴れ（範囲の外）：${show(p3)} ${ok(p3.sees && p3.aHasB === 'なし' && p3.bond === 0 && Object.keys(p3.write).length === 0)}`);

// P4. 器が強い記憶で満杯
setup(40, clear);
A.contacts = Array.from({ length: 8 }, (_, i) => ({ fromId: 900000 + i, s: 0.5, pull: 0, push: 0, influence: 0, strength: 3, refreshed: state.tick, via: 'talk' as const }));
const p4 = runA();
out.push(`P4. 40m・晴れ・A の器が強さ3の記憶8件で満杯：${show(p4)}、A の器の件数=${A.contacts.length} ${ok(p4.sees && p4.aHasB === 'なし' && p4.bond === 0 && p4.gate['接触の記憶に載っておらず積まなかった'] === 1 && p4.write['入れたばかりの記憶がいちばん薄く、その場で押し出された'] === 1 && A.contacts.length === 8)}`);

// P7・P8. 満杯の器で、蓄積の記録の有無だけを変える（2026-12-26 利用者の判断）
{
  const full = () => Array.from({ length: 8 }, (_, i) => ({ fromId: 900000 + i, s: 0.5, pull: 0, push: 0, influence: 0, strength: 3, refreshed: state.tick, via: 'talk' as const }));
  const rec = (id: number) => ({ id, v: 5, t: state.tick, x: 0, y: 0, seen: -1 });
  const NONE = '接触の記憶に載っておらず積まなかった';
  setup(40, clear);
  A.contacts = full();
  A.bondWith = [rec(B.id)];
  const p7 = runA();
  out.push(`P7. 40m・晴れ・器は満杯・A に B との蓄積の記録 5：${show(p7)} ${ok(p7.sees && p7.aHasB === 'なし' && p7.bond > 5 && p7.gate['接触の記憶に載っていないが蓄積の記録があった（積んだ）'] === 1 && A.contacts.length === 8)}`);
  setup(40, clear);
  A.contacts = full();
  A.bondWith = [rec(900100)];
  const p8a = runA();
  setup(40, clear);
  A.contacts = full();
  B.bondWith = [rec(A.id)];
  const p8b = runA();
  out.push(`P8. 器は満杯・A の記録が別の相手だけ：${show(p8a)}／B の側だけに記録：${show(p8b)} ${ok([p8a, p8b].every((r) => r.sees && r.aHasB === 'なし' && r.bond === 0 && r.gate[NONE] === 1))}`);
}

// P6. 配線
{
  const ai = readFileSync('src/models/AgentInteraction.ts', 'utf8');
  const ip = readFileSync('src/engine/InformationPropagation.ts', 'utf8');
  const rm = readFileSync('src/engine/RecordedMedia.ts', 'utf8');
  const calls = (ai.match(/notePerceivedPresence\(state, agent, other\)/g) ?? []).length;
  const ipVia = [...ip.matchAll(/noteContact\([^;]*?'(talk|record|seen)'/g)].map((m) => m[1]);
  const rmVia = [...rm.matchAll(/noteContact\([^;]*?'(talk|record|seen)'/g)].map((m) => m[1]);
  out.push(`P6. AgentInteraction の notePerceivedPresence(state, agent, other) の呼び出し=${calls}、InformationPropagation の noteContact の via=${JSON.stringify(ipVia)}、RecordedMedia=${JSON.stringify(rmVia)} ${ok(calls === 1 && ipVia.length > 0 && rmVia.length > 0 && ![...ipVia, ...rmVia].includes('seen'))}`);
}

console.log(out.join('\n'));
console.log(fails === 0 ? 'すべて成立' : `不成立 ${fails} 件`);
if (fails) process.exitCode = 1;
