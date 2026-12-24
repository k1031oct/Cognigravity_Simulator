/**
 * 器の外の、知覚した居合わせの積み（2026-12-21 ユーザー判断。停止報告 44859f8 の判断1）の構造確認。
 * **実走の事例ではない**（状態・位置・霧・記憶・Tick を強制する）。実際の applyAgentInteractionsAndMovement（AgentInteraction）を通す。
 * 使い方: npx tsx scripts/emergence/seenPendingStructureCheck.ts
 *  Q1. A の器が強さ 1.0 の記憶8件で満杯。A が B を続けて知覚：器の外の積みが 0.3 × 続いた Tick 数で増え、いちばん薄い記憶を越えた Tick に
 *      その強さで器に入り（いちばん薄い記憶を押し出す）、積みは消える。器の件数は8のまま
 *  Q2. 器に入った次の Tick：器の既存の規則（今の薄れた強さ ＋ 0.3、上限3）だけが効き、器の外の積みは作られない（二重に効かない）
 *  Q3. 範囲の内だが A が B を知覚していない（霧を強制）Tick を挟んでも、積みは増えない
 *  Q4. 途切れ：3 Tick 積んで 100 Tick 空け、また知覚：薄れた値（0.9 × e^(−100/600)）＋ 0.3 になる。さらに長く空けると、
 *      pruneContacts（接触の記憶と同じ下限 0.05）で消える
 *  Q5. 上限：器が強さ3の記憶8件（毎 Tick 書き直して薄れない）で満杯の時、積みは 3 を越えない。3 に届いた Tick は器の記憶と同点で、
 *      押し出しの既存の規則（strict な「より薄い」で最初に見つかった記憶）により器の先頭の記憶が押し出され、B は強さ3で入る
 *  Q6. 会話で B が器に入ったら、B の器の外の積みは消える
 *  Q7. 器の規則の値（容量8・薄れ600・下限0.05・上限3）と placeContact の本文が基準（0915531 の写し）から変わっていない（ソースの文字列）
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
import { noteContact, pruneContacts } from '../../src/engine/Relations';
import { SeededRandom } from '../../src/utils/prng';
import type { WorldAgent } from '../../src/models/WorldAgent';
import type { ContactMemory } from '../../src/models/RelationTypes';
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
const near = (x: number, y: number): boolean => Math.abs(x - y) < 1e-9;
const all = [...state.agents].sort((p, q) => p.id - q.id);
const [A, B] = all;
if (!A || !B) throw new Error('個体が足りない（未検証）');

function prep(x: WorldAgent, species: 'highlander' | 'abyssal', sex: 'male' | 'female'): void {
  x.partnerId = null; x.energy = 80; x.satiety = 80; x.noise = 0; x.etherealness = 0; x.saltLevel = 0; x.wealth = 10;
  x.isRebel = false; x.job = null; x.task = null; x.hasWeapon = false; x.species = species; x.independent = true;
  x.genesis = species === 'highlander' ? 'conscious' : 'climbed';
  x.formerHuman = false; x.awareOf = null; x.sex = sex; x.cooldown = 0; x.gestationTimer = 0;
  x.age = Math.floor(x.maxAge * 0.3); x.bondWith = []; x.contacts = []; x.seenPending = []; x.scaleFactor = 1; x.cycleState = 'home';
  x.vx = 0; x.vy = 0; x.spatial.mist = 0; x.spatial.seen.clear(); x.homeward = null; x.forage = null;
  (x.spatial as { trapped: unknown }).trapped = null;
}
function reset(): void {
  prep(A, 'highlander', 'female');
  prep(B, 'abyssal', 'male');
  state.agents = [A, B] as typeof state.agents;
  state.agentGrid = null; state.threats = []; state.quests = [];
}
/** 1 Tick 進めて（state.tick を1つ進める）、A の番を1回通す。fog なら霧を強制して知覚させない */
let fogSet = { d: 40, m: 1, f: 1 };
function place(d: number, m: number, f: number): void {
  // 見通しのきく低地（(0.4,0.5) は今の地形では尾根の陰で 50m ほどしか目に入らず、霧でなく地形で知覚が切れる）
  A.x = 2; A.y = 5; B.x = 2; B.y = 5 + d / M; A.vx = A.vy = B.vx = B.vy = 0;
  if (state.space.running) state.space.field.mist.fill(f);
  A.spatial.mist = m; B.spatial.mist = m;
  A.spatial.seen.clear();
}
function tickA(fog = false): boolean {
  state.tick++;
  if (fog) place(fogSet.d, fogSet.m, fogSet.f);
  else place(40, 0, 0);
  beginReactions(state);
  const sees = perceivesPerson(state, A, B);
  applyAgentInteractionsAndMovement(A, { x: A.x, y: A.y }, computeEnvClocks(state), state, rng);
  return sees;
}
const filler = (n: number, strength: number): ContactMemory[] =>
  Array.from({ length: n }, (_, i) => ({ fromId: 900000 + i, s: 0.5, pull: 0, push: 0, influence: 0, strength, refreshed: state.tick, via: 'talk' as const }));
