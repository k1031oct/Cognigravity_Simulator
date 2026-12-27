/**
 * 故郷の帯に縛られた身体（霧の身体・海の身体）の、行き先の判断の段（2026-12-20 decideTarget の種族切替の統合）。
 *
 * これまでの AgentBehavior.behaveHighlander・behaveAbyssal の中身を、判断ごとの段に分けて並べ直した。
 * 各段は種族を読まず、本人の身体の条件（BodyTerms）と、本人の知覚・欲求・記憶・身体の状態だけを見る。
 * 行き先の決め方（注意対象の今の位置／最後に見た場所、本人の今いる位置＋帯、歩いての帰還）は前回までのものをそのまま使う。
 * 段の並びと各段の中身は、これまでの二つの関数の順と同じ（同じ身体なら同じ順に通る）。
 */
import { inStrandedCycle, type EnvClocks, type Point2D } from './types';
import type { SimulationWorldState } from './WorldState';
import type { WorldAgent } from './WorldAgent';
import type { SeededRandom } from '../utils/prng';
import { clamp } from '../utils/math';
import { capacityPlaceOf, nodeRoomAt, sandRoomAt } from '../engine/PlaceCapacity';
import { noteSand, noteShedAt } from '../engine/PlaceCapacityMeter';
import { ABYSSAL_SHED_NOISE, SHIOHAKU_NODE_VALUE_MAX } from '../data/worldConstants';
import { feelsExcursionUrge } from './NativeImpulses';
import { bandAim, highlanderReached, highlanderTideTurn, homeBandAim, partneredHighlanderAim } from '../engine/NativeWays';
import { bumpIndividual } from '../engine/IndividualMeter';
import { inscribeSandMandala, inscribeShiohakuCrystal } from '../engine/RecordedMedia';
import { markGuard } from '../engine/ConceptEmergence';
import { infoDistance } from '../data/informationChannels';
import { excursionDestination, seenById } from '../engine/Attention';
import { noteExcursionDestination, noteExcursionHeld } from '../engine/AttentionMeter';
import { TARGET_PUSH_STOP } from './AgentInteraction';
import { noteForager, noteSnapshot, retClassOf } from '../engine/IgnitionFunnel';
import { meterOf, noteCausal } from '../engine/EmergenceMeter';
import { nativeDailyNeed, naturalFoodAtHand } from '../engine/NativeMetabolism';
import { carryToStore, gatherSurplus } from '../engine/PlaceStoring';
import { APPETITE_SATIETY } from '../engine/PopulationCarryingCapacity';
import { AWAY_MIN_ENERGY, HUNGRY_NATIVE } from './NativeSocialLife';
import { advanceBasePlan, aimAt } from '../engine/BaseBuilding';
import { atGreatCrystal } from '../engine/GreatCrystal';
import { crystalPlace } from './GreatCrystalTypes';
import { groundFrom } from '../engine/JudgmentMeter';
import { giveKirimizuAt, kirimizuPlaceOf } from '../engine/KirimizuPlaces';
import { noteGift, noteOthersMoved, snapshotPlaces } from '../engine/KirimizuMeter';
import { atFeedBand, tidePhaseOf, type BodyTerms } from './BodyTerms';
import { bandsAim, levelAim, levelAimWhere } from '../engine/NoWay';
import { arriveHomeward, belowNativeLines, departOnExcursion, endHomeward, excursionHeldBack, homewardRecovered, lineReason, startHomeward } from './SeaHomeward';
import { bandAt, bandOfLevel, homelandX, homelandAtLevel } from './Geography';
import { clampWorld } from '../data/worldScale';

/** 判断の段が読むもの（本人・本人が感じた潮と霧・本人の身体の条件） */
export interface JudgeCtx {
  agent: WorldAgent;
  env: EnvClocks;
  state: SimulationWorldState;
  rng: SeededRandom;
  /** 本人が感じた潮・霧の段（space/Perception.feltClimate） */
  tide: number;
  mist: number;
  body: BodyTerms;
}

/** 霧の身体：霧の濃い稜線に居続けると体が霧へ寄っていく速さ（霧の濃さ1あたり）と、霧の薄い時に戻る速さ */
const HIGHLANDER_MIST_DRIFT = 0.1;
export const HIGHLANDER_MIST_RECOVERY = 0.03;
/** 霧化を避けて留まる地形の段（霧の毒の届く段 0.26 より下） */
const MIST_SHELTER_LEVEL = 0.32;

