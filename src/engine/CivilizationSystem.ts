/**
 * 文明紀を越えて残るもの（遺構と再興）
 *
 * 文明の歪み・疲れ・衝撃といった全体スカラーは持たない（性質定義 3：衰退や崩壊が起きるなら、不満を持った個人の集積として起きる）。
 * 隠れ里（衰退期の門に合わせて時代から離れる街）も、時代の門がなくなったので置かない。
 *
 * 遺構（legacies）：人の集まった領域は、名と最盛期の人数、そこにあった組織の系譜、国の名を遺構として世界に残す。
 * 次の文明紀、遺構の近くに人が集まり、その名を伝える石碑がまだ読めれば、新しい集落はその名を継いで「再興」する。
 * 再興した領域に同じ類型の組織が生まれれば、前の文明紀の系譜を継ぎ、代を数え続ける。
 *
 * 乱数は使わない。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { Territory } from '../models/TerritoryTypes';
import { territoryLabel } from '../models/TerritoryTypes';
import type { Organization } from '../models/OrganizationTypes';
import type { LegacyOrg, LegacySite } from '../models/CivilizationTypes';
import { territoryDistance } from '../data/territories';
import { appendWorldLog } from '../models/WorldState';

export type { CivilizationState, LegacyOrg, LegacySite } from '../models/CivilizationTypes';
export { createCivilizationState } from '../models/CivilizationTypes';

export const CIV_REVIEW_INTERVAL = 100;
const CIV_REVIEW_OFFSET = 53;
const LEGACY_MIN_PEAK = 20;
const MAX_LEGACIES = 80;

/** 見直し（100tickごと）：遺構を記す */
export function processCivilization(state: SimulationWorldState): void {
  if (state.tick % CIV_REVIEW_INTERVAL !== CIV_REVIEW_OFFSET) return;
  recordLegacies(state);
}

/** 文明紀が始まったとき（WorldProcesses から） */
export function beginCivilization(state: SimulationWorldState): void {
  state.civ.startTick = state.tick;
}

/* ─────────────────────────── 遺構と再興 ─────────────────────────── */

function recordLegacies(state: SimulationWorldState): void {
  for (const t of state.territories) {
    if (t.ruinTick !== null || t.peakPop < LEGACY_MIN_PEAK) continue;
    let site = state.legacies.find((l) => l.territoryId === t.id);
    if (!site) {
      site = {
        territoryId: t.id,
        name: t.baseName,
        x: t.x,
        y: t.y,
        peakPop: 0,
        wasTown: false,
        cycle: state.cycleCount,
        nationName: null,
        orgs: [],
        revivedCycle: null,
        revivals: t.revival?.revivals ?? 0,
      };
      state.legacies.push(site);
      if (state.legacies.length > MAX_LEGACIES) {
        state.legacies.sort((a, b) => b.cycle - a.cycle || b.peakPop - a.peakPop);
        state.legacies.length = MAX_LEGACIES;
      }
    }
    site.x = t.x;
    site.y = t.y;
    site.peakPop = Math.max(site.peakPop, t.peakPop);
    site.wasTown = site.wasTown || t.tier === 'town';
    const nation = t.nationId !== null ? state.nations.find((n) => n.id === t.nationId) : undefined;
    if (nation) site.nationName = nation.name;
    for (const o of state.organizations) {
      if (o.territoryId !== t.id || o.generations === 0) continue;
      const prev = site.orgs.find((x) => x.kind === o.kind);
      if (!prev) site.orgs.push({ kind: o.kind, name: o.name, generations: o.generations, lastLeader: o.leaderName });
      else if (o.generations >= prev.generations) {
        prev.name = o.name;
        prev.generations = o.generations;
        prev.lastLeader = o.leaderName;
      }
    }
  }
}

/** 遺構の名を伝える石碑が、まだ読める形で近くに残っているか */
function rememberedBy(state: SimulationWorldState, site: LegacySite, range: number): boolean {
  return state.infoRecords.some(
    (r) =>
      r.kind === 'SHIOHAKU_CRYSTAL_OR_SALT_STATUE' &&
      r.cycle <= site.cycle &&
      r.legibility >= 0.25 &&
      Math.hypot(r.x - site.x, r.y - site.y) <= range
  );
}

/**
 * 新しい集落が生まれるとき（TerritorySystem から）。前の文明紀の遺構の近くで、その名を伝える石碑が読めれば、名を継いで再興する
 */
export function reviveLegacyName(state: SimulationWorldState, x: number, y: number, used: Set<string>): LegacySite | null {
  const r = territoryDistance(state.scale, 'settlementRadius');
  const site = state.legacies
    .filter(
      (l) =>
        l.cycle < state.cycleCount &&
        l.revivedCycle !== state.cycleCount &&
        !used.has(l.name) &&
        Math.hypot(l.x - x, l.y - y) <= r * 2 &&
        rememberedBy(state, l, r * 3)
    )
    .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y) || b.peakPop - a.peakPop)[0];
  if (!site) return null;
  site.revivedCycle = state.cycleCount;
  state.legacyStats.revivals++;
  return site;
}

export function logRevival(state: SimulationWorldState, t: Territory, site: LegacySite): void {
  const what = site.nationName ? `かつて『${site.nationName}』に属した${site.wasTown ? '街' : '集落'}` : site.wasTown ? 'かつての街' : 'かつての集落';
  appendWorldLog(
    state,
    `🏛️【再興】第${site.cycle}文明紀の${what}『${site.name}』（最盛期${site.peakPop}人）の跡に人が集まり、石碑に残る名を継いで『${territoryLabel(t)}』が甦りました。`,
    'text-amber-200'
  );
}

/**
 * 再興した領域に組織が生まれるとき（OrganizationSystem から）。同じ類型の組織が前の文明紀にあれば、その系譜を継ぐ
 */
export function inheritLineage(state: SimulationWorldState, org: Organization, t: Territory | null): LegacyOrg | null {
  if (!t?.revival) return null;
  const site = state.legacies.find((l) => l.territoryId === t.revival!.fromTerritoryId);
  const prev = site?.orgs.find((o) => o.kind === org.kind);
  if (!site || !prev) return null;
  org.generations = prev.generations;
  org.lineageCycle = site.cycle;
  state.legacyStats.lineages++;
  // 継いだ系譜はもう一度は継がれない（同じ類型の2つめの組織は新しく始まる）
  site.orgs = site.orgs.filter((o) => o !== prev);
  return prev;
}

/** 国が成立したとき（TerritorySystem から）。都が再興した街で、前の文明紀に同じ名の国があれば */
export function revivedNationOf(state: SimulationWorldState, capital: Territory): LegacySite | null {
  if (!capital.revival) return null;
  const site = state.legacies.find((l) => l.territoryId === capital.revival!.fromTerritoryId);
  return site?.nationName ? site : null;
}
