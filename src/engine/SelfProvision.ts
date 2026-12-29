/**
 * 自給（docs/self-provisioning-work-round-fix-spec-2026-12-14.md 1章）
 *
 * 職業は生活のすべてではない。本人と養う家族の食料が手元に足りなければ、職にかかわらず、
 * 知る場所・見た場所・家族から聞いた場所へ行き、その場所の帯域の野生の食料を自分の手で採る（狩る）。
 *  - 場所は本人の覚え（foodSpots）か、いま見える範囲で食料を獲っている人の仕事場か、伴侶・親の覚えだけ。
 *    どれもなければ住まいの近くを歩いて探す（世界の資源の一覧は使わない）。
 *  - 保証された配給ではない：移動にかかる時間、場所の帯域の枯渇（台帳）、潮（干潟は干いている時だけ採りやすい）、
 *    霧（山の帯域）、脅威（傷を負った・覚えている脅威が近い）、道具、技能、運べる重さで採れる量が変わり、失敗もある。
 *  - 買う・交換する・分けてもらうは、食事の時（PopulationCarryingCapacity・Trade.barterForFood）に起きる。
 *  - 食料を獲る職（漁・農・養殖・牧畜）の人は、仕事そのものが自給を含むので、ここでは出かけない（食料職は余りを生む働き方。
 *    自給分と売りに出せる余りは IndustrySupplyChainEngine で分けて数える）。
 * 海・山の民は人間と同じ細かさにしていない（種族の食料は NativeMetabolism のまま）。
 */

import { lifeBeats, perLifeBeat } from '../data/timeScale';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { harvestProduct } from '../models/EcosystemGrid';
import { SPECIES_FOOD_ITEM } from '../data/foodItems';
import { FOOD_UNIT_KG } from '../data/materials';
import { bandAt, nearestInLevels } from '../models/Geography';
import type { BandId } from '../data/biomes';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { infoDistance } from '../data/informationChannels';
import { metersToNorm, clampWorld } from '../data/worldScale';
import { TOOL_WORK_BONUS } from '../data/worldConstants';
import { clamp } from '../utils/math';
import { partsTaker } from './Harvesting';
import { nearbyAgents } from './InformationPropagation';
import { perceivesPerson } from './InterpreterSense';
import { noteKinRead } from './KinReadMeter';
import { personalDailyFoodNeed } from './PopulationCarryingCapacity';
import { carryCapKg, loadKg } from './space/Load';
import { skillLevel } from './Skills';
import { haulFromTrip, storeStep } from './PlaceStoring';
import { noteCausal } from './EmergenceMeter';
import { FOOD_JOBS } from './JobAssignment';
import { foodHeld } from './Trade';
import { TARGET_PUSH_STOP } from '../models/AgentMotion';

export interface FoodSpot {
  x: number;
  y: number;
  t: number;
  src: 'own' | 'seen' | 'rumor' | 'search';
  ok: number;
  fail: number;
}

export interface ProvisionTrip {
  start: number;
  x: number;
  y: number;
  src: FoodSpot['src'];
  /** 持ち帰りたい量（本人と養う家族の分） */
  target: number;
  got: number;
  /** 着いて採った（試みた）ティック */
  worked: number;
  /** 測定：出発時の距離（m）・着いたティック（着いていなければ -1）・この一歩が呼ばれた回数・帯域ごとの限り */
  startM?: number;
  arrived?: number;
  steps?: number;
}

/** 手元に本人と家族の何日分あれば出かけないか */
const HOLD_DAYS = 1;
/** これより食料値が高ければ、子が飢えていない限り出かけない */
const PROVISION_SATIETY = 65;
/** 1ティックに採れる手間（台帳のユニット。一人前・道具なし・技能なし） */
const GATHER_EFFORT = perLifeBeat(0.09);
/** 着いてから採り続けられるティック、道中を含めた一巡りの上限 */
const GATHER_TICKS = lifeBeats(10);
/** 採る1拍の体力の費え */
const GATHER_ENERGY = perLifeBeat(0.25);
export const TRIP_TICKS = FOOD_DAY_TICKS / 2;
/** 着いたとみなす距離（m） */
const ARRIVE_M = 80;
/** 出かける体力の下限 */
const MIN_ENERGY = 30;
/** 覚えている脅威を避ける距離（見える範囲の何倍か） */
const THREAT_AVOID = 1.5;

const c = (state: SimulationWorldState, key: string, n = 1): void => noteCausal(state, `self:${key}`, n);

