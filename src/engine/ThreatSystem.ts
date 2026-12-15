/**
 * 自然の脅威：人里に来る生物（企画書 v2.2 2.3 ／ バイオーム仕様 docs/ecosystem-biome-threats-spec-2026-12-10.md）
 *
 * 動機は思考偏差 W ではなく、飢え（本来の獲物＝②の台帳の減少）・匂い（倉庫の食料）・接近・潮と霧といった単純な仕組みで決まる。
 *  - ③ 霧狼・塩食いウツボ・鋏鮫：野で②を食べて暮らす個体（WildPredators の名簿）が、飢えるほど人里へ来る（飢餓スイッチ）。
 *    霧狼は霧の濃い時に霧樹林から平野へ、ウツボと鋏鮫は満ち潮に乗って浅瀬へ。満たされるか居座りの上限で棲み家へ帰る
 *  - ④ 特異点獣（岩喰いの巨獣・深淵の海竜）：昇格した個体が、繁栄（人の多さと倉庫の蓄え）に呼応して棲み家から来る
 *  - ② 二息ガニ：坩堝の台帳が満ちていて、倉庫の匂いが強いほど、引き潮に大群で上陸して食料をかすめ取る（資源競合）
 *  - 記憶クラゲ（認知の逆流連鎖）：満ち潮に乗って、浜近くの人の w4 の過剰とノイズに引き寄せられて漂着し、触れた人の
 *    体力を削り、思考を濁らせ、w4 を少し奪う。潮が引くと沖へ流される
 * 人間が5人未満のときは出現が0.3倍（捕食者・収奪者は獲物と食料のあるところに集まる）。
 *
 * 人間の応じ方：
 *  - 傭兵・武具を持つ者は脅威に向かって行き、近くで戦う（闘う力・武具・傭兵で与える傷が増える）
 *  - それ以外の人間は、近くの脅威から逃げる
 *  - 脅威を仕留めると肉を倉庫へ持ち帰る
 * 脅威から受ける傷は紛争の消耗として闘う力で割って受ける。
 */

import { ARMOR_DAMAGE_FACTOR, gainThreatParts } from './Harvesting';
import { shelterDamageFactor } from './Exposure';
import { isHunter } from './SocietySystem';
import type { SimulationWorldState } from '../models/WorldState';
import type { InformationPacket } from '../models/InformationTypes';
import { appendWorldLog } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { SeededRandom } from '../utils/prng';
import type { EcoSpeciesId } from '../data/ecologyAndIndustries';
import { ECOLOGY_MACRO_TICK } from '../data/ecologyAndIndustries';
import { getSpeciesDefinition, addFood, rawFoodTotal, preservedFoodTotal, takeFood } from '../models/EcosystemGrid';
import { noteKidShift } from './ChildMoveMeter';
import { noteThreatShift } from './ThreatShiftMeter';
import {
  CRAB_GRAB_PER_TICK,
  DENSITY_BRAKE,
  DENSITY_BRAKE_HUMANS,
  MAX_THREATS,
  THREAT_DEFINITIONS,
  isApexKind,
  isPredatorKind,
  PREDATOR_PREY,
  RETREAT_HP,
  type PredatorKind,
  type ThreatDefinition,
  type ThreatKind,
} from '../data/threats';
import { bandAt } from '../data/biomes';
import {
  availableIndividuals,
  meanHunger,
  noteHumanHarm,
  returnToWild,
  slainInVillage,
} from './WildPredators';
import { clamp } from '../utils/math';
import { scaleCount } from '../data/worldScale';
import { warnedOfThreatNear } from './InformationPropagation';
import { reportDeed } from './Renown';
import { depositThreatRemains } from './DecomposerEngine';
import type { WildIndividual } from './WildPredators';
import type { PlacePacket } from '../models/SpaceTypes';
import { denPlace, noteDenAttack } from './space/ThreatDens';
import { isSocialBeing } from '../models/SpeciesSociety';
import { GUIDE_RADIUS, tryGuide } from './BeastTalk';

