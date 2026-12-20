/**
 * 伴侶成立の一方ずつの相互同意（2026-12-20）の構造確認。**実走の事例ではない**（状態・位置・霧・蓄積を強制する）。
 * 実際の applyAgentInteractionsAndMovement（→ MateBonds.addBondProgress → MateConsent.mateIntent）を、本人の番ごとに通す。
 * 使い方: npx tsx scripts/emergence/mateConsentStructureCheck.ts
 *  M0. 配線：src で partnerId に相手の id を書く行は、mateIntent が consented を返した分岐の中だけ（ソースの文字列）
 *  M1. 人間同士：片方（A）だけ閾値に達した本人の番では、A の申し出が書かれ、partnerId は双方とも書かれない
 *  M2. 相手（B）の番：B の蓄積が閾値に届かない間は成立しない
 *  M3. 相手（B）の番：B が A を知覚していない（濃い霧）間は、B の蓄積も同意も進まない
 *  M4. 相手（B）の番：体の条件（canBond の食料値）を満たさない間は成立しない
 *  M5. 相手（B）の番：B の蓄積・知覚・条件がそろった時に初めて、B の処理の中で双方の partnerId が書かれる
 *  M6. 申し出た側の蓄積が会わない間に閾値の下へ薄れていれば、相手は同意せず、相手の側が新しく申し出る
 *  M7. 意識直後の異種：同じ（海の民の番で申し出、意識直後の山の民の番で、霧の間は進まず、知覚できた時に成立。申し出た側の伴侶の場所の覚え）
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
import { BOND_FADE_TICKS } from '../../src/engine/MateBonds';
import { HUMAN_BOND_THRESHOLD } from '../../src/data/worldConstants';
import { SeededRandom } from '../../src/utils/prng';
import type { WorldAgent } from '../../src/models/WorldAgent';

declare const process: { exitCode?: number };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
for (let i = 0; i < 5; i++) engine.step();
const rng = new SeededRandom(7);
const M = state.scale.sizeM;
const out: string[] = [];
let fails = 0;
const ok = (c: boolean): string => {
  if (!c) fails++;
  return c ? '成立' : '【不成立】';
};
const env = computeEnvClocks(state);
const pool = [...state.agents].sort((p, q) => p.id - q.id);
const [A, B] = pool;
if (!A || !B) throw new Error('個体が足りない（未検証）');
const THR = HUMAN_BOND_THRESHOLD;
const CROSS = 20;

function prep(x: WorldAgent, sex: 'male' | 'female', species: 'human' | 'highlander' | 'abyssal'): void {
  x.partnerId = null; x.energy = 80; x.satiety = 80; x.noise = 0; x.etherealness = 0; x.saltLevel = 0; x.wealth = 10;
  x.isRebel = false; x.job = null; x.task = null; x.hasWeapon = false; x.species = species; x.independent = true; x.genesis = species === 'highlander' ? 'conscious' : 'climbed';
  x.formerHuman = false; x.awareOf = null;
  x.sex = sex; x.cooldown = 0; x.gestationTimer = 0; x.age = Math.floor(x.maxAge * 0.3); x.bondWith = []; x.contacts = []; x.expectations = [];
  x.knownMemories = {}; x.altMemories = {}; x.w = [0.2, 0.2, 0.2, 0.6]; x.scaleFactor = 1.6; x.partnerStrain = 0;
  x.vx = 0; x.vy = 0; x.spatial.mist = 0; x.spatial.seen.clear(); x.homeward = null; x.forage = null;
  x.mateX = 0; x.mateY = 0; x.mateSeen = -1;
  (x.spatial as { trapped: unknown }).trapped = null;
}
function setup(dB: number, mist: number, sa: 'human' | 'highlander' | 'abyssal' = 'human', sb: 'human' | 'highlander' | 'abyssal' = 'human'): void {
  prep(A, 'female', sa); prep(B, 'male', sb);
  A.x = 0.4; A.y = 0.5; B.x = 0.4; B.y = 0.5 + dB / M;
  state.agents = [A, B] as typeof state.agents;
  state.agentGrid = null; state.threats = []; state.quests = [];
  setMist(mist);
  beginReactions(state);
}
function setMist(mist: number): void {
  if (state.space.running) state.space.field.mist.fill(mist);
  for (const x of [A, B]) x.spatial.mist = mist;
}
const entry = (x: WorldAgent, o: WorldAgent) => x.bondWith.find((e) => e.id === o.id);
const seed = (x: WorldAgent, o: WorldAgent, v: number, t = state.tick): void => {
  x.bondWith = [{ id: o.id, v, t, x: o.x, y: o.y, seen: t }];
};
const turn = (x: WorldAgent): void => applyAgentInteractionsAndMovement(x, { x: x.x, y: x.y }, env, state, rng);
const pids = (): string => `A.partnerId=${A.partnerId}、B.partnerId=${B.partnerId}`;
const none = (): boolean => A.partnerId === null && B.partnerId === null;
const both = (): boolean => A.partnerId === B.id && B.partnerId === A.id;

// M0. 配線
{
  const src = readFileSync('src/models/AgentInteraction.ts', 'utf8').split('\n');
  const writes = src.map((l, i) => [l, i] as const).filter(([l]) => /\.partnerId = (agent|other)\.id/.test(l));
  const guarded = writes.every(([, i]) => src.slice(Math.max(0, i - 40), i).some((l) => /mateIntent\(.*\) === 'consented'/.test(l)));
  out.push(`M0. AgentInteraction.ts で partnerId に相手の id を書く行：${writes.length} 行（${writes.map(([, i]) => i + 1).join('・')}）。どれも直前 40 行の内に「mateIntent(...) === 'consented'」の分岐がある=${guarded} ${ok(writes.length === 4 && guarded)}`);
  const others: string[] = [];
  const files = ['src/engine/MateBonds.ts', 'src/engine/MateConsent.ts', 'src/engine/MateConsentMeter.ts', 'src/engine/WorldProcesses.ts', 'src/engine/FateAndMortalityProcessor.ts'];
  for (const f of files) {
    try {
      readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
        if (/\.partnerId = (?!null)/.test(l)) others.push(`${f}:${i + 1}`);
      });
    } catch {
      /* ない */
    }
  }
  out.push(`M0. 伴侶の周りの他のファイル（${files.join('・')}）で partnerId に null 以外を書く行：${others.length} 件 ${others.join(' ')} ${ok(others.length === 0)}`);
}

