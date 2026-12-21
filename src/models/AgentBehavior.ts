/**
 * 個体の代謝更新と、行き先の一つの判断の呼び出し（DATA_FLOW.md Step 2a〜2d 準拠）。
 * 行き先は種族で関数を切り替えず、OneJudgment.decideOne の一つの判断の流れで決まる（2026-12-20 decideTarget の種族切替の統合）。
 * これまでの山の民・海の民の行き先の中身は BandStages・SeaHomeward・NascentBody へ移した
 */

import type { EnvClocks, Point2D } from './types';
import type { SimulationWorldState } from './WorldState';
import type { WorldAgent } from './WorldAgent';
import type { SeededRandom } from '../utils/prng';
import { feltClimate } from '../engine/space/Perception';
import { noteCausal } from '../engine/EmergenceMeter';
import { inNativeMetabolism, naturalFoodAtHand } from '../engine/NativeMetabolism';
import { shedWorkFromChild } from '../engine/ChildWork';
import { decideOne } from './OneJudgment';
import { bodyTermsOf } from './BodyTerms';
import { SHIOHAKU_NODE_VALUE_MAX } from '../data/worldConstants';
import { AWARENESS_TOUCH } from './NascentBody';

export { excursionHeldBack, departOnExcursion } from './SeaHomeward';
export { behaveNascentHighlander } from './NascentBody';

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
  const before = agent.energy;
  const target = decideTarget(agent, env, state, rng);
  // 測定のみ：判断の中（台本の分岐を含む）で体力が減り（0.10）より多く戻っていないか（故郷の帯の外で回復する経路が残っていないことの確認）
  if (inNativeMetabolism(agent) && agent.energy > before - 0.10 + 1e-9) {
    noteCausal(state, `homeRest:判断の中で体力が増えたTick:${naturalFoodAtHand(agent) ? '帯の内' : '帯の外'}`);
  }
  restOnHomeGround(agent, state);
  supportByMistAndAmber(agent, state);
  return target;
}

/** 故郷で休む体力の回復（1 Tick あたり。これまで故郷の台本の分岐の中にあった量そのまま） */
export const HOME_REST_ENERGY = 0.18;

/**
 * 故郷での体力回復：本人が実際に故郷の帯（海の民は NativeMetabolism.SEA_FEED_Y 以上の海の食料帯、山の民は稜線）にいる
 * Tick だけ、1 Tick に1回受ける。伴侶の有無・cycleState・台本の分岐では分けない。対象は既存の身体の代謝の対象
 * （NativeMetabolism.inNativeMetabolism：海・山の民のうち山を登り終えた個体。原型・人型・意識直後は対象外）。
 * 上限は既存どおり 100（その後 NativeMetabolism が body.energyCap で切る）
 */
function restOnHomeGround(agent: WorldAgent, state: SimulationWorldState): void {
  if (!inNativeMetabolism(agent) || !naturalFoodAtHand(agent)) return;
  const who = `${agent.species}:${agent.partnerId !== null ? '伴侶あり' : '伴侶なし'}`;
  const e0 = agent.energy;
  agent.energy = Math.min(100, agent.energy + HOME_REST_ENERGY);
  const gain = Math.max(0, agent.energy - e0);
  // 測定のみ（判断には戻さない）
  noteCausal(state, `homeRest:回復を受けたTick:${who}`);
  noteCausal(state, `homeRest:回復量:${who}`, gain);
  noteCausal(state, `homeRest:上限で切り捨てた量:${who}`, HOME_REST_ENERGY - gain);
  if (agent.forage) {
    noteCausal(state, 'forage:往復中の体力回復Tick');
    noteCausal(state, 'forage:往復中の体力回復量', gain);
  }
}

/**
 * 霧・潮珀の支えが届く範囲（本人の座標からの直線距離）。値は NascentBody.AWARENESS_TOUCH（人型が潮珀に触れているとみなす距離）と同じ値を当てただけ。
 * AWARENESS_TOUCH の元の用途（意識が満ちる判定）は変えていない。目に入るか（veinsInSight）では絞らない
 */
const MIST_AMBER_SUPPORT_REACH = AWARENESS_TOUCH;

