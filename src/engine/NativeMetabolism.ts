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

import { lifeBeats } from '../data/timeScale';
import { partsTaker, reachableBands } from './Harvesting';
import { noteCausal } from './EmergenceMeter';
import { bandAt, levelOf } from '../models/Geography';
import { getSpeciesDefinition } from '../models/EcosystemGrid';
import type { SimulationWorldState } from '../models/WorldState';
import { computeEnvClocks } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { BandId } from '../data/biomes';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { harvestProduct } from '../models/EcosystemGrid';
import { patchAt } from '../models/DecomposerLayer';
import { addMoment } from '../models/SpeciesEndowment';
import { spendWeatherUrge } from './WeatheringDesire';
import { eatFromLarder, eatMeatFirst, noteFood } from './FoodSources';
import { isSocialBeing } from '../models/SpeciesSociety';
import { isAt } from './Venues';
import { purchasedFoodShare } from './FoodMarket';
import { restoreByGreen } from './space/Vegetation';
import { eatFromPlace } from './PlaceStoring';
import { buyFood } from './Trade';
import { noteOriginKin } from './NativeOrigin';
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
const FEED_INTERVAL = lifeBeats(4);
/** 海の民が食べる帯（珊瑚棚・発光藻場、深淵海溝・外洋） */
export const SEA_BANDS: readonly BandId[] = [5, 6];
/** 海の民が食べられる所：珊瑚棚・深淵海溝の帯域（以前の y ≥ 0.68。帯域は地形から引く Geography.bandAt） */
export const atSeaFeed = (a: { x: number; y: number }): boolean => SEA_BANDS.includes(bandAt(a.x, a.y));
/** 山の民が霧を吸える所（稜線＝結晶峰・古岩帯と霧樹林・渓谷帯の帯域。以前の y < 0.28）と、鉱物を吸える地形の段（以前の y < 0.16） */
export const RIDGE_BANDS: readonly BandId[] = [1, 2];
export const atRidge = (a: { x: number; y: number }): boolean => RIDGE_BANDS.includes(bandAt(a.x, a.y));
const PEAK_LEVEL = 0.16;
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

/** 自然から直接得た分（バイオマス・霧・鉱物・潮珀）を食料値に足す */
function eat(state: SimulationWorldState, a: WorldAgent, food: number): void {
  if (food <= 0) return;
  a.satiety = Math.min(100, a.satiety + toSatiety(a, food));
  state.speciesTraits.eaten[a.species] += food;
  noteFood(state, a, 'biomass', food);
  // 測定のみ：故郷へ帰ろうとして着いた後に食べた量
  if (a.homeward && a.homeward.reached >= 0) a.homeward.ate += food;
  if (a.forage && a.forage.reached >= 0) a.forage.ate += food;
}

/** 社会の食べ物（蓄え・狩った肉・買った食料）を食料値に足す（源泉は呼び出し側が数える） */
function eatSocial(state: SimulationWorldState, a: WorldAgent, food: number): void {
  if (food <= 0) return;
  a.satiety = Math.min(100, a.satiety + toSatiety(a, food));
  state.speciesTraits.eaten[a.species] += food;
}

/** 海の民が肉の蓄えを残しておく量の目安（狩った獲物は肉から先に食べる） */
const BUY_URGENCY = 0.6;

/**
 * 三種族の社会の食べ物（docs/threat-society-spec-2026-12-13.md）：自分の蓄え（海の民は狩った肉から）→ 家族の蓄え →
 * 塩貨があれば近くの売り手から買う。足りない分だけ自然の食料源へ向かう。戻り値はまだ欲しい量。
 * 家族の蓄えは、持ち主の家族が本人から AT_VENUE_M（Venues.isAt）以内にいる時だけ食べられる（不在の家族は何も動かさず見送って残りの家族へ進む）。測定の構造確認のため export
 */
