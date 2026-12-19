/**
 * 自律意思決定ディスパッチおよび山の民・海の民の行動ロジック（DATA_FLOW.md Step 2a〜2d 準拠）
 */

import { heldSeekPlace, holdSeen, nearestPerceivedAbyssal } from '../engine/HumanoidSense';
import { nearForMeter, noteHumanoidGoal, noteHumanoidMaster, type HumanoidGoal } from '../engine/HumanoidMeter';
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
import { infoDistance } from '../data/informationChannels';
import { attentionOf, excursionDestination, seenById } from '../engine/Attention';
import { noteExcursionDestination, noteExcursionHeld, noteLingerAttention } from '../engine/AttentionMeter';
import { noteAwakened, noteHumanoidTick } from '../engine/AwakeningMeter';
import type { ShiohakuNode } from './types';
import { TARGET_PUSH_STOP } from './AgentInteraction';
import { noteForager, noteMaster, noteSnapshot, retClassOf } from '../engine/IgnitionFunnel';
import { meterOf, noteCausal } from '../engine/EmergenceMeter';
import { SEA_FEED_Y, inNativeMetabolism, naturalFoodAtHand } from '../engine/NativeMetabolism';
import { APPETITE_SATIETY } from '../engine/PopulationCarryingCapacity';
import { AWAY_MIN_ENERGY, HUNGRY_NATIVE } from './NativeSocialLife';
import { FERTILE_START_RATIO } from '../data/worldConstants';
import { advanceBasePlan } from '../engine/BaseBuilding';
import { familyNightTarget } from '../engine/FamilyReturn';
import { shedWorkFromChild } from '../engine/ChildWork';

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
  const before = agent.energy;
  const target = decideTarget(agent, env, state, rng);
  // 測定のみ：判断の中（台本の分岐を含む）で体力が減り（0.10）より多く戻っていないか（故郷の帯の外で回復する経路が残っていないことの確認）
  if (inNativeMetabolism(agent) && agent.energy > before - 0.10 + 1e-9) {
    noteCausal(state, `homeRest:判断の中で体力が増えたTick:${naturalFoodAtHand(agent) ? '帯の内' : '帯の外'}`);
  }
  restOnHomeGround(agent, state);
  return target;
}

