/**
 * 運ぶこと（docs/necessities-commerce-spec-2026-12-11.md 3〜4章）
 *
 * 物の移動は人の行いで、時間と体力がかかり、届かない・売れない・傷むことがある。乱数は使わない。
 *  - 買い出し（fetch）：近くに売り手がいなくて食料を買えなかった人が、前に買えた場所（または家族や近くの人から聞いた場所）へ
 *    歩いて買いに行き、自分の蓄えに入れて持ち帰る。行った先に売り手がいなければ、その場所を忘れる
 *  - 運び売り（carry）：遠くから買いに来た人がいた売り手は、その人の住む所で食料が足りないと知る。
 *    余りが売れ残った売り手は、余りを持ってそこへ運び、しばらく留まって売る（買い手は近くの売り手から買う、いつもの売り買い）
 *  - 結晶化：運び売りの成功が重なった人は運ぶ担い手になり、売れ残りを待たずに運ぶ。住まいと行き先がどちらも領域なら、
 *    住人の余りを買い集めて隊商を率いる（関係値の協定は隊商の唯一の入口ではない）
 *  - 街道：同じ区画どうしを結ぶ道中が繰り返されると、足の街道として記録される。歩きやすさは街道の記録ではなく、
 *    通るたびに踏み固まり通らなければ戻る地面の状態で決まる（space/Ground）
 *  - 集まり場へ（market）：余りを抱えて売れ残った人は、傷む前に住まいの集まり場（領域の中心・近所の空き地・結晶化した市）へ
 *    持って行ってしばらく留まり、近くに売り手がいなくて買えなかった人も集まり場へ買いに行く。売り手と買い手が同じ場所で出会い、
 *    そこでの売り買いが繰り返されれば市が結晶化する（倉庫や市場の値段は置かない。持って行くのも買うのも本人）
 * 場所による偏り（食料は作り手のいる平野と浜に、塩と潮珀は海側に）が、そのまま運ぶ動機になる。
 * 荷には重さがある（space/Load）：持てる分だけ持って出て、持ちきれない残りは置いていき、重い荷ほど歩みが遅く疲れ、落としやすい。
 */

import { tellWantAround } from './JobDemand';
import { noteRound } from './WorkReturns';
import { isSocialBeing } from '../models/SpeciesSociety';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Territory } from '../models/TerritoryTypes';
import { FOOT_ROAD_TRIPS, type CarryTrip } from '../models/CommerceTypes';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { metersToNorm } from '../data/worldScale';
import { buyRawNear, buyToLarder, demandFresh, foodHeld, lastBuyFail, lastRawFail, lastRawSeller, sellable, sellableFar, tradeReach } from './Trade';
import { noteCausal } from './EmergenceMeter';
import { infoDistance } from '../data/informationChannels';
import type { RawKind } from '../models/CommerceTypes';
import { FOOD_JOBS } from './JobAssignment';
import { purchasedFoodShare } from './FoodMarket';
import { personalDailyFoodNeed } from './PopulationCarryingCapacity';
import { dispatchCaravan } from './SocietySystem';
import { addOrgRecord } from './OrganizationSystem';
import { carryExcluded, recordTrade } from './TradeLedger';
import { nearbyAgents } from './InformationPropagation';
import { noteKinRead } from './KinReadMeter';
import { gatherPlace, isAt } from './Venues';
import { jostleLoad, noteHaulDone } from './space/SpatialEvents';
import { remembers, settleSighting } from './space/Sight';
import { perceivesPerson } from './InterpreterSense';
import { bumpIndividual } from './IndividualMeter';
import { sawSellerAt, seenSource } from './space/SightChoices';
import { troddenAlong } from './space/Ground';
import { hillyKm } from './space/Terrain';
import { dragOf } from './space/SpatialMovement';
import { practise } from './Skills';
import { carryCapKg, fitLoad, foodUnitKg, loadCostMul, loadDrag, noteHaul, noteHeavyHaul } from './space/Load';

