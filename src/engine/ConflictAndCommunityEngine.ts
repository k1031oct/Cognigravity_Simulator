/**
 * 人間同士の4大抗争と10種の共同体パターン（v3_5.md 第5節）
 *
 * 抗争（CONFLICT_CHECK_INTERVAL ごと）
 *   1. 採掘権小競り合い：干潮の下層市場で w3 > MINING_W3 の採掘者どうしが鉱脈を奪い合い、敗者は上げ潮に押し込まれて半塩化する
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

import type { SimulationWorldState } from "../models/WorldState";
import { appendWorldLog } from "../models/WorldState";
import type { WorldAgent } from "../models/WorldAgent";
import type { SeededRandom } from "../utils/prng";
import { applyLifestyleDay } from "../models/LifestyleFeedback";
import {
  ECOLOGY_MACRO_TICK,
  getJobDefinition,
} from "../data/ecologyAndIndustries";
import {
  COMMUNITY_REVIEW_INTERVAL,
  CONFLICT_CHECK_INTERVAL,
  CONFLICT_COOLDOWN,
  CONFLICT_LABELS,
} from "../data/conflictsAndCommunities";
import type { ConflictType } from "../data/conflictsAndCommunities";
import { isWorkingHuman } from "./JobAssignment";
import { calcAffinity } from "../utils/math";
import { applyCommunityBuffs, detectCommunities } from "./CommunityPatterns";

/** 干潮とみなす潮位 */
const LOW_TIDE = 0.45;
/** 採掘権を争う w3 の閾値（仕様書 0.50。人間の w3 は 0.1〜0.5 に収まるため実測に合わせて下げる） */
const MINING_W3 = 0.3;
/** 派閥を分ける血筋の偏り */
const FACTION_HERITAGE = 0.3;
/** 抗争に敗れた者が恨みを抱える期間（ティック） */
const GRUDGE_TICKS = 160;
/** 抗争ログの最短間隔（ティック） */
const CONFLICT_LOG_INTERVAL = 120;

/** 毎ティック呼ぶ。抗争・共同体の判定と共同体バフを処理する */
export function processConflictsAndCommunities(
  state: SimulationWorldState,
  rng: SeededRandom,
  tideLevel: number,
): void {
  if (state.isDormantEra) return;
  const humans = state.agents.filter(isWorkingHuman);
  if (humans.length === 0) {
    state.communities = [];
    return;
  }
  if (state.tick % CONFLICT_CHECK_INTERVAL === 0)
    processConflicts(state, humans, rng, tideLevel);
  // 時代が変わった直後にも判定し直し、前の時代の共同体が残らないようにする
  if (
    state.tick % COMMUNITY_REVIEW_INTERVAL === 0 ||
    state.eraName !== state.communityEraName
  ) {
    state.communityEraName = state.eraName;
    detectCommunities(state, humans);
  }
  if (state.tick % ECOLOGY_MACRO_TICK === 0) applyCommunityBuffs(state);
}

/* ─────────────────────────── 抗争 ─────────────────────────── */

function processConflicts(
  state: SimulationWorldState,
  humans: WorldAgent[],
  rng: SeededRandom,
  tideLevel: number,
): void {
  const lowTide = tideLevel < LOW_TIDE;
  // 大潮律の理想郷では争いが消え、沈黙の聖女の講和の時代は争いが起こりにくい（ロアとの整合）
  if (state.activeBranchIds.has("utopia_architect")) return;
  const calm = state.activeBranchIds.has("silent_saint") ? 0.3 : 1;
  const ready = (t: ConflictType): boolean =>
    state.tick >= state.conflictCooldowns[t] && rng.next() < calm;
  if (lowTide && ready("mining_skirmish"))
    tryMiningSkirmish(state, humans, rng);
  if (ready("faction_strife")) tryFactionStrife(state, humans, rng);
  if (ready("salt_riot")) trySaltRiot(state, humans, rng);
  if (lowTide && ready("tidepool_duel")) tryTidepoolDuel(state, humans, rng);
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
  state.conflictCooldowns[type] = state.tick + CONFLICT_COOLDOWN[type];
  for (const a of participants) applyLifestyleDay(a, "conflict", state.tick);
  if (state.tick - state.lastConflictLogTick >= CONFLICT_LOG_INTERVAL) {
    state.lastConflictLogTick = state.tick;
    appendWorldLog(state, `⚔️【${CONFLICT_LABELS[type]}】${message}`, color);
  }
}

/** 2人を選ぶ（rng 順） */
function pickPair(
  rng: SeededRandom,
  pool: WorldAgent[],
): [WorldAgent, WorldAgent] {
  const i = rng.int(0, pool.length);
  let j = rng.int(0, pool.length - 1);
  if (j >= i) j++;
  return [pool[i], pool[j]];
}