/** 故郷で休む体力の回復（1 Tick あたり。これまで故郷の台本の分岐の中にあった量そのまま） */
const HOME_REST_ENERGY = 0.18;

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

  // 夜、独り立ち前の子のいる家族の拠点へ戻る判断（Family の直接座標ステップの代わり）。身体・既に始まった往復が先で、務め・職・社交・固定式の行き先より前
  const home = familyNightTarget(agent, env, state);
  if (home) return home;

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
    const haul = advanceBasePlan(state, agent);
    if (haul) return haul;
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
  // 体力の回復は台本の分岐ではなく、本人がいた場所（稜線）で受ける（restOnHomeGround）。測定のみ：この分岐に入った時の場所
  noteCausal(state, `homeRest:旧台本の分岐に入ったTick:highlander:${naturalFoodAtHand(agent) ? '帯の内' : '帯の外'}`);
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

  const rebelTarget = (): Point2D => {
    agent.intent = '文化反抗：同調網を離脱し陸上へ脱走';
    return {
      x: clamp(0.28 + ((agent.id * 23) % 44) * 0.01 + Math.cos(state.tick * 0.02 + agent.id) * 0.12, 0.15, 0.85),
      y: 0.44 + Math.sin(state.tick * 0.02 + agent.id) * 0.08,
    };
  };
  const below = belowNativeLines(agent);
  const away = (): boolean => agent.cycleState === 'excursion' || agent.cycleState === 'stranded';
  if (agent.getZone() === 'tidal') noteCausal(state, `exc:潮間帯にいたTick:${retClassOf(agent)}`);

  // 伴侶のいる海の民：生理（空腹・体力低下）を台本より前に。反抗者でも採食の往復に出て、結ばれた場所・拠点へ戻る
  if (agent.forage && agent.partnerId === null) {
    // 食べに出ている間に伴侶がいなくなった（相手の死・出産後の別れ）：往復は戻らずに終わる
    noteCausal(state, 'forage:戻れなかった:往復の途中で伴侶がいなくなった');
    noteCausal(state, `ret:${retClassOf(agent, true)}:届かなかった・戻れなかった:往復の途中で伴侶がいなくなった`);
    agent.forage = null;
  }
  if (agent.partnerId === null) agent.bondSet = false;
  if (agent.partnerId !== null) {
    if (agent.homeward) endHomeward(agent, state, '伴侶ができた');
    // 伴侶のいる反抗者も、反抗の印（isRebel・rebellion）は消さずに、線を下回れば採食の往復、そうでなければ
    // 結ばれた場所・拠点で伴侶と暮らす既存の経路へ（反抗者の行き先へは返さない）
    if (agent.isRebel) noteCausal(state, `rebel:伴侶ありTick:${agent.forage || below ? '採食の往復' : '結ばれた場所・拠点・伴侶のそば'}`);
    return partneredAbyssal(agent, state);
  }

  // 伴侶のいない反抗者：線を下回れば故郷の食料帯へ食べ・休みに戻る。線まで戻れば反抗者の暮らしへ（cycleState・反抗の印は触らない）
  if (agent.isRebel) {
    if (!agent.homeward && below) startHomeward(agent, state, lineReason(agent));
    const hr = agent.homeward;
    if (!hr) return rebelTarget();
    if (hr.reached < 0 && agent.y >= SEA_FEED_Y) arriveHomeward(agent, state, false);
    if (hr.reached >= 0 && homewardRecovered(agent)) {
      endHomeward(agent, state, '線まで戻り、反抗者の暮らしへ戻った');
      return rebelTarget();
    }
    noteCausal(state, `home:帰る途中Tick:反抗者${hr.reached >= 0 ? ':着いて回復中' : ''}`);
    agent.intent = hr.reached >= 0 ? '反抗者のまま、海の深みで食べ・休んでいる' : '反抗者のまま、海の深みへ食べ・休みに戻ろうとしている';
    return { x: agent.x, y: 0.88 + Math.sin(agent.id) * 0.05 };
  }

  const currentPhase = tideLevel > 0.52 ? 'high_tide' : 'low_tide';
  if (currentPhase !== agent.lastCyclePhase) {
    agent.lastCyclePhase = currentPhase;
    if (currentPhase === 'high_tide') {
      // 帰ろうとしていたのに、潮が満ちるまでに故郷の食料帯へ届かなかった：残留（結果の観測。行動は帰ろうとしたまま）
      if (agent.homeward && agent.homeward.reached < 0 && away()) {
        agent.cycleState = 'stranded';
        agent.strandedCycles++;
        state.strandedEvents++;
        agent.gainTransgression(rng.range(7, 13), state);
        agent.homeward.stranded++;
        noteCausal(state, 'home:潮が満ちるまでに届かなかった（残留と記録）');
        if (agent.saltLevel > 30) noteCausal(state, 'home:潮が満ちるまでに届かなかった:塩で歩みが遅い');
        noteSnapshot(state, '潮が満ちるまでに届かなかった時', agent);
      }
      if (agent.cycleState === 'home') {
        // 越境の出発：衝動は既存どおり溜まる。生理の線を下回っている間（線で始まった帰還が線まで戻る前を含む）は出ず、衝動は捨てずに持ち越す
        const held = excursionHeldBack(agent);
        if (feelsExcursionUrge(agent, held === null)) {
          departOnExcursion(agent, state, '再び越境に出た');
          noteCausal(state, 'exc:越境に出た');
          noteSnapshot(state, '越境に出た時', agent);
        } else if (agent.excursionUrge >= 1) {
          noteCausal(state, `exc:衝動は満ちたが見送った:${held ?? '線より上'}`);
        }
      }
    } else if (away() && !agent.homeward) {
      // 潮が引いた：越境を終えて故郷へ帰ろうとする。届くかは距離・身体・移動そのもので決まる（旧判定 canReturnHome は測定にだけ残す）
      startHomeward(agent, state, '潮が引いた');
    }
  }

  // 越境先で腹が減る・疲れる（既存の生理の線 HUNGRY_NATIVE・AWAY_MIN_ENERGY）と、潮を待たずに故郷へ帰ろうとする
  if (away() && !agent.homeward && below) {
    const reason = lineReason(agent);
    const since = state.tick - agent.excursionStart;
    if (agent.excursionStart >= 0 && agent.cycleState === 'excursion') {
      noteCausal(state, `exc:出発後に線で帰還へ反転:${reason}`);
      if (since <= 1) noteCausal(state, `exc:出発直後（1Tick以内）に線で帰還へ反転:${reason}`);
      noteCausal(state, 'exc:出発から線で反転までのTick', since);
    }
    startHomeward(agent, state, reason);
  }
  const h = agent.homeward;
  if (h && h.reached < 0 && agent.y >= SEA_FEED_Y) arriveHomeward(agent, state, true);
  if (h && h.reached >= 0 && agent.homeward && homewardRecovered(agent)) endHomeward(agent, state, '線まで戻り、通常の周期へ');

  if (away()) {
    // 濁りの溜まった海の民は、越境先の浅瀬でそれを潮珀として吐き出す（濁りが深いほど鉱脈は大きい）。
    // 吐き出すのは本人が実際に浅瀬（既存の領域判定で潮間帯）にいる Tick だけで、結節は本人のいる場所に生まれる。
    // 故郷の海にいる間は吐き出さない（離れた浅瀬に結節を作らない）。
    // 浅瀬の鉱脈がいっぱいで吐き出せなければ、排出が滞る（NativeProblems）
    const zone = agent.getZone();
    if (agent.noise >= ABYSSAL_SHED_NOISE && zone !== 'tidal') {
      noteCausal(state, `amber:濁りは線以上だが浅瀬にいない（吐き出さず）:${zone}${agent.homeward ? ':帰還中' : ''}`);
    }
    if (agent.noise >= ABYSSAL_SHED_NOISE && zone === 'tidal' && state.shiohakuNodes.length >= scaleCount(state.scale, 30)) {
      agent.shedBlockedTick = state.tick;
      noteCausal(state, 'amber:結節数の上限で吐き出せなかった');
    }
    if (agent.noise >= ABYSSAL_SHED_NOISE && zone === 'tidal' && state.shiohakuNodes.length < scaleCount(state.scale, 30)) {
      const node = {
        // 世界の端の既存の座標制限（0.02〜0.98）だけ。本人は移動でその内側にいるので、ふつうは本人の座標そのまま
        x: clamp(agent.x, 0.02, 0.98),
        y: clamp(agent.y, 0.02, 0.98),
        value: clamp(16 + (agent.noise - ABYSSAL_SHED_NOISE) * 0.5, 16, 26),
        origin: 'shed' as const,
        shedBy: agent.id,
        born: state.tick,
      };
      state.shiohakuNodes.push(node);
      inscribeShiohakuCrystal(state, agent, node.x, node.y);
      agent.noise = Math.max(0, agent.noise - 8);
      noteShed(state, agent, node);
    }
    if (agent.homeward) {
      // 帰ろうとしている：真下の故郷の海の深みへ（伴侶のいる海の民の採食と同じ行き先）。覚えた相手への注意より、潮・生理の帰還が先
      noteExcursionHeld(state, agent, agent.homeward.reason === '潮が引いた' ? '潮' : `生理の線（${agent.homeward.reason}）`);
      noteCausal(state, `home:帰る途中Tick${agent.cycleState === 'stranded' ? ':残留と記録された後' : ''}`);
      agent.intent = agent.cycleState === 'stranded' ? `帰り着けず残留中(${agent.strandedCycles}周期目)・海の深みへ帰ろうとしている` : '故郷の海の深みへ帰ろうとしている';
      return { x: agent.x, y: 0.88 + Math.sin(agent.id) * 0.05 };
    }
    // 帰還中でない越境中の行き先：実際に接触して蓄積した相手（注意対象）がいれば、見えていればその相手の今の位置、
    // 見えていなければその相手を最後に見た場所（全知で追わない）。関係記憶がなければ、既存の固定式のまま
    const dest = excursionDestination(state, agent);
    if (dest) {
      noteExcursionDestination(state, agent, dest.visible ? '見えている注意対象' : '最後に見た場所', dest.att);
      agent.intent = dest.visible ? '越境先で、接触した相手（注意対象）のもとへ' : '越境先で、接触した相手を最後に見た場所へ';
      return { x: dest.x, y: dest.y };
    }
    noteExcursionDestination(state, agent, '固定式', null);
    agent.intent = agent.cycleState === 'stranded' ? `帰還失敗・残留中(${agent.strandedCycles}周期目)` : '満潮のタイダルゾーンへ越境';
    return {
      x: clamp(0.24 + ((agent.id * 23) % 54) * 0.01 + Math.cos(state.tick * 0.025 + agent.id) * 0.14, 0.12, 0.88),
      y: 0.50 + Math.sin(state.tick * 0.02 + agent.id) * 0.09,
    };
  }

  // 体力の回復は台本の分岐ではなく、本人がいた場所（海の食料帯）で受ける（restOnHomeGround）。測定のみ：この分岐に入った時の場所
  noteCausal(state, `homeRest:旧台本の分岐に入ったTick:abyssal:${naturalFoodAtHand(agent) ? '帯の内' : '帯の外'}`);
  agent.noise += 0.14;
  agent.intent = '深海大結晶と記憶振動を同期';
  return { x: 0.5 + Math.cos(state.tick * 0.02 + agent.id) * 0.28, y: 0.88 + Math.sin(agent.id) * 0.05 };
}

