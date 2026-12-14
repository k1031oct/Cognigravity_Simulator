/**
 * 個人の素材採取と、素材から武具・防具・道具を作る開発（docs/harvest-definition-spec-2026-12-13.md）
 *
 * - 素材は「獲った本人の手元」（WorldAgent.pouch）に入る。台帳（EcosystemGrid）から獲った量に、採取定義
 *   （data/harvestDefinitions.ts）のパーツの体積を掛けて割り出す。採取量・回復は台帳の枯渇と回復に従う。
 *   素材を得る道筋は4つ：その場の採取・狩り（ここ）、漁師・猟師の仕事、自分の食べる分を採る、脅威を仕留める。
 * - その場の採取・狩り：社会に加わる大人が、いる帯域（境目なら隣も）の生き物から、傷・塩化・作り手の素材不足・
 *   素材の時価に応じて出かける。手で採る物は必ず採れ、獣は仕留め損ねることがある（武具があると仕留めやすい）。
 * - 薬：霧吸い苔は塩化の治療薬（持っている間は使い続ける）、無影シダは怪我の治療薬。
 * - 売り買い：価格は時価（売れ残り・売り手不足で動く）、取引は現物販売（近くにいる持ち主と、その場で塩貨と品を替える）。
 * - 開発：作り手（武具師・道具職人）は素材を買い集めて作り方（CRAFT_RECIPES）の品を作る。作り方が初めて作られた時を開発とする。
 *   武具・道具は既存の手元在庫（larder.weapons / tools）に入り、既存の売り買い（Trade）で渡る。防具・靴・防寒具・装飾具はここで売る。
 *   身を守りたい者は、手元の素材で防具・武具を自分の分だけ作ることもある。
 *
 * 乱数は使わず、id とティックから決まるハッシュで選ぶ（決定論。既存の乱数の並びを動かさない）。
 */

import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { isSocialBeing } from '../models/SpeciesSociety';
import { addFood, harvestSpecies, isPatchDepleted, getSpeciesDefinition } from '../models/EcosystemGrid';
import { ECOLOGY_MACRO_TICK } from '../data/ecologyAndIndustries';
import type { EcoSpeciesId } from '../data/ecologyAndIndustries';
import { SPECIES_FOOD_ITEM } from '../data/foodItems';
import { bandAt } from '../data/biomes';
import type { BandId } from '../data/biomes';
import type { MaterialId } from '../data/materials';
import {
  BASE_GOOD_PRICE,
  BASE_MATERIAL_PRICE,
  CRAFT_KIND_LABEL,
  CRAFT_RECIPES,
  HARVEST_DEFINITIONS,
  harvestDefOfEco,
  harvestDefOfThreat,
  isHuntMethod,
  type CraftKind,
  type CraftRecipe,
  type HarvestDefinition,
} from '../data/harvestDefinitions';
import type { ThreatKind } from '../data/threats';
import type { HarvestRoute } from '../models/HarvestTypes';
import { nearbyAgents } from './InformationPropagation';
import { metersToNorm } from '../data/worldScale';
import { severityOf } from './Medicine';
import { clamp } from '../utils/math';
import { producedLot } from './WorkRounds';

/** 見直しの間隔（生態系の MacroTick と同じ。ずらして重ならないようにする） */
const HARVEST_PHASE = 5;
/** その場の採取の手間（台帳のユニット）：手で採る・伐る／狩る */
const HAND_EFFORT = 0.5;
const HUNT_EFFORT = 0.8;
/** 出かける体力の下限と、使う体力 */
const TRIP_MIN_ENERGY = 35;
const HAND_ENERGY = 2;
const HUNT_ENERGY = 5;
/** 素材の売り買いが届く範囲（m。歩いて持ち込める範囲） */
const MARKET_REACH_M = 1500;
/** 薬の1回分（L）と効き目 */
const MOSS_DOSE = 0.1;
const MOSS_SALT_RELIEF = 3;
const FERN_DOSE = 0.3;
const FERN_ENERGY = 15;
/** 自分の薬として手元に残す量（L） */
const KEEP_MOSS = 0.5;
const KEEP_FERN = 0.6;
/** 作り手が手元に置く品の数の目安（これ以上あれば作らない） */
const STOCK_TARGET = 2;
/** 見直し1回ごとに壊れる・擦り切れる確率 */
const ARMOR_WEAR = 0.004;
const SHOES_WEAR = 0.006;
const COLDWEAR_WEAR = 0.003;
/** 時価の動き（1回の見直し）と幅（もとの値段に対する倍率） */
const PRICE_STEP = 0.04;
const PRICE_MIN = 0.25;
const PRICE_MAX = 4;
/** 防具が脅威から受ける傷に掛かる倍率（ThreatSystem） */
export const ARMOR_DAMAGE_FACTOR = 0.7;