/**
 * 霧・潮珀による体力の支え（2026-12-21 判断26）。既存の身体の代謝の対象外（inNativeMetabolism 偽）の山の民
 * ＝原型・人型・意識直後だけが、1 Tick に1回受ける。食べる・休む（restOnHomeGround・NativeMetabolism）とは別の経路で、
 * 食料・満腹（satiety）には結ばない。
 *   回復 ＝ HOME_REST_ENERGY ×（霧の割合）＋ HOME_REST_ENERGY ×（潮珀の割合）
 *   霧の割合：本人が場所を感じている（spatial.sensed）時だけ、足元の霧 spatial.mist（0〜1）。sensed でなければ 0。
 *             世界の霧律 mistLevel へは戻さない（mistOf は使わない）
 *   潮珀の割合：本人の座標から MIST_AMBER_SUPPORT_REACH 以内の結節の value の合計 ÷ SHIOHAKU_NODE_VALUE_MAX、上限 1。
 *             結節の value は減らさない。場の潮珀 field.amber は読まない
 * 上限は restOnHomeGround と同じ 100。
 */
export function supportByMistAndAmber(agent: WorldAgent, state: SimulationWorldState): void {
  if (agent.species !== 'highlander' || inNativeMetabolism(agent)) return;
  const mistShare = agent.spatial.sensed ? agent.spatial.mist : 0;
  let amberSum = 0;
  for (const n of state.shiohakuNodes) {
    if (n.value > 0 && Math.hypot(n.x - agent.x, n.y - agent.y) <= MIST_AMBER_SUPPORT_REACH) amberSum += n.value;
  }
  const amberShare = Math.min(1, amberSum / SHIOHAKU_NODE_VALUE_MAX);
  const mistPart = HOME_REST_ENERGY * mistShare;
  const amberPart = HOME_REST_ENERGY * amberShare;
  const want = mistPart + amberPart;
  if (want <= 0) {
    noteCausal(state, `nascentSupport:回復なし（霧も結節もない）:${agent.genesis}`);
    return;
  }
  const e0 = agent.energy;
  agent.energy = Math.min(100, agent.energy + want);
  const gain = Math.max(0, agent.energy - e0);
  // 測定のみ（判断には戻さない）
  const kind = mistPart > 0 && amberPart > 0 ? '両方' : mistPart > 0 ? '霧のみ' : '潮珀のみ';
  noteCausal(state, `nascentSupport:回復を受けたTick:${kind}:${agent.genesis}`);
  noteCausal(state, `nascentSupport:回復量:${kind}:${agent.genesis}`, gain);
  noteCausal(state, `nascentSupport:霧の分（切る前）:${agent.genesis}`, mistPart);
  noteCausal(state, `nascentSupport:潮珀の分（切る前）:${agent.genesis}`, amberPart);
  noteCausal(state, `nascentSupport:上限で切り捨てた量:${agent.genesis}`, want - gain);
}

/** 測定のみ：故郷の帯にいたTick（種族・伴侶の有無別。回復の対象かどうかも分ける） */
function noteHomeBand(agent: WorldAgent, state: SimulationWorldState): void {
  if (agent.species === 'human' || !naturalFoodAtHand(agent)) return;
  noteCausal(state, `homeRest:故郷の帯にいたTick:${agent.species}:${agent.partnerId !== null ? '伴侶あり' : '伴侶なし'}${inNativeMetabolism(agent) ? '' : ':代謝の対象外'}`);
}

function decideTarget(
  agent: WorldAgent,
  env: EnvClocks,
  state: SimulationWorldState,
  rng: SeededRandom
): Point2D {
  noteHomeBand(agent, state);
  // 年齢由来でまだ働けない独り立ち前の子は、目標を決める前に、職に由来する状態だけを外す（ChildWork）
  shedWorkFromChild(state, agent);
  // Step 2b: 基本代謝・体温溶解・反逆判定
  // 判断には空間の生の数字ではなく、本人が感じた段を使う（space/Perception）。
  // 体と物質への作用（霧化の進み・霧水の蓄え）は、これまでどおり生の値を使う（docs/3d-perception-and-inspection-fix-2026-12-13.md）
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

  // Step 2d: 行き先の一つの判断（種族で関数を切り替えない。種族の違いは身体の条件 bodyTermsOf だけ）。
  // 夜の家族の拠点（FamilyReturn）は、その判断の流れの最初の段
  return decideOne({ agent, env, state, rng, tide: tideLevel, mist: mistLevel, body: bodyTermsOf(agent) });
}
