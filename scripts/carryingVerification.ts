/**
 * 運ぶことの場面検証（docs/necessities-commerce-spec-2026-12-11.md 3〜4章）
 *
 * - 買い出し：近くで食料を買えなかった人が、前に買えた場所へ歩いて行き、買った食料を自分の蓄えに入れて持ち帰る
 * - 運び売り：遠くから買いに来た人がいた売り手は、売れ残った余りをその人の住む所へ運んで売る
 * - 成功が重なると運ぶ担い手になり、同じ区画どうしの道中が重なると足の街道になる
 * - 塩貨と食料は運ぶ間も保たれる（移るだけ）。同じ場面は同じ結果になる（決定性）
 */

import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import { preservedFoodTotal, rawFoodTotal } from '../src/models/EcosystemGrid';
import { FOOT_ROAD_TRIPS } from '../src/models/CommerceTypes';
import { processCarrying } from '../src/engine/Carrying';
import { buyFood } from '../src/engine/Trade';
import { metersToNorm } from '../src/data/worldScale';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

function person(state: SimulationWorldState, rng: SeededRandom, x: number, y: number): WorldAgent {
  const a = new WorldAgent(state.nextId++, 'human', x, y, state, rng);
  a.age = a.maxAge * 0.4;
  a.energy = 95;
  a.x = x;
  a.y = y;
  a.homeX = x;
  a.homeY = y;
  a.job = null;
  state.agents.push(a);
  return a;
}

const food = (a: WorldAgent): number => rawFoodTotal(a.larder) + preservedFoodTotal(a.larder);
const totalFood = (s: SimulationWorldState): number => s.agents.reduce((t, a) => t + food(a), 0);
const totalCoin = (s: SimulationWorldState): number => s.agents.reduce((t, a) => t + a.wealth, 0);

/** 務めの行き先へ一直線に歩かせる（行動の経路は使わず、運ぶことだけを進める） */
function walk(state: SimulationWorldState, ticks: number, step: number): void {
  for (let i = 0; i < ticks; i++) {
    state.tick++;
    for (const a of state.agents) {
      if (!a.task) continue;
      const dx = a.task.x - a.x;
      const dy = a.task.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d <= step) {
        a.x = a.task.x;
        a.y = a.task.y;
      } else {
        a.x += (dx / d) * step;
        a.y += (dy / d) * step;
      }
    }
    processCarrying(state);
  }
}

