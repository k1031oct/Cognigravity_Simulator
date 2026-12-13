/**
 * 社会の区画：家族 → 近隣 → 地域（DATA_FLOW.md 7章）
 *
 * 空間の区画（粗い升・場所）とは大きさが違い、座標と範囲（cells）で対応する。
 * 下から上へ：記憶・関係・記録・取引の数を足し合わせる。
 * 上から下へ：複数の人が迷った覚えを持つ升は、その近隣（複数の近隣なら地域全体）の人に「危ない所」として知られ、
 * 道しるべ・施設・協定とともに暮らしの条件になる。社会全体の値は置かず、すべて住む人の記憶から毎回組み立てる。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import type { WorldAgent } from '../../models/WorldAgent';
import { coarseIndex, type SocialPacket } from '../../models/SpaceTypes';
import { metersToNorm } from '../../data/worldScale';
import { signsSince } from './Perception';

const INTERVAL = 120;
const NEIGHBORHOOD_M = 300;
/** 危ないと知られるのに要る、覚えのある人の数と、覚えの続く長さ */
const HAZARD_WITNESSES = 2;
const HAZARD_MEMORY = 480;

const NONE: number[] = [];

function homeKey(state: SimulationWorldState, a: WorldAgent): number {
  const c = metersToNorm(state.scale, NEIGHBORHOOD_M);
  return Math.floor(a.homeY / c) * 1000 + Math.floor(a.homeX / c);
}

/** その人の近隣で危ないと知られている升 */
export function hazardsFor(state: SimulationWorldState, a: WorldAgent): number[] {
  return state.space.hazardsByHome[homeKey(state, a)] ?? NONE;
}

interface Group {
  packet: SocialPacket;
  cells: Set<number>;
  /** 升 → 迷った覚えのある人（下の区画）の数 */
  strayed: Map<number, number>;
}

function groupOf(map: Map<string, Group>, key: string, level: SocialPacket['level'], parentKey: string | null): Group {
  let g = map.get(key);
  if (!g) {
    g = {
      packet: { key, level, parentKey, x: 0, y: 0, cells: [], members: 0, memories: 0, relations: 0, records: 0, trades: 0, hazards: [], facilities: 0, waymarks: 0, pacts: 0, signs: {} },
      cells: new Set(),
      strayed: new Map(),
    };
    map.set(key, g);
  }
  return g;
}