/** id とティックから決まる 0〜1 の値（決定論） */
function hash01(a: number, b: number, salt: number): number {
  let x = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(salt, 83492791)) >>> 0;
  x ^= x >>> 13;
  x = Math.imul(x, 0x5bd1e995) >>> 0;
  x ^= x >>> 15;
  return x / 4294967296;
}

const pouchOf = (a: WorldAgent, m: MaterialId): number => a.pouch[m] ?? 0;
function addPouch(a: WorldAgent, m: MaterialId, v: number): void {
  const next = pouchOf(a, m) + v;
  if (next <= 1e-9) delete a.pouch[m];
  else a.pouch[m] = next;
}

/* ─────────────────────── 素材を得る ─────────────────────── */

/** パーツを手元に入れる。count は獲得1件として数えるか（1回の採取で群れ・パッチをまたいでも1件） */
function gainDefParts(state: SimulationWorldState, a: WorldAgent, def: HarvestDefinition, scale: number, route: HarvestRoute, count = true): void {
  if (scale <= 0) return;
  const st = state.harvest.stats;
  for (const p of def.parts) {
    const v = p.perUnit * scale;
    if (v <= 0) continue;
    addPouch(a, p.material, v);
    st.materials[p.material] = (st.materials[p.material] ?? 0) + v;
  }
  const row = (st.byDef[def.id] ??= { count: 0, taken: 0 });
  row.taken += scale;
  if (!count) return;
  st.acquisitions[route]++;
  st.acquisitionsBySpecies[a.species]++;
  row.count++;
}

/** 台帳から獲った量に応じて、獲った本人にパーツを渡す（harvestProduct の onTake に渡す。1回の採取で採取定義ごとに1件と数える） */
export function partsTaker(state: SimulationWorldState, a: WorldAgent, route: HarvestRoute): (id: EcoSpeciesId, amount: number) => void {
  const counted = new Set<string>();
  return (id, amount) => {
    state.harvest.stats.personalTaken[id] = (state.harvest.stats.personalTaken[id] ?? 0) + amount;
    const def = harvestDefOfEco(id);
    if (!def) return;
    gainDefParts(state, a, def, amount, route, !counted.has(def.id));
    counted.add(def.id);
  };
}

/** 脅威を仕留めた者が、その体からパーツを取る（幼体は小さい） */
export function gainThreatParts(state: SimulationWorldState, slayer: WorldAgent, kind: ThreatKind, size: number): void {
  const def = harvestDefOfThreat(kind);
  if (def) gainDefParts(state, slayer, def, size, 'threat');
}

/* ─────────────────────── その場の採取・狩り ─────────────────────── */

/** いる場所から手の届く帯域（境目の前後なら隣の帯域も） */
export function reachableBands(a: WorldAgent): BandId[] {
  const out = new Set<BandId>([bandAt(a.y), bandAt(Math.max(0, a.y - 0.03)), bandAt(Math.min(1, a.y + 0.03))]);
  return [...out];
}

const isCrafter = (a: WorldAgent): boolean => a.job === 'weaponsmith' || a.job === 'artisan';

/** 防具・武具を欲しがる（身を守りたい）者：傭兵・恨みを抱えた者・狩りで食べる海の民・猟師 */
const wantsProtection = (state: SimulationWorldState, a: WorldAgent): boolean =>
  a.job === 'mercenary' || a.job === 'fisher_hunter' || a.grudgeUntil > state.tick || a.species === 'abyssal';

/** 出かけたい強さ（0〜1） */
function tripUrge(state: SimulationWorldState, a: WorldAgent): number {
  let u = 0.04;
  if (a.species === 'human' && a.saltLevel >= 25 && pouchOf(a, 'moss') < MOSS_DOSE) u += 0.25;
  if (severityOf(state, a, 'wound') > 0 && pouchOf(a, 'fern') < FERN_DOSE) u += 0.25;
  if (isCrafter(a)) u += 0.25;
  if (a.job === 'fisher_hunter') u += 0.1;
  if (wantsProtection(state, a) && (!a.hasArmor || !a.hasWeapon)) u += 0.08;
  // 素材の時価が上がっているほど、採って売りに出る
  const p = state.harvest.prices;
  let ratio = 0;
  let n = 0;
  for (const [m, base] of Object.entries(BASE_MATERIAL_PRICE) as [MaterialId, number][]) {
    ratio += (p[m] ?? base) / base;
    n++;
  }
  u += 0.05 * clamp(ratio / Math.max(1, n) - 1, 0, 2);
  return clamp(u, 0, 0.6);
}

