/**
 * 生態系の更新と一次〜三次産業のサプライチェーン（v3_5.md 第2節・第3節）
 *
 * 食料は毎ティック、働き手一人ひとりの仕事の周期で倉庫へ届く（v3.6 食料の細分化）。
 *   - 漁師・猟師は潮1回ごと、牧畜師は乳搾りごと、農耕師・養殖師は1日の収穫ごと、商人は交易の往復ごとに、
 *     自分の分け前を品目（鮮魚・獣肉・卵・野草・乳・海藻）ごとに納める。
 *   - 仕事の進みは本人の体力で変わるため、届くタイミングは人ごとにずれる（全員が同じ瞬間に納めない）。
 *   - 塩蔵・発酵（生食料 → 保存食）と品目ごとの腐敗も毎ティック少しずつ進む。
 * MacroTick（ECOLOGY_MACRO_TICK ティック）ごとに世界が進めるのは、野生の動植物の自然繁殖・再定着と土地の開発度だけ。
 * 一次産業のうち食料以外・二次産業・三次産業は、本人が仕事場で一巡り分働いた時に、その場で本人が仕上げる（WorkSettlement。2026-12-20）。
 * 量はすべて「1人1生活日あたり」で定義する。
 */

import { noteRound } from './WorkReturns';
import { addMade, finishProduction, producedLot, startRound } from './WorkRounds';
import { personalDailyFoodNeed } from './PopulationCarryingCapacity';
import { partsTaker, reachableBands } from './Harvesting';
import { noteEarning, practise } from './Skills';
import { noteHarvest } from './Trade';
import { forEachEconomy } from './LocalEconomy';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import {
  addFood,
  decayFoodPerTick,
  getSpeciesDefinition,
  growEcosystem,
  harvestProduct,
  harvestWildFood,
  preserveRawFood,
  preservedFoodTotal,
  rawFoodTotal,
  takeFood,
} from '../models/EcosystemGrid';
import { FOOD_ITEMS } from '../data/foodItems';
import { pushOverPull } from './WForces';
import { ECOLOGY_MACRO_TICK, FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import type { JobId } from '../data/ecologyAndIndustries';
import { ABYSSAL_OWN_FOOD_JOBS, FOOD_JOBS, countJobLabor, countsAsWorker, isWorkingHuman } from './JobAssignment';
import { eatSeaBiomass, nativeDailyNeed } from './NativeMetabolism';
import { clamp } from '../utils/math';
import { TOOL_WORK_BONUS } from '../data/worldConstants';
import { metersToNorm } from '../data/worldScale';
import { nearbyAgents } from './InformationPropagation';
import { infoDistance } from '../data/informationChannels';
import { atWorkNow, noteFlow, useOwn, waitingForSupply, workShare } from './OwnedStock';
import { noteCausal } from './EmergenceMeter';
import { FIRST_PRICES } from '../models/CommerceTypes';
import { processDecomposers } from './DecomposerEngine';
import { closeRound, noteFieldYield, noteSettleInputs, roundReady } from './WorkSettlement';
import { bumpFamily } from './FamilyMeter';
import { bandAt } from '../data/biomes';

const MACRO_PER_DAY = FOOD_DAY_TICKS / ECOLOGY_MACRO_TICK;

/**
 * 一次産業：一人前（働き盛り）の漁師・猟師1人が1生活日に野生から獲る食料（群れが十分に濃い時）。
 * 子どもと老人が働く力を下げるため、一人前の量は全員が同じだけ働いていた頃（2.4）より多く、人口全体では従来とほぼ同じ生産になる。
 */
export const WILD_HARVEST_PER_WORKER = 3.55;
/** 養殖・栽培・牧畜の土地あたり上限（1生活日、開発度100%時）。人が増えるほど1人あたりは逓減する */
export const AQUACULTURE_CAPACITY = 16;
export const FARMLAND_CAPACITY = 20;
export const PASTURE_CAPACITY = 8;
/**
 * 漁場・猟場の広さ（一人前の漁師・猟師の人数で表す）。これを超えて漁師が増えると互いの邪魔になり、
 * 1人あたりの獲れ高は 1 / (1 + 人数 / FISHING_GROUNDS) に下がる（漁場の混み合い）。
 */
const FISHING_GROUNDS = 10;
/** 養殖・栽培・牧畜の一人前1人あたり最大生産（1生活日） */
const CULTIVATION_PER_WORKER = 3.25;
/** 開発度の伸び（1人1生活日）と放置時の荒廃（1生活日） */
const DEVELOPMENT_GROWTH = 0.012;
const DEVELOPMENT_DECAY = 0.01;

/** 二次産業：一人前1人1生活日の加工量 */
const PRESERVE_PER_WORKER = 6.4;
/** 塩蔵加工師がいなくても各家庭で塩漬けできる量（一人前1人1生活日） */
const HOUSEHOLD_PRESERVE = 0.19;
const MINT_PER_WORKER = 1.2;
const CRAFT_PER_WORKER = 0.6;
/** 一人前の境界商人1人が1生活日に交易で持ち帰る食料 */
const MERCHANT_FOOD_PER_DAY = 0.65;
const BREW_PER_WORKER = 0.8;

/** 1生活日あたりの量を MacroTick 1回分へ換算 */
const perMacro = (perDay: number): number => perDay / MACRO_PER_DAY;

/**
 * 食料を納める職業ごとの仕事の周期（ティック。1 tick = ゲーム内2時間）。
 * 漁師・猟師は潮の満ち引き1回、牧畜師は朝夕の乳搾り、農耕師・養殖師は1日の収穫、商人は交易の往復。
 */
const SUPPLY_CYCLE_TICKS: Partial<Record<JobId, number>> = {
  fisher_hunter: 6,
  herder: 6,
  farmer: 12,
  aquaculturist: 12,
  merchant: 24,
};

/** 保存食づくりの手間賃（覚えている食料の値段に対する割合）と、保存の手を貸す範囲（m。歩いて預けに来られる範囲） */
const PRESERVE_FEE_SHARE = 0.3;
const PRESERVE_REACH_M = 1500;
/** 自分たちの土地を拓いたと数える、領域に住む人間の数（集落の始まりと同じ） */
const SETTLED_LAND_HUMANS = 6;

/** 毎ティック：一人ひとりの蓄えの食料が傷む */
function rotLarders(state: SimulationWorldState): void {
  let rotted = 0;
  for (const a of state.agents) {
    const l = a.larder;
    const before = rawFoodTotal(l) + preservedFoodTotal(l);
    if (before <= 0) continue;
    decayFoodPerTick(l, 1);
    rotted += before - (rawFoodTotal(l) + preservedFoodTotal(l));
  }
  state.commerce.foodRotted += rotted;
}

/**
 * 毎ティック呼ぶ。食料の納品・塩蔵・腐敗は毎ティック、生態系とその他の供給は MacroTick の境目で進める。
 * 倉庫の仕事は経済（都市と、自分の倉庫を持つ集落・街）ごとに、野生の生態系と土地の開発は世界で一度だけ進める。
 */
export function processEcologyAndSupply(
  state: SimulationWorldState,
  tideLevel: number,
  mistLevel: number
): void {
  // 蓄えの食料は持ち主の手元で傷む（倉庫はない。必需品と商売 2章）
  rotLarders(state);
  forEachEconomy(state, () => {
    const workers = state.agents.filter(isWorkingHuman);
    // 生産・加工・サービスの量は、就業人数ではなく年齢で重み付けした労働力から決まる
    const jobs = countJobLabor(state);
    const totalLabor = workers.reduce((sum, a) => sum + a.workCapacity, 0);
    if (workers.length > 0) {
      deliverWorkerFood(state, workers, jobs);
      preserveFoodPerTick(state, workers, jobs, totalLabor);
    }
    // 本人の営みの一巡り：このティックに仕事場で働き、一巡り分の働きがたまった本人だけが、その場で原料・品・サービスを仕上げる（WorkSettlement）
    const settling = workers.filter((a) => roundReady(state, a));
    if (settling.length > 0) {
      for (const a of settling) noteSettleInputs(state, a);
      runPrimaryIndustry(state, settling);
      runSecondaryIndustry(state, settling);
      runTertiaryIndustry(state, settling);
      for (const a of settling) closeRound(state, a);
    }
  });

  if (state.tick % ECOLOGY_MACRO_TICK !== 0) return;

  // 分解者層が死骸・排泄・残渣を栄養塩へ還してから、野生が繁殖する（DecomposerEngine）
  processDecomposers(state, tideLevel, mistLevel);
  growEcosystem(state.ecosystem, tideLevel, mistLevel);
  // 土地の開発は世界の農耕・養殖・牧畜の働き手みんなで進む（今回は置き換えていない：土地の区画の状態がなく、分け前の式と一体）
  updateDevelopment(state, countJobLabor(state));
  bumpFamily(state, '産業:世界側:MacroTick:土地の開発度の更新（置き換えていない）');
}

/** 体力に応じた仕事の進み（疲れた者ほどゆっくり働き、納めるのが遅れる。道具があれば速い） */
function workEffort(a: WorldAgent): number {
  return (0.55 + 0.6 * clamp(a.energy / 100, 0, 1)) * (a.hasTool ? TOOL_WORK_BONUS : 1);
}

/**
 * 漁師・猟師が仕事の周期の一巡で野生の食料を獲る（人間。海・山の民の食料職は手前で分かれる）。
 * 獲る帯域は、一巡した時の本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・道しるべ・修繕・補強・自立欲の採取・蓄え場・SelfProvision・goHarvest と同じ既存の判定。
 * 新しい半径・閾値・移動や旅・記憶・在庫・働いた帯域の台帳は置いていない）の rawFood だけを harvestWildFood → harvestProduct へ渡す。
 * 手の届く帯域に rawFood の種がなければ、生態系の減少・a.larder の品目・partsTaker のパーツのどれも動かない。手の届く帯域だった場合の既存の扱いと値は変えていない。
 * 未接続：生態系のパッチは帯域の中の個々のx位置を持たない／周期の途中で仕事場や職が変わった分の帯域別の配分／MacroTick の runPrimaryIndustry（workedTicks 集計）の harvestProduct／養殖・農耕・牧畜／eatSeaBiomass の SEA_BANDS。
 * 測定は fishWild: のキーで数える（判断には戻さない）。
 */
export function huntWildForFisher(state: SimulationWorldState, a: WorldAgent, effort: number): void {
  const mk = 'fishWild:';
  const eco = state.ecosystem;
  const reach = reachableBands(a);
  const defs = eco.species.map((sp) => ({ sp, d: getSpeciesDefinition(sp.speciesId) })).filter(({ d }) => d.product === 'rawFood');
  const inReach = defs.some(({ d }) => reach.includes(d.band));
  const outBiomass = (): number => defs.reduce((t, { sp, d }) => (reach.includes(d.band) ? t : t + sp.patches.reduce((v, x) => v + x, 0)), 0);
  const outTaken = (): number => defs.reduce((t, { sp, d }) => (reach.includes(d.band) ? t : t + (state.harvest.stats.personalTaken[sp.speciesId] ?? 0)), 0);
  const out0 = outBiomass();
  const outTaken0 = outTaken();
  const larder0 = rawFoodTotal(a.larder);
  const pouch0 = pouchTotal(a);
  noteCausal(state, `${mk}試みた延べ（種族）:${a.species}`);
  noteCausal(state, `${mk}試みた延べ（本人の帯域）:${bandAt(a.y)}`);
  noteCausal(state, `${mk}手の届く帯域に rawFood の種が${inReach ? '含まれていた' : '含まれていなかった'}`);
  const take = partsTaker(state, a, 'work');
  const got = harvestWildFood(
    eco,
    a.larder,
    effort,
    (id, amount) => {
      noteCausal(state, `${mk}採れた種の帯域別内訳（本人の帯域:種の帯域）:${bandAt(a.y)}:${getSpeciesDefinition(id).band}`, amount);
      take(id, amount);
    },
    reach
  );
  // 手の届く帯域の外で、生態系の減少・パーツの台帳が動いた件数／手の届く帯域に種がなかったのに蓄えの品目・パーツが動いた件数（構造上0。測定のためだけで判断には戻さない）
  if (outBiomass() < out0 - 1e-9 || outTaken() > outTaken0 + 1e-9) noteCausal(state, `${mk}範囲外で生態系の減少・パーツの台帳が動いた`);
  if (!inReach && (rawFoodTotal(a.larder) !== larder0 || pouchTotal(a) !== pouch0)) noteCausal(state, `${mk}範囲外なのに蓄えの品目・パーツが動いた`);
  if (got <= 0) {
    noteCausal(state, `${mk}${inReach ? '手の届く範囲だったが量0だった' : '手の届く範囲になく獲らなかった'}`);
    return;
  }
  noteCausal(state, `${mk}採れた件数（種族）:${a.species}`);
  noteCausal(state, `${mk}採れた件数（本人の帯域）:${bandAt(a.y)}`);
  noteCausal(state, `${mk}採れた量（計）`, got);
}

/**
 * 働き手一人ひとりの仕事の周期で食料を納める。周期が一巡するたびに、1生活日の分け前 × 周期の長さ を品目別に倉庫へ入れる。
 * 栽培・牧畜・養殖は土地の上限に向かって逓減するため、分け前は同じ職の労働力（年齢で重み付けした人数）で割った値になる。
 */
function deliverWorkerFood(
  state: SimulationWorldState,
  workers: WorldAgent[],
  jobs: Record<JobId, number>
): void {
  const eco = state.ecosystem;
  const share = (total: number, n: number): number => (n > 0 ? total / n : 0);
  // 畑・牧草地・珊瑚棚・漁場は土地ごとに上限がある：同じ土地（人間が集落の人数まで住む領域。それ以外の人は入会地）で
  // 同じ職に就く人どうしで分ける。倉庫がなくなっても、拓かれた土地は集落の数だけある（以前は領域の倉庫ごとに数えていた）
  const humansIn = new Map<number, number>();
  for (const a of state.agents) if (a.species === 'human' && a.territoryId !== null) humansIn.set(a.territoryId, (humansIn.get(a.territoryId) ?? 0) + 1);
  const landOf = (a: WorldAgent): number => (a.territoryId !== null && (humansIn.get(a.territoryId) ?? 0) >= SETTLED_LAND_HUMANS ? a.territoryId : -1);
  const landLabor = new Map<number, Record<JobId, number>>();
  for (const a of workers) {
    if (!a.job || !countsAsWorker(a, a.job)) continue;
    const key = landOf(a);
    let rec = landLabor.get(key);
    if (!rec) landLabor.set(key, (rec = { ...jobs, aquaculturist: 0, farmer: 0, herder: 0, fisher_hunter: 0 }));
    rec[a.job] += a.workCapacity;
  }
  const perLand = new Map<number, Partial<Record<JobId, number>>>();
  for (const [key, lj] of landLabor) {
    perLand.set(key, {
      aquaculturist: share(cultivated(lj.aquaculturist, AQUACULTURE_CAPACITY, eco.aquacultureLevel), lj.aquaculturist),
      farmer: share(cultivated(lj.farmer, FARMLAND_CAPACITY, eco.farmlandLevel), lj.farmer),
      herder: share(cultivated(lj.herder, PASTURE_CAPACITY, eco.farmlandLevel), lj.herder),
      fisher_hunter: lj.fisher_hunter,
    });
  }
  const nativesPresent = state.agents.some((a) => a.species !== 'human');
  bumpFamily(state, '産業:世界側:毎Tick:土地ごとの同じ職の労働力の合算と分け前（A-経済2。置き換えていない）');

  for (const a of workers) {
    const cycle = a.job ? SUPPLY_CYCLE_TICKS[a.job] : undefined;
    const capacity = a.workCapacity;
    if (!cycle || !a.job || capacity <= 0) continue;
    // 人間の仕事は、仕事場（浜・畑・漁場・市）にいる間だけ進む。昼の働く時間は1日の約4割なので、その間は2.5倍で進む
    // （docs/human-emergence-stage1-fix-spec-2026-12-14.md 2章）
    // 海・山の民も同じ：職へ向かい仕事場に着いて働いたティックだけ（生理の引き・移動・休息・越境・残留の間は進まない）
    if (!atWorkNow(state, a)) continue;
    a.supplyProgress += (workEffort(a) * 2.5) / cycle;
    if (a.supplyProgress < 1) continue;
    a.supplyProgress -= 1;
    // 見習いや老いた者は、同じ周期でも一人前より少なく納める
    const days = (cycle / FOOD_DAY_TICKS) * capacity;
    // 食料は種族ごとに閉じる：海の民の漁・養殖は海の幸を自分で食べ、人間の倉庫へは入れない。
    // 山の民や、海の民の畑・牧畜・保存食は、自分の食べられる食料を生まない（JobAssignment.FOOD_JOBS）
    if (a.species !== 'human' && FOOD_JOBS.has(a.job)) {
      if (a.species === 'abyssal' && ABYSSAL_OWN_FOOD_JOBS.has(a.job)) {
        const got = eatSeaBiomass(state, a, Math.min(WILD_HARVEST_PER_WORKER * days * 0.5, (nativeDailyNeed(a) * (100 - a.satiety)) / 30), 'work');
        state.speciesTraits.ownFoodByJob.abyssal += got;
        noteRound(state, a, a.job, { ok: got > 0, food: got / Math.max(1e-6, nativeDailyNeed(a)), ticks: cycle, route: 'own_food' });
      }
      continue;
    }
    // 獲った食料は自分の蓄えに入る（倉庫へ納めない。売るか食べるかは本人が決める）
    const wh = a.larder;
    const stockBefore = rawFoodTotal(wh);
    const pouchBefore = pouchTotal(a);
    const perWorkerDaily = perLand.get(landOf(a)) ?? {};
    switch (a.job) {
      case 'fisher_hunter':
        // 野生の鮮魚・獣肉・卵・野草を獲る（乱獲すると枯渇する）
        huntWildForFisher(state, a, (WILD_HARVEST_PER_WORKER * days) / (1 + (perWorkerDaily.fisher_hunter ?? 0) / FISHING_GROUNDS));
        break;
      case 'aquaculturist':
        // 珊瑚棚の灯籠海藻（野生を減らさない）
        addFood(wh, 'kelp', (perWorkerDaily.aquaculturist ?? 0) * days);
        break;
      case 'farmer':
        // 段々畑の潮待ち草
        addFood(wh, 'greens', (perWorkerDaily.farmer ?? 0) * days);
        break;
      case 'herder':
        // 塩舐めヤギの乳
        addFood(wh, 'milk', (perWorkerDaily.herder ?? 0) * days);
        break;
      case 'merchant': {
        // 海の民と鮮魚を、山の民と獣肉を交換して持ち帰る：実際に会えた相手とだけ。相手に塩貨を払う
        const r = infoDistance(state.scale, 'deedSee');
        const partner = nativesPresent
          ? nearbyAgents(state, a.x, a.y, r).find((o) => o.species !== 'human' && Math.hypot(o.x - a.x, o.y - a.y) <= r)
          : undefined;
        if (!partner) {
          noteCausal(state, 'work:商人の交換相手なし');
          break;
        }
        // 交換できるのは、相手が実際に持っている食料だけ（無から食料は増えない。docs/human-emergence-stage1-fix-spec-2026-12-14.md 3章）
        const held = rawFoodTotal(partner.larder) + preservedFoodTotal(partner.larder);
        const qty = Math.min(MERCHANT_FOOD_PER_DAY * days, held * 0.5, a.wealth / 0.5);
        if (qty <= 1e-6) {
          noteCausal(state, held <= 1e-6 ? 'work:商人の相手が食料を持たない' : 'work:商人が払えない');
          break;
        }
        const moved = moveFood(partner.larder, wh, qty);
        const pay = a.spend(moved * 0.5);
        partner.wealth += pay;
        noteCausal(state, 'work:商人が交換した');
        break;
      }
    }
    // 観測：獲れた食料の流れ（R_food 用）。遠くの飢えを知る作り手は、その一部を売り置きにする（Trade）
    state.foodInflowThisTick += rawFoodTotal(wh) - stockBefore;
    noteHarvest(state, a, rawFoodTotal(wh) - stockBefore);
    // 獲れた食料は一巡りの品になり、食べる・売る・交換・渡す・傷むまで巡りを閉じない（WorkRounds。
    // docs/self-provisioning-work-round-fix-spec-2026-12-14.md 2章）。何も獲れなかった周期は諦めとして閉じる
    const gotFood = rawFoodTotal(wh) - stockBefore;
    void pouchBefore;
    if (!a.workRound || a.workRound.kind !== 'food') {
      startRound(state, a, a.job, 'food_work', 'food');
      a.workRound!.start = state.tick - cycle;
    }
    addMade(a, gotFood);
    finishProduction(state, a);
    // 野の食料の仕事：獲れた場所を覚え、獲れなければ忘れる（WorkSettlement。人間の漁・養殖・畑・牧畜）
    if (a.job !== 'merchant') noteFieldYield(state, a, a.job, gotFood);
    // 自給分と売りに出せる余りを分けて数える（本人と養う家族の1日分までが自給分。1章）
    const own = Math.max(0, personalDailyFoodNeed(a) + a.familyNeed - stockBefore);
    const selfPart = Math.min(gotFood, own);
    noteCausal(state, 'self:食料職の自給分', selfPart);
    noteCausal(state, 'self:食料職の余り', Math.max(0, gotFood - selfPart));
    if (FOOD_JOBS.has(a.job) && a.job !== 'food_preserver' && a.job !== 'merchant') {
      noteCausal(state, 'self:食料職の巡り');
      if (gotFood <= 1e-9) noteCausal(state, 'self:食料職が仕事で食料を得られなかった巡り');
    }
  }
}

/** 持ち主の手元から相手の手元へ、品目ごとに食料を移す（傷みやすいものから）。移せた量を返す */
function moveFood(from: WorldAgent['larder'], to: WorldAgent['larder'], amount: number): number {
  let left = amount;
  for (const f of FOOD_ITEMS) {
    if (left <= 1e-9) break;
    const take = Math.min(from.food[f.id], left);
    if (take <= 0) continue;
    from.food[f.id] -= take;
    to.food[f.id] += take;
    left -= take;
  }
  return amount - left;
}

/**
 * 各家庭の塩漬けと塩蔵・発酵加工師で、生食料を毎ティック少しずつ保存食へ移す（労働力に比例）。
 * 家庭の塩漬けは自分の蓄えに、加工師はまず自分の蓄え、余った手で近くの人の蓄えを塩蔵し、持ち主から手間賃を受け取る
 */
function preserveFoodPerTick(
  state: SimulationWorldState,
  workers: WorldAgent[],
  _jobs: Record<JobId, number>,
  _labor: number
): void {
  // 他人の蓄えを塩蔵するのは、持ち主に会って（見える範囲）同意を得た時だけ（docs/human-emergence-stage1-fix-spec-2026-12-14.md 3章）
  const reach = Math.min(metersToNorm(state.scale, PRESERVE_REACH_M), infoDistance(state.scale, 'deedSee'));
  for (const a of workers) {
    if (a.workCapacity <= 0) continue;
    preserveRawFood(a.larder, (a.workCapacity * HOUSEHOLD_PRESERVE) / FOOD_DAY_TICKS);
    if (a.job !== 'food_preserver' || !atWorkNow(state, a)) continue;
    let hands = (a.workCapacity * PRESERVE_PER_WORKER * 2.5) / FOOD_DAY_TICKS;
    hands -= preserveRawFood(a.larder, hands);
    if (hands <= 1e-6) continue;
    for (const h of nearbyAgents(state, a.x, a.y, reach)) {
      if (hands <= 1e-6) break;
      if (h === a || h.species !== 'human' || Math.hypot(h.x - a.x, h.y - a.y) > reach || rawFoodTotal(h.larder) <= 0) continue;
      // 持ち主の同意：手間賃を払えるか、加工師を押しのけたい相手でないか
      const ask = Math.min(hands, rawFoodTotal(h.larder)) * h.priceSeen.food * PRESERVE_FEE_SHARE;
      if (pushOverPull(h.w, a.w)) {
        noteCausal(state, 'preserve:断り（気が合わない）');
        continue;
      }
      if (h.wealth < ask * 0.25) {
        noteCausal(state, 'preserve:断り（払えない）');
        continue;
      }
      const moved = preserveRawFood(h.larder, Math.min(hands, h.wealth / Math.max(1e-6, h.priceSeen.food * PRESERVE_FEE_SHARE)));
      if (moved <= 1e-9) continue;
      hands -= moved;
      const due = moved * h.priceSeen.food * PRESERVE_FEE_SHARE;
      const fee = h.spend(due);
      a.wealth += fee;
      noteCausal(state, 'preserve:同意');
      noteCausal(state, 'preserve:手間賃', fee);
      if (fee < due - 1e-6) noteCausal(state, 'preserve:未払い', due - fee);
      noteEarning(state, a, 'food_preserver', fee);
    }
  }
}

/** 土地の上限に向かって逓減する生産（人が増えるほど1人あたりは減る） */
function cultivated(workers: number, capacity: number, development: number): number {
  if (workers <= 0) return 0;
  const cap = capacity * (0.3 + 0.7 * development);
  return cap * (1 - Math.exp((-workers * CULTIVATION_PER_WORKER) / cap));
}

function updateDevelopment(state: SimulationWorldState, jobs: Record<JobId, number>): void {
  const eco = state.ecosystem;
  const step = (level: number, workers: number): number =>
    clamp(
      level + perMacro(workers > 0 ? workers * DEVELOPMENT_GROWTH : -DEVELOPMENT_DECAY),
      0,
      1
    );
  eco.aquacultureLevel = step(eco.aquacultureLevel, jobs.aquaculturist);
  eco.farmlandLevel = step(eco.farmlandLevel, jobs.farmer + jobs.herder);
}

/**
 * 一次産業（本人の一巡りの仕上げ。WorkSettlement）。採った原料は採った本人の手元に入る（倉庫はない。docs/human-emergence-causal-repair-spec-2026-12-14.md）。
 * 潮珀の採掘は、鉱脈を知って到達した本人が掘る（HumanBehavior）ので、ここでは数えない
 */
function runPrimaryIndustry(state: SimulationWorldState, workers: WorldAgent[]): void {
  const eco = state.ecosystem;
  for (const a of workers) {
    // 原料の生産は、知っている・見た資源の場所（住まいの近くの浜・畑・林）で働いた間だけ進む（HumanBehavior の field）
    const cap = a.workCapacity * workShare(a, ECOLOGY_MACRO_TICK);
    if (cap <= 0 || !a.job) continue;
    const l = a.larder;
    const before = { rawShiohaku: l.rawShiohaku, mistMoss: l.mistMoss, herbs: l.herbs, reeds: l.reeds, materials: l.materials };
    switch (a.job) {
      case 'aquaculturist':
        // 珊瑚棚で潮珀も育てる
        l.rawShiohaku += perMacro(cap * 0.15 * eco.aquacultureLevel);
        break;
      case 'farmer':
        // 段々畑で霧吸い苔・無影シダ・塩華アシも計画栽培
        l.mistMoss += perMacro(cap * 0.2);
        l.herbs += perMacro(cap * 0.15);
        l.reeds += perMacro(cap * 0.1);
        break;
      case 'forester': {
        // 黒木材と可燃アシ茎（野生から）、無影シダ。採るのは仕上げた時に本人のいる仕事場から手の届く帯域だけ（Harvesting.reachableBands）
        const reach = reachableBands(a);
        l.materials += harvestProduct(eco, 'materials', perMacro(cap * 1.2), undefined, reach);
        l.reeds += harvestProduct(eco, 'reeds', perMacro(cap * 0.5), undefined, reach);
        l.herbs += harvestProduct(eco, 'herbs', perMacro(cap * 0.2), undefined, reach);
        noteFieldYield(state, a, 'forester', l.materials - before.materials + (l.reeds - before.reeds) + (l.herbs - before.herbs));
        break;
      }
      case 'fisher_hunter': {
        // 副産物として霧吸い苔・原石珊瑚も少し持ち帰る（本人のいる仕事場から手の届く帯域だけ）
        const reach = reachableBands(a);
        l.mistMoss += harvestProduct(eco, 'mistMoss', perMacro(cap * 0.1), undefined, reach);
        l.coral += harvestProduct(eco, 'coral', perMacro(cap * 0.1), undefined, reach);
        break;
      }
    }
    for (const k of Object.keys(before) as (keyof typeof before)[]) {
      const d = l[k] - before[k];
      noteFlow(state, k, 'produced', Math.max(0, d));
      // 原料の仕事も一巡りの品にする：使う・売る・交換するまで閉じない（WorkRounds）
      producedLot(state, a, a.job, 'raw_work', k, Math.max(0, d), state.tick - ECOLOGY_MACRO_TICK, a.workedTicks);
    }
  }
}

/**
 * 二次産業（本人の一巡りの仕上げ）。作り手は手元の原料を使い、足りなければ見える持ち主から買う。どちらもなければ止まる（OwnedStock）。
 * 作った品は作り手の手元に置き、売り買いで渡す
 */
function runSecondaryIndustry(state: SimulationWorldState, workers: WorldAgent[]): void {
  // 作り手は自分の覚えている値段が下がり、手元に売れ残りが溜まっているほど手が鈍る
  const pace = (a: WorldAgent, kind: 'gloves' | 'tool' | 'weapon' | 'mistWater', held: number): number =>
    clamp(a.priceSeen[kind] / FIRST_PRICES[kind], 0.25, 1) * clamp(1.5 - 0.1 * held, 0.2, 1);
  for (const a of workers) {
    // 工房で働いた間だけ作る。原料が足りずに止まっている間は試さない（OwnedStock.waitingForSupply）
    const cap = a.workCapacity * workShare(a, ECOLOGY_MACRO_TICK);
    if (cap <= 0 || waitingForSupply(state, a)) continue;
    switch (a.job) {
      case 'minter': {
        // 塩貨鋳造師：手元の原石潮珀を砕いて塩貨を鋳造（1:3）。鋳た塩貨は鋳造師のもの
        const mint = useOwn(state, a, 'rawShiohaku', perMacro(cap * MINT_PER_WORKER), 'mint');
        if (mint <= 1e-9) break;
        a.wealth += mint * 3;
        noteFlow(state, 'rawShiohaku', 'minted_coin', mint * 3);
        noteEarning(state, a, 'minter', mint * 3);
        practise(state, a, 'minter');
        // 鋳た塩貨は鋳造師の手元に入る（この巡りは鋳た時に閉じる。長さは MacroTick の間に工房で働いた時間）
        noteRound(state, a, 'minter', { ok: true, coin: mint * 3, ticks: Math.max(1, a.workedTicks), route: 'mint' });
        break;
      }
      case 'artisan': {
        // 境界道具職人：資材 → 道具（亜鉛手袋・骨笛・風鈴）と、手袋・防護具の量産品
        const craft = useOwn(state, a, 'materials', perMacro(cap * CRAFT_PER_WORKER) * pace(a, 'tool', a.larder.tools), 'craft');
        if (craft <= 1e-9) break;
        a.larder.tools += craft;
        const wares = craft * pace(a, 'gloves', a.larder.wares);
        a.larder.wares += wares;
        producedLot(state, a, 'artisan', 'craft', 'tools', craft, state.tick - ECOLOGY_MACRO_TICK, a.workedTicks);
        producedLot(state, a, 'artisan', 'craft', 'wares', wares, state.tick - ECOLOGY_MACRO_TICK, a.workedTicks);
        practise(state, a, 'artisan');
        break;
      }
      case 'apothecary': {
        // 霧水・薬草調合師：霧吸い苔 → 精製霧水
        const brew = useOwn(state, a, 'mistMoss', perMacro(cap * BREW_PER_WORKER) * pace(a, 'mistWater', a.larder.mistWater), 'brew');
        if (brew <= 1e-9) break;
        a.larder.mistWater += brew * 2;
        producedLot(state, a, 'apothecary', 'brew', 'mistWater', brew * 2, state.tick - ECOLOGY_MACRO_TICK, a.workedTicks);
        practise(state, a, 'apothecary');
        break;
      }
      case 'weaponsmith': {
        // 境界武具師：黒木・塩華アシ → 黒木の打撃槍・煙幕筒・潮珀の共鳴鈴
        const want = perMacro(cap * CRAFT_PER_WORKER) * pace(a, 'weapon', a.larder.weapons);
        const reeds = useOwn(state, a, 'reeds', want * 0.5, 'forge');
        const forge = reeds > 1e-9 ? useOwn(state, a, 'materials', Math.min(want, reeds * 2), 'forge') : 0;
        // 使い切らなかったアシは手元へ戻す（消費の記録も戻す）
        const back = Math.max(0, reeds - forge * 0.5);
        a.larder.reeds += back;
        noteFlow(state, 'reeds', 'consumed', -back);
        if (forge <= 1e-9) break;
        a.larder.weapons += forge;
        producedLot(state, a, 'weaponsmith', 'forge', 'weapons', forge, state.tick - ECOLOGY_MACRO_TICK, a.workedTicks);
        practise(state, a, 'weaponsmith');
        break;
      }
    }
  }
}

/**
 * 三次産業（本人の一巡りの仕上げ）。効果は実際に来た人・聞いた人・遭遇した人にだけ届く（見える範囲の人）。
 * 酒場・語り・傭兵は、仕事場で一巡り分働いた本人が、仕上げたその場で配る（workedTicks。仕上げた分は WorkSettlement.closeRound が本人の分だけ減らす）。
 * 働いていなければ、受け手の体力・濁り・反逆も保存食も動かさない（docs/human-emergence-causal-repair-spec-2026-12-14.md）。
 * 世界の鋳造庫からの払い出しと、貸した記録のない利子は置かない
 */
function runTertiaryIndustry(state: SimulationWorldState, workers: WorldAgent[]): void {
  const reach = infoDistance(state.scale, 'deedSee');
  const around = (a: WorldAgent): WorldAgent[] =>
    nearbyAgents(state, a.x, a.y, reach).filter((o) => o !== a && isWorkingHuman(o) && Math.hypot(o.x - a.x, o.y - a.y) <= reach) as WorldAgent[];
  for (const a of workers) {
    if (a.workCapacity <= 0) continue;
    if (a.job === 'innkeeper' || a.job === 'storyteller' || a.job === 'mercenary') {
      if (a.workedTicks === 0) {
        // 仕事場で働いたティックがない：効果も消費も置かない（測定のみ）
        noteCausal(state, `tert:workedTicks0で見送った:${a.job}`);
        continue;
      }
      noteCausal(state, `tert:働いたティックあり:${a.job}`);
    }
    switch (a.job) {
      case 'banker':
        // 氷室銀行の番頭：預かり手と借り手の記録がないので利子は払わない（docs/human-emergence-causal-repair-spec-2026-12-14.md）
        noteCausal(state, 'stock:利子なし（貸した記録なし）');
        break;
      case 'innkeeper': {
        // 酒場亭主：自分の蓄えの保存食を、そばに来ている疲れた者に振る舞う
        const tired = around(a).sort((x, y) => x.energy - y.energy || x.id - y.id);
        let meals = Math.min(preservedFoodTotal(a.larder), perMacro(a.workCapacity * 3));
        const preservedBefore = preservedFoodTotal(a.larder);
        let served = 0;
        for (const o of tired) {
          if (meals < 0.25) break;
          o.energy = Math.min(100, o.energy + 12);
          o.noise = Math.max(0, o.noise - 6);
          meals -= 0.25;
          takeFood(a.larder, 0.25, 'preserved');
          served++;
        }
        noteCausal(state, served > 0 ? 'work:酒場で振る舞った' : 'work:酒場に客なし');
        noteTertiary(state, a, served, preservedBefore - preservedFoodTotal(a.larder));
        break;
      }
      case 'storyteller': {
        // 語り部・楽師：聞いている人（そばにいる人）の濁りを晴らす
        const listeners = around(a);
        for (const o of listeners) o.noise = Math.max(0, o.noise - perMacro(a.workCapacity * 1.5));
        noteCausal(state, listeners.length > 0 ? 'work:語りを聞かせた' : 'work:語りに聞き手なし');
        noteTertiary(state, a, listeners.length, 0);
        break;
      }
      case 'mercenary': {
        // 傭兵・衛兵：出会った反逆者を鎮める
        let patrols = 3;
        let calmed = 0;
        for (const o of around(a)) {
          if (patrols <= 0) break;
          if (o.rebellion > 20) {
            o.rebellion = Math.max(0, o.rebellion - perMacro(8));
            patrols--;
            calmed++;
          }
        }
        noteTertiary(state, a, calmed, 0);
        break;
      }
    }
  }
}

/** 測定のみ：三次産業の効果を配った件数・受け手数・相手なし・保存食の消費（働かずに配った件数は workedTicks を見て数える） */
function noteTertiary(state: SimulationWorldState, a: WorldAgent, receivers: number, preservedUsed: number): void {
  if (receivers > 0) {
    noteCausal(state, `tert:効果を配った:${a.job}`);
    noteCausal(state, `tert:受け手:${a.job}`, receivers);
    if (a.workedTicks === 0) noteCausal(state, `nocontact:三次産業の効果を働かずに配った:${a.job}`);
  } else {
    noteCausal(state, `tert:相手なし:${a.job}`);
  }
  if (preservedUsed > 0) noteCausal(state, `tert:保存食の消費:${a.job}`, preservedUsed);
}

/** 手元の素材（台帳のユニット）の合計 */
function pouchTotal(a: WorldAgent): number {
  let n = 0;
  for (const k in a.pouch) n += a.pouch[k as keyof typeof a.pouch] ?? 0;
  return n;
}