/** 本人と養う家族の当面の食料が足りないか */
export function needsProvision(_state: SimulationWorldState, a: WorldAgent): boolean {
  if (a.species !== 'human' || a.workCapacity <= 0 || a.energy < MIN_ENERGY || a.spatial.trapped) return false;
  if (a.job && FOOD_JOBS.has(a.job) && a.job !== 'food_preserver') return false;
  if (a.satiety >= PROVISION_SATIETY && !a.childHungry) return false;
  return foodHeld(a) < (personalDailyFoodNeed(a) + a.familyNeed) * HOLD_DAYS;
}

function pickSpot(state: SimulationWorldState, a: WorldAgent): { x: number; y: number; src: FoodSpot['src'] } {
  // 1. 自分の覚え：うまくいった回数が多く、近い場所
  let best: FoodSpot | null = null;
  let bestScore = -Infinity;
  for (const s of a.foodSpots) {
    const score = s.ok - 2 * s.fail - Math.hypot(s.x - a.homeX, s.y - a.homeY) * 20;
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  }
  if (best && best.ok >= best.fail) return { x: best.x, y: best.y, src: best.src === 'search' ? 'own' : best.src };
  // 2. いま見える範囲で食料を獲っている人（漁・猟・畑で働いている人、自給で採っている人）の場所
  const r = infoDistance(state.scale, 'deedSee');
  let seen: WorldAgent | null = null;
  let sd = Infinity;
  for (const o of nearbyAgents(state, a.x, a.y, r)) {
    if (o === a || o.species !== 'human') continue;
    const d = Math.hypot(o.x - a.x, o.y - a.y);
    if (d > r || d >= sd) continue;
    const working = o.job !== null && FOOD_JOBS.has(o.job) && o.job !== 'food_preserver' && state.tick - o.atWorkTick <= 1;
    const gathering = o.provision !== null && Math.hypot(o.x - o.provision.x, o.y - o.provision.y) <= Math.max(metersToNorm(state.scale, ARRIVE_M), TARGET_PUSH_STOP);
    if (!working && !gathering) continue;
    seen = o;
    sd = d;
  }
  if (seen) return { x: seen.x, y: seen.y, src: 'seen' };
  // 3. 伴侶・親の覚え（家族から聞いた場所）。聞けるのは、いま本人が知覚している家族からだけ（遠くの家族の覚えは読まない）
  for (const id of [a.partnerId ?? -1, a.motherId, a.fatherId]) {
    if (id < 0) continue;
    const kin = state.agents.find((x) => x.id === id);
    if (!kin) continue;
    const perceived = perceivesPerson(state, a, kin);
    noteKinRead(state, 'SelfProvision.pickSpot:家族の覚えた採り場', perceived ? '知覚' : '読まなかった', !perceived && kin.foodSpots.some((x) => x.ok > x.fail));
    if (!perceived) continue;
    const s = kin.foodSpots.find((x) => x.ok > x.fail);
    if (s) return { x: s.x, y: s.y, src: 'rumor' };
  }
  // 4. 覚えがなければ、住まいの近くの浜（海側）を、日ごとにずらして歩いて探す
  const day = Math.floor(state.tick / FOOD_DAY_TICKS);
  const step = ((day + a.id) % 5) - 2;
  const sx = clampWorld(a.homeX + step * r * 1.2, 0.04);
  return { ...nearestInLevels(sx, a.homeY + 0.06, 0.3, 0.8), src: 'search' };
}

function rememberSpot(state: SimulationWorldState, a: WorldAgent, t: ProvisionTrip, ok: boolean): void {
  const near = metersToNorm(state.scale, 200);
  let s = a.foodSpots.find((x) => Math.hypot(x.x - t.x, x.y - t.y) <= near);
  if (!s) {
    if (!ok) return;
    s = { x: t.x, y: t.y, t: state.tick, src: t.src === 'search' ? 'own' : t.src, ok: 0, fail: 0 };
    a.foodSpots.push(s);
    if (a.foodSpots.length > 4) {
      let worst = 0;
      for (let i = 1; i < a.foodSpots.length; i++) if (a.foodSpots[i].ok - a.foodSpots[i].fail < a.foodSpots[worst].ok - a.foodSpots[worst].fail) worst = i;
      a.foodSpots.splice(worst, 1);
    }
  }
  s.t = state.tick;
  if (ok) s.ok++;
  else s.fail++;
  // 二度続けて空振った場所は忘れる（同じ失敗を繰り返さない）
  if (s.fail >= 2 && s.fail > s.ok) a.foodSpots.splice(a.foodSpots.indexOf(s), 1);
}

