/**
 * 人間（Human）の昼夜生活周期・施設利用・職能別行動ロジック（DATA_FLOW.md Step 2d 準拠）
 */

import { advanceKinBase } from '../engine/BaseBuilding';
import { addMade, finishProduction, freshOutlets, producedLot, startRound, workTick } from '../engine/WorkRounds';
import { countWorkTick, fieldSpot } from '../engine/WorkSettlement';
import { bumpFamily } from '../engine/FamilyMeter';
import { provisionStep } from '../engine/SelfProvision';
import { FOOD_JOBS } from '../engine/JobAssignment';
import { skillLevel } from '../engine/Skills';
import { noteCausal } from '../engine/EmergenceMeter';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { digAt } from '../engine/space/PlacePackets';
import { restsFromDigging } from '../engine/space/CaveOmens';
import { shunsSpot } from '../engine/space/CaveIns';
import { practise } from '../engine/Skills';
import type { Point2D } from './types';
import { preservedFoodTotal, rawFoodTotal, takeFood } from './EcosystemGrid';
import type { SimulationWorldState } from './WorldState';
import type { WorldAgent } from './WorldAgent';
import type { SeededRandom } from '../utils/prng';
import { clamp } from '../utils/math';
import { infoDistance } from '../data/informationChannels';
import { noteFlow, useOwn, waitingForSupply } from '../engine/OwnedStock';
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
import { FIRST_PRICES } from './CommerceTypes';
import { buyFood, offerHeldRaw } from '../engine/Trade';
import { checkMisledByRumor, confirmVeinRumor, recalledVeinTarget } from '../engine/InformationPropagation';
import { TOOL_WORK_BONUS } from '../data/worldConstants';
import { seenGathering } from '../engine/space/SightChoices';
import { AT_VENUE_M, gatherPlace, isAt, noteActivity, noteWatch, venueFor } from '../engine/Venues';
import { metersToNorm, clampWorld } from '../data/worldScale';
import { REST_MEAL_ENERGY, thriftyForMeal } from '../engine/RestMeal';
import { AMBER_KG, fitLoad } from '../engine/space/Load';
import { stayIfTooYoung } from '../engine/ChildWork';
import { effectHere, noteAutonomyBranch } from '../engine/PlaceEffect';
import { benchFor, noteBench, noteBenchMade } from '../engine/WorkBench';
import { notePatrol, patrolAim, patrolArrive } from '../engine/Patrol';
import { veinsInSight } from '../engine/VeinSight';
import { lifestyleShared, sharedHere } from '../engine/SharedActivity';
import { bumpIndividual } from '../engine/IndividualMeter';
import { kirimizuAt, kirimizuPlaceOf, takeKirimizuAt } from '../engine/KirimizuPlaces';
import { noteConsumed, noteEmptyAt, noteOthersMoved, snapshotPlaces } from '../engine/KirimizuMeter';
import { partnerHomeAim, seatFacing } from '../engine/HumanWays';
import { MIST_LINE_LEVEL, guideLost, guidedStep } from '../engine/BellGuide';
import { levelOf, nearestAtLevel } from './Geography';

/** 自宅で休んで体力を戻せる近さ（既存の値。体力35未満の自宅休息と夜の休息で同じ） */
const HOME_REST_NEAR = 0.05;

/** 潮の低い間だけ掘れる（財の偏差の強い者は、少し高い潮でも掘る） */
export const digTideLimit = (agent: WorldAgent): number => (agent.w[2] > 0.45 ? 0.72 : 0.55);

