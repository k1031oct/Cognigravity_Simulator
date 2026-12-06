/**
 * 自律意思決定ディスパッチおよび山の民・海の民の行動ロジック（DATA_FLOW.md Step 2a〜2d 準拠）
 */

import type { EnvClocks, Point2D } from './types';
import type { SimulationWorldState } from './WorldState';
import { isWarEraActive } from './WorldState';
import type { WorldAgent } from './WorldAgent';
import type { SeededRandom } from '../utils/prng';
import { clamp } from '../utils/math';
import {
  ABYSSAL_SHED_NOISE,
  EXCURSION_URGE_BASE,
  EXCURSION_URGE_CURIOSITY,
  FRONT_ENERGY_LOSS,
  FRONT_NOISE_GAIN,
  RETURN_REACH,
  TYRANT_BOND_CEILING,
  UTOPIA_BOND_FLOOR,
} from '../data/worldConstants';
import { behaveHuman } from './HumanBehavior';

/**
 * 個体の代謝更新および目標座標を決定する。
 * 遺物残留個体（remnant）の場合は周囲磁場のみ適用し null を返す。
 */
export function decideAgentTarget(
  agent: WorldAgent,
  env: EnvClocks,
  state: SimulationWorldState,
  rng: SeededRandom
): Point2D | null {
  const isPrimordialEra = state.legendStatuses['phase4_done'] === true;

  // Step 2a: 永続残留遺物の思考磁場
  if (agent.legendState === 'remnant') {
    agent.vx = 0;
    agent.vy = 0;
    if (!isPrimordialEra) {
      const influenceRadius = 0.09;
      for (let i = 0; i < state.agents.length; i++) {
        const other = state.agents[i];
        if (other.id === agent.id || other.legendState === 'remnant') continue;
        if (
          Math.abs(other.x - agent.x) > influenceRadius ||
          Math.abs(other.y - agent.y) > influenceRadius
        ) {
          continue;
        }
        if (Math.hypot(other.x - agent.x, other.y - agent.y) < influenceRadius) {
          for (let k = 0; k < 4; k++) {
            other.w[k] = clamp(other.w[k] + (agent.w[k] - other.w[k]) * 0.004, -1, 1);
          }
          if (agent.branchId === 'spiral_admiral' && other.species === 'human') {
            other.noise += 0.25;
          }
        }
      }
    }
    return null;
  }

  // Step 2b: 基本代謝・体温溶解・反逆判定
  const { dayProgress, tideLevel, mistLevel } = env;
  agent.age++;
  if (agent.cooldown > 0) agent.cooldown--;
  agent.energy -= agent.isImmortal ? 0.04 : 0.10;
  agent.rebellion = Math.max(0, (agent.rebellion || 0) - 0.015);
  if (agent.attackCooldown > 0) agent.attackCooldown--;

  if (state.returnFailBoost > 0 && agent.id === state.agents[0]?.id) {
    state.returnFailBoost = Math.max(0, state.returnFailBoost - 0.004);
  }

  if (agent.species === 'human' && agent.wealth > 0) {
    const meltFactor = agent.hasGloves ? 0.25 : 0.65;
    agent.wealth = Math.max(0, agent.wealth - agent.wealth * 0.0012 * meltFactor);
  }

  const isDeclineEra =
    state.activeBranchIds.has('utopia_architect') ||
    state.activeBranchIds.has('bloodline_tyrant');

  if (!agent.isLegend && !agent.isRebel && !isPrimordialEra && !isDeclineEra) {
    if (agent.species === 'abyssal' && agent.noise > 52) {
      agent.rebellion += (1.0 - agent.conformity) * 0.70;
    } else if (agent.species === 'highlander' && (agent.strandedCycles > 0 || agent.curiosity > 0.70)) {
      agent.rebellion += (1.0 - agent.conformity) * 0.50;
    } else if (agent.species === 'human' && agent.noise > 65) {
      agent.rebellion += (1.0 - agent.conformity) * 0.45;
    }
    if (agent.rebellion >= 65) {
      agent.triggerRebellion(state);
    }
  }

  // Step 2c: 戦乱期・衰退期の時代環境効果
  const isWarEra = isWarEraActive(state);
  if (isWarEra && !agent.isLegend) {
    const inBattleZone = agent.y > 0.24 && agent.y < 0.72;
    if (inBattleZone) {
      // 前線が混み合うほど消耗は激しくなる
      const pressure = frontPressure(state);
      agent.energy -= FRONT_ENERGY_LOSS * pressure;
      agent.noise += FRONT_NOISE_GAIN * pressure;
    }
  }

  if (isDeclineEra && !isPrimordialEra && !agent.isLegend) {
    agent.energy = Math.min(100, agent.energy + 0.12);
    if (state.activeBranchIds.has('utopia_architect')) {
      agent.w[3] = clamp(agent.w[3] - 0.0040, -0.95, 1);
    } else {
      agent.w[1] = clamp(agent.w[1] + 0.004, -1, 1);
    }
    // 大潮律の時代は他者への関心（w4）が、老王の時代は猜疑（w2）が絆を蝕み、限界を超えた者から破局する
    const bondBroken = state.activeBranchIds.has('utopia_architect')
      ? agent.w[3] < UTOPIA_BOND_FLOOR
      : agent.w[1] > TYRANT_BOND_CEILING;
    if (agent.partnerId !== null && bondBroken) {
      // 破局直後の者は恨みを抱え、しばらく潮だまりの決闘に応じる（v3_5.md 5.1）
      if (agent.species === 'human') agent.grudgeUntil = state.tick + 160;
      agent.partnerId = null;
      agent.gestationTimer = 0;
    }
    if (agent.species === 'highlander') agent.etherealness += 0.28;
    if (agent.species === 'abyssal') agent.noise += 0.28;
  }

  // 共通レジェンド炉心潜行ハンドリング
  if (agent.isLegend && agent.fateType === 'core_melt') {
    if (state.currentPhaseIdx >= 3 || agent.age > agent.maxAge * 0.65) {
      agent.intent = '結晶を溶かすため深海熱水炉心へ潜行';
      return { x: 0.5, y: 0.96 };
    }
    agent.intent = '不死の呪いを背負い戦場を逆行';
    return { x: 0.5 + Math.sin(state.tick * 0.03) * 0.35, y: 0.84 };
  }

  // Step 2d: 種族別行動ディスパッチ
  if (agent.species === 'highlander') {
    return behaveHighlander(agent, tideLevel, mistLevel, isPrimordialEra, isDeclineEra, state, rng);
  }
  if (agent.species === 'abyssal') {
    return behaveAbyssal(agent, tideLevel, isPrimordialEra, isDeclineEra, state, rng);
  }
  return behaveHuman(agent, dayProgress, tideLevel, mistLevel, state, rng);
}