const away = (a: WorldAgent): boolean => a.cycleState === 'excursion' || inStrandedCycle(a);
const homeAim = (c: JudgeCtx, path: string): Point2D => homeBandAim(c.state, c.agent, path, c.body.homeBandLevel!);

/**
 * 海の身体の食べに戻る行き先：空腹なら、採れなかった記憶のない食料帯のうち今いる所から最も近い所へ。
 * それが故郷の帯なら、また空腹でなければ（体力低下だけの帰還）、homeAim のまま。空腹の線は往復中なら往復の終わりの線
 */
function feedAim(c: JudgeCtx, path: string): Point2D {
  const { agent, state, body } = c;
  if (agent.satiety >= (agent.homeward || agent.forage ? APPETITE_SATIETY : HUNGRY_NATIVE)) return homeAim(c, path);
  const bands = body.feedBand!.bands.filter((b) => !agent.seaEmpty.includes(b));
  if (bands.length === 0) return homeAim(c, path);
  const p = bandsAim(state, agent, bands);
  const band = bandAt(p.x, p.y);
  // 候補の帯が世界になければ nearestInBands は今の位置を返す
  if (band === bandOfLevel(body.homeBandLevel!) || !bands.includes(band)) return homeAim(c, path);
  bumpIndividual(state, `5 行き先:${path}:本人の今いる所から故郷の帯でない食料帯へ`);
  groundFrom(agent.seaEmpty.length > 0 ? '記憶' : '本人の今いる位置＋帯');
  return aimAt(agent, p, bandAt(agent.x, agent.y) === band);
}

/** 終わりの身体：老いか、霧化・濁りが線を越えれば、還る先へ（霧散葬・沈殿葬） */
export function funeralStage(c: JudgeCtx): Point2D | null {
  const { agent, body } = c;
  const f = body.funeral;
  if (!f) return null;
  const dissolve = f.dissolve === 'etherealness' ? agent.etherealness : agent.noise;
  if (!(agent.age > agent.maxAge * 0.88 || dissolve > f.line)) return null;
  groundFrom('身体の状態');
  if (f.to === 'mistPeak') {
    agent.etherealness += 0.45;
    agent.intent = '霧散葬（山頂の白霧へ還る）';
    return levelAim(c.state, agent, 0.04);
  }
  agent.intent = '沈殿葬（深海大結晶の土台へ同化）';
  return homelandAtLevel(homelandX(0.5), 0.94);
}

/**
 * 反抗した山・海の民の周期の表示を、いまいる所に合わせる（2026-12-26 ユーザー判断）。どの段で行き先が決まる拍でも合うよう、並びの最初に置く（行き先は返さない）。
 * 体の食べ・休める帯（山の民は稜線、海の民は海の食料帯）にいれば apart（反抗して離れている）、離れれば、反抗した時（WorldAgent.triggerRebellion）と同じ stranded。
 * 残留のカウントと帰還の記録には触れず、職・務めを止める条件も stranded と同じ（types.inStrandedCycle）。
 * 学習の対策 sink_to_crystal・climb_home で home になった反抗者も、次の拍にここで合わせ直す（反抗している間は home の扱いを受けない）
 */
export function rebelWhereaboutsStage(c: JudgeCtx): Point2D | null {
  const { agent, state, body } = c;
  if (!body.rebel || !body.formed || !agent.isRebel) return null;
  const shown = atFeedBand(body, agent) ? 'apart' : 'stranded';
  if (agent.cycleState === shown) return null;
  bumpIndividual(state, `6 反抗した${agent.species === 'abyssal' ? '海' : '山'}の民の周期の表示:${agent.cycleState}→${shown}`);
  agent.cycleState = shown;
  return null;
}

/** 反抗が伴侶との暮らしより先の身体：反抗すれば反抗の帯へ（注意対象／本人の今いる所から帯へ） */
export function rebelOverBondStage(c: JudgeCtx): Point2D | null {
  const r = c.body.rebel;
  if (!r || !r.overBond || !c.agent.isRebel) return null;
  c.agent.intent = '文化反抗：無所有を破りタイダルゾーンで活動';
  return bandAim(c.state, c.agent, r.bandLevel, '反抗した山の民');
}