/** 鉱脈に着いている人が1拍だけ掘る。room は掘ってよい量（本人の見込み）。掘れた量を返す（0 なら背負いきれない）。介入者の採掘（PlayerActs）も同じ計算を通る */
export function mineVein(state: SimulationWorldState, agent: WorldAgent, node: SimulationWorldState['shiohakuNodes'][number], room: number, rng: SeededRandom): number {
  // 掘れる量は、現場で働いたティックごとに、体（体力・働ける力）・道具・技能と鉱脈の残りで決まり、
  // 背負える分と売り先の見込みの分を超えない（着いたティックに持ちきれる量を即時に得ない。2章）
  const pace = DIG_PER_TICK * (0.55 + 0.6 * clamp(agent.energy / 100, 0, 1)) * agent.workCapacity * (agent.hasTool ? TOOL_WORK_BONUS : 1) * (1 + skillLevel(agent, 'miner'));
  const take = fitLoad(state, agent, 'amber', Math.min(pace, node.value, room), AMBER_KG, 0.01);
  if (take > 0) {
    // 独りで掘ることは「商いの日」にしない（活動の種類だけで W を動かさない。2026-12-20 その12 A-個体 14）
    // 掘ったのは塩貨ではなく潮珀（持ち主と重さと場所のある物）。収入は売れた時だけ（docs/human-emergence-stage1-fix-spec-2026-12-14.md 1章）
    markWork(state, agent);
    practise(state, agent, 'miner');
    addMade(agent, take);
    noteFlow(state, 'rawShiohaku', 'produced', take);
    // 掘った跡は穴になって残り、潮珀は掘った人とともに住まいへ動く（engine/space）
    digAt(state, node.x, node.y, take / 20, agent, '干潟の潮珀を掘った');
    agent.spatial.amber += take;
    agent.spatial.amberX = node.x;
    agent.spatial.amberY = node.y;
    state.space.stats.amberMined += take;
    agent.noise += 10 * (take / node.value);
    agent.w[2] = clamp(agent.w[2] + 0.025 * (take / Math.max(take, pace)), -1, 1);
    agent.gainTransgression(rng.range(3.5, 8.5) * Math.min(1, take / Math.max(1e-6, pace)), state);
    node.value -= take;
    if (node.value < 1) {
      const idx = state.shiohakuNodes.indexOf(node);
      if (idx !== -1) state.shiohakuNodes.splice(idx, 1);
    }
  }
  return take;
}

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
  noteAutonomyBranch(state, agent, rhythmProgress, '入口');
  // 鈴守りに導かれた人は、霧の線の下の導かれた先まで自分で歩く（BellGuide）
  const guided = guidedStep(state, agent);
  if (guided) return guided;
  // 引き受けた務め（依頼・隊商・市・祭り・民兵）があれば、倒れそうでない限りその場所へ向かう（SocietySystem）
  if (agent.task && agent.energy >= 35) {
    agent.intent = agent.task.intent;
    // 民兵は持ち場に立って見張る（見守りの営み。同じ持ち場で重なれば詰所になる）
    if (agent.task.kind === 'militia' && (state.tick + agent.id) % 4 === 0 && isAt(state, agent, agent.task)) noteWatch(state, agent);
    return { x: agent.task.x, y: agent.task.y };
  }

  // 自給：本人と養う家族の当面の食料が手元に足りなければ、職や伴侶との暮らしより先に、知る場所へ食べ物を採りに行く
  // （docs/self-provisioning-work-round-fix-spec-2026-12-14.md 1章。夜は、ひどく飢えているか出かけている途中だけ）
  if (agent.species === 'human') {
    const night = agent.humanAutonomy >= 0.72 && (rhythmProgress < 0.22 || rhythmProgress > 0.82);
    if (!night || agent.provision !== null || agent.satiety < 30) {
      const p = provisionStep(state, agent, tideLevel, mistLevel);
      if (p) return p;
    }
  }

  if (agent.partnerId !== null) {
    // 自分で決めた拠点の建築地を覚えていれば、そこへ歩く（BaseBuilding。伴侶は付いて来ない）
    const walk = advanceKinBase(state, agent);
    if (walk) return walk;
    // 伴侶とは住まいで暮らしを共にする。行き先は本人の住まい（共に住めば同じ住まい。Family.moveIn）。自分の住まいを持たず、
    // 伴侶の住まいを見た覚え（見えたものの記憶 spatial.seen の住まい）があればそこへ。id の小さいほうを世界から引く式は使わない（2026-12-20 その12 A-個体 9）
    agent.intent = '伴侶と境界の営みを共にする';
    return partnerHomeAim(state, agent);
  }

  if (agent.energy < REST_MEAL_ENERGY) {
    // 課題のために貯めている間は、倒れそうなほど疲れていなければ滋養の一皿を控える（RestMeal。値は 35・20 のまま）
    const thrifty = thriftyForMeal(agent);
    const own = rawFoodTotal(agent.larder) + preservedFoodTotal(agent.larder);
    if (!thrifty && (own >= 0.25 || agent.wealth >= 1)) {
      // 酒場が結晶化していればそこで、なければ集まり場で、滋養の一皿をとる
      const tavern = venueFor(state, agent, 'tavern');
      const place = tavern ?? gatherPlace(state, agent);
      agent.intent = tavern ? `${tavern.name}で塩魚と山菜を摂取` : '集まり場で塩魚と山菜を摂取';
      if (isAt(state, agent, place)) {
        // 滋養の一皿（日々の食事とは別）：自分の蓄えから、なければ居合わせた人から買う（倉庫と市場はない）
        let got = takeFood(agent.larder, 0.25);
        if (got < 0.25) got += buyFood(state, agent, 0.25 - got, 0.5);
        if (got > 0) {
          agent.energy = Math.min(100, agent.energy + 38 * agent.body.energyRecovery * (got / 0.25));
          if (tavern) lifestyleShared(state, agent, 'tavern', place);
          noteActivity(state, 'tavern', agent, agent.x, agent.y);
        }
      }
      return stayIfTooYoung(state, agent, place, '体力35未満:集まり場・酒場へ食事に');
    }
    agent.intent = '高床の自宅で睡眠回復';
    if (Math.hypot(agent.x - agent.homeX, agent.y - agent.homeY) < HOME_REST_NEAR) {
      agent.energy = Math.min(100, agent.energy + 0.55 * agent.body.energyRecovery);
    }
    return stayIfTooYoung(state, agent, { x: agent.homeX, y: agent.homeY }, '体力35未満:自宅へ休息に');
  }

  const behavior = agent.job ? getJobDefinition(agent.job).behavior : null;

  // 塩化した人は診療所へ向かう。治るかどうかは治療者の習熟と重症度だけで決まる（Medicine）
  // 診療所が結晶化していればそこで、なければ見える範囲（deedSee）にいる塩剥ぎ師のもとで待つ（どちらもなければ住まいで休む）
  if (agent.saltLevel >= 25 && agent.job !== 'salt_scraper') {
    const clinic = venueFor(state, agent, 'clinic');
    if (clinic) {
      agent.intent = `${clinic.name}で結晶除去を待つ`;
      return stayIfTooYoung(state, agent, { x: clinic.x, y: clinic.y }, '塩化25以上:診療所へ');
    }
    const healer = nearestJob(state, agent, 'salt_scraper');
    agent.intent = healer ? `塩剥ぎ師(#${healer.id})のもとで結晶除去を待つ` : '住まいで塩化に耐える';
    return stayIfTooYoung(state, agent, healer ? { x: healer.x, y: healer.y } : { x: agent.homeX, y: agent.homeY }, '塩化25以上:塩剥ぎ師のもと・自宅へ');
  }

  // 霧水は「濁りを晴らす」課題として市場で買う（MissionSystem）。耐えがたい濁りのときだけ神殿へ駆け込む。
  // 向かうかどうかは、本人の濁り・塩貨と、通える神殿だけで決める（全体在庫は出発・継続の判断に使わない）。
  // 湧き霧水があるかは、神殿に着いた時にだけ確かめる（なければ何も起こさず、そこで待つ）
  const shrine = agent.noise >= 85 && agent.wealth >= 8 ? venueFor(state, agent, 'shrine') : null;
  if (shrine) {
    agent.intent = `${shrine.name}で霧水を買い思考を浄化`;
    noteCausal(state, 'shrine:向かった:延べ');
    const wealth0 = agent.wealth;
    const noise0 = agent.noise;
    // 霧水の在庫は場所ごと（engine/KirimizuPlaces）。読む・減らすのは、本人が着いた神殿の立つ場所の在庫だけ
    const place = kirimizuPlaceOf(shrine.x, shrine.y);
    const before = snapshotPlaces(state);
    const stock0 = kirimizuAt(state, place);
    if (isAt(state, agent, shrine)) {
      if (kirimizuAt(state, place) > 0) {
        agent.spend(8);
        takeKirimizuAt(state, place);
        noteConsumed(state, '神殿（HumanBehavior）', place);
        agent.noise = Math.max(0, agent.noise - 45);
        agent.w[0] = clamp(agent.w[0] + 0.035, -1, 1);
        agent.w[2] = clamp(agent.w[2] - 0.030, -1, 1);
        noteActivity(state, 'shrine', agent, agent.x, agent.y);
        noteCausal(state, 'shrine:着いて使った');
      } else {
        noteCausal(state, 'shrine:着いたが在庫がなかった');
        noteEmptyAt(state, '神殿（HumanBehavior）', place);
      }
      noteOthersMoved(state, '神殿（HumanBehavior）', before, place);
    } else {
      // 着く前に効果（支払い・在庫減少・濁り低下）が起きていないかの確認（構造上は0）
      if (agent.wealth < wealth0 || agent.noise < noise0 || kirimizuAt(state, place) < stock0) noteCausal(state, 'shrine:到着前に効果が起きた');
      noteOthersMoved(state, '神殿へ向かう途中（HumanBehavior）', before, null);
    }
    return stayIfTooYoung(state, agent, { x: shrine.x, y: shrine.y }, '濁り85以上:神殿へ');
  }

  noteAutonomyBranch(state, agent, rhythmProgress, '分岐の手前');
  if (agent.humanAutonomy < 0.72) {
    // 血の生理（山寄り・海寄り）で霧・満潮に引かれる体の引き（heritage）は残し、行き先は本人の今いる所から四方で最も近い山麓・水辺の地形の段の所へ
    // （id で地点を割り当てる式は使わない）。W の変化は、本人が実際にその場所（既存の 0.06 の内）で霧・潮に浸った時だけ（2026-12-20 その12 A-個体 9）
    if (agent.heritage < -0.25 && mistLevel > 0.32) {
      agent.intent = '山寄り混血周期：白霧に引かれ山麓へ';
      const spot = nearestAtLevel(agent.x, agent.y, 0.27);
      const there = Math.hypot(agent.x - spot.x, agent.y - spot.y) < 0.06;
      bumpIndividual(state, there ? '9 血の周期:山寄り:山麓の霧に浸りWが動いた（Tick）' : '9 血の周期:山寄り:山麓へ向かう途中（Wは動かない。Tick）');
      if (there) {
        agent.w[0] = clamp(agent.w[0] + 0.004, -1, 1);
        agent.w[1] = clamp(agent.w[1] - 0.005, -1, 1);
        applyLifestyleDay(agent, 'mist_bath');
      }
      return stayIfTooYoung(state, agent, spot, '山寄り混血周期:山麓へ');
    }
    if (agent.heritage > 0.25 && tideLevel > 0.50) {
      agent.intent = '海寄り混血周期：満潮の水辺へ引き寄せ';
      const spot = nearestAtLevel(agent.x, agent.y, 0.67);
      const there = Math.hypot(agent.x - spot.x, agent.y - spot.y) < 0.06;
      bumpIndividual(state, there ? '9 血の周期:海寄り:満潮の水辺に浸りWが動いた（Tick）' : '9 血の周期:海寄り:水辺へ向かう途中（Wは動かない。Tick）');
      if (there) {
        agent.w[1] = clamp(agent.w[1] + 0.003, -1, 1);
        agent.w[2] = clamp(agent.w[2] + 0.005, -1, 1);
      }
      return stayIfTooYoung(state, agent, spot, '海寄り混血周期:水辺へ');
    }
  } else {
    if (rhythmProgress < 0.22 || rhythmProgress > 0.82) {
      agent.intent = '独自人間周期[夜]：高床の自宅で休息';
      // 体力の回復は、本人が実際に自宅の近くにいる時だけ（目標が自宅でも、着くまでは受けない）
      if (effectHere(state, agent, { x: agent.homeX, y: agent.homeY }, HOME_REST_NEAR, '夜の体力回復')) agent.energy = Math.min(100, agent.energy + 0.35 * agent.body.energyRecovery);
      return stayIfTooYoung(state, agent, { x: agent.homeX, y: agent.homeY }, '夜の自宅');
    }
    if (rhythmProgress >= 0.62 && rhythmProgress <= 0.82) {
      // 夕べは、酒場が結晶化していればそこで、なければ集まり場（住む領域の中心・近所の空き地）で過ごす
      const tavern = venueFor(state, agent, 'tavern');
      // 酒場がなければ、近くに見えた人の集まりのほうへ行くこともある
      const center = tavern ?? seenGathering(state, agent, gatherPlace(state, agent), 1500);
      agent.intent = tavern ? `独自人間周期[夕]：${tavern.name}で社交` : '独自人間周期[夕]：集まり場で社交';
      // 席は、集まりの中心から 30m の輪のうち、本人がやって来る側（本人の今いる所の方角）。id で席を割り当てる式は使わない（2026-12-20 その12 A-個体 9）
      const seat = seatFacing(state, agent, center);
      // 濁りの低下とWの動きは、本人が実際にその席の近くにいて、そこで誰かを知覚している（夕べを共にした）時だけ（SharedActivity）
      if (effectHere(state, agent, seat, metersToNorm(state.scale, AT_VENUE_M), '夕べの濁り・W')) {
        const withSomeone = sharedHere(state, agent, seat);
        bumpIndividual(state, withSomeone ? '14 夕べの濁り・W:席で知覚した人と共にした（Tick）' : '14 夕べの濁り・W:席にいたが共にした人を知覚していない（掛けない。Tick）');
        if (withSomeone) {
          agent.noise = Math.max(0, agent.noise - 0.12);
          agent.w[1] = clamp(agent.w[1] + 0.005, -1, 1);
        }
      }
      // 食事と語りを共にする（食料を持ち寄れなくても語りは共にする）。繰り返されれば、その場所が酒場になる
      if (isAt(state, agent, seat) && (state.tick + agent.id) % 4 === 0) {
        if (tavern) lifestyleShared(state, agent, 'tavern', seat);
        noteActivity(state, 'tavern', agent, agent.x, agent.y);
      }
      return stayIfTooYoung(state, agent, seat, '夕べの集まり場');
    }
  }

  if (behavior === 'bell') {
    // 迷子を知るのは、霧の線を越えている間に、自分の目に入る範囲（deedSee）にいる人だけ（見えない人の位置・y・isMute は使わない。
    // docs/human-emergence-causal-repair-spec-2026-12-14.md）。従来は世界の全員から距離を問わず最初の1人を知っていた
    const lost =
      mistLevel > 0.25
        ? nearestSeen(state, agent, BELL_ROUTE, (a) => a.species === 'human' && levelOf(a) < MIST_LINE_LEVEL, true)
        : null;
    if (lost && mistLevel > 0.25) {
      agent.intent = `白霧の迷子(#${lost.id})を救助`;
      markWork(state, agent);
      if (Math.hypot(agent.x - lost.x, agent.y - lost.y) < 0.05) {
        // 救助は、迷子を動かす・失語を解く・W を置き直す書き換えではなく、迷子が鈴守りを知覚して導かれた先を覚え、自分で歩いて戻る（BellGuide。2026-12-20 その12 A-個体 10）
        noteCausal(state, `sight:${BELL_ROUTE}:救助効果が起きた`);
        guideLost(state, agent, lost);
      }
      return { x: lost.x, y: lost.y };
    }
    if (mistLevel > 0.25) {
      // 迷子が見えなければ、霧の濃い間は集まり場の外れに立って見張る（見守りの営み）
      noteCausal(state, `sight:${BELL_ROUTE}:見張りに進んだ`);
      const p = gatherPlace(state, agent);
      const post = { x: p.x, y: p.y - metersToNorm(state.scale, 40) };
      agent.intent = '霧の中、集まり場の外れで見張る';
      if (isAt(state, agent, post)) markWork(state, agent);
      if (isAt(state, agent, post) && (state.tick + agent.id) % 4 === 0) noteWatch(state, agent);
      return post;
    }
  }

  if (behavior === 'market' || behavior === 'clinic') {
    if (behavior === 'clinic') {
      // 診療所が結晶化していればそこで、なければ見える範囲（deedSee）にいる塩化した人のもとへ行って治す。見える範囲に患者がいなければ相手なしの行き先へ進む
      const clinic = venueFor(state, agent, 'clinic');
      const patient = nearestPatient(state, agent);
      if (clinic && patient) {
        agent.intent = `${clinic.name}で半塩化患者を治療`;
        if (isAt(state, agent, clinic)) markWork(state, agent);
        return { x: clinic.x, y: clinic.y };
      }
      if (patient) {
        agent.intent = `塩化した#${patient.id}のもとへ治療に行く`;
        if (isAt(state, agent, patient)) markWork(state, agent);
        return { x: patient.x, y: patient.y };
      }
    }
    const tideLimit = digTideLimit(agent);
    // 掘るのは、掘った潮珀の行き先（自分で使う・知っている買い手・依頼）の見込みがある間だけ。
    // 貨幣の不足そのものは掘る理由にしない（docs/self-provisioning-work-round-fix-spec-2026-12-14.md 2章）
    const digRoom = digAllowance(state, agent) - (agent.larder.rawShiohaku + agent.spatial.amber);
    // 世界に鉱脈がいくつあるか（state.shiohakuNodes.length）は見ない。目に入る鉱脈か噂がなければ干潟を歩いて探す（2026-12-20 その12 A-個体 7）
    const canDig = tideLevel < tideLimit && !restsFromDigging(state, agent) && !agent.spatial.trapped && !waitingForSupply(state, agent);
    if (canDig && digRoom <= 1e-6) noteCausal(state, 'round:採掘を見送ったティック（売り先の見込みを超える在庫）');
    if (canDig && digRoom > 1e-6) {
      startRound(state, agent, 'miner', 'dig', 'rawShiohaku');
      // 鉱脈の噂を聞いていれば、噂の場所へ向かう。欠けた噂で場所がずれていれば、着いても何もない（InformationPropagation）
      const rumor = recalledVeinTarget(state, agent);
      if (rumor && !rumor.node) {
        agent.intent = '独自人間周期[昼]：噂の鉱脈を探す';
        if (!checkMisledByRumor(state, agent, rumor.x, rumor.y)) return { x: rumor.x, y: rumor.y };
      }
      // 掘る鉱脈は、噂で知った鉱脈か、自分の目に入る鉱脈だけ（世界の鉱脈の一覧は知らない。
      // docs/human-emergence-causal-repair-spec-2026-12-14.md）。見えなければ干潟を歩いて探す
      const seen = veinsInSight(state, agent).filter((n) => !shunsSpot(state, agent, n.x, n.y));
      const node = rumor?.node && !shunsSpot(state, agent, rumor.node.x, rumor.node.y) ? rumor.node : seen[0];
      if (!node) {
        agent.intent = '独自人間周期[昼]：干潟で鉱脈を探す';
        // 探す地点の式（住まいの沖から世界の日と id でずらす）は残した（どこを探したかの記憶の新しい設計が要る。2026-12-20 その12 A-個体 9）
        bumpIndividual(state, '残した経路:9 鉱脈を探す地点:世界の日と id の式（Tick）');
        return prospectSpot(state, agent);
      }
      agent.intent = '独自人間周期[昼]：干潟で潮珀採掘';
      if (Math.hypot(agent.x - node.x, agent.y - node.y) < 0.04) {
        if (rumor?.node === node) confirmVeinRumor(state, agent);
        if (mineVein(state, agent, node, digRoom, rng) <= 0) {
          // 背負いきれず掘れない：住まいへ持ち帰ってからまた来る（持ち帰った時に作り終えとする。SpaceSystem）
          agent.intent = '独自人間周期[昼]：掘った潮珀が重く、住まいへ持ち帰る';
          return { x: agent.homeX, y: agent.homeY };
        }
      }
      return { x: node.x, y: node.y };
    }
    // 掘り出した潮珀を持っていれば、まず住まいへ持ち帰る（作り終え）
    if (agent.spatial.amber > 1e-6 && agent.workRound?.kind === 'rawShiohaku') {
      agent.intent = '独自人間周期[昼]：掘った潮珀を住まいへ持ち帰る';
      return { x: agent.homeX, y: agent.homeY };
    }
    if (agent.workRound?.kind === 'rawShiohaku') finishProduction(state, agent);
    // 亜鉛手袋は「手袋を手に入れる」課題として市場で買う（MissionSystem）
    agent.noise += 0.12;
    // 商いは、市が結晶化していればそこで、なければ集まり場で（売り買いが繰り返されれば、その場所が市になる）
    const market = venueFor(state, agent, 'market');
    const at = market ?? gatherPlace(state, agent);
    agent.intent = market ? `独自人間周期[昼]：${market.name}で塩貨取引` : '独自人間周期[昼]：集まり場で塩貨取引';
    if (isAt(state, agent, at)) {
      // 「商いの日」の W の変化は、その場で売り買いの場を誰かと共にした時だけ（向かう途中・独りでは掛けない。SharedActivity）
      lifestyleShared(state, agent, 'commerce', at);
      markWork(state, agent);
      // 手元の原料（掘った潮珀など）を、そこで使う人へ売り込む・食料と交換する（Trade.offerHeldRaw）
      if ((state.tick + agent.id) % 3 === 0) offerHeldRaw(state, agent);
    }
    return at;
  }

  if (behavior === 'workshop') {
    // 作る場所は、本人が見て覚えている工房（住まいから通える所）、なければ自分の住まい（WorkBench。2026-12-20 その6）。
    // 集まり場+50m のような世界の式による仕事場はない。着いている間だけ働いたことになる
    const bench = benchFor(state, agent);
    bumpFamily(state, bench.venue ? '職場:工房:本人が覚えている工房' : '職場:工房:住まい');
    agent.intent = bench.venue ? `独自人間周期[昼]：${bench.venue.name}で量産品クラフト` : '独自人間周期[昼]：住まいで量産品クラフト';
    const atBench = isAt(state, agent, bench);
    if (atBench) markWork(state, agent);
    noteBench(state, agent, bench, atBench && !waitingForSupply(state, agent));
    // 量産品（手袋）を作るのは道具職人だけで、材を使う。材がなければ止まる（職に就いているだけで品は増えない。docs/human-emergence-stage1-fix-spec-2026-12-14.md 2章）
    if (atBench && agent.job === 'artisan' && !waitingForSupply(state, agent)) {
      // 売れ残りが手元に溜まるほど、覚えている値段が下がるほど手が鈍る（市場はない。Trade）
      const demandPace = clamp(agent.priceSeen.gloves / FIRST_PRICES.gloves, 0.25, 1.5) * clamp(1.5 - 0.1 * agent.larder.wares, 0.2, 1);
      agent.craftProgress += CRAFT_PROGRESS_PER_TICK * (agent.hasTool ? TOOL_WORK_BONUS : 1) * demandPace;
    }
    const at = { x: bench.x, y: bench.y };
    if (agent.craftProgress >= 1) {
      agent.craftProgress -= 1;
      // 作った品は自分の手元に置き、買い手に売る（材 0.5 を使う）
      if (useOwn(state, agent, 'materials', 0.5, 'wares') < 0.5 - 1e-6) return at;
      agent.larder.wares++;
      producedLot(state, agent, 'artisan', 'wares', 'wares', 1, state.tick - FOOD_DAY_TICKS / 2, 0);
      noteActivity(state, 'workshop', agent, agent.x, agent.y);
      noteBenchMade(state, bench);
      agent.noise += 2;
      agent.w[1] = clamp(agent.w[1] + 0.02, -1, 1);
      agent.gainTransgression(rng.range(2.5, 5.5), state);
    }
    return at;
  }

  if (behavior === 'field' && agent.job) {
    // 一次産業：浜・珊瑚棚・段々畑・牧草地・黒木林で働く（作業の合間に小さな越境チャージ）
    const base = nearestAtLevel(clampWorld(agent.homeX, 0.02), agent.homeY, getJobDefinition(agent.job).workY ?? 0.5);
    agent.intent = `独自人間周期[昼]：${getJobDefinition(agent.job).label}として働く`;
    // 浜・汽水域・山麓の境界で働く者ほど越境に触れる（市場・工房と同程度の蓄積になるよう調整）
    agent.gainTransgression(boundaryTouch(agent, FIELD_TRANSGRESSION), state);
    // 働き手は、自分が働いて獲れた場所の覚えがあればそこ、なければ住まいから四方で最も近い職の段の所で働く（WorkSettlement。id から作る職場の式は使わない）。
    // 着いている間だけ仕事が進む（IndustrySupplyChainEngine）
    const spot = fieldSpot(state, agent, agent.job, base.x, base.y);
    // 食料を獲る仕事の一巡りは、仕事場へ向かう時に始まる（WorkRounds）
    if (FOOD_JOBS.has(agent.job) && agent.job !== 'food_preserver') startRound(state, agent, agent.job, 'food_work', 'food');
    if (isAt(state, agent, spot) || Math.hypot(agent.x - spot.x, agent.y - spot.y) < metersToNorm(state.scale, 80)) markWork(state, agent);
    return spot;
  }

  if (behavior === 'patrol') {
    // 見回る先は、本人が覚えている受け持ち（住まいから通える距離）の人の住む・集まる場所のうち、いちばん長く確かめていない所
    // （Patrol。2026-12-20 その7）。覚えている場所がなければ住まい。集まり場±sin(tick) のような世界の式による行き先・順序はない
    const aim = patrolAim(state, agent);
    agent.intent = aim.thing ? '独自人間周期[昼]：覚えている場所を見回る' : '独自人間周期[昼]：住まいのまわりを見回る';
    bumpFamily(state, aim.thing ? '職場:見回り:本人が覚えている場所' : '職場:見回り:住まい');
    markWork(state, agent);
    agent.gainTransgression(boundaryTouch(agent, PATROL_TRANSGRESSION), state);
    notePatrol(state, agent, aim, patrolArrive(state, agent, aim));
    return { x: aim.x, y: aim.y };
  }

  if (behavior === 'tavern') {
    // 酒場・語り・番頭の W の変化は、本人が集まり場で誰かを知覚して相手をした時だけ（職の名だけでは動かない。2026-12-20 その12 A-個体 9・14）
    const served = sharedHere(state, agent, gatherPlace(state, agent));
    bumpIndividual(state, served ? '14 酒場・語りの職のW:集まり場で知覚した人の相手をした（Tick）' : '14 酒場・語りの職のW:集まり場で相手を知覚していない・途中（掛けない。Tick）');
    if (served) agent.w[1] = clamp(agent.w[1] + 0.004, -1, 1);
    agent.gainTransgression(boundaryTouch(agent, TAVERN_TRANSGRESSION), state);
  }

  agent.intent = '独自人間周期[昼]：集まり場の近くで日常活動';
  const c = gatherPlace(state, agent);
  // 集まり場そのもの（id から作るずらしは使わない）
  const spotC = { x: c.x, y: c.y };
  bumpFamily(state, behavior === 'tavern' ? '職場:酒場・語り・番頭:集まり場' : '職場:昼の集まり場（職場でない日常）:集まり場');
  // 酒場・語り・番頭の仕事場は集まり場（着いている間だけ働いたことになる）
  if (behavior === 'tavern' && isAt(state, agent, spotC)) markWork(state, agent);
  return stayIfTooYoung(state, agent, spotC, '昼の集まり場');
}

