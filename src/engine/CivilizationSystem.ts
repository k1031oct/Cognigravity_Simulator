/**
 * 文明の歪みと、文明紀を越えて残るもの
 *
 * 1. 文明の歪み（civStrain）：100tickごとに、食料の欠乏・抗争と分派・統治の正統性の揺らぎ（反逆心・統治のない暮らし・領主の重税）
 *    から今の歪みを測り、ならして溜める。文明が古びるほど積み重なる疲れ（金属疲労）と、信念の特異点の反転のような衝撃が上乗せされる。
 *    衰退期（第VI期）の門は、時代の張力に加えて、この歪みが限界を超えたときに開く（PhaseGate）。
 *    衰退期に入ってからも、崩れ方は領域ごとの歪みで決まる。歪みの小さい街は伴侶の絆を保ち、子を産み続けて持ちこたえる。
 * 2. 遺構（legacies）：人の集まった領域は、名と最盛期の人数、そこにあった組織の系譜、国の名を遺構として世界に残す。
 *    次の文明紀、遺構の近くに人が集まり、その名を伝える石碑がまだ読めれば、新しい集落はその名を継いで「再興」する。
 *    再興した領域に同じ類型の組織が生まれれば、前の文明紀の系譜を継ぎ、代を数え続ける。
 *
 * 乱数は使わない。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Territory } from '../models/TerritoryTypes';
import { territoryLabel } from '../models/TerritoryTypes';
import type { Organization } from '../models/OrganizationTypes';
import type { LegacyOrg, LegacySite } from '../models/CivilizationTypes';
import type { LocalEconomy } from './LocalEconomy';
import { territoryDistance } from '../data/territories';
import { appendWorldLog, isWarEraActive } from '../models/WorldState';
import { clamp } from '../utils/math';

export type { CivilizationState, LegacyOrg, LegacySite } from '../models/CivilizationTypes';
export { createCivilizationState } from '../models/CivilizationTypes';

/* ─────────────────────────── 定数 ─────────────────────────── */

export const CIV_REVIEW_INTERVAL = 100;
const CIV_REVIEW_OFFSET = 53;
/** この歪みを超えると衰退期（第VI期）の門が開く */
export const STRAIN_DECLINE_THRESHOLD = 0.55;
/** 疲れの重み（歪みがなくても、疲れだけで門が開くのは文明紀が始まって3100tickほど） */
const FATIGUE_WEIGHT = 0.4;
/** 疲れが積もり始める文明紀の年齢と、満ちるまでの長さ */
const FATIGUE_ONSET = 600;
const FATIGUE_SPAN = 3000;
/** 疲れの上限（疲れだけでも、いずれは衰退期の門に届く） */
const FATIGUE_MAX = 1.5;
/** 衰退期に、この歪みより小さい領域は伴侶の絆を保ち子を産み続ける */
export const STEADY_LOCAL_STRAIN = 0.5;
const LEGACY_MIN_PEAK = 20;
const MAX_LEGACIES = 80;

/* ─────────────────────────── 歪み ─────────────────────────── */

const regimeWeight = (econ: LocalEconomy): number =>
  econ.foodRegime === 'famine' ? 1 : econ.foodRegime === 'austerity' ? 0.45 : econ.foodRegime === 'balance' ? 0.1 : 0;

function economyOfTerritory(state: SimulationWorldState, t: Territory): LocalEconomy {
  return t.economy ?? state;
}

/** 文明紀の年齢による疲れ（0〜1） */
export function civFatigue(state: SimulationWorldState): number {
  return clamp((state.tick - state.civ.startTick - FATIGUE_ONSET) / FATIGUE_SPAN, 0, FATIGUE_MAX);
}

/** 衰退期の門を開けるだけの歪み（ならした歪み＋疲れ＋衝撃） */
export function effectiveStrain(state: SimulationWorldState): number {
  return state.civ.strain + FATIGUE_WEIGHT * civFatigue(state) + state.civ.shock;
}

/** 個体が暮らす場所の歪み（領域の外なら世界の歪み） */
export function localStrainOf(state: SimulationWorldState, a: WorldAgent): number {
  const v = a.territoryId !== null ? state.civ.local[a.territoryId] : undefined;
  return v ?? effectiveStrain(state);
}