/** 測定のみ：海の民の潮珀の吐き出し（本人の領域・結節との距離・帰還中か・本人の状態） */
function noteShed(state: SimulationWorldState, a: WorldAgent, node: { x: number; y: number }): void {
  const d = Math.hypot(node.x - a.x, node.y - a.y);
  noteCausal(state, 'amber:吐き出し:海の民');
  noteCausal(state, `amber:吐き出し:本人の領域:${a.getZone()}`);
  noteCausal(state, `amber:吐き出し:${a.cycleState}${a.homeward ? ':帰還中' : ''}`);
  if (naturalFoodAtHand(a)) noteCausal(state, 'amber:吐き出し:故郷の海の食料帯にいた');
  noteCausal(state, 'amber:吐き出し:結節と本人の距離（計）', d);
  const c = meterOf(state).causal;
  const k = 'amber:吐き出し:結節と本人の距離（最大）';
  c[k] = Math.max(c[k] ?? 0, d);
  noteCausal(state, 'amber:吐き出し:結節のy（計）', node.y);
}

/**
 * 越境に出られない理由：既存の生理の線（HUNGRY_NATIVE・AWAY_MIN_ENERGY）を下回っている、または
 * 線で始まった帰還が線まで戻っていない。出られるなら null（潮での出発と、学んだ対策 shed_at_tide の両方が通る）
 */
