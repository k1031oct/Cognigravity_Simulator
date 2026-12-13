/**
 * 貨幣相続（docs/necessities-commerce-spec-2026-12-11.md 7章）
 *
 * 人間が死んだとき、残った個人の塩貨を、生きている人間の子（motherId・fatherId で特定）へ均等に分ける。
 * 生きている子がいなければ、残った塩貨は消える。再分化は死ではないので相続しない。
 * 倉庫と市場をなくしたため（2章）、手元の蓄え（食料・品物・材）も同じく子へ均等に渡る（子がいなければ失われる）。
 * 相続で富が塩像化のしきい値を超えた子には、既存の規則（次の見直しで塩の像になる）がそのまま働く。
 */

import { isSocialBeing } from '../models/SpeciesSociety';
import { inheritLedger } from './TradeLedger';
import { passOnClothing } from './Exposure';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { WarehouseInventory } from '../models/EcosystemGrid';

function splitLarder(from: WarehouseInventory, heirs: WorldAgent[]): boolean {
  let moved = false;
  const share = 1 / heirs.length;
  for (const [k, v] of Object.entries(from) as [keyof WarehouseInventory, unknown][]) {
    if (typeof v === 'number') {
      if (v <= 0) continue;
      moved = true;
      for (const h of heirs) (h.larder[k] as number) += v * share;
      (from[k] as number) = 0;
    } else if (v && typeof v === 'object') {
      const rec = v as Record<string, number>;
      for (const id of Object.keys(rec)) {
        if (rec[id] <= 0) continue;
        moved = true;
        for (const h of heirs) (h.larder[k] as unknown as Record<string, number>)[id] += rec[id] * share;
        rec[id] = 0;
      }
    }
  }
  return moved;
}

/** 人間の死の直前に呼ぶ（a はまだ state.agents にいてよい） */
export function inheritOnDeath(state: SimulationWorldState, a: WorldAgent): void {
  const cs = state.commerce;
  const heirs = state.agents.filter((c) => c !== a && isSocialBeing(c) && c.energy > 0 && (c.motherId === a.id || c.fatherId === a.id));
  const coin = Math.max(0, a.wealth);
  a.wealth = 0;
  // 取引の覚え（台帳）は、書いた言葉の理解に応じて子へ受け継がれる（TradeLedger）
  inheritLedger(state, a, heirs);
  if (a.clothing > 0.1 && !passOnClothing(state, a, heirs)) state.necessities.clothingLostAtDeath++;
  if (heirs.length === 0) {
    cs.vanishedCoin += coin;
    return;
  }
  if (coin > 0) {
    cs.inheritances++;
    cs.inheritedCoin += coin;
    for (const h of heirs) h.wealth += coin / heirs.length;
  }
  if (splitLarder(a.larder, heirs)) cs.larderPassed++;
}