function scenario(seed: number): { text: string; key: string } {
  const state = createInitialWorldState(seed);
  state.agents = [];
  const rng = new SeededRandom(seed);
  const far = metersToNorm(state.scale, 3500);
  // 西の浜の作り手と、3.5km 東の内陸の人
  const seller = person(state, rng, 0.2, 0.45);
  const buyer = person(state, rng, 0.2 + far, 0.45);
  seller.larder.food.fish = 30;
  seller.wealth = 0;
  buyer.wealth = 20;
  buyer.satiety = 40;
  const food0 = totalFood(state);
  const coin0 = totalCoin(state);

  // 1. 近くに売り手がいない：買えずに、そのことを覚える
  assert(buyFood(state, buyer, 0.5, 0.5) === 0 && buyer.noSellerTick === state.tick, '遠くの売り手から買えてしまうか、買えなかったことを覚えていません');
  // 前に浜で買えたことがある（その時、売り手は遠くの人が来たと知る）
  const bx = buyer.x;
  buyer.x = seller.x;
  buyer.y = seller.y;
  assert(buyFood(state, buyer, 0.3, 1) > 0, '浜で食料が買えません');
  buyer.x = bx;
  buyer.y = seller.homeY;
  assert(buyer.foodSource !== null && seller.demandAt !== null, '買えた場所・遠くの買い手の住まいが覚えられていません');
  buyer.noSellerTick = state.tick;

  // 2. 買い出し：歩いて行き、買って、持ち帰る
  const step = metersToNorm(state.scale, 120);
  const before = food(buyer);
  let fetched = false;
  for (let i = 0; i < 200 && !fetched; i++) {
    walk(state, 1, step);
    fetched = state.commerce.carry.fetchOk > 0 && buyer.trip === null;
  }
  assert(state.commerce.carry.fetchTrips === 1 && fetched, '近くで買えなかった人が、前に買えた場所へ買い出しに行って帰ってきません');
  assert(food(buyer) > before && Math.hypot(buyer.x - buyer.homeX, buyer.y - buyer.homeY) < metersToNorm(state.scale, 100), '買った食料を蓄えに入れて家へ持ち帰っていません');
  const fetchText = `買い出し ${(food(buyer) - before).toFixed(1)}を持ち帰る（往復${(state.commerce.carry.tripMeters / 1000).toFixed(1)}km・体力${state.commerce.carry.tripEnergy.toFixed(1)}）`;

  // 3. 運び売り：売れ残った売り手が、足りない所へ余りを運んで売る。成功が重なると担い手になる
  const hungry: WorldAgent[] = [];
  for (let k = 0; k < 4; k++) {
    const h = person(state, rng, buyer.homeX + metersToNorm(state.scale, 30 * (k + 1)), buyer.homeY);
    h.wealth = 30;
    hungry.push(h);
  }
  for (let round = 0; round < 3; round++) {
    seller.larder.food.fish += 10;
    seller.lastSoldTick = state.tick - 9999; // 売れ残っている
    seller.demandAt = { x: buyer.homeX, y: buyer.homeY, tick: state.tick };
    let done = false;
    const okBefore = state.commerce.carry.carryOk;
    for (let i = 0; i < 260 && !done; i++) {
      walk(state, 1, step);
      // 着いた先で、腹を空かせた人がいつものように近くの売り手から買う
      if (seller.trip?.phase === 'stay') for (const h of hungry) buyFood(state, h, 1, 1);
      done = seller.trip === null && state.commerce.carry.carryTrips === round + 1;
    }
    assert(done && state.commerce.carry.carryOk === okBefore + 1, `運び売り ${round + 1} 回目が成功しません`);
  }
  assert(seller.carrier && state.commerce.carry.carriersBorn === 1, '運び売りの成功が重なっても担い手になりません');
  assert(Math.abs(totalCoin(state) - coin0 - hungry.length * 30) < 1e-6, '運ぶ間に塩貨が増減しています');
  const food1 = totalFood(state);
  assert(food1 <= food0 + 30 + 1e-6, '運ぶ間に食料が増えています');

  // 4. 同じ区画どうしの道中が重なると足の街道になる
  for (let k = 0; k < FOOT_ROAD_TRIPS && state.commerce.carry.footRoads === 0; k++) {
    buyer.noSellerTick = state.tick;
    buyer.satiety = 30;
    buyer.larder.food.fish = 0;
    buyer.wealth = 20;
    for (let i = 0; i < 200; i++) {
      walk(state, 1, step);
      if (buyer.trip === null && state.commerce.carry.fetchTrips > k + 1) break;
      if (buyer.trip === null && (state.tick % 5) === 4) buyer.noSellerTick = state.tick;
    }
    seller.larder.food.fish += 4;
  }
  const cs = state.commerce.carry;
  assert(cs.footRoads === 1, `繰り返しの道中が足の街道になりません（往復 ${cs.fetchTrips + cs.carryTrips}）`);
  return {
    text: `${fetchText}、運び売り ${cs.carryOk}回成功（売れた ${cs.carrySold.toFixed(1)}）→ 担い手に、道中 ${cs.fetchTrips + cs.carryTrips}回で足の街道 ${cs.footRoads}`,
    key: `${cs.fetchTrips}|${cs.fetchOk}|${cs.carryOk}|${cs.carrySold.toFixed(6)}|${cs.tripEnergy.toFixed(6)}|${food(buyer).toFixed(6)}|${seller.wealth.toFixed(6)}`,
  };
}

export function runCarryingVerification(): void {
  const a = scenario(7);
  const b = scenario(7);
  assert(a.key === b.key, '同じ場面で運ぶことの結果が食い違います（決定性）');
  console.log(`[OK] 運ぶこと：${a.text}。塩貨と食料は移るだけ、決定性 OK`);
}