/** 伴侶と暮らしながら食べに下りる身体：伴侶を失った時の往復の片付け（行き先は返さない） */
export function bondLossStage(c: JudgeCtx): Point2D | null {
  const { agent, state, body } = c;
  if (!body.bondForage) return null;
  if (agent.getZone() === 'tidal') noteCausal(state, `exc:潮間帯にいたTick:${retClassOf(agent)}`);
  // 伴侶のいる海の民：生理（空腹・体力低下）を台本より前に。反抗者でも採食の往復に出て、結ばれた場所・拠点へ戻る
  if (agent.forage && agent.partnerId === null) {
    // 食べに出ている間に伴侶がいなくなった（相手の死・出産後の別れ）：往復は戻らずに終わる
    noteCausal(state, 'forage:戻れなかった:往復の途中で伴侶がいなくなった');
    noteCausal(state, `ret:${retClassOf(agent, true)}:届かなかった・戻れなかった:往復の途中で伴侶がいなくなった`);
    agent.forage = null;
  }
  if (agent.partnerId === null) {
    agent.bondSet = false;
    // 運ぶ先を失った荷は、手元の食料に戻る
    agent.storeHaul = null;
  }
  return null;
}

/** 潮で稜線へ歩いて帰る身体：潮の変わり目（伴侶のいない時）と、稜線に着いたかの観測（行き先は返さない） */
export function ridgeTideStage(c: JudgeCtx): Point2D | null {
  const { agent, state, body } = c;
  if (body.homing !== 'ridgeWalk') return null;
  const currentPhase = tidePhaseOf(body, c.tide);
  if (agent.partnerId === null && currentPhase !== agent.lastCyclePhase) {
    agent.lastCyclePhase = currentPhase;
    // 潮が満ちれば稜線へ歩いて帰り始め、引いた時にまだ届いていなければ残留（NativeWays。旧判定 canReturnHome は使わない）
    highlanderTideTurn(state, agent, currentPhase, c.rng);
    if (currentPhase === body.outPhase && agent.cycleState === 'home' && feelsExcursionUrge(agent)) {
      agent.cycleState = 'excursion';
    }
  }
  highlanderReached(state, agent, atFeedBand(body, agent));
  return null;
}

/** 伴侶との暮らし：決めた拠点づくりの往復、なければ伴侶のそば・結ばれた場所（海の身体は腹が減れば食料帯へ食べに下りる） */
export function bondStage(c: JudgeCtx): Point2D | null {
  const { agent, state, body } = c;
  if (body.homeBandLevel === null || agent.partnerId === null) return null;
  if (body.bondForage) {
    if (agent.homeward) endHomeward(agent, state, '伴侶ができた');
    // 伴侶のいる反抗者も、反抗の印（isRebel・rebellion）は消さずに、線を下回れば採食の往復、そうでなければ
    // 結ばれた場所・拠点で伴侶と暮らす既存の経路へ（反抗者の行き先へは返さない）
    if (agent.isRebel) noteCausal(state, `rebel:伴侶ありTick:${agent.forage || belowNativeLines(agent) ? '採食の往復' : '結ばれた場所・拠点・伴侶のそば'}`);
    return bondForageAim(c);
  }
  const haul = advanceBasePlan(state, agent);
  if (haul) {
    groundFrom('記憶');
    return haul;
  }
  agent.intent = 'タイダルゾーンで海の伴侶と寄り添う';
  return partneredHighlanderAim(state, agent);
}

/** 反抗が伴侶との暮らしの後の身体（伴侶のない反抗者）：線を下回れば海の食料帯へ食べ・休みに戻り（行き先は feedAim）、線まで戻れば反抗の帯へ */
export function rebelStage(c: JudgeCtx): Point2D | null {
  const { agent, state, body } = c;
  const r = body.rebel;
  if (!r || r.overBond || !agent.isRebel) return null;
  const rebelTarget = (): Point2D => {
    agent.intent = '文化反抗：同調網を離脱し陸上へ脱走';
    return bandAim(state, agent, r.bandLevel, '反抗した海の民');
  };
  if (!agent.homeward && belowNativeLines(agent)) startHomeward(agent, state, lineReason(agent));
  const hr = agent.homeward;
  if (!hr) return rebelTarget();
  if (hr.reached < 0 && atFeedBand(body, agent)) arriveHomeward(agent, state, false);
  if (hr.reached >= 0 && homewardRecovered(agent)) {
    endHomeward(agent, state, '線まで戻り、反抗者の暮らしへ戻った');
    return rebelTarget();
  }
  noteCausal(state, `home:帰る途中Tick:反抗者${hr.reached >= 0 ? ':着いて回復中' : ''}`);
  agent.intent = hr.reached >= 0 ? '反抗者のまま、海の深みで食べ・休んでいる' : '反抗者のまま、海の深みへ食べ・休みに戻ろうとしている';
  return feedAim(c, '帰ろうとしている反抗した海の民');
}

