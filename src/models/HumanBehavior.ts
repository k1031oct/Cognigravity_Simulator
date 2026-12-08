/**
 * 人間（Human）の昼夜生活周期・施設利用・職能別行動ロジック（DATA_FLOW.md Step 2d 準拠）
 */

import type { Point2D } from './types';
import { preservedFoodTotal, rawFoodTotal, takeFood } from './EcosystemGrid';
import type { SimulationWorldState } from './WorldState';
import { isWarEraActive } from './WorldState';
import type { WorldAgent } from './WorldAgent';
import type { SeededRandom } from '../utils/prng';
import { clamp } from '../utils/math';
import { getJobDefinition } from '../data/ecologyAndIndustries';
import {
  COGNITIVE_GRAVITY_SCALE,
  CRAFT_PROGRESS_PER_TICK,
  FIELD_TRANSGRESSION,
  MEAN_CURIOSITY,
  PATROL_TRANSGRESSION,
  TAVERN_TRANSGRESSION,
} from '../data/worldConstants';
import { applyLifestyleDay } from './LifestyleFeedback';
import { SALT_CURE_FEE, isSavingForMission } from '../engine/MissionSystem';
import { priceRatio } from '../engine/MarketPrices';
import { checkMisledByRumor, recalledVeinTarget } from '../engine/InformationPropagation';
import { TOOL_WORK_BONUS } from '../data/worldConstants';
import { outlyingGatheringPlace } from '../engine/TerritorySystem';
import { scaledDistance } from '../data/worldScale';

/**
 * 人間個体の次の目標座標および施設利用・採掘・クラフト効果を計算する
 */
