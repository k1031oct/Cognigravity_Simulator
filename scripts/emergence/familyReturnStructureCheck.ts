/**
 * 夜の親の帰還（FamilyReturn）の構造確認。**実走の事例ではない**。位置・身体・子・拠点を強制して、実際の processFamilies と decideAgentTarget・通常移動を通す。
 * 使い方: npx tsx scripts/emergence/familyReturnStructureCheck.ts
 * 確認：
 *  1. 家族処理（processFamilies）は、夜・拠点から離れた親・離れた幼い子がいても、誰の座標も動かさない
 *  2. care が成立した夜は、親の目標座標が家族の拠点そのもの（子の現在位置ではない）になる。判断の時点で親の座標は動かない
 *  3. 生理・採食・潮・拠点づくりの往復・閉じ込め・老いが先なら、目標は拠点にならない
 *  4. 子が複数でも目標は1つで、care が成立した子のうち id の最小の子の拠点。state.agents の並びを入れ替えても同じ
 *  5. 拍1つの通常移動は通常移動の呼び出しだけで進む（家族処理が直接ステップを足さない）。進んだ距離を出す
 *  6. 夜でない・care 不成立・既に拠点（AT_BASE 以内）なら、目標は拠点にならない
 * シード1000の Tick5 の山の民・海の民・その他の個体を借り、state.agents を一時的にその個体だけにして呼ぶ。測定のための全体状態は判断へ戻さない。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { computeEnvClocks } from '../../src/models/WorldState';
import { decideAgentTarget } from '../../src/models/AgentBehavior';
import { applyAgentInteractionsAndMovement } from '../../src/models/AgentInteraction';
import { processFamilies, AT_BASE, parentReturnsForChild, moveIn } from '../../src/engine/Family';
import { newDwelling } from '../../src/engine/Exposure';
import { SeededRandom } from '../../src/utils/prng';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { runBeats, moveOneBeat } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const rng = new SeededRandom(7);
const out: string[] = [];
const ok = (c: boolean): string => (c ? '成立' : '【不成立】');
const abys = state.agents.filter((x) => x.species === 'abyssal' && x.genesis === 'climbed').sort((p, q) => p.id - q.id);
const highs = state.agents.filter((x) => x.species === 'highlander' && x.genesis === 'climbed').sort((p, q) => p.id - q.id);
const A = abys[0];
const H = highs[0];
const K1 = abys[1];
const K2 = abys[2];
if (!A || !H || !K1 || !K2) throw new Error('個体が足りない（未検証）');
const NIGHT = 0.9;
const DAY = 0.4;
const baseEnv = computeEnvClocks(state);
const env = (r: number) => ({ ...baseEnv, rhythmProgress: r });
const base = newDwelling(state, A, 0.5, 0.47);
const base2 = newDwelling(state, A, 0.4, 0.5);
const dist = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);

function setup(): void {
  for (const x of [A, H, K1, K2]) {
    x.forage = null; x.homeward = null; x.basePlan = null; x.isRebel = false; x.task = null; x.job = null;
    x.vx = 0; x.vy = 0; x.energy = 80; x.satiety = 80; x.noise = 0; x.etherealness = 0; x.age = 1; x.cycleState = 'home';
    x.spatial.trapped = null as never;
  }
  A.partnerId = H.id; H.partnerId = A.id; A.sex = 'female'; H.sex = 'male';
  A.x = 0.5; A.y = 0.9; H.x = 0.52; H.y = 0.9;
  moveIn(A, base);
  moveIn(H, base);
  for (const k of [K1, K2]) {
    k.motherId = A.id; k.fatherId = H.id; k.independent = false;
    moveIn(k, base);
    k.x = 0.5; k.y = 0.5;
  }
  state.agents = [A, H, K1, K2] as typeof state.agents;
  state.agentGrid = null;
}
/** care が成立する Tick を探す（既存のハッシュ。24 Tickごと） */
function tickWhere(yes: boolean, kids: WorldAgent[], any = true): number {
  for (let t = 100; t < 5000; t += 24) {
    state.tick = t;
    const rs = kids.map((k) => parentReturnsForChild(state, A, k).yes);
    if (any ? rs.some((r) => r === yes) && (yes || rs.every((r) => !r)) : false) return t;
  }
  throw new Error('条件に合う Tick が見つからない（未検証）');
}
function target(r: number): { x: number; y: number } {
  return decideAgentTarget(A, env(r), state, rng);
}
const isBase = (t: { x: number; y: number }, b = base): boolean => t.x === b.x && t.y === b.y;

