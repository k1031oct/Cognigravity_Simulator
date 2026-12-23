/**
 * 人間同士の4大抗争と10種の共同体パターン（v3_5.md 第5節）
 *
 * 抗争（CONFLICT_CHECK_INTERVAL ごと）。確率や固定の再発間隔は持たず、原因の強さに比例して溜まる「火種」
 * （CONFLICT_FUSE_RATE）が 1 に達し、相手・場所・潮がそろった時に起きる
 *   1. 採掘権小競り合い：干潮の下層市場で w3 > MINING_W3 の採掘者や、鉱脈の噂を聞いて押しかけた採掘者どうしが鉱脈を奪い合い、敗者は上げ潮に押し込まれて半塩化する
 *   2. 拝海派 vs 仰山派：拝海派（w2 > +0.55 か海寄りの血）と仰山派（w2 < −0.55 か山寄りの血）が近くで出会い、
 *      思考が相容れない（S < 0.30）か血筋が逆向きなら、風鈴や道具が壊される。傭兵がいれば鎮圧される
 *   3. 塩一揆：富 < 10・濁り ≥ 70・w1 > 0.40 の貧困層が4人以上いると氷室銀行（富裕層の塩貨）を襲う。
 *      成功すれば富を再分配し、失敗すれば首謀者は強制塩化刑（防波堤の礎石）に処される
 *   4. 潮だまりの決闘：恨みを抱えた者（破局直後、抗争で敗れた直後）や w4 > 0.65 の者どうしが干潮の潮だまりで決闘し、因縁と濁りを精算する
 *
 * 人間の W はひとつの文明の中で強く揃う（近似率 S がほぼ 0.9 以上）ため、仕様書どおりの w2 の極性だけでは内紛がまず起こらない。
 * 採掘の閾値は実測の分布に合わせて下げ、派閥には混血の血筋（heritage）も加えた（DEVELOPMENT_PLAN ISSUE-09）。
 * 参加者には「抗争の日」の生活スタイル効果（LifestyleFeedback）が掛かる。
 *
 * 共同体（COMMUNITY_REVIEW_INTERVAL ごと）の判定と拠点バフは CommunityPatterns.ts。
 */

import { destroyHeld } from './Trade';
import type { SimulationWorldState } from "../models/WorldState";
import { appendWorldLog } from "../models/WorldState";
import type { WorldAgent } from "../models/WorldAgent";
import { conflictShared } from "./SharedActivity";
import {
  getJobDefinition,
} from "../data/ecologyAndIndustries";
import {
  COMMUNITY_REVIEW_INTERVAL,
  CONFLICT_CHECK_INTERVAL,
  CONFLICT_FUSE_RATE,
  CONFLICT_LABELS,
} from "../data/conflictsAndCommunities";
import type { ConflictType } from "../data/conflictsAndCommunities";
import { isWorkingHuman } from "./JobAssignment";
import { isSocialBeing } from "../models/SpeciesSociety";
import { pushOverPull } from "./WForces";
import { processCommunities } from "./CommunityPatterns";
import { currentEconomyTerritory, forEachEconomy, inEconomyScope } from "./LocalEconomy";
import { isContractedGuard, isOrganizedPoor, reviewOrganizations } from "./OrganizationSystem";
import { territoryLabel } from "../models/TerritoryTypes";
import { followsVeinRumor } from "./InformationPropagation";
import { noteSkirmish, skirmishActor } from "./MiningSkirmishSense";
import { perceivesPerson } from "./InterpreterSense";
import { reportDeed } from './Renown';
import { noteCrossIncident } from './OrganizationSystem';
import { yAtLevel } from '../models/Geography';

/** 干潮とみなす潮位 */
const LOW_TIDE = 0.45;
/** 採掘権を争う w3 の閾値（仕様書 0.50。人間の w3 は 0.1〜0.5 に収まるため実測に合わせて下げる） */
const MINING_W3 = 0.3;
/** 派閥を分ける血筋の偏り */
const FACTION_HERITAGE = 0.3;
/** 抗争ログの最短間隔（ティック） */
const CONFLICT_LOG_INTERVAL = 120;

