/**
 * 自然の脅威：人を襲う生物（企画書 v2.2 2.3 の固有動植物から、脅威になりうる3種）
 *
 * 動機は思考偏差 W ではなく、空腹（餌になる生物の減少）・匂い（倉庫の食料）・接近・潮の満ち引きといった単純な仕組みで決まる。
 *  - 塩食いウツボ（海・単独）：餌の鏡ウロコイワシが減るほど飢え、満ち潮に乗って浅瀬へ来て、近くの人間に食らいつく。
 *    満腹になると深みへ帰る
 *  - 記憶クラゲ（海・群れ）：満ち潮に乗って群れで漂着し、触れた人間を刺す（体力を削り、思考を濁らせ、
 *    記憶＝時間執着 w4 を少し奪う）。潮が引くと沖へ流される
 *  - 二息ガニ（境界・大群）：倉庫の食料の匂いが強いほど集まり、引き潮に大群で上陸して倉庫の食料をかすめ取る。
 *    行く手の人間を挟む。食料を抱えると浜へ帰る
 *
 * 人間の応じ方：
 *  - 傭兵・武具を持つ者は脅威に向かって行き、近くで戦う（闘う力・武具・傭兵で与える傷が増える）
 *  - それ以外の人間は、近くの脅威から逃げる
 *  - 脅威を仕留めると肉を倉庫へ持ち帰る
 * 脅威から受ける傷は紛争の消耗として闘う力で割って受ける。
 */

import { isHunter } from './SocietySystem';
import type { SimulationWorldState } from '../models/WorldState';
import type { InformationPacket } from '../models/InformationTypes';
import { appendWorldLog } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { SeededRandom } from '../utils/prng';
import type { EcoSpeciesId } from '../data/ecologyAndIndustries';
import { ECOLOGY_MACRO_TICK } from '../data/ecologyAndIndustries';
import { getSpeciesDefinition, addFood, rawFoodTotal, preservedFoodTotal, takeFood } from '../models/EcosystemGrid';
import { clamp } from '../utils/math';
import { scaleCount } from '../data/worldScale';
import { warnedOfThreatNear } from './InformationPropagation';
import { reportDeed } from './Renown';
import { depositThreatRemains } from './DecomposerEngine';

export type ThreatKind = 'salt_eel' | 'memory_jelly' | 'twobreath_crab';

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
}

interface ThreatDefinition {
  label: string;
  /** 群れの大きさ [最小, 最大] */
  pack: [number, number];
  hp: number;
  /** 1ティックの移動 */
  speed: number;
  /** 近くの人間を感知する距離 */
  sense: number;
  /** 1ティックに与える傷（接触時） */
  damage: number;
  /** この量だけ満たされたら帰る */
  satiety: number;
  /** 現れる場所の y 範囲 */
  spawnY: [number, number];
  /** 入ってこられる y の範囲（陸の奥へは来ない） */
  rangeY: [number, number];
  /** 現れる基準確率（MacroTick ごと、動機1のとき） */
  spawnChance: number;
  /** 仕留めたときに得られる肉 */
  meat: number;
}

export const THREAT_DEFINITIONS: Record<ThreatKind, ThreatDefinition> = {
  salt_eel: {
    label: '塩食いウツボ',
    pack: [1, 1],
    hp: 30,
    speed: 0.007,
    sense: 0.12,
    damage: 4.0,
    satiety: 40,
    spawnY: [0.74, 0.8],
    rangeY: [0.58, 0.82],
    spawnChance: 0.05,
    meat: 3,
  },
  memory_jelly: {
    label: '記憶クラゲ',
    pack: [4, 8],
    hp: 5,
    speed: 0.003,
    sense: 0.06,
    damage: 0.6,
    satiety: 8,
    spawnY: [0.72, 0.8],
    rangeY: [0.6, 0.82],
    spawnChance: 0.035,
    meat: 0,
  },
  twobreath_crab: {
    label: '二息ガニ',
    pack: [6, 12],
    hp: 7,
    speed: 0.0045,
    sense: 0.08,
    damage: 0.4,
    satiety: 0.6,
    spawnY: [0.62, 0.68],
    rangeY: [0.44, 0.7],
    spawnChance: 0.04,
    meat: 0.5,
  },
};

/** 同時にいられる脅威の上限 */
const MAX_THREATS = 30;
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

function isPrey(a: WorldAgent): boolean {
  return a.species === 'human';
}

