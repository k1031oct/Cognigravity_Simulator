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

import { HIT_INTERVAL_TICKS, MOTION_SCALE } from '../data/timeScale';
import { ARMOR_DAMAGE_FACTOR, gainThreatParts } from './Harvesting';
import { shelterDamageFactor } from './Exposure';
import { CONTACT, reactToThreats } from './ThreatReaction';
import { nearestWithin, preyWithin } from './ThreatSense';
import { noteThreatGoal, noteThreatStep, type ThreatGoalSource } from './ThreatSideMeter';
import type { SimulationWorldState } from '../models/WorldState';
import type { InformationPacket } from '../models/InformationTypes';
import { appendWorldLog } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { SeededRandom } from '../utils/prng';
import type { EcoSpeciesId } from '../data/ecologyAndIndustries';
import { ECOLOGY_MACRO_TICK } from '../data/ecologyAndIndustries';
import { getSpeciesDefinition, rawFoodTotal, preservedFoodTotal, takeFood } from '../models/EcosystemGrid';
import {
  CRAB_GRAB_PER_TICK,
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
import { bandAt, nearestInLevels, levelOf, nearestAtLevel } from '../models/Geography';
import {
  availableIndividuals,
  meanHunger,
  noteHumanHarm,
  returnToWild,
  slainInVillage,
  wildIndividual,
} from './WildPredators';
import { clamp } from '../utils/math';
import { scaleCount, clampWorld } from '../data/worldScale';
import { reportDeed } from './Renown';
import { depositThreatRemains } from './DecomposerEngine';
import type { WildIndividual } from './WildPredators';
import type { PlacePacket } from '../models/SpaceTypes';
import { coverOf } from './space/Vegetation';
import { GREEN, PLACE_PHYSICS } from '../data/fieldRules';
import { infoDistance } from '../data/informationChannels';
import { spaceHash } from '../models/SpaceTypes';
import { denPlace, noteDenAttack } from './space/ThreatDens';
import { walkTo } from './space/Barriers';
import { isSocialBeing } from '../models/SpeciesSociety';
import { leaveCarcass } from './space/SpatialEvents';
import { localBrake, localMotive, noteMotive, planSpawn, sensedFrom, type SpawnPlan } from './ThreatMotive';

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
  /** 次の拍までの歩みの行き先（拍ごとの判断が置き、毎 Tick の移動が読む）。ref があればその今の位置＋dx を追う */
  goal?: ThreatGoal;
  /** 次に傷を与えられる動作の Tick（state.motionTick。脅威ごとに 360 Tick に1回まで） */
  nextHitTick?: number;
}

export interface ThreatGoal {
  ref: { x: number; y: number } | null;
  x: number;
  y: number;
  mult: number;
  source: ThreatGoalSource | 'home-den' | 'home-edge';
}

/** 育ちの体力・与える傷への倍率（幼体は弱い） */
export const sizeFactor = (size: number | undefined): number => 0.4 + 0.6 * (size ?? 1);
const damageOf = (t: Threat): number => THREAT_DEFINITIONS[t.kind].damage * sizeFactor(t.size);

/** 脅威が居座れる最長ティック（これを過ぎると帰る） */
const THREAT_MAX_STAY = 240;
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
function shareInWater(state: SimulationWorldState, minLevel: number): number {
  const people = Math.max(1, countPrey(state));
  return state.agents.filter((a) => isPrey(a) && levelOf(a) > minLevel).length / people;
}

const heldFood = (a: WorldAgent): number => rawFoodTotal(a.larder) + preservedFoodTotal(a.larder);

/** 人の蓄えの食料の匂い（1人あたりの蓄え。倉庫はない） */
function foodSmell(state: SimulationWorldState): number {
  const people = Math.max(1, state.lastFedHumans);
  let held = 0;
  for (const a of state.agents) if (isPrey(a)) held += heldFood(a);
  return clamp(held / people / 3, 0, 1);
}