const BELL_ROUTE = '鈴守りが迷子を探す';

/** 探す相手の距離の帯（m）。見える範囲（deedSee）の内側を分ける（測定のみ） */
const SEEK_BANDS_M = [30, 60, 100, Infinity];
const SEEK_BAND_LABELS = ['〜30m', '30〜60m', '60〜100m', '100m〜見える範囲'];

/**
 * いちばん近い相手を、自分の目に入る範囲（deedSee）の内にいる人だけから選ぶ。
 * 見えない人の位置・塩化・職は、行き先・意図・仕事の判断に使わない（docs/human-emergence-causal-repair-spec-2026-12-14.md）。
 * 見える範囲に相手がいなければ null を返し、呼び出し側が既存の相手なしの行き先へ進む。
 * 測定のため、見える範囲の外（従来の住まいから通える距離 2km の内）の候補の有無も数えるが、選択へは一切戻さない。
 */
function nearestSeen(
  state: SimulationWorldState,
  a: WorldAgent,
  route: string,
  match: (o: WorldAgent) => boolean,
  /** 測定のみ：見える範囲の外の候補を、2km で切らずに「2km以内／2kmの外」へ分けて数える（bell。従来が距離無制限だったため） */
  splitBeyond = false
): WorldAgent | null {
  const sight = infoDistance(state.scale, 'deedSee');
  const far = metersToNorm(state.scale, 2000);
  let best: WorldAgent | null = null;
  let bd = Infinity;
  let unseenCandidate = false;
  let unseenNear = false;
  let unseenFar = false;
  for (const o of state.agents) {
    if (o === a || !match(o)) continue;
    const d = Math.hypot(o.x - a.x, o.y - a.y);
    if (d <= sight) {
      if (d < bd) {
        best = o;
        bd = d;
      }
    } else if (d <= far) {
      unseenCandidate = true; // 測定のみ。判断へは戻さない
      unseenNear = true;
    } else if (splitBeyond) {
      unseenFar = true; // 測定のみ。判断へは戻さない
    }
  }
  noteCausal(state, `sight:${route}:探した延べ`);
  noteCausal(state, `sight:${route}:探した延べ（種族）:${a.species}`);
  if (best) {
    const m = bd / metersToNorm(state.scale, 1);
    const band = SEEK_BANDS_M.findIndex((b) => m <= b);
    noteCausal(state, `sight:${route}:見える範囲の相手を選んだ`);
    noteCausal(state, `sight:${route}:見える範囲の相手を選んだ（距離）:${SEEK_BAND_LABELS[band]}`);
    // 見える範囲の外の相手を選んだ件数：配線上 0 のはずの確認欄
    if (bd > sight) noteCausal(state, `sight:${route}:見える範囲の外の相手を選んだ`);
  } else {
    noteCausal(state, `sight:${route}:見える範囲に相手がいなかった`);
    if (unseenCandidate || unseenFar) noteCausal(state, `sight:${route}:（測定のみ）見える範囲の外に候補がいた（選ばず）`);
    if (splitBeyond && unseenNear) noteCausal(state, `sight:${route}:（測定のみ）見える範囲の外に候補がいた:2km以内`);
    if (splitBeyond && unseenFar) noteCausal(state, `sight:${route}:（測定のみ）見える範囲の外に候補がいた:2kmの外`);
  }
  return best;
}

