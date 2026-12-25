/**
 * 食料調達の内訳（docs/threat-society-spec-2026-12-13.md「食料調達内訳の確認」）
 *
 * 種族ごとに、食べた食料を源泉（肉・バイオマス・自分の蓄え・家族の蓄え・買った・溜め場・施し）別に数える。
 * 外から数えるだけで、世界の内側の判断には使わない。蓄えから取った分のうち獣肉・干し肉は「肉」に数える。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { WarehouseInventory } from '../models/EcosystemGrid';
import { takeFood } from '../models/EcosystemGrid';
import type { FoodSource } from '../models/ThreatSocietyTypes';

export function noteFood(state: SimulationWorldState, eater: WorldAgent, source: FoodSource, amount: number): void {
  if (amount > 0) state.foodSources[eater.species][source] += amount;
}

const meatHeld = (l: WarehouseInventory): number => l.food.meat + l.food.cured_meat;

/** 蓄えから食べる（取った分のうち肉は「肉」、残りは source に数える）。戻り値は取れた量 */
export function eatFromLarder(state: SimulationWorldState, eater: WorldAgent, larder: WarehouseInventory, amount: number, source: 'stores' | 'kin' | 'place', kind?: 'raw' | 'preserved'): number {
  if (amount <= 0) return 0;
  const before = meatHeld(larder);
  const got = takeFood(larder, amount, kind);
  const meat = Math.max(0, before - meatHeld(larder));
  noteFood(state, eater, 'meat', meat);
  noteFood(state, eater, source, got - meat);
  return got;
}

/** 肉から先に食べる（狩った獲物を食料の中心にする海の民）。戻り値は取れた量 */
export function eatMeatFirst(state: SimulationWorldState, eater: WorldAgent, larder: WarehouseInventory, amount: number): number {
  let got = 0;
  for (const id of ['meat', 'cured_meat'] as const) {
    const take = Math.min(larder.food[id], amount - got);
    if (take <= 0) continue;
    larder.food[id] -= take;
    got += take;
  }
  noteFood(state, eater, 'meat', got);
  return got;
}
