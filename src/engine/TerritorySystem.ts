/**
 * 領域の創発（共同体 → 集落 → 街 → 国）
 *
 * TERRITORY_REVIEW_INTERVAL ごとに、人間の住まい（homeX, homeY）から領域を見直す。
 *  1. 住まいが領域の境界の中にある人は、いちばん近い集まり場の領域に住む。
 *  2. どこにも属さない住まいに、目的を同じくする共同体の構成員が2人以上いて、その近くに SETTLEMENT_FOUND_POP 人以上が
 *     住んでいると、その共同体を核に集落が生まれる（性質定義 7-1）。
 *  3. 集まり場は住まいの重心へゆっくり寄り、境界は人数の平方根で広がる。TOWN_POP 人で街になり、
 *     TOWN_DEMOTE_POP 人を割ると集落に戻る。RUIN_POP 人未満の見直しが2回続くと廃墟になり、
 *     廃墟は RUIN_LIFETIME の間、地図に残る。
 *  4. 集まり場どうしが近づきすぎた領域は、人の多いほうへ合わさる。
 *  5. 街のうち、国の範囲に NATION_MIN_OTHER_TERRITORIES 以上の領域があるものが都になり、国ができる。
 *     都が街でなくなるか、都のほかに領域がなくなると国は解ける。
 *
 * 乱数は使わない。人も領域も id の順に処理するので結果は決定論的。
 * 酒場を含む都市の領域のほかは、見直しのたびに自分の倉庫と市場を持つ（LocalEconomy.syncLocalEconomies）。
 */

import { isSocialBeing } from '../models/SpeciesSociety';
import { logRevival, reviveLegacyName, revivedNationOf } from './CivilizationSystem';
import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Nation, Territory } from '../models/TerritoryTypes';
import { territoryLabel } from '../models/TerritoryTypes';
import {
  CENTER_DRIFT,
  MAX_RADIUS_FACTOR,
  NATION_MIN_OTHER_TERRITORIES,
  RUIN_LIFETIME,
  RUIN_POP,
  SETTLEMENT_FOUND_POP,
  TERRITORY_REVIEW_INTERVAL,
  TERRITORY_REVIEW_OFFSET,
  TOWN_DEMOTE_POP,
  TOWN_POP,
  territoryBaseName,
  territoryDistance,
} from '../data/territories';
import { releaseEconomy, syncLocalEconomies } from './LocalEconomy';
import { personRenown, reportDeed } from './Renown';
import type { Community } from './CommunityPatterns';
import { PURPOSE_LABELS } from './CommunityPatterns';

/** 集まり場どうしがこの割合（大きいほうの半径に対して）より近いと合わさる */
const MERGE_RATIO = 0.6;

/** 領域に住む人（3種族の社会形成：人間・海の民・山を登り終えた山の民） */
export function isResident(a: WorldAgent): boolean {
  return isSocialBeing(a);
}

const dist = (ax: number, ay: number, bx: number, by: number): number => Math.hypot(ax - bx, ay - by);

export { territoryLabel };

function uniqueBaseName(state: SimulationWorldState, id: number): string {
  const used = new Set(state.territories.map((t) => t.baseName));
  for (let k = 0; k < 64; k++) {
    const name = territoryBaseName(state.worldSeed, id + k * 97);
    if (!used.has(name)) return name;
  }
  return `${territoryBaseName(state.worldSeed, id)}${id}`;
}

function radiusFor(state: SimulationWorldState, pop: number): number {
  const base = territoryDistance(state.scale, 'settlementRadius');
  return base * Math.min(MAX_RADIUS_FACTOR, Math.max(1, Math.sqrt(pop / SETTLEMENT_FOUND_POP)));
}

/** 毎tick呼ぶ。見直しの tick だけ領域を更新する */
export function processTerritories(state: SimulationWorldState): void {
  if (state.tick % TERRITORY_REVIEW_INTERVAL !== TERRITORY_REVIEW_OFFSET) return;
  reviewTerritories(state);
}