const pendOf = (): number | null => A.seenPending.find((x) => x.fromId === B.id)?.strength ?? null;
const memOf = (): ContactMemory | undefined => A.contacts.find((x) => x.fromId === B.id);

// Q1
reset();
A.contacts = filler(8, 1.0);
const t0 = state.tick;
const trace: string[] = [];
let enteredAt = -1;
let enteredStrength = 0;
let pendOk = true;
for (let n = 1; n <= 10; n++) {
  const sees = tickA();
  const m = memOf();
  const p = pendOf();
  trace.push(`${n}:知覚=${sees} 積み=${p === null ? 'なし' : p.toFixed(2)} 器=${m ? m.strength.toFixed(2) : 'なし'} 件数=${A.contacts.length}`);
  if (m && enteredAt < 0) {
    enteredAt = n;
    enteredStrength = m.strength;
    if (p !== null) pendOk = false;
    break;
  }
  if (p === null || !near(p, 0.3 * n)) pendOk = false;
}
const weakest = 1.0 * Math.exp(-(enteredAt) / 600);
out.push(`Q1. 器が強さ1.0の記憶8件で満杯（開始 tick ${t0}）：${trace.join(' / ')}`);
out.push(`    器に入った Tick=${enteredAt}、入った強さ=${enteredStrength.toFixed(4)}（0.3×${enteredAt}=${(0.3 * enteredAt).toFixed(4)}、いちばん薄い記憶 ${weakest.toFixed(4)}）、件数=${A.contacts.length}、積み=${pendOf()} ${ok(pendOk && enteredAt === Math.floor(weakest / 0.3) + 1 && near(enteredStrength, 0.3 * enteredAt) && A.contacts.length === 8 && pendOf() === null)}`);

// Q2
{
  const m0 = memOf()!;
  const before = m0.strength;
  tickA();
  const m = memOf();
  const expect = Math.min(3, before * Math.exp(-1 / 600) + 0.3);
  out.push(`Q2. 器に入った次の Tick：器の B の強さ ${before.toFixed(4)} → ${m ? m.strength.toFixed(4) : 'なし'}（既存の規則なら ${expect.toFixed(4)}）、積み=${pendOf()}、器の外の積みの件数=${A.seenPending.length} ${ok(!!m && near(m.strength, expect) && pendOf() === null && A.seenPending.length === 0)}`);
}

// Q3
reset();
A.contacts = filler(8, 3);
tickA();
tickA();
const q3a = pendOf();
// 範囲の内で知覚しない霧の組を探す（perceivedContactStructureCheck の P2 と同じ探し方）
let found = false;
for (const d of [40, 60, 80, 100]) {
  for (const m of [1, 0.75, 0.5]) for (const f of [1, 0.5, 0]) {
    if (found) break;
    place(d, m, f);
    if (!perceivesPerson(state, A, B)) { fogSet = { d, m, f }; found = true; }
  }
}
place(fogSet.d, 0, 0);
const clearSees = perceivesPerson(state, A, B); // 対照：同じ距離でも霧がなければ知覚する
const fogSees = tickA(true);
const q3b = pendOf();
const q3bt = A.seenPending.find((x) => x.fromId === B.id)?.refreshed;
out.push(`Q3. 2 Tick 知覚した後に霧で知覚しない Tick（${fogSet.d}m・霧 本人 ${fogSet.m}・場 ${fogSet.f}。見つかった=${found}）：知覚=${fogSees}（対照：霧なし=${clearSees}）、積み ${q3a} → ${q3b}（最後に積んだ tick ${q3bt}、今 ${state.tick}） ${ok(clearSees && !fogSees && q3a !== null && q3b === q3a && q3bt === state.tick - 1)}`);