function endTrip(state: SimulationWorldState, a: WorldAgent, why: string): void {
  const t = a.provision!;
  a.provision = null;
  const ok = t.got > 1e-6;
  const ticks = Math.max(1, state.tick - t.start);
  c(state, ok ? '成功' : '失敗');
  c(state, `結末:${why}`);
  c(state, '時間', ticks);
  c(state, `場所の出どころ:${t.src}`);
  if (ok) c(state, '食料', t.got);
  // 当面の分を超えて採れた残りは、住まいへ運んで蓄える（PlaceStoring）
  if (ok) haulFromTrip(state, a, t.got, (personalDailyFoodNeed(a) + a.familyNeed) * HOLD_DAYS);
  // 試行ごとの分解（測定のみ）：結末ごとに、出発時の距離・着いたか・移動・採集・目標・得た量・一歩が呼ばれなかったティック
  const arrived = (t.arrived ?? -1) >= 0;
  const pre = `分解:${why}`;
  c(state, `${pre}:件`);
  c(state, `${pre}:出発時の距離m`, t.startM ?? 0);
  c(state, `${pre}:${arrived ? '着いた' : '着かなかった'}`);
  c(state, `${pre}:移動Tick`, arrived ? t.arrived! - t.start : ticks);
  c(state, `${pre}:採集Tick`, t.worked);
  c(state, `${pre}:目標量`, t.target);
  c(state, `${pre}:得た量`, t.got);
  c(state, `${pre}:一歩が呼ばれなかったTick`, Math.max(0, ticks - (t.steps ?? 0)));
  c(state, `${pre}:出どころ:${t.src}`);
  rememberSpot(state, a, t, ok);
}

/** 覚えている脅威が場所の近くにあるか（本人の覚えだけ） */
function threatNear(state: SimulationWorldState, a: WorldAgent, x: number, y: number): boolean {
  const m = a.knownMemories.threat;
  if (!m) return false;
  return Math.hypot(m.packet.x - x, m.packet.y - y) <= infoDistance(state.scale, 'deedSee') * THREAT_AVOID;
}

/** 持ち帰りたい量（一巡り。本人と養う家族の分） */
const tripTarget = (a: WorldAgent): number => (personalDailyFoodNeed(a) + a.familyNeed) * HOLD_DAYS * 1.5;

/**
 * 介入者の「採る」（PlayerActs）：行き先を選ばず、いまいる場所で自給の一巡りを始める。この後は民の自給と同じ provisionStep が、
 * 拍ごとの採れる量・枯渇・体力の費え・引き上げる条件（GATHER_TICKS・荷・傷・疲れ）を決める。始められなければ理由を返す
 */
export function provisionHere(state: SimulationWorldState, a: WorldAgent): ProvisionTrip | string {
  if (a.workCapacity <= 0 || a.spatial.trapped) return '閉じ込められていて採れない';
  if (a.energy < MIN_ENERGY) return '体力が足りず、採りに出られない';
  const now = a.provision;
  // 自分の判断で出ていた自給の途中なら、行き先だけをここに替えて続ける（採れた分は引き継ぐ）
  if (now && atSpot(state, a, now)) return now;
  a.provision = { start: state.tick, x: a.x, y: a.y, src: 'own', target: tripTarget(a), got: now?.got ?? 0, worked: 0, startM: 0, arrived: -1, steps: 0 };
  c(state, '試行');
  return a.provision;
}

/** 着いたとみなす距離の内か：80m と、目的地へ押す力の止まる距離の広いほう */
const atSpot = (state: SimulationWorldState, a: WorldAgent, t: ProvisionTrip): boolean => Math.hypot(a.x - t.x, a.y - t.y) <= Math.max(metersToNorm(state.scale, ARRIVE_M), TARGET_PUSH_STOP);

/**
 * 自給の一歩（HumanBehavior から呼ぶ）。出かけていれば行き先を返す。出かけないなら null
 */