/** 動機（0〜1）：その種がいま人里へ来る理由の強さ */
function motive(state: SimulationWorldState, kind: ThreatKind, tideLevel: number): number {
  switch (kind) {
    case 'salt_eel':
    {
      // 餌の魚が減るほど飢え、浅瀬に人が多いほど引き寄せられる。満ち潮で浅瀬に来られる
      const hunger = clamp(1.3 - speciesFullness(state, 'mirror_sardine'), 0, 1);
      const people = Math.max(1, state.lastFedHumans);
      const inWater = state.agents.filter((a) => isPrey(a) && a.y > 0.6).length / people;
      return clamp(hunger * 0.6 + inWater, 0, 1) * (tideLevel > 0.55 ? 1 : 0.2);
    }
    case 'memory_jelly':
      // 満ち潮に乗って漂着する
      return tideLevel > 0.6 ? clamp((tideLevel - 0.6) / 0.4, 0, 1) : 0;
    case 'twobreath_crab': {
      // 倉庫の食料の匂い（1人あたりの在庫）が強く、引き潮で浜が広いほど集まる
      const people = Math.max(1, state.lastFedHumans);
      const smell = clamp((rawFoodTotal(state.warehouse) + preservedFoodTotal(state.warehouse)) / people / 3, 0, 1);
      return smell * (tideLevel < 0.4 ? 1 : 0.15);
    }
  }
}

