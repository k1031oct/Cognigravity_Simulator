/**
 * 家族の因果（出生位置・出生時の食料・出産後の関係・冷却）の構造確認。**実走の事例ではない**。位置・年齢・胎の進み・冷却を強制して、実際の processReproduction を通す。
 * 使い方: npx tsx scripts/emergence/familyBirthStructureCheck.ts
 * 確認：
 *  1. 母が拠点の外（子の領域の外の段／世界の端に近い y）で、父が遠い（0.5 以上）まま出産すると、子は母の実際の x,y にいる（異種・人間同士の両方）
 *  2. 出産だけで、両親の蓄え（larder）が増えない（異種）
 *  3. 出産だけで、伴侶（partnerId）と cycleState が変わらない。cooldown は異種・人間とも HUMAN_BIRTH_COOLDOWN
 *  4. 母の冷却の間は新しい懐胎が始まらない（拠点づくりへも進まない）。胎が始まっていれば冷却中でも止まらない
 *  5. 母の冷却が終われば、既存の条件（そば・年齢・拠点）で懐胎が始まる。父の冷却は見ない
 * シード1000の Tick5 の山の民1人・海の民1人を借り、state.agents を一時的にその2人（と生まれた子）だけにして呼ぶ。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { processReproduction } from '../../src/engine/WorldProcesses';
import { newDwelling } from '../../src/engine/Exposure';
import { moveIn } from '../../src/engine/Family';
import { HUMAN_BIRTH_COOLDOWN, HUMAN_GESTATION_TICKS } from '../../src/data/worldConstants';
import { WORLD_SPAN } from '../../src/data/worldScale';
import { nearestInLevels, levelOf } from '../../src/models/Geography';
import { SeededRandom } from '../../src/utils/prng';
import { rawFoodTotal, preservedFoodTotal } from '../../src/models/EcosystemGrid';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { runBeats } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const rng = new SeededRandom(7);
const ok = (c: boolean): string => (c ? '成立' : '【不成立】');
const out: string[] = [];
const A = state.agents.filter((x) => x.species === 'abyssal').sort((p, q) => p.id - q.id)[0];
const H = state.agents.filter((x) => x.species === 'highlander').sort((p, q) => p.id - q.id)[0];
if (!A || !H) throw new Error('海の民か山の民がいない（未検証）');
const food = (x: WorldAgent): number => rawFoodTotal(x.larder) + preservedFoodTotal(x.larder);

function pair(mother: WorldAgent, father: WorldAgent, mp: [number, number], fp: [number, number]): void {
  mother.sex = 'female';
  father.sex = 'male';
  for (const x of [mother, father]) {
    x.age = x.maxAge * 0.4; x.energy = 80; x.satiety = 80; x.cooldown = 0; x.gestationTimer = 0;
    x.partnerId = x === mother ? father.id : mother.id; x.cycleState = 'excursion'; x.dwelling = null;
  }
  mother.x = mp[0]; mother.y = mp[1]; father.x = fp[0]; father.y = fp[1];
  state.agents = [mother, father] as typeof state.agents;
  state.agentGrid = null;
}
// 拠点は子の領域（地形の段 0.34〜0.6。Family の CHILD_DOMAIN）の中に置く。世界の座標の y は地形の段ではない
const BASE = nearestInLevels(0.5, 0.45, 0.35, 0.59);
// 子の領域の外（高い段）と、世界の端（生成時の丸め 0.05 の外）
const OUT = nearestInLevels(BASE.x, BASE.y, 0.75, 1);
const EDGE_Y = WORLD_SPAN - 0.03;
const withBase = (mother: WorldAgent, father: WorldAgent): void => {
  const d = newDwelling(state, mother, BASE.x, BASE.y);
  moveIn(mother, d);
  moveIn(father, d);
};

// 1〜3（異種）：母は子の領域の外／世界の端、父は遠い
for (const [label, mp] of [['子の領域の外', [OUT.x, OUT.y]], ['世界の端', [0.3, EDGE_Y]]] as const) {
  pair(H, A, [mp[0], mp[1]], [mp[0] + 0.5, mp[1]]);
  withBase(H, A);
  H.gestationTimer = HUMAN_GESTATION_TICKS - 0.5; // この1回で満ちる
  const before = { h: food(H), a: food(A), partner: [H.partnerId, A.partnerId], cycle: [H.cycleState, A.cycleState], mx: H.x, my: H.y, spot: { x: H.x, y: H.y } };
  processReproduction(state, rng);
  const child = state.agents.find((x) => x.id !== H.id && x.id !== A.id);
  if (!child) { out.push(`1. 異種・母 ${label}：【不成立】子が生まれなかった`); continue; }
  const d = Math.hypot(child.x - H.x, child.y - H.y);
  out.push(`1. 異種・母 ${label}・父 ${f3(Math.hypot(A.x - H.x, A.y - H.y))} 離れ・母は拠点（${f3(BASE.x)},${f3(BASE.y)}）から ${f3(Math.hypot(H.x - BASE.x, H.y - BASE.y))} 離れた・母の地形の段 ${f3(levelOf(before.spot))}：子の位置 (${child.x.toFixed(3)}, ${child.y.toFixed(3)}) 母の位置 (${H.x.toFixed(3)}, ${H.y.toFixed(3)}) 距離 ${d.toExponential(1)} ${ok(d === 0 && H.x === before.mx && H.y === before.my)}`);
  out.push(`2. 異種：両親の蓄えの変化 ${(food(H) - before.h).toExponential(1)}／${(food(A) - before.a).toExponential(1)} ${ok(food(H) === before.h && food(A) === before.a)}`);
  out.push(`3. 異種：伴侶 ${before.partner.join('/')} → ${H.partnerId}/${A.partnerId}、cycleState ${before.cycle.join('/')} → ${H.cycleState}/${A.cycleState}、cooldown ${H.cooldown}/${A.cooldown} ${ok(H.partnerId === before.partner[0] && A.partnerId === before.partner[1] && H.cycleState === before.cycle[0] && A.cycleState === before.cycle[1] && H.cooldown === HUMAN_BIRTH_COOLDOWN && A.cooldown === HUMAN_BIRTH_COOLDOWN)}`);
  state.agents = [H, A] as typeof state.agents;
}
function f3(x: number): string { return x.toFixed(3); }

// 1・3（人間同士）：両者を人間の組として強制する（種族の差以外は同じ processReproduction を通す）
{
  const sH = H.species;
  const sA = A.species;
  H.species = 'human';
  A.species = 'human';
  pair(H, A, [OUT.x, OUT.y], [OUT.x + 0.5, OUT.y]);
  withBase(H, A);
  H.gestationTimer = HUMAN_GESTATION_TICKS;
  for (const x of [H, A]) for (const k of ['greens', 'meat', 'fish', 'grain'] as const) if (k in x.larder) (x.larder as unknown as Record<string, number>)[k] = 3;
  const mx = H.x, my = H.y;
  const pK = [H.partnerId, A.partnerId];
  const cy = [H.cycleState, A.cycleState];
  processReproduction(state, rng);
  const child = state.agents.find((x) => x.id !== H.id && x.id !== A.id);
  if (!child) out.push('1. 人間同士：（子が生まれなかった：難産の死などの分岐。未検証）');
  else {
    const d = Math.hypot(child.x - mx, child.y - my);
    out.push(`1. 人間同士・母は子の領域の外・父 ${f3(Math.hypot(A.x - H.x, A.y - H.y))} 離れ：子の位置 (${child.x.toFixed(3)}, ${child.y.toFixed(3)}) 母の位置 (${mx.toFixed(3)}, ${my.toFixed(3)}) 距離 ${d.toExponential(1)} ${ok(d === 0)}`);
    out.push(`3. 人間同士：伴侶 ${pK.join('/')} → ${H.partnerId}/${A.partnerId}、cycleState ${cy.join('/')} → ${H.cycleState}/${A.cycleState}、cooldown ${H.cooldown}/${A.cooldown}（HUMAN_BIRTH_COOLDOWN=${HUMAN_BIRTH_COOLDOWN}） ${ok(H.partnerId === pK[0] && A.partnerId === pK[1] && H.cycleState === cy[0] && A.cycleState === cy[1] && H.cooldown === HUMAN_BIRTH_COOLDOWN)}`);
  }
  H.species = sH;
  A.species = sA;
}

// 4・5：冷却と新しい懐胎
{
  pair(H, A, [BASE.x, BASE.y], [BASE.x + 0.01, BASE.y]);
  withBase(H, A);
  H.cooldown = 3;
  A.cooldown = 0;
  const conceptions0 = state.familyMeter.conceptions.length;
  const joined0 = state.family.basesJoined;
  const trace: string[] = [];
  let started = -1;
  for (let i = 0; i < 6; i++) {
    const cd = H.cooldown;
    processReproduction(state, rng);
    trace.push(`cd=${cd}→胎${H.gestationTimer > 0 ? '始まった' : '0'}`);
    if (H.gestationTimer > 0 && started < 0) started = cd;
    if (H.cooldown > 0) H.cooldown--; // 実走では decideTarget が毎Tick1減らす
    state.agents = [H, A] as typeof state.agents;
  }
  out.push(`4. 母の冷却 3→0 の間（父の冷却は0）：${trace.join('、')}。冷却の間に始まった懐胎 ${started > 0 ? '有り' : '無し'} ${ok(started <= 0)}`);
  out.push(`5. 冷却が終わった（cd=0）Tick で懐胎が始まった（既存の条件：そば・年齢・拠点が整っている）：${ok(started === 0)}（記録された懐胎 ${state.familyMeter.conceptions.length - conceptions0} 件、既存の拠点への移り込み ${state.family.basesJoined - joined0} 件）`);

  // 父だけが冷却中：母の冷却は0なので新しい懐胎は始まる（父の冷却は見ない）
  pair(H, A, [BASE.x, BASE.y], [BASE.x + 0.01, BASE.y]);
  withBase(H, A);
  A.cooldown = 50;
  H.cooldown = 0;
  processReproduction(state, rng);
  out.push(`5b. 父だけ冷却中（50）・母の冷却は0：懐胎が始まった ${H.gestationTimer > 0 ? '有り' : '無し'}（父の冷却は見ない取り決め） ${ok(H.gestationTimer > 0)}`);

  // 胎が始まっていれば、冷却中でも止まらない
  pair(H, A, [BASE.x, BASE.y], [BASE.x + 0.4, BASE.y + 0.45]);
  withBase(H, A);
  H.gestationTimer = 5;
  H.cooldown = 20;
  processReproduction(state, rng);
  out.push(`4b. すでに胎がある（gestationTimer=5）母に冷却20：胎は育つ（5 → ${H.gestationTimer.toFixed(1)}） ${ok(H.gestationTimer > 5)}`);
}

console.log('# 家族の因果の構造確認（強制した状態。実走の事例ではない）');
for (const l of out) console.log(l);