/** その採取の仕方ができるか */
function canUse(a: WorldAgent, def: HarvestDefinition): boolean {
  switch (def.method) {
    case 'dive':
      return a.species === 'abyssal' || a.job === 'fisher_hunter' || a.job === 'aquaculturist';
    case 'net':
      return a.species === 'abyssal' || a.job === 'fisher_hunter' || a.y > 0.6;
    case 'deer_hunt':
    case 'hunt':
      return a.energy >= 45;
    case 'combat':
      return false; // 脅威は ThreatSystem で戦って仕留める
    default:
      return true;
  }
}

/** 何を採りに行くかの重み */
function targetScore(state: SimulationWorldState, a: WorldAgent, def: HarvestDefinition): number {
  let s = 0.2;
  if (def.remedy === 'wound' && severityOf(state, a, 'wound') > 0) s += 3;
  if (def.remedy === 'salt' && a.species === 'human' && a.saltLevel >= 25) s += 3;
  const crafter = isCrafter(a);
  const protect = wantsProtection(state, a);
  for (const p of def.parts) {
    for (const use of p.uses) {
      if (crafter && use !== 'food' && use !== 'medicine_salt' && use !== 'medicine_wound') s += 0.4;
      if (protect && (use === 'armor' || use === 'arrowhead' || use === 'weapon')) s += 0.3;
    }
    const base = BASE_MATERIAL_PRICE[p.material];
    if (base) s += 0.1 * ((state.harvest.prices[p.material] ?? base) / base);
  }
  if (def.edibleBy.includes(a.species)) s += 0.3;
  return s;
}

function goHarvest(state: SimulationWorldState, a: WorldAgent): void {
  const bands = reachableBands(a);
  let best: { def: HarvestDefinition; ids: EcoSpeciesId[]; score: number } | null = null;
  for (const def of HARVEST_DEFINITIONS) {
    if (!def.eco || !canUse(a, def)) continue;
    const ids = def.eco.filter((id) => bands.includes(getSpeciesDefinition(id).band));
    if (ids.length === 0) continue;
    const score = targetScore(state, a, def) * (0.8 + 0.4 * hash01(a.id, state.tick, def.id.length + 7));
    if (!best || score > best.score) best = { def, ids, score };
  }
  if (!best) return;
  const st = state.harvest.stats;
  st.trips++;
  const hunt = isHuntMethod(best.def.method);
  a.energy -= hunt ? HUNT_ENERGY : HAND_ENERGY;
  if (hunt) {
    const chance = 0.35 + (a.hasWeapon ? 0.3 : 0) + (a.job === 'fisher_hunter' ? 0.15 : 0) + (a.species === 'highlander' ? 0.1 : 0);
    if (hash01(a.id, state.tick, 31) >= chance) {
      st.huntsMissed++;
      return;
    }
  }
  const take = partsTaker(state, a, 'trip');
  const edible = best.def.edibleBy.includes(a.species);
  harvestSpecies(state.ecosystem, best.ids, hunt ? HUNT_EFFORT : HAND_EFFORT, (id, amount) => {
    take(id, amount);
    // 食べられる物は身（肉・野草・魚）も持ち帰る
    if (edible) addFood(a.larder, SPECIES_FOOD_ITEM[id] ?? 'greens', amount * 0.8);
  });
}

/* ─────────────────────── 薬 ─────────────────────── */

function useRemedies(state: SimulationWorldState, a: WorldAgent): void {
  const st = state.harvest.stats;
  // 霧吸い苔：塩化の治療薬。持っている間は使い続ける
  if (a.species === 'human' && a.saltLevel > 0 && pouchOf(a, 'moss') >= MOSS_DOSE) {
    addPouch(a, 'moss', -MOSS_DOSE);
    a.saltLevel = Math.max(0, a.saltLevel - MOSS_SALT_RELIEF);
    st.remedies.salt++;
  }
  // 無影シダ：怪我の治療薬
  if (pouchOf(a, 'fern') >= FERN_DOSE && severityOf(state, a, 'wound') > 0) {
    addPouch(a, 'fern', -FERN_DOSE);
    a.energy = Math.min(100, a.energy + FERN_ENERGY);
    a.lastWoundTick = -9999;
    a.lastThreatHitTick = Math.min(a.lastThreatHitTick, -9999);
    st.remedies.wound++;
  }
}

