/**
 * 自律意思決定ディスパッチおよび山の民・海の民の行動ロジック（DATA_FLOW.md Step 2a〜2d 準拠）
 */

import type { EnvClocks, Point2D } from './types';
import type { SimulationWorldState } from './WorldState';
import type { WorldAgent } from './WorldAgent';
import type { SeededRandom } from '../utils/prng';
import { clamp } from '../utils/math';
import { scaleCount } from '../data/worldScale';
import {
  ABYSSAL_SHED_NOISE,
} from '../data/worldConstants';
import { canReturnHome, feelsExcursionUrge } from './NativeImpulses';
import { behaveHuman } from './HumanBehavior';
import { inscribeSandMandala, inscribeShiohakuCrystal } from '../engine/RecordedMedia';
import { nativePurposeTarget } from './NativeSocialLife';
import { markGuard } from '../engine/ConceptEmergence';
import { feltClimate } from '../engine/space/Perception';
import { noteIgnition, noteLingerDistance } from '../engine/IgnitionFunnel';
import { FERTILE_START_RATIO } from '../data/worldConstants';

/** 山の民：霧の濃い稜線に居続けると体が霧へ寄っていく速さ（霧の濃さ1あたり）と、霧の薄い時に戻る速さ */
const HIGHLANDER_MIST_DRIFT = 0.1;
const HIGHLANDER_MIST_RECOVERY = 0.03;
/** 霧化を避けて留まる高さ（霧の毒の届く 0.26 より下） */
const MIST_SHELTER_Y = 0.32;

/**
 * 個体の代謝更新および目標座標を決定する。
 * 遺物残留個体（remnant）の場合は周囲磁場のみ適用し null を返す。
 */
export function decideAgentTarget(
  agent: WorldAgent,
  env: EnvClocks,
  state: SimulationWorldState,
  rng: SeededRandom
): Point2D {
  // Step 2b: 基本代謝・体温溶解・反逆判定
  // 判断には空間の生の数字ではなく、本人が感じた段を使う（space/Perception）。
  // 体と物質への作用（霧化の進み・霧水の蓄え）は、これまでどおり生の値を使う（docs/3d-perception-and-inspection-fix-2026-12-13.md）
  const { rhythmProgress } = env;
  const felt = feltClimate(agent, env);
  const tideLevel = felt.tide;
  const mistLevel = felt.mist;
  agent.age++;
  if (agent.cooldown > 0) agent.cooldown--;
  agent.energy -= 0.10;
  agent.rebellion = Math.max(0, (agent.rebellion || 0) - 0.015);
  if (agent.attackCooldown > 0) agent.attackCooldown--;

  if (state.returnFailBoost > 0 && agent.id === state.agents[0]?.id) {
    state.returnFailBoost = Math.max(0, state.returnFailBoost - 0.004);
  }

  if (agent.wealth > 0) {
    const meltFactor = agent.species === 'human' ? (agent.hasGloves ? 0.25 : 0.65) : 1.5;
    const before = agent.wealth;
    agent.wealth = Math.max(0, agent.wealth - agent.wealth * 0.0012 * meltFactor);
    if (agent.wealth < 0.05) agent.wealth = 0;
    agent.dayExemptLoss += before - agent.wealth;
  }

  // 海・山の民の文化反抗（種族の戒律への反発は、本人の濁り・残留・好奇心から溜まる）
  if (!agent.isRebel && agent.species !== 'human') {
    if (agent.species === 'abyssal' && agent.noise > 52) {
      agent.rebellion += (1.0 - agent.conformity) * 0.70;
    } else if (agent.species === 'highlander' && (agent.strandedCycles > 0 || agent.curiosity > 0.70)) {
      agent.rebellion += (1.0 - agent.conformity) * 0.50;
    }
    if (agent.rebellion >= 65) {
      agent.triggerRebellion(state);
    }
  }

  // Step 2d: 種族別行動ディスパッチ
  if (agent.species !== 'human') {
    // 生理に差し迫った引きがなければ、引き受けた務め・職へ向かう（3種族の社会形成。NativeSocialLife）
    const purposeful = nativePurposeTarget(agent, env, state, rng);
    if (purposeful) {
      if (agent.species === 'highlander' && agent.etherealness > 0) agent.etherealness = Math.max(0, agent.etherealness - HIGHLANDER_MIST_RECOVERY);
      return purposeful;
    }
  }
  if (agent.species === 'highlander') {
    return behaveHighlander(agent, tideLevel, mistLevel, env.mistLevel, state, rng);
  }
  if (agent.species === 'abyssal') {
    return behaveAbyssal(agent, tideLevel, state, rng);
  }
  return behaveHuman(agent, rhythmProgress, tideLevel, mistLevel, state, rng);
}