/** 手の空いた人が運ぶかどうかを考える間隔（id で位相をずらす） */
const REVIEW_TICKS = 5;
/** 買い出しで持ち帰る量（自分の1日分の何倍か） */
const FETCH_DAYS = 2;
/** 荷を減らすと決めた人が持つ割合 */
const LIGHT_SHARE = 0.6;
/** 覚えた場所を当てにする長さ（自分で買えた場所）・人から聞いて当てにする新しさ */
const MEMORY_TICKS = FOOD_DAY_TICKS * 3;
const HEARSAY_TICKS = FOOD_DAY_TICKS;
/** 空振りした人が、次に買い出しを考えるまでの間 */
const EMPTY_REST_TICKS = FOOD_DAY_TICKS * 2;
/** 買い出しの先で、作り手の獲れ高を待つ長さ */
const FETCH_WAIT = 18;
/** 聞き伝えが届く距離（m）：会話の距離 */
const HEAR_M = 150;
/** 着いたとみなす距離（m） */
const ARRIVE_M = 80;
/** 道中の体力の費え（1kmあたり、往き） */
const ENERGY_PER_KM = 4;
const MIN_ENERGY = 45;
/** 運び売りで留まる長さ・持って出る最小の余り（自分の1日分の何倍か）・成功とみなす売れた割合 */
const CARRY_STAY = 16;
const CARRY_MIN_DAYS = 1.5;
const CARRY_OK_SHARE = 0.4;
/** 担い手になる成功の回数 */
const CARRIER_SUCCESSES = 3;
/** 担い手が隊商を出す時に住人の余りから積む割合 */
const CARAVAN_SHARE = 0.5;
/** 道中の上限（これを越えたら引き返して終わる） */
const TRIP_TIMEOUT = 320;
/** 街道の区画（m）と、踏み固まりきった地面の上の体力の費え（足の街道になる回数は CommerceTypes） */
const ROAD_CELL_M = 500;

const ROAD_COST = 0.5;
/** 集まり場へ売り買いに行く範囲（m）・留まる長さ・次に出るまでの間 */
const MARKET_REACH_M = 2500;
const MARKET_STAY = 12;
const MARKET_REST = FOOD_DAY_TICKS;
/** 集まり場へ持って行く余り（自分の1日分の何倍以上か） */
const MARKET_MIN_DAYS = 0.75;

const m = (state: SimulationWorldState, meters: number): number => metersToNorm(state.scale, meters);
const toMeters = (state: SimulationWorldState, d: number): number => d / metersToNorm(state.scale, 1);
const isAdult = (a: WorldAgent): boolean => a.age / Math.max(1, a.maxAge) >= 0.2 && a.workCapacity > 0;
const fresh = (state: SimulationWorldState, p: { tick: number } | null): boolean => p !== null && state.tick - p.tick < MEMORY_TICKS;

export function processCarrying(state: SimulationWorldState): void {
  for (const a of state.agents) {
    if (a.trip) {
      stepTrip(state, a, a.trip);
      continue;
    }
    if ((a.id + state.tick) % REVIEW_TICKS !== 0) continue;
    if (a.task !== null || !isSocialBeing(a) || !isAdult(a)) continue;
    if (!tryFetch(state, a) && !trySupply(state, a) && !tryCarry(state, a)) tryMarket(state, a);
  }
}

/* ─────────────────────────── 街道 ─────────────────────────── */

function cellOf(state: SimulationWorldState, x: number, y: number): number {
  const c = m(state, ROAD_CELL_M);
  return Math.floor(y / c) * 1000 + Math.floor(x / c);
}

function footRoadKey(state: SimulationWorldState, ax: number, ay: number, bx: number, by: number): [number, number] {
  const p = -(cellOf(state, ax, ay) + 1);
  const q = -(cellOf(state, bx, by) + 1);
  return p < q ? [p, q] : [q, p];
}

/** 道中の体力の費え：登りがあるほど重く、道のりが踏み固まっているほど軽く、固まりきっていれば半分（空間の側の地面の状態。space/Ground） */
function tripCost(state: SimulationWorldState, a: WorldAgent, x: number, y: number, flat = false): number {
  const km = toMeters(state, Math.hypot(a.x - x, a.y - y)) / 1000;
  return (flat ? km : hillyKm(state, km, a.x, a.y, x, y)) * ENERGY_PER_KM * (1 - (1 - ROAD_COST) * troddenAlong(state, a.x, a.y, x, y));
}

function noteFootTrip(state: SimulationWorldState, t: CarryTrip): void {
  const [p, q] = footRoadKey(state, t.fromX, t.fromY, t.toX, t.toY);
  if (p === q) return;
  let road = state.roads.find((r) => r.aId === p && r.bId === q);
  if (!road) {
    road = { aId: p, bId: q, aName: '', bName: '', ax: t.fromX, ay: t.fromY, bx: t.toX, by: t.toY, trips: 0, cycle: state.cycleCount };
    state.roads.push(road);
  }
  road.cycle = state.cycleCount;
  road.trips++;
  if (road.trips > FOOT_ROAD_TRIPS) state.commerce.carry.roadTrips++;
  if (road.trips === FOOT_ROAD_TRIPS) {
    state.commerce.carry.footRoads++;
    state.societyStats.roadsBuilt++;
    addOrgRecord(state, 'society', '足の街道', `食料を運ぶ人々に繰り返し歩かれた道が踏み固められ、街道になりました。`, 'text-amber-200');
  }
}

/* ─────────────────────────── 買い出し ─────────────────────────── */

