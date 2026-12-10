/**
 * 食性と食料事情（docs/food-ecology-spec-2026-12-10.md）
 *
 * 食料値 satiety は3種族で共有し、減り方と補い方だけが種族で違う。食料は種族ごとに閉じる（人間の倉庫の食料を
 * 海・山の民が食べることはなく、海のバイオマスや霧を人間が食料値に変えることもない）。
 *  - 海の民：海のバイオマス（珊瑚棚・発光藻場と深淵海溝・外洋の生食料の種）を食べる。身体が強い分、食べる量は多い。
 *    深海へ戻る往復が食事の周期でもあり、浅瀬で吐く潮珀は食べたものの残りとして読める
 *  - 山の民：稜線（結晶峰・古岩帯と霧樹林・渓谷帯）で霧を吸い、結晶峰・古岩帯の鉱物（分解者層の栄養塩）を吸う。
 *    霧の薄い時は足りず、潮間帯の潮珀の鉱脈を吸いに下りる（下山の周期に食料の理由が付く）。食べる量は少ない
 * 飢えれば人間と同じく体が削れ、体力が尽きれば死ぬ。人口の上限は種族ごとの食料基盤（世界の実体）に結びつく。
 * 乱数は使わない。
 */

import type { SimulationWorldState } from '../models/WorldState';
import { computeEnvClocks } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { BandId } from '../data/biomes';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { harvestProduct } from '../models/EcosystemGrid';
import { addMoment } from '../models/SpeciesEndowment';
import { spendWeatherUrge } from './WeatheringDesire';
import {
  APPETITE_SATIETY,
  DAILY_FOOD_PER_CAPITA,
  FAMINE_ENERGY_DAMAGE,
  STARVING_SATIETY,
} from './PopulationCarryingCapacity';

/**
 * 海・山の民の食料値の1生活日の減り。人間（60）より遅く、潮の往復のあいだは食べずにもつ。
 * 食べる量の違い（海は多く、山は少ない）は、食料値1あたりに要る食料の量（body.satietyUse）に出る
 */
const NATIVE_SATIETY_PER_DAY = 30;
/** 食事の番（id でずらす） */
const FEED_INTERVAL = 4;
/** 海の民が食べる帯（珊瑚棚・発光藻場、深淵海溝・外洋） */
export const SEA_BANDS: readonly BandId[] = [5, 6];
/** 海の民が食べられる深さ（珊瑚棚より下） */
const SEA_FEED_Y = 0.68;
/** 山の民が霧を吸える高さ（稜線＝結晶峰・古岩帯と霧樹林・渓谷帯）と、鉱物を吸える高さ（結晶峰・古岩帯） */
const RIDGE_Y = 0.28;
const PEAK_Y = 0.16;
/** 濃い霧が潮間帯の上まで下りてくる霧の濃さ */
const DENSE_MIST_REACH = 0.45;
/** 霧の濃さ1・1生活日あたりに霧から得る分（1人1日の食料の何倍か） */
const MIST_NUTRITION = 4;
/** 結晶峰の鉱物（栄養塩）1あたりの食料、1回に吸う栄養塩の上限 */
const MINERAL_NUTRITION = 0.6;
const MINERAL_TAKE = 0.06;
/** 潮珀の鉱脈から吸う量（1回）と、鉱脈の価値1あたりの食料、吸える距離 */
const SHIOHAKU_TAKE = 0.6;
const SHIOHAKU_NUTRITION = 1.5;
const SHIOHAKU_REACH = 0.1;

/** 1人1日の食べる量（体の食べる量 × 標準） */
export function nativeDailyNeed(a: WorldAgent): number {
  return DAILY_FOOD_PER_CAPITA * a.body.satietyUse;
}

function toSatiety(a: WorldAgent, food: number): number {
  return (food / Math.max(0.01, nativeDailyNeed(a))) * NATIVE_SATIETY_PER_DAY;
}

/** 食べた分を食料値に足す。戻り値は足した食料値 */
function eat(state: SimulationWorldState, a: WorldAgent, food: number): void {
  if (food <= 0) return;
  a.satiety = Math.min(100, a.satiety + toSatiety(a, food));
  state.speciesTraits.eaten[a.species] += food;
}

/** 腹を満たすのに欲しい量（1回の食事は1日の半分まで） */
function wantedFood(a: WorldAgent): number {
  const need = nativeDailyNeed(a);
  return Math.min(need * 0.5, (need * (100 - a.satiety)) / NATIVE_SATIETY_PER_DAY);
}

/** 海の民：海のバイオマスを食べる（帯 5・6 の生食料の種から。乱獲すれば枯れる） */
export function eatSeaBiomass(state: SimulationWorldState, a: WorldAgent, amount: number): number {
  const got = harvestProduct(state.ecosystem, 'rawFood', amount, undefined, SEA_BANDS);
  state.speciesTraits.seaEaten += got;
  eat(state, a, got);
  return got;
}