/** 潮か生理の線で海の食料帯へ帰る身体：潮の変わり目、越境先の生理の線、着いたか・線まで戻ったか（行き先は返さない） */
export function seaTideStage(c: JudgeCtx): Point2D | null {
  const { agent, state, body, rng } = c;
  if (body.homing !== 'seaFeed') return null;
  const below = belowNativeLines(agent);
  const currentPhase = tidePhaseOf(body, c.tide);
  if (currentPhase !== agent.lastCyclePhase) {
    agent.lastCyclePhase = currentPhase;
    if (currentPhase === body.outPhase) {
      // 帰ろうとしていたのに、潮が満ちるまでに故郷の食料帯へ届かなかった：残留（結果の観測。行動は帰ろうとしたまま）
      if (agent.homeward && agent.homeward.reached < 0 && away(agent)) {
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
    } else if (away(agent) && !agent.homeward) {
      // 潮が引いた：越境を終えて故郷へ帰ろうとする。届くかは距離・身体・移動そのもので決まる（旧判定 canReturnHome は測定にだけ残す）
      startHomeward(agent, state, '潮が引いた');
    }
  }
  // 越境先で腹が減る・疲れる（既存の生理の線 HUNGRY_NATIVE・AWAY_MIN_ENERGY）と、潮を待たずに故郷へ帰ろうとする
  if (away(agent) && !agent.homeward && below) {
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
  if (h && h.reached < 0 && atFeedBand(body, agent)) arriveHomeward(agent, state, true);
  if (h && h.reached >= 0 && agent.homeward && homewardRecovered(agent)) endHomeward(agent, state, '線まで戻り、通常の周期へ');
  return null;
}

/** 稜線へ歩いて帰る途中：本人の今いる所から四方で最も近い故郷の帯の所へ */
export function ridgeReturnStage(c: JudgeCtx): Point2D | null {
  const { agent } = c;
  if (c.body.homing !== 'ridgeWalk' || agent.ridgeReturnStart < 0) return null;
  agent.intent = agent.cycleState === 'stranded' ? `帰り着けず残留中(${agent.strandedCycles}周期目)・稜線へ帰ろうとしている` : '潮が満ち、稜線へ帰ろうとしている';
  return homeAim(c, '帰ろうとしている山の民');
}

/**
 * 伴侶と暮らしながら食べに下りる身体（伴侶のいる海の民。これまでの partneredAbyssal）：結ばれた場所・拠点に戻る。伴侶は見える範囲で見えた時だけ居場所を覚え直す。
 * 腹が空けば（NativeSocialLife.HUNGRY_NATIVE を下回る）、海の食料帯（行き先は feedAim。故郷の帯か、採れなかった記憶や
 * 近さによっては帯5）へ下りて、既存の食事（NativeMetabolism）で食べる。食欲の線（APPETITE_SATIETY）まで戻れば、
 * 結ばれた場所・拠点へ戻る。食料は保証しない（食べられなければ海に留まったまま）。懐胎中も同じ
 */
function bondForageAim(c: JudgeCtx): Point2D {
  const { agent, state, body } = c;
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
      if (atFeedBand(body, agent) && f.reached < 0) {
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
        return feedAim(c, '採食の往復の海の民');
      }
    }
    // 食べ終えた後、帰る前に、食べ切らない分を採って、結ばれた場所（拠点）へ運んで蓄える（PlaceStoring）
    // 1回の採食の往復につき1度だけ（拠点が食料帯のすぐそばでも、置いた後にまた採り始めない）
    if (!f.hauled && gatherSurplus(state, agent, nativeDailyNeed(agent))) {
      agent.intent = '帰る前に、拠点へ持ち帰る食料を採る';
      groundFrom('本人の今いる位置＋帯');
      return { x: agent.x, y: agent.y };
    }
    f.hauled = true;
    const carry = agent.bondSet ? carryToStore(state, agent, { x: agent.bondX, y: agent.bondY }) : null;
    if (carry) {
      groundFrom('記憶');
      return carry;
    }
    if (agent.bondSet && Math.hypot(agent.x - agent.bondX, agent.y - agent.bondY) > TARGET_PUSH_STOP) {
      agent.intent = '食べ終え、結ばれた場所（拠点）へ戻る';
      groundFrom('記憶');
      return { x: agent.bondX, y: agent.bondY };
    }
    noteCausal(state, agent.bondSet ? 'forage:結ばれた場所か拠点へ戻った' : 'forage:戻る場所がなく往復を終えた');
    noteCausal(state, `ret:${cls}:${agent.bondSet ? '元の暮らしへ戻った（結ばれた場所・拠点）' : '戻る場所がなく往復を終えた'}`);
    noteCausal(state, 'forage:往復Tick', state.tick - f.start);
    agent.forage = null;
  }
  // 決めた拠点づくりの往復の間だけ、その往復の行き先を差し込む。採食の往復（上）が先で、その間は往復は進まない（BaseBuilding）
  const haul = advanceBasePlan(state, agent);
  if (haul) {
    groundFrom('記憶');
    return haul;
  }
  agent.intent = agent.isRebel ? '文化反抗のまま、結ばれた場所で山の伴侶と寄り添う' : 'タイダルゾーンで山の伴侶と寄り添う';
  const p = seenById(state, agent, agent.partnerId!, infoDistance(state.scale, 'deedSee'));
  if (p) {
    agent.mateX = p.x;
    agent.mateY = p.y;
    agent.mateSeen = state.tick;
    groundFrom('知覚した対象');
    return { x: p.x, y: p.y };
  }
  if (agent.bondSet) {
    groundFrom('記憶');
    return { x: agent.bondX, y: agent.bondY };
  }
  groundFrom(agent.mateSeen < 0 ? '本人の今いる位置＋帯' : '最後に見た場所');
  return agent.mateSeen < 0 ? { x: agent.x, y: agent.y } : { x: agent.mateX, y: agent.mateY };
}