/** 買い出しの先：自分が前に買えた所、なければ自分が見た市・売る荷を運ぶ人・集落、なければ声の届く範囲（HEAR_M）にいる人（家族も同じ）から聞いた所。遠くの家族の覚えは読まない */
function sourceFor(state: SimulationWorldState, a: WorldAgent): WorldAgent['foodSource'] {
  if (fresh(state, a.foodSource)) return a.foodSource;
  const seen = seenSource(state, a, tradeReach(state) * 0.6);
  if (seen) {
    a.foodSource = { x: seen.x, y: seen.y, tick: state.tick, seen };
    return a.foodSource;
  }
  const kin = [a.partnerId ?? -1, a.motherId, a.fatherId];
  const hear = m(state, HEAR_M);
  let heard: WorldAgent | null = null;
  for (const o of state.agents) {
    if (o === a || o.foodSource === null || state.tick - o.foodSource.tick >= HEARSAY_TICKS) continue;
    // 聞き伝えは、その人が自分で買えた新しい場所だけ（又聞きは伝わらない）
    if (o.foodSource.heard || o.foodSource.seen) continue;
    const inHear = Math.abs(o.x - a.x) <= hear && Math.abs(o.y - a.y) <= hear && Math.hypot(o.x - a.x, o.y - a.y) <= hear;
    // 家族でも、声の届く範囲の外にいれば聞けない（測定のみ：家族の覚えを読んだか・旧なら距離を問わず読んでいたか）
    if (kin.includes(o.id)) noteKinRead(state, 'Carrying.sourceFor:家族からの聞き伝え', inHear ? '知覚' : '読まなかった', !inHear);
    if (inHear) {
      if (!heard || o.foodSource!.tick > heard.foodSource!.tick || (o.foodSource!.tick === heard.foodSource!.tick && o.id < heard.id)) heard = o;
    }
  }
  if (!heard) return null;
  state.commerce.carry.sourceHeard++;
  a.foodSource = { ...heard.foodSource!, heard: true };
  return a.foodSource;
}

function tryFetch(state: SimulationWorldState, a: WorldAgent): boolean {
  if (purchasedFoodShare(state, a) <= 0) return false;
  if (state.tick - a.noSellerTick >= FOOD_DAY_TICKS || state.tick < a.fetchRestUntil) return false;
  const need = personalDailyFoodNeed(a);
  if (foodHeld(a) >= need || a.wealth < a.priceSeen.food * 0.5) return false;
  const src = sourceFor(state, a);
  if (!src) return false;
  // 近くの売り手が尽きたのなら、そこを当てにしない
  if (Math.hypot(src.x - a.x, src.y - a.y) <= tradeReach(state) * 0.6) {
    a.foodSource = null;
    return false;
  }
  const cost = tripCost(state, a, src.x, src.y);
  if (a.energy < MIN_ENERGY + cost) return false;
  if (src.seen) state.space.sight.stats.fetchBySight++;
  start(state, a, 'fetch', src.x, src.y, cost, 0, '近くで買えず、遠くの売り手のもとへ食料を買いに行く');
  return true;
}

/* ─────────────────────────── 原料の買い付け ─────────────────────────── */

/** 原料1単位の重さ（kg。仮） */
const RAW_UNIT_KG: Record<RawKind, number> = { materials: 4, rawShiohaku: 2, mistMoss: 0.5, herbs: 0.3, reeds: 1.5 };
/** 買い付けの望みを諦めるまで（4生活日） */
const SUPPLY_GIVE_UP = FOOD_DAY_TICKS * 4;
/** 相手が見つからない・買えなかった時に、次に試すまで（半生活日） */
const SUPPLY_RETRY = FOOD_DAY_TICKS / 2;
/** 着いた先で買える近さ（m） */
const SUPPLY_BUY_M = 120;
/** 着いた先に留まる間 */
const SUPPLY_STAY = 6;
/** 供給者の覚えの数と、覚えの持つ間 */
const SUPPLIER_SLOTS = 6;
const SUPPLIER_TICKS = FOOD_DAY_TICKS * 10;

/**
 * 原料が足りずに仕事の止まった作り手が、原料を持つ人のもとへ買いに行く（docs/human-emergence-stage1-fix-spec-2026-12-14.md 2章）。
 * 行き先は、前に買えた供給者の覚えか、いま目に入る、その原料を採る仕事の人（職は見える）。遠くの持ち主から即時には買えない
 */