/** 自分の目に入る範囲（deedSee）にいる、その職の人のうちいちばん近い人 */
function nearestJob(state: SimulationWorldState, a: WorldAgent, job: string): WorldAgent | null {
  return nearestSeen(state, a, `塩化した人が${job}を探す`, (o) => o.job === job);
}

/** 自分の目に入る範囲（deedSee）にいる、塩化した人のうちいちばん近い人 */
function nearestPatient(state: SimulationWorldState, a: WorldAgent): WorldAgent | null {
  return nearestSeen(state, a, '治療者が患者を探す', (o) => o.saltLevel >= 25);
}

/**
 * 仕事場で境界に触れて得る越境。好奇心が強い者ほど多く感じ取り、すでに越境を重ねた者ほど
 * さらに引き寄せる（認知重力：重さが重さを呼び、やがて特異点が生まれる）
 */
function boundaryTouch(agent: WorldAgent, base: number): number {
  const gravity = 1 + Math.max(0, agent.effCharge) / COGNITIVE_GRAVITY_SCALE;
  return base * (agent.curiosity / MEAN_CURIOSITY) * gravity;
}

/** 鉱脈を探して歩く干潟の地点：住まいの沖から、日ごとに左右へずらす（乱数は使わない） */
function prospectSpot(state: SimulationWorldState, a: WorldAgent): { x: number; y: number } {
  const r = infoDistance(state.scale, 'deedSee') * 3;
  const day = Math.floor(state.tick / 12);
  const step = ((day + a.id) % 5) - 2;
  const x = clampWorld(a.homeX + step * r * 1.5, 0.15);
  return nearestAtLevel(x, a.y, 0.735);
}