// M1〜M5 人間同士（115m：伴侶形成の距離 136m の内。晴れなら知覚でき、濃い霧なら知覚できない距離）
const D = 115;
/** A の番を1回通して A に申し出させた状態を作る（毎回作り直す） */
function aOffered(): void {
  setup(D, 0);
  seed(A, B, THR - 0.01);
  turn(A);
}
{
  aOffered();
  const ea = entry(A, B);
  out.push(`M1. A の番（A の B への蓄積を閾値 ${THR} の 0.01 手前から。${D}m・晴れ）：A の蓄積=${ea?.v.toFixed(3)}、A の申し出=${ea?.offer !== undefined}、${pids()} ${ok(!!ea && ea.v >= THR && ea.offer !== undefined && none())}`);

  // M2：B の蓄積は記録なしから（1回の番では閾値に届かない）
  aOffered();
  turn(B);
  const eb2 = entry(B, A);
  out.push(`M2. B の番（B の A への蓄積は記録なしから）：B の蓄積=${eb2?.v.toFixed(3)}（閾値 ${THR} 未満）、B の申し出=${eb2?.offer !== undefined}、${pids()} ${ok(!!eb2 && eb2.v < THR && none())}`);

  // M3：B の蓄積は閾値の手前、濃い霧で B は A を知覚できない
  aOffered();
  seed(B, A, THR - 0.01);
  setMist(1);
  const seenBA = perceivesPerson(state, B, A);
  turn(B);
  const eb3 = entry(B, A);
  out.push(`M3. B の番・濃い霧（B が A を知覚できる=${seenBA}）：B の蓄積=${eb3?.v.toFixed(3)}（${(THR - 0.01).toFixed(2)} から進まない）、${pids()} ${ok(!seenBA && !!eb3 && eb3.v < THR && none())}`);

  // M4：晴れ、B の蓄積は閾値の手前、B の食料値が低い（canBond を満たさない）
  aOffered();
  seed(B, A, THR - 0.01);
  B.satiety = 1;
  turn(B);
  const eb4 = entry(B, A);
  out.push(`M4. B の番・晴れ・B の食料値=1（canBond を満たさない）：B の蓄積=${eb4?.v.toFixed(3)}、${pids()} ${ok(none())}`);

  // M5：晴れ、B の蓄積は閾値の手前、条件はそろう
  aOffered();
  seed(B, A, THR - 0.01);
  const seenBA5 = perceivesPerson(state, B, A);
  turn(B);
  out.push(`M5. B の番・晴れ・条件がそろう（B が A を知覚できる=${seenBA5}）：${pids()}、双方の蓄積の記録は空=${A.bondWith.length === 0 && B.bondWith.length === 0} ${ok(seenBA5 && both() && A.bondWith.length === 0 && B.bondWith.length === 0)}`);
}

