/**
 * 個体間の認知重力相互作用・斥力・W伝播・反逆蓄積・ボンディング・物理移動（DATA_FLOW.md Step 2e〜2f 準拠）
 */

import type { EnvClocks, Point2D } from './types';
import { HUMAN_BOND_THRESHOLD } from '../data/worldConstants';
import type { SimulationWorldState } from './WorldState';
import { isWarEraActive } from './WorldState';
import type { WorldAgent } from './WorldAgent';
import type { SeededRandom } from '../utils/prng';
import { calcAffinity, clamp } from '../utils/math';
import { humanBondingAllowed } from '../engine/PopulationCarryingCapacity';

/** legacy の世界の1辺（m）。人と人の距離の定数はこの広さで決めてある */
const LEGACY_SIDE_M = 1600;

/**
 * ターゲットへの推進力・近傍個体との相互作用・座標更新・境界越境判定を適用する
 */
export function applyAgentInteractionsAndMovement(
  agent: WorldAgent,
  target: Point2D,
  env: EnvClocks,
  state: SimulationWorldState,
  rng: SeededRandom
): void {
  const allAgents = state.agents;
  const isPrimordialEra = state.legendStatuses['phase4_done'] === true;
  const isDeclineEra =
    state.activeBranchIds.has('utopia_architect') ||
    state.activeBranchIds.has('bloodline_tyrant');
  const isWarEra = isWarEraActive(state);

  const dx = target.x - agent.x;
  const dy = target.y - agent.y;
  const dist = Math.hypot(dx, dy) || 0.001;
  const speed =
    (agent.isImmortal ? 0.0055 : agent.saltLevel > 30 ? 0.0024 : 0.0045) *
    (agent.speedFactor || 1);

  if (dist > 0.015) {
    agent.vx += (dx / dist) * speed;
    agent.vy += (dy / dist) * speed;
  }

  const myRepel = agent.getRepulsion();
  // 距離を実寸で扱う規模では、人と人の距離（影響圏・間合い・伴侶との距離）を legacy の1辺1600m と同じメートルに揃える
  const k = state.scale.physicalDistances ? LEGACY_SIDE_M / state.scale.sizeM : 1;
  const influenceRadius = 0.075 * Math.sqrt(Math.max(0.1, agent.scaleFactor)) * k;
  const maxCheckBox = Math.max(0.09 * k, influenceRadius);
  // どの作用も届かない距離（影響圏・いちばん広い間合い・戦乱の摩耗のうち最大）。これより遠い相手は近似率も計算せず飛ばす
  const reach = Math.max(influenceRadius, 0.052 * myRepel * k, 0.045 * k);

  // 個体が多い規模では、空間の区切りで近くの候補だけを調べる（順番は全員を調べるときと同じ）
  const candidates = state.agentGrid ? state.agentGrid.candidates(agent.x, agent.y, maxCheckBox + 0.05 * k) : allAgents;
  for (let i = 0; i < candidates.length; i++) {
    const other = candidates[i];
    if (other.id === agent.id) continue;

    const odx = other.x - agent.x;
    const ody = other.y - agent.y;
    if (Math.abs(odx) > maxCheckBox || Math.abs(ody) > maxCheckBox) continue;

    const odist = Math.hypot(odx, ody) || 0.001;
    if (odist >= reach && agent.partnerId !== other.id) continue;
    const aff = calcAffinity(agent.w, other.w);
    const isCrossSpecies =
      agent.species !== other.species &&
      ((agent.species === 'highlander' && other.species === 'abyssal') ||
        (agent.species === 'abyssal' && other.species === 'highlander'));

    // 伴侶との接近維持
    if (agent.partnerId === other.id) {
      if (odist > 0.022 * k) {
        agent.vx += (odx / odist) * 0.0032;
        agent.vy += (ody / odist) * 0.0032;
      }
      continue;
    }

    // 精神的近似率と w4 斥力に基づくパーソナルスペース反発
    const minSpace = (0.020 + (1 - aff) * 0.032) * myRepel * k;
    if (odist < minSpace) {
      const push = ((minSpace - odist) / minSpace) * 0.0030 * myRepel;
      agent.vx -= (odx / odist) * push;
      agent.vy -= (ody / odist) * push;
    }

    // 影響圏内での W 伝播・反逆思想蓄積・滞在ボンディング
    // 隠れ里の遺民どうしは、衰退期にも静寂期にも人として交わり続ける（CivilizationSystem）
    if (odist < influenceRadius && ((!isPrimordialEra && !isDeclineEra) || (agent.holdout && other.holdout))) {
      const bothStranded =
        agent.cycleState === 'stranded' && other.cycleState === 'stranded';
      const tidalPair =
        bothStranded ||
        ((agent.cycleState === 'stranded' || other.cycleState === 'stranded') &&
          agent.getZone() === 'tidal' &&
          other.getZone() === 'tidal');
      const transferRate =
        isCrossSpecies && tidalPair ? 0.03 : 0.0020 * agent.scaleFactor;

      for (let k = 0; k < 4; k++) {
        other.w[k] = clamp(other.w[k] + (agent.w[k] - other.w[k]) * transferRate, -1, 1);
      }

      // 理不尽の蓄積：低近似（aff < 0.25）× 高w4 で自種族への反逆思想が育つ
      if ((agent.species === 'highlander' || agent.species === 'abyssal') && aff < 0.25) {
        const w4Factor = 0.4 + 0.6 * Math.max(0, agent.w[3]);
        agent.rebellion = clamp(
          (agent.rebellion || 0) + (0.25 - aff) * 1.4 * w4Factor,
          0,
          100
        );
      }

      // 異種間（海×山）の取り残され滞在ボンディング
      if (isCrossSpecies && tidalPair && odist < 0.085 * k) {
        agent.gainTransgression(rng.range(0.3, 0.8), state);
        if (
          !state.rediffDone &&
          !agent.formerHuman &&
          !other.formerHuman &&
          agent.partnerId === null &&
          other.partnerId === null &&
          agent.canConceiveWith(other) &&
          agent.cooldown === 0 &&
          other.cooldown === 0
        ) {
          agent.bondTimer += (0.35 + aff * 1.7) * (bothStranded ? 1 : 0.6);
          if (agent.bondTimer >= 20) {
            agent.partnerId = other.id;
            other.partnerId = agent.id;
            agent.bondTimer = 0;
            other.bondTimer = 0;
            agent.gestationTimer = 0;
          }
        }
      }

      // 人間同士の滞在ボンディング（w4 > 0 が少子化ゲートとして機能。刹那・無関心の w4 < 0 では誰とも結ばれない）
      if (
        agent.species === 'human' &&
        other.species === 'human' &&
        odist < 0.085 * k &&
        !agent.isLegend &&
        !other.isLegend
      ) {
        const heritageSim = 1.0 - Math.abs(agent.heritage - other.heritage) * 0.5;
        const effectiveAff = clamp(aff * 0.65 + heritageSim * 0.35, 0, 1);

        if (
          (!state.rediffDone || (agent.holdout && other.holdout)) &&
          humanBondingAllowed(state.maternalFoodRegime) &&
          agent.partnerId === null &&
          other.partnerId === null &&
          agent.canConceiveWith(other) &&
          agent.w[3] > 0 &&
          other.w[3] > 0 &&
          agent.cooldown === 0 &&
          other.cooldown === 0
        ) {
          agent.bondTimer += (0.5 + effectiveAff) * (1.2 + heritageSim * 0.8);
          if (agent.bondTimer >= HUMAN_BOND_THRESHOLD) {
            agent.partnerId = other.id;
            other.partnerId = agent.id;
            agent.bondTimer = 0;
            other.bondTimer = 0;
            agent.gestationTimer = 0;
            other.gestationTimer = 0;
          }
        }
      }
    }

    // 第V期戦乱中の異種近接摩耗
    if (odist < 0.045 * k && isWarEra && agent.species !== other.species && !other.isLegend) {
      other.sufferCombatAttrition(0.85);
      agent.noise += 0.35;
    }
  }

  // 速度減衰と座標クランプ
  agent.vx *= 0.84;
  agent.vy *= 0.84;
  agent.x = clamp(agent.x + agent.vx, 0.04, 0.96);
  agent.y = clamp(agent.y + agent.vy, 0.04, 0.96);

  // Step 2f: 領域越境カウントと境界事故（半塩化・白霧失語）
  const currentZone = agent.getZone();
  if (currentZone !== agent.lastZone) {
    agent.transgressionCount++;
    state.totalTransgressions++;
    agent.gainTransgression(rng.range(6, 11), state);
    agent.lastZone = currentZone;
  }

  if (agent.species === 'human' && !agent.isLegend && !agent.isImmortal) {
    if (agent.y > 0.70 && env.tideLevel > 0.60) {
      agent.saltLevel += 0.85;
      agent.noise += 0.4;
      agent.gainTransgression(0.5, state);
    }
    if (agent.y < 0.26 && env.mistLevel > 0.45 && !agent.isMute) {
      agent.isMute = true;
      state.muteEvents++;
      agent.w[1] = -0.85;
      agent.noise = 0;
      agent.gainTransgression(20, state);
    }
  }
}
