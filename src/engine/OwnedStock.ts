/**
 * 持ち主と場所のある在庫（docs/human-emergence-causal-repair-spec-2026-12-14.md 第1段階「世界倉庫の廃止」）
 *
 * 原料・食料・製品・塩貨は、採取者・保管者・住まい・工房の本人の手元（WorldAgent.larder）にだけある。
 * state.warehouse と集落の倉庫（LocalEconomy）は社会の因果から外し、住民判断と在庫の出入りに使わない。
 * 作り手は、知る供給者（見える範囲の持ち主）から買う、自分で採る、不足で止まる、のいずれかを選ぶ。
 * 乱数は使わない（候補は索引の順、近い順）。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { WarehouseInventory } from '../models/EcosystemGrid';
import { nearbyAgents } from './InformationPropagation';
import { metersToNorm } from '../data/worldScale';
import { isSocialBeing } from '../models/SpeciesSociety';
import { noteCausal } from './EmergenceMeter';
import { noteDemand } from './JobDemand';
import type { JobId } from '../data/ecologyAndIndustries';

export type RawField = 'materials' | 'rawShiohaku' | 'mistMoss' | 'reeds' | 'herbs' | 'coral';

/** 原料1単位の言い値（仮。売り手の手持ちが多いほど安い） */
const RAW_BASE_PRICE: Record<RawField, number> = {
  materials: 0.6,
  rawShiohaku: 1.2,
  mistMoss: 0.4,
  reeds: 0.3,
  herbs: 0.5,
  coral: 0.8,
};
/** 原料を作る・採る働き方（不足を見た作り手が覚える需要の行き先） */
const RAW_SOURCE_JOB: Record<RawField, JobId> = {
  materials: 'forester',
  rawShiohaku: 'aquaculturist',
  mistMoss: 'farmer',
  reeds: 'forester',
  herbs: 'farmer',
  coral: 'fisher_hunter',
};
/** 原料の買い付けに歩いて届く距離（m） */
const RAW_REACH_M = 400;
/** 売り手が自分の分として残す量 */
const KEEP = 0.5;

/**
 * 見える範囲の持ち主から原料を買い、買い手の手元へ移す。買えた量を返す。
 * 一人も持ち主がいなければ、不足として本人の需要の記憶に残す
 */
export function buyRaw(state: SimulationWorldState, buyer: WorldAgent, field: RawField, want: number, route: string): number {
  if (want <= 1e-6) return 0;
  const r = metersToNorm(state.scale, RAW_REACH_M);
  const sellers = nearbyAgents(state, buyer.x, buyer.y, r)
    .filter((s) => s !== buyer && isSocialBeing(s) && s.larder[field] > KEEP && Math.hypot(s.x - buyer.x, s.y - buyer.y) <= r)
    .sort((p, q) => Math.hypot(p.x - buyer.x, p.y - buyer.y) - Math.hypot(q.x - buyer.x, q.y - buyer.y) || p.id - q.id);
  let got = 0;
  for (const s of sellers) {
    if (got >= want - 1e-6) break;
    const price = RAW_BASE_PRICE[field] * (1 + 1 / (1 + s.larder[field]));
    const qty = Math.min(want - got, s.larder[field] - KEEP, buyer.wealth / price);
    if (qty <= 1e-6) {
      noteCausal(state, `work:${route}:払えず`);
      break;
    }
    const pay = buyer.spend(qty * price);
    s.wealth += pay;
    s.larder[field] -= qty;
    buyer.larder[field] += qty;
    got += qty;
    noteCausal(state, `stock:${field}を買った`);
  }
  if (got <= 1e-6) {
    noteCausal(state, `work:${route}:原料不足で停止`);
    if (sellers.length === 0) noteDemand(state, buyer, RAW_SOURCE_JOB[field], 0.3, '原料の不足');
  }
  return got;
}

/** 手元から使う（足りなければ見える持ち主から買い足す）。使えた量を返す */
export function useOwnOrBuy(state: SimulationWorldState, a: WorldAgent, field: RawField, want: number, route: string): number {
  const own = Math.min(a.larder[field], want);
  if (own < want - 1e-6) buyRaw(state, a, field, want - own, route);
  const use = Math.min(a.larder[field], want);
  a.larder[field] -= use;
  return use;
}

/** 持ち主のいなくなった塩貨・品（組織の解散など）：持ち主不在の在庫は残さず、失われた量を数える */
export function lostWithoutOwner(state: SimulationWorldState, what: string, amount: number): void {
  if (amount > 1e-6) noteCausal(state, `stock:持ち主なく失われた:${what}`, 1);
}

/** 在庫の欄の型（larder と同じ形） */
export type Stock = WarehouseInventory;