// M6 申し出が薄れた
{
  aOffered();
  const ea = entry(A, B);
  if (ea) {
    // 会わない間に薄れた：A の記録の最後の更新を BOND_FADE_TICKS の2倍前へ（今の蓄積は約 1/e² に薄れる）
    ea.t = state.tick - 2 * BOND_FADE_TICKS;
  }
  seed(B, A, THR - 0.01);
  turn(B);
  const eb = entry(B, A);
  out.push(`M6. A の申し出の後、A の蓄積が会わない間に閾値の下へ薄れた状態で B の番：${pids()}、B が新しく申し出た=${eb?.offer !== undefined} ${ok(none() && eb?.offer !== undefined)}`);
}

// M7 意識直後の異種
{
  const cross = (): void => {
    setup(D, 0, 'abyssal', 'highlander');
    seed(A, B, CROSS - 0.01);
    turn(A);
  };
  cross();
  const ea = entry(A, B);
  out.push(`M7a. 海の民 A の番（相手は genesis=conscious の山の民 B）（蓄積を閾値 ${CROSS} の 0.01 手前から）：A の蓄積=${ea?.v.toFixed(3)}、A の申し出=${ea?.offer !== undefined}、${pids()} ${ok(!!ea && ea.v >= CROSS && ea.offer !== undefined && none())}`);
  cross();
  seed(B, A, CROSS - 0.01);
  setMist(1);
  const seenBA = perceivesPerson(state, B, A);
  turn(B);
  out.push(`M7b. 山の民 B の番・濃い霧（B が A を知覚できる=${seenBA}）：B の蓄積=${entry(B, A)?.v.toFixed(3)}、${pids()} ${ok(!seenBA && none())}`);
  cross();
  seed(B, A, CROSS - 0.01);
  const seenAB = perceivesPerson(state, A, B);
  turn(B);
  out.push(`M7c. 山の民 B の番・晴れ：${pids()}、B の伴侶の場所の覚え=(${B.mateX.toFixed(4)}, ${B.mateY.toFixed(4)}) A の位置=(${A.x.toFixed(4)}, ${A.y.toFixed(4)})、申し出た A の覚え（A が B を知覚できる=${seenAB}）=(${A.mateX.toFixed(4)}, ${A.mateY.toFixed(4)}) seen=${A.mateSeen} ${ok(both() && B.mateX === A.x && B.mateY === A.y && A.mateSeen === state.tick)}`);
}

console.log(out.join('\n'));
console.log(`不成立：${fails}`);
if (fails > 0) process.exitCode = 1;