function trySupply(state: SimulationWorldState, a: WorldAgent): boolean {
  const want = a.supplyWant;
  if (!want) return false;
  if (state.tick - want.since > SUPPLY_GIVE_UP) {
    noteCausal(state, `supply:${want.kind}:諦めた`);
    a.supplyWant = null;
    return false;
  }
  if (state.tick < (want.retry ?? 0)) return false;
  // 覚えている供給者（古い覚えは捨てる）
  a.suppliers = a.suppliers.filter((s) => state.tick - s.t < SUPPLIER_TICKS);
  let target: { x: number; y: number; id: number; via: 'memory' | 'sight' } | null = null;
  for (const s of a.suppliers) {
    if (s.kind !== want.kind) continue;
    if (!target || Math.hypot(s.x - a.x, s.y - a.y) < Math.hypot(target.x - a.x, target.y - a.y)) target = { x: s.x, y: s.y, id: s.id, via: 'memory' };
  }
  if (!target) {
    // 本人がいま知覚している人のうち、売る荷を運んでいる姿を見た覚え（見えたものの記憶 spatial.seen の人の様子 load）のある人。
    // 相手の職の名（JOB_PRODUCT の表）では選ばない。何の荷を持っているかは、着いて尋ねて分かる（2026-12-20 その12 A-個体 15）
    const r = infoDistance(state.scale, 'deedSee') * 3;
    let best: WorldAgent | null = null;
    let bd = Infinity;
    for (const o of nearbyAgents(state, a.x, a.y, r)) {
      if (o === a || !isSocialBeing(o)) continue;
      const d = Math.hypot(o.x - a.x, o.y - a.y);
      if (d > r || d >= bd) continue;
      const t = a.spatial.seen.get(o.id);
      if (!t || t.kind !== 'person' || !t.load || !remembers(state, t)) continue;
      if (!perceivesPerson(state, a, o)) continue;
      best = o;
      bd = d;
    }
    bumpIndividual(state, best ? '15 原料の買い先:知覚している、荷を運ぶ姿を見た人のもとへ' : '15 原料の買い先:知覚している、荷を運ぶ姿を見た人がいない');
    if (best) target = { x: best.x, y: best.y, id: best.id, via: 'sight' };
  }
  if (!target) {
    noteCausal(state, `supply:${want.kind}:不在（知る持ち主なし）`);
    want.retry = state.tick + SUPPLY_RETRY;
    return false;
  }
  const cost = tripCost(state, a, target.x, target.y);
  if (a.energy < MIN_ENERGY + cost) return false;
  noteCausal(state, `supply:${want.kind}:出発:${target.via === 'memory' ? '覚えた供給者' : '見えた作り手'}`);
  start(state, a, 'supply', target.x, target.y, cost, 0, `原料（${want.kind}）を買いに、持っていそうな人のもとへ行く`);
  if (a.trip) {
    a.trip.rawKind = want.kind;
    a.trip.supplierId = target.id;
    a.trip.unitKg = RAW_UNIT_KG[want.kind];
  }
  return true;
}

/** 買い付けの先で：近くの持ち主と売り買いする（既存の交渉・値段の覚え。Trade.buyRawNear） */
function supplyStay(state: SimulationWorldState, a: WorldAgent, t: CarryTrip): void {
  const kind = t.rawKind;
  const want = a.supplyWant;
  if (!kind || !want || want.kind !== kind) {
    back(a, t);
    return;
  }
  if (state.tick < t.stayUntil && (state.tick + a.id) % 2 !== 0) return;
  const unitKg = RAW_UNIT_KG[kind];
  const qty = fitLoad(state, a, 'supply', want.qty, unitKg);
  const got = qty > 0 ? buyRawNear(state, a, kind, qty, 1, m(state, SUPPLY_BUY_M)) : 0;
  if (got > 0) {
    noteCausal(state, `supply:${kind}:接触`);
    noteCausal(state, `supply:${kind}:成功`);
    t.carried = got;
    t.unitKg = unitKg;
    t.loadRatio = noteHaul(state, a, 'supply', got * unitKg);
    const s = lastRawSeller;
    if (s) {
      a.suppliers = a.suppliers.filter((x) => x.id !== s.id || x.kind !== kind);
      a.suppliers.unshift({ id: s.id, kind, x: s.x, y: s.y, t: state.tick });
      if (a.suppliers.length > SUPPLIER_SLOTS) a.suppliers.length = SUPPLIER_SLOTS;
    }
    // 足りた分だけ望みを減らす。働ける量が手に入れば仕事を再開する
    want.qty -= got;
    if (want.qty <= 1e-6 || got >= qty * 0.5) a.supplyWant = null;
    a.workWaitUntil = -1;
    back(a, t);
    return;
  }
  if (state.tick < t.stayUntil) return;
  const why = qty <= 0 ? 'cannotCarry' : lastRawFail ?? 'other';
  const label: Record<string, string> = { noOne: '不在', soldOut: '売り切れ', language: '言葉が通じず（仲介なし）', price: '値が折り合わず', money: '払えない', cannotCarry: '持てない', other: 'その他' };
  if (why !== 'noOne') {
    noteCausal(state, `supply:${kind}:接触`);
    // 着いた先で買えなかった：そこに居た人へ欲しい原料と量を尋ねる（JobDemand.tellWant。持てない時は尋ねない）
    if (why !== 'cannotCarry') tellWantAround(state, a, kind, want.qty, '買い付け', m(state, SUPPLY_BUY_M));
  }
  noteCausal(state, `supply:${kind}:${label[why] ?? why}`);
  // 行ってもいなかった・売り切れた供給者の覚えは捨てる
  if (why === 'noOne' || why === 'soldOut') a.suppliers = a.suppliers.filter((x) => x.id !== t.supplierId || x.kind !== kind);
  want.retry = state.tick + SUPPLY_RETRY;
  back(a, t);
}