function feedAbyssal(state: SimulationWorldState, a: WorldAgent): void {
  if (a.y < SEA_FEED_Y) return;
  eatSeaBiomass(state, a, wantedFood(a));
}

function feedHighlander(state: SimulationWorldState, a: WorldAgent, mistLevel: number): void {
  const st = state.speciesTraits;
  let want = wantedFood(a);
  // 霧は稜線にかかり、濃い時は潮間帯の上の方まで下りてくる
  if (a.y < RIDGE_Y || (mistLevel > DENSE_MIST_REACH && a.y < 0.5)) {
    // 霧を吸う（霧は世界の実体。濃い時ほど満ちる）
    const mist = Math.min(want, (MIST_NUTRITION * DAILY_FOOD_PER_CAPITA * mistLevel * FEED_INTERVAL) / FOOD_DAY_TICKS);
    eat(state, a, mist);
    st.mistInhaled += mist;
    want -= mist;
    // 風化欲求が溜まっているほど、霧を吸うことが山へ還ることになる
    spendWeatherUrge(a, mist / Math.max(0.01, nativeDailyNeed(a)));
    if (want > 0 && a.y < PEAK_Y) {
      // 結晶峰・古岩帯の鉱物（分解者層の栄養塩）を吸う
      const row = state.ecosystem.decomposer.cells[1];
      const cell = row[a.id % row.length];
      const take = Math.min(MINERAL_TAKE, Math.max(0, cell.nutrients), want / MINERAL_NUTRITION);
      cell.nutrients -= take;
      st.mineralsTaken += take;
      eat(state, a, take * MINERAL_NUTRITION);
    }
    return;
  }
  // 潮間帯に下りた時は、潮珀の鉱脈を吸う
  if (a.getZone() !== 'tidal' || want <= 0) return;
  for (const node of state.shiohakuNodes) {
    if (Math.abs(node.x - a.x) > SHIOHAKU_REACH || Math.abs(node.y - a.y) > SHIOHAKU_REACH) continue;
    const take = Math.min(SHIOHAKU_TAKE, node.value, want / SHIOHAKU_NUTRITION);
    node.value -= take;
    st.shiohakuTaken += take;
    eat(state, a, take * SHIOHAKU_NUTRITION);
    return;
  }
}

/** 自分の手で自分の食料源から食べる（自立欲。食べた量を返す） */
export function feedSelf(state: SimulationWorldState, a: WorldAgent, effort: number): number {
  const before = state.speciesTraits.eaten[a.species];
  if (a.species === 'abyssal') {
    if (a.y >= SEA_FEED_Y) eatSeaBiomass(state, a, effort);
  } else if (a.species === 'highlander') {
    feedHighlander(state, a, computeEnvClocks(state).mistLevel);
  }
  return state.speciesTraits.eaten[a.species] - before;
}

/** 毎ティック：海・山の民の食料値が減り、自分の食料源で補う。飢えれば体が削れる */
export function processNativeMetabolism(state: SimulationWorldState, mistLevel: number): void {
  if (state.isDormantEra && !state.agents.some((a) => a.species !== 'human')) return;
  const phase = state.tick % FEED_INTERVAL;
  const st = state.speciesTraits;
  const sample = state.tick % 20 === 0;
  for (const a of state.agents) {
    if (a.species === 'human') continue;
    // 霧の中で形を成している途中の原型は、まだ食べない（潮珀と霧そのものに支えられている）
    if (a.genesis !== 'climbed') continue;
    a.satiety = Math.max(0, a.satiety - NATIVE_SATIETY_PER_DAY / FOOD_DAY_TICKS);
    if (a.id % FEED_INTERVAL === phase && a.satiety < APPETITE_SATIETY) {
      if (a.species === 'abyssal') feedAbyssal(state, a);
      else feedHighlander(state, a, mistLevel);
    }
    if (a.satiety < STARVING_SATIETY) {
      const frailty = 0.6 + 0.8 * Math.min(1, a.age / Math.max(1, a.maxAge));
      a.sufferAttrition(FAMINE_ENERGY_DAMAGE * frailty * (1 - a.satiety / STARVING_SATIETY));
    }
    if (a.energy > a.body.energyCap) a.energy = a.body.energyCap;
    if (sample) {
      addMoment(st.satiety[a.species], a.satiety);
      if (a.satiety < STARVING_SATIETY) st.starving[a.species]++;
      if (a.species === 'highlander') {
        st.highlanderSamples++;
        if (a.getZone() === 'tidal') st.highlanderTidalSamples++;
      }
    }
  }
  if (sample) {
    for (const a of state.agents) {
      if (a.species === 'human') {
        addMoment(st.satiety.human, a.satiety);
        if (a.satiety < STARVING_SATIETY) st.starving.human++;
      }
    }
  }
}