/** 領域を見直す（検証から直接呼べるよう公開） */
export function reviewTerritories(state: SimulationWorldState): void {
  const residents = state.agents.filter(isResident).sort((a, b) => a.id - b.id);
  for (const a of state.agents) a.territoryId = null;

  const active = () => state.territories.filter((t) => t.ruinTick === null);

  // 1. 住まいが境界の中にある人を、いちばん近い集まり場の領域へ
  const members = new Map<number, WorldAgent[]>();
  for (const t of active()) members.set(t.id, []);
  const unassigned: WorldAgent[] = [];
  for (const a of residents) {
    let best: Territory | null = null;
    let bestD = Infinity;
    for (const t of active()) {
      const d = dist(a.homeX, a.homeY, t.x, t.y);
      if (d <= t.radius && d < bestD) {
        best = t;
        bestD = d;
      }
    }
    if (best) members.get(best.id)!.push(a);
    else unassigned.push(a);
  }

  // 2. どこにも属さない住まいの集まりから集落が生まれる
  foundSettlements(state, unassigned, members);

  // 3. 人数・集まり場・境界・段階を更新する
  for (const t of active()) {
    const ms = members.get(t.id) ?? [];
    updateTerritory(state, t, ms);
  }

  // 4. 近づきすぎた領域は合わさる
  mergeTerritories(state, members);

  // 5. 古い廃墟は地図から消える
  state.territories = state.territories.filter((t) => t.ruinTick === null || state.tick - t.ruinTick < RUIN_LIFETIME);

  // 6. 国
  reviewNations(state);

  // 住んでいる領域を個体に記す
  const byId = new Map(residents.map((a) => [a.id, a]));
  for (const t of active()) {
    for (const id of t.memberIds) {
      const a = byId.get(id);
      if (a) a.territoryId = t.id;
    }
  }

  // 酒場を含む都市の領域のほかは、自分の倉庫と市場を持つ
  syncLocalEconomies(state);

  const live = active();
  const ts = state.territoryStats;
  ts.peakSettlements = Math.max(ts.peakSettlements, live.filter((t) => t.tier === 'settlement').length);
  ts.peakTowns = Math.max(ts.peakTowns, live.filter((t) => t.tier === 'town').length);
  ts.peakNations = Math.max(ts.peakNations, state.nations.length);
}

function foundSettlements(
  state: SimulationWorldState,
  unassigned: WorldAgent[],
  members: Map<number, WorldAgent[]>
): void {
  const r = territoryDistance(state.scale, 'settlementRadius');
  let pool = unassigned;
  // 集落は、目的を同じくする共同体（の芽）が、まだどこにも属さない土地に住まいを寄せたところに生まれる（性質定義 7-1）。
  // 人数が集まっただけでは生まれない。共同体の構成員を核に、近くに住む人が加わる
  const communityOf = new Map<number, Community>();
  for (const c of state.communities) for (const id of c.memberIds) communityOf.set(id, c);
  while (pool.length >= SETTLEMENT_FOUND_POP) {
    let seed: WorldAgent | null = null;
    let seedGroup: WorldAgent[] = [];
    let purpose: Community | null = null;
    for (const s of pool) {
      const c = communityOf.get(s.id);
      if (!c) continue;
      const core = pool.filter((a) => communityOf.get(a.id) === c && dist(a.homeX, a.homeY, s.homeX, s.homeY) <= r);
      if (core.length < 2) continue;
      const group = pool.filter((a) => dist(a.homeX, a.homeY, s.homeX, s.homeY) <= r);
      if (group.length > seedGroup.length) {
        seed = s;
        seedGroup = group;
        purpose = c;
      }
    }
    if (!seed || !purpose || seedGroup.length < SETTLEMENT_FOUND_POP) return;

    const id = state.territoryStats.nextTerritoryId++;
    const x = seedGroup.reduce((s, a) => s + a.homeX, 0) / seedGroup.length;
    const y = seedGroup.reduce((s, a) => s + a.homeY, 0) / seedGroup.length;
    // 前の文明紀の遺構の近くで、その名を伝える石碑が読めれば、名を継いで再興する（CivilizationSystem）
    // （名を継ぐ廃墟がまだ地図に残っていれば、再興した領域に置き換わる）
    const site = reviveLegacyName(state, x, y, new Set(state.territories.filter((o) => o.ruinTick === null).map((o) => o.baseName)));
    if (site) state.territories = state.territories.filter((o) => o.ruinTick === null || o.baseName !== site.name);
    const t: Territory = {
      id,
      baseName: site ? site.name : uniqueBaseName(state, id),
      tier: 'settlement',
      x,
      y,
      radius: radiusFor(state, seedGroup.length),
      memberIds: [],
      foundedTick: state.tick,
      peakPop: 0,
      nationId: null,
      ruinTick: null,
      emptyReviews: 0,
      economy: null,
      government: null,
    };
    if (site) t.revival = { fromTerritoryId: site.territoryId, cycle: site.cycle, revivals: site.revivals + 1 };
    state.territories.push(t);
    members.set(id, seedGroup);
    state.territoryStats.founded++;
    reportDeed(state, seedGroup[0], 'founding', 2, `『${t.baseName}の集落』が生まれた`, {
      alsoAbout: seedGroup.slice(1, 3).map((o) => ({ kind: 'person' as const, id: o.id })),
    });
    if (site) logRevival(state, t, site);
    else appendWorldLog(
      state,
      `🏕️【集落の創発】「${PURPOSE_LABELS[purpose.purpose]}」を目的にした人々を核に${seedGroup.length}人の住まいが寄り集まり、『${t.baseName}の集落』が生まれました。`,
      'text-lime-200'
    );
    const taken = new Set(seedGroup);
    pool = pool.filter((a) => !taken.has(a));
  }
}