/** 毎ティック呼ぶ。抗争・共同体の判定と共同体バフを処理する */
export function processConflictsAndCommunities(
  state: SimulationWorldState,
  tideLevel: number,
): void {
  // （静寂期は観測ラベル。人間が0でも止めない。docs/human-emergence-causal-repair-spec-2026-12-14.md）
  const quiet = false;
  // 抗争は経済の担い手（人間と、職に就いた海・山の民）のあいだで、共同体は3種族すべてに開く（3種族の社会形成）
  const humans = quiet ? [] : state.agents.filter(isWorkingHuman);
  const members = quiet ? [] : state.agents.filter((a) => isSocialBeing(a) && inEconomyScope(a));
  if (members.length === 0) {
    if (!quiet) state.communities = [];
    // 人が絶えても、残った組織・統治・外交は見直して解散させる
    if (state.tick % COMMUNITY_REVIEW_INTERVAL === 0 && (state.organizations.length > 0 || state.relations.length > 0)) {
      reviewOrganizations(state);
    }
    return;
  }
  // 抗争は経済（都市と、自分の倉庫を持つ集落・街）ごとに、その住人どうしで起きる。火種も街ごとに溜まる
  if (state.tick % CONFLICT_CHECK_INTERVAL === 0) {
    forEachEconomy(state, () => {
      const local = humans.filter(inEconomyScope);
      if (local.length === 0) return;
      if (local.length > 0) processConflicts(state, local, tideLevel);
    });
  }
  // 目的の一致から共同体の芽が生まれ・育ち・解ける（人ごとの見直し）
  processCommunities(state, members);
  // 共同体から、続いていく組織・長・統治・外交を見直す（OrganizationSystem）
  if (state.tick % COMMUNITY_REVIEW_INTERVAL === 0) reviewOrganizations(state);
}

/* ─────────────────────────── 抗争 ─────────────────────────── */

function processConflicts(
  state: SimulationWorldState,
  humans: WorldAgent[],
  tideLevel: number,
): void {
  const lowTide = tideLevel < LOW_TIDE;
  tryMiningSkirmish(state, humans, lowTide);
  tryFactionStrife(state, humans);
  trySaltRiot(state, humans);
  tryTidepoolDuel(state, humans, lowTide);
}

/** 抗争の火種を原因の強さ（cause）だけ溜め、1 に達していれば true */
function fuseLit(state: SimulationWorldState, type: ConflictType, cause: number): boolean {
  const peace = 1;
  state.conflictFuse[type] = Math.min(
    1.5,
    state.conflictFuse[type] + CONFLICT_FUSE_RATE[type] * cause * peace,
  );
  return state.conflictFuse[type] >= 1;
}

function recordConflict(
  state: SimulationWorldState,
  type: ConflictType,
  participants: WorldAgent[],
  message: string,
  color: string,
): void {
  state.internalConflictsCount++;
  state.cycleConflictsCount++;
  state.conflictCounts[type]++;
  state.conflictFuse[type] = 0;
  // 抗争の W・濁りの変化は、関わった人どうしで本人が知覚している相手がいた人だけ（SharedActivity。2026-12-20 その12 A-個体 14）
  conflictShared(state, participants);
  // 抗争は居合わせた人に見られ、関わった人についての出来事として語られうる（小さな出来事）
  for (let i = 0; i + 1 < participants.length; i++) noteCrossIncident(state, participants[i], participants[i + 1]);
  const [first, ...rest] = participants;
  if (first) {
    reportDeed(state, first, 'conflict', participants.length >= 6 ? 2 : 1, message, {
      alsoAbout: rest.slice(0, 3).map((o) => ({ kind: 'person' as const, id: o.id })),
    });
  }
  if (state.tick - state.lastConflictLogTick >= CONFLICT_LOG_INTERVAL) {
    state.lastConflictLogTick = state.tick;
    const where = currentEconomyTerritory();
    appendWorldLog(state, `⚔️【${CONFLICT_LABELS[type]}】${where ? `『${territoryLabel(where)}』で、` : ''}${message}`, color);
  }
}

/** 動機（score）の強い2人を選ぶ */
function pickPair(
  pool: WorldAgent[],
  score: (a: WorldAgent) => number,
): [WorldAgent, WorldAgent] {
  const sorted = [...pool].sort((x, y) => score(y) - score(x) || x.id - y.id);
  return [sorted[0], sorted[1]];
}