/** 注意対象への行き先（越境中と故郷の周期の共通）：見えていればその相手の今の位置、見えていなければ最後に見た場所。注意対象がなければ null。place は測定の名前だけ */
function attentionAim(c: JudgeCtx, place: string, visibleIntent: string, lastSeenIntent: string): Point2D | null {
  const { agent, state } = c;
  const dest = excursionDestination(state, agent);
  if (!dest) return null;
  noteExcursionDestination(state, agent, dest.visible ? '見えている注意対象' : '最後に見た場所', dest.att, place);
  agent.intent = dest.visible ? visibleIntent : lastSeenIntent;
  groundFrom(dest.visible ? '知覚した対象' : '最後に見た場所');
  return { x: dest.x, y: dest.y };
}

/** 越境中：（海の身体は濁りを浅瀬で潮珀として吐き、帰還中なら故郷の帯へ、吐く浅瀬が塞がっていれば別の浅瀬へ）注意対象の今の位置／最後に見た場所、なければ本人の今いる位置から越境の帯へ */
export function awayStage(c: JudgeCtx): Point2D | null {
  const { agent, state, body } = c;
  if (body.awayBandLevel === null || !away(agent)) return null;
  if (body.homing === 'ridgeWalk') {
    agent.intent = agent.cycleState === 'stranded' ? `帰還失敗・残留中(${agent.strandedCycles}周期目)` : '干潮のタイダルゾーンへ下山';
    return bandAim(state, agent, body.awayBandLevel, '越境した山の民');
  }
  if (body.shedsAmber) shedAmber(c);
  if (agent.homeward) {
    // 帰ろうとしている：四方で最も近い故郷の海の深みへ（伴侶のいる海の民の採食と同じ行き先）。覚えた相手への注意より、潮・生理の帰還が先
    noteExcursionHeld(state, agent, agent.homeward.reason === '潮が引いた' ? '潮' : `生理の線（${agent.homeward.reason}）`);
    noteCausal(state, `home:帰る途中Tick${agent.cycleState === 'stranded' ? ':残留と記録された後' : ''}`);
    agent.intent = agent.cycleState === 'stranded' ? `帰り着けず残留中(${agent.strandedCycles}周期目)・海の深みへ帰ろうとしている` : '故郷の海の深みへ帰ろうとしている';
    return feedAim(c, '帰ろうとしている海の民');
  }
  // 濁りを吐こうとした浅瀬が塞がっていた：別の浅瀬を探す。濁りは身体のことなので、覚えた相手への注意より先（帰還・生理の線より後）
  const other = body.shedsAmber ? otherShallowsAim(c) : null;
  if (other) return other;
  // 帰還中でない越境中の行き先：実際に接触して蓄積した相手（注意対象）がいれば、見えていればその相手の今の位置、
  // 見えていなければその相手を最後に見た場所（全知で追わない）。関係記憶がなければ、本人の今いる所から四方で最も近い越境の帯の所へ
  const aim = attentionAim(c, '越境先', '越境先で、接触した相手（注意対象）のもとへ', '越境先で、接触した相手を最後に見た場所へ');
  if (aim) return aim;
  noteExcursionDestination(state, agent, '本人の今いる所から帯へ', null);
  agent.intent = agent.cycleState === 'stranded' ? `帰還失敗・残留中(${agent.strandedCycles}周期目)` : '満潮のタイダルゾーンへ越境';
  bumpIndividual(state, '5 行き先:越境した海の民:本人の今いる所から帯へ');
  groundFrom('本人の今いる位置＋帯');
  return levelAim(state, agent, body.awayBandLevel);
}