function updateTerritory(state: SimulationWorldState, t: Territory, ms: WorldAgent[]): void {
  const pop = ms.length;
  t.memberIds = ms.map((a) => a.id).sort((a, b) => a - b);
  t.peakPop = Math.max(t.peakPop, pop);

  if (pop < RUIN_POP) {
    t.emptyReviews++;
    if (t.emptyReviews >= 2) {
      appendWorldLog(
        state,
        `🏚️【廃墟】『${territoryLabel(t)}』から人が絶え、廃墟になりました（最盛期 ${t.peakPop}人）。`,
        'text-stone-300'
      );
      t.ruinTick = state.tick;
      t.memberIds = [];
      t.nationId = null;
      state.territoryStats.ruined++;
    }
    return;
  }
  t.emptyReviews = 0;

  const hx = ms.reduce((s, a) => s + a.homeX, 0) / pop;
  const hy = ms.reduce((s, a) => s + a.homeY, 0) / pop;
  t.x += (hx - t.x) * CENTER_DRIFT;
  t.y += (hy - t.y) * CENTER_DRIFT;
  t.radius = radiusFor(state, pop);

  if (t.tier === 'settlement' && pop >= TOWN_POP) {
    t.tier = 'town';
    state.territoryStats.promotedToTown++;
    appendWorldLog(state, `🏙️【街への発展】『${t.baseName}』が${pop}人の街になりました。`, 'text-amber-200');
  } else if (t.tier === 'town' && pop < TOWN_DEMOTE_POP) {
    t.tier = 'settlement';
    appendWorldLog(state, `🍂【街の衰え】『${t.baseName}』は${pop}人に減り、集落に戻りました。`, 'text-stone-300');
  }
}

function mergeTerritories(state: SimulationWorldState, members: Map<number, WorldAgent[]>): void {
  let merged = true;
  while (merged) {
    merged = false;
    const live = state.territories.filter((t) => t.ruinTick === null).sort((a, b) => a.id - b.id);
    outer: for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) {
        const a = live[i];
        const b = live[j];
        if (dist(a.x, a.y, b.x, b.y) >= Math.max(a.radius, b.radius) * MERGE_RATIO) continue;
        const [keep, gone] = b.memberIds.length > a.memberIds.length ? [b, a] : [a, b];
        const ms = [...(members.get(keep.id) ?? []), ...(members.get(gone.id) ?? [])];
        members.set(keep.id, ms);
        members.delete(gone.id);
        releaseEconomy(state, gone);
        state.territories = state.territories.filter((t) => t !== gone);
        state.territoryStats.merged++;
        appendWorldLog(
          state,
          `🤝【領域の合流】『${territoryLabel(gone)}』が『${territoryLabel(keep)}』に合わさりました。`,
          'text-lime-200'
        );
        updateTerritory(state, keep, ms);
        merged = true;
        break outer;
      }
    }
  }
}

