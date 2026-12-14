/**
 * 職業選択（性質定義 5）
 *
 * 人それぞれが自分の見直しの日に、全職業について
 *   JobScore(i, j) = S(W_i, W_j)² × ConditionBonus(i, j) × 見込みの取り分(j)
 * を計算し、最も高い職へ移る。S は思考偏差の近似率（calcAffinity、0〜1）。
 * 見込みの取り分は「市場の合図（値段・不足・客の懐）÷（就業人数＋自分）」。社会が職の枠を配ることはない。
 * 身についた技能（Skills）のある職ほど見込みが高い（習熟は職を替えても残る）。
 * 転職の行ったり来たりを防ぐため、今の職業より 15% 以上高い職業があるときだけ移る。
 */

import { inEconomyScope } from './LocalEconomy';
import { ownPriceSignal } from './Trade';
import { JOB_PRODUCT } from '../data/jobProducts';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { skillLevel } from './Skills';
import { FACTOR_MAX, FACTOR_MIN, returnFactor } from './WorkReturns';
import { FACTOR_BINS, meterOf, skillStat } from './EmergenceMeter';
import { mechanisms } from './Mechanisms';
import { JOBS, JOB_REVIEW_INTERVAL, getJobDefinition, FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import type { JobDefinition, JobId } from '../data/ecologyAndIndustries';
import { calcAffinity, clamp } from '../utils/math';
import { preservedFoodTotal, rawFoodTotal } from '../models/EcosystemGrid';
import { activeDesire } from './Desires';
import { isSocialBeing } from '../models/SpeciesSociety';
import type { Species } from '../models/types';

const SWITCH_MARGIN = 1.15;
/** 習熟1の技能のある職は、見込みが (1 + これ) 倍になる */
const SKILL_WEIGHT = 2;

/** これを下回る食料値の人は「腹を空かせている」 */
const HUNGRY_SATIETY = 40;
/** 暮らしの蓄えとみなす塩貨。これを超えて持つ人が商い・宿・語りの客になる */
const SPARE_WEALTH = 30;

/** 経済の担い手：人間と、職に就いた海・山の民（3種族の社会形成） */
export function isWorkingHuman(a: WorldAgent): boolean {
  return (a.species === 'human' || (a.job !== null && isSocialBeing(a))) && inEconomyScope(a);
}

/**
 * 海・山の民の「種族の営み」の重み：職の見込みと比べる、生理と戒律に沿った暮らしの値。
 * 種族の始まりの W にどれだけ近いか（近似率の2乗）に掛ける。戒律に反発して W が離れた者ほど職へ出やすい
 */
const NATIVE_WAY_WEIGHT = 0.45;
const SPECIES_ORIGIN_W: Record<Exclude<Species, 'human'>, WorldAgent['w']> = {
  highlander: [0.675, -0.675, -0.675, 0.275],
  abyssal: [-0.375, 0.675, 0.7, 0.475],
};
export function nativeWayScore(a: WorldAgent): number {
  if (a.species === 'human') return 0;
  const s = calcAffinity(a.w, SPECIES_ORIGIN_W[a.species]);
  return s * s * NATIVE_WAY_WEIGHT;
}

/**
 * 食料は種族ごとに閉じる（docs/food-ecology-spec-2026-12-10.md）。食料を生む職は、就いた者の種族の食料を生む。
 * 人間の漁・農・養殖・牧畜・保存食は人間の倉庫へ納めるが、海の民が漁や養殖に就けば海の幸を自分で食べ、
 * 人間の倉庫には入らない。山の民は畑や海の幸を食べないので、食料を生む職は山の民の取り分にならない。
 * 海・山の民の就業は人間の食料の働き手に数えない
 */
export const FOOD_JOBS: ReadonlySet<JobId> = new Set<JobId>(['fisher_hunter', 'farmer', 'aquaculturist', 'herder', 'food_preserver']);
/** 海の民が自分の食料を獲れる職（海の幸を獲る・育てる） */
export const ABYSSAL_OWN_FOOD_JOBS: ReadonlySet<JobId> = new Set<JobId>(['fisher_hunter', 'aquaculturist']);
/** 海の民が漁・養殖に見る取り分：自分の空腹に比例する（市場の合図ではなく、自分の腹） */
const OWN_FOOD_SHARE = 0.6;

/** 人間の食料の働き手に数えるか（食料を生む職の海・山の民は数えない） */
export function countsAsWorker(a: WorldAgent, job: JobId): boolean {
  return a.species === 'human' || !FOOD_JOBS.has(job);
}

/** その職に就いた時の見込みの取り分（海・山の民の食料を生む職は、種族の食料の分だけ） */
function shareFor(a: WorldAgent, id: JobId, marketShare: number): number {
  if (a.species === 'human' || !FOOD_JOBS.has(id)) return marketShare;
  if (a.species === 'abyssal' && ABYSSAL_OWN_FOOD_JOBS.has(id)) return OWN_FOOD_SHARE * Math.max(0, 1 - a.satiety / 100);
  return 0;
}

/** 職を考える海・山の民：市場の合図が見えている者（潮間帯に限らず、海・山の暮らしの場でも。docs/threat-society-spec-2026-12-13.md） */
function nativeConsidering(a: WorldAgent): boolean {
  return a.species !== 'human' && a.job === null && isSocialBeing(a) && inEconomyScope(a) && a.partnerId === null;
}

/** 職業ごとの就業人数 */
export function countJobs(state: SimulationWorldState): Record<JobId, number> {
  const counts = Object.fromEntries(JOBS.map((j) => [j.id, 0])) as Record<JobId, number>;
  for (const a of state.agents) {
    if (a.job && isWorkingHuman(a) && countsAsWorker(a, a.job)) counts[a.job]++;
  }
  return counts;
}

/** 職業ごとの労働力（就業人数を年齢による働ける力 workCapacity で重み付けしたもの） */
export function countJobLabor(state: SimulationWorldState): Record<JobId, number> {
  const labor = Object.fromEntries(JOBS.map((j) => [j.id, 0])) as Record<JobId, number>;
  for (const a of state.agents) {
    if (a.job && isWorkingHuman(a) && countsAsWorker(a, a.job)) labor[a.job] += a.workCapacity;
  }
  return labor;
}

/**
 * 市場で誰の目にも見える合図から、職業ごとの「その品・働きを求める量」を求める（性質定義 5）。
 *  - 値段：本人が覚えている値段が上がった品の作り手は稼げると見込む（Trade。値段は人ごとの覚えで、世界の値ではない）
 *  - 不足：手元の品の薄さ、腹を空かせた人・買いたい物を探している人の多さ
 *  - 客の懐：商い・宿・語りは、暮らしに余る塩貨を持つ客がいるだけ求められる
 * 社会が「何人がこの職に就くべきか」を決めることはない。これを就業人数で割った値が、その職に就いた人の見込みの取り分になる
 */
export function computeJobSignals(state: SimulationWorldState, workers: WorldAgent[]): Record<JobId, number> {
  const n = Math.max(1, workers.length);
  const wh = state.warehouse;
  const fa = state.facilityActive;
  // 人間の食料を求める腹（海・山の民の空腹は人間の食料の需要にならない）
  const hungry = workers.filter((a) => a.species === 'human' && a.satiety < HUNGRY_SATIETY).length / n;
  const foodPressure = clamp(0.8 + hungry * 3, 0.8, 3);
  // 蓄えの食料は人の手元にある（倉庫はない）。生のまま傷みかけている食料の多さが、塩蔵の手を求める
  let raw = 0;
  let preserved = 0;
  let toolsHeld = 0;
  for (const a of workers) {
    raw += rawFoodTotal(a.larder);
    preserved += preservedFoodTotal(a.larder);
    toolsHeld += a.larder.tools;
  }
  const preserveNeed = clamp(0.4 + (raw / (raw + preserved + 1)) * 2, 0.4, 2.4);
  const perCapita = (v: number): number => v / n;
  const materialsNeed = clamp(1.4 - perCapita(wh.materials) * 2, 0.3, 1.4);
  // 市場で買おうとしている人（ミッション）の数が、作り手への需要として届く
  const wanting = (kinds: string[]): number =>
    workers.filter((a) => a.mission && a.mission.route === 'buy' && kinds.includes(a.mission.kind)).length / n;
  const toolsNeed = clamp(1.3 - perCapita(toolsHeld) * 2 + wanting(['tool', 'gloves', 'gear']) * 3, 0.3, 2);
  const rebels = state.agents.filter((a) => a.isRebel && inEconomyScope(a)).length;
  const weaponsNeed = clamp(0.5 + (rebels / n) * 4 + wanting(['weapon']) * 3, 0.5, 2);
  // 塩貨の不足：人々の懐が空なのが誰の目にも見える（塩貨は持っているだけで溶けて減るので、掘り・鋳る人がいないと消えていく）
  const avgWealth = workers.reduce((sum, a) => sum + a.wealth, 0) / n;
  const currencyNeed = clamp(2.5 - avgWealth / 4, 0.3, 2.5) * clamp(1.3 - perCapita(wh.saltCurrency) * 0.4, 0.3, 1.3);
  const avgNoise = workers.reduce((sum, a) => sum + a.noise, 0) / n;
  const afflicted = workers.filter((a) => a.saltLevel >= 25).length;
  // 医療の需要：傷・毒に苦しむ人と身重の人の数をならした値（Medicine）のうち、この経済の人口の分
  const misted = workers.filter((a) => a.etherealness >= 25).length;
  const humansAll = Math.max(1, state.agents.filter((a) => a.species === 'human').length);
  const careNeed = Math.min(8, state.medicalStats.careDemand * (n / humansAll));
  // 客の懐：暮らしの蓄え（SPARE_WEALTH）を超えて持つ人の割合
  const spare = clamp(workers.filter((a) => a.wealth > SPARE_WEALTH).length / n * 2, 0, 1.5);
  // 掲示板がまだない領域では、口伝えで頼まれている依頼の多さが仲介屋の商売の芽になる
  const openRequests = state.quests.filter((q) => q.status === 'open').length;
  const plannedBuildings = state.buildProjects.length;

  return {
    fisher_hunter: 1.0 * foodPressure,
    farmer: 1.0 * foodPressure,
    aquaculturist: 0.8 * foodPressure,
    herder: 0.4 * foodPressure,
    miner: 0.6 * currencyNeed,
    forester: 0.3 * materialsNeed + 0.1 * plannedBuildings,
    food_preserver: 0.35 * preserveNeed,
    minter: wh.rawShiohaku > 1 ? 0.4 * currencyNeed : 0,
    artisan: 0.25 * toolsNeed,
    apothecary: 0.15 * clamp(avgNoise / 35, 0.3, 2) + 0.06 * careNeed,
    weaponsmith: 0.12 * weaponsNeed,
    merchant: 0.35 * spare * (fa.market ? 1 : 0.4),
    banker: 0.08 * spare,
    salt_scraper: (fa.clinic ? 1 : 0.6) * Math.min(afflicted, 8) * 0.08 + 0.06 * careNeed,
    bell_warden: (fa.bellpost ? 0.12 : 0) + 0.08 * Math.min(8, misted) + 0.06 * careNeed,
    innkeeper: fa.tavern ? 0.15 * spare : 0,
    storyteller: 0.12 * spare * spare,
    mercenary: 0.08 + 0.1 * (state.threats.length > 0 ? 1 : 0) + 0.05 * weaponsNeed,
    broker: 0.04 * openRequests,
    builder: 0.25 * plannedBuildings,
  };
}

/** 作る品と、その値段の覚え（作り手の稼ぎの見込みは、本人が覚えている値段で動く） */
function priceHope(a: WorldAgent, job: JobId): number {
  const ks = JOB_PRODUCT[job];
  if (!ks) return 1;
  return ks.reduce((s, k) => s + ownPriceSignal(a, k), 0) / ks.length;
}

/**
 * 自分で食べる道：腹を空かせ、近くで食料を買えなかった人間は、食料を獲る職をそれだけ望む（世界の合図ではなく本人の飢え）
 */
const SELF_FEED_DAYS = 3;
function selfFeedHope(state: SimulationWorldState, a: WorldAgent, job: JobId): number {
  if (a.species !== 'human' || job === 'food_preserver' || !FOOD_JOBS.has(job)) return 1;
  if (a.satiety >= HUNGRY_SATIETY || state.tick - a.noSellerTick > FOOD_DAY_TICKS * SELF_FEED_DAYS) return 1;
  return 1 + 2 * (1 - a.satiety / HUNGRY_SATIETY);
}

/** 職に就いた人の見込みの取り分：その職を求める量を、すでに就いている人と自分で分ける */
function expectedShare(signal: number, count: number): number {
  return signal <= 0 ? 0 : signal / (count + 1);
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

function scoreJob(agent: WorldAgent, job: JobDefinition, share: number): number {
  const s = calcAffinity(agent.w, job.idealW as WorldAgent['w']);
  return s * s * jobConditionBonus(agent, job) * share;
}

/**
 * 職業の見直し。人はそれぞれ自分の見直しの日（JOB_REVIEW_INTERVAL の中で id ごとにずれる）に、
 * 自分の W と市場の合図から職を選び直す。無職はすぐ就く。
 * 一人が転職するたびに就業人数を数え直す（同じ合図を見た人が一斉に同じ職へ移らないように）
 */
export function reviewJobs(state: SimulationWorldState): void {
  if (state.isDormantEra) return;
  const workers = state.agents.filter(isWorkingHuman);
  if (workers.length === 0) return;
  const signals = computeJobSignals(state, workers);
  const counts = countJobs(state);
  const ss = state.speciesSociety;
  // 海・山の民は自分の見直しの日に、潮間帯に居合わせた時だけ職を考える
  const considering = state.agents.filter((a) => (state.tick + a.id) % JOB_REVIEW_INTERVAL === 0 && nativeConsidering(a));
  for (const a of workers.concat(considering)) {
    // 投入されたプレイヤーキャラクターは方針の職を変えない（PlayerCharacters）
    if (a.player) continue;
    const myDay = (state.tick + a.id) % JOB_REVIEW_INTERVAL === 0;
    if (!myDay && a.job !== null) continue;
    const shareOf = (id: JobId): number =>
      shareFor(a, id, expectedShare(signals[id], counts[id] - (a.job === id && countsAsWorker(a, id) ? 1 : 0))) * priceHope(a, id) * selfFeedHope(state, a, id);
    let best: JobDefinition | null = null;
    let bestScore = 0;
    // 実績の倍率がなかった時に選んでいた職（測定用）
    let bestNoReturn: JobDefinition | null = null;
    let bestNoReturnScore = 0;
    // 技能を数えない見込み（種族の営みと比べる）
    let plain = 0;
    const rc = meterOf(state).returns;
    for (const job of JOBS) {
      const raw = scoreJob(a, job, shareOf(job.id));
      plain = Math.max(plain, raw);
      const base = raw * (1 + SKILL_WEIGHT * skillLevel(a, job.id));
      // 本人の実績（実収穫・時間・失敗・被害・未払い）を上下限のある倍率として掛ける。未経験は中立（WorkReturns）
      const f = returnFactor(a, job.id);
      if (mechanisms.returns && raw > 0 && f !== 1) {
        rc.factorApplied++;
        if (f <= FACTOR_MIN) rc.factorAtMin++;
        if (f >= FACTOR_MAX) rc.factorAtMax++;
        const ss = skillStat(state, job.id);
        ss.factorN++;
        ss.factorHist[Math.min(FACTOR_BINS - 1, Math.max(0, Math.floor((f - FACTOR_MIN) * 10 + 1e-9)))]++;
        if (f <= FACTOR_MIN) ss.atMin++;
        if (f >= FACTOR_MAX) ss.atMax++;
      }
      const sc = base * f;
      if (sc > bestScore) {
        bestScore = sc;
        best = job;
      }
      if (base > bestNoReturnScore) {
        bestNoReturnScore = base;
        bestNoReturn = job;
      }
    }
    if (mechanisms.returns && best !== bestNoReturn) rc.choiceChanged++;
    if (a.species !== 'human') {
      // 種族の営みのほうがよければ、職に就かない（就いていれば離れる）。「この道に留まる」と決めた間は離れない
      const way = nativeWayScore(a);
      const committed = a.learning !== null && a.learning.committedUntil > state.tick;
      if ((!best || plain <= way) && !committed) {
        if (a.job !== null) {
          if (countsAsWorker(a, a.job)) counts[a.job]--;
          a.job = null;
          a.label = null;
          a.role = a.species === 'highlander' ? '山の流動氏族' : '深海結晶民';
          ss.jobsLeft[a.species]++;
        }
        continue;
      }
    }
    if (!best) continue;
    if (a.job !== null && a.job !== best.id) {
      // 「この道に留まる」と決めた人は、その期限まで職を変えない（学習の対策。LearningCycle）
      if (a.learning && a.learning.committedUntil > state.tick) continue;
      // 続けていたい欲（没入欲）を追っている間も、職を変えない（Desires）
      if (activeDesire(a) === 'immerse') continue;
      const cur = getJobDefinition(a.job);
      // その道に没入した人ほど今の職を手放しにくい（身についていない職の見込みは、技能のぶんだけ低い）
      if (bestScore < scoreJob(a, cur, shareOf(cur.id)) * SWITCH_MARGIN * (1 + SKILL_WEIGHT * skillLevel(a, cur.id)) * returnFactor(a, cur.id)) continue;
    }
    if (a.job !== best.id) {
      if (a.job !== null) skillStat(state, a.job).leftJob++;
      if (a.job !== null && countsAsWorker(a, a.job)) counts[a.job]--;
      if (countsAsWorker(a, best.id)) counts[best.id]++;
      if (a.job === null) ss.jobsTaken[a.species]++;
      a.job = best.id;
      // 呼び名は、使った技能と稼ぎから後で付く（Skills）。まだ名のない人だけ、就いた職の名で呼ばれる
      if (a.label === null) a.role = best.label;
    }
  }
}
