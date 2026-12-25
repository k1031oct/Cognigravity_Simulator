/**
 * 余った食料を運んで蓄える（2026-12-25 正本指示 第2部：対策B 場所への蓄積）
 *
 * 「戻ると得をする場所」を作る：その場で食べ切らない食料を、本人の覚えている戻る場所へ運んで置き、腹が減った時にその場で取り崩す。
 *  - 運ぶ人と時：本人が食べ終えた時だけ。海・山の民は、伴侶と結ばれた場所（拠点。本人の記憶 bondX・bondY）を持ち、故郷の食料帯で食欲の線まで食べた採食の往復の帰り。
 *    人間は、自給の往復（SelfProvision）で採れた分のうち、本人と養う家族の当面の分を超えた残り
 *  - 置く場所：本人の記憶の拠点（伴侶のいる民は結ばれた場所、人間は自分の住まい）だけ。世界の蓄えの一覧からは選ばない
 *  - 量：自給の往復と同じ目安（二人の1日分の1.5倍）まで、運べるのは持てる重さ（space/Load）と HAUL_MAX_KG の小さい方
 *  - 取り崩し：その場にいて気づいている時、食事の足りない分だけ。人間は、自分が置いた覚えのある蓄えが残っていそうなら、採りに出る前にそこへ取りに戻る
 * 判断の材料は本人の知覚・記憶・身体・履歴だけ。W・推測・申し出・B-04 には触れない。運ぶ間の歩み・疲れ・荷の重さは既存の仕組み（AgentMotion・Load・BaseBuilding.aimAt）のまま。乱数は使わない。
 */

import { lifeBeats } from '../data/timeScale';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Point2D } from '../models/types';
import { SPECIES_FOOD_ITEM } from '../data/foodItems';
import { FOOD_UNIT_KG } from '../data/materials';
import { harvestProduct } from '../models/EcosystemGrid';
import { partsTaker, reachableBands } from './Harvesting';
import { isAt } from './Venues';
import { aimAt } from './BaseBuilding';
import { eatFromLarder } from './FoodSources';
import { depositHere, noteTaken, noticedStore, storeTotal } from './space/FoodStores';
import { fitLoad, noteHaul } from './space/Load';
import { takeFood } from '../models/EcosystemGrid';
import { SEA_BANDS } from './NativeMetabolism';
import { foodHeld } from './Trade';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';

/** 食料を運ぶ荷の上限（kg。2026-12-25 正本指示の運搬の上限） */
const HAUL_MAX_KG = 7;
/** 持ち帰りたい量：二人の1日分の何倍か（SelfProvision の持ち帰りの目安と同じ） */
const HAUL_DAYS = 1.5;
/** 採る速さ：食事1回（生活日の10分の1）に1日分の半分（NativeMetabolism の食べる速さと同じ）と、採り続ける長さの上限（SelfProvision と同じ） */
const GATHER_PER_BEAT = 0.5 / lifeBeats(4);
const GATHER_BEATS = lifeBeats(10);
/** 採る1拍の体力の費え（SelfProvision と同じ） */
const GATHER_ENERGY = 0.25 / lifeBeats(1);
/** 覚えている蓄えを、なくなったとみなす量 */
const EMPTY = 0.05;
/** 生の食料の1日の残り方の見込み */
const RAW_KEEP_PER_DAY = 0.65;

/** 運んでいる荷：量（単位）・持ち始めた拍・採った拍の数 */
export interface StoreHaul {
  units: number;
  start: number;
  worked: number;
  full: boolean;
  /** いま向かっている拠点（本人の記憶）と、そう決めた拍 */
  to?: Point2D;
  toTick?: number;
}
/** 自分が置いた蓄えの覚え：場所・最後に見た時の量・その拍 */
export interface StoreNote {
  x: number;
  y: number;
  left: number;
  tick: number;
}

/** 運べる単位の上限 */
const capUnits = (state: SimulationWorldState, a: WorldAgent, want: number): number =>
  fitLoad(state, a, 'store', Math.min(want, HAUL_MAX_KG / FOOD_UNIT_KG.fish), FOOD_UNIT_KG.fish);

/**
 * 食べ終えた海の民が、帰る前に、食べる所で持ち帰る分を採る。採っている間は true（その場に留まる）。
 * needOf は1日の食べる量（本人の体。伴侶の分は、本人の体の量と同じと見込む：伴侶の体は読まない）
 */
export function gatherSurplus(state: SimulationWorldState, a: WorldAgent, dailyNeed: number): boolean {
  if (!a.bondSet || a.spatial.trapped) return false;
  const st = state.space.stores.stats;
  a.storeHaul ??= { units: 0, start: state.tick, worked: 0, full: false };
  const h = a.storeHaul;
  if (h.full) return false;
  const target = dailyNeed * 2 * HAUL_DAYS;
  // 既に背負っている分は、持てる重さ（loadKg）に入っている
  const want = Math.min(dailyNeed * GATHER_PER_BEAT, target - h.units, HAUL_MAX_KG / FOOD_UNIT_KG.fish - h.units);
  const take = want > 1e-6 ? capUnits(state, a, want) : 0;
  const bands = SEA_BANDS.filter((b) => reachableBands(a).includes(b));
  if (take <= 1e-6 || h.worked >= GATHER_BEATS || bands.length === 0) {
    h.full = true;
    if (h.units > 0) {
      st.hauls[a.species]++;
      noteHaul(state, a, 'store', h.units * FOOD_UNIT_KG.fish);
    }
    return false;
  }
  const parts = partsTaker(state, a, 'forage');
  const got = harvestProduct(state.ecosystem, 'rawFood', take, (id, amount) => {
    a.larder.food[SPECIES_FOOD_ITEM[id] ?? 'greens'] += amount;
    parts(id, amount);
  }, bands);
  h.worked++;
  h.units += got;
  a.energy = Math.max(0, a.energy - GATHER_ENERGY);
  // 採れなくなったら（台帳の枯渇）、次の拍に締めて運び始める
  if (got <= 1e-6) h.worked = GATHER_BEATS;
  return true;
}