/* ─────────────────────── 売り買いと開発 ─────────────────────── */

/** 売りに出せる量（自分の薬に使う分は残す） */
function spareOf(a: WorldAgent, m: MaterialId): number {
  const keep = m === 'moss' ? KEEP_MOSS : m === 'fern' ? KEEP_FERN : 0;
  return Math.max(0, pouchOf(a, m) - keep);
}

const priceOf = (state: SimulationWorldState, m: MaterialId): number => state.harvest.prices[m] ?? BASE_MATERIAL_PRICE[m] ?? 0.5;

interface MarketTally {
  shortage: Partial<Record<MaterialId, number>>;
  sold: Partial<Record<MaterialId, number>>;
  goodShort: Partial<Record<CraftKind, number>>;
  goodSold: Partial<Record<CraftKind, number>>;
}

/** 近くの持ち主から素材を現物で買い足す。足りれば true */
function buyMaterial(state: SimulationWorldState, buyer: WorldAgent, m: MaterialId, need: number, reach: number, tally: MarketTally): boolean {
  let lacking = need - pouchOf(buyer, m);
  if (lacking <= 1e-9) return true;
  const price = priceOf(state, m);
  for (const s of nearbyAgents(state, buyer.x, buyer.y, reach)) {
    if (lacking <= 1e-9) break;
    if (s === buyer || !isSocialBeing(s) || isCrafter(s)) continue;
    if (Math.hypot(s.x - buyer.x, s.y - buyer.y) > reach) continue;
    const spare = spareOf(s, m);
    if (spare <= 1e-9) continue;
    const afford = price > 0 ? buyer.wealth / price : Infinity;
    const qty = Math.min(spare, lacking, afford);
    if (qty <= 1e-9) break;
    const paid = buyer.spend(qty * price);
    s.wealth += paid;
    addPouch(s, m, -qty);
    addPouch(buyer, m, qty);
    lacking -= qty;
    const st = state.harvest.stats;
    st.materialSales++;
    st.materialCoins += paid;
    tally.sold[m] = (tally.sold[m] ?? 0) + qty;
  }
  if (lacking > 1e-9) {
    state.harvest.stats.materialNoSeller++;
    tally.shortage[m] = (tally.shortage[m] ?? 0) + lacking;
    return false;
  }
  return true;
}

/** 作り方の素材の一口ごとに、手元にあるマテリアル（なければ null） */
function pickInputs(a: WorldAgent, r: CraftRecipe): MaterialId[] | null {
  const out: MaterialId[] = [];
  for (const inp of r.inputs) {
    const m = inp.anyOf.find((x) => pouchOf(a, x) >= inp.volume);
    if (!m) return null;
    out.push(m);
  }
  return out;
}

function make(state: SimulationWorldState, a: WorldAgent, r: CraftRecipe, mats: MaterialId[], forSelf: boolean): void {
  r.inputs.forEach((inp, i) => addPouch(a, mats[i], -inp.volume));
  const st = state.harvest.stats;
  const first = !st.made[r.id];
  st.made[r.id] = (st.made[r.id] ?? 0) + 1;
  st.madeBySpecies[a.species]++;
  if (first) {
    st.developed.push({ recipe: r.id, tick: state.tick, by: a.id, species: a.species });
    appendWorldLog(state, `🛠️【開発】#${a.id}が素材から「${r.label}」（${CRAFT_KIND_LABEL[r.kind]}）を初めて作りました。`, 'text-amber-300');
  }
  if (forSelf) {
    equip(a, r.kind);
    return;
  }
  // 作り手の品は一巡りの品になり、売れる・交換・使うまで閉じない（WorkRounds）
  if (r.kind === 'weapon') {
    a.larder.weapons += 1;
    if (a.job) producedLot(state, a, a.job, 'craft_recipe', 'weapons', 1, state.tick - ECOLOGY_MACRO_TICK, 0);
  } else if (r.kind === 'tool') {
    a.larder.tools += 1;
    if (a.job) producedLot(state, a, a.job, 'craft_recipe', 'tools', 1, state.tick - ECOLOGY_MACRO_TICK, 0);
  }
  else a.crafted[r.kind] = (a.crafted[r.kind] ?? 0) + 1;
}

