/**
 * 人間（Human）の昼夜生活周期・施設利用・職能別行動ロジック（DATA_FLOW.md Step 2d 準拠）
 */

import type { Point2D } from './types';
import { preservedFoodTotal, rawFoodTotal, takeFood } from './EcosystemGrid';
import type { SimulationWorldState } from './WorldState';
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
import { isSavingForMission } from '../engine/MissionSystem';
import { FIRST_PRICES } from './CommerceTypes';
import { buyFood } from '../engine/Trade';
import { checkMisledByRumor, recalledVeinTarget } from '../engine/InformationPropagation';
import { TOOL_WORK_BONUS } from '../data/worldConstants';
import { atSite, economyTerritoryOf, siteFor, siteReach } from '../engine/LocalEconomy';
import { isHoarding } from '../engine/DesireWealth';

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
  // 引き受けた務め（依頼・隊商・市・祭り・民兵）があれば、倒れそうでない限りその場所へ向かう（SocietySystem）
  if (agent.task && agent.energy >= 35) {
    agent.intent = agent.task.intent;
    return { x: agent.task.x, y: agent.task.y };
  }

  if (agent.partnerId !== null) {
    agent.intent = '伴侶と境界の営みを共にする';
    return siteFor(state, agent, 0.32 + (Math.min(agent.id, agent.partnerId) % 5) * 0.09, 0.49);
  }

  if (agent.energy < 35) {
    // 課題のために貯めている間は、倒れそうなほど疲れていなければ滋養の一皿を控える
    const thrifty = (isSavingForMission(agent) || isHoarding(agent)) && agent.energy >= 20;
    const own = rawFoodTotal(agent.larder) + preservedFoodTotal(agent.larder);
    if (!thrifty && (own >= 0.25 || agent.wealth >= 1)) {
      agent.intent = '酒場で塩魚と山菜を摂取';
      if (atSite(state, agent, 0.50, 0.48, 0.06)) {
        // 滋養の一皿（日々の食事とは別）：自分の蓄えから、なければ居合わせた人から買う（倉庫と市場はない）
        let got = takeFood(agent.larder, 0.25);
        if (got < 0.25) got += buyFood(state, agent, 0.25 - got, 0.5);
        if (got > 0) {
          agent.energy = Math.min(100, agent.energy + 38 * agent.body.energyRecovery * (got / 0.25));
          applyLifestyleDay(agent, 'tavern', state.tick);
        }
      }
      return siteFor(state, agent, 0.50, 0.48);
    }
    agent.intent = '高床の自宅で睡眠回復';
    if (Math.hypot(agent.x - agent.homeX, agent.y - agent.homeY) < 0.05) {
      agent.energy = Math.min(100, agent.energy + 0.55 * agent.body.energyRecovery);
    }
    return { x: agent.homeX, y: agent.homeY };
  }

  const behavior = agent.job ? getJobDefinition(agent.job).behavior : null;

  // 塩化した人は診療所へ向かう。治るかどうかは治療者の習熟と重症度だけで決まる（Medicine）
  if (agent.saltLevel >= 25 && agent.job !== 'salt_scraper') {
    agent.intent = '塩剥ぎ診療所で結晶除去を待つ';
    return siteFor(state, agent, 0.80, 0.38);
  }

  // 霧水は「濁りを晴らす」課題として市場で買う（MissionSystem）。耐えがたい濁りのときだけ神殿へ駆け込む
  if (agent.noise >= 85 && state.kirimizuStock > 0 && agent.wealth >= 8) {
    agent.intent = '神殿で霧水を買い思考を浄化';
    if (atSite(state, agent, 0.20, 0.36, 0.06)) {
      agent.spend(8);
      state.kirimizuStock--;
      agent.noise = Math.max(0, agent.noise - 45);
      agent.w[0] = clamp(agent.w[0] + 0.035, -1, 1);
      agent.w[2] = clamp(agent.w[2] - 0.030, -1, 1);
    }
    return siteFor(state, agent, 0.20, 0.36);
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
      agent.energy = Math.min(100, agent.energy + 0.35 * agent.body.energyRecovery);
      return { x: agent.homeX, y: agent.homeY };
    }
    if (rhythmProgress >= 0.62 && rhythmProgress <= 0.82) {
      // 自分の倉庫と市場を持つ集落・街の人は、その領域の酒場（集まり場）で夕べを過ごす
      const home = economyTerritoryOf(state, agent);
      agent.intent = home ? `独自人間周期[夕]：${home.baseName}の集まり場で社交` : '独自人間周期[夕]：半塩の酒場で社交';
      agent.noise = Math.max(0, agent.noise - 0.12);
      agent.w[1] = clamp(agent.w[1] + 0.005, -1, 1);
      const seat = siteFor(state, agent, 0.50 + Math.cos(agent.id * 1.3) * 0.13, 0.48 + Math.sin(agent.id) * 0.06);
      // 酒場で和音と食事を共有する（持ち寄る食料がある時だけ）
      if (
        Math.hypot(agent.x - seat.x, agent.y - seat.y) < siteReach(state, agent, 0.06) &&
        rawFoodTotal(agent.larder) + preservedFoodTotal(agent.larder) >= 0.25 &&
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
      return siteFor(state, agent, 0.80, 0.38);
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
    return siteFor(state, agent, 0.50 + Math.cos(agent.id) * 0.14, 0.48);
  }

  if (behavior === 'workshop') {
    agent.intent = '独自人間周期[昼]：工房で量産品クラフト';
    if (atSite(state, agent, 0.32, 0.58, 0.06)) {
      // 売れ残りが手元に溜まるほど、覚えている値段が下がるほど手が鈍る（市場はない。Trade）
      const demandPace = clamp(agent.priceSeen.gloves / FIRST_PRICES.gloves, 0.25, 1.5) * clamp(1.5 - 0.1 * agent.larder.wares, 0.2, 1);
      agent.craftProgress += CRAFT_PROGRESS_PER_TICK * (agent.hasTool ? TOOL_WORK_BONUS : 1) * demandPace;
    }
    if (agent.craftProgress >= 1) {
      agent.craftProgress -= 1;
      // 作った品は自分の手元に置き、買い手に売る
      agent.larder.wares++;
      agent.noise += 2;
      agent.w[1] = clamp(agent.w[1] + 0.02, -1, 1);
      agent.gainTransgression(rng.range(2.5, 5.5), state);
    }
    return siteFor(state, agent, 0.32, 0.58);
  }

  if (behavior === 'field' && agent.job) {
    // 一次産業：浜・珊瑚棚・段々畑・牧草地・黒木林で働く（作業の合間に小さな越境チャージ）
    const y = getJobDefinition(agent.job).workY ?? 0.5;
    agent.intent = `独自人間周期[昼]：${agent.role}として働く`;
    // 浜・汽水域・山麓の境界で働く者ほど越境に触れる（市場・工房と同程度の蓄積になるよう調整）
    agent.gainTransgression(boundaryTouch(agent, FIELD_TRANSGRESSION), state);
    // 自分の倉庫を持つ集落・街の働き手は、領域の近くの浜・畑で働く（高さは仕事の場所のまま）
    return { x: siteFor(state, agent, 0.22 + (agent.id % 7) * 0.09, y).x, y };
  }

  if (behavior === 'patrol') {
    agent.intent = '独自人間周期[昼]：広場と前線を見回る';
    agent.gainTransgression(boundaryTouch(agent, PATROL_TRANSGRESSION), state);
    return siteFor(state, agent, 0.5 + Math.sin(state.tick * 0.02 + agent.id) * 0.3, 0.5);
  }

  if (behavior === 'tavern') {
    agent.w[1] = clamp(agent.w[1] + 0.004, -1, 1);
    agent.gainTransgression(boundaryTouch(agent, TAVERN_TRANSGRESSION), state);
  }

  agent.intent = '独自人間周期[昼]：中層広場で日常活動';
  return siteFor(state, agent, 0.40 + (agent.id % 5) * 0.06, 0.44);
}

/**
 * 仕事場で境界に触れて得る越境。好奇心が強い者ほど多く感じ取り、すでに越境を重ねた者ほど
 * さらに引き寄せる（認知重力：重さが重さを呼び、やがて特異点が生まれる）
 */
function boundaryTouch(agent: WorldAgent, base: number): number {
  const gravity = 1 + Math.max(0, agent.effCharge) / COGNITIVE_GRAVITY_SCALE;
  return base * (agent.curiosity / MEAN_CURIOSITY) * gravity;
}