export function feedFromSociety(state: SimulationWorldState, a: WorldAgent, want: number, byId: Map<number, WorldAgent> | null): number {
  if (want <= 0 || !isSocialBeing(a)) return want;
  let got = a.species === 'abyssal' ? eatMeatFirst(state, a, a.larder, want) : 0;
  got += eatFromLarder(state, a, a.larder, want - got, 'stores');
  if (got < want - 1e-9 && byId) {
    // 家族の蓄えは持ち主 kin の手元の物なので、持ち主が本人 a から AT_VENUE_M（Venues.isAt）以内にいる時だけ食べられる。
    // 不在の家族は、その家族の larder・食料源泉・本人の食料値のどれも動かさずに見送り、残りの家族を既存の順（伴侶・母・父）と条件のまま続けて見る。
    // 新しい半径・閾値・優先順位・移動・記憶・在庫・所要時間は置かない。自分の蓄えと買う条件は従来のまま
    let skippedAbsent = 0;
    // 測定のみ：自分の蓄えのあとも want が残って家族の列へ入った延べと、その中で判定に届く家族（id が実在する個体）が1人もいなかった延べ
    noteCausal(state, `kinAt:自分の蓄えのあとも want が残って家族の列へ入った延べ（種族）:${a.species}`);
    if (![a.partnerId ?? -1, a.motherId, a.fatherId].some((id) => id >= 0 && byId.has(id))) noteCausal(state, `kinAt:家族の列へ入ったが判定に届く家族が1人もいなかった延べ（種族）:${a.species}`);
    const rels = [['伴侶', a.partnerId ?? -1], ['母', a.motherId], ['父', a.fatherId]] as const;
    for (const [rel, id] of rels) {
      if (got >= want - 1e-9) break;
      const kin = id >= 0 ? byId.get(id) : undefined;
      if (rel !== '伴侶' && id >= 0) noteOriginKin(state, a, kin ? (isAt(state, kin, a) ? '家族の蓄え:親が在場（食べる判定へ）' : '家族の蓄え:親が不在（食べない）') : '家族の蓄え:親の記録はあるが親が生きていない');
      if (!kin) continue;
      // 以下の noteCausal・snapshot は測定のためだけで、判断には戻さない
      noteCausal(state, `kinAt:不足があって家族の判定に届いた延べ（種族）:${a.species}`);
      noteCausal(state, `kinAt:不足があって家族の判定に届いた延べ（種族・関係）:${a.species}:${rel}`);
      if (!isAt(state, kin, a)) {
        noteCausal(state, `kinAt:家族が在場していなかった延べ（種族・関係）:${a.species}:${rel}`);
        const sum = (): number => Object.values(kin.larder.food).reduce((t, v) => t + v, 0) + Object.values(state.foodSources[a.species]).reduce((t, v) => t + v, 0);
        const s0 = sum();
        skippedAbsent++;
        noteCausal(state, `kinAt:不在の家族を見送って残りの家族へ進んだ延べ（種族）:${a.species}`);
        // 見送りでは何も呼ばない。動いていれば数える（構造上0。経路を通らなければ未検証）
        if (Math.abs(sum() - s0) > 1e-12) noteCausal(state, 'kinAt:不在なのに家族の蓄え・食料源泉が動いた');
        continue;
      }
      noteCausal(state, `kinAt:家族が在場していた延べ（種族・関係）:${a.species}:${rel}`);
      const e = eatFromLarder(state, a, kin.larder, want - got, 'kin');
      got += e;
      if (e > 0) {
        noteCausal(state, `kinAt:在場する家族から食べられた件数（種族・関係）:${a.species}:${rel}`);
        if (rel !== '伴侶') noteOriginKin(state, a, '家族の蓄え:在場する親の蓄えから食べた');
        noteCausal(state, `kinAt:在場する家族から食べられた量（種族・関係）:${a.species}:${rel}`, e);
        if (skippedAbsent > 0) noteCausal(state, `kinAt:不在の家族の見送りの後、在場する家族から食べられた延べ（種族）:${a.species}`);
      }
    }
  }
  // その場に置かれた食料（本人が気づいている蓄え。PlaceStoring）
  if (got < want - 1e-9) got += eatFromPlace(state, a, want - got);
  // 塩貨での食料調達は、自然から得にくい時だけ（海の民は狩り、山の民は霧が先）
  if (got < want - 1e-9 && a.wealth > 0 && purchasedFoodShare(state, a) > 0 && !naturalFoodAtHand(a)) {
    const b = buyFood(state, a, want - got, BUY_URGENCY);
    got += b;
    noteFood(state, a, 'bought', b);
  }
  eatSocial(state, a, got);
  return want - got;
}