export type { ThreatKind } from '../data/threats';
export { THREAT_DEFINITIONS } from '../data/threats';

export interface Threat {
  id: number;
  kind: ThreatKind;
  x: number;
  y: number;
  hp: number;
  /** 群れの先頭（null なら自分が先頭） */
  leaderId: number | null;
  /** 満たされた量（ウツボ・クラゲは与えた傷、カニは抱えた食料） */
  fed: number;
  /** 帰り始めたか */
  retreating: boolean;
  /** 最後に傷を負わせた人（仕留めた人として語られる） */
  lastHitBy?: number;
  /** 現れたティック */
  bornTick: number;
  /** 帰る先（現れた場所） */
  homeY: number;
  /** 目撃された情報（目撃者で共有する。InformationPropagation） */
  infoPacket?: InformationPacket;
  /** 巣から出た個体なら、その巣（場所の id。space/ThreatDens） */
  denId?: number;
  /** 出てきた時の体力（育ちで変わる）と育ち（幼体〜成体。与える傷に掛かる） */
  maxHp?: number;
  size?: number;
  /** 傷ついて退いているか・山の民の言葉で巣へ帰されたか */
  wounded?: boolean;
  guided?: boolean;
}

/** 育ちの体力・与える傷への倍率（幼体は弱い） */
export const sizeFactor = (size: number | undefined): number => 0.4 + 0.6 * (size ?? 1);
const damageOf = (t: Threat): number => THREAT_DEFINITIONS[t.kind].damage * sizeFactor(t.size);

/** 脅威が居座れる最長ティック（これを過ぎると帰る） */
const THREAT_MAX_STAY = 240;
/** 接触の距離 */
const CONTACT = 0.025;
/** 人間が脅威に気づいて逃げる距離 */
const FLEE_RADIUS = 0.08;
/** 脅威の噂を聞いていた者が逃げ始める距離（InformationPropagation） */
const FLEE_RADIUS_WARNED = 0.14;
/** 傭兵・武具を持つ者が脅威に向かう距離 */
const DEFEND_RADIUS = 0.3;
/** 倉庫（カニの目当て）の位置 */
const WAREHOUSE = { x: 0.5, y: 0.5 };
/** 脅威のログの間隔（種類ごと、ティック） */
const LOG_INTERVAL = 200;

function speciesFullness(state: SimulationWorldState, id: EcoSpeciesId): number {
  const sp = state.ecosystem.species.find((s) => s.speciesId === id);
  if (!sp) return 1;
  const K = getSpeciesDefinition(id).carryingCapacity;
  return sp.patches.reduce((s, b) => s + b / K, 0) / sp.patches.length;
}

/** 脅威の獲物：三種族の社会の者（人間だけ・潮間帯だけに限らない） */
function isPrey(a: WorldAgent): boolean {
  return isSocialBeing(a);
}

/** 獲物になる社会の者の数 */
function countPrey(state: SimulationWorldState): number {
  let n = 0;
  for (const a of state.agents) if (isPrey(a)) n++;
  return n;
}

/** 水辺（y がこれより大きい所）にいる人の割合 */
function shareInWater(state: SimulationWorldState, minY: number): number {
  const people = Math.max(1, countPrey(state));
  return state.agents.filter((a) => isPrey(a) && a.y > minY).length / people;
}

/** 集まりを数える升目の数（一辺） */
const GATHER_GRID = 12;
/**
 * 集まり：社会の者がいちばん多く集まっている所（その脅威が入ってこられる高さの範囲の中、近いほど寄りやすい）。
 * 獲物が見えない飢えた脅威は、ここへ向かう
 */