function equip(a: WorldAgent, kind: CraftKind): void {
  if (kind === 'weapon') a.hasWeapon = true;
  else if (kind === 'armor') a.hasArmor = true;
  else if (kind === 'shoes') a.hasShoes = true;
  else if (kind === 'coldwear') a.hasColdwear = true;
  else if (kind === 'ornament') a.ornaments++;
  else if (kind === 'tool' && !a.hasTool) {
    a.hasTool = true;
    a.toolFatigue = 0;
    a.toolSign = 0;
  }
}

const heldStock = (a: WorldAgent, kind: CraftKind): number =>
  kind === 'weapon' ? a.larder.weapons : kind === 'tool' ? a.larder.tools : (a.crafted[kind] ?? 0);

/** 作り手：作る品を選び、足りない素材を近くで買い足して作る（1回の見直しで1つまで） */
function craftAsMaker(state: SimulationWorldState, a: WorldAgent, reach: number, tally: MarketTally): void {
  const mine = CRAFT_RECIPES.filter((r) => r.maker === a.job && heldStock(a, r.kind) < STOCK_TARGET);
  if (mine.length === 0) return;
  // 手元の素材で作れる物を先に、なければ順番に1つ選んで素材を買い足す
  for (const r of mine) {
    const mats = pickInputs(a, r);
    if (mats) return make(state, a, r, mats, false);
  }
  const r = mine[(Math.floor(state.tick / ECOLOGY_MACRO_TICK) + a.id) % mine.length];
  for (const inp of r.inputs) {
    // 手元の量と時価から、いちばん揃えやすいマテリアルを選ぶ
    const m = [...inp.anyOf].sort((x, y) => pouchOf(a, y) - pouchOf(a, x) || priceOf(state, x) - priceOf(state, y))[0];
    if (!buyMaterial(state, a, m, inp.volume, reach, tally)) return;
  }
  const mats = pickInputs(a, r);
  if (mats) make(state, a, r, mats, false);
}

/** 身を守りたい者は、手元の素材で防具・武具を自分の分だけ作る */
function craftForSelf(state: SimulationWorldState, a: WorldAgent): void {
  if (!wantsProtection(state, a)) return;
  for (const kind of ['armor', 'weapon'] as const) {
    if (kind === 'armor' ? a.hasArmor : a.hasWeapon) continue;
    for (const r of CRAFT_RECIPES) {
      if (r.kind !== kind) continue;
      const mats = pickInputs(a, r);
      if (mats) {
        make(state, a, r, mats, true);
        return;
      }
    }
  }
}

/** 欲しい品（防具・靴・防寒具・装飾具） */
function wantedGood(state: SimulationWorldState, a: WorldAgent): Exclude<CraftKind, 'weapon' | 'tool'> | null {
  if (!a.hasArmor && wantsProtection(state, a)) return 'armor';
  if (!a.hasColdwear && bandAt(a.y) <= 2) return 'coldwear';
  if (!a.hasShoes && (a.job === 'fisher_hunter' || a.job === 'merchant' || a.job === 'mercenary' || (a.trip && a.trip.phase !== 'stay'))) return 'shoes';
  if (a.ornaments < 1 && a.wealth >= 30) return 'ornament';
  return null;
}

function buyGoodFromMaker(state: SimulationWorldState, a: WorldAgent, kind: Exclude<CraftKind, 'weapon' | 'tool'>, reach: number, tally: MarketTally): void {
  const price = state.harvest.goodPrices[kind];
  if (a.wealth < price) return;
  for (const s of nearbyAgents(state, a.x, a.y, reach)) {
    if (s === a || (s.crafted[kind] ?? 0) < 1 || Math.hypot(s.x - a.x, s.y - a.y) > reach) continue;
    const paid = a.spend(price);
    a.daySpend -= paid;
    a.dayExemptLoss += paid;
    s.wealth += paid;
    s.crafted[kind]! -= 1;
    equip(a, kind);
    const st = state.harvest.stats;
    st.goodsSold[kind] = (st.goodsSold[kind] ?? 0) + 1;
    tally.goodSold[kind] = (tally.goodSold[kind] ?? 0) + 1;
    return;
  }
  tally.goodShort[kind] = (tally.goodShort[kind] ?? 0) + 1;
}