function behaveHighlander(
  agent: WorldAgent,
  tideLevel: number,
  mistLevel: number,
  isPrimordialEra: boolean,
  isDeclineEra: boolean,
  state: SimulationWorldState,
  rng: SeededRandom
): Point2D {
  if (agent.isLegend && agent.fateType === 'wind_dispersal') {
    if (agent.age > agent.maxAge * 0.80) {
      agent.intent = '使命を終え白霧の山頂へ歩き出す（風化の旅）';
      return { x: 0.5, y: 0.03 };
    }
    agent.intent = '境界で新たな秩序を導く';
    return { x: 0.5 + Math.cos(state.tick * 0.015) * 0.25, y: 0.36 };
  }

  if (isPrimordialEra) {
    if (agent.age > agent.maxAge * 0.88) {
      agent.etherealness += 0.5;
      agent.intent = '原初の山：静寂の風化へ還る';
      return { x: agent.x, y: 0.05 };
    }
    agent.energy = Math.min(100, agent.energy + 0.2);
    agent.intent = '原初の山：無言の稜線で静かに息づく';
    return {
      x: clamp(0.15 + ((agent.id * 13) % 70) * 0.01 + Math.sin(state.tick * 0.015 + agent.id) * 0.06, 0.08, 0.92),
      y: clamp(0.10 + (agent.id % 4) * 0.035, 0.06, 0.22),
    };
  }

  if (!agent.isLegend && (agent.age > agent.maxAge * 0.88 || agent.etherealness > 85)) {
    agent.etherealness += 0.45;
    agent.intent = '霧散葬（山頂の白霧へ還る）';
    return { x: agent.x, y: 0.04 };
  }

  if (!agent.isLegend && agent.isRebel && !isDeclineEra) {
    agent.intent = '文化反抗：無所有を破りタイダルゾーンで活動';
    return {
      x: clamp(0.30 + ((agent.id * 17) % 40) * 0.01 + Math.sin(state.tick * 0.02 + agent.id) * 0.12, 0.15, 0.85),
      y: 0.52 + Math.cos(state.tick * 0.02 + agent.id) * 0.08,
    };
  }

  const currentPhase = tideLevel < 0.48 ? 'low_tide' : 'high_tide';
  if (!agent.isLegend && !isDeclineEra && agent.partnerId === null && currentPhase !== agent.lastCyclePhase) {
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

  if (!agent.isLegend && !isDeclineEra && (agent.cycleState === 'excursion' || agent.cycleState === 'stranded')) {
    agent.intent = agent.cycleState === 'stranded' ? `帰還失敗・残留中(${agent.strandedCycles}周期目)` : '干潮のタイダルゾーンへ下山';
    return {
      x: clamp(0.22 + ((agent.id * 19) % 56) * 0.01 + Math.sin(state.tick * 0.025 + agent.id) * 0.14, 0.12, 0.88),
      y: 0.46 + Math.cos(state.tick * 0.02 + agent.id) * 0.09,
    };
  }

  if (mistLevel > 0.38) {
    // 山の民は霧が濃いほど多くの霧水を境界へ恵む
    state.kirimizuStock = Math.min(180, state.kirimizuStock + 0.1 * mistLevel);
    if (mistLevel > 0.65 && !isDeclineEra) {
      agent.intent = '濃霧に乗りタイダルゾーンへ入り込む';
      return {
        x: clamp(0.24 + ((agent.id * 11) % 52) * 0.01 + Math.sin(state.tick * 0.02 + agent.id) * 0.10, 0.12, 0.88),
        y: 0.44 + Math.cos(state.tick * 0.017 + agent.id) * 0.07,
      };
    }
    agent.intent = '白霧と共に境界へ霧水を恵む';
    return { x: 0.2 + (agent.id % 6) * 0.12, y: 0.24 };
  }

  // 稜線で満ちきった共鳴は砂絵として地に描かれる（描くと力を使う）
  if (agent.energy >= 100 && state.sandArts.length < 5) {
    state.sandArts.push({ x: agent.x, y: agent.y, life: 100 });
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
  isPrimordialEra: boolean,
  isDeclineEra: boolean,
  state: SimulationWorldState,
  rng: SeededRandom
): Point2D {
  if (agent.isLegend) {
    if (agent.fateType === 'final_shore') {
      agent.intent = '最後の観測者として終焉を見届ける';
      return { x: 0.5 + Math.sin(state.tick * 0.01) * 0.35, y: 0.5 + Math.cos(state.tick * 0.008) * 0.38 };
    }
    agent.intent = '深淵の意志を体現し境界へ干渉';
    return { x: 0.5 + Math.cos(state.tick * 0.025) * 0.3, y: 0.64 };
  }

  if (isPrimordialEra) {
    agent.energy = Math.min(100, agent.energy + 0.2);
    agent.noise += 0.15;
    agent.intent = '原初の海：深淵の波の中で静かに環流';
    return { x: 0.5 + Math.cos(state.tick * 0.015 + agent.id) * 0.32, y: 0.85 + Math.sin(agent.id) * 0.06 };
  }

  if (agent.age > agent.maxAge * 0.88 || agent.noise > 94) {
    agent.intent = '沈殿葬（深海大結晶の土台へ同化）';
    return { x: 0.5, y: 0.94 };
  }

  if (agent.isRebel && !isDeclineEra) {
    agent.intent = '文化反抗：同調網を離脱し陸上へ脱走';
    return {
      x: clamp(0.28 + ((agent.id * 23) % 44) * 0.01 + Math.cos(state.tick * 0.02 + agent.id) * 0.12, 0.15, 0.85),
      y: 0.44 + Math.sin(state.tick * 0.02 + agent.id) * 0.08,
    };
  }

  const currentPhase = tideLevel > 0.52 ? 'high_tide' : 'low_tide';
  if (!isDeclineEra && agent.partnerId === null && currentPhase !== agent.lastCyclePhase) {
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

  if (!isDeclineEra && (agent.cycleState === 'excursion' || agent.cycleState === 'stranded')) {
    // 濁りの溜まった海の民は、越境先の浅瀬でそれを潮珀として吐き出す（濁りが深いほど鉱脈は大きい）
    if (agent.noise >= ABYSSAL_SHED_NOISE && state.shiohakuNodes.length < 30) {
      state.shiohakuNodes.push({
        x: clamp(agent.x, 0.15, 0.85),
        y: clamp(agent.y, 0.62, 0.72),
        value: clamp(16 + (agent.noise - ABYSSAL_SHED_NOISE) * 0.5, 16, 26),
      });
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

/** 潮の変わり目ごとに越境の衝動を溜め、満ちた時に越境へ出る */
function feelsExcursionUrge(agent: WorldAgent): boolean {
  agent.excursionUrge += EXCURSION_URGE_BASE + agent.curiosity * EXCURSION_URGE_CURIOSITY;
  if (agent.excursionUrge < 1) return false;
  agent.excursionUrge -= 1;
  return true;
}

/** 潮が変わった時、故郷までの距離を残りの体力で帰りきれるか */
function canReturnHome(agent: WorldAgent, state: SimulationWorldState): boolean {
  const homeY = agent.species === 'highlander' ? 0.15 : 0.88;
  const strain = Math.abs(agent.y - homeY) / Math.max(0.05, agent.energy / 100);
  return strain <= RETURN_REACH * (1 - state.returnFailBoost);
}

let frontCache = { tick: -1, state: null as SimulationWorldState | null, value: 0 };

/** 前線（潮間帯）の混み具合 0〜1.5：前線にいる者の割合の2倍 */
function frontPressure(state: SimulationWorldState): number {
  if (frontCache.tick === state.tick && frontCache.state === state) return frontCache.value;
  let total = 0;
  let front = 0;
  for (const a of state.agents) {
    if (a.isLegend || a.legendState === 'remnant') continue;
    total++;
    if (a.y > 0.24 && a.y < 0.72) front++;
  }
  const value = total > 0 ? Math.min(1.5, (front / total) * 2) : 0;
  frontCache = { tick: state.tick, state, value };
  return value;
}