function gatheringFor(t: Threat, prey: readonly WorldAgent[]): { x: number; y: number } | null {
  const def = THREAT_DEFINITIONS[t.kind];
  const counts = new Map<number, { n: number; sx: number; sy: number }>();
  for (const a of prey) {
    if (a.y < def.rangeY[0] || a.y > def.rangeY[1]) continue;
    const key = Math.min(GATHER_GRID - 1, Math.floor(a.x * GATHER_GRID)) * GATHER_GRID + Math.min(GATHER_GRID - 1, Math.floor(a.y * GATHER_GRID));
    const c = counts.get(key) ?? { n: 0, sx: 0, sy: 0 };
    c.n++;
    c.sx += a.x;
    c.sy += a.y;
    counts.set(key, c);
  }
  let best: { x: number; y: number } | null = null;
  let bs = 0;
  for (const c of counts.values()) {
    const x = c.sx / c.n;
    const y = c.sy / c.n;
    const score = c.n / (1 + 6 * Math.hypot(x - t.x, y - t.y));
    if (score > bs) {
      bs = score;
      best = { x, y };
    }
  }
  return best;
}

const heldFood = (a: WorldAgent): number => rawFoodTotal(a.larder) + preservedFoodTotal(a.larder);

/** 人の蓄えの食料の匂い（1人あたりの蓄え。倉庫はない） */
function foodSmell(state: SimulationWorldState): number {
  const people = Math.max(1, state.lastFedHumans);
  let held = 0;
  for (const a of state.agents) if (isPrey(a)) held += heldFood(a);
  return clamp(held / people / 3, 0, 1);
}

/** いちばん食料の匂いが強い人（蓄えのいちばん多い人間。同じなら id の小さい人） */
function richestLarder(state: SimulationWorldState): WorldAgent | null {
  let best: WorldAgent | null = null;
  for (const a of state.agents) {
    if (!isPrey(a) || heldFood(a) <= 0.5) continue;
    if (!best || heldFood(a) > heldFood(best)) best = a;
  }
  return best;
}

/** 浜近く（平野と坩堝）の人の思考の偏り：w4 の過剰とノイズ（記憶クラゲを引き寄せる） */
function cognitiveExcess(state: SimulationWorldState): number {
  let sum = 0;
  let n = 0;
  for (const a of state.agents) {
    if (!isPrey(a)) continue;
    const b = bandAt(a.y);
    if (b !== 3 && b !== 4) continue;
    sum += Math.max(0, a.w[3] - 0.3) + a.noise / 250;
    n++;
  }
  return n > 0 ? sum / n : 0;
}

/** 繁栄：人の多さ（30人から）と倉庫の蓄え。特異点獣はこれに呼応して来る */
export const APEX_MIN_HUMANS = 30;
export function prosperity(state: SimulationWorldState): number {
  const humans = state.lastFedHumans;
  if (humans < APEX_MIN_HUMANS) return 0;
  return clamp((humans - APEX_MIN_HUMANS) / 60, 0, 1) * (0.4 + 0.6 * foodSmell(state));
}

/** 本来の獲物（②の台帳）の満ち具合の平均 */
function preyFullness(prey: readonly EcoSpeciesId[], state: SimulationWorldState): number {
  let sum = 0;
  for (const id of prey) sum += speciesFullness(state, id);
  return prey.length > 0 ? sum / prey.length : 1;
}

/**
 * ③の飢え：本来の獲物の台帳の減り（1.3 − 満ち具合。これまでのウツボの動機の形）と、野の個体が実際に食べられなかった飢えの大きいほう。
 * 名簿にその種の個体がいなければ 0（来る者がいない）
 */
export function predatorHunger(state: SimulationWorldState, kind: PredatorKind): number {
  const ready = availableIndividuals(state, kind);
  if (ready.length === 0) return 0;
  // 里へ出られる個体（育った個体）のうち、いちばん飢えた個体の飢え（飢えた順に出てくる）
  return Math.max(clamp(1.3 - preyFullness(PREDATOR_PREY[kind], state), 0, 1) * 0.5, ready[0].hunger, meanHunger(state, kind) * 0.5);
}

