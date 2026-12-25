/**
 * 場所への食料の蓄積（2026-12-25 正本指示 第1部の6(6)。世界の側の物だけ）
 *
 * 置かれた食料は、持ち主でなくその場所に残る物：重なれば同じ蓄えになり、手元の食料と同じ速さで傷み、なくなれば消える。
 * 置ける・取れるのは、本人がその場（Venues.AT_VENUE_M 以内）にいる時だけ。取るにはその場で気づく（既存の Sight.goodsReach）ことが要る。
 * 誰が置くか・いつ取り崩すかは民の側（engine/PlaceStoring）。乱数は使わない。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import type { WorldAgent } from '../../models/WorldAgent';
import type { FoodStore } from '../../models/SpaceTypes';
import { FOOD_ITEMS } from '../../data/foodItems';
import { addFood, createInitialWarehouse, decayFoodPerTick } from '../../models/EcosystemGrid';
import { isAt } from '../Venues';
import { goodsReach } from './Sight';

export const storeTotal = (s: FoodStore): number => FOOD_ITEMS.reduce((t, f) => t + s.goods.food[f.id], 0);

/** 本人がいまいる場の蓄えのうち、いちばん近いもの（なければ null） */
export function storeHere(state: SimulationWorldState, a: WorldAgent): FoodStore | null {
  let best: FoodStore | null = null;
  let bd = Infinity;
  for (const s of state.space.stores.list) {
    if (!isAt(state, a, s)) continue;
    const d = Math.hypot(s.x - a.x, s.y - a.y);
    if (d < bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}

/** 本人の手元の食料から amount までを、いまいる場所に置く。置いた蓄えと量を返す */
export function depositHere(state: SimulationWorldState, a: WorldAgent, amount: number): { store: FoodStore; put: number } | null {
  const st = state.space.stores;
  let left = amount;
  let s = storeHere(state, a);
  if (!s) {
    s = { id: st.nextId++, x: a.x, y: a.y, goods: createInitialWarehouse(), since: state.tick, puts: 0, takes: 0 };
    st.list.push(s);
    st.stats.made++;
  }
  // 長く持つ物（保存食）から先に置く：手元には傷みやすい物を残して先に食べる
  for (let i = FOOD_ITEMS.length - 1; i >= 0 && left > 1e-9; i--) {
    const id = FOOD_ITEMS[i].id;
    const take = Math.min(a.larder.food[id], left);
    if (take <= 0) continue;
    a.larder.food[id] -= take;
    addFood(s.goods, id, take);
    left -= take;
  }
  const put = amount - left;
  if (put <= 1e-9) return null;
  s.puts++;
  st.stats.puts[a.species]++;
  st.stats.put[a.species] += put;
  return { store: s, put };
}

/** その場の、本人が気づいている蓄え */
export function noticedStore(state: SimulationWorldState, a: WorldAgent): FoodStore | null {
  const s = state.space.stores.list.length > 0 ? storeHere(state, a) : null;
  return s && Math.hypot(s.x - a.x, s.y - a.y) <= goodsReach(state, a, s.x, s.y) ? s : null;
}

/** 取り崩したことを数える（食べた・手元へ移した） */
export function noteTaken(state: SimulationWorldState, a: WorldAgent, s: FoodStore, amount: number): void {
  if (amount <= 1e-9) return;
  s.takes++;
  const st = state.space.stores.stats;
  st.takes[a.species]++;
  st.taken[a.species] += amount;
}

/** 毎拍：置かれた食料は手元の食料と同じ速さで傷み、空になった蓄えは消える */
export function stepStores(state: SimulationWorldState): void {
  const st = state.space.stores;
  if (st.list.length === 0) return;
  for (const s of st.list) {
    const before = storeTotal(s);
    decayFoodPerTick(s.goods);
    st.stats.rotted += before - storeTotal(s);
  }
  const kept = st.list.filter((s) => storeTotal(s) > 0);
  if (kept.length < st.list.length) {
    st.stats.emptied += st.list.length - kept.length;
    st.list = kept;
  }
}