/**
 * 濁りを吐こうとした浅瀬が結節で塞がっていた海の民の行き先（2026-12-26 判断）：越境の帯の高さの所のうち、塞がっていた覚えのない場所の、
 * 本人の今いる所から四方で最も近い所へ。行き先の選び直しの形は、採れなかった帯を外す seaEmpty・着けないと知った所を外す noWay と同じ。
 * 使うのは本人が吐けなかった覚えと本人の位置だけで、行く先が空いているかは読まない（着いて吐いてみて初めて分かり、塞がっていればそこも覚えて次を探す）。
 * 濁りが線を下回るか、塞がっていた覚えがなければ null（既存の行き先のまま）
 */
function otherShallowsAim(c: JudgeCtx): Point2D | null {
  const { agent, state, body } = c;
  if (agent.fullShallows.length === 0 || agent.noise < ABYSSAL_SHED_NOISE) return null;
  const untried = (x: number, y: number): boolean => !agent.fullShallows.includes(capacityPlaceOf(x, y));
  // 覚えのない浅瀬にいる（いま吐けた）：線を下回るまでここで吐く
  const here = agent.getZone() === 'tidal' && untried(agent.x, agent.y);
  const p = here ? { x: agent.x, y: agent.y } : levelAimWhere(agent, body.awayBandLevel!, untried);
  if (!p) return null;
  bumpIndividual(state, `5 行き先:越境した海の民:${here ? '別の浅瀬で吐いている' : '塞がった浅瀬の覚えを除いて別の浅瀬へ'}`);
  agent.intent = here ? '別の浅瀬で、濁りを潮珀として吐き出す' : '浅瀬が潮珀で塞がっていたので、別の浅瀬を探す';
  groundFrom('記憶');
  return aimAt(agent, p, here);
}

/**
 * 濁りの溜まった海の民は、越境先の浅瀬でそれを潮珀として吐き出す（濁りが深いほど鉱脈は大きい）。
 * 吐き出すのは本人が実際に浅瀬（既存の領域判定で潮間帯）にいる Tick だけで、結節は本人のいる場所に生まれる。
 * 故郷の海にいる間は吐き出さない（離れた浅瀬に結節を作らない）。浅瀬の鉱脈がいっぱいで吐き出せなければ、排出が滞る（NativeProblems）。
 * 吐こうとして吐けなかった場所は本人が覚え（fullShallows）、この越境の間は行き先から外す（otherShallowsAim）
 */