/**
 * 自然の食料源が手の届く所にあるか（海の民は珊瑚棚より深く、山の民は稜線）。
 * 故郷の帯（海の食料帯・稜線）の定義そのもので、故郷での体力回復もこれを使う（AgentBehavior）
 */
export function naturalFoodAtHand(a: WorldAgent): boolean {
  return a.species === 'abyssal' ? atSeaFeed(a) : atRidge(a);
}

/** 既存の身体の代謝（processNativeMetabolism）の対象か：海・山の民のうち、山を登り終えた個体（原型・人型・意識直後は対象外） */
export function inNativeMetabolism(a: WorldAgent): boolean {
  return a.species !== 'human' && a.genesis === 'climbed';
}

/** 腹を満たすのに欲しい量（1回の食事は1日の半分まで） */
function wantedFood(a: WorldAgent): number {
  const need = nativeDailyNeed(a);
  return Math.min(need * 0.5, (need * (100 - a.satiety)) / NATIVE_SATIETY_PER_DAY);
}

/** eatSeaBiomass の呼び出し経路（測定専用の名前。判断には使わない）：通常の食事 feedAbyssal／自立欲 feedSelf／自給食料職（IndustrySupplyChainEngine） */
export type SeaEatRoute = 'meal' | 'autonomy' | 'work';

/**
 * 海の民：海のバイオマスを食べる（帯 5・6 の生食料の種から。乱獲すれば枯れる）。
 * 食べる帯域は、本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・道しるべ・修繕・補強・自立欲の採取・蓄え場・漁師・猟師の野生食料・SelfProvision・goHarvest と同じ既存の判定。
 * 新しい半径・閾値・移動や旅・記憶・在庫・働いた帯域の台帳は置いていない）と既存の SEA_BANDS の共通部分だけ。共通部分が空なら0を返し、生態系の減少・食料値・seaEaten・パーツ・食事の記録のどれも起こさない。
 * 共通部分があった場合の既存の扱いと値（量0でも seaEaten に0を足す・食べる量・呼び出し側の条件）は変えていない。
 * 量0だった帯は本人の記憶 seaEmpty に残り、空腹の時の食べに行く先から外れる（models/BandStages.feedAim）。
 * 未接続：生態系のパッチは帯域の中の個々のx位置を持たない／周期の途中で仕事場や職が変わった分の帯域別の配分／MacroTick の runPrimaryIndustry の harvestProduct／養殖・農耕・牧畜／山の民の霧・鉱物・潮珀。
 * 測定は seaEat:<経路>: のキーで数える（判断には戻さない）。
 */
export function eatSeaBiomass(state: SimulationWorldState, a: WorldAgent, amount: number, route: SeaEatRoute = 'meal'): number {
  const mk = `seaEat:${route}:`;
  const reach = reachableBands(a);
  const bands = SEA_BANDS.filter((b) => reach.includes(b));
  const defs = state.ecosystem.species.map((sp) => ({ sp, d: getSpeciesDefinition(sp.speciesId) })).filter(({ d }) => d.product === 'rawFood' && SEA_BANDS.includes(d.band));
  const outBiomass = (): number => defs.reduce((t, { sp, d }) => (bands.includes(d.band) ? t : t + sp.patches.reduce((v, x) => v + x, 0)), 0);
  const outTaken = (): number => defs.reduce((t, { sp, d }) => (bands.includes(d.band) ? t : t + (state.harvest.stats.personalTaken[sp.speciesId] ?? 0)), 0);
  const pouchTotal = (): number => Object.values(a.pouch).reduce((s, v) => s + (v ?? 0), 0);
  const out0 = outBiomass();
  const outTaken0 = outTaken();
  const traits = state.speciesTraits;
  const sat0 = a.satiety;
  const sea0 = traits.seaEaten;
  const eaten0 = traits.eaten[a.species];
  const pouch0 = pouchTotal();
  noteCausal(state, `${mk}試みた延べ（本人の帯域）:${bandAt(a.x, a.y)}`);
  noteCausal(state, `${mk}手の届く海の帯域が${bands.length > 0 ? 'あった' : 'なかった'}`);
  if (bands.length === 0) {
    // 手の届く帯域と SEA_BANDS の共通部分が空：何も食べず、何も動かさない
    noteCausal(state, `${mk}手の届く範囲になく食べなかった`);
    if (outBiomass() < out0 - 1e-9 || a.satiety !== sat0 || traits.seaEaten !== sea0 || traits.eaten[a.species] !== eaten0 || pouchTotal() !== pouch0) noteCausal(state, `${mk}共通部分が空なのに生態系・食料値・seaEaten・パーツが動いた`);
    return 0;
  }
  const take = partsTaker(state, a, 'forage');
  const takenBands = new Set<BandId>();
  const got = harvestProduct(
    state.ecosystem,
    'rawFood',
    amount,
    (id, n) => {
      noteCausal(state, `${mk}採れた種の帯域別内訳（本人の帯域:種の帯域）:${bandAt(a.x, a.y)}:${getSpeciesDefinition(id).band}`, n);
      takenBands.add(getSpeciesDefinition(id).band);
      take(id, n);
    },
    bands
  );
  if (outBiomass() < out0 - 1e-9 || outTaken() > outTaken0 + 1e-9) noteCausal(state, `${mk}範囲外で生態系の減少・パーツの台帳が動いた`);
  // 本人の記憶：何も採れなければ採ろうとした帯を覚え（置き換え）、採れた帯は忘れる（海の民だけ）
  if (a.species === 'abyssal' && amount > 0) a.seaEmpty = got <= 0 ? [...bands] : a.seaEmpty.filter((b) => !takenBands.has(b));
  traits.seaEaten += got;
  eat(state, a, got);
  if (got <= 0) {
    noteCausal(state, `${mk}手の届く範囲だったが量0だった`);
    return got;
  }
  noteCausal(state, `${mk}食べられた件数（本人の帯域）:${bandAt(a.x, a.y)}`);
  noteCausal(state, `${mk}食べられた量（計）`, got);
  return got;
}