function measure(state: SimulationWorldState, residents: WorldAgent[]): { scarcity: number; illegit: number; local: Record<number, number> } {
  const live = state.territories.filter((t) => t.ruinTick === null);
  const byId = new Map(residents.map((a) => [a.id, a]));
  const local: Record<number, number> = {};
  let scarcitySum = 0;
  let illegitSum = 0;
  let counted = 0;
  const fatigue = FATIGUE_WEIGHT * civFatigue(state) + state.civ.shock;
  for (const t of live) {
    const ms = t.memberIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => !!a);
    if (ms.length === 0) continue;
    const scarcity = regimeWeight(economyOfTerritory(state, t));
    const rebellion = ms.reduce((s, a) => s + a.rebellion, 0) / ms.length / 65;
    const gov = t.government;
    const illegit = clamp(0.6 * rebellion + (gov ? (gov.form === 'lord' ? 0.15 : 0) : 0.3), 0, 1);
    const fuse = economyOfTerritory(state, t).conflictFuse;
    const discordLocal = clamp(Object.values(fuse).reduce((s, v) => s + v, 0) / 300, 0, 1);
    local[t.id] = clamp(0.35 * scarcity + 0.35 * discordLocal + 0.3 * illegit + fatigue, 0, 1.5);
    scarcitySum += scarcity * ms.length;
    illegitSum += illegit * ms.length;
    counted += ms.length;
  }
  // 領域の外で暮らす者は世界の倉庫の食料事情で数える
  const outside = residents.length - counted;
  if (outside > 0) {
    scarcitySum += regimeWeight(state) * outside;
    const reb = residents.filter((a) => a.territoryId === null).reduce((s, a) => s + a.rebellion, 0) / 65;
    illegitSum += clamp(reb / outside, 0, 1) * 0.6 * outside + 0.3 * outside;
  }
  const n = Math.max(1, residents.length);
  return { scarcity: scarcitySum / n, illegit: clamp(illegitSum / n, 0, 1), local };
}

/** 見直し（100tickごと。人のいない時期は歪みも衝撃も薄れていく） */
export function processCivilization(state: SimulationWorldState): void {
  if (state.tick % CIV_REVIEW_INTERVAL !== CIV_REVIEW_OFFSET) return;
  reviewCivilization(state);
}

export function reviewCivilization(state: SimulationWorldState): void {
  const civ = state.civ;
  const residents = state.agents.filter((a) => a.species === 'human' && !a.isLegend && !a.isImmortal && a.legendState !== 'remnant');
  civ.shock *= 0.8;
  if (residents.length === 0) {
    civ.strain *= 0.7;
    civ.local = {};
    civ.lastConflicts = state.cycleConflictsCount;
    civ.lastSchisms = state.orgStats.schisms;
    return;
  }
  const { scarcity, illegit, local } = measure(state, residents);
  // 抗争と分派：この100tickに起きた数を、人の数に比べて
  const conflicts = Math.max(0, state.cycleConflictsCount - civ.lastConflicts);
  const schisms = Math.max(0, state.orgStats.schisms - civ.lastSchisms);
  civ.lastConflicts = state.cycleConflictsCount;
  civ.lastSchisms = state.orgStats.schisms;
  // 不死兵の総力戦の時代（第V期・不死剣聖）は、戦そのものが文明を引き裂く
  const totalWar = isWarEraActive(state) ? 1 : 0;
  const discord = clamp(Math.max(totalWar, (conflicts / Math.max(1, residents.length / 40)) / 3 + schisms * 0.15), 0, 1);
  // 人の減り：この文明紀の最盛期からどれだけ減ったか
  const shrink = clamp((state.maxHumanPop - residents.length) / Math.max(1, state.maxHumanPop) - 0.1, 0, 1);
  civ.lastShrink = shrink;
  const instant = clamp(0.3 * scarcity + 0.3 * discord + 0.2 * illegit + 0.2 * shrink, 0, 1);
  civ.strain = civ.strain * 0.6 + instant * 0.4;
  civ.lastInstant = instant;
  civ.lastScarcity = scarcity;
  civ.lastDiscord = discord;
  civ.lastIllegitimacy = illegit;
  civ.lastFatigue = civFatigue(state);
  civ.local = local;
  recordLegacies(state);
}

/** 文明紀が始まったとき（WorldProcesses から） */
export function beginCivilization(state: SimulationWorldState): void {
  // 隠れ里の遺民は、新しい文明紀の人々として暮らしに戻る
  const enclave = state.civ.enclave;
  if (enclave) {
    const folk = state.agents.filter((a) => a.holdout);
    for (const a of folk) a.holdout = false;
    if (folk.length > 0) {
      const text = `🏡【隠れ里からの再起】第${state.cycleCount}文明紀は、再分化を逃れた隠れ里『${enclave.name}』の遺民${folk.length}人とともに始まります。`;
      appendWorldLog(state, text, 'text-emerald-200');
      state.orgRecords.push({ tick: state.tick, cycle: state.cycleCount, category: 'governance', subject: enclave.name, text });
      state.legacyStats.enclavesRestored++;
    }
    state.civ.enclave = null;
  }
  state.civ.startTick = state.tick;
  state.civ.strain = 0;
  state.civ.shock = 0;
  state.civ.local = {};
  state.civ.heldOutLogged = false;
  state.civ.heldOutReviews = 0;
}