function behaveHighlander(
  agent: WorldAgent,
  tideLevel: number,
  mistLevel: number,
  /** 体と物質への作用に使う生の霧の濃さ（判断には使わない） */
  rawMist: number,
  state: SimulationWorldState,
  rng: SeededRandom
): Point2D {
  if (agent.genesis !== 'climbed') return behaveNascentHighlander(agent, state);
  if ((agent.age > agent.maxAge * 0.88 || agent.etherealness > 85)) {
    agent.etherealness += 0.45;
    agent.intent = '霧散葬（山頂の白霧へ還る）';
    return { x: agent.x, y: 0.04 };
  }

  if (agent.isRebel) {
    agent.intent = '文化反抗：無所有を破りタイダルゾーンで活動';
    return {
      x: clamp(0.30 + ((agent.id * 17) % 40) * 0.01 + Math.sin(state.tick * 0.02 + agent.id) * 0.12, 0.15, 0.85),
      y: 0.52 + Math.cos(state.tick * 0.02 + agent.id) * 0.08,
    };
  }

  const currentPhase = tideLevel < 0.48 ? 'low_tide' : 'high_tide';
  if (agent.partnerId === null && currentPhase !== agent.lastCyclePhase) {
    agent.lastCyclePhase = currentPhase;
    if (currentPhase === 'low_tide') {
      if (agent.cycleState === 'home' && feelsExcursionUrge(agent)) {
        agent.cycleState = 'excursion';
      }
    } else if (agent.cycleState === 'excursion' || agent.cycleState === 'stranded') {
      if (!canReturnHome(agent, state)) {
        agent.cycleState = 'stranded';
        agent.strandedCycles++;
        state.strandedEvents++;
        agent.gainTransgression(rng.range(7, 13), state);
      } else {
        agent.cycleState = 'home';
        agent.strandedCycles = 0;
      }
    }
  }

  if (agent.partnerId !== null) {
    agent.intent = 'タイダルゾーンで海の伴侶と寄り添う';
    return { x: 0.32 + (Math.min(agent.id, agent.partnerId) % 5) * 0.09, y: 0.48 };
  }

  if (agent.cycleState === 'excursion' || agent.cycleState === 'stranded') {
    agent.intent = agent.cycleState === 'stranded' ? `帰還失敗・残留中(${agent.strandedCycles}周期目)` : '干潮のタイダルゾーンへ下山';
    return {
      x: clamp(0.22 + ((agent.id * 19) % 56) * 0.01 + Math.sin(state.tick * 0.025 + agent.id) * 0.14, 0.12, 0.88),
      y: 0.46 + Math.cos(state.tick * 0.02 + agent.id) * 0.09,
    };
  }

  if (mistLevel > 0.38) {
    // 山の民は霧が濃いほど多くの霧水を境界へ恵む
    state.kirimizuStock = Math.min(180, state.kirimizuStock + 0.1 * rawMist);
    // 霧から離れて暮らすと決めた山の民（学習の対策）は、霧の毒の届かない低い所に留まる
    const L = agent.learning;
    if (L && L.mistShelterUntil > state.tick && mistLevel <= 0.65) {
      agent.intent = '霧の濃い稜線を避け、低い所で霧水を恵む';
      if (agent.etherealness > 0) agent.etherealness = Math.max(0, agent.etherealness - HIGHLANDER_MIST_RECOVERY);
      return { x: 0.2 + (agent.id % 6) * 0.12, y: MIST_SHELTER_Y };
    }
    // 霧の濃い稜線に居続けると、老いる前でも体が霧へ寄っていく（霧化の進み過ぎ。毒場の印を知っていれば和らぐ）
    agent.etherealness = Math.min(100, agent.etherealness + HIGHLANDER_MIST_DRIFT * rawMist * markGuard(agent, state.tick));
    if (mistLevel > 0.65) {
      agent.intent = '濃霧に乗りタイダルゾーンへ入り込む';
      return {
        x: clamp(0.24 + ((agent.id * 11) % 52) * 0.01 + Math.sin(state.tick * 0.02 + agent.id) * 0.10, 0.12, 0.88),
        y: 0.44 + Math.cos(state.tick * 0.017 + agent.id) * 0.07,
      };
    }
    agent.intent = '白霧と共に境界へ霧水を恵む';
    return { x: 0.2 + (agent.id % 6) * 0.12, y: 0.24 };
  }

  if (agent.etherealness > 0) agent.etherealness = Math.max(0, agent.etherealness - HIGHLANDER_MIST_RECOVERY);
  // 稜線で満ちきった共鳴は砂絵として地に描かれる（描くと力を使う）
  if (agent.energy >= 100 && state.sandArts.length < scaleCount(state.scale, 5)) {
    const art = { x: agent.x, y: agent.y, life: 100 };
    state.sandArts.push(art);
    inscribeSandMandala(state, agent, art);
    agent.energy -= 25;
  }
  agent.energy = Math.min(100, agent.energy + 0.18);
  agent.intent = '無言の稜線で言語外共鳴';
  return {
    x: clamp(agent.x + Math.sin(state.tick * 0.02 + agent.id) * 0.08, 0.08, 0.92),
    y: clamp(0.10 + (agent.id % 4) * 0.04, 0.06, 0.22),
  };
}