export function processSocialPackets(state: SimulationWorldState): void {
  if (state.tick % INTERVAL !== 0) return;
  const families = new Map<string, Group>();
  const hoods = new Map<string, Group>();
  const regions = new Map<string, Group>();
  const alive = new Map(state.agents.map((a) => [a.id, a]));
  const recordsBy = new Map<number, number>();
  for (const r of state.infoRecords) recordsBy.set(r.authorId, (recordsBy.get(r.authorId) ?? 0) + 1);

  for (const a of state.agents) {
    if (a.species !== 'human') continue;
    // 家族：子は生きている親のもと、大人は伴侶と
    const parent = a.age / Math.max(1, a.maxAge) < 0.2 ? (alive.get(a.motherId) ?? alive.get(a.fatherId)) : undefined;
    const head = parent ?? a;
    const fid = head.partnerId !== null && alive.has(head.partnerId) ? Math.min(head.id, head.partnerId) : head.id;
    const hk = `n${homeKey(state, head)}`;
    const rk = head.territoryId !== null ? `t${head.territoryId}` : `w${Math.floor(head.homeY * 4) * 4 + Math.floor(head.homeX * 4)}`;
    const g = groupOf(families, `f${fid}`, 'family', hk);
    const p = g.packet;
    p.members++;
    p.x += a.homeX;
    p.y += a.homeY;
    p.memories += a.spatial.memories.length + a.eventMemories.length;
    p.relations += a.contacts.length;
    p.records += recordsBy.get(a.id) ?? 0;
    for (const e of a.ledger) p.trades += e.ok;
    // 空間からは、前の集計から気づいた変化の件数だけが上がる（霧・潮・月の数字は渡さない）
    signsSince(a, state.tick - INTERVAL, p.signs);
    g.cells.add(coarseIndex(a.homeX, a.homeY));
    const own = new Set<number>();
    for (const m of a.spatial.memories) if (m.kind === 'astray' && state.tick - m.tick <= HAZARD_MEMORY) own.add(m.cell);
    for (const c of own) g.strayed.set(c, (g.strayed.get(c) ?? 0) + 1);
    groupOf(hoods, hk, 'neighborhood', rk);
    groupOf(regions, rk, 'region', null);
  }

  const lift = (from: Map<string, Group>, to: Map<string, Group>, witnesses: (g: Group, cell: number) => number): void => {
    for (const g of from.values()) {
      const up = to.get(g.packet.parentKey ?? '');
      if (!up) continue;
      const q = up.packet;
      const p = g.packet;
      for (const k of ['members', 'x', 'y', 'memories', 'relations', 'records', 'trades'] as const) q[k] += p[k];
      for (const [k, v] of Object.entries(p.signs)) q.signs[k as keyof typeof q.signs] = (q.signs[k as keyof typeof q.signs] ?? 0) + (v ?? 0);
      for (const c of g.cells) up.cells.add(c);
      for (const c of g.strayed.keys()) up.strayed.set(c, (up.strayed.get(c) ?? 0) + witnesses(g, c));
    }
  };
  lift(families, hoods, (g, c) => g.strayed.get(c) ?? 0);
  // 地域には、近隣で「危ない」と知られた升だけが上がる
  lift(hoods, regions, (g, c) => ((g.strayed.get(c) ?? 0) >= HAZARD_WITNESSES ? 1 : 0));

  const all = [...regions.values(), ...hoods.values(), ...families.values()];
  for (const g of all) {
    const p = g.packet;
    p.x /= p.members;
    p.y /= p.members;
    p.cells = [...g.cells].sort((a, b) => a - b);
  }
  // 上から下へ：暮らしの条件
  for (const g of regions.values()) {
    const p = g.packet;
    p.hazards = [...g.strayed].filter(([, n]) => n >= 2).map(([c]) => c).sort((a, b) => a - b);
    const tid = p.key.startsWith('t') ? Number(p.key.slice(1)) : null;
    if (tid !== null) p.pacts = state.commerce.ledger.pacts.filter((x) => x.broken === null && (x.a === tid || x.b === tid)).length;
  }
  state.space.hazardsByHome = {};
  for (const g of hoods.values()) {
    const p = g.packet;
    const up = regions.get(p.parentKey ?? '')?.packet;
    const own = [...g.strayed].filter(([, n]) => n >= HAZARD_WITNESSES).map(([c]) => c);
    p.hazards = [...new Set([...own, ...(up?.hazards ?? [])])].sort((a, b) => a - b);
    p.pacts = up?.pacts ?? 0;
    if (p.hazards.length > 0) state.space.hazardsByHome[Number(p.key.slice(1))] = p.hazards;
  }
  for (const g of [...regions.values(), ...hoods.values()]) {
    const p = g.packet;
    p.facilities = state.venues.venues.filter((v) => g.cells.has(coarseIndex(v.x, v.y))).length;
    p.waymarks = state.space.waymarks.filter((w) => g.cells.has(coarseIndex(w.x, w.y))).length;
  }
  for (const g of families.values()) {
    const up = hoods.get(g.packet.parentKey ?? '')?.packet;
    if (!up) continue;
    g.packet.hazards = up.hazards;
    g.packet.facilities = up.facilities;
    g.packet.waymarks = up.waymarks;
    g.packet.pacts = up.pacts;
  }
  state.space.social = all.map((g) => g.packet);
}