function tryMiningSkirmish(
  state: SimulationWorldState,
  humans: WorldAgent[],
  rng: SeededRandom,
): void {
  if (state.shiohakuNodes.length === 0) return;
  const miners = humans.filter(
    (a) =>
      a.job !== null &&
      getJobDefinition(a.job).behavior === "market" &&
      a.w[2] > MINING_W3,
  );
  if (miners.length < 2 || rng.next() > 0.5) return;
  const [a, b] = pickPair(rng, miners);
  const power = (x: WorldAgent): number =>
    x.energy + x.w[2] * 30 + rng.range(0, 20);
  const [winner, loser] = power(a) >= power(b) ? [a, b] : [b, a];
  const loot = loser.wealth * 0.3;
  loser.wealth -= loot;
  winner.wealth += loot;
  // 上げ潮押し込み（半塩化トラップ）
  loser.saltLevel = Math.min(100, loser.saltLevel + 20);
  loser.energy -= 15;
  loser.grudgeUntil = state.tick + GRUDGE_TICKS;
  recordConflict(
    state,
    "mining_skirmish",
    [a, b],
    `干潮の水没市場で #${winner.id} と #${loser.id} が潮珀の鉱脈を奪い合い、敗れた #${loser.id} は上げ潮に押し込まれて半塩化しました。`,
    "text-orange-300",
  );
}

function tryFactionStrife(
  state: SimulationWorldState,
  humans: WorldAgent[],
  rng: SeededRandom,
): void {
  // 螺旋抗争（代理戦争と二派分裂）の時代は、わずかな偏りでも拝海派・仰山派に割れて衝突する（ロアとの整合）
  const proxyWar =
    state.activeBranchIds.has("spiral_admiral") &&
    !state.activeBranchIds.has("tidal_alchemist") &&
    !state.activeBranchIds.has("silent_saint") &&
    !state.activeBranchIds.has("immortal_swordsman");
  const avgW2 = humans.reduce((s, a) => s + a.w[1], 0) / humans.length;
  const wGap = proxyWar ? 0.08 : 0.55;
  const hGap = proxyWar ? FACTION_HERITAGE / 2 : FACTION_HERITAGE;
  const center = proxyWar ? avgW2 : 0;
  const sea = humans.filter((a) => a.w[1] > center + wGap || a.heritage > hGap);
  const mountain = humans.filter(
    (a) => !sea.includes(a) && (a.w[1] < center - wGap || a.heritage < -hGap),
  );
  if (sea.length === 0 || mountain.length === 0) return;
  let pair: [WorldAgent, WorldAgent] | null = null;
  for (const s of sea) {
    const m = mountain.find(
      (x) =>
        Math.hypot(x.x - s.x, x.y - s.y) < 0.15 &&
        (proxyWar ||
          calcAffinity(s.w, x.w) < 0.3 ||
          s.heritage * x.heritage < 0),
    );
    if (m) {
      pair = [s, m];
      break;
    }
  }
  if (!pair || rng.next() > 0.5) return;
  const near = (p: WorldAgent, side: WorldAgent[]): WorldAgent[] =>
    side.filter((x) => Math.hypot(x.x - p.x, x.y - p.y) < 0.2).slice(0, 3);
  const participants = [...near(pair[0], sea), ...near(pair[1], mountain)];
  const wh = state.warehouse;
  const mercenaries = humans.filter((a) => a.job === "mercenary");
  const suppressed = mercenaries.length > 0;
  const damage = suppressed ? 1 : 2;
  // 風鈴破壊・煙幕筒襲撃
  state.goodsStock = Math.max(0, state.goodsStock - damage);
  wh.tools = Math.max(0, wh.tools - damage);
  wh.weapons = Math.max(0, wh.weapons - 1);
  for (const p of participants) {
    p.energy -= suppressed ? 6 : 12;
    if (suppressed) p.rebellion = Math.max(0, p.rebellion - 20);
    else p.grudgeUntil = state.tick + GRUDGE_TICKS;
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

function trySaltRiot(
  state: SimulationWorldState,
  humans: WorldAgent[],
  rng: SeededRandom,
): void {
  const poor = humans.filter(
    (a) => a.wealth < 10 && a.noise >= 70 && a.w[0] > 0.4,
  );
  if (poor.length < 4) return;
  const rich = humans.filter((a) => a.wealth >= 60);
  const wh = state.warehouse;
  if (rich.length === 0 && wh.saltCurrency < 1) return;
  const guards = humans.filter((a) => a.job === "mercenary").length;
  const success = rng.next() < poor.length / (poor.length + guards * 2 + 2);
  if (success) {
    let pool = wh.saltCurrency * 0.5;
    wh.saltCurrency -= pool;
    for (const r of rich) {
      const take = r.wealth * 0.3;
      r.wealth -= take;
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
  if (state.statues.length < 70) state.statues.push({ x: leader.x, y: 0.68 });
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
  rng: SeededRandom,
): void {
  const duelists = humans.filter(
    (a) => a.grudgeUntil >= state.tick || a.w[3] > 0.65,
  );
  if (duelists.length < 2 || rng.next() > 0.4) return;
  const [a, b] = pickPair(rng, duelists);
  const power = (x: WorldAgent): number =>
    x.energy + x.w[0] * 30 + rng.range(0, 25);
  const [winner, loser] = power(a) >= power(b) ? [a, b] : [b, a];
  winner.noise = Math.max(0, winner.noise - 30);
  loser.noise = Math.max(0, loser.noise - 15);
  loser.energy -= 30;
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
