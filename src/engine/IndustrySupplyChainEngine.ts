/**
 * 生態系の更新と一次〜三次産業のサプライチェーン（v3_5.md 第2節・第3節）
 *
 * MacroTick（ECOLOGY_MACRO_TICK ティック）ごとに
 *   1. 野生の動植物の自然繁殖・再定着、倉庫在庫の腐敗
 *   2. 一次産業：採取（野生）・養殖・栽培・牧畜・伐採・潮珀採掘
 *   3. 二次産業：塩蔵加工・塩貨鋳造・道具・霧水/薬草・武具
 *   4. 三次産業：交易・銀行・酒場・語り部・治安などのサービス効果
 * を職業別の就業人数（JobAssignment.ts）から進める。量はすべて「1人1生活日あたり」で定義する。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { decayWarehouse, growEcosystem, harvestProduct } from '../models/EcosystemGrid';
import { ECOLOGY_MACRO_TICK, FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import type { JobId } from '../data/ecologyAndIndustries';
import { countJobs, isWorkingHuman } from './JobAssignment';
import { clamp } from '../utils/math';

const MACRO_PER_DAY = FOOD_DAY_TICKS / ECOLOGY_MACRO_TICK;

/** 一次産業：漁師・猟師1人が1生活日に野生から獲る食料（群れが十分に濃い時） */
export const WILD_HARVEST_PER_WORKER = 2.4;
/** 養殖・栽培・牧畜の土地あたり上限（1生活日、開発度100%時）。人が増えるほど1人あたりは逓減する */
export const AQUACULTURE_CAPACITY = 20;
export const FARMLAND_CAPACITY = 26;
export const PASTURE_CAPACITY = 10;
/** 養殖・栽培・牧畜の1人あたり最大生産（1生活日） */
const CULTIVATION_PER_WORKER = 2.2;
/** 開発度の伸び（1人1生活日）と放置時の荒廃（1生活日） */
const DEVELOPMENT_GROWTH = 0.012;
const DEVELOPMENT_DECAY = 0.01;

/** 二次産業：1人1生活日の加工量 */
const PRESERVE_PER_WORKER = 5;
/** 塩蔵加工師がいなくても各家庭で塩漬けできる量（1人1生活日） */
const HOUSEHOLD_PRESERVE = 0.15;
const MINT_PER_WORKER = 1.2;
const CRAFT_PER_WORKER = 0.6;
const BREW_PER_WORKER = 0.8;

/** 1生活日あたりの量を MacroTick 1回分へ換算 */
const perMacro = (perDay: number): number => perDay / MACRO_PER_DAY;

/** 毎ティック呼ぶ。MacroTick の境目でのみ生態系と供給を進める */
export function processEcologyAndSupply(
  state: SimulationWorldState,
  tideLevel: number,
  mistLevel: number
): void {
  if (state.tick % ECOLOGY_MACRO_TICK !== 0) return;

  growEcosystem(state.ecosystem, tideLevel, mistLevel);
  decayWarehouse(state.warehouse);

  const workers = state.agents.filter(isWorkingHuman);
  const jobs = countJobs(state);
  updateDevelopment(state, jobs);
  if (workers.length === 0) return;

  runPrimaryIndustry(state, jobs);
  runSecondaryIndustry(state, jobs, workers.length);
  runTertiaryIndustry(state, jobs, workers);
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

  // 漁師・猟師：野生の鮮魚・獣肉・卵・野草を獲る（乱獲すると枯渇する）
  wh.rawFood += harvestProduct(eco, 'rawFood', perMacro(jobs.fisher_hunter * WILD_HARVEST_PER_WORKER));

  // 養殖師：珊瑚棚で灯籠海藻と潮珀を育てる（野生を減らさない）
  wh.rawFood += perMacro(cultivated(jobs.aquaculturist, AQUACULTURE_CAPACITY, eco.aquacultureLevel));
  wh.rawShiohaku += perMacro(jobs.aquaculturist * 0.15 * eco.aquacultureLevel);

  // 農耕師：段々畑で潮待ち草・霧吸い苔・無影シダ・塩華アシを計画栽培
  wh.rawFood += perMacro(cultivated(jobs.farmer, FARMLAND_CAPACITY, eco.farmlandLevel));
  wh.mistMoss += perMacro(jobs.farmer * 0.2);
  wh.herbs += perMacro(jobs.farmer * 0.15);
  wh.reeds += perMacro(jobs.farmer * 0.1);

  // 牧畜師：塩舐めヤギの乳
  wh.rawFood += perMacro(cultivated(jobs.herder, PASTURE_CAPACITY, eco.farmlandLevel));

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

function runSecondaryIndustry(
  state: SimulationWorldState,
  jobs: Record<JobId, number>,
  population: number
): void {
  const wh = state.warehouse;

  // 塩蔵・発酵加工師：生食料（＋海塩）→ 長期保存できる保存食
  const preserve = Math.min(
    wh.rawFood,
    perMacro(jobs.food_preserver * PRESERVE_PER_WORKER + population * HOUSEHOLD_PRESERVE)
  );
  wh.rawFood -= preserve;
  wh.preservedFood += preserve;

  // 塩貨鋳造師：原石潮珀を砕いて塩貨を鋳造（1:3）
  const mint = Math.min(wh.rawShiohaku, perMacro(jobs.minter * MINT_PER_WORKER));
  wh.rawShiohaku -= mint;
  wh.saltCurrency += mint * 3;

  // 境界道具職人：資材 → 亜鉛手袋・骨笛・風鈴
  const craft = Math.min(wh.materials, perMacro(jobs.artisan * CRAFT_PER_WORKER));
  wh.materials -= craft;
  wh.tools += craft;
  state.goodsStock += craft;

  // 霧水・薬草調合師：霧吸い苔 → 精製霧水、無影シダ → 冷え手の煎じ薬（半塩化の進行を抑える）
  const brew = Math.min(wh.mistMoss, perMacro(jobs.apothecary * BREW_PER_WORKER));
  wh.mistMoss -= brew;
  state.kirimizuStock += brew * 2;
  const medicine = Math.min(wh.herbs, perMacro(jobs.apothecary * 0.4));
  wh.herbs -= medicine;
  if (medicine > 0) {
    for (const a of state.agents) {
      if (a.species === 'human' && a.saltLevel > 0) a.saltLevel = Math.max(0, a.saltLevel - medicine);
    }
  }

  // 境界武具師：黒木・塩華アシ → 黒木の打撃槍・煙幕筒・潮珀の共鳴鈴
  const forge = Math.min(wh.materials, wh.reeds * 2, perMacro(jobs.weaponsmith * CRAFT_PER_WORKER));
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

  // 境界商人：海の民・山の民と交換取引し、少量の食料と富を都市へ流す
  const natives = state.agents.filter((a) => a.species !== 'human' && !a.isLegend).length;
  if (jobs.merchant > 0 && natives > 0) {
    wh.rawFood += perMacro(jobs.merchant * 0.5);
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
  let meals = Math.min(wh.preservedFood, perMacro(jobs.innkeeper * 3));
  if (meals >= 0.25) {
    const tired = [...workers].sort((x, y) => x.energy - y.energy);
    for (const a of tired) {
      if (meals < 0.25) break;
      a.energy = Math.min(100, a.energy + 12);
      a.noise = Math.max(0, a.noise - 6);
      meals -= 0.25;
      wh.preservedFood -= 0.25;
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
