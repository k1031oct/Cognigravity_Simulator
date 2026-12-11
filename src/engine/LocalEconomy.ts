/**
 * 領域ごとの暮らし向き（倉庫・食料事情・市場）
 *
 * 酒場のある「都市」の領域（と、どの領域にも住んでいない人）は、これまでどおり世界の状態そのもの
 * （state.warehouse など）を倉庫と市場として使う。酒場から離れた集落・街は、自分の倉庫・食料事情・
 * 市場（LocalEconomy）を持つ。
 *
 * 経済の処理はこれまで state のフィールドを読み書きしてきたので、書き換えずに使えるよう、
 * 領域の番になったら state のフィールドをその領域のものに入れ替えて（withEconomy）処理し、終わったら戻す。
 * 職業・食事・生産のように「その経済に属する人」を数える処理は、入れ替えの間だけ
 * isWorkingHuman / isFedHuman が経済の範囲（inEconomyScope）の人だけを返す。
 *
 * 自分の経済を持つ領域が一つもなければ、入れ替えも範囲の絞り込みも行わず、
 * これまでとまったく同じ処理になる。
 *
 * 塩貨と品物は無から生まれも消えもしない：領域が経済を持つときは都市の在庫から人数の割合で分けてもらい、
 * 経済を手放すとき（廃墟・合流・都市の領域になる）は在庫と金庫を都市へ戻す。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { WarehouseInventory } from '../models/EcosystemGrid';
import type { Territory } from '../models/TerritoryTypes';
import type { FoodRegime } from './PopulationCarryingCapacity';
import type { ConflictType } from '../data/conflictsAndCommunities';

/** 領域ごとに持つ、暮らし向きのフィールド（SimulationWorldState の同名フィールドと同じ形） */
export interface LocalEconomy {
  warehouse: WarehouseInventory;
  foodSufficiency: number;
  foodSufficiencyFelt: number;
  foodInflowDaily: number;
  foodInflowThisTick: number;
  foodRegime: FoodRegime;
  menRationFactor: number;
  maternalFoodSufficiency: number;
  maternalFoodRegime: FoodRegime;
  lastFedHumans: number;
  /** 抗争の火種（街ごとに溜まる。ConflictAndCommunityEngine） */
  conflictFuse: Record<ConflictType, number>;
}

const ECONOMY_KEYS = [
  'warehouse',
  'foodSufficiency',
  'foodSufficiencyFelt',
  'foodInflowDaily',
  'foodInflowThisTick',
  'foodRegime',
  'menRationFactor',
  'maternalFoodSufficiency',
  'maternalFoodRegime',
  'lastFedHumans',
  'conflictFuse',
] as const satisfies readonly (keyof LocalEconomy)[];

function copyEconomy(from: LocalEconomy, to: LocalEconomy): void {
  for (const k of ECONOMY_KEYS) (to as unknown as Record<string, unknown>)[k] = from[k];
}

/* ───────────── 経済の範囲（入れ替えの間だけ、その経済に属する人だけを数える） ───────────── */

let scope: ((a: WorldAgent) => boolean) | null = null;
/** いま入れ替えている経済の領域（都市なら null） */
let current: Territory | null = null;

/** いま処理している経済の領域（都市・入れ替えの外では null。ログに地名を添えるため） */
export function currentEconomyTerritory(): Territory | null {
  return current;
}

/** いま処理している経済に属する人か（入れ替えの外では常に true） */
export function inEconomyScope(a: WorldAgent): boolean {
  return scope === null || scope(a);
}

/* ───────────── 誰がどの経済に属するか ───────────── */

/** 自分の経済を持つ領域（酒場から離れた、生きている集落・街） */
export function ownsEconomy(t: Territory): boolean {
  return t.economy !== null && t.ruinTick === null;
}

/** 個体が属する経済の領域（都市の経済なら null） */
export function economyTerritoryOf(state: SimulationWorldState, a: WorldAgent): Territory | null {
  if (a.territoryId === null || !state.hasLocalEconomies) return null;
  const t = state.territories.find((x) => x.id === a.territoryId);
  return t && ownsEconomy(t) ? t : null;
}

/** 個体の倉庫・市場（都市なら state そのもの。読むだけの用途に） */
export function economyOf(state: SimulationWorldState, a: WorldAgent): LocalEconomy {
  return economyTerritoryOf(state, a)?.economy ?? state;
}

/* ───────────── 入れ替え ───────────── */

/**
 * 領域 t の経済を state に入れて fn を実行し、終わったら書き戻して都市の経済に戻す。
 * t が null（都市）なら、そのまま fn を実行する。members を渡すと、その間は範囲をその人たちに絞る。
 */