function feedAbyssal(state: SimulationWorldState, a: WorldAgent, byId: Map<number, WorldAgent> | null): void {
  const want = feedFromSociety(state, a, wantedFood(a), byId);
  if (!atSeaFeed(a) || want <= 0) return;
  eatSeaBiomass(state, a, want, 'meal');
}

/**
 * 山の民が結晶峰・古岩帯の鉱物（分解者層の栄養塩）を吸う。吸うセルは、帯1の行のうち本人のx位置にあるパッチ
 * （DecomposerLayer.patchAt(a.x, row.length)。濁りなど他の分解者層の読みと同じ既存の位置の引き方）のセルだけ。個体IDでセルを選ばない。
 * 足元のセルの栄養塩が0なら、他のパッチに残っていても何も吸わない（量0の既存の扱い）。新しい半径・閾値・移動や旅・記憶・在庫は置いていない。
 * 吸える高さ（PEAK_Y）・want・MINERAL_TAKE・MINERAL_NUTRITION・mineralsTaken・eat の既存の値と扱いは変えていない。
 * 未接続：霧そのものはパッチごとの量を持たない／潮珀ノードの既存の距離判定／生態系のパッチのx位置／MacroTick の runPrimaryIndustry／養殖・農耕・牧畜／上限で切れた分の行き先。
 * 測定は mineral: のキーで数える（判断には戻さない）。
 */
export function suckMineral(state: SimulationWorldState, a: WorldAgent, want: number): number {
  const st = state.speciesTraits;
  const row = state.ecosystem.decomposer.cells[1];
  const own = patchAt(a.x, row.length);
  const cell = row[own];
  const othersSum = (): number => row.reduce((t, c, i) => (i === own ? t : t + c.nutrients), 0);
  const o0 = othersSum();
  const mk = 'mineral:';
  noteCausal(state, `${mk}試みた延べ（本人のパッチ）:${own}`);
  const take = Math.min(MINERAL_TAKE, Math.max(0, cell.nutrients), want / MINERAL_NUTRITION);
  cell.nutrients -= take;
  st.mineralsTaken += take;
  eat(state, a, take * MINERAL_NUTRITION);
  if (Math.abs(othersSum() - o0) > 1e-12) noteCausal(state, `${mk}足元以外のパッチの栄養塩が動いた`);
  if (take <= 0) {
    noteCausal(state, `${mk}足元のセルが量0だった`);
    return 0;
  }
  noteCausal(state, `${mk}吸えた件数（本人のパッチ）:${own}`);
  noteCausal(state, `${mk}吸えた量（栄養塩の計）`, take);
  return take * MINERAL_NUTRITION;
}