function spawnPack(state: SimulationWorldState, kind: ThreatKind, rng: SeededRandom): void {
  const def = THREAT_DEFINITIONS[kind];
  const size = Math.min(MAX_THREATS - state.threats.length, Math.round(rng.range(def.pack[0], def.pack[1])));
  if (size <= 0) return;
  const cx = rng.range(0.15, 0.85);
  const cy = rng.range(def.spawnY[0], def.spawnY[1]);
  let leaderId: number | null = null;
  for (let i = 0; i < size; i++) {
    const id = state.nextThreatId++;
    state.threats.push({
      id,
      kind,
      x: clamp(cx + rng.range(-0.03, 0.03), 0.05, 0.95),
      y: clamp(cy + rng.range(-0.015, 0.015), def.rangeY[0], def.rangeY[1]),
      hp: def.hp,
      leaderId,
      fed: 0,
      retreating: false,
      bornTick: state.tick,
      homeY: cy,
    });
    if (leaderId === null) leaderId = id;
  }
  state.threatStats.appeared += size;
  logThreat(
    state,
    kind,
    size > 1
      ? `🦀【自然の脅威】${def.label}の群れ（${size}体）が人里へ近づいています。`
      : `🐍【自然の脅威】${def.label}が浅瀬に現れました。`
  );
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

/** 脅威に向かって戦う側か（傭兵・武具を持つ大人） */
function isDefender(a: WorldAgent): boolean {
  return a.workCapacity > 0 && (a.job === 'mercenary' || a.hasWeapon || isHunter(a));
}

/** 毎ティック呼ぶ。脅威の出現・移動・襲撃・人間の逃走と反撃を処理する */
export function processThreats(state: SimulationWorldState, rng: SeededRandom, tideLevel: number): void {
  const humans = state.agents.filter(isPrey);

  // 出現：人里に人間がいる間だけ、MacroTick ごとに動機に応じて現れる
  if (humans.length > 0 && state.tick % ECOLOGY_MACRO_TICK === 0 && state.threats.length < scaleCount(state.scale, MAX_THREATS)) {
    for (const kind of Object.keys(THREAT_DEFINITIONS) as ThreatKind[]) {
      const m = motive(state, kind, tideLevel);
      if (m > 0 && rng.next() < THREAT_DEFINITIONS[kind].spawnChance * m) spawnPack(state, kind, rng);
    }
  }
  if (state.threats.length === 0) return;

  const byId = new Map(state.threats.map((t) => [t.id, t]));
  for (const t of state.threats) {
    const def = THREAT_DEFINITIONS[t.kind];
    if (!t.retreating) {
      if (t.fed >= def.satiety || state.tick - t.bornTick > THREAT_MAX_STAY) t.retreating = true;
      // クラゲは潮が引くと沖へ流される
      if (t.kind === 'memory_jelly' && tideLevel < 0.45) t.retreating = true;
    }
    if (t.retreating) {
      moveToward(t, t.x, def.spawnY[1] + 0.05, def.speed * 1.2);
      continue;
    }

    // 群れは先頭に寄り添いながら、近くの人間を狙う
    const leader = t.leaderId !== null ? byId.get(t.leaderId) : undefined;
    const anchor = leader && !leader.retreating ? leader : t;
    let goal: { x: number; y: number } | null = nearestPrey(t, humans, def.sense);
    if (!goal && t.kind === 'twobreath_crab') goal = WAREHOUSE;
    if (!goal && anchor !== t) goal = { x: anchor.x + (t.id % 5 - 2) * 0.012, y: anchor.y };
    if (!goal) {
      // 獲物が見えなければ人里の方へうろつく
      goal = { x: t.x + Math.sin(state.tick * 0.05 + t.id) * 0.05, y: def.rangeY[0] + 0.05 };
    }
    moveToward(t, goal.x, goal.y, def.speed);
    t.y = clamp(t.y, def.rangeY[0], def.rangeY[1]);

    // 二息ガニは倉庫にたどり着くと食料を抱えて帰る
    if (t.kind === 'twobreath_crab' && Math.hypot(t.x - WAREHOUSE.x, t.y - WAREHOUSE.y) < 0.05) {
      const before = rawFoodTotal(state.warehouse) + preservedFoodTotal(state.warehouse);
      takeFood(state.warehouse, 0.08);
      const stolen = before - (rawFoodTotal(state.warehouse) + preservedFoodTotal(state.warehouse));
      t.fed += stolen;
      state.threatStats.foodStolen += stolen;
      if (stolen <= 0) t.retreating = true;
    }

    // 接触した人間を襲う
    for (const a of humans) {
      if (Math.hypot(a.x - t.x, a.y - t.y) > CONTACT) continue;
      a.sufferCombatAttrition(def.damage);
      a.lastThreatHitTick = state.tick;
      t.fed += t.kind === 'twobreath_crab' ? 0 : def.damage;
      if (t.kind === 'memory_jelly') {
        a.noise = Math.min(100, a.noise + 0.8);
        a.w[3] = clamp(a.w[3] - 0.004, -1, 1);
      }
      break;
    }
  }

  // 人間の応じ方：戦う者は向かって行って傷を与え、それ以外は逃げる
  for (const a of humans) {
    let nearest: Threat | null = null;
    let nd = DEFEND_RADIUS;
    for (const t of state.threats) {
      if (t.retreating) continue;
      const d = Math.hypot(a.x - t.x, a.y - t.y);
      if (d < nd) {
        nd = d;
        nearest = t;
      }
    }
    if (!nearest) continue;
    if (isDefender(a)) {
      if (nd > CONTACT) {
        const step = Math.min(0.006, nd - CONTACT * 0.5);
        a.x += ((nearest.x - a.x) / nd) * step;
        a.y += ((nearest.y - a.y) / nd) * step;
      } else {
        nearest.hp -= 0.6 * a.combatPower * (a.job === 'mercenary' ? 1.5 : 1) * (a.hasWeapon ? 1.5 : 1);
        nearest.lastHitBy = a.id;
      }
    } else if (nd < (warnedOfThreatNear(state, a) ? FLEE_RADIUS_WARNED : FLEE_RADIUS)) {
      const step = 0.005;
      a.x = clamp(a.x - ((nearest.x - a.x) / Math.max(nd, 1e-6)) * step, 0.02, 0.98);
      a.y = clamp(a.y - ((nearest.y - a.y) / Math.max(nd, 1e-6)) * step, 0.3, 0.7);
      // 逃げきれずに捕まった大人は、素手でも抗う
      if (nd < CONTACT && a.workCapacity > 0) nearest.hp -= 0.15 * a.combatPower;
    }
  }

  // 仕留めた脅威は肉になり、帰りきった脅威は姿を消す
  const remaining: Threat[] = [];
  for (const t of state.threats) {
    const def = THREAT_DEFINITIONS[t.kind];
    if (t.hp <= 0) {
      state.threatStats.slain++;
      depositThreatRemains(state, t.kind, t.x, t.y);
      if (def.meat > 0) addFood(state.warehouse, 'meat', def.meat);
      const slayer = state.agents.find((x) => x.id === t.lastHitBy);
      if (slayer) reportDeed(state, slayer, 'threat_slain', def.meat > 0 ? 2 : 1, `#${slayer.id}が${def.label}を仕留めた`, { x: t.x, y: t.y });
      logThreat(state, t.kind, `⚔️【脅威の撃退】人々が${def.label}を仕留め、その肉を倉庫へ運びました。`);
      continue;
    }
    if (t.retreating && t.y >= def.spawnY[1] + 0.04) continue;
    remaining.push(t);
  }
  state.threats = remaining;
}
