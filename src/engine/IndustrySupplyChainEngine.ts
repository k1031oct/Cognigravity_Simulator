/**
 * 生態系の更新と一次〜三次産業のサプライチェーン（v3_5.md 第2節・第3節）
 *
 * 食料は毎ティック、働き手一人ひとりの仕事の周期で倉庫へ届く（v3.6 食料の細分化）。
 *   - 漁師・猟師は潮1回ごと、牧畜師は乳搾りごと、農耕師・養殖師は1日の収穫ごと、商人は交易の往復ごとに、
 *     自分の分け前を品目（鮮魚・獣肉・卵・野草・乳・海藻）ごとに納める。
 *   - 仕事の進みは本人の体力で変わるため、届くタイミングは人ごとにずれる（全員が同じ瞬間に納めない）。
 *   - 塩蔵・発酵（生食料 → 保存食）と品目ごとの腐敗も毎ティック少しずつ進む。
 * MacroTick（ECOLOGY_MACRO_TICK ティック）ごとには
 *   1. 野生の動植物の自然繁殖・再定着
 *   2. 一次産業のうち食料以外（伐採・霧吸い苔・薬草・アシ・珊瑚・潮珀採掘）
 *   3. 二次産業：塩貨鋳造・道具・霧水/薬草・武具
 *   4. 三次産業：交易の富・銀行・酒場・語り部・治安などのサービス効果
 * を職業別の就業人数（JobAssignment.ts）から進める。量はすべて「1人1生活日あたり」で定義する。
 */