export function excursionHeldBack(a: WorldAgent): string | null {
  if (belowNativeLines(a)) return lineReason(a);
  if (a.homeward && a.homeward.reason !== '潮が引いた' && !homewardRecovered(a)) return '帰還の回復の途中';
  return null;
}

/** 越境に出る（開いている帰還の記録を閉じ、出発の Tick を覚える） */
export function departOnExcursion(agent: WorldAgent, state: SimulationWorldState, why: string): void {
  endHomeward(agent, state, why);
  agent.cycleState = 'excursion';
  agent.excursionStart = state.tick;
}

/** 既存の生理の線（HUNGRY_NATIVE・AWAY_MIN_ENERGY）を下回っているか */
function belowNativeLines(a: WorldAgent): boolean {
  return a.satiety < HUNGRY_NATIVE || a.energy < AWAY_MIN_ENERGY;
}

/** 下回っている線の名前 */
function lineReason(a: WorldAgent): string {
  const hungry = a.satiety < HUNGRY_NATIVE;
  const tired = a.energy < AWAY_MIN_ENERGY;
  return hungry && tired ? '空腹と体力低下' : hungry ? '空腹' : '体力低下';
}

/** 帰還の終わり：既存の食欲の線（APPETITE_SATIETY）と、体力の線で出たなら AWAY_MIN_ENERGY まで戻ったか */
function homewardRecovered(a: WorldAgent): boolean {
  const h = a.homeward;
  return !!h && a.satiety >= APPETITE_SATIETY && (!h.energyLine || a.energy >= AWAY_MIN_ENERGY);
}

/** 海の民が故郷の海の食料帯へ帰ろうとし始める（測定：理由・旧判定・その時の身体） */
function startHomeward(agent: WorldAgent, state: SimulationWorldState, reason: string): void {
  const gateOk = canReturnHome(agent, state);
  const cls = retClassOf(agent);
  agent.homeward = { start: state.tick, reason, reached: -1, ate: 0, stranded: 0, gateOk, energyLine: agent.energy < AWAY_MIN_ENERGY, startCls: cls };
  agent.excursionStart = -1;
  noteCausal(state, `home:帰ろうとした:${reason}`);
  noteCausal(state, `home:帰ろうとした:旧判定で${gateOk ? '帰れる' : '残留'}`);
  noteCausal(state, `ret:${cls}:試み:${reason}`);
  if (agent.cycleState === 'stranded') noteCausal(state, 'home:帰ろうとした:既に残留と記録されていた');
  if (naturalFoodAtHand(agent)) {
    noteCausal(state, 'home:帰ろうとした:既に食料帯にいた');
    noteCausal(state, `ret:${cls}:試みた時に既に食料帯にいた`);
  }
  noteSnapshot(state, `帰ろうとし始めた時:${cls}`, agent);
}

