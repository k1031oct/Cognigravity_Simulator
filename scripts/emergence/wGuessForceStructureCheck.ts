/**
 * 判断24（2026-12-21）：相手の W を読む判断（W の引力・斥力 M-09・接近 M-10・異種の蓄積量 M-12・人間同士の蓄積量 M-19・摩擦 M-21）を、
 * 相手の本物の W ではなく本人の推量（WInference.guessOf。本人の接触の記憶の guessW）で計算する形の構造確認。
 * **実走の事例ではない**（状態・位置・推量を強制する）。実際の applyAgentInteractionsAndMovement を本人の番ごとに通す。
 * 使い方: npx tsx scripts/emergence/wGuessForceStructureCheck.ts
 *  G0. 配線（ソースの文字列）：AgentInteraction.ts・MateBonds.ts（コメントを除く）で、wForce・wComponents・mateDrive・mateFriction・mateAversion を
 *      相手の本物の W（other.w・p.w）で呼ぶ行がない。AgentInteraction.ts に残る other.w の行を列挙する（伝播で受け手が自分の W を寄せる行だけのはず）
 *  G1. 異種の蓄積（M-12）：推量が変われば本人の蓄積量が変わる
 *  G2. 異種の蓄積（M-12）：推量なしの相手では既定の形（W の項 0：gain = 0.35 × 1 × 0.6）
 *  G3. 異種：相手の本物の W だけを変えても、本人の蓄積量・速度（接近 M-10）・反逆思想の蓄積が変わらない（推量あり・なしの両方）
 *  G4. 接近（M-09・M-10）：推量が変われば本人の速度（W の接近）が変わる。推量なしでは引力 0 で接近しない
 *  G5. 人間同士の蓄積（M-19）：G1〜G3 と同じ（推量で変わる・推量なしで既定・本物の W だけでは変わらない）
 *  G6. 人間同士の摩擦（M-21）：推量で変わる・推量なしでは W の項 0（摩擦は動かない）・本物の W だけでは変わらない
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
import { computeEnvClocks } from '../../src/models/WorldState';
import { beginReactions } from '../../src/engine/ReactionMove';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { bondBias } from '../../src/engine/MateBonds';
import { SeededRandom } from '../../src/utils/prng';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { runBeats, ticksPerBeat } from '../timescale/clock';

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
const env = computeEnvClocks(state);
const pool = [...state.agents].sort((p, q) => p.id - q.id);
const [A, B] = pool;
if (!A || !B) throw new Error('個体が足りない（未検証）');
type W = [number, number, number, number];
type Sp = 'human' | 'highlander' | 'abyssal';

function prep(x: WorldAgent, sex: 'male' | 'female', species: Sp, w: W): void {
  x.partnerId = null; x.energy = 80; x.satiety = 80; x.noise = 0; x.etherealness = 0; x.saltLevel = 0; x.wealth = 10;
  x.isRebel = false; x.job = null; x.task = null; x.hasWeapon = false; x.species = species; x.independent = true; x.genesis = species === 'highlander' ? 'conscious' : 'climbed';
  x.formerHuman = false; x.awareOf = null; x.rebellion = 0; x.cycleState = 'home';
  x.sex = sex; x.cooldown = 0; x.gestationTimer = 0; x.age = Math.floor(x.maxAge * 0.3); x.bondWith = []; x.contacts = []; x.expectations = [];
  x.knownMemories = {}; x.altMemories = {}; x.w = [...w] as W; x.scaleFactor = 1.6; x.partnerStrain = 0;
  x.vx = 0; x.vy = 0; x.spatial.mist = 0; x.spatial.seen.clear(); x.homeward = null; x.forage = null;
  x.mateX = 0; x.mateY = 0; x.mateSeen = -1;
  (x.spatial as { trapped: unknown }).trapped = null;
}
const contact = (guess: W | null) => ({
  fromId: B.id, s: 0.5, pull: 0, push: 0, influence: 0, strength: 1, refreshed: state.tick, via: 'talk' as const,
  ...(guess ? { guessW: [...guess] as W } : {}),
});

interface Run {
  gain: number;
  vx: number;
  vy: number;
  rebellion: number;
  strain: number;
  seen: boolean;
}
/** A の番を1回通す。A の B への推量 guess、B の本物の W bW。毎回同じ初期状態から作り直す */
function run(sa: Sp, sb: Sp, guess: W | null, bW: W, opts: { dist?: number; partnered?: boolean; strain0?: number } = {}): Run {
  const aW: W = sa === 'human' ? [0.3, 0.2, 0.1, 0.5] : sa === 'abyssal' ? [-0.4, 0.6, 0.6, 0.4] : [0.6, -0.6, -0.6, 0.4];
  prep(A, 'female', sa, aW);
  prep(B, 'male', sb, bW);
  const d = opts.dist ?? 115;
  A.x = 0.4; A.y = 0.5; B.x = 0.4; B.y = 0.5 + d / M;
  state.agents = [A, B] as typeof state.agents;
  state.agentGrid = null; state.threats = []; state.quests = [];
  if (state.space.running) state.space.field.mist.fill(0);
  A.contacts = [contact(guess)] as typeof A.contacts;
  if (opts.partnered) {
    A.partnerId = B.id; B.partnerId = A.id; A.partnerStrain = opts.strain0 ?? 0.5;
  } else {
    A.bondWith = [{ id: B.id, v: 1, t: state.tick, x: B.x, y: B.y, seen: state.tick }];
  }
  beginReactions(state);
  const seen = perceivesPerson(state, A, B);
  applyAgentInteractionsAndMovement(A, { x: A.x, y: A.y }, env, state, new SeededRandom(7));
  // 相互作用は歩みの決めごと（agent.motion）を置くだけ。速度は動作の 1 Tick 分の移動で見る（静止から1回押した分）
  moveAgent(A, state, 1 / ticksPerBeat(state), false);
  const e = A.bondWith.find((x) => x.id === B.id);
  return { gain: e ? e.v - 1 : NaN, vx: A.vx, vy: A.vy, rebellion: A.rebellion ?? 0, strain: A.partnerStrain, seen };
}
const f = (x: number, n = 6): string => (Number.isFinite(x) ? x.toFixed(n) : String(x));
const e = (x: number): string => x.toExponential(3);
const same = (p: number, q: number): boolean => Math.abs(p - q) < 1e-12;

