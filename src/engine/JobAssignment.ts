/**
 * 18職業への動的転職（v3_5.md 3.1）
 *
 * JOB_REVIEW_INTERVAL ティックごとに、人間（非偉人・非不死）それぞれについて
 *   JobScore(i, j) = S(W_i, W_j)² × ConditionBonus(i, j) × DemandMultiplier(j)
 * を全職業で計算し、最も高い職業へ転職する。S は思考偏差の近似率（calcAffinity、0〜1）。
 * 転職の行ったり来たりを防ぐため、今の職業より 15% 以上高い職業があるときだけ移る。
 *
 * DemandMultiplier は「望ましい就業人数 ÷ 今の就業人数」。望ましい人数は都市の需給から決まり、
 * 食料充足率が下がると一次産業（食料）の枠が広がる。緊縮期・飢饉期には三次産業（商人・銀行・語り部）の
 * 維持費が払えず枠が 0 になるため、失職した市民は自動的に一次産業へ戻る（v3_5.md 4.3）。
 */

import { inEconomyScope } from './LocalEconomy';
import { priceJobSignal } from './MarketPrices';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { JOBS, JOB_REVIEW_INTERVAL, getJobDefinition } from '../data/ecologyAndIndustries';
import type { JobDefinition, JobId } from '../data/ecologyAndIndustries';
import { calcAffinity, clamp } from '../utils/math';
import { isTidalLawActive } from '../models/WorldState';
import { preservedFoodTotal, rawFoodTotal } from '../models/EcosystemGrid';

const SWITCH_MARGIN = 1.15;

/** 大潮律が目指す倉庫の在庫（食料充足率、何生活日分か） */
const TIDAL_LAW_TARGET_DAYS = 2.5;

/** 転職の対象になる人間（非偉人・非不死） */
export function isWorkingHuman(a: WorldAgent): boolean {
  return a.species === 'human' && !a.isLegend && !a.isImmortal && inEconomyScope(a);
}

/** 職業ごとの就業人数 */
export function countJobs(state: SimulationWorldState): Record<JobId, number> {
  const counts = Object.fromEntries(JOBS.map((j) => [j.id, 0])) as Record<JobId, number>;
  for (const a of state.agents) {
    if (a.job && isWorkingHuman(a)) counts[a.job]++;
  }
  return counts;
}

/** 職業ごとの労働力（就業人数を年齢による働ける力 workCapacity で重み付けしたもの） */
export function countJobLabor(state: SimulationWorldState): Record<JobId, number> {
  const labor = Object.fromEntries(JOBS.map((j) => [j.id, 0])) as Record<JobId, number>;
  for (const a of state.agents) {
    if (a.job && isWorkingHuman(a)) labor[a.job] += a.workCapacity;
  }
  return labor;
}

/**
 * 都市の需給から職業ごとの「望ましい就業比率の重み」を求める。
 * 食料が足りないほど一次産業（食料）の重みが増え、緊縮期・飢饉期は商人・銀行・語り部の重みが 0 になる。
 */
export function computeJobTargetWeights(
  state: SimulationWorldState,
  workers: WorldAgent[]
): Record<JobId, number> {
  const n = Math.max(1, workers.length);
  const wh = state.warehouse;
  const regime = state.foodRegime;
  const scarce = regime === 'austerity' || regime === 'famine';
  const fa = state.facilityActive;

  // 大潮律は在庫が配給の TIDAL_LAW_TARGET_DAYS 日分に保たれるよう、食料と保存の働き手を計画的に割り振る
  const tidalLaw = isTidalLawActive(state);
  const felt = Math.max(0.3, state.foodSufficiencyFelt);
  const foodPressure = tidalLaw
    ? clamp(TIDAL_LAW_TARGET_DAYS / felt, 0.1, 3)
    : clamp(1.3 / felt, 0.6, 3);
  const raw = rawFoodTotal(wh);
  const preserveNeed =
    clamp(0.4 + (raw / (raw + preservedFoodTotal(wh) + 1)) * 2, 0.4, 2.4) *
    (tidalLaw && felt < TIDAL_LAW_TARGET_DAYS ? 1.6 : 1);
  const perCapita = (v: number): number => v / n;
  const materialsNeed = clamp(1.4 - perCapita(wh.materials) * 2, 0.3, 1.4);
  // 市場で買おうとしている人（ミッション）の数が、作り手の需要として職業の割り振りに届く
  const wanting = (kinds: string[]): number =>
    workers.filter((a) => a.mission && a.mission.route === 'buy' && kinds.includes(a.mission.kind)).length / n;
  const toolsNeed = clamp(1.3 - perCapita(wh.tools) * 2 + wanting(['tool', 'gloves']) * 3, 0.3, 2);
  const rebels = state.agents.filter((a) => a.isRebel && inEconomyScope(a)).length;
  const weaponsNeed = clamp(0.5 + (rebels / n) * 4 + wanting(['weapon']) * 3, 0.5, 2);
  const currencyNeed = clamp(1.3 - perCapita(wh.saltCurrency) * 0.4, 0.3, 1.3);
  const avgNoise = workers.reduce((sum, a) => sum + a.noise, 0) / n;
  const afflicted = workers.filter((a) => a.saltLevel >= 25).length;
  const service = scarce ? 0 : regime === 'abundance' ? 1.3 : 1;
  const essential = scarce ? 0.5 : 1;

  // 値上がりした品の作り手は稼ぎが増え、枠が広がる（値段は需給で動く。大潮律は計画配給のため食料の値段を見ない）
  const foodPrice = tidalLaw ? 1 : priceJobSignal(state, 'food');
  const toolPrice = (priceJobSignal(state, 'tool') + priceJobSignal(state, 'gloves')) / 2;

  return {
    fisher_hunter: 1.0 * foodPressure * foodPrice,
    farmer: 1.0 * foodPressure * foodPrice,
    aquaculturist: 0.8 * foodPressure * foodPrice,
    herder: 0.4 * foodPressure * foodPrice,
    miner: 0.35 * currencyNeed * essential,
    forester: 0.3 * materialsNeed,
    food_preserver: 0.35 * preserveNeed,
    minter: wh.rawShiohaku > 1 ? 0.2 * currencyNeed : 0,
    artisan: 0.25 * toolsNeed * essential * toolPrice,
    apothecary: 0.15 * clamp(avgNoise / 35, 0.3, 2) * priceJobSignal(state, 'mistWater'),
    weaponsmith: 0.12 * weaponsNeed * essential * priceJobSignal(state, 'weapon'),
    merchant: 0.35 * service * (fa.market ? 1 : 0.4),
    banker: 0.08 * service,
    salt_scraper: fa.clinic ? Math.min(afflicted, 6) * 0.03 : 0,
    bell_warden: fa.bellpost ? 0.12 * essential : 0,
    innkeeper: fa.tavern ? 0.15 * (scarce ? 0.3 : 1) : 0,
    // 語り部は豊穣期にしか食べていけない（v3_5.md 3.2）
    storyteller: regime === 'abundance' ? 0.12 : 0,
    mercenary: 0.15 * essential,
  };
}