// 1・2：care 成立の夜
setup();
const tYes = tickWhere(true, [K1, K2]);
state.tick = tYes;
const snap = state.agents.map((x) => [x.x, x.y] as const);
processFamilies(state, env(NIGHT) as never);
const moved = state.agents.filter((x, i) => x.x !== snap[i][0] || x.y !== snap[i][1]).length;
out.push(`1. 夜・親は拠点から ${(dist(A, base) * state.scale.sizeM).toFixed(0)}m・子は拠点から ${(dist(K1, base) * state.scale.sizeM).toFixed(0)}m 離れている状態で processFamilies を呼ぶ：座標の変わった個体 ${moved}人 ${ok(moved === 0)}`);
const p0 = { x: A.x, y: A.y };
const t2 = target(NIGHT);
out.push(`2. care 成立（Tick ${tYes}）の夜：目標 (${t2.x.toFixed(3)}, ${t2.y.toFixed(3)}) 拠点 (${base.x}, ${base.y}) 子の位置 (${K1.x}, ${K1.y})、判断で親の座標が動いたか ${A.x !== p0.x || A.y !== p0.y ? 'はい' : 'いいえ'} ${ok(isBase(t2) && A.x === p0.x && A.y === p0.y)}`);

// 3：身体・往復が先
const cases: [string, () => void][] = [
  ['食料値が生理の線（30）を下回る', () => { A.satiety = 20; }],
  ['体力が生理の線（40）を下回る', () => { A.energy = 30; }],
  ['潮・生理の帰還中（homeward）', () => { A.homeward = { start: state.tick, reason: '潮が引いた', reached: -1, ate: 0, stranded: 0, gateOk: true, energyLine: false, startCls: 'x' } as never; }],
  ['採食の往復中（forage）', () => { A.forage = { start: state.tick, reached: -1, fed: -1, ate: 0, energyLine: false }; }],
  ['拠点づくりの往復中', () => { A.basePlan = { siteId: 1, partnerId: H.id, x: 0.5, y: 0.5, decidedTick: 0, trip: { phase: 'out', start: state.tick, arrived: -1, harvested: -1, alreadyInReach: false }, carry: 0, advanced: 0 } as never; }],
  ['閉じ込め', () => { A.spatial.trapped = { x: A.x, y: A.y, since: 0 } as never; }],
  ['老い・葬送（寿命の0.9）', () => { A.age = A.maxAge * 0.9; }],
];
for (const [label, f] of cases) {
  setup();
  state.tick = tYes;
  f();
  const t = target(NIGHT);
  out.push(`3. ${label}：目標は拠点でない ${ok(!isBase(t))}（目標 (${t.x.toFixed(3)}, ${t.y.toFixed(3)})）`);
}