export function provisionStep(state: SimulationWorldState, a: WorldAgent, tideLevel: number, mistLevel: number): { x: number; y: number } | null {
  let t = a.provision;
  if (!t) {
    // 運んでいる荷を置く・覚えている蓄えを取りに戻るのが、新しく採りに出るより先（PlaceStoring）
    const store = storeStep(state, a, () => (needsProvision(state, a) ? (personalDailyFoodNeed(a) + a.familyNeed) * HOLD_DAYS - foodHeld(a) : 0));
    if (store) return store;
    if (!needsProvision(state, a)) return null;
    const spot = pickSpot(state, a);
    if (threatNear(state, a, spot.x, spot.y)) {
      c(state, '見送り:覚えている脅威が近い');
      return null;
    }
    t = a.provision = { start: state.tick, x: spot.x, y: spot.y, src: spot.src, target: tripTarget(a), got: 0, worked: 0, startM: Math.hypot(a.x - spot.x, a.y - spot.y) * state.scale.sizeM, arrived: -1, steps: 0 };
    c(state, '試行');
    if (a.familyNeed > 0) c(state, '家族の分も採りに出た');
  }
  t.steps = (t.steps ?? 0) + 1;
  if (state.tick - t.start > TRIP_TICKS) {
    endTrip(state, a, '時間切れ');
    return null;
  }
  if (a.energy < MIN_ENERGY * 0.7) {
    endTrip(state, a, '疲れて引き返した');
    return null;
  }
  if (state.tick - Math.max(a.lastWoundTick, a.lastThreatHitTick) <= 2) {
    endTrip(state, a, '傷を負って引き返した');
    return null;
  }
  a.intent = t.src === 'search' ? '自給：住まいの近くで食べ物を探す' : '自給：知っている場所へ食べ物を採りに行く';
  // 着いたとみなす距離：80m と、目的地へ押す力の止まる距離（AgentInteraction.TARGET_PUSH_STOP）の広いほう。
  // 押す力が止まった所から先へは進まないので、80m だけでは着いた人が採れずに時間切れになっていた（配線の食い違い）
  const at = Math.max(metersToNorm(state.scale, ARRIVE_M), TARGET_PUSH_STOP);
  const d = Math.hypot(a.x - t.x, a.y - t.y);
  if (d > at) {
    if ((t.arrived ?? -1) >= 0) c(state, '移動:着いた後に到着範囲の外にいたTick');
    return { x: t.x, y: t.y };
  }
  if (d > metersToNorm(state.scale, ARRIVE_M)) c(state, '移動:80mの外だが押す力の止まる距離の内で採ったTick');
  // 着いた：その場所の帯域の野生の食料を、体・道具・技能・潮・霧に応じて採る（台帳の枯渇に従う）
  if ((t.arrived ?? -1) < 0) t.arrived = state.tick;
  t.worked++;
  const band = bandAt(t.x, t.y) as BandId;
  const tide = band === 4 || band === 5 ? clamp(1.3 - tideLevel, 0.3, 1.2) : 1;
  const mist = band <= 2 ? clamp(1 - 0.6 * mistLevel, 0.3, 1) : 1;
  const effort = GATHER_EFFORT * (0.55 + 0.6 * clamp(a.energy / 100, 0, 1)) * (a.hasTool ? TOOL_WORK_BONUS : 1) * (1 + skillLevel(a, 'fisher_hunter')) * tide * mist * a.workCapacity;
  // 運べる重さ：ほかに背負っている荷を除いた分だけ
  const free = Math.max(0, carryCapKg(a) - loadKg(state, a) - foodHeld(a) * FOOD_UNIT_KG.fish);
  const want = Math.min(effort, t.target - t.got, free / Math.max(1e-6, FOOD_UNIT_KG.fish));
  let got = 0;
  if (want > 1e-6) {
    const take = partsTaker(state, a, 'forage');
    got = harvestProduct(state.ecosystem, 'rawFood', want, (id, amount) => {
      a.larder.food[SPECIES_FOOD_ITEM[id] ?? 'greens'] += amount;
      take(id, amount);
    }, [band]);
  }
  t.got += got;
  // 採集の1ティックの限り（測定のみ）：潮・霧・運べる重さ・台帳の枯渇（求めた量の半分も採れない）
  if (tide < 1) c(state, '採集Tick:潮で減った');
  if (mist < 1) c(state, '採集Tick:霧で減った');
  if (want < Math.min(effort, t.target - t.got + got) - 1e-9) c(state, '採集Tick:運べる重さで減った');
  if (want > 1e-6 && got < want * 0.5) c(state, '採集Tick:枯渇（求めた量の半分未満）');
  a.energy = Math.max(0, a.energy - GATHER_ENERGY);
  if (t.got >= t.target - 1e-6) {
    endTrip(state, a, '持ち帰れる分を採った');
    return null;
  }
  if (want <= 1e-6) {
    endTrip(state, a, t.got > 0 ? '背負いきれない' : '運べない');
    return null;
  }
  if (t.worked >= GATHER_TICKS) {
    endTrip(state, a, t.got > 1e-6 ? '採れた分で引き上げた' : '何も採れなかった');
    return null;
  }
  return { x: t.x, y: t.y };
}