function tryMiningSkirmish(
  state: SimulationWorldState,
  humans: WorldAgent[],
  lowTide: boolean,
): void {
  const miners = humans.filter(
    (a) =>
      a.job !== null &&
      getJobDefinition(a.job).behavior === "market" &&
      // 強欲な者に加えて、同じ鉱脈の噂を聞いて押しかけた者も奪い合いに加わる（InformationPropagation）
      (a.w[2] > MINING_W3 || followsVeinRumor(state, a)),
  );
  // 鉱脈が少ないほど奪い合いは激しくなる。激しさは行為者本人の知覚だけで決まる（目に入る鉱脈と、知覚している他の鉱夫。
  // 世界の鉱夫の数・世界の結節の総数は読まない。2026-12-20 判断5。MiningSkirmishSense）
  noteSkirmish(state, '判断:見た（Tick）');
  const sight = skirmishActor(state, miners);
  noteSkirmish(state, sight ? '判断:奪い合いの場にいる行為者あり（Tick）' : '判断:奪い合いの場にいる行為者なし（火種を溜めない。Tick）');
  const lit = fuseLit(state, "mining_skirmish", sight ? 0.2 + sight.competition : 0);
  if (lit && sight && !lowTide) noteSkirmish(state, '火種は満ちたが干潮でない（Tick）');
  if (!lit || !lowTide || !sight) return;
  // 行為者と、行為者が知覚している鉱夫のうち最も強欲な者が鉱脈を奪い合い、体力・強欲・手持ちの富（道具）で勝敗が決まる
  const a = sight.actor;
  const b = sight.rivals[0];
  noteSkirmish(state, '起きた（件）');
  noteSkirmish(state, '起きた:行為者の目に入る鉱脈（計）', sight.veinsSeen);
  noteSkirmish(state, '起きた:行為者が知覚した鉱夫・本人を含む（計）', 1 + sight.rivals.length);
  noteSkirmish(state, '起きた:激しさ（計）', sight.competition);
  if (!perceivesPerson(state, a, b)) noteSkirmish(state, '監査:相手を行為者が知覚していなかった（件）');
  const power = (x: WorldAgent): number =>
    x.energy + x.w[2] * 30 + Math.min(20, x.wealth / 5);
  const [winner, loser] = power(a) >= power(b) ? [a, b] : [b, a];
  const loot = loser.wealth * 0.3;
  loser.wealth -= loot;
  loser.dayExemptLoss += loot; // 奪われた分は支出に数えない
  winner.wealth += loot;
  // 上げ潮押し込み（半塩化トラップ）
  loser.saltLevel = Math.min(100, loser.saltLevel + 20);
  loser.sufferCombatAttrition(15);
  loser.holdGrudge(state.tick);
  recordConflict(
    state,
    "mining_skirmish",
    [a, b],
    `干潮の水没市場で #${winner.id} と #${loser.id} が潮珀の鉱脈を奪い合い、敗れた #${loser.id} は上げ潮に押し込まれて半塩化しました。`,
    "text-orange-300",
  );
}

function tryFactionStrife(state: SimulationWorldState, humans: WorldAgent[]): void {
  const proxyWar = false;
  const avgW2 = humans.reduce((s, a) => s + a.w[1], 0) / humans.length;
  const wGap = proxyWar ? 0.08 : 0.55;
  const hGap = proxyWar ? FACTION_HERITAGE / 2 : FACTION_HERITAGE;
  const center = proxyWar ? avgW2 : 0;
  const sea = humans.filter((a) => a.w[1] > center + wGap || a.heritage > hGap);
  const mountain = humans.filter(
    (a) => !sea.includes(a) && (a.w[1] < center - wGap || a.heritage < -hGap),
  );
  // 二派に割れているほど火種は溜まる
  const n = humans.length;
  const polarization = (4 * sea.length * mountain.length) / (n * n);
  const lit = fuseLit(
    state,
    "faction_strife",
    sea.length > 0 && mountain.length > 0 ? 0.4 + polarization : 0,
  );
  if (!lit || sea.length === 0 || mountain.length === 0) return;
  let pair: [WorldAgent, WorldAgent] | null = null;
  for (const s of sea) {
    const m = mountain.find(
      (x) =>
        Math.hypot(x.x - s.x, x.y - s.y) < 0.15 &&
        (proxyWar ||
          pushOverPull(s.w, x.w) ||
          s.heritage * x.heritage < 0),
    );
    if (m) {
      pair = [s, m];
      break;
    }
  }
  if (!pair) return;
  const near = (p: WorldAgent, side: WorldAgent[]): WorldAgent[] =>
    side.filter((x) => Math.hypot(x.x - p.x, x.y - p.y) < 0.2).slice(0, 3);
  const participants = [...near(pair[0], sea), ...near(pair[1], mountain)];
  // 傭兵に加え、街と守りの契約を結んだ傭兵団の団員も鎮圧に駆けつける（OrganizationSystem）
  const mercenaries = humans.filter((a) => a.job === "mercenary" || isContractedGuard(state, a));
  const suppressed = mercenaries.length > 0;
  const damage = suppressed ? 1 : 2;
  // 風鈴破壊・煙幕筒襲撃
  // 作り手の手元の品が壊される（倉庫はない）
  destroyHeld(state, 'gloves', damage);
  destroyHeld(state, 'tool', damage);
  destroyHeld(state, 'weapon', 1);
  for (const p of participants) {
    p.sufferCombatAttrition(suppressed ? 6 : 12);
    if (suppressed) p.rebellion = Math.max(0, p.rebellion - 20);
    else p.holdGrudge(state.tick);
  }
  for (const m of mercenaries.slice(0, 3)) m.wealth += 3;
  recordConflict(
    state,
    "faction_strife",
    participants,
    suppressed
      ? `広場で拝海派と仰山派が衝突し風鈴が砕かれましたが、傭兵${mercenaries.length}人が駆けつけて鎮圧しました。`
      : `広場で拝海派と仰山派が衝突し、煙幕筒が焚かれて工房の道具が壊されました。止める傭兵はいません。`,
    "text-orange-300",
  );
}