export function withEconomy<T>(
  state: SimulationWorldState,
  t: Territory | null,
  fn: () => T,
  members: ((a: WorldAgent) => boolean) | null = null
): T {
  const prevScope = scope;
  if (!t || !t.economy) {
    scope = members ?? prevScope;
    try {
      return fn();
    } finally {
      scope = prevScope;
    }
  }
  const city = {} as LocalEconomy;
  const prevCurrent = current;
  copyEconomy(state, city);
  copyEconomy(t.economy, state);
  scope = members ?? prevScope;
  current = t;
  try {
    return fn();
  } finally {
    copyEconomy(state, t.economy);
    copyEconomy(city, state);
    scope = prevScope;
    current = prevCurrent;
  }
}

/** 個体の経済に入れ替えて fn を実行する（範囲は絞らない） */
export function withAgentEconomy<T>(state: SimulationWorldState, a: WorldAgent, fn: () => T): T {
  const t = economyTerritoryOf(state, a);
  return t ? withEconomy(state, t, fn) : fn();
}

/** 個体の経済に入れ替え、範囲もその経済の人に絞って fn を実行する（売り手・作り手を同じ領域から選ぶとき） */
export function withAgentEconomyScoped<T>(state: SimulationWorldState, a: WorldAgent, fn: () => T): T {
  const t = economyTerritoryOf(state, a);
  if (t) return withEconomy(state, t, fn, (x) => x.territoryId === t.id);
  const owners = new Set(state.territories.filter(ownsEconomy).map((x) => x.id));
  return withEconomy(state, null, fn, (x) => x.territoryId === null || !owners.has(x.territoryId));
}

/**
 * 経済ごとに fn を実行する：まず都市（どの経済の領域にも属さない人）、次に領域を id の順に。
 * 自分の経済を持つ領域がなければ、範囲を絞らずに一度だけ実行する（これまでと同じ）。
 */
export function forEachEconomy(state: SimulationWorldState, fn: () => void): void {
  const owners = state.hasLocalEconomies ? state.territories.filter(ownsEconomy) : [];
  if (owners.length === 0) {
    fn();
    return;
  }
  const ownerIds = new Set(owners.map((t) => t.id));
  withEconomy(state, null, fn, (a) => a.territoryId === null || !ownerIds.has(a.territoryId));
  for (const t of owners) withEconomy(state, t, fn, (a) => a.territoryId === t.id);
}

/* ───────────── 経済を持つ・手放す ───────────── */

/** 倉庫の在庫を share の割合だけ from から to へ移す（数値の在庫すべて） */
function moveWarehouse(from: WarehouseInventory, to: WarehouseInventory, share: number): void {
  const f = from as unknown as Record<string, unknown>;
  const t = to as unknown as Record<string, unknown>;
  for (const key of Object.keys(f)) {
    const v = f[key];
    if (typeof v === 'number') {
      const moved = v * share;
      f[key] = v - moved;
      t[key] = (t[key] as number) + moved;
    } else if (v && typeof v === 'object') {
      const fo = v as Record<string, unknown>;
      const to2 = t[key] as Record<string, unknown>;
      for (const k2 of Object.keys(fo)) {
        if (typeof fo[k2] !== 'number') continue;
        const moved = (fo[k2] as number) * share;
        fo[k2] = (fo[k2] as number) - moved;
        to2[k2] = (to2[k2] as number) + moved;
      }
    }
  }
}

function moveStocks(from: LocalEconomy, to: LocalEconomy, share: number): void {
  moveWarehouse(from.warehouse, to.warehouse, share);
}

/**
 * 領域の見直しのあとに呼ぶ。酒場を含む領域（いちばん集まり場が酒場に近いもの）は都市の経済を使い、
 * それ以外の生きている領域は自分の経済を持つ。持ち始める領域は都市の在庫を人数の割合で分けてもらい、
 * 手放す領域（廃墟・都市になった領域）は在庫を都市へ戻す。合わさって消えた領域の在庫は reviewTerritories が戻す。
 */
export function syncLocalEconomies(state: SimulationWorldState): void {
  // 領域に自動で付く倉庫と市場は廃止した（必需品と商売 2章）。物は人が持ち、売り買いは個体同士で成る。
  // 以前の版の状態から続けても、持っている経済は都市へ戻して手放す
  for (const t of state.territories) if (t.economy) releaseEconomy(state, t);
  state.hasLocalEconomies = false;
}

/** 領域の経済を手放し、在庫と金庫を都市へ戻す */
export function releaseEconomy(state: SimulationWorldState, t: Territory): void {
  if (!t.economy) return;
  moveStocks(t.economy, state, 1);
  t.economy = null;
}

/** 経済を持つ領域の倉庫も含めた在庫の合計（CSV 用） */
export function allEconomies(state: SimulationWorldState): LocalEconomy[] {
  return [state, ...state.territories.filter(ownsEconomy).map((t) => t.economy!)];
}