/** 知覚している人のうち、いちばん蓄えの多い人（同じなら配列で先の人）。世界全体からは選ばない */
function richestAmong(list: readonly WorldAgent[]): WorldAgent | null {
  let best: WorldAgent | null = null;
  for (const a of list) {
    if (heldFood(a) <= 0.5) continue;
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
    const b = bandAt(a.x, a.y);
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

/**
 * 動機（0〜1）：その種がいま人里へ来る理由の強さ（以前の世界全体の集計による形）。
 * 2026-12-20（脅威・空間の塊）から、シミュレーションの出現はこれを呼ばない（ThreatMotive.localMotive：獣が居る所で嗅いだ人と自分の飢え）。
 * 既存の検証スクリプト（scripts/biomeVerification.ts）が参照するので残している
 */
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
      const nearForest = state.agents.filter((a) => isPrey(a) && levelOf(a) < 0.42).length / Math.max(1, countPrey(state));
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

/** 棲み家の側の縁の地形の段（山の生き物は上、海の生き物は下へ帰る） */
function homeEdge(def: ThreatDefinition): { level: number; up: boolean } {
  const up = def.spawnLevel[1] < 0.5;
  return up ? { level: def.spawnLevel[0] - 0.04, up } : { level: def.spawnLevel[1] + 0.04, up };
}

function spawnPack(state: SimulationWorldState, plan: SpawnPlan, rng: SeededRandom): void {
  const kind = plan.kind;
  const def = THREAT_DEFINITIONS[kind];
  const room = scaleCount(state.scale, MAX_THREATS) - state.threats.length;
  let size = Math.min(room, Math.round(rng.range(def.pack[0], def.pack[1])));
  // 二息ガニの群れの大きさは坩堝の台帳の満ち具合に比例する
  if (kind === 'twobreath_crab') size = Math.min(room, Math.max(1, Math.round(size * clamp(speciesFullness(state, kind), 0, 1))));
  // 野に生きる個体（③・④）は名簿から飢えた順に出てくる。出られる個体がいなければ来ない
  const individuals = plan.individuals ? plan.individuals.slice(0, size) : null;
  if (individuals) size = individuals.length;
  if (size <= 0) return;
  // 出てくる所は、動機を決めた所（先頭の獣の巣か、出現の帯の中。ThreatMotive.planSpawn）
  const cx = plan.x;
  const cy = plan.y;
  let leaderId: number | null = null;
  for (let i = 0; i < size; i++) {
    const w = individuals ? individuals[i] : null;
    if (w) w.out = true;
    const id = w ? w.id : state.nextThreatId++;
    const size = w ? (w.apex ? 1 : w.size) : 1;
    const x = clampWorld(cx + rng.range(-0.03, 0.03), 0.05);
    // 入ってこられる地形の段の内へ（四方で最も近い所）
    const p = nearestInLevels(x, cy + rng.range(-0.015, 0.015), def.rangeLevel[0], def.rangeLevel[1]);
    state.threats.push({
      id,
      kind,
      x: p.x,
      y: p.y,
      hp: def.hp * sizeFactor(size),
      maxHp: def.hp * sizeFactor(size),
      size,
      leaderId,
      fed: 0,
      retreating: false,
      bornTick: state.tick,
      homeY: cy,
      nextHitTick: w?.nextHitTick,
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
  // 獣も、段差と岩壁は通れない（滑って進める分だけ進む。space/Barriers）
  const to = walkTo(t.x, t.y, clampWorld(t.x + (dx / d) * step, 0), clampWorld(t.y + (dy / d) * step, 0));
  t.x = to.x;
  t.y = to.y;
}

/** 段の範囲の縁に沿って1歩でずれてよい長さ（m。地理の升3つほど） */
const RANGE_SLIP_M = 64;
/** 帰る時の歩幅の倍率 */
const HOMEWARD_SPEED = 1.2;

/** 動作の時計：脅威を行き先へ ticks Tick 分だけ歩かせ、接触した者を襲わせる。歩幅は身体の速さとの比を保って MOTION_SCALE で直す */
export function moveThreats(state: SimulationWorldState, ticks: number, meter: boolean): void {
  for (const t of state.threats) {
    const g = t.goal;
    if (!g || t.hp <= 0) continue;
    const def = THREAT_DEFINITIONS[t.kind];
    const from = { x: t.x, y: t.y };
    const stride = def.speed * MOTION_SCALE * g.mult * ticks;
    if (g.ref && g.source === 'leader') moveToward(t, g.ref.x + g.x, g.ref.y, stride);
    else if (g.ref) moveToward(t, g.ref.x, g.ref.y, stride);
    else moveToward(t, g.x, g.y, stride);
    if (!t.retreating) {
      // 入ってこられる地形の段の内へ（四方で最も近い所）。そこが離れている（岬・谷の先）なら、手前で止まる（離れた所へ飛び移らない）
      const p = nearestInLevels(t.x, t.y, def.rangeLevel[0], def.rangeLevel[1]);
      // 縁に沿ってずれる分も、段差と岩壁は越えない
      if (Math.hypot(p.x - t.x, p.y - t.y) <= RANGE_SLIP_M / state.scale.sizeM + stride && !walkTo(t.x, t.y, p.x, p.y).hit) {
        t.x = p.x;
        t.y = p.y;
      } else {
        t.x = from.x;
        t.y = from.y;
      }
    }
    if (meter) noteThreatStep(state, t, def, g.source, from, g.mult * MOTION_SCALE * ticks);
    if (!t.retreating && state.motionTick >= (t.nextHitTick ?? 0)) hitPrey(state, t);
  }
}

/** 致命打を受けた体力 */
const FATAL_ENERGY = -100;

/** 奇襲になるか：開けた場所（被覆が GREEN.restFrom 以下で、住まい・穴の中でない）で、まわり（見える範囲）に社会の者がおらず、本人がまだどの脅威にも気づいていない */
function surprised(state: SimulationWorldState, a: WorldAgent, cover: number): boolean {
  if (cover > GREEN.restFrom || a.spatial.underground || shelterDamageFactor(a) < 1) return false;
  if (a.spatial.threatSeen >= state.tick - 1) return false;
  return preyWithin(state, a.x, a.y, infoDistance(state.scale, 'deedSee'), isPrey).length <= 1;
}

/** 接触した人間を襲う（一人だけ）。次に襲えるのは HIT_INTERVAL_TICKS の後 */
function hitPrey(state: SimulationWorldState, t: Threat): void {
  for (const a of preyWithin(state, t.x, t.y, CONTACT, isPrey)) {
    // 住まいの中にいれば傷は和らぐ（Exposure）
    // 植生の茂みにいれば、獣の牙は届きにくい（被覆 1 で PLACE_PHYSICS.coverShield だけ和らぐ）
    const cover = coverOf(state, a);
    const raw = damageOf(t) * shelterDamageFactor(a) * (a.hasArmor ? ARMOR_DAMAGE_FACTOR : 1);
    const hurt = raw * (1 - PLACE_PHYSICS.coverShield * Math.min(1, cover));
    state.threatEncounters.shielded[a.species] += raw - hurt;
    a.sufferCombatAttrition(hurt);
    if (surprised(state, a, cover) && spaceHash(t.id * 7919 + a.id, state.motionTick) < PLACE_PHYSICS.fatalShare) {
      // 致命打：この後の休みや食事では戻らない深さまで削れ、次の拍の生死の処理で亡くなる
      a.energy = Math.min(a.energy, FATAL_ENERGY);
      state.threatEncounters.fatal[a.species]++;
    }
    state.threatEncounters.hitsOn[a.species]++;
    // 巣から出た獣に襲われた（同じ獣の続けての傷は1件）
    if (t.denId !== undefined && (a.lastThreatHitBy !== t.id || state.tick - a.lastThreatHitTick > 24)) noteDenAttack(state, a, t.denId);
    a.lastThreatHitTick = state.tick;
    // 襲われたことは、脅威を見失うまで一つの困りごとになる（続けて襲われても、初めの1件のまま。MissionSystem.processAttacked）
    a.attacked ??= { kind: 'attacked', since: state.tick };
    a.lastThreatHitBy = t.id;
    if (isPredatorKind(t.kind) || isApexKind(t.kind)) noteHumanHarm(state, t.id, damageOf(t));
    t.fed += t.kind === 'twobreath_crab' ? 0 : damageOf(t);
    if (t.kind === 'memory_jelly') {
      a.noise = Math.min(100, a.noise + 0.8);
      a.w[3] = clamp(a.w[3] - 0.004, -1, 1);
    }
    t.nextHitTick = state.motionTick + HIT_INTERVAL_TICKS;
    const beast = wildIndividual(state, t.id);
    if (beast) beast.nextHitTick = t.nextHitTick;
    return;
  }
}

/** 拍ごとに呼ぶ。脅威の出現・行き先・人間の逃走と反撃を処理する（移動と襲撃は moveThreats が毎 Tick） */
export function processThreats(state: SimulationWorldState, rng: SeededRandom, tideLevel: number, mistLevel = 0): void {
  const humans = state.agents.filter(isPrey);

  // 出現：人里に人間がいる間だけ、MacroTick ごとに動機に応じて現れる。人が少なすぎれば捕食者も収奪者も寄りつかない
  // 動機は、出てくる獣がいま居る所（巣、なければ出現の帯の中）で嗅いだ人たちと、獣自身の飢えから決まる（ThreatMotive）。世界全体の人の数・蓄え・割合は読まない
  if (state.tick % ECOLOGY_MACRO_TICK === 0 && state.threats.length < scaleCount(state.scale, MAX_THREATS)) {
    for (const kind of Object.keys(THREAT_DEFINITIONS) as ThreatKind[]) {
      const plan = planSpawn(state, kind, rng);
      const sensed = sensedFrom(state, plan);
      const m = localMotive(plan, sensed, state, tideLevel, mistLevel);
      const go = m > 0 && rng.next() < THREAT_DEFINITIONS[kind].spawnChance * m * localBrake(sensed);
      if (go) spawnPack(state, plan, rng);
      noteMotive(state, plan, sensed, go);
    }
  }
  // 脅威がひとつもいなくても、人は記憶に残る場所へは応じる（世界に脅威がいるかどうかは本人には分からない）。脅威側の処理は脅威がいなければ何もしない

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
      // 帰る先は、この個体が保持している巣（denId）か、棲み家の側の縁（種類の既存の定義）。人の位置は使わない
      const den = denPlace(state, t.denId);
      const edge = homeEdge(def);
      t.goal = den
        ? { ref: null, x: den.x, y: den.y, mult: HOMEWARD_SPEED, source: 'home-den' }
        : { ref: null, ...nearestAtLevel(t.x, t.y, edge.up ? edge.level - 0.01 : edge.level + 0.01), mult: HOMEWARD_SPEED, source: 'home-edge' };
      continue;
    }

    // 群れは先頭に寄り添いながら、近くの人間を狙う
    // 先頭へ寄り添うのは、先頭がこの個体自身の知覚（def.sense）の内にいる時だけ。知覚の外の先頭の位置・退却の状態は目的地の判断に使わない
    const leader = t.leaderId !== null ? byId.get(t.leaderId) : undefined;
    const leaderSeen = leader !== undefined && Math.hypot(leader.x - t.x, leader.y - t.y) < def.sense;
    const anchor = leaderSeen && !leader.retreating ? leader : t;
    // 向かう先は、この個体が実際に知覚している人（既存の感知 def.sense の内。空間の区切りで絞る）だけ。世界全体の人・蓄え・集まり場は使わない
    const sensed = preyWithin(state, t.x, t.y, def.sense, isPrey);
    const target = nearestWithin(t.x, t.y, sensed, def.sense);
    let goal: { x: number; y: number } | null = target;
    // 二息ガニは、知覚している人のうち食料の匂いのいちばん強い蓄えを狙う（かすめ取る）
    const larder = t.kind === 'twobreath_crab' ? richestAmong(sensed) : null;
    if (!goal && anchor !== t) goal = { x: anchor.x + (t.id % 5 - 2) * 0.012, y: anchor.y };
    const source: ThreatGoalSource = target ? 'prey' : goal ? 'leader' : 'wander';
    if (!goal) {
      // 知覚している獲物がなければ、人里の方へうろつく（山の生き物は下へ、海の生き物は上へ）
      const villageLevel = homeEdge(def).up ? def.rangeLevel[1] - 0.05 : def.rangeLevel[0] + 0.05;
      const gx = t.x + Math.sin(state.tick * 0.05 + t.id) * 0.05;
      goal = nearestAtLevel(gx, t.y, villageLevel);
    }
    const from = { x: t.x, y: t.y };
    if (state.threats.length > 0) noteThreatGoal(state, t, def, source, goal, from, sensed.length, anchor, leader);
    t.goal = { ref: target ?? (source === 'leader' ? anchor : null), x: source === 'leader' ? goal.x - anchor.x : goal.x, y: goal.y, mult: 1, source };

    // 二息ガニは蓄えの持ち主にたどり着くと、その食料を抱えて帰る
    if (t.kind === 'twobreath_crab' && larder && Math.hypot(t.x - larder.x, t.y - larder.y) < 0.05) {
      const stolen = takeFood(larder.larder, CRAB_GRAB_PER_TICK);
      t.fed += stolen;
      state.threatStats.foodStolen += stolen;
      if (stolen <= 0) t.retreating = true;
    }
  }

  // 人の応じ方：見えている脅威、または本人の記憶に残る場所だけへ、戦う者・飢えて狩る海の民は向かい、それ以外は逃げ、山の民は言葉で巣へ帰そうとする（ThreatReaction）
  reactToThreats(state, humans, isPrey);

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
      // 仕留めた獣の体（肉）はその場に残り、そこにいて気づいた人が拾う（space/SpatialEvents の落ちた物。幼体は肉も少ない）。
      // 最後の一撃を加えた人の蓄えへ一括では入れない（2026-12-20 脅威・空間の塊）
      if (def.meat > 0) leaveCarcass(state, t.x, t.y, def.meat * sizeFactor(t.size), t.lastHitBy);
      // 仕留めた体からパーツ（毛皮・牙・顎刃・鱗・骨）を取る（素材採取定義）
      if (slayer) gainThreatParts(state, slayer, t.kind, sizeFactor(t.size));
      if (slayer) reportDeed(state, slayer, 'threat_slain', def.meat > 0 ? 2 : 1, `#${slayer.id}が${def.label}を仕留めた`, { x: t.x, y: t.y });
      logThreat(state, t.kind, `⚔️【脅威の撃退】人々が${def.label}を仕留め、その肉を持ち帰りました。`);
      continue;
    }
    const edge = homeEdge(def);
    const den = t.retreating ? denPlace(state, t.denId) : null;
    if (t.retreating && (den ? Math.hypot(t.x - den.x, t.y - den.y) <= Math.max(den.radius, CONTACT) : edge.up ? levelOf(t) <= edge.level : levelOf(t) >= edge.level)) {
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
    ...nearestInLevels(den.x, den.y, def.rangeLevel[0], def.rangeLevel[1]),
    hp: def.hp * sizeFactor(size),
    maxHp: def.hp * sizeFactor(size),
    size,
    leaderId: null,
    fed: 0,
    retreating: false,
    bornTick: state.tick,
    homeY: den.y,
    denId: den.id,
    nextHitTick: w.nextHitTick,
  });
  state.threatStats.appeared++;
  kindStats(state, kind).appeared++;
}