function reviewNations(state: SimulationWorldState): void {
  const range = territoryDistance(state.scale, 'nationRange');
  const live = state.territories.filter((t) => t.ruinTick === null);
  const byId = new Map(live.map((t) => [t.id, t]));
  for (const t of state.territories) t.nationId = null;

  const claimed = new Set<number>();
  const kept: Nation[] = [];
  const membersOf = (capital: Territory): Territory[] =>
    live
      .filter((t) => t !== capital && !claimed.has(t.id) && dist(t.x, t.y, capital.x, capital.y) <= range)
      .sort((a, b) => a.id - b.id);

  // 今ある国（都が街のままなら続く）
  for (const n of [...state.nations].sort((a, b) => a.id - b.id)) {
    const capital = byId.get(n.capitalId);
    if (!capital || capital.tier !== 'town' || claimed.has(capital.id)) {
      appendWorldLog(state, `🏳️【国の解体】都を失い、『${n.name}』は解けました。`, 'text-stone-300');
      continue;
    }
    const others = membersOf(capital);
    // 一度できた国は、都の街のほかに領域が1つでも残る間は続く
    if (others.length === 0) {
      appendWorldLog(state, `🏳️【国の解体】都のほかに領域がなくなり、『${n.name}』は解けました。`, 'text-stone-300');
      continue;
    }
    claimed.add(capital.id);
    for (const t of others) claimed.add(t.id);
    n.territoryIds = [capital.id, ...others.map((t) => t.id)].sort((a, b) => a - b);
    kept.push(n);
  }

  // 新しい国（人の多い街から）
  const towns = live
    .filter((t) => t.tier === 'town' && !claimed.has(t.id))
    .sort((a, b) => b.memberIds.length - a.memberIds.length || a.id - b.id);
  for (const capital of towns) {
    if (claimed.has(capital.id)) continue;
    const others = membersOf(capital);
    if (others.length < NATION_MIN_OTHER_TERRITORIES) continue;
    claimed.add(capital.id);
    for (const t of others) claimed.add(t.id);
    const n: Nation = {
      id: state.territoryStats.nextNationId++,
      name: `${capital.baseName}国`,
      capitalId: capital.id,
      territoryIds: [capital.id, ...others.map((t) => t.id)].sort((a, b) => a - b),
      foundedTick: state.tick,
    };
    kept.push(n);
    state.territoryStats.nationsFounded++;
    const pop = [capital, ...others].reduce((s, t) => s + t.memberIds.length, 0);
    const old = revivedNationOf(state, capital);
    // 国の成り立ちは、都に住む人のうち最も語られている人の行いとして語られる
    const founders = state.agents.filter((a) => capital.memberIds.includes(a.id));
    founders.sort((x, y) => personRenown(state, y) - personRenown(state, x) || x.id - y.id);
    if (founders[0]) reportDeed(state, founders[0], 'founding', 4, `『${n.name}』が成った`);
    if (old) state.legacyStats.nations++;
    appendWorldLog(
      state,
      old
        ? `👑【国の再興】『${capital.baseName}の街』を都に、${others.length}つの領域（${pop}人）がまとまり、第${old.cycle}文明紀の『${old.nationName}』の名を継いで『${n.name}』が甦りました。`
        : `👑【国の成立】『${capital.baseName}の街』を都に、${others.length}つの領域（${pop}人）がまとまり『${n.name}』が成立しました。`,
      'text-yellow-200'
    );
  }

  state.nations = kept;
  for (const n of kept) for (const id of n.territoryIds) {
    const t = byId.get(id);
    if (t) t.nationId = n.id;
  }
}

/** 個体が住む領域 */
export function territoryOf(state: SimulationWorldState, a: WorldAgent): Territory | null {
  if (a.territoryId === null) return null;
  return state.territories.find((t) => t.id === a.territoryId && t.ruinTick === null) ?? null;
}