// Q4
reset();
A.contacts = filler(8, 3);
for (let i = 0; i < 3; i++) {
  A.contacts.forEach((c) => (c.refreshed = state.tick + 1));
  tickA();
}
const p3 = pendOf();
state.tick += 99; // 100 Tick 空く（次の tickA で +1）
A.contacts.forEach((c) => (c.refreshed = state.tick + 1));
tickA();
const expect4 = 0.9 * Math.exp(-100 / 600) + 0.3;
const p4 = pendOf();
out.push(`Q4a. 3 Tick 積んで（${p3}）100 Tick 空けて知覚：積み=${p4?.toFixed(4)}（期待 ${expect4.toFixed(4)}） ${ok(p3 !== null && near(p3, 0.9) && p4 !== null && near(p4, expect4))}`);
// 下限を割るまで空ける：p4 × e^(−g/600) < 0.05
const g = Math.ceil(600 * Math.log(p4! / 0.05)) + 1;
state.tick += g - 1;
while (state.tick % 20 !== 8) state.tick++;
state.tick++;
const liveNow = p4! * Math.exp(-(state.tick - (A.seenPending[0]?.refreshed ?? 0)) / 600);
pruneContacts(state);
out.push(`Q4b. その後 ${g} Tick 以上空けて（今の薄れた強さ ${liveNow.toFixed(4)}）pruneContacts：器の外の積みの件数=${A.seenPending.length} ${ok(liveNow < 0.05 && A.seenPending.length === 0)}`);

// Q5
reset();
A.contacts = filler(8, 3);
let maxP = 0;
let q5n = -1;
for (let i = 1; i <= 15; i++) {
  A.contacts.forEach((c) => (c.refreshed = state.tick + 1));
  tickA();
  if (memOf()) { q5n = i; break; }
  maxP = Math.max(maxP, pendOf() ?? 0);
}
const q5m = memOf();
out.push(`Q5. 器が強さ3の記憶8件（薄れない）で満杯・知覚を続ける：入る前の積みの最大=${maxP}、器に入った Tick=${q5n}、入った強さ=${q5m?.strength}、件数=${A.contacts.length}、押し出されたのは器の先頭の記憶=${!A.contacts.some((c) => c.fromId === 900000)} ${ok(maxP <= 3 && q5n === 11 && q5m?.strength === 3 && A.contacts.length === 8 && pendOf() === null)}`);

// Q6
reset();
A.contacts = filler(8, 3);
tickA();
tickA();
const q6a = pendOf();
A.contacts = filler(7, 3);
noteContact(state, A, B.id, null, 'talk', true, 1, true);
out.push(`Q6. 積み ${q6a} の時に会話で B が器に入った：器に B=${memOf() ? `via ${memOf()!.via}・強さ ${memOf()!.strength}` : 'なし'}、積み=${pendOf()} ${ok(q6a !== null && !!memOf() && memOf()!.strength === 1 && pendOf() === null)}`);

// Q7
{
  const src = readFileSync('src/engine/Relations.ts', 'utf8');
  const consts = ['const CAPACITY = 8;', 'const STRENGTH_CAP = CONTACT_STRENGTH_CAP;', 'const FADE_TICKS = 600;', 'const FADE_FLOOR = 0.05;'].map((x) => src.includes(x));
  const cap = readFileSync('src/models/RelationTypes.ts', 'utf8').includes('export const CONTACT_STRENGTH_CAP = 3;');
  const body = src.slice(src.indexOf('function placeContact('), src.indexOf('/**', src.indexOf('function placeContact(')));
  const BASE = `function placeContact(state: SimulationWorldState, list: ContactMemory[], id: number, add: number, via: ContactMemory['via']): Placed {
  let c = list.find((x) => x.fromId === id);
  if (c) {
    c.strength = Math.min(STRENGTH_CAP, liveStrength(state, c) + add);
    c.refreshed = state.tick;
    c.via = via;
    return { c, fresh: false, evicted: null };
  }
  c = { fromId: id, s: 0.5, pull: 0, push: 0, influence: 0, strength: add, refreshed: state.tick, via };
  list.push(c);
  let evicted: ContactMemory | null = null;
  if (list.length > CAPACITY) {
    // 器から押し出されるのは、いちばん薄れた記憶
    let weakest = 0;
    for (let i = 1; i < list.length; i++) if (liveStrength(state, list[i]) < liveStrength(state, list[weakest])) weakest = i;
    evicted = list.splice(weakest, 1)[0];
    state.relationStats.evicted++;
  }
  return { c, fresh: true, evicted };
}`;
  out.push(`Q7. 容量・上限・薄れ・下限の定数=${JSON.stringify(consts)}、CONTACT_STRENGTH_CAP=3:${cap}、placeContact の本文が基準と同じ=${body.trim() === BASE} ${ok(consts.every(Boolean) && cap && body.trim() === BASE)}`);
}

console.log(out.join('\n'));
console.log(fails === 0 ? 'すべて成立' : `不成立 ${fails} 件`);
if (fails) process.exitCode = 1;