import { forEachEconomy } from './LocalEconomy';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import {
  addFood,
  decayFoodPerTick,
  growEcosystem,
  harvestProduct,
  harvestWildFood,
  preserveRawFood,
  preservedFoodTotal,
  rawFoodTotal,
  takeFood,
} from '../models/EcosystemGrid';
import { ECOLOGY_MACRO_TICK, FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import type { JobId } from '../data/ecologyAndIndustries';
import { ABYSSAL_OWN_FOOD_JOBS, FOOD_JOBS, countJobLabor, isWorkingHuman } from './JobAssignment';
import { eatSeaBiomass, nativeDailyNeed } from './NativeMetabolism';
import { clamp } from '../utils/math';
import { payForDelivery, payPreserveWages } from './FoodMarket';
import { TOOL_WORK_BONUS } from '../data/worldConstants';
import { priceRatio } from './MarketPrices';
import { processDecomposers } from './DecomposerEngine';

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

/** 大潮律の管理倉庫では保存食の傷みが半分になる */
const TIDAL_LAW_PRESERVED_ROT = 0.5;

/**
 * 毎ティック呼ぶ。食料の納品・塩蔵・腐敗は毎ティック、生態系とその他の供給は MacroTick の境目で進める。
 * 倉庫の仕事は経済（都市と、自分の倉庫を持つ集落・街）ごとに、野生の生態系と土地の開発は世界で一度だけ進める。
 */
export function processEcologyAndSupply(
  state: SimulationWorldState,
  tideLevel: number,
  mistLevel: number
): void {
  forEachEconomy(state, () => {
    decayFoodPerTick(state.warehouse, false ? TIDAL_LAW_PRESERVED_ROT : 1);
    const workers = state.agents.filter(isWorkingHuman);
    // 生産・加工・サービスの量は、就業人数ではなく年齢で重み付けした労働力から決まる
    const jobs = countJobLabor(state);
    const totalLabor = workers.reduce((sum, a) => sum + a.workCapacity, 0);
    if (workers.length > 0) {
      deliverWorkerFood(state, workers, jobs);
      preserveFoodPerTick(state, workers, jobs, totalLabor);
    }
  });

  if (state.tick % ECOLOGY_MACRO_TICK !== 0) return;

  // 分解者層が死骸・排泄・残渣を栄養塩へ還してから、野生が繁殖する（DecomposerEngine）
  processDecomposers(state, tideLevel, mistLevel);
  growEcosystem(state.ecosystem, tideLevel, mistLevel);
  // 土地の開発は世界の農耕・養殖・牧畜の働き手みんなで進む
  updateDevelopment(state, countJobLabor(state));

  forEachEconomy(state, () => {
    const workers = state.agents.filter(isWorkingHuman);
    if (workers.length === 0) return;
    const jobs = countJobLabor(state);
    runPrimaryIndustry(state, jobs);
    runSecondaryIndustry(state, jobs);
    runTertiaryIndustry(state, jobs, workers);
  });
}

/** 体力に応じた仕事の進み（疲れた者ほどゆっくり働き、納めるのが遅れる。道具があれば速い） */
function workEffort(a: WorldAgent): number {
  return (0.55 + 0.6 * clamp(a.energy / 100, 0, 1)) * (a.hasTool ? TOOL_WORK_BONUS : 1);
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
  const wh = state.warehouse;
  const share = (total: number, n: number): number => (n > 0 ? total / n : 0);
  const perWorkerDaily: Partial<Record<JobId, number>> = {
    aquaculturist: share(cultivated(jobs.aquaculturist, AQUACULTURE_CAPACITY, eco.aquacultureLevel), jobs.aquaculturist),
    farmer: share(cultivated(jobs.farmer, FARMLAND_CAPACITY, eco.farmlandLevel), jobs.farmer),
    herder: share(cultivated(jobs.herder, PASTURE_CAPACITY, eco.farmlandLevel), jobs.herder),
  };
  const nativesPresent = state.agents.some((a) => a.species !== 'human');

  for (const a of workers) {
    const cycle = a.job ? SUPPLY_CYCLE_TICKS[a.job] : undefined;
    const capacity = a.workCapacity;
    if (!cycle || !a.job || capacity <= 0) continue;
    a.supplyProgress += workEffort(a) / cycle;
    if (a.supplyProgress < 1) continue;
    a.supplyProgress -= 1;
    // 見習いや老いた者は、同じ周期でも一人前より少なく納める
    const days = (cycle / FOOD_DAY_TICKS) * capacity;
    // 食料は種族ごとに閉じる：海の民の漁・養殖は海の幸を自分で食べ、人間の倉庫へは入れない。
    // 山の民や、海の民の畑・牧畜・保存食は、自分の食べられる食料を生まない（JobAssignment.FOOD_JOBS）
    if (a.species !== 'human' && FOOD_JOBS.has(a.job)) {
      if (a.species === 'abyssal' && ABYSSAL_OWN_FOOD_JOBS.has(a.job)) {
        const got = eatSeaBiomass(state, a, Math.min(WILD_HARVEST_PER_WORKER * days * 0.5, (nativeDailyNeed(a) * (100 - a.satiety)) / 30));
        state.speciesTraits.ownFoodByJob.abyssal += got;
      }
      continue;
    }
    const stockBefore = rawFoodTotal(wh);
    switch (a.job) {
      case 'fisher_hunter':
        // 野生の鮮魚・獣肉・卵・野草を獲る（乱獲すると枯渇する）
        harvestWildFood(eco, wh, (WILD_HARVEST_PER_WORKER * days) / (1 + jobs.fisher_hunter / FISHING_GROUNDS));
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
      case 'merchant':
        // 海の民と鮮魚を、山の民と獣肉を交換して持ち帰る
        if (nativesPresent) {
          addFood(wh, 'fish', MERCHANT_FOOD_PER_DAY * 0.5 * days);
          addFood(wh, 'meat', MERCHANT_FOOD_PER_DAY * 0.5 * days);
        }
        break;
    }
    // 納めた食料の代金を市場の金庫から受け取る
    const delivered = rawFoodTotal(wh) - stockBefore;
    state.market.foodProduced += delivered;
    state.foodInflowThisTick += delivered;
    payForDelivery(state, a, delivered);
  }
}

/** 塩蔵・発酵加工師と各家庭の塩漬けで、生食料を毎ティック少しずつ保存食へ移す（労働力に比例） */
function preserveFoodPerTick(
  state: SimulationWorldState,
  workers: WorldAgent[],
  jobs: Record<JobId, number>,
  labor: number
): void {
  const byPreservers = jobs.food_preserver * PRESERVE_PER_WORKER;
  const perDay = byPreservers + labor * HOUSEHOLD_PRESERVE;
  const preserved = preserveRawFood(state.warehouse, perDay / FOOD_DAY_TICKS);
  // 塩蔵・発酵加工師は、自分たちが加工した分の手間賃を受け取る（各家庭の塩漬けは無償）
  if (perDay > 0) payPreserveWages(state, workers, (preserved * byPreservers) / perDay);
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

function runPrimaryIndustry(state: SimulationWorldState, jobs: Record<JobId, number>): void {
  const eco = state.ecosystem;
  const wh = state.warehouse;

  // 食料（鮮魚・獣肉・卵・野草・乳・海藻）は deliverWorkerFood で一人ひとりの仕事の周期に納める

  // 養殖師：珊瑚棚で潮珀も育てる
  wh.rawShiohaku += perMacro(jobs.aquaculturist * 0.15 * eco.aquacultureLevel);

  // 農耕師：段々畑で霧吸い苔・無影シダ・塩華アシも計画栽培
  wh.mistMoss += perMacro(jobs.farmer * 0.2);
  wh.herbs += perMacro(jobs.farmer * 0.15);
  wh.reeds += perMacro(jobs.farmer * 0.1);

  // 伐採管理士：黒木材と可燃アシ茎（野生から）、無影シダ
  wh.materials += harvestProduct(eco, 'materials', perMacro(jobs.forester * 1.2));
  wh.reeds += harvestProduct(eco, 'reeds', perMacro(jobs.forester * 0.5));
  wh.herbs += harvestProduct(eco, 'herbs', perMacro(jobs.forester * 0.2));

  // 漁師は副産物として霧吸い苔・原石珊瑚も少し持ち帰る
  wh.mistMoss += harvestProduct(eco, 'mistMoss', perMacro(jobs.fisher_hunter * 0.1));
  wh.coral += harvestProduct(eco, 'coral', perMacro(jobs.fisher_hunter * 0.1));

  // 潮珀採掘師：天然の潮珀鉱脈（shiohakuNodes）を掘る。掘り尽くせば鉱脈は消える
  mineShiohaku(state, perMacro(jobs.miner * 1.0));
}

function mineShiohaku(state: SimulationWorldState, amount: number): void {
  let remaining = amount;
  while (remaining > 0 && state.shiohakuNodes.length > 0) {
    const node = state.shiohakuNodes[0];
    const take = Math.min(remaining, node.value / 10);
    node.value -= take * 10;
    state.warehouse.rawShiohaku += take;
    remaining -= take;
    if (node.value <= 0.5) state.shiohakuNodes.shift();
  }
}

function runSecondaryIndustry(state: SimulationWorldState, jobs: Record<JobId, number>): void {
  const wh = state.warehouse;

  // 塩蔵・発酵加工師の保存食づくりは preserveFoodPerTick で毎ティック進める

  // 塩貨鋳造師：原石潮珀を砕いて塩貨を鋳造（1:3）
  const mint = Math.min(wh.rawShiohaku, perMacro(jobs.minter * MINT_PER_WORKER));
  wh.rawShiohaku -= mint;
  wh.saltCurrency += mint * 3;

  // 境界道具職人：資材 → 亜鉛手袋・骨笛・風鈴
  const craft = Math.min(wh.materials, perMacro(jobs.artisan * CRAFT_PER_WORKER));
  wh.materials -= craft;
  wh.tools += craft;
  // 手袋・骨笛・風鈴は売れ行き（値段）に応じて作る
  state.goodsStock += craft * clamp(priceRatio(state, 'gloves'), 0.25, 1);

  // 霧水・薬草調合師：霧吸い苔 → 精製霧水
  const brew = Math.min(wh.mistMoss, perMacro(jobs.apothecary * BREW_PER_WORKER));
  wh.mistMoss -= brew;
  state.kirimizuStock += brew * 2;
  // 冷え手の煎じ薬（無影シダ）は、調合師が患者を診るときに使う（Medicine。治るかどうかは習熟と重症度で決まる）

  // 境界武具師：黒木・塩華アシ → 黒木の打撃槍・煙幕筒・潮珀の共鳴鈴
  // 武具も売れ行き（値段）に応じて作る
  const forge = Math.min(
    wh.materials,
    wh.reeds * 2,
    perMacro(jobs.weaponsmith * CRAFT_PER_WORKER) * clamp(priceRatio(state, 'weapon'), 0.25, 1)
  );
  wh.materials -= forge;
  wh.reeds = Math.max(0, wh.reeds - forge * 0.5);
  wh.weapons += forge;
}

function runTertiaryIndustry(
  state: SimulationWorldState,
  jobs: Record<JobId, number>,
  workers: WorldAgent[]
): void {
  const wh = state.warehouse;

  // 境界商人：海の民・山の民との交換取引で富を都市へ流す（持ち帰る食料は deliverWorkerFood）
  const natives = state.agents.filter((a) => a.species !== 'human').length;
  if (jobs.merchant > 0 && natives > 0) {
    for (const a of workers) if (a.job === 'merchant') a.wealth += perMacro(4);
  }

  // 鋳造された塩貨を都市の働き手へ賃金・売上として流通させる（無からの発行ではなく鋳造庫からの払い出し）
  if (wh.saltCurrency > 0.2 && workers.length > 0) {
    const payout = wh.saltCurrency * 0.28;
    wh.saltCurrency -= payout;
    const perWorker = payout / workers.length;
    for (const a of workers) {
      a.wealth += a.job === 'minter' ? perWorker * 1.6 : perWorker;
    }
  }

  // 氷室銀行の番頭：預かり証で富裕層の塩貨を守り利子を払う（格差が広がる）
  if (jobs.banker > 0) {
    for (const a of workers) if (a.wealth >= 60) a.wealth += perMacro(1.5);
  }

  // 酒場亭主：保存食を振る舞い、疲れた者の生命力と思考の濁りを回復させる
  let meals = Math.min(preservedFoodTotal(wh), perMacro(jobs.innkeeper * 3));
  if (meals >= 0.25) {
    const tired = [...workers].sort((x, y) => x.energy - y.energy);
    for (const a of tired) {
      if (meals < 0.25) break;
      a.energy = Math.min(100, a.energy + 12);
      a.noise = Math.max(0, a.noise - 6);
      meals -= 0.25;
      takeFood(wh, 0.25, 'preserved');
    }
  }

  // 語り部・楽師：酒場で『潮待ちの和音』を奏で、聴衆の濁りを晴らす
  if (jobs.storyteller > 0) {
    for (const a of workers) a.noise = Math.max(0, a.noise - perMacro(jobs.storyteller * 1.5));
  }

  // 傭兵・衛兵：反逆思想を鎮め、治安を保つ
  if (jobs.mercenary > 0) {
    let patrols = jobs.mercenary * 3;
    for (const a of workers) {
      if (patrols <= 0) break;
      if (a.rebellion > 20) {
        a.rebellion = Math.max(0, a.rebellion - perMacro(8));
        patrols--;
      }
    }
  }
}