/** 故郷の海の食料帯に着いた（通常の個体は故郷の暮らしへ。反抗者は cycleState を触らない） */
function arriveHomeward(agent: WorldAgent, state: SimulationWorldState, normal: boolean): void {
  const h = agent.homeward;
  if (!h) return;
  h.reached = state.tick;
  if (normal) {
    agent.cycleState = 'home';
    agent.strandedCycles = 0;
  }
  noteCausal(state, 'home:食料帯に着いた');
  noteCausal(state, `ret:${retClassOf(agent)}:食料帯に着いた`);
  noteCausal(state, `retdef:食料帯に着いた:開始時${h.startCls}→着いた時${retClassOf(agent)}`);
  noteCausal(state, 'home:着くまでのTick', state.tick - h.start);
  if (h.stranded > 0) noteCausal(state, 'home:残留と記録された後に着いた');
}

/** 帰還の記録を閉じる（測定のみ） */
function endHomeward(agent: WorldAgent, state: SimulationWorldState, why: string): void {
  const h = agent.homeward;
  if (!h) return;
  const cls = retClassOf(agent);
  if (h.reached < 0) {
    noteCausal(state, `home:届かなかった:${why}`);
    noteCausal(state, `ret:${cls}:届かなかった・戻れなかった:${why}`);
  } else {
    const already = h.reached === state.tick && why.startsWith('線まで戻り');
    noteCausal(state, `home:着いた後:${already ? '着いた時に既に線以上・' : ''}${why}${h.ate > 0 ? '（食べた）' : '（食べられなかった）'}`);
    if (h.ate > 0) {
      noteCausal(state, 'home:着いて食べられた');
      noteCausal(state, `ret:${cls}:着いて食べられた`);
    }
    noteCausal(state, 'home:着いて食べた量', h.ate);
    if (why.startsWith('線まで戻り')) {
      noteCausal(state, `ret:${cls}:線まで回復${already ? '（着いた時に既に）' : ''}`);
      noteCausal(state, `ret:${cls}:元の暮らしへ戻った`);
      noteCausal(state, 'home:着いてから線まで戻るまでのTick', state.tick - h.reached);
    } else noteCausal(state, `ret:${cls}:着いた後、線まで戻る前に終わった:${why}`);
  }
  noteCausal(state, `home:旧判定で${h.gateOk ? '帰れる' : '残留'}:${h.reached < 0 ? '届かなかった' : '着いた'}`);
  agent.homeward = null;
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
export function behaveNascentHighlander(agent: WorldAgent, state: SimulationWorldState): Point2D {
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
    // 向かう先は、潮珀の結節（場所。今回は変えていない）と、いま知覚している海の民のうち近いほう。
    // 知覚している海の民がいなければ、知覚した海の民を最後に見た場所。どれもなければ既存の徘徊（HumanoidSense）
    let target: { x: number; y: number } | null = null;
    let targetAgent: WorldAgent | null = null;
    let best = Infinity;
    let goal: HumanoidGoal = 'wander';
    let nearNode: ShiohakuNode | null = null;
    let dNode = Infinity;
    for (const n of state.shiohakuNodes) {
      const d = Math.hypot(n.x - agent.x, n.y - agent.y);
      if (d < dNode) {
        dNode = d;
        nearNode = n;
      }
    }
    if (nearNode) {
      best = dNode;
      target = nearNode;
      goal = 'node';
    }
    const seen = nearestPerceivedAbyssal(state, agent);
    if (seen.o) holdSeen(state, agent, seen.o);
    if (seen.o && seen.d < best) {
      best = seen.d;
      target = seen.o;
      targetAgent = seen.o;
      goal = 'perceived';
    }
    if (!seen.o) {
      const held = heldSeekPlace(agent, AWARENESS_TOUCH, true);
      if (held && Math.hypot(held.x - agent.x, held.y - agent.y) < best) {
        target = held;
        goal = 'held';
      }
    }
    noteHumanoidGoal(state, agent, goal, targetAgent);
    // 触れているのは、実際にそこにある結節か、いま知覚している海の民だけ（最後に見た場所は触れる相手ではない）
    const touchD = Math.min(dNode, seen.d);
    const touching = touchD <= AWARENESS_TOUCH;
    // 測定のみ：既存の接触の測定（世界で最寄りの結節と海の民。判断には使わない）
    const near = nearForMeter(state, agent);
    noteHumanoidTick(state, agent, near, AWARENESS_TOUCH);
    if (touching) agent.awareness = Math.min(1, agent.awareness + AWARENESS_RATE);
    noteIgnition(state, touching ? '人型:潮珀か海の民に触れたTick' : '人型:触れていないTick');
    if (agent.awareness >= 1) {
      agent.genesis = 'conscious';
      agent.genesisTimer = 0;
      agent.role = '山の民（意識を得たばかり・登る前）';
      noteIgnition(state, '意識を得た');
      noteIgnition(state, agent.isFertile ? '意識を得た時:子を持てる年齢' : agent.age < agent.maxAge * FERTILE_START_RATIO ? '意識を得た時:子を持てる年齢の前' : '意識を得た時:子を持てる年齢の後');
      noteIgnition(state, '意識を得た時の年齢比の和', agent.age / Math.max(1, agent.maxAge));
      // 意識の主は、意識が満ちたティックに触れていた、いま知覚している海の民か潮珀の結節（近いほう）
      const masterAb = seen.o && seen.d <= dNode ? seen.o : null;
      const master: { x: number; y: number } | null = masterAb ?? nearNode;
      // 測定のみ：意識が満ちたティックの接触の内訳と、対象結節の由来・吐き手（記憶対象の決め方には使わない）
      noteAwakened(state, agent, near, AWARENESS_TOUCH, masterAb ?? nearNode);
      noteHumanoidMaster(state, agent, masterAb, !!nearNode);
      if (master) {
        agent.awareOf = masterAb ? { kind: 'abyssal', id: masterAb.id } : { kind: 'node' };
        agent.awareX = master.x;
        agent.awareY = master.y;
        agent.awareSeen = state.tick;
        noteAwareOf(state, agent, masterAb);
        if (masterAb) noteMaster(state, masterAb.id, agent);
      } else noteIgnition(state, '意識を得た時:主も場所もない');
    }
    return target ? { x: target.x, y: target.y } : { x: agent.x, y: 0.5 };
  }
  // conscious：伴侶がいれば潮間帯に留まり、いなければ山を登る。伴侶の居場所は見える範囲で見えた時だけ覚え直す（全知で追わない）
  const see = infoDistance(state.scale, 'deedSee');
  if (agent.partnerId !== null) {
    noteIgnition(state, '意識:伴侶と留まるTick');
    agent.intent = '登る前に結ばれた海の民と、結ばれた場所（拠点）に留まる';
    // 伴侶が見えれば居場所の記憶は覚え直すが、戻る場所（結ばれた場所・拠点）は伴侶の採食先へ引きずらない
    const p = seenById(state, agent, agent.partnerId, see);
    if (p) {
      agent.mateX = p.x;
      agent.mateY = p.y;
      agent.mateSeen = state.tick;
      noteIgnition(state, '意識:伴侶と留まるTick:伴侶が見えた');
    } else noteIgnition(state, '意識:伴侶と留まるTick:伴侶が見えない');
    // 決めた拠点づくりの往復の間だけ、その往復の行き先（材の帯・建築地）を差し込む（BaseBuilding）
    const haul = advanceBasePlan(state, agent);
    if (haul) return haul;
    if (agent.bondSet) return { x: agent.bondX, y: agent.bondY };
    noteIgnition(state, '意識:伴侶と留まるTick:戻る場所がない（最後に見た伴侶の場所へ）');
    return agent.mateSeen < 0 ? { x: agent.x, y: agent.y } : { x: agent.mateX, y: agent.mateY };
  }
  // 意識を得たばかりの間は、意識の主（覚えた海の民か潮珀の場所）のそばに佇む。別の相手へは乗り換えない。その間に結ばれなければ山を登る
  agent.genesisTimer++;
  if (agent.genesisTimer === CONSCIOUS_LINGER) {
    noteIgnition(state, '意識:伴侶なく佇み終えた');
    noteLingerEnd(state, agent);
  }
  if (agent.genesisTimer < CONSCIOUS_LINGER && agent.awareOf) {
    noteIgnition(state, '意識:佇むTick');
    if (agent.isFertile) noteIgnition(state, '意識:佇むTick:本人が子を持てる年齢');
    const aw = agent.awareOf;
    if (aw.kind === 'abyssal') {
      const o = seenById(state, agent, aw.id, see);
      if (o) {
        agent.awareX = o.x;
        agent.awareY = o.y;
        agent.awareSeen = state.tick;
        noteIgnition(state, '意識:佇むTick:主が見えた');
        noteLingerAttention(state, '主を覚えた山の民が、見えている主へ');
      } else if (Math.hypot(agent.x - agent.awareX, agent.y - agent.awareY) <= TARGET_PUSH_STOP) noteIgnition(state, '意識:佇むTick:主が見えず最後に見た場所にいた');
      else noteIgnition(state, '意識:佇むTick:主が見えず最後に見た場所へ向かっていた');
      // 測定のみ：主との実際の距離（判断には使わない）
      const truth = state.agents.find((x) => x.id === aw.id);
      if (truth) noteLingerDistance(state, agent, Math.hypot(truth.x - agent.x, truth.y - agent.y) * state.scale.sizeM);
      if (truth?.homeward && truth.homeward.reached < 0) noteIgnition(state, '意識:佇むTick:主が故郷へ帰る途中');
      else if (truth && truth.cycleState === 'home' && naturalFoodAtHand(truth)) noteIgnition(state, '意識:佇むTick:主が故郷の帯にいる');
      agent.intent = '意識を得たばかり、意識の主（海の民）のそばに佇む';
    } else {
      // 場所を覚えた：実際に接触して蓄積した相手（注意対象）が見えていれば、その相手の今いる所へ。見えていない時は覚えた場所のまま
      const att = attentionOf(state, agent);
      if (att && att.visible) {
        noteLingerAttention(state, '場所を覚えた山の民が、見えている注意対象へ');
        agent.intent = '意識を得たばかり、潮珀のそばで接触した海の民（注意対象）のそばに佇む';
        return { x: att.x, y: att.y };
      }
      if (att) noteLingerAttention(state, `場所を覚えた山の民：注意対象は見えていない（覚えた場所のまま）`);
      noteIgnition(state, Math.hypot(agent.x - agent.awareX, agent.y - agent.awareY) <= TARGET_PUSH_STOP ? '意識:佇むTick:覚えた場所にいた' : '意識:佇むTick:覚えた場所へ向かっていた');
      agent.intent = '意識を得たばかり、意識の満ちた潮珀のそばに佇む';
    }
    return { x: agent.awareX, y: agent.awareY };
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

/** 測定のみ：意識の主を覚えた時の内訳（判断には戻さない） */
function noteAwareOf(state: SimulationWorldState, h: WorldAgent, o: WorldAgent | null): void {
  if (!o) {
    noteIgnition(state, '意識を得た時:場所（潮珀の結節）を覚えた');
    return;
  }
  noteIgnition(state, '意識を得た時:主（海の民）を覚えた');
  noteIgnition(state, '意識を得た時:主の年齢比の和', o.age / Math.max(1, o.maxAge));
  noteIgnition(state, '意識を得た時:主の濁りの和', o.noise);
  noteIgnition(state, `意識を得た時:主が${o.sex !== h.sex ? '異性' : '同性'}`);
  if (o.partnerId !== null) noteIgnition(state, '意識を得た時:主に既に伴侶あり');
  noteIgnition(state, `意識を得た時:主が${o.isFertile ? '子を持てる年齢' : o.age < o.maxAge * FERTILE_START_RATIO ? '子を持てる年齢の前' : '子を持てる年齢の後'}`);
  if (o.cooldown > 0) noteIgnition(state, '意識を得た時:主が出産後の冷却中');
  if (o.formerHuman) noteIgnition(state, '意識を得た時:主が元人間');
  if (o.sex !== h.sex && o.partnerId === null && o.cooldown === 0 && !o.formerHuman) noteIgnition(state, '意識を得た時:主と結ばれうる（異性・無伴侶・冷却なし・元人間でない）');
}

/** 測定のみ：伴侶なく佇み終えた理由（覚えた主の今の状態。判断には戻さない） */
function noteLingerEnd(state: SimulationWorldState, h: WorldAgent): void {
  const aw = h.awareOf;
  const why = (r: string): void => noteIgnition(state, `意識:伴侶なく佇み終えた理由:${r}`);
  if (!aw) return why('主も場所もない');
  if (aw.kind === 'node') return why('場所を覚えた（その場で結ばれなかった）');
  const o = state.agents.find((x) => x.id === aw.id);
  if (!o) return why('主が亡くなった');
  if (o.sex === h.sex) return why('主が同性');
  if (o.partnerId !== null) return why('主に伴侶がいる');
  if (o.formerHuman) return why('主が元人間');
  if (o.cooldown > 0 || h.cooldown > 0) return why('出産後の冷却');
  if (state.tick - h.awareSeen > 1) return why('主が見える範囲にいなかった');
  return why('主と結ばれうるが蓄積が届かなかった');
}

/**
 * 伴侶のいる海の民（結ばれた異種の組）：結ばれた場所・拠点に戻る。伴侶は見える範囲で見えた時だけ居場所を覚え直す。
 * 腹が空けば（NativeSocialLife.HUNGRY_NATIVE を下回る）、故郷の海の食べられる深さ（NativeMetabolism.SEA_FEED_Y より深い、
 * 故郷の台本と同じ深さ）へ真下に下りて、既存の食事（NativeMetabolism）で食べる。食欲の線（APPETITE_SATIETY）まで戻れば、
 * 結ばれた場所・拠点へ戻る。食料は保証しない（食べられなければ海に留まったまま）。懐胎中も同じ
 */
function partneredAbyssal(agent: WorldAgent, state: SimulationWorldState): Point2D {
  const cls = retClassOf(agent);
  if (!agent.forage && belowNativeLines(agent)) {
    // 空腹（HUNGRY_NATIVE）だけでなく体力低下（AWAY_MIN_ENERGY）でも、故郷の食料帯へ食べ・休みに戻る
    agent.forage = { start: state.tick, reached: -1, fed: -1, ate: 0, energyLine: agent.energy < AWAY_MIN_ENERGY };
    noteForager(state, agent);
    noteCausal(state, 'forage:食べに出た');
    noteCausal(state, `forage:食べに出た:${lineReason(agent)}`);
    noteCausal(state, `ret:${cls}:試み:${lineReason(agent)}`);
    if (naturalFoodAtHand(agent)) noteCausal(state, `ret:${cls}:試みた時に既に食料帯にいた`);
    if (agent.gestationTimer > 0) noteCausal(state, 'forage:懐胎中に食べに出た');
  }
  const f = agent.forage;
  if (f) {
    if (agent.gestationTimer > 0) noteCausal(state, 'forage:採食の往復中Tick:本人が懐胎中');
    if (f.fed < 0) {
      if (agent.y >= SEA_FEED_Y && f.reached < 0) {
        f.reached = state.tick;
        noteCausal(state, 'forage:食べられる深さに着いた');
        noteCausal(state, `ret:${cls}:食料帯に着いた`);
        noteCausal(state, 'forage:往路Tick', state.tick - f.start);
      }
      // 既存の食欲の線と、体力の線で出たなら AWAY_MIN_ENERGY まで戻ってから、結ばれた場所・拠点へ
      if (agent.satiety >= APPETITE_SATIETY && (!f.energyLine || agent.energy >= AWAY_MIN_ENERGY)) {
        f.fed = state.tick;
        noteCausal(state, 'forage:食料値が食欲の線まで戻った');
        noteCausal(state, `ret:${cls}:線まで回復${f.reached === state.tick ? '（着いた時に既に）' : f.reached < 0 ? '（食料帯に着く前に）' : ''}`);
        if (f.ate > 0) noteCausal(state, `ret:${cls}:着いて食べられた`);
        if (f.reached >= 0) noteCausal(state, 'forage:海にいたTick', state.tick - f.reached);
      } else {
        agent.intent = '伴侶のもとを離れ、海の深みへ食べに戻る';
        return { x: agent.x, y: 0.88 + Math.sin(agent.id) * 0.05 };
      }
    }
    if (agent.bondSet && Math.hypot(agent.x - agent.bondX, agent.y - agent.bondY) > TARGET_PUSH_STOP) {
      agent.intent = '食べ終え、結ばれた場所（拠点）へ戻る';
      return { x: agent.bondX, y: agent.bondY };
    }
    noteCausal(state, agent.bondSet ? 'forage:結ばれた場所か拠点へ戻った' : 'forage:戻る場所がなく往復を終えた');
    noteCausal(state, `ret:${cls}:${agent.bondSet ? '元の暮らしへ戻った（結ばれた場所・拠点）' : '戻る場所がなく往復を終えた'}`);
    noteCausal(state, 'forage:往復Tick', state.tick - f.start);
    agent.forage = null;
  }
  // 決めた拠点づくりの往復の間だけ、その往復の行き先を差し込む。採食の往復（上）が先で、その間は往復は進まない（BaseBuilding）
  const haul = advanceBasePlan(state, agent);
  if (haul) return haul;
  agent.intent = agent.isRebel ? '文化反抗のまま、結ばれた場所で山の伴侶と寄り添う' : 'タイダルゾーンで山の伴侶と寄り添う';
  const p = seenById(state, agent, agent.partnerId!, infoDistance(state.scale, 'deedSee'));
  if (p) {
    agent.mateX = p.x;
    agent.mateY = p.y;
    agent.mateSeen = state.tick;
    return { x: p.x, y: p.y };
  }
  if (agent.bondSet) return { x: agent.bondX, y: agent.bondY };
  return agent.mateSeen < 0 ? { x: agent.x, y: agent.y } : { x: agent.mateX, y: agent.mateY };
}