function trySaltRiot(state: SimulationWorldState, humans: WorldAgent[]): void {
  const avgWealth = humans.reduce((s, a) => s + a.wealth, 0) / Math.max(1, humans.length);
  const poor = humans.filter(
    // 腹を空かせた本人ほど、怒りに火がつきやすい（社会の食料局面ではなく本人の食料値）
    (a) => a.wealth < 8 && a.noise >= (a.satiety < 30 ? 25 : 33) && a.w[0] > 0.22,
  );
  const rich = humans.filter((a) => a.wealth >= Math.max(26, avgWealth * 1.8));
  // 奪う相手は実在する富裕な人だけ（倉庫はない）
  const hasTargetWealth = rich.length >= 1;
  if (!fuseLit(state, "salt_riot", hasTargetWealth && poor.length >= 4 ? poor.length / 2.5 : 0) || poor.length < 4 || !hasTargetWealth) {
    return;
  }
  const guards = humans.filter((a) => a.job === "mercenary" || isContractedGuard(state, a)).length;
  // 一揆の勢い（人数と怒り）が衛兵と銀行の守りを上回れば成功する。下層の採掘団に組織された者は勢いを増す
  const fury = poor.reduce((s, a) => s + (a.rebellion + a.noise) / 100 + (isOrganizedPoor(state, a) ? 0.5 : 0), 0);
  const success = fury > guards * 2 + 2;
  if (success) {
    let pool = 0;
    for (const r of rich) {
      const take = r.wealth * 0.3;
      r.wealth -= take;
      r.dayExemptLoss += take;
      pool += take;
    }
    for (const p of poor) {
      p.wealth += pool / poor.length;
      p.rebellion = Math.max(0, p.rebellion - 25);
    }
    recordConflict(
      state,
      "salt_riot",
      poor,
      `体温破産した${poor.length}人が氷室銀行を襲い、富裕層の塩貨を奪って分け合いました。`,
      "text-rose-300",
    );
    return;
  }
  const leader = poor.reduce((x, y) =>
    y.rebellion + y.noise > x.rebellion + x.noise ? y : x,
  );
  // 強制塩化刑：首謀者は防波堤の礎石になる
  leader.saltLevel = 100;
  leader.energy = 0;
  if (state.statues.length < 70) state.statues.push({ x: leader.x, y: yAtLevel(leader.x, 0.68, leader.y) });
  for (const p of poor) p.rebellion = Math.max(0, p.rebellion - 10);
  recordConflict(
    state,
    "salt_riot",
    poor,
    `${poor.length}人の塩一揆は鎮圧され、首謀者 #${leader.id} は強制塩化刑に処されて防波堤の礎石となりました。`,
    "text-rose-300",
  );
}

function tryTidepoolDuel(
  state: SimulationWorldState,
  humans: WorldAgent[],
  lowTide: boolean,
): void {
  const duelists = humans.filter(
    (a) => a.grudgeUntil >= state.tick || a.w[3] > 0.65,
  );
  const lit = fuseLit(state, "tidepool_duel", Math.min(3, duelists.length / 2));
  if (!lit || !lowTide || duelists.length < 2) return;
  // 最も濁りを溜めた2人が決闘し、体力・闘争心・越境の経験で勝敗が決まる
  const [a, b] = pickPair(duelists, (x) => x.noise);
  const power = (x: WorldAgent): number =>
    x.energy + x.w[0] * 30 + x.scaleCharge * 0.25;
  const [winner, loser] = power(a) >= power(b) ? [a, b] : [b, a];
  winner.noise = Math.max(0, winner.noise - 30);
  loser.noise = Math.max(0, loser.noise - 15);
  loser.sufferCombatAttrition(30);
  a.grudgeUntil = -1;
  b.grudgeUntil = -1;
  recordConflict(
    state,
    "tidepool_duel",
    [a, b],
    `干潮の潮だまりで #${a.id} と #${b.id} が満潮までの決闘に臨み、#${winner.id} が因縁を精算しました。`,
    "text-amber-200",
  );
}