/** 動機（0〜1）：その種がいま人里へ来る理由の強さ */
export function motive(state: SimulationWorldState, kind: ThreatKind, tideLevel: number, mistLevel: number): number {
  switch (kind) {
    // ③ のターゲット選択は食料が起因（docs/threat-society-spec-2026-12-13.md）：飢えるほど集まりへ来る。
    // 集まりの近さは寄りやすさを少し上げるだけで、飢えていなければ来ない
    case 'salt_eel':
      // 野の獲物（イワシ・発光小魚）が減って飢えるほど。満ち潮で浅瀬に来られる
      return clamp(predatorHunger(state, kind) * (0.8 + 0.4 * shareInWater(state, 0.6)), 0, 1) * (tideLevel > 0.55 ? 1 : 0.2);
    case 'scissor_shark':
      // 外洋の回遊魚・発光小魚が減って飢えるほど。満ち潮で珊瑚棚の縁まで来る
      return clamp(predatorHunger(state, kind) * (0.8 + 0.4 * shareInWater(state, 0.62)), 0, 1) * (tideLevel > 0.6 ? 1 : 0.15);
    case 'mist_wolf': {
      // 森鹿・カモシカ・岩羊・野生ヤギが減って飢えるほど。霧の濃い時に霧樹林から平野へ下りる
      const nearForest = state.agents.filter((a) => isPrey(a) && a.y < 0.42).length / Math.max(1, countPrey(state));
      return clamp(predatorHunger(state, kind) * (0.8 + 0.4 * nearForest), 0, 1) * (mistLevel > 0.45 ? 1 : 0.3);
    }
    case 'rock_devourer':
    case 'abyss_wyrm': {
      const ind = availableIndividuals(state, kind);
      if (ind.length === 0) return 0;
      return prosperity(state) * (0.5 + 0.5 * ind[0].hunger);
    }
    case 'memory_jelly':
      // 満ち潮に乗り、浜近くの人の w4 の過剰とノイズに引き寄せられて漂着する（認知の逆流連鎖）
      return tideLevel > 0.6 ? clamp((tideLevel - 0.6) / 0.4, 0, 1) * clamp(0.3 + 1.4 * cognitiveExcess(state), 0, 1) : 0;
    case 'twobreath_crab':
      // 坩堝の台帳が満ちているほど、倉庫の匂いが強いほど。引き潮で浜が広いほど集まる
      return foodSmell(state) * clamp(speciesFullness(state, 'twobreath_crab') / 0.6, 0, 1) * (tideLevel < 0.4 ? 1 : 0.15);
  }
}

/** 棲み家の側の縁（山の生き物は上、海の生き物は下へ帰る） */
function homeEdge(def: ThreatDefinition): { y: number; up: boolean } {
  const up = def.spawnY[1] < 0.5;
  return up ? { y: def.spawnY[0] - 0.04, up } : { y: def.spawnY[1] + 0.04, up };
}

function spawnPack(state: SimulationWorldState, kind: ThreatKind, rng: SeededRandom): void {
  const def = THREAT_DEFINITIONS[kind];
  const room = scaleCount(state.scale, MAX_THREATS) - state.threats.length;
  let size = Math.min(room, Math.round(rng.range(def.pack[0], def.pack[1])));
  // 二息ガニの群れの大きさは坩堝の台帳の満ち具合に比例する
  if (kind === 'twobreath_crab') size = Math.min(room, Math.max(1, Math.round(size * clamp(speciesFullness(state, kind), 0, 1))));
  // 野に生きる個体（③・④）は名簿から飢えた順に出てくる。出られる個体がいなければ来ない
  const individuals = isPredatorKind(kind) || isApexKind(kind) ? availableIndividuals(state, kind).slice(0, size) : null;
  if (individuals) size = individuals.length;
  if (size <= 0) return;
  let cx = rng.range(0.15, 0.85);
  let cy = rng.range(def.spawnY[0], def.spawnY[1]);
  // 巣に住む個体は、巣から出て人里へ向かう（ThreatDens）
  const den = individuals ? denPlace(state, individuals[0].denId) : null;
  if (den) {
    cx = den.x;
    cy = clamp(den.y, def.rangeY[0], def.rangeY[1]);
  }
  let leaderId: number | null = null;
  for (let i = 0; i < size; i++) {
    const w = individuals ? individuals[i] : null;
    if (w) w.out = true;
    const id = w ? w.id : state.nextThreatId++;
    const size = w ? (w.apex ? 1 : w.size) : 1;
    state.threats.push({
      id,
      kind,
      x: clamp(cx + rng.range(-0.03, 0.03), 0.05, 0.95),
      y: clamp(cy + rng.range(-0.015, 0.015), def.rangeY[0], def.rangeY[1]),
      hp: def.hp * sizeFactor(size),
      maxHp: def.hp * sizeFactor(size),
      size,
      leaderId,
      fed: 0,
      retreating: false,
      bornTick: state.tick,
      homeY: cy,
      denId: w && w.denId !== null && denPlace(state, w.denId) ? w.denId : undefined,
    });
    if (leaderId === null) leaderId = id;
  }
  state.threatStats.appeared += size;
  kindStats(state, kind).appeared += size;
  if (isApexKind(kind)) {
    state.wild.apexAppearances.push({ tick: state.tick, cycle: state.cycleCount, kind, humans: state.lastFedHumans });
    appendWorldLog(state, `🐉【特異点獣】${def.label}が棲み家を出て、栄える人里へ向かっています。`, 'text-rose-400');
    return;
  }
  logThreat(
    state,
    kind,
    size > 1
      ? `🦀【自然の脅威】${def.label}の群れ（${size}体）が人里へ近づいています。`
      : `🐍【自然の脅威】${def.label}が人里の近くに現れました。`
  );
}