/**
 * 需要倍率 DemandMultiplier：望ましい就業人数に対して今の就業人数が少ないほど高い。
 * これにより職業ごとの人数が需給に応じて自然に釣り合う。
 */
export function computeJobDemand(
  state: SimulationWorldState,
  workers: WorldAgent[],
  counts: Record<JobId, number>
): Record<JobId, number> {
  const targets = computeJobTargets(state, workers);
  const demand = {} as Record<JobId, number>;
  for (const job of JOBS) demand[job.id] = demandFromTarget(targets[job.id], counts[job.id]);
  return demand;
}

/** 職業ごとの望ましい就業人数 */
function computeJobTargets(state: SimulationWorldState, workers: WorldAgent[]): Record<JobId, number> {
  const weights = computeJobTargetWeights(state, workers);
  const total = Object.values(weights).reduce((x, y) => x + y, 0) || 1;
  const targets = {} as Record<JobId, number>;
  for (const job of JOBS) targets[job.id] = (weights[job.id] / total) * workers.length;
  return targets;
}

function demandFromTarget(target: number, count: number): number {
  return target <= 0 ? 0 : clamp((target + 0.5) / (count + 0.5), 0.15, 4);
}

/** ステータスによる就業条件（満たさなければ 0） */
export function jobConditionBonus(agent: WorldAgent, job: JobDefinition): number {
  switch (job.id) {
    case 'banker':
      return agent.wealth >= 90 && agent.w[2] > 0.65 ? 1.5 : 0;
    case 'storyteller':
      return agent.saltLevel >= 25 ? 1.4 : agent.w[3] > 0.55 ? 0.6 : 0;
    case 'mercenary':
      return agent.w[0] > 0.45 && agent.energy > 60 ? 1.3 : 0;
    case 'salt_scraper':
      return agent.saltLevel === 0 ? 1 : 0.3;
    case 'miner':
      return agent.saltLevel < 40 ? 1 : 0.4;
    default:
      return 1;
  }
}

function scoreJob(agent: WorldAgent, job: JobDefinition, demand: number): number {
  const s = calcAffinity(agent.w, job.idealW as WorldAgent['w']);
  return s * s * jobConditionBonus(agent, job) * demand;
}

/** 職業の見直し（JOB_REVIEW_INTERVAL ごと）。新生児や無職はすぐ就業する */
export function reviewJobs(state: SimulationWorldState): void {
  // 静寂期に働くのは、隠れ里の遺民だけ（CivilizationSystem）
  if (state.isDormantEra && !state.civ.enclave) return;
  const workers = state.agents.filter(isWorkingHuman);
  if (workers.length === 0) return;
  const periodic = state.tick % JOB_REVIEW_INTERVAL === 0;
  if (!periodic && workers.every((a) => a.job !== null)) return;

  // 一人が転職するたびに就業人数と需要倍率を更新する（全員が同じ職へ一斉に移るのを防ぐ）
  const targets = computeJobTargets(state, workers);
  const counts = countJobs(state);
  const demandOf = (id: JobId): number => demandFromTarget(targets[id], counts[id]);
  for (const a of workers) {
    if (!periodic && a.job !== null) continue;
    let best: JobDefinition | null = null;
    let bestScore = 0;
    for (const job of JOBS) {
      const sc = scoreJob(a, job, demandOf(job.id));
      if (sc > bestScore) {
        bestScore = sc;
        best = job;
      }
    }
    if (!best) continue;
    if (a.job !== null && a.job !== best.id) {
      const cur = getJobDefinition(a.job);
      const curScore = scoreJob(a, cur, demandOf(cur.id));
      if (bestScore < curScore * SWITCH_MARGIN) continue;
    }
    if (a.job !== best.id) {
      if (a.job !== null) counts[a.job]--;
      counts[best.id]++;
      a.job = best.id;
      a.role = best.label;
    }
  }
}