/** 隠れ里が生まれる文明の歪みの上限（ならした歪み。疲れは除く）と、領域の歪みの上限 */
export const ENCLAVE_MAX_CIV_STRAIN = 0.3;
export const ENCLAVE_MAX_STRAIN = 0.25;
/** 隠れ里に残るのは、子を持てる年頃までの若い者（この人数まで、若い順）。里はこの人数まで子を持つ */
const ENCLAVE_FOUNDERS = 24;
export const ENCLAVE_MAX_FOLK = 60;
const ENCLAVE_MIN_FOLK = 10;
const ENCLAVE_MAX_AGE_RATIO = 0.55;

/**
 * 衰退期の始まり（第VI期）：文明の歪みがまだ小さければ、最も歪みの小さい街の若い者たちが隠れ里として時代から離れる。
 * 遺民は衰退の空気に染まらず、伴侶と子を持ち続け、海・山へも還らず、人間のまま最後の観測者の時代と静寂期を越えて、
 * 次の文明紀の種になる（時代の歩み＝人の数からは外れる）。歪みの大きい文明紀には隠れ里は生まれない
 */
export function foundEnclave(state: SimulationWorldState): void {
  if (state.civ.enclave || state.civ.strain > ENCLAVE_MAX_CIV_STRAIN) return;
  const shared = FATIGUE_WEIGHT * civFatigue(state) + state.civ.shock;
  const humans = state.agents.filter((a) => a.species === 'human' && !a.isLegend && !a.isImmortal && a.age < a.maxAge * ENCLAVE_MAX_AGE_RATIO);
  const best = state.territories
    // （隠れ里は自分の倉庫を持つ街に限る。酒場のある都は世界の遺物とともに朽ちていく）
    .filter((t) => t.ruinTick === null && t.economy !== null)
    .map((t) => ({ t, folk: humans.filter((a) => a.territoryId === t.id), raw: (state.civ.local[t.id] ?? 9) - shared }))
    .filter((c) => c.folk.length >= ENCLAVE_MIN_FOLK && c.raw <= ENCLAVE_MAX_STRAIN)
    .sort((a, b) => a.raw - b.raw || b.folk.length - a.folk.length || a.t.id - b.t.id)[0];
  if (!best) return;
  const folk = [...best.folk].sort((a, b) => a.age / a.maxAge - b.age / b.maxAge || a.id - b.id).slice(0, ENCLAVE_FOUNDERS);
  const inFolk = new Set(folk.map((a) => a.id));
  for (const a of folk) {
    a.holdout = true;
    a.rediffPull = 0;
    // 伴侶が里の外に残るなら、絆はそこで解ける
    if (a.partnerId !== null && !inFolk.has(a.partnerId)) {
      const p = state.agents.find((x) => x.id === a.partnerId);
      if (p) p.partnerId = null;
      a.partnerId = null;
      a.gestationTimer = 0;
    }
  }
  const name = territoryLabel(best.t);
  state.civ.enclave = { territoryId: best.t.id, name, cycle: state.cycleCount, founders: folk.length };
  state.legacyStats.enclaves++;
  const text = `🏡【隠れ里】衰えの時代を前に、『${name}』の若い${folk.length}人は時代の流れから離れ、人間のまま次の文明紀を待つことを選びました。`;
  appendWorldLog(state, text, 'text-emerald-300');
  state.orgRecords.push({ tick: state.tick, cycle: state.cycleCount, category: 'governance', subject: name, text });
}

/** 時代の張力は満ちたが、歪みが小さく衰退期に入らなかった（PhaseGate から、見直しの間隔で） */
export function noteHeldOut(state: SimulationWorldState): void {
  const civ = state.civ;
  civ.heldOutReviews++;
  if (civ.heldOutLogged || civ.heldOutReviews < 3) return;
  civ.heldOutLogged = true;
  appendWorldLog(
    state,
    `🛡️【持ちこたえる文明】第${state.cycleCount}文明紀は衰えの兆しを抱えながらも、食料と統治と人の結びつきで崩れずにいます（歪み ${effectiveStrain(state).toFixed(2)}）。`,
    'text-emerald-200'
  );
}

/** 衰退期の染まり方（0.25〜1）。暮らす場所の歪みが大きいほど深い */
export function declineDepth(state: SimulationWorldState, a: WorldAgent): number {
  return clamp(0.25 + (localStrainOf(state, a) - 0.2) * 1.25, 0.25, 1);
}

/** この深さを超えて染まった者は、衰退期の始まりに伴侶の絆を失う */
export const DECLINE_BREAK_DEPTH = 0.55;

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