/** 種類ごとの累計 */
export function kindStats(state: SimulationWorldState, kind: ThreatKind): { appeared: number; slain: number; repelled: number; humanDeaths: number } {
  const byKind = state.threatStats.byKind;
  if (!byKind[kind]) byKind[kind] = { appeared: 0, slain: 0, repelled: 0, humanDeaths: 0 };
  byKind[kind]!.repelled ??= 0;
  return byKind[kind]!;
}

function logThreat(state: SimulationWorldState, kind: ThreatKind, text: string): void {
  const last = state.threatStats.lastLogTick[kind] ?? -9999;
  if (state.tick - last < LOG_INTERVAL) return;
  state.threatStats.lastLogTick[kind] = state.tick;
  appendWorldLog(state, text, 'text-red-300');
}

function moveToward(t: Threat, x: number, y: number, speed: number): void {
  const dx = x - t.x;
  const dy = y - t.y;
  const d = Math.hypot(dx, dy);
  if (d < 1e-6) return;
  const step = Math.min(speed, d);
  t.x += (dx / d) * step;
  t.y += (dy / d) * step;
}

function nearestPrey(t: Threat, humans: WorldAgent[], radius: number): WorldAgent | null {
  let best: WorldAgent | null = null;
  let bestD = radius;
  for (const a of humans) {
    const d = Math.hypot(a.x - t.x, a.y - t.y);
    if (d < bestD) {
      bestD = d;
      best = a;
    }
  }
  return best;
}

/** 飢えた海の民の大人は、脅威を狩りに向かう（体が強く、狩りが食料の中心。docs/threat-society-spec-2026-12-13.md） */
const HUNT_SATIETY = 70;
const HUNT_RADIUS = 0.35;
function hunts(a: WorldAgent): boolean {
  return a.species === 'abyssal' && a.workCapacity > 0 && a.satiety < HUNT_SATIETY && a.energy > 30;
}

/** 脅威に向かって戦う側か（傭兵・武具を持つ大人） */
function isDefender(a: WorldAgent): boolean {
  return a.workCapacity > 0 && (a.job === 'mercenary' || a.hasWeapon || isHunter(a));
}