/** 時価：売り手が見つからなければ上がり、売れずに手元に残っていれば下がる */
function driftPrices(state: SimulationWorldState, tally: MarketTally): void {
  const hw = state.harvest;
  const held: Partial<Record<MaterialId, number>> = {};
  const goodsHeld: Partial<Record<CraftKind, number>> = {};
  for (const a of state.agents) {
    if (!isSocialBeing(a)) continue;
    for (const [m, v] of Object.entries(a.pouch) as [MaterialId, number][]) held[m] = (held[m] ?? 0) + v;
    for (const [k, v] of Object.entries(a.crafted) as [CraftKind, number][]) goodsHeld[k] = (goodsHeld[k] ?? 0) + v;
  }
  for (const [m, base] of Object.entries(BASE_MATERIAL_PRICE) as [MaterialId, number][]) {
    let p = hw.prices[m] ?? base;
    if ((tally.shortage[m] ?? 0) > 0) p *= 1 + PRICE_STEP;
    else if (!(tally.sold[m] ?? 0) && (held[m] ?? 0) > 0) p *= 1 - PRICE_STEP / 2;
    hw.prices[m] = clamp(p, base * PRICE_MIN, base * PRICE_MAX);
  }
  for (const [k, base] of Object.entries(BASE_GOOD_PRICE) as [Exclude<CraftKind, 'weapon' | 'tool'>, number][]) {
    let p = hw.goodPrices[k];
    if ((tally.goodShort[k] ?? 0) > 0) p *= 1 + PRICE_STEP;
    else if (!(tally.goodSold[k] ?? 0) && (goodsHeld[k] ?? 0) > 0) p *= 1 - PRICE_STEP / 2;
    hw.goodPrices[k] = clamp(p, base * PRICE_MIN, base * PRICE_MAX);
  }
}

function wearGear(state: SimulationWorldState, a: WorldAgent): void {
  if (a.hasArmor && hash01(a.id, state.tick, 41) < ARMOR_WEAR) a.hasArmor = false;
  if (a.hasShoes && hash01(a.id, state.tick, 43) < SHOES_WEAR) a.hasShoes = false;
  if (a.hasColdwear && hash01(a.id, state.tick, 47) < COLDWEAR_WEAR) a.hasColdwear = false;
}

/** 台帳のパッチが枯渇線を割った・戻った回数を数える（外から数えるだけ） */
function trackDepletion(state: SimulationWorldState): void {
  const hw = state.harvest;
  for (const sp of state.ecosystem.species) {
    const def = getSpeciesDefinition(sp.speciesId);
    const prev = hw.depletedPrev[sp.speciesId];
    const now = sp.patches.map((b) => isPatchDepleted(def, b));
    if (prev) {
      for (let i = 0; i < now.length; i++) {
        if (now[i] && !prev[i]) hw.stats.depleted[sp.speciesId] = (hw.stats.depleted[sp.speciesId] ?? 0) + 1;
        if (!now[i] && prev[i]) hw.stats.recovered[sp.speciesId] = (hw.stats.recovered[sp.speciesId] ?? 0) + 1;
      }
    }
    hw.depletedPrev[sp.speciesId] = now;
  }
}

/** 毎ティック呼ぶ。MacroTick の中ほどで、採取・薬・売り買い・開発・時価をまとめて進める */
export function processHarvesting(state: SimulationWorldState): void {
  if (state.tick % ECOLOGY_MACRO_TICK !== HARVEST_PHASE) return;
  trackDepletion(state);
  const reach = metersToNorm(state.scale, MARKET_REACH_M);
  const tally: MarketTally = { shortage: {}, sold: {}, goodShort: {}, goodSold: {} };
  const round = Math.floor(state.tick / ECOLOGY_MACRO_TICK);
  for (const a of state.agents) {
    if (!isSocialBeing(a) || a.energy <= 0) continue;
    useRemedies(state, a);
    wearGear(state, a);
    if (a.workCapacity <= 0) continue;
    const away = a.task?.kind === 'caravan' || (a.trip !== null && a.trip !== undefined && a.trip.phase !== 'stay');
    if (!away && a.energy >= TRIP_MIN_ENERGY && hash01(a.id, state.tick, 3) < tripUrge(state, a)) goHarvest(state, a);
    // 作る・買うは4回の見直しに1回（人ごとにずらす）
    if ((round + a.id) % 4 !== 0) continue;
    if (isCrafter(a)) craftAsMaker(state, a, reach, tally);
    craftForSelf(state, a);
    const want = wantedGood(state, a);
    if (want) buyGoodFromMaker(state, a, want, reach, tally);
  }
  driftPrices(state, tally);
}