function behaveAbyssal(
  agent: WorldAgent,
  tideLevel: number,
  state: SimulationWorldState,
  rng: SeededRandom
): Point2D {
  if (agent.age > agent.maxAge * 0.88 || agent.noise > 94) {
    agent.intent = '沈殿葬（深海大結晶の土台へ同化）';
    return { x: 0.5, y: 0.94 };
  }

  if (agent.isRebel) {
    agent.intent = '文化反抗：同調網を離脱し陸上へ脱走';
    return {
      x: clamp(0.28 + ((agent.id * 23) % 44) * 0.01 + Math.cos(state.tick * 0.02 + agent.id) * 0.12, 0.15, 0.85),
      y: 0.44 + Math.sin(state.tick * 0.02 + agent.id) * 0.08,
    };
  }

  const currentPhase = tideLevel > 0.52 ? 'high_tide' : 'low_tide';
  if (agent.partnerId === null && currentPhase !== agent.lastCyclePhase) {
    agent.lastCyclePhase = currentPhase;
    if (currentPhase === 'high_tide') {
      if (agent.cycleState === 'home' && feelsExcursionUrge(agent)) {
        agent.cycleState = 'excursion';
      }
    } else if (agent.cycleState === 'excursion' || agent.cycleState === 'stranded') {
      if (!canReturnHome(agent, state)) {
        agent.cycleState = 'stranded';
        agent.strandedCycles++;
        state.strandedEvents++;
        agent.gainTransgression(rng.range(7, 13), state);
      } else {
        agent.cycleState = 'home';
        agent.strandedCycles = 0;
      }
    }
  }

  if (agent.partnerId !== null) {
    agent.intent = 'タイダルゾーンで山の伴侶と寄り添う';
    return { x: 0.32 + (Math.min(agent.id, agent.partnerId) % 5) * 0.09, y: 0.50 };
  }

  if (agent.cycleState === 'excursion' || agent.cycleState === 'stranded') {
    // 濁りの溜まった海の民は、越境先の浅瀬でそれを潮珀として吐き出す（濁りが深いほど鉱脈は大きい）
    // 浅瀬の鉱脈がいっぱいで吐き出せなければ、排出が滞る（NativeProblems）
    if (agent.noise >= ABYSSAL_SHED_NOISE && state.shiohakuNodes.length >= scaleCount(state.scale, 30)) agent.shedBlockedTick = state.tick;
    if (agent.noise >= ABYSSAL_SHED_NOISE && state.shiohakuNodes.length < scaleCount(state.scale, 30)) {
      const node = {
        x: clamp(agent.x, 0.15, 0.85),
        y: clamp(agent.y, 0.62, 0.72),
        value: clamp(16 + (agent.noise - ABYSSAL_SHED_NOISE) * 0.5, 16, 26),
      };
      state.shiohakuNodes.push(node);
      inscribeShiohakuCrystal(state, agent, node.x, node.y);
      agent.noise = Math.max(0, agent.noise - 8);
    }
    agent.intent = agent.cycleState === 'stranded' ? `帰還失敗・残留中(${agent.strandedCycles}周期目)` : '満潮のタイダルゾーンへ越境';
    return {
      x: clamp(0.24 + ((agent.id * 23) % 54) * 0.01 + Math.cos(state.tick * 0.025 + agent.id) * 0.14, 0.12, 0.88),
      y: 0.50 + Math.sin(state.tick * 0.02 + agent.id) * 0.09,
    };
  }

  agent.energy = Math.min(100, agent.energy + 0.18);
  agent.noise += 0.14;
  agent.intent = '深海大結晶と記憶振動を同期';
  return { x: 0.5 + Math.cos(state.tick * 0.02 + agent.id) * 0.28, y: 0.88 + Math.sin(agent.id) * 0.05 };
}

/** 原型が人型を成すまで（ティック） */
const PROTOTYPE_TICKS = 30;
/** 潮珀（鉱脈・海の民）に触れて意識が満ちる速さ（1ティック）と、触れているとみなす距離 */
const AWARENESS_RATE = 0.03;
const AWARENESS_TOUCH = 0.07;
/** 山を登り終えたとみなす高さ */
const CLIMBED_Y = 0.28;
/** 意識を得たばかりの山の民が、登り始める前に潮間帯で海の民のそばに佇む長さ（ティック） */
const CONSCIOUS_LINGER = 70;