function shedAmber(c: JudgeCtx): void {
  const { agent, state } = c;
  const zone = agent.getZone();
  if (agent.noise >= ABYSSAL_SHED_NOISE && zone !== 'tidal') {
    noteCausal(state, `amber:濁りは線以上だが浅瀬にいない（吐き出さず）:${zone}${agent.homeward ? ':帰還中' : ''}`);
  }
  if (agent.noise < ABYSSAL_SHED_NOISE || zone !== 'tidal') return;
  // 結節は本人のいる場所に生じる。吐けるかはその場所（粗い場の区画）にいまある結節の数だけで決まり、世界の総数は見ない（engine/PlaceCapacity）
  const sx = clampWorld(agent.x, 0.02);
  const sy = clampWorld(agent.y, 0.02);
  const place = capacityPlaceOf(sx, sy);
  if (!nodeRoomAt(state, place)) {
    noteShedAt(state, place, false);
    agent.shedBlockedTick = state.tick;
    noteCausal(state, 'amber:その場所の結節の容量で吐き出せなかった');
    if (!agent.fullShallows.includes(place)) agent.fullShallows.push(place);
    return;
  }
  noteShedAt(state, place, true);
  if (agent.fullShallows.length > 0) agent.fullShallows = agent.fullShallows.filter((p) => p !== place);
  const node = {
    // 世界の端の既存の座標制限（縁から 0.02）だけ。本人は移動でその内側にいるので、ふつうは本人の座標そのまま
    x: sx,
    y: sy,
    value: clamp(16 + (agent.noise - ABYSSAL_SHED_NOISE) * 0.5, 16, SHIOHAKU_NODE_VALUE_MAX),
    origin: 'shed' as const,
    shedBy: agent.id,
    born: state.tick,
  };
  state.shiohakuNodes.push(node);
  inscribeShiohakuCrystal(state, agent, node.x, node.y);
  agent.noise = Math.max(0, agent.noise - 8);
  noteShed(state, agent, node);
}

/** 霧の身体：本人が感じた霧が濃ければ、霧水を恵む・霧を避ける・濃霧に乗る */
export function mistStage(c: JudgeCtx): Point2D | null {
  const { agent, state, body, mist } = c;
  if (!body.mistBody || body.homeBandLevel === null || !(mist > 0.38)) return null;
  // 体と物質への作用に使う生の霧の濃さ（判断には使わない）
  const rawMist = c.env.mistLevel;
  // 山の民は霧が濃いほど多くの霧水を恵む。恵みは本人のいる場所の在庫へだけ付く（engine/KirimizuPlaces。量 0.1 × 霧・上限180 は従来の写し）
  const giftPlace = kirimizuPlaceOf(agent.x, agent.y);
  const before = snapshotPlaces(state);
  const gave = giveKirimizuAt(state, giftPlace, 0.1 * rawMist);
  noteGift(state, giftPlace, gave);
  noteOthersMoved(state, '山の民の恵み', before, giftPlace);
  // 霧から離れて暮らすと決めた山の民（学習の対策）は、霧の毒の届かない低い所に留まる
  const L = agent.learning;
  if (L && L.mistShelterUntil > state.tick && mist <= 0.65) {
    agent.intent = '霧の濃い稜線を避け、低い所で霧水を恵む';
    if (agent.etherealness > 0) agent.etherealness = Math.max(0, agent.etherealness - HIGHLANDER_MIST_RECOVERY);
    bumpIndividual(state, '5 行き先:霧を避ける山の民:本人の今いる所から避け場の高さへ');
    groundFrom('本人の今いる位置＋帯');
    return levelAim(state, agent, MIST_SHELTER_LEVEL);
  }
  // 霧の濃い稜線に居続けると、老いる前でも体が霧へ寄っていく（霧化の進み過ぎ。毒場の印を知っていれば和らぐ）
  agent.etherealness = Math.min(100, agent.etherealness + HIGHLANDER_MIST_DRIFT * rawMist * markGuard(agent, state.tick));
  if (mist > 0.65) {
    agent.intent = '濃霧に乗りタイダルゾーンへ入り込む';
    return bandAim(state, agent, 0.44, '濃霧に乗る山の民');
  }
  agent.intent = '白霧と共に境界へ霧水を恵む';
  bumpIndividual(state, '5 行き先:霧水を恵む山の民:本人の今いる所から境界の高さへ');
  groundFrom('本人の今いる位置＋帯');
  return levelAim(state, agent, 0.24);
}