/**
 * 仕事場に着いて働いた（docs/human-emergence-stage1-fix-spec-2026-12-14.md 2章）。生産・技能は働いたティックだけ進む。
 * 原料が足りずに止まっている間は働いたことにしない
 */
function markWork(state: SimulationWorldState, a: WorldAgent): void {
  if (waitingForSupply(state, a)) return;
  a.atWorkTick = state.tick;
  countWorkTick(a);
  noteCausal(state, `nwork:${a.species}:到着して働いたTick`);
  workTick(state, a);
}

/** 1ティックに掘れる潮珀（一人前・道具なし・技能なし・体力の真ん中で約 0.85 単位） */
const DIG_PER_TICK = 1;
/** 売り先を知らない人が試しに掘って持っておく量、売り先1つあたり持っておける量、自分で鋳る人の手元の量 */
const DIG_TRIAL_UNITS = 4;
const DIG_PER_OUTLET = 12;
const DIG_OWN_USE = 6;

/**
 * 掘った潮珀を手元に持っておける量：自分で使う（鋳造師）分、知っている売り先（売れた相手・使う人を見た）と
 * 受けた依頼の分、未経験・売り先なしでも試しに掘る分。売れ残った巡りが多いほど試しの分は減る（WorkReturns の要約）
 */
function digAllowance(state: SimulationWorldState, a: WorldAgent): number {
  if (a.job === 'minter') return DIG_OWN_USE;
  const outlets = freshOutlets(state, a, 'rawShiohaku') + a.demandNotes.filter((n) => n.job === 'miner' && n.partner !== null).length;
  const miss = a.skills.miner?.ret?.miss ?? 0;
  return DIG_TRIAL_UNITS * (1 - miss) + DIG_PER_OUTLET * outlets;
}