// 4：子が複数・拠点が異なる・並びの入れ替え
setup();
moveIn(K2, base2);
// K1 だけ成立・K2 だけ成立・両方成立の Tick のそれぞれで、目標が1つで id の小さい（care 成立の）子の拠点
let seenBoth = 0, seenOnly2 = 0, seenOnly1 = 0, bad = 0, order = 0;
for (let t = 100; t < 6000; t += 24) {
  state.tick = t;
  const y1 = parentReturnsForChild(state, A, K1).yes;
  const y2 = parentReturnsForChild(state, A, K2).yes;
  // 親は両方の拠点を持てない（親の住まい＝子の拠点の子だけが対象）：親の住まいを base にして K2（base2）は対象外
  A.x = 0.5; A.y = 0.9;
  const a1 = target(NIGHT);
  const expect = y1 ? base : null;
  if (y1 && y2) seenBoth++;
  if (y1 && !y2) seenOnly1++;
  if (!y1 && y2) seenOnly2++;
  if (expect ? !isBase(a1) : isBase(a1, base2)) bad++;
  state.agents = [K2, K1, H, A] as typeof state.agents;
  const a2 = target(NIGHT);
  state.agents = [A, H, K1, K2] as typeof state.agents;
  if (a1.x !== a2.x || a1.y !== a2.y) order++;
}
out.push(`4a. 子が2人（拠点が異なる。親の住まいと同じ拠点の子だけが対象）：K1 だけ成立 ${seenOnly1}・K2 だけ成立 ${seenOnly2}・両方成立 ${seenBoth} の Tick で、目標が親の住まいの拠点（K1 の拠点）のとき K1 の care が成立した時だけ ${ok(bad === 0)}、state.agents の並びを入れ替えて結果が変わった回数 ${order} ${ok(order === 0)}`);
// 同じ拠点の2人
setup();
moveIn(K2, base);
let multi = 0, firstWins = 0, order2 = 0, single = 0;
for (let t = 100; t < 6000; t += 24) {
  state.tick = t;
  const y1 = parentReturnsForChild(state, A, K1).yes;
  const y2 = parentReturnsForChild(state, A, K2).yes;
  if (!y1 && !y2) continue;
  A.x = 0.5; A.y = 0.9;
  const a1 = target(NIGHT);
  state.agents = [K2, K1, H, A] as typeof state.agents;
  A.x = 0.5; A.y = 0.9;
  const a2 = target(NIGHT);
  state.agents = [A, H, K1, K2] as typeof state.agents;
  if (a1.x !== a2.x || a1.y !== a2.y) order2++;
  if (isBase(a1)) single++;
  if (y1 && y2) { multi++; if (isBase(a1)) firstWins++; }
}
out.push(`4b. 子が2人（同じ拠点）：どちらかの care が成立した24Tick窓 ${single} 窓すべてで目標は拠点の1つ・両方成立 ${multi} 窓、並びを入れ替えて結果が変わった ${order2} 回 ${ok(order2 === 0 && single > 0)}`);

// 5：通常移動
setup();
state.tick = tYes;
A.x = 0.5; A.y = 0.9;
const tgt = target(NIGHT);
const before = { x: A.x, y: A.y };
applyAgentInteractionsAndMovement(A, tgt, env(NIGHT), state, rng); // 歩みの決めごとを置くだけ（座標は動かさない）
moveOneBeat(state, A);
const stepViaMove = dist(A, before);
processFamilies(state, env(NIGHT) as never);
const afterFam = dist(A, before);
out.push(`5. 通常移動の拍1つ：進んだ ${(stepViaMove * state.scale.sizeM).toFixed(1)}m（既存の移動。速度・地形・荷・身体を通る）、その後に processFamilies を呼んでも位置は変わらない（${(afterFam * state.scale.sizeM).toFixed(1)}m のまま）${ok(stepViaMove > 0 && afterFam === stepViaMove)}`);

// 6：夜でない・不成立・既に拠点
setup();
state.tick = tYes;
const dayT = target(DAY);
out.push(`6a. 夜でない（rhythm ${DAY}）：目標は拠点でない ${ok(!isBase(dayT))}`);
setup();
state.tick = tickWhere(false, [K1, K2]);
const noCare = target(NIGHT);
out.push(`6b. care 不成立の夜：目標は拠点でない ${ok(!isBase(noCare))}`);
setup();
state.tick = tYes;
A.x = base.x + AT_BASE * 0.5; A.y = base.y;
const atBase = target(NIGHT);
out.push(`6c. 既に拠点（AT_BASE 以内）：目標は拠点でない ${ok(!isBase(atBase))}`);

console.log('# 夜の親の帰還の構造確認（強制した状態。実走の事例ではない）');
for (const l of out) console.log(l);