/* ─────────────────────────── 運び売り ─────────────────────────── */

function territoryAt(state: SimulationWorldState, x: number, y: number): Territory | undefined {
  return state.territories.find((t) => t.ruinTick === null && Math.hypot(t.x - x, t.y - y) <= t.radius);
}

/** 担い手の行き先：足りないと知った所、なければ売り買いの覚えのいちばん多い、よその領域の集まり場 */
function carrierTarget(state: SimulationWorldState, a: WorldAgent): { x: number; y: number } | null {
  if (demandFresh(state, a) && a.demandAt) return a.demandAt;
  if (!a.carrier) return null;
  let best: { x: number; y: number } | null = null;
  let bestOk = 0;
  for (const e of a.ledger) {
    if (e.key < 0 || e.key === a.territoryId || e.ok <= bestOk) continue;
    const t = state.territories.find((x) => x.id === e.key && x.ruinTick === null);
    if (!t) continue;
    best = { x: t.x, y: t.y };
    bestOk = e.ok;
  }
  return best;
}

function tryCarry(state: SimulationWorldState, a: WorldAgent): boolean {
  const d = carrierTarget(state, a);
  if (!d) return false;
  if (Math.hypot(d.x - a.x, d.y - a.y) <= tradeReach(state) * 0.6) return false;
  const unsold = state.tick - a.lastSoldTick >= FOOD_DAY_TICKS;
  // 売り置きが溜まった作り手は、地元で売れていても運びに出る
  const stocked = a.setAside >= CARRY_MIN_DAYS * personalDailyFoodNeed(a);
  if (!unsold && !stocked && !a.carrier) return false;
  // 担い手は、住まいと行き先がどちらも領域なら住人の余りを買い集めて隊商を率いる
  if (a.carrier) {
    const from = territoryAt(state, a.homeX, a.homeY);
    const to = territoryAt(state, d.x, d.y);
    const cs = state.commerce.carry;
    if (!from || !to || from === to || !from.memberIds.includes(a.id)) cs.caravanNoEnds++;
    else if (a.energy >= MIN_ENERGY) {
      const byId = new Map(state.agents.map((x) => [x.id, x]));
      if (dispatchCaravan(state, from, to, CARAVAN_SHARE, byId, a) > 0) {
        cs.patternCaravans++;
        return true;
      }
      cs.caravanNoCargo++;
    }
  }
  // 荷を減らすと決めた人は、持つ量を控える
  const want = sellableFar(a) * (a.spatial.lightUntil > state.tick ? LIGHT_SHARE : 1);
  const min = CARRY_MIN_DAYS * personalDailyFoodNeed(a);
  if (want < min) return false;
  // 持てる分だけ持って出る（持ちきれない残りは置いていき、次の道中で運ぶ）
  const unitKg = foodUnitKg(a);
  const stock = fitLoad(state, a, 'carry', want, unitKg, min);
  if (stock <= 0) return false;
  const cost = loadedCost(state, a, d.x, d.y, stock * unitKg);
  if (a.energy < MIN_ENERGY + cost) return false;
  start(state, a, 'carry', d.x, d.y, cost, stock, '余った食料を、足りない所へ運んで売りに行く', unitKg);
  return true;
}

/* ─────────────────────────── 集まり場へ ─────────────────────────── */

