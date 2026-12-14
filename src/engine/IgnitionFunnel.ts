/**
 * 着火漏斗の測定（測定器のみ。シミュレーションの判断へ戻さない。乱数を使わない）
 *
 * 潮間帯の原型 → 人型 → 意識 → 海の民のそばに佇む → 伴侶蓄積 → 伴侶 → 拠点 → 懐胎 → 混血出生、
 * および越境・残留の組と、人間同士の 距離内 → 無伴侶 → 異性 → 年齢 → 冷却 → 体の余裕 → 蓄積 → 伴侶 → 拠点 → 懐胎 → 出生 を、
 * 段ごとに延べティックと異なる組で数える。件数は EmergenceMeter.causal（ign: / hum:）へ、組ごとの記録はここに持つ。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { noteCausal } from './EmergenceMeter';

/** 組ごとの記録：最初に段へ入ったティック・延べティック・最も深く進んだ段・伴侶形成の蓄積の最大 */
export interface PairFunnel {
  first: number;
  ticks: number;
  deepest: number;
  maxBond: number;
}

export interface IgnitionRecord {
  /** 段ごとの異なる組（キー：段名 → 組のキー） */
  stagePairs: Map<string, Set<string>>;
  /** 組ごとの記録（種別:組のキー） */
  pairs: Map<string, PairFunnel>;
  /** 意識を得た山の民の、佇む間に最も近づいた海の民との距離（id → 最小距離、m） */
  lingerMin: Map<number, number>;
}

const records = new WeakMap<SimulationWorldState, IgnitionRecord>();

export function ignitionOf(state: SimulationWorldState): IgnitionRecord {
  let r = records.get(state);
  if (!r) {
    r = { stagePairs: new Map(), pairs: new Map(), lingerMin: new Map() };
    records.set(state, r);
  }
  return r;
}

const pairKey = (a: WorldAgent, b: WorldAgent): string => (a.id < b.id ? `${a.id}-${b.id}` : `${b.id}-${a.id}`);

/** 組がある段に入った（延べティックと異なる組を数える） */
export function notePairStage(state: SimulationWorldState, prefix: string, stage: string, depth: number, a: WorldAgent, b: WorldAgent): void {
  const r = ignitionOf(state);
  const key = pairKey(a, b);
  const name = `${prefix}:${stage}`;
  noteCausal(state, `${name}:延べTick`);
  let s = r.stagePairs.get(name);
  if (!s) r.stagePairs.set(name, (s = new Set()));
  s.add(key);
  const pk = `${prefix}:${key}`;
  let p = r.pairs.get(pk);
  if (!p) r.pairs.set(pk, (p = { first: state.tick, ticks: 0, deepest: 0, maxBond: 0 }));
  if (depth === 0) p.ticks++;
  if (depth > p.deepest) p.deepest = depth;
}

/** 組の伴侶形成の蓄積（相手ごとの記録の今の値） */
export function notePairBond(state: SimulationWorldState, prefix: string, a: WorldAgent, b: WorldAgent, v: number): void {
  const p = ignitionOf(state).pairs.get(`${prefix}:${pairKey(a, b)}`);
  if (p && v > p.maxBond) p.maxBond = v;
}

/** 段ごとの異なる組の数（測定用） */
export function stagePairCounts(state: SimulationWorldState): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, s] of ignitionOf(state).stagePairs) out[k] = s.size;
  return out;
}

/** 組の蓄積の最大の分布（測定用。prefix ごと） */
export function bondMaxDistribution(state: SimulationWorldState, prefix: string, edges: number[]): number[] {
  const bins = new Array(edges.length + 1).fill(0);
  for (const [k, p] of ignitionOf(state).pairs) {
    if (!k.startsWith(`${prefix}:`) || p.maxBond <= 0) continue;
    let i = 0;
    while (i < edges.length && p.maxBond >= edges[i]) i++;
    bins[i]++;
  }
  return bins;
}

/** 件数だけの段（個体の段：原型・人型・意識など） */
export function noteIgnition(state: SimulationWorldState, key: string, n = 1): void {
  noteCausal(state, `ign:${key}`, n);
}

/** 意識を得た山の民が佇む間の、海の民への最も近い距離（m） */
export function noteLingerDistance(state: SimulationWorldState, a: WorldAgent, meters: number): void {
  const r = ignitionOf(state);
  const old = r.lingerMin.get(a.id);
  if (old === undefined || meters < old) r.lingerMin.set(a.id, meters);
}