/** 山の民の食事。本人が食べた量（社会の食べ物・霧・鉱物・潮珀の合計）を返す */
function feedHighlander(state: SimulationWorldState, a: WorldAgent, mistLevel: number, byId: Map<number, WorldAgent> | null = null): number {
  const st = state.speciesTraits;
  const want0 = wantedFood(a);
  let want = feedFromSociety(state, a, want0, byId);
  let ate = Math.max(0, want0 - want);
  if (want <= 0) return ate;
  // 霧は稜線にかかり、濃い時は潮間帯の上の方（沖積平野・境界草原の帯域まで。以前の y < 0.5）まで下りてくる
  if (atRidge(a) || (mistLevel > DENSE_MIST_REACH && bandAt(a.x, a.y) <= 3)) {
    // 霧を吸う（霧は世界の実体。濃い時ほど満ちる）
    const mist = Math.min(want, (MIST_NUTRITION * DAILY_FOOD_PER_CAPITA * mistLevel * FEED_INTERVAL) / FOOD_DAY_TICKS);
    eat(state, a, mist);
    if (mist > 0) ate += mist;
    st.mistInhaled += mist;
    want -= mist;
    // 風化欲求が溜まっているほど、霧を吸うことが山へ還ることになる
    spendWeatherUrge(a, mist / Math.max(0.01, nativeDailyNeed(a)));
    if (want > 0 && levelOf(a) < PEAK_LEVEL) {
      // 結晶峰・古岩帯の鉱物（分解者層の栄養塩）を吸う
      ate += suckMineral(state, a, want);
    }
    return ate;
  }
  // 潮間帯に下りた時は、潮珀の鉱脈を吸う
  if (a.getZone() !== 'tidal' || want <= 0) return ate;
  for (const node of state.shiohakuNodes) {
    if (Math.abs(node.x - a.x) > SHIOHAKU_REACH || Math.abs(node.y - a.y) > SHIOHAKU_REACH) continue;
    const take = Math.min(SHIOHAKU_TAKE, node.value, want / SHIOHAKU_NUTRITION);
    node.value -= take;
    st.shiohakuTaken += take;
    eat(state, a, take * SHIOHAKU_NUTRITION);
    if (take > 0) ate += take * SHIOHAKU_NUTRITION;
    return ate;
  }
  return ate;
}

/**
 * 自分の手で自分の食料源から食べる（自立欲。食べた量を返す）。
 * 返す量は本人がこの食事で実際に口にした量（eatSeaBiomass・feedHighlander の戻り値）。統計の speciesTraits.eaten は読まない
 */
export function feedSelf(state: SimulationWorldState, a: WorldAgent, effort: number): number {
  if (a.species === 'abyssal') return atSeaFeed(a) ? Math.max(0, eatSeaBiomass(state, a, effort, 'autonomy')) : 0;
  if (a.species === 'highlander') return feedHighlander(state, a, computeEnvClocks(state).mistLevel);
  return 0;
}

/** 毎ティック：海・山の民の食料値が減り、自分の食料源で補う。飢えれば体が削れる */
export function processNativeMetabolism(state: SimulationWorldState, mistLevel: number): void {
  if (!state.agents.some((a) => a.species !== 'human')) return;
  const phase = state.tick % FEED_INTERVAL;
  const st = state.speciesTraits;
  let byId: Map<number, WorldAgent> | null = null;
  const sample = state.tick % 20 === 0;
  for (const a of state.agents) {
    // 霧の中で形を成している途中の原型は、まだ食べない（潮珀と霧そのものに支えられている）
    if (!inNativeMetabolism(a)) continue;
    a.satiety = Math.max(0, a.satiety - NATIVE_SATIETY_PER_DAY / FOOD_DAY_TICKS);
    if (a.id % FEED_INTERVAL === phase && a.satiety < APPETITE_SATIETY) {
      byId ??= new Map(state.agents.map((x) => [x.id, x]));
      const want = wantedFood(a);
      const before = a.satiety;
      if (a.species === 'abyssal') feedAbyssal(state, a, byId);
      else feedHighlander(state, a, mistLevel, byId);
      // 豊かな植生の中で食べると体力が少し戻る（space/Vegetation）
      restoreByGreen(state, a, FEED_INTERVAL, (a.satiety - before) / Math.max(1e-9, toSatiety(a, want)));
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