function tryMarket(state: SimulationWorldState, a: WorldAgent): boolean {
  if (state.tick < a.marketRestUntil) return false;
  const p = gatherPlace(state, a);
  if (isAt(state, a, p) || Math.hypot(p.x - a.x, p.y - a.y) > m(state, MARKET_REACH_M)) return false;
  const need = personalDailyFoodNeed(a);
  const stock = sellable(a, 'food');
  // 売り手：余りがあり、今日は近くで売れていない（傷む前に人の集まる所へ持って行く）
  const seller = stock >= MARKET_MIN_DAYS * need && state.tick - a.lastSoldTick >= FOOD_DAY_TICKS / 2;
  // 買い手：近くに売り手がいなくて買えず、蓄えが1日分に満たず、払える
  const buyer =
    !seller &&
    purchasedFoodShare(state, a) > 0 &&
    state.tick - a.noSellerTick < FOOD_DAY_TICKS &&
    foodHeld(a) < need &&
    a.wealth >= a.priceSeen.food * 0.5;
  if (!seller && !buyer) return false;
  // 買い手は、余りを持って集まり場へ向かった（向かっている）売り手を見聞きした時だけ行く（無駄足を減らす）
  const saw = buyer && sawSellerAt(state, a, p);
  if (buyer && !saw && !state.agents.some((o) => o.trip?.kind === 'market' && o.trip.carried > 0 && Math.hypot(o.trip.toX - p.x, o.trip.toY - p.y) <= m(state, ARRIVE_M))) {
    return false;
  }
  const unitKg = foodUnitKg(a);
  const carried = seller ? fitLoad(state, a, 'market', stock, unitKg, MARKET_MIN_DAYS * need) : 0;
  if (seller && carried <= 0) return false;
  const cost = loadedCost(state, a, p.x, p.y, carried * unitKg);
  if (a.energy < MIN_ENERGY + cost) return false;
  a.marketRestUntil = state.tick + MARKET_REST;
  if (saw) state.space.sight.stats.marketBySight++;
  if (seller) state.commerce.carry.marketSellerTrips++;
  else state.commerce.carry.marketBuyerTrips++;
  start(state, a, 'market', p.x, p.y, cost, carried, seller ? '余った食料を、傷む前に集まり場へ持って行って売る' : '近くで買えず、集まり場へ食料を買いに行く', unitKg);
  return true;
}

/* ─────────────────────────── 道中 ─────────────────────────── */

/** 荷を持って出る時の体力の費え：道のりの費えが荷の重さで増える（増えた分は外から数える） */
function loadedCost(state: SimulationWorldState, a: WorldAgent, x: number, y: number, kg: number): number {
  const base = tripCost(state, a, x, y);
  if (kg <= 0) return base;
  return base * loadCostMul(kg / Math.max(1, carryCapKg(a)));
}

function start(state: SimulationWorldState, a: WorldAgent, kind: CarryTrip['kind'], x: number, y: number, cost: number, carried: number, intent: string, unitKg?: number): void {
  const cs = state.commerce.carry;
  a.energy -= cost;
  cs.tripEnergy += cost;
  const hills = state.space.terrain.stats;
  hills.trips++;
  hills.tripCost += cost;
  hills.tripFlat += tripCost(state, a, x, y, true);
  cs.tripMeters += toMeters(state, Math.hypot(a.x - x, a.y - y)) * 2;
  if (kind === 'fetch') cs.fetchTrips++;
  else if (kind === 'carry') cs.carryTrips++;
  const src = a.foodSource;
  const basis = kind !== 'fetch' ? undefined : src?.seen ? 'seen' : src?.heard ? 'heard' : 'own';
  a.trip = { kind, phase: 'go', fromX: a.x, fromY: a.y, toX: x, toY: y, startTick: state.tick, stayUntil: 0, carried, coinStart: a.wealth, basis, unitKg: unitKg ?? foodUnitKg(a) };
  if (carried > 0) {
    const kg = carried * a.trip.unitKg!;
    a.trip.loadRatio = noteHaul(state, a, kind, kg);
    state.space.load.loadTripEnergy += cost - tripCost(state, a, x, y);
  }
  a.task = { kind, refId: -1, x, y, until: state.tick + TRIP_TIMEOUT, intent };
}

function finish(state: SimulationWorldState, a: WorldAgent, t: CarryTrip, done: boolean): void {
  a.trip = null;
  if (a.task?.kind === t.kind) a.task = null;
  // 運び売りの一巡り：着いて売れたか、かかったティック（代金は売れた時に運ぶ技能の稼ぎとして入っている。WorkReturns）
  if (t.kind === 'carry') noteRound(state, a, 'carry', { ok: done, ticks: state.tick - t.startTick, miss: done && a.wealth <= t.coinStart, route: 'carry' });
  if (!done) {
    state.commerce.carry.tripsAbandoned++;
    if (t.kind === 'fetch' && t.phase === 'go') state.commerce.carry.fetchUnreached++;
    return;
  }
  noteFootTrip(state, t);
  noteHaulDone(state, a, t.carried);
  // 重い荷を運んだ道のりは「重かった」覚えになり、同じ先への道のりが重なると住まいを近くへ移す（space/Load）
  if (t.loadRatio !== undefined) noteHeavyHaul(state, a, t.loadRatio, t.toX, t.toY);
}