/**
 * 生まれたばかりの山の民（性質定義 9-2）：原型は霧のなかに漂い、やがて人型を成し、潮珀に触れながら意識を持つ。
 * 意識を持った山の民は山を登り、風化を望む。登る前に海の民と結ばれれば、その子が混血（人間）になる（伴侶がいる間は留まる）
 */
function behaveNascentHighlander(agent: WorldAgent, state: SimulationWorldState): Point2D {
  if (agent.genesis === 'prototype') {
    agent.intent = '霧と潮珀の原型（形を成しつつある）';
    agent.genesisTimer++;
    if (agent.genesisTimer >= PROTOTYPE_TICKS) {
      agent.genesis = 'humanoid';
      agent.role = '山の民（人型を成したばかり）';
      noteIgnition(state, '人型になった');
    }
    return { x: agent.x, y: agent.y - 0.002 };
  }
  if (agent.genesis === 'humanoid') {
    agent.intent = '潮珀に触れ、意識を得ようとしている';
    let target: { x: number; y: number } | null = null;
    let best = Infinity;
    for (const n of state.shiohakuNodes) {
      const d = Math.hypot(n.x - agent.x, n.y - agent.y);
      if (d < best) {
        best = d;
        target = n;
      }
    }
    for (const o of state.agents) {
      if (o.species !== 'abyssal') continue;
      const d = Math.hypot(o.x - agent.x, o.y - agent.y);
      if (d < best) {
        best = d;
        target = o;
      }
    }
    if (best <= AWARENESS_TOUCH) agent.awareness = Math.min(1, agent.awareness + AWARENESS_RATE);
    noteIgnition(state, best <= AWARENESS_TOUCH ? '人型:潮珀か海の民に触れたTick' : '人型:触れていないTick');
    if (agent.awareness >= 1) {
      agent.genesis = 'conscious';
      agent.genesisTimer = 0;
      agent.role = '山の民（意識を得たばかり・登る前）';
      noteIgnition(state, '意識を得た');
      noteIgnition(state, agent.isFertile ? '意識を得た時:子を持てる年齢' : agent.age < agent.maxAge * FERTILE_START_RATIO ? '意識を得た時:子を持てる年齢の前' : '意識を得た時:子を持てる年齢の後');
      noteIgnition(state, '意識を得た時の年齢比の和', agent.age / Math.max(1, agent.maxAge));
    }
    return target ? { x: target.x, y: target.y } : { x: agent.x, y: 0.5 };
  }
  // conscious：伴侶がいれば潮間帯に留まり、いなければ山を登る
  if (agent.partnerId !== null) {
    noteIgnition(state, '意識:伴侶と留まるTick');
    agent.intent = '登る前に結ばれた海の民のそばに留まる';
    const p = state.agents.find((o) => o.id === agent.partnerId);
    return p ? { x: p.x, y: p.y } : { x: agent.x, y: agent.y };
  }
  // 意識を得たばかりの間は、意識を与えた潮珀の主（海の民）のそばに佇む。その間に結ばれなければ山を登る
  agent.genesisTimer++;
  if (agent.genesisTimer === CONSCIOUS_LINGER) noteIgnition(state, '意識:伴侶なく佇み終えた');
  if (agent.genesisTimer < CONSCIOUS_LINGER) {
    noteIgnition(state, '意識:佇むTick');
    if (agent.isFertile) noteIgnition(state, '意識:佇むTick:本人が子を持てる年齢');
    let near: WorldAgent | null = null;
    let best = Infinity;
    for (const o of state.agents) {
      if (o.species !== 'abyssal' || o.partnerId !== null) continue;
      const d = Math.hypot(o.x - agent.x, o.y - agent.y);
      if (d < best) {
        best = d;
        near = o;
      }
    }
    if (near) {
      noteIgnition(state, '意識:佇むTick:無伴侶の海の民へ向かった');
      if (near.sex !== agent.sex) noteIgnition(state, '意識:佇むTick:向かった相手が異性');
      if (near.isFertile) noteIgnition(state, '意識:佇むTick:向かった相手が子を持てる年齢');
      noteLingerDistance(state, agent, best * state.scale.sizeM);
      agent.intent = '意識を得たばかり、海の民のそばに佇む';
      return { x: near.x, y: near.y };
    }
  }
  if (agent.y <= CLIMBED_Y) {
    noteIgnition(state, '意識:伴侶なく登り終えた');
    agent.genesis = 'climbed';
    agent.role = '山の民';
    agent.cycleState = 'home';
  }
  agent.intent = '意識を得て、風化を望み山を登る';
  return { x: agent.x, y: 0.15 };
}