/** 荷を持って覚えている拠点へ戻る一歩。着いたら置いて null（荷がなければ null） */
export function carryToStore(state: SimulationWorldState, a: WorldAgent, to: Point2D): Point2D | null {
  const h = a.storeHaul;
  if (!h) return null;
  const units = Math.min(h.units, foodHeld(a));
  if (units <= EMPTY) {
    a.storeHaul = null;
    return null;
  }
  if (!isAt(state, a, to)) {
    a.intent = '余った食料を拠点へ運ぶ';
    h.to = { x: to.x, y: to.y };
    h.toTick = state.tick;
    return aimAt(a, to, false);
  }
  putDown(state, a, units);
  return null;
}

/**
 * 歩いている間（動作の Tick ごと）：直前の拍に拠点へ運ぶと決めた人が、その拠点に着いたら、そこで置く。
 * 着いたとみなす距離も置き方も拍の判断（carryToStore）と同じで、見る回数だけが違う。ほかの用事に移った拍の間は見ない
 */
export function storeOnArrival(state: SimulationWorldState, a: WorldAgent): void {
  const h = a.storeHaul;
  if (!h?.to || h.toTick !== state.tick || !isAt(state, a, h.to)) return;
  const units = Math.min(h.units, foodHeld(a));
  if (units <= EMPTY) return;
  putDown(state, a, units);
  state.space.stats.putsOnWay++;
}

function putDown(state: SimulationWorldState, a: WorldAgent, units: number): void {
  const h = a.storeHaul;
  a.storeHaul = null;
  const done = depositHere(state, a, units);
  if (!done) return;
  a.storeNote = { x: done.store.x, y: done.store.y, left: storeTotal(done.store), tick: state.tick };
  if (h) state.space.stores.stats.haulBeats += state.tick - h.start;
}

/** 食事：その場で気づいている蓄えから、足りない分を食べる。食べた量を返す */
export function eatFromPlace(state: SimulationWorldState, a: WorldAgent, want: number): number {
  if (want <= 1e-9) return 0;
  const s = noticedStore(state, a);
  if (!s) return 0;
  const got = eatFromLarder(state, a, s.goods, want, 'place');
  noteTaken(state, a, s, got);
  remember(a, s.x, s.y, storeTotal(s), state.tick);
  return got;
}

/** 自分の覚えている蓄えを、いま見た量に直す */
function remember(a: WorldAgent, x: number, y: number, left: number, tick: number): void {
  if (a.storeNote && a.storeNote.x === x && a.storeNote.y === y) a.storeNote = left > EMPTY ? { x, y, left, tick } : null;
}

/** 人間：自給の往復で採れた分のうち、本人と家族の当面の分（keep）を超えた残りを、住まいへ運ぶ荷にする */
export function haulFromTrip(state: SimulationWorldState, a: WorldAgent, got: number, keep: number): void {
  if (!a.dwelling || a.storeHaul) return;
  const extra = Math.min(got, foodHeld(a) - keep);
  if (extra <= EMPTY) return;
  const units = capUnits(state, a, extra);
  if (units <= EMPTY) return;
  a.storeHaul = { units, start: state.tick, worked: 0, full: true };
  state.space.stores.stats.hauls[a.species]++;
  noteHaul(state, a, 'store', units * FOOD_UNIT_KG.fish);
}

/**
 * 人間の一歩（自給より先に呼ぶ）：荷があれば住まいへ運んで置く。当面の食料が足りず（short）、自分の置いた蓄えを覚えていれば、採りに出る前に取りに戻る。
 * 行き先がなければ null
 */
export function storeStep(state: SimulationWorldState, a: WorldAgent, short: () => number): Point2D | null {
  if (a.storeHaul) {
    if (!a.dwelling) a.storeHaul = null;
    else {
      const p = carryToStore(state, a, a.dwelling);
      if (p) return p;
    }
  }
  const n = a.storeNote;
  if (!n) return null;
  // 日がたてば傷んでなくなっていると見込む（生の食料は1日に約35%傷む。models/EcosystemGrid）。見込みが残らない古い覚えは捨てる
  if (n.left * Math.pow(RAW_KEEP_PER_DAY, (state.tick - n.tick) / FOOD_DAY_TICKS) <= EMPTY) {
    a.storeNote = null;
    return null;
  }
  const need = short();
  if (need <= 0) return null;
  if (!isAt(state, a, n)) {
    a.intent = '蓄えておいた食料を取りに戻る';
    return aimAt(a, n, false);
  }
  const s = noticedStore(state, a);
  if (!s) {
    // 着いて見たら残っていなかった
    a.storeNote = null;
    return null;
  }
  const units = Math.min(need, storeTotal(s));
  const before = { ...s.goods.food };
  const got = takeFood(s.goods, units);
  for (const k of Object.keys(before) as (keyof typeof before)[]) a.larder.food[k] += before[k] - s.goods.food[k];
  noteTaken(state, a, s, got);
  remember(a, s.x, s.y, storeTotal(s), state.tick);
  return null;
}