function stepTrip(state: SimulationWorldState, a: WorldAgent, t: CarryTrip): void {
  const cs = state.commerce.carry;
  if (state.tick - t.startTick > TRIP_TIMEOUT || a.energy <= 0) {
    finish(state, a, t, false);
    return;
  }
  // 務めが他のもの（市・祭り・隊商など）に変わっていれば、道中はそこで終わる
  if (a.task?.kind !== t.kind) {
    finish(state, a, t, false);
    return;
  }
  const arrive = m(state, ARRIVE_M);
  // 道中で風に煽られ、迷い、足元が重いと荷を落とす（engine/space/SpatialEvents）
  if (t.phase !== 'stay' && t.carried > 0) t.carried = Math.max(0, t.carried - jostleLoad(state, a, t.carried, dragOf(state, a) * loadDrag(state, a)));
  if (t.phase === 'go') {
    if (Math.hypot(a.x - t.toX, a.y - t.toY) > arrive) return;
    if (t.kind === 'market') {
      t.phase = 'stay';
      t.stayUntil = state.tick + MARKET_STAY;
      return;
    }
    if (t.kind === 'supply') {
      t.phase = 'stay';
      t.stayUntil = state.tick + SUPPLY_STAY;
      return;
    }
    if (t.kind === 'fetch') {
      // 着いたら、作り手の獲れ高が出るまで少し待って買う（FETCH_WAIT の間、3ティックごとに当たる）
      t.phase = 'stay';
      t.stayUntil = state.tick + FETCH_WAIT;
      return;
    }
    // 着いた先の地元の売り手が、よそ者の売り手を締め出すことがある（妨害。TradeLedger）
    const r = tradeReach(state);
    const locals = nearbyAgents(state, a.x, a.y, r).filter((o) => o !== a && isSocialBeing(o) && Math.hypot(o.x - a.x, o.y - a.y) <= r && sellable(o, 'food') >= 0.25);
    if (carryExcluded(state, a, locals, t.carried)) {
      cs.carryFail++;
      cs.carryExcluded++;
      a.demandAt = null;
      back(a, t);
      return;
    }
    // 着いた先では、売り置きも含めて売る
    a.setAside = 0;
    t.phase = 'stay';
    t.stayUntil = state.tick + CARRY_STAY;
    return;
  }
  if (t.phase === 'stay' && t.kind === 'supply') {
    supplyStay(state, a, t);
    return;
  }
  if (t.phase === 'stay' && t.kind === 'fetch') {
    if (state.tick < t.stayUntil && (state.tick + a.id) % 3 !== 0) return;
    const seen = a.foodSource?.seen;
    // 持ち帰れる分だけ買う（持ちきれない分は買わない）
    const unitKg = foodUnitKg(a);
    const want = fitLoad(state, a, 'fetch', FETCH_DAYS * (a.spatial.lightUntil > state.tick ? LIGHT_SHARE : 1) * personalDailyFoodNeed(a), unitKg);
    const got = want > 0 ? buyToLarder(state, a, want, true) : 0;
    if (got > 0) {
      t.unitKg = unitKg;
      t.loadRatio = noteHaul(state, a, 'fetch', got * unitKg);
    }
    if (got <= 0 && state.tick < t.stayUntil) return;
    if (seen) {
      // 見えたものを当てに来た：ぼんやり見えただけなら、見誤りだったかがここで分かる
      if (seen.unsure) settleSighting(state, a, seen.wrong);
      if (got > 0) state.space.sight.stats.fetchBySightOk++;
      else a.spatial.seen.delete(seen.key);
    }
    if (got > 0) {
      cs.fetchOk++;
      cs.fetchFood += got;
    } else {
      cs.fetchEmpty++;
      const why = lastBuyFail;
      if (why === 'noOne') cs.fetchNoOne++;
      else if (why === 'noSurplus') cs.fetchNoSurplus++;
      else if (why === 'language') cs.fetchLanguage++;
      else if (why === 'blocked') cs.fetchBlocked++;
      else if (why === 'money') cs.fetchMoney++;
      else cs.fetchOther++;
      // 買えずに帰る人は、居合わせた作り手に自分の住む所の飢えを伝える（作り手は売り置きを始める）
      tellProducers(state, a);
      a.foodSource = null;
      a.fetchRestUntil = state.tick + EMPTY_REST_TICKS;
    }
    t.carried = got;
    back(a, t);
    return;
  }
  if (t.phase === 'stay' && t.kind === 'market') {
    if (t.carried > 0) {
      // 売り手：売り切れるか、留まる間が尽きるまで居る（買い手は集まり場で、いつもの売り買いで買う）
      const left = sellable(a, 'food');
      if (state.tick < t.stayUntil && left >= 0.25) return;
      const sold = Math.max(0, t.carried - left);
      cs.marketSold += sold;
      // 持って行った余りが売れれば、運ぶことの成功に数える（重なれば運ぶ担い手になる）
      if (sold >= t.carried * CARRY_OK_SHARE && a.wealth > t.coinStart) noteCarrySuccess(state, a);
      // 帰りは売れ残りだけを背負う
      t.carried = Math.max(0, t.carried - sold);
    } else {
      // 買い手：集まり場に来ている売り手から、買えるまで留まる（3ティックごとに当たる）
      if (state.tick < t.stayUntil && (state.tick + a.id) % 3 !== 0) return;
      const unitKg = foodUnitKg(a);
      const want = fitLoad(state, a, 'market', FETCH_DAYS * personalDailyFoodNeed(a), unitKg);
      const got = want > 0 ? buyToLarder(state, a, want) : 0;
      if (got > 0) {
        cs.fetchFood += got;
        t.carried = got;
        t.unitKg = unitKg;
        t.loadRatio = noteHaul(state, a, 'market', got * unitKg);
      } else if (state.tick < t.stayUntil) return;
    }
    back(a, t);
    return;
  }
  if (t.phase === 'stay') {
    const left = sellable(a, 'food');
    if (state.tick < t.stayUntil && left >= 0.25) return;
    const sold = Math.max(0, t.carried - left);
    const ok = sold >= t.carried * CARRY_OK_SHARE && a.wealth > t.coinStart;
    if (ok) {
      cs.carryOk++;
      cs.carrySold += sold;
      // 売れた先は覚えておく：また売り置きを始め、同じ道をもう一度運ぶ（成功の型が重なる）
      a.demandAt = { x: t.toX, y: t.toY, tick: state.tick };
      cs.routeKept++;
      noteRouteSuccess(state, a, t);
      noteCarrySuccess(state, a);
    } else {
      cs.carryFail++;
      a.demandAt = null;
      // 売れなかったのはふつうの競争の負け（需要が足りない）。妨害には数えない
      recordTrade(state, a, null, 'competition', 'food', 0, 'demand');
    }
    t.carried = Math.max(0, t.carried - sold);
    back(a, t);
    return;
  }
  if (Math.hypot(a.x - t.fromX, a.y - t.fromY) <= arrive) finish(state, a, t, true);
}