/** 毎ティック呼ぶ。脅威の出現・移動・襲撃・人間の逃走と反撃を処理する */
export function processThreats(state: SimulationWorldState, rng: SeededRandom, tideLevel: number, mistLevel = 0): void {
  const humans = state.agents.filter(isPrey);

  // 出現：人里に人間がいる間だけ、MacroTick ごとに動機に応じて現れる。人が少なすぎれば捕食者も収奪者も寄りつかない
  if (humans.length > 0 && state.tick % ECOLOGY_MACRO_TICK === 0 && state.threats.length < scaleCount(state.scale, MAX_THREATS)) {
    const brake = humans.length < DENSITY_BRAKE_HUMANS ? DENSITY_BRAKE : 1;
    for (const kind of Object.keys(THREAT_DEFINITIONS) as ThreatKind[]) {
      const m = motive(state, kind, tideLevel, mistLevel);
      if (m > 0 && rng.next() < THREAT_DEFINITIONS[kind].spawnChance * m * brake) spawnPack(state, kind, rng);
    }
  }
  if (state.threats.length === 0) return;

  const byId = new Map(state.threats.map((t) => [t.id, t]));
  for (const t of state.threats) {
    const def = THREAT_DEFINITIONS[t.kind];
    if (!t.retreating) {
      // 満腹になるか時間が経てば帰る（体の小さい個体は早く満ちる）
      if (t.fed >= def.satiety * sizeFactor(t.size) || state.tick - t.bornTick > THREAT_MAX_STAY) t.retreating = true;
      // クラゲは潮が引くと沖へ流される
      if (t.kind === 'memory_jelly' && tideLevel < 0.45) t.retreating = true;
    }
    if (t.retreating) {
      const den = denPlace(state, t.denId);
      if (den) moveToward(t, den.x, den.y, def.speed * 1.2);
      else {
        const edge = homeEdge(def);
        moveToward(t, t.x, edge.up ? edge.y - 0.01 : edge.y + 0.01, def.speed * 1.2);
      }
      continue;
    }

    // 群れは先頭に寄り添いながら、近くの人間を狙う
    const leader = t.leaderId !== null ? byId.get(t.leaderId) : undefined;
    const anchor = leader && !leader.retreating ? leader : t;
    let goal: { x: number; y: number } | null = nearestPrey(t, humans, def.sense);
    // 二息ガニは食料の匂いのいちばん強い蓄えへ向かう
    const larder = t.kind === 'twobreath_crab' ? richestLarder(state) : null;
    if (!goal && t.kind === 'twobreath_crab') goal = larder ?? WAREHOUSE;
    if (!goal && anchor !== t) goal = { x: anchor.x + (t.id % 5 - 2) * 0.012, y: anchor.y };
    // 獲物が見えなければ、社会の者の集まりへ向かう（飢えて出てきた脅威は食べ物のある所へ）
    if (!goal && t.kind !== 'twobreath_crab' && t.kind !== 'memory_jelly') goal = gatheringFor(t, humans);
    if (!goal) {
      // 獲物が見えなければ人里の方へうろつく（山の生き物は下へ、海の生き物は上へ）
      const villageY = homeEdge(def).up ? def.rangeY[1] - 0.05 : def.rangeY[0] + 0.05;
      goal = { x: t.x + Math.sin(state.tick * 0.05 + t.id) * 0.05, y: villageY };
    }
    moveToward(t, goal.x, goal.y, def.speed);
    t.y = clamp(t.y, def.rangeY[0], def.rangeY[1]);

    // 二息ガニは蓄えの持ち主にたどり着くと、その食料を抱えて帰る
    if (t.kind === 'twobreath_crab' && larder && Math.hypot(t.x - larder.x, t.y - larder.y) < 0.05) {
      const stolen = takeFood(larder.larder, CRAB_GRAB_PER_TICK);
      t.fed += stolen;
      state.threatStats.foodStolen += stolen;
      if (stolen <= 0) t.retreating = true;
    }

    // 接触した人間を襲う
    for (const a of humans) {
      if (Math.hypot(a.x - t.x, a.y - t.y) > CONTACT) continue;
      // 住まいの中にいれば傷は和らぐ（Exposure）
      a.sufferCombatAttrition(damageOf(t) * shelterDamageFactor(a) * (a.hasArmor ? ARMOR_DAMAGE_FACTOR : 1));
      state.threatEncounters.hitsOn[a.species]++;
      // 巣から出た獣に襲われた（同じ獣の続けての傷は1件）
      if (t.denId !== undefined && (a.lastThreatHitBy !== t.id || state.tick - a.lastThreatHitTick > 24)) noteDenAttack(state, a, t.denId);
      a.lastThreatHitTick = state.tick;
      a.lastThreatHitBy = t.id;
      if (isPredatorKind(t.kind) || isApexKind(t.kind)) noteHumanHarm(state, t.id, damageOf(t));
      t.fed += t.kind === 'twobreath_crab' ? 0 : damageOf(t);
      if (t.kind === 'memory_jelly') {
        a.noise = Math.min(100, a.noise + 0.8);
        a.w[3] = clamp(a.w[3] - 0.004, -1, 1);
      }
      break;
    }
  }

  // 人の応じ方：戦う者・飢えて狩る海の民は向かって行って傷を与え、山の民は言葉で巣へ帰そうとし、それ以外は逃げる
  for (const a of humans) {
    let nearest: Threat | null = null;
    const chaser = hunts(a) || isDefender(a);
    let nd = hunts(a) ? HUNT_RADIUS : DEFEND_RADIUS;
    for (const t of state.threats) {
      // 退く脅威は追わない。ただし狩る者・戦う者は、傷ついて退く獲物を追って仕留めにかかる
      if (t.retreating && !(chaser && t.wounded)) continue;
      const d = Math.hypot(a.x - t.x, a.y - t.y);
      if (d < nd) {
        nd = d;
        nearest = t;
      }
    }
    if (!nearest) continue;
    let radius = FLEE_RADIUS;
    const hunting = hunts(a) && !isDefender(a);
    if (hunting && nearest.kind !== 'memory_jelly' && THREAT_DEFINITIONS[nearest.kind].meat > 0 && (a.id + state.tick) % 24 === 0) state.threatEncounters.hunts[a.species]++;
    if (nd < GUIDE_RADIUS && tryGuide(state, a, nearest)) continue;
    if (isDefender(a) || a.spatial.raidUntil > state.tick || (hunting && THREAT_DEFINITIONS[nearest.kind].meat > 0)) {
      if (nd > CONTACT) {
        // 海の民は泳ぎも足も速く、手負いの獲物に追いつける
        const step = Math.min(a.species === 'abyssal' ? 0.01 : 0.006, nd - CONTACT * 0.5);
        const from = { x: a.x, y: a.y };
        a.x += ((nearest.x - a.x) / nd) * step;
        a.y += ((nearest.y - a.y) / nd) * step;
        noteKidShift(state, a, '脅威へ向かった', step);
        noteThreatShift(state, a, '向かう一歩', step, from, nearest, DEFEND_RADIUS);
      } else {
        nearest.hp -= 0.6 * a.combatPower * (a.job === 'mercenary' ? 1.5 : 1) * (a.hasWeapon ? 1.5 : 1);
        nearest.lastHitBy = a.id;
      }
    } else if (nd < (radius = warnedOfThreatNear(state, a) || a.spatial.avoidBeastUntil > state.tick ? FLEE_RADIUS_WARNED : FLEE_RADIUS)) {
      const step = 0.005;
      const fx = a.x;
      const fy = a.y;
      a.x = clamp(a.x - ((nearest.x - a.x) / Math.max(nd, 1e-6)) * step, 0.02, 0.98);
      // 人間は潮間帯の中で逃げ、海・山の民は自分の領域の中で逃げる
      // 帯の外にいる人の座標を帯の中へ飛ばさない：逃げる一歩の範囲は、今いる高さを含めて切る（帯の中の人は従来どおり帯の中で逃げる）。
      // 帯の端の値（0.3・0.7・0.02・0.98）は従来のまま。年齢・種族に関わらず同じ身体因果
      const [lo0, hi0] = a.species === 'human' ? [0.3, 0.7] : [0.02, 0.98];
      const [lo, hi] = [Math.min(lo0, a.y), Math.max(hi0, a.y)];
      a.y = clamp(a.y - ((nearest.y - a.y) / Math.max(nd, 1e-6)) * step, lo, hi);
      noteKidShift(state, a, '脅威から逃げた', step, Math.hypot(a.x - fx, a.y - fy));
      noteThreatShift(state, a, '逃げる一歩', step, { x: fx, y: fy }, nearest, radius);
      // 逃げきれずに捕まった大人は、素手でも抗う
      if (nd < CONTACT && a.workCapacity > 0) nearest.hp -= 0.15 * a.combatPower;
    }
  }

  // 傷ついた脅威は、仕留められる前に退く（1対1でも撃退できる脅威がいる）
  for (const t of state.threats) {
    if (t.retreating || t.hp <= 0) continue;
    const at = RETREAT_HP[t.kind];
    if (at <= 0 || t.hp >= (t.maxHp ?? THREAT_DEFINITIONS[t.kind].hp) * at) continue;
    t.retreating = true;
    t.wounded = true;
    state.threatStats.repelled++;
    kindStats(state, t.kind).repelled++;
    const by = t.lastHitBy !== undefined ? state.agents.find((x) => x.id === t.lastHitBy) : undefined;
    if (by) state.threatEncounters.repelledBy[by.species]++;
  }

  // 仕留めた脅威は肉になり、帰りきった脅威は姿を消す
  const remaining: Threat[] = [];
  for (const t of state.threats) {
    const def = THREAT_DEFINITIONS[t.kind];
    if (t.hp <= 0) {
      state.threatStats.slain++;
      kindStats(state, t.kind).slain++;
      depositThreatRemains(state, def.body, t.x, t.y);
      slainInVillage(state, t.id);
      const slayer = state.agents.find((x) => x.id === t.lastHitBy);
      if (slayer) state.threatEncounters.slainBy[slayer.species]++;
      // 仕留めた肉は仕留めた人の蓄えへ（倉庫はない。幼体は肉も少ない）
      if (def.meat > 0 && slayer) addFood(slayer.larder, 'meat', def.meat * sizeFactor(t.size));
      // 仕留めた体からパーツ（毛皮・牙・顎刃・鱗・骨）を取る（素材採取定義）
      if (slayer) gainThreatParts(state, slayer, t.kind, sizeFactor(t.size));
      if (slayer) reportDeed(state, slayer, 'threat_slain', def.meat > 0 ? 2 : 1, `#${slayer.id}が${def.label}を仕留めた`, { x: t.x, y: t.y });
      logThreat(state, t.kind, `⚔️【脅威の撃退】人々が${def.label}を仕留め、その肉を持ち帰りました。`);
      continue;
    }
    const edge = homeEdge(def);
    const den = t.retreating ? denPlace(state, t.denId) : null;
    if (t.retreating && (den ? Math.hypot(t.x - den.x, t.y - den.y) <= Math.max(den.radius, CONTACT) : edge.up ? t.y <= edge.y : t.y >= edge.y)) {
      // 棲み家へ帰りきった：野に生きる個体は、満たされた分と人を襲った履歴を持ち帰る
      returnToWild(state, t.id, t.fed, def.satiety);
      continue;
    }
    remaining.push(t);
  }
  state.threats = remaining;
}

/** 巣にいる獣が、縄張りに入った人・巣を荒らしに来た人へ巣から出る（space/ThreatDens） */
export function launchFromDen(state: SimulationWorldState, w: WildIndividual, den: PlacePacket): void {
  const kind = w.apex ?? w.kind;
  const def = THREAT_DEFINITIONS[kind];
  w.out = true;
  const size = w.apex ? 1 : w.size;
  state.threats.push({
    id: w.id,
    kind,
    x: den.x,
    y: clamp(den.y, def.rangeY[0], def.rangeY[1]),
    hp: def.hp * sizeFactor(size),
    maxHp: def.hp * sizeFactor(size),
    size,
    leaderId: null,
    fed: 0,
    retreating: false,
    bornTick: state.tick,
    homeY: den.y,
    denId: den.id,
  });
  state.threatStats.appeared++;
  kindStats(state, kind).appeared++;
}