// G0 配線
{
  const bad: string[] = [];
  const left: string[] = [];
  for (const file of ['src/models/AgentInteraction.ts', 'src/engine/MateBonds.ts']) {
    readFileSync(file, 'utf8').split('\n').forEach((l, i) => {
      if (/^\s*(\*|\/\/|\/\*)/.test(l)) return;
      const code = l.replace(/\/\/.*$/, '');
      if (/\b(wForce|wComponents|mateDrive|mateFriction|mateAversion|pullOf|pushOf|drawnBy|pushOverPull)\([^)]*\b(other|p)\.w\b/.test(code)) bad.push(`${file}:${i + 1}`);
      if (file.endsWith('AgentInteraction.ts') && /\bother\.w\b/.test(code)) left.push(`${i + 1}: ${code.trim()}`);
    });
  }
  out.push(`G0. AgentInteraction.ts・MateBonds.ts で W の力・W4 の項を相手の本物の W（other.w・p.w）で呼ぶ行：${bad.length} 件 ${bad.join(' ')} ${ok(bad.length === 0)}`);
  const onlyTransfer = left.every((l) => /asymmetricInfluence\(other\.w, g\)|w4Before = other\.w\[3\]|other\.w\[k\] = clamp\(other\.w\[k\] \+ \(g\[k\] - other\.w\[k\]\)/.test(l));
  out.push(`G0. AgentInteraction.ts に残る other.w の行（受け手 other が自分の W を自分の推量 g へ寄せる伝播の行だけ=${onlyTransfer}）：${left.join(' | ')} ${ok(onlyTransfer)}`);
}

// 異種：海の民 A の番、相手は意識直後の山の民 B（115m・晴れ）
const BW: W = [0.6, -0.6, -0.6, 0.5];
const g1: W = [0.6, -0.6, -0.6, 0.5];
const g2: W = [-0.3, 0.7, 0.2, -0.5];
{
  const r1 = run('abyssal', 'highlander', g1, BW);
  const r2 = run('abyssal', 'highlander', g2, BW);
  out.push(`G1. 異種の蓄積：推量 g1 で gain=${f(r1.gain)}、推量 g2 で gain=${f(r2.gain)}（A が B を知覚=${r1.seen}）${ok(r1.seen && Number.isFinite(r1.gain) && !same(r1.gain, r2.gain))}`);
  const r0 = run('abyssal', 'highlander', null, BW);
  out.push(`G2. 異種の蓄積：推量なしで gain=${f(r0.gain)}（既定の形 0.35×1×0.6=${f(0.35 * 0.6)}）${ok(same(r0.gain, 0.35 * 0.6))}`);
  const BW2: W = [-0.9, 0.9, 0.9, -0.9];
  const r1b = run('abyssal', 'highlander', g1, BW2);
  const r0b = run('abyssal', 'highlander', null, BW2);
  // g1 は斥力だけで接近しない（速度 0）ので、速度が本物の W に依らないことは接近が起きる推量 g2 でも確かめる
  const r2b = run('abyssal', 'highlander', g2, BW2);
  out.push(`G3. 異種：B の本物の W だけを ${JSON.stringify(BW)}→${JSON.stringify(BW2)} に変える。推量 g1：gain ${f(r1.gain)}→${f(r1b.gain)}、速度 (${e(r1.vx)},${e(r1.vy)})→(${e(r1b.vx)},${e(r1b.vy)})、反逆思想 ${f(r1.rebellion)}→${f(r1b.rebellion)}。接近が起きる推量 g2：速度 (${e(r2.vx)},${e(r2.vy)})→(${e(r2b.vx)},${e(r2b.vy)})。推量なし：gain ${f(r0.gain)}→${f(r0b.gain)}、速度 (${e(r0.vx)},${e(r0.vy)})→(${e(r0b.vx)},${e(r0b.vy)}) ${ok(Math.hypot(r2.vx, r2.vy) > 0 && same(r2.vx, r2b.vx) && same(r2.vy, r2b.vy) && same(r1.gain, r1b.gain) && same(r1.vx, r1b.vx) && same(r1.vy, r1b.vy) && same(r1.rebellion, r1b.rebellion) && same(r0.gain, r0b.gain) && same(r0.vx, r0b.vx) && same(r0.vy, r0b.vy))}`);
}

// G4 接近（同種の人間同士。伴侶形成の距離の外・影響圏の内で見える距離の内）：推量の引力で速度が変わる、推量なしでは接近しない
{
  const HW: W = [0.5, 0.5, 0.5, 0];
  const gp: W = [0.9, 0.9, 0.9, 0];
  const gn: W = [-0.9, -0.9, -0.9, 0];
  const dist = 140;
  const rp = run('human', 'human', gp, HW, { dist });
  const rn = run('human', 'human', gn, HW, { dist });
  const r0 = run('human', 'human', null, HW, { dist });
  const rpb = run('human', 'human', gp, [-0.9, -0.9, -0.9, 0], { dist });
  out.push(`G4. 接近（${dist}m、A が B を知覚=${rp.seen}）：引力の推量 gp で速度 vy=${e(rp.vy)}、斥力の推量 gn で vy=${e(rn.vy)}、推量なしで vy=${e(r0.vy)}。推量 gp のまま B の本物の W だけを反転して vy=${e(rpb.vy)} ${ok(rp.seen && rp.vy > 0 && !same(rp.vy, rn.vy) && !same(rp.vy, r0.vy) && same(rp.vy, rpb.vy) && same(rp.vx, rpb.vx))}`);
}

// G5 人間同士の蓄積（M-19）
{
  const HW: W = [0.3, 0.2, 0.1, 0.6];
  const ga: W = [0.3, 0.2, 0.1, 0.6];
  const gb: W = [-0.5, -0.4, 0.3, -0.6];
  const r1 = run('human', 'human', ga, HW);
  const r2 = run('human', 'human', gb, HW);
  const r0 = run('human', 'human', null, HW);
  const heritageSim = 1.0 - Math.abs(A.heritage - B.heritage) * 0.5;
  const exp0 = 0.2 * 1 * (1.2 + heritageSim * 0.8) * bondBias(A, B) * 2;
  const r1b = run('human', 'human', ga, [-0.9, 0.9, -0.9, -0.9]);
  const r0b = run('human', 'human', null, [-0.9, 0.9, -0.9, -0.9]);
  out.push(`G5. 人間同士の蓄積：推量 ga で gain=${f(r1.gain)}、推量 gb で gain=${f(r2.gain)}、推量なしで gain=${f(r0.gain)}（既定の形 0.2×1×(1.2+0.8×類似)×偏り×2=${f(exp0)}）。B の本物の W だけを変えて：推量 ga ${f(r1b.gain)}、推量なし ${f(r0b.gain)} ${ok(r1.seen && Number.isFinite(r1.gain) && !same(r1.gain, r2.gain) && Math.abs(r0.gain - exp0) < 1e-9 && same(r1.gain, r1b.gain) && same(r0.gain, r0b.gain))}`);
}

// G6 人間同士の摩擦（M-21）
{
  const HW: W = [0.3, 0.2, 0.1, 0.6];
  const ga: W = [0.3, 0.2, 0.1, 0.6];
  const gb: W = [-0.5, -0.4, 0.3, -0.8];
  const opts = { partnered: true, strain0: 0.5, dist: 60 };
  const r1 = run('human', 'human', ga, HW, opts);
  const r2 = run('human', 'human', gb, HW, opts);
  const r0 = run('human', 'human', null, HW, opts);
  const r1b = run('human', 'human', ga, [-0.9, 0.9, -0.9, -0.9], opts);
  const r0b = run('human', 'human', null, [-0.9, 0.9, -0.9, -0.9], opts);
  out.push(`G6. 人間同士の摩擦（伴侶、60m、始め 0.5）：推量 ga で ${f(r1.strain)}、推量 gb で ${f(r2.strain)}、推量なしで ${f(r0.strain)}（W の項 0 なので 0.5 のまま）。B の本物の W だけを変えて：推量 ga ${f(r1b.strain)}、推量なし ${f(r0b.strain)} ${ok(r1.seen && !same(r1.strain, r2.strain) && same(r0.strain, 0.5) && same(r1.strain, r1b.strain) && same(r0.strain, r0b.strain))}`);
}

console.log(out.join('\n'));
console.log(`不成立：${fails}`);
if (fails > 0) process.exitCode = 1;