export function behaveHuman(
  agent: WorldAgent,
  rhythmProgress: number,
  tideLevel: number,
  mistLevel: number,
  state: SimulationWorldState,
  rng: SeededRandom
): Point2D {
  const allAgents = state.agents;
  if (agent.isLegend) {
    if (agent.fateType === 'final_shore') {
      agent.intent = '最後の観測者として終焉を見届ける';
      return {
        x: 0.5 + Math.sin(state.tick * 0.01) * 0.35,
        y: 0.5 + Math.cos(state.tick * 0.008) * 0.38,
      };
    }
    if (agent.fateType === 'wind_dispersal' && agent.age > agent.maxAge * 0.80) {
      agent.intent = '山頂の白霧へ歩き出す（風化の旅）';
      return { x: 0.5, y: 0.03 };
    }
    if (agent.branchId === 'silent_saint') {
      for (let i = 0; i < allAgents.length; i++) {
        const a = allAgents[i];
        if (Math.abs(a.x - agent.x) < 0.2 && Math.abs(a.y - agent.y) < 0.2) {
          a.noise = Math.max(0, a.noise - 2);
          a.isImmortal = false;
        }
      }
    }
    agent.intent = `${agent.name}として時代の磁場を放つ`;
    return { x: 0.45 + Math.sin(state.tick * 0.015 + agent.id) * 0.15, y: 0.46 };
  }

  if (agent.isImmortal) {
    agent.intent = '不死の結晶兵として境界を徘徊';
    // 総力戦の戦火が続く間、結晶兵は敵味方を問わず近傍の生身個体を蹂躙・消耗させる
    if (agent.role === '不死の結晶兵' && isWarEraActive(state)) {
      for (const other of allAgents) {
        if (other.id === agent.id || other.isLegend || other.isImmortal) continue;
        if (Math.hypot(other.x - agent.x, other.y - agent.y) < 0.055) {
          other.sufferCombatAttrition(0.22);
          other.noise = clamp(other.noise + 0.18, 0, 100);
          other.gainTransgression(0.08, state);
        }
      }
    }
    return {
      x: 0.5 + Math.sin(state.tick * 0.03 + agent.id) * 0.38,
      y: 0.55 + Math.cos(agent.id) * 0.2,
    };
  }

  if (agent.partnerId !== null) {
    agent.intent = '伴侶と境界の営みを共にする';
    return { x: 0.32 + (Math.min(agent.id, agent.partnerId) % 5) * 0.09, y: 0.49 };
  }

  if (agent.energy < 35) {
    const wh = state.warehouse;
    // 課題のために貯めている間は、倒れそうなほど疲れていなければ酒場の一皿を控える
    const thrifty = isSavingForMission(agent) && agent.energy >= 20;
    if (!thrifty && agent.wealth >= 6 && rawFoodTotal(wh) + preservedFoodTotal(wh) >= 0.25) {
      agent.intent = '酒場で塩魚と山菜を摂取';
      if (Math.hypot(agent.x - 0.50, agent.y - 0.48) < 0.06) {
        agent.spend(6);
        // 酒場の一皿（日々の食事とは別の滋養食）。生食料から先に使う
        takeFood(wh, 0.25);
        agent.energy = Math.min(100, agent.energy + 38);
        applyLifestyleDay(agent, 'tavern', state.tick);
      }
      return { x: 0.50, y: 0.48 };
    }
    agent.intent = '高床の自宅で睡眠回復';
    if (Math.hypot(agent.x - agent.homeX, agent.y - agent.homeY) < 0.05) {
      agent.energy = Math.min(100, agent.energy + 0.55);
    }
    return { x: agent.homeX, y: agent.homeY };
  }

  const behavior = agent.job ? getJobDefinition(agent.job).behavior : null;

  if (agent.saltLevel >= 25 && agent.job !== 'salt_scraper') {
    agent.intent = '塩剥ぎ診療所で結晶除去';
    if (Math.hypot(agent.x - 0.80, agent.y - 0.38) < 0.06) {
      const healer = allAgents.find((a) => a.job === 'salt_scraper');
      agent.saltLevel = Math.max(0, agent.saltLevel - (healer ? 0.95 : 0.35));
      if (agent.saltLevel === 0) {
        const fee = agent.spend(SALT_CURE_FEE);
        if (healer) healer.wealth += fee;
      }
    }
    return { x: 0.80, y: 0.38 };
  }

  // 霧水は「濁りを晴らす」課題として市場で買う（MissionSystem）。耐えがたい濁りのときだけ神殿へ駆け込む
  if (agent.noise >= 85 && state.kirimizuStock > 0 && agent.wealth >= 8) {
    agent.intent = '神殿で霧水を買い思考を浄化';
    if (Math.hypot(agent.x - 0.20, agent.y - 0.36) < 0.06) {
      agent.spend(8);
      state.kirimizuStock--;
      agent.noise = Math.max(0, agent.noise - 45);
      agent.w[0] = clamp(agent.w[0] + 0.035, -1, 1);
      agent.w[2] = clamp(agent.w[2] - 0.030, -1, 1);
    }
    return { x: 0.20, y: 0.36 };
  }

  if (agent.humanAutonomy < 0.72) {
    if (agent.heritage < -0.25 && mistLevel > 0.32) {
      agent.intent = '山寄り混血周期：白霧に引かれ山麓へ';
      agent.w[0] = clamp(agent.w[0] + 0.004, -1, 1);
      agent.w[1] = clamp(agent.w[1] - 0.005, -1, 1);
      const spot = { x: 0.25 + (agent.id % 5) * 0.12, y: 0.27 };
      if (Math.hypot(agent.x - spot.x, agent.y - spot.y) < 0.06) {
        applyLifestyleDay(agent, 'mist_bath', state.tick);
      }
      return spot;
    }
    if (agent.heritage > 0.25 && tideLevel > 0.50) {
      agent.intent = '海寄り混血周期：満潮の水辺へ引き寄せ';
      agent.w[1] = clamp(agent.w[1] + 0.003, -1, 1);
      agent.w[2] = clamp(agent.w[2] + 0.005, -1, 1);
      return { x: 0.3 + (agent.id % 5) * 0.1, y: 0.67 };
    }
  } else {
    if (rhythmProgress < 0.22 || rhythmProgress > 0.82) {
      agent.intent = '独自人間周期[夜]：高床の自宅で休息';
      agent.energy = Math.min(100, agent.energy + 0.35);
      return { x: agent.homeX, y: agent.homeY };
    }
    if (rhythmProgress >= 0.62 && rhythmProgress <= 0.82) {
      // 酒場から離れた集落・街に住む人は、自分の領域の集まり場で夕べを過ごす
      const square = outlyingGatheringPlace(state, agent);
      if (square) {
        agent.intent = `独自人間周期[夕]：${square.baseName}の集まり場で社交`;
        agent.noise = Math.max(0, agent.noise - 0.12);
        agent.w[1] = clamp(agent.w[1] + 0.005, -1, 1);
        const spread = Math.min(square.radius, scaledDistance(state.scale, 0.13, 40));
        return {
          x: square.x + Math.cos(agent.id * 1.3) * spread,
          y: square.y + Math.sin(agent.id) * spread * 0.46,
        };
      }
      agent.intent = '独自人間周期[夕]：半塩の酒場で社交';
      agent.noise = Math.max(0, agent.noise - 0.12);
      agent.w[1] = clamp(agent.w[1] + 0.005, -1, 1);
      const seat = { x: 0.50 + Math.cos(agent.id * 1.3) * 0.13, y: 0.48 + Math.sin(agent.id) * 0.06 };
      // 酒場で和音と食事を共有する（倉庫に食料がある時だけ）
      const wh = state.warehouse;
      if (
        Math.hypot(agent.x - seat.x, agent.y - seat.y) < 0.06 &&
        rawFoodTotal(wh) + preservedFoodTotal(wh) >= 1 &&
        state.facilityActive.tavern
      ) {
        applyLifestyleDay(agent, 'tavern', state.tick);
      }
      return seat;
    }
  }

  if (behavior === 'bell') {
    const lost = allAgents.find(
      (a) => a.species === 'human' && (a.y < 0.26 || a.isMute) && a.id !== agent.id
    );
    if (lost && mistLevel > 0.25) {
      agent.intent = `白霧の迷子(#${lost.id})を救助`;
      if (Math.hypot(agent.x - lost.x, agent.y - lost.y) < 0.05) {
        lost.y = 0.36;
        if (lost.isMute) {
          lost.isMute = false;
          lost.w = [0, 0, 0, 0.2];
        }
      }
      return { x: lost.x, y: lost.y };
    }
  }

  if (behavior === 'market' || behavior === 'clinic') {
    if (behavior === 'clinic' && allAgents.some((a) => a.saltLevel >= 25)) {
      agent.intent = '診療所で半塩化患者を治療';
      return { x: 0.80, y: 0.38 };
    }
    const tideLimit = agent.w[2] > 0.45 ? 0.72 : 0.55;
    if (tideLevel < tideLimit && state.shiohakuNodes.length > 0) {
      // 鉱脈の噂を聞いていれば、噂の場所へ向かう。欠けた噂で場所がずれていれば、着いても何もない（InformationPropagation）
      const rumor = recalledVeinTarget(state, agent);
      if (rumor && !rumor.node) {
        agent.intent = '独自人間周期[昼]：噂の鉱脈を探す';
        if (!checkMisledByRumor(state, agent, rumor.x, rumor.y)) return { x: rumor.x, y: rumor.y };
      }
      const node = rumor?.node ?? state.shiohakuNodes[agent.id % state.shiohakuNodes.length];
      agent.intent = '独自人間周期[昼]：水没市場で潮珀採掘';
      if (Math.hypot(agent.x - node.x, agent.y - node.y) < 0.04) {
        applyLifestyleDay(agent, 'commerce', state.tick);
        agent.wealth += node.value;
        agent.noise += 10;
        agent.w[2] = clamp(agent.w[2] + 0.025, -1, 1);
        agent.gainTransgression(rng.range(3.5, 8.5), state);
        const idx = state.shiohakuNodes.indexOf(node);
        if (idx !== -1) state.shiohakuNodes.splice(idx, 1);
      }
      return { x: node.x, y: node.y };
    }
    // 亜鉛手袋は「手袋を手に入れる」課題として市場で買う（MissionSystem）
    agent.noise += 0.12;
    applyLifestyleDay(agent, 'commerce', state.tick);
    agent.intent = '独自人間周期[昼]：市場・酒場で塩貨取引';
    return { x: 0.50 + Math.cos(agent.id) * 0.14, y: 0.48 };
  }

  if (behavior === 'workshop') {
    agent.intent = '独自人間周期[昼]：工房で量産品クラフト';
    if (Math.hypot(agent.x - 0.32, agent.y - 0.58) < 0.06) {
      // 売れない品は作る手が鈍り、値上がりした品は精が出る（手袋の値段の比 0.25〜1.5 倍）
      const demandPace = clamp(priceRatio(state, 'gloves'), 0.25, 1.5);
      agent.craftProgress += CRAFT_PROGRESS_PER_TICK * (agent.hasTool ? TOOL_WORK_BONUS : 1) * demandPace;
    }
    if (agent.craftProgress >= 1) {
      agent.craftProgress -= 1;
      state.goodsStock++;
      // 出来高の手間賃は品の値段に連れて上下する
      agent.wealth += 6 * clamp(priceRatio(state, 'gloves'), 0.25, 1.5);
      agent.noise += 2;
      agent.w[1] = clamp(agent.w[1] + 0.02, -1, 1);
      agent.gainTransgression(rng.range(2.5, 5.5), state);
    }
    return { x: 0.32, y: 0.58 };
  }

  if (behavior === 'field' && agent.job) {
    // 一次産業：浜・珊瑚棚・段々畑・牧草地・黒木林で働く（作業の合間に小さな越境チャージ）
    const y = getJobDefinition(agent.job).workY ?? 0.5;
    agent.intent = `独自人間周期[昼]：${agent.role}として働く`;
    // 浜・汽水域・山麓の境界で働く者ほど越境に触れる（市場・工房と同程度の蓄積になるよう調整）
    agent.gainTransgression(boundaryTouch(agent, FIELD_TRANSGRESSION), state);
    return { x: 0.22 + (agent.id % 7) * 0.09, y };
  }

  if (behavior === 'patrol') {
    agent.intent = '独自人間周期[昼]：広場と前線を見回る';
    agent.gainTransgression(boundaryTouch(agent, PATROL_TRANSGRESSION), state);
    return { x: 0.5 + Math.sin(state.tick * 0.02 + agent.id) * 0.3, y: 0.5 };
  }

  if (behavior === 'tavern') {
    agent.w[1] = clamp(agent.w[1] + 0.004, -1, 1);
    agent.gainTransgression(boundaryTouch(agent, TAVERN_TRANSGRESSION), state);
  }

  agent.intent = '独自人間周期[昼]：中層広場で日常活動';
  return { x: 0.40 + (agent.id % 5) * 0.06, y: 0.44 };
}

/**
 * 仕事場で境界に触れて得る越境。好奇心が強い者ほど多く感じ取り、すでに越境を重ねた者ほど
 * さらに引き寄せる（認知重力：重さが重さを呼び、やがて特異点が生まれる）
 */
function boundaryTouch(agent: WorldAgent, base: number): number {
  const gravity = 1 + Math.max(0, agent.effCharge) / COGNITIVE_GRAVITY_SCALE;
  return base * (agent.curiosity / MEAN_CURIOSITY) * gravity;
}