/**
 * 故郷の周期の海の身体の、接触した相手への注意（2026-12-25 ユーザー判断：海の民も故郷の周期で、実際に接触した相手に注意を向ける）。
 * 順：帰還・生理の線 → 注意対象（見えていれば今の位置、見えていなければ最後に見た場所）→ 次の段（故郷の帯）。
 * 生理の線をここで見るのは、故郷の周期の海の身体には帰還が始まらず（線の判定は越境中だけ）、homeStage で故郷の帯へ歩くことが
 * そのまま食べに戻ることになるため。大結晶との同期は段によらず、そばにいるかだけで決まる（engine/GreatCrystal。この段で行き先が決まった拍も同じ）
 */
export function homeAttentionStage(c: JudgeCtx): Point2D | null {
  const { agent, state, body } = c;
  if (body.homing !== 'seaFeed' || body.homeBandLevel === null || agent.cycleState !== 'home') return null;
  if (agent.homeward || belowNativeLines(agent)) {
    const reason = agent.homeward ? agent.homeward.reason : lineReason(agent);
    noteExcursionHeld(state, agent, reason === '潮が引いた' ? '潮' : `生理の線（${reason}）`, '故郷の行き先');
    return null;
  }
  return attentionAim(c, '故郷の行き先', '故郷の周期で、接触した相手（注意対象）のもとへ', '故郷の周期で、接触した相手を最後に見た場所へ');
}

/**
 * 故郷の帯：本人の今いる所から四方で最も近い、故郷の帯の高さの所へ（稜線の砂絵は身体の共鳴）。
 * 大結晶と共鳴する身体（海の身体）は、生まれつき知っている大結晶のそばへ向かう（本能。2026-12-26 判断）。
 * ただし帰還中・生理の線以下は海の食料帯へ食べに戻るのが先（行き先は feedAim。homeAttentionStage と同じ順。この段が食べに戻る役も兼ねるため）。
 * 同期そのもの（濁り・知識）はこの段では起こさず、そばにいるかだけで決まる（engine/GreatCrystal）
 */
export function homeStage(c: JudgeCtx): Point2D | null {
  const { agent, state, body } = c;
  if (body.homeBandLevel === null) return null;
  if (body.mistBody && agent.etherealness > 0) agent.etherealness = Math.max(0, agent.etherealness - HIGHLANDER_MIST_RECOVERY);
  if (body.homeResonance === 'sand') {
    // 稜線で満ちきった共鳴は砂絵として地に描かれる（描くと力を使う）
    // 砂絵は本人のいる場所の砂に描かれる。描けるかはその場所（粗い場の区画）にいまある砂絵の数だけで決まり、世界の総数は見ない（engine/PlaceCapacity）
    const place = capacityPlaceOf(agent.x, agent.y);
    const room = agent.energy >= 100 && sandRoomAt(state, place);
    if (agent.energy >= 100) noteSand(state, '稜線の共鳴', place, room);
    if (room) {
      const art = { x: agent.x, y: agent.y, life: 100 };
      state.sandArts.push(art);
      inscribeSandMandala(state, agent, art);
      agent.energy -= 25;
    }
  }
  // 体力の回復は台本の分岐ではなく、本人がいた場所（故郷の帯）で受ける（restOnHomeGround）。測定のみ：この分岐に入った時の場所
  noteCausal(state, `homeRest:旧台本の分岐に入ったTick:${body.homeResonance === 'sand' ? 'highlander' : 'abyssal'}:${naturalFoodAtHand(agent) ? '帯の内' : '帯の外'}`);
  if (body.homeResonance === 'crystal') {
    if (agent.homeward || belowNativeLines(agent)) {
      agent.intent = '故郷の海の深みへ食べに戻る';
      return feedAim(c, '故郷の海の民');
    }
    const here = atGreatCrystal(state, agent);
    agent.intent = here ? '深海大結晶と記憶振動を同期' : '深海大結晶のそばへ向かう';
    bumpIndividual(state, '5 行き先:故郷の海の民:生まれつき知る大結晶のそばへ');
    groundFrom('本能');
    // 押す力が止まる距離は、着いたとみなす距離より広い。建築地へ向かう時と同じく、届くまで少し先を目指す
    return aimAt(agent, crystalPlace(state.greatCrystal), here);
  }
  agent.intent = '無言の稜線で言語外共鳴';
  return homeAim(c, '稜線の山の民');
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