/** 買い出しの先で、近くの食料の作り手に、遠くの住まいで食料が足りないことを伝える */
function tellProducers(state: SimulationWorldState, a: WorldAgent): void {
  const r = tradeReach(state);
  for (const o of nearbyAgents(state, a.x, a.y, r)) {
    if (o === a || !isSocialBeing(o) || !o.job || !FOOD_JOBS.has(o.job) || o.job === 'food_preserver') continue;
    if (Math.hypot(o.x - a.x, o.y - a.y) > r || Math.hypot(o.homeX - a.homeX, o.homeY - a.homeY) <= r * 0.6) continue;
    o.demandAt = { x: a.homeX, y: a.homeY, tick: state.tick };
    state.commerce.carry.demandTold++;
  }
}

/**
 * 道に積み重なった成功：人の一生は運びを何度も重ねるには短いので、同じ道（住まいと行き先の区画の組）で
 * 誰かが運んで売れた回数を道に残す。型のできた道で売れた人は、自分の成功が少なくても運ぶことを生業にし始める
 */
function noteRouteSuccess(state: SimulationWorldState, a: WorldAgent, t: CarryTrip): void {
  const [p, q] = footRoadKey(state, t.fromX, t.fromY, t.toX, t.toY);
  const key = `${p}:${q}`;
  const routes = state.commerce.routeOk;
  const n = (routes[key] ?? 0) + 1;
  routes[key] = n;
  const cs = state.commerce.carry;
  cs.bestRouteOk = Math.max(cs.bestRouteOk, n);
  if (a.carrier || n < CARRIER_SUCCESSES) return;
  a.carrier = true;
  cs.carriersBorn++;
  cs.carriersFromRoute++;
  addOrgRecord(state, 'society', '運ぶ担い手', `同じ道で余った食料を運んで売ることが${n}度成った。その道を歩いた者が、運ぶことを生業にし始めました。`);
}

/** 運んで売る成功が重なると、運ぶことを生業にし始める */
function noteCarrySuccess(state: SimulationWorldState, a: WorldAgent): void {
  a.carrySuccess++;
  practise(state, a, 'carry');
  state.commerce.carry.bestCarrySuccess = Math.max(state.commerce.carry.bestCarrySuccess, a.carrySuccess);
  if (a.carrier || a.carrySuccess < CARRIER_SUCCESSES) return;
  a.carrier = true;
  state.commerce.carry.carriersBorn++;
  addOrgRecord(state, 'society', '運ぶ担い手', `余った食料を人の集まる所や足りない所へ運んで売ることを${a.carrySuccess}度成し遂げた者が、運ぶことを生業にし始めました。`);
}

function back(a: WorldAgent, t: CarryTrip): void {
  t.phase = 'back';
  if (a.task) {
    a.task.x = t.fromX;
    a.task.y = t.fromY;
    a.task.intent =
      t.kind === 'fetch' ? '買った食料を持って家へ帰る' : t.kind === 'market' ? '集まり場から家へ帰る' : t.kind === 'supply' ? (t.carried > 0 ? '買った原料を持って家へ帰る' : '原料を買えずに家へ帰る') : '運び売りから家へ帰る';
  }
}
