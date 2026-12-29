/**
 * ミッションの創発と物品の購入（企画書 v2.2 第4章の4段階ループを2D シミュレーター向けに簡略化）
 *
 * 1生活日に4回、大人の人間（非偉人・非不死）一人ひとりが
 *   ① 現象の知覚：食料の値段と手持ちの塩貨、手袋・道具・武具の有無、戦乱、塩化、思考の濁り
 *   ② 課題認識：思考偏差 W と状態から、今いちばん差し迫った課題（ミッション）を1つ選ぶ
 *   ③ 自律解決：W で手段が分かれる
 *        - 買う（buy）：目標額を決めて不要な出費（酒場の一皿・霧水）を控えて貯め、貯まったら近くの作り手から買う
 *        - 作る（make）：時間執着 w4 が強く w3 を上回り、作り方（レシピ）を知る者は、道具と手袋を時間をかけて自分で作る（資材1を使う）
 *   ④ 解決不能 → 助けの表出：一定の日数で解決できなければ骨笛で周囲へ助けを求める（InformationPropagation の会話）。
 *        霧と水に減衰する声を聞き取れた者のうち、自分の余り（手持ち−確保分）があり、呼び手についての自分の推量に引力の勝る者が、
 *        余りを渡す（呼び手の課題・不足は読まない。2026-12-21 判断16。VoiceResponder）。受け取って目標に届けば解決し、
 *        誰も応えなければ課題は破綻し、濁りが増す（その結末が次の現象になる）。助けを求めた記録がイベントとして残る。
 *        破綻は反抗思想（rebellion）に変わる：破綻の瞬間に +5、さらに最近の破綻率に応じて見直しごとに溜まる
 *        （どちらも × (1 − 同調性)）。反抗思想は塩一揆・反逆者化・襲撃の火種になる。
 *
 * 課題とは別に、脅威に襲われたことも、助けを求める困りごとになる（2026-12-29 の決定。processAttacked）。1つの困りごとに1度・声の道は課題と同じ。
 * 違いは、待たずに呼べること・子どもも呼ぶこと・脅威を見失えば（傷が残っていても）終わること。課題の座は取らず、果たせなかった不満も残さない。
 *
 * 物品は作り手の手元にあり、近くの作り手と塩貨で売り買いする。市場はなく、値段は言い値と付け値の釣り合いで成る（Trade）。代金は売り手へ直接渡る。
 *   手袋・防護具（量産品・工房の作り手）：塩貨の溶解を抑える・毒を防ぐ
 *   道具（tools・道具職人）：仕事の進みが 1.15 倍。1日に約3% × 扱いの粗さ（w1・w4 が低いほど壊しやすい）の確率で壊れる
 *   武具（weapons・武具師）：紛争の消耗に対する闘う力が 1.2 倍。1日に約2% の確率で壊れる
 *   霧水（調合師）：思考の濁りを晴らす
 * 税の制度はない。
 */

import { lifeBeats } from '../data/timeScale';
import { isSocialBeing } from '../models/SpeciesSociety';
import { addGrievance, easeGrievance } from './Grievance';
import { withAgentEconomyScoped } from './LocalEconomy';
import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { SeededRandom } from '../utils/prng';
import type { JobId } from '../data/ecologyAndIndustries';
import { getJobDefinition } from '../data/ecologyAndIndustries';
import { TOPIC_DEFINITIONS } from '../data/informationChannels';
import { clamp } from '../utils/math';
import { useOwn } from './OwnedStock';
import { purchasedFoodShare } from './FoodMarket';
import type { GoodKind } from '../models/CommerceTypes';
import { buyGood } from './Trade';
import { personalDailyFoodNeed } from './PopulationCarryingCapacity';
import { knowsRecipe } from './InformationPropagation';
import { trialRecipe } from './SpeakerTrust';
import { askForRecipe, broadcastSos, learnRecipeByPractice } from './InformationSituations';
import { reportDeed } from './Renown';
import { answerChildVoice } from './ChildVoiceHandOff';
import { answerVoice } from './VoiceResponder';
import { rushToVoice } from './VoiceRush';
import { satisfyDesire } from './Desires';

export type MissionKind = 'food_security' | 'gloves' | 'tool' | 'weapon' | 'salt_cure' | 'clear_mind' | 'gear';
export type MissionRoute = 'buy' | 'make';

export interface Mission {
  kind: MissionKind;
  route: MissionRoute;
  /** 必要な塩貨（buy）。make では 0 */
  target: number;
  /** 引き受けたティック */
  since: number;
  /** 作る手間の進み（make、0〜1） */
  progress: number;
  /** 引き受けたときの差し迫り具合 */
  urgency: number;
  /** 市で値切った（SocietySystem。1つの課題につき1回） */
  bargained?: boolean;
  /** 行き詰まって助けを求めた（1つの課題につき1回） */
  askedHelp?: boolean;
  /** 期限（ティック）。これを過ぎても果たせなければ課題は消え、不満が残る（性質定義 3） */
  deadline: number;
  /** 欲求（完遂欲）から自分で引き受けた課題。果たせなくても不満は残さない（欲求は「得たい」で、不満の経路とは別） */
  fromDesire?: boolean;
}

/** 脅威に襲われた困りごと。since は、脅威を見失わないうちの最初に襲われたティック */
export interface AttackTrouble {
  kind: 'attacked';
  since: number;
  askedHelp?: boolean;
}

/** 助けを求められる困りごと：課題か、脅威に襲われたこと */
export type Trouble = Mission | AttackTrouble;

export const MISSION_LABELS: Record<MissionKind, string> = {
  food_security: '数日分の食費を蓄える',
  gloves: '亜鉛手袋を手に入れる',
  gear: '濁りと霧の毒を防ぐ防護具を手に入れる',
  tool: '仕事の道具を手に入れる',
  weapon: '身を守る武具を手に入れる',
  salt_cure: '塩化を治す診療代を工面する',
  clear_mind: '霧水で濁りを晴らす',
};

export const TROUBLE_LABELS: Record<Trouble['kind'], string> = { ...MISSION_LABELS, attacked: '襲ってきた脅威から身を守る' };

/** 診療代（サービスの料金）。物品の値段は売り手と買い手の売り買いで決まる（Trade） */
export const SALT_CURE_FEE = 3;

const MISSION_GOOD: Partial<Record<MissionKind, GoodKind>> = {
  gloves: 'gloves',
  gear: 'gear',
  tool: 'tool',
  weapon: 'weapon',
  clear_mind: 'mistWater',
};
/** 課題を見直す間隔（ティック。人間の一生は7〜10生活日と短いため、1日に4回見直す） */
const MISSION_REVIEW_TICKS = lifeBeats(10);
/** 見直し1回ごとに武具・装具が壊れる確率（道具はマテリアルの疲労で壊れる。space/Fatigue） */
const WEAPON_BREAK_PER_REVIEW = 0.005;
const GEAR_BREAK_PER_REVIEW = 0.006;
/** 食費の蓄えの目標（何日分の食費か） */
export const FOOD_RESERVE_DAYS = 3;
/** このティック数で解決できなければ助けを求める（1.5生活日） */
const STUCK_TICKS = lifeBeats(60);
/** 課題の期限：差し迫った課題ほど短い（ティック） */
const DEADLINE_MIN_TICKS = lifeBeats(80);
const DEADLINE_MAX_TICKS = lifeBeats(240);
/** 期限を過ぎた課題が残す不満（差し迫り具合 1 のとき） */
const GRIEVANCE_PER_EXPIRED = 18;
/** やり遂げた課題が和らげる不満 */
const GRIEVANCE_EASED_PER_SUCCESS = 4;
/** 作る手間（ティック、2生活日） */
const MAKE_TICKS = lifeBeats(80);
/** 課題として引き受ける差し迫り具合の下限 */
const MIN_URGENCY = 0.25;
/** 課題の破綻率の移動平均のならし（1回の結末が占める重み） */
const FAIL_RATE_SMOOTHING = 0.3;
/** 助けを求めるイベントのログ間隔（ティック） */
const SOS_LOG_INTERVAL = lifeBeats(120);

function isAdultCitizen(a: WorldAgent): boolean {
  return (
    isSocialBeing(a) &&
    a.isAdultAge
  );
}

const TOOL_USERS = new Set(['field', 'workshop']);

/** ①② 現象を知覚し、W と状態から課題の候補ごとの差し迫り具合を求める */
function perceiveMissions(state: SimulationWorldState, a: WorldAgent): { kind: MissionKind; urgency: number; target: number }[] {
  const w1 = Math.max(0, a.w[0]);
  const w2 = a.w[1];
  const w3 = Math.max(0, a.w[2]);
  const w4 = Math.max(0, a.w[3]);
  const out: { kind: MissionKind; urgency: number; target: number }[] = [];
  // 値段は本人が覚えている値段（売り買いの記録だけが動かす。Trade）
  const prices = a.priceSeen;

  // 食費の蓄え：数日分の食費に手持ちが届かないほど、先を案じる者（w4）ほど差し迫る
  const bought = purchasedFoodShare(state, a);
  if (bought > 0) {
    const dailyCost = personalDailyFoodNeed(a) * bought * prices.food;
    const target = dailyCost * FOOD_RESERVE_DAYS;
    // 自分が腹を空かせているほど差し迫る（社会の食料局面ではなく、本人の食料値）
    const scarcity = a.satiety < 40 ? 1.5 : 1;
    const urgency = clamp(1 - a.wealth / Math.max(0.01, target), 0, 1) * scarcity * (0.6 + 0.6 * w4);
    out.push({ kind: 'food_security', urgency, target });
  }
  if (a.saltLevel >= 25) out.push({ kind: 'salt_cure', urgency: 0.9, target: SALT_CURE_FEE });
  if (a.noise >= 50) {
    out.push({ kind: 'clear_mind', urgency: (a.noise / 100) * (0.6 + 0.4 * Math.max(0, -w2 + 0.5)), target: prices.mistWater });
  }
  // 手袋：塩貨を溶かしたくない者（w3）ほど欲しがる
  if (!a.hasGloves) out.push({ kind: 'gloves', urgency: 0.3 * (0.5 + w3), target: prices.gloves });
  // 防護具：濁り（塩化）や霧の毒を身に受けた人ほど欲しがる（性質定義 9-3）
  if (!a.hasGear) {
    const exposure = clamp(a.saltLevel / 40 + a.etherealness / 60, 0, 1);
    if (exposure > 0.05) out.push({ kind: 'gear', urgency: 0.25 + 0.7 * exposure, target: prices.gear });
  }
  // 道具：手を動かす仕事の者が、過程を重んじる（w1）ほど欲しがる
  const behavior = a.job ? getJobDefinition(a.job as JobId).behavior : null;
  if (!a.hasTool && behavior && TOOL_USERS.has(behavior)) {
    out.push({ kind: 'tool', urgency: 0.4 * (0.5 + w1), target: prices.tool });
  }
  // 武具：戦乱の時代や傭兵、恨みを抱えた者が、闘争心（w1）に応じて欲しがる
  // 狩りで食べる海の民も武具を欲しがる（docs/threat-society-spec-2026-12-13.md）
  const threatened = a.job === 'mercenary' || a.grudgeUntil > state.tick || a.species === 'abyssal';
  if (!a.hasWeapon && threatened) {
    out.push({ kind: 'weapon', urgency: 0.45 * (0.5 + w1) * (false ? 1.5 : 1), target: prices.weapon });
  }
  return out;
}

/** ③ 手段を選ぶ：w4 が強く w3 を上回り、作り方を知っている（知らなければ近くの者に尋ねて教わった）者は、道具と手袋を自分で作る */
function chooseRoute(state: SimulationWorldState, a: WorldAgent, kind: MissionKind): MissionRoute {
  if ((kind === 'tool' || kind === 'gloves') && a.w[3] > 0.5 && a.w[3] > a.w[2]) {
    // 作り方を知らなければ、近くで知っている者に尋ねる（InformationSituations）
    if (knowsRecipe(state, a) || (askForRecipe(state, a) && knowsRecipe(state, a))) return 'make';
  }
  return 'buy';
}

/** 課題がもう要らなくなったか */
function isMissionObsolete(state: SimulationWorldState, a: WorldAgent, m: Mission): boolean {
  switch (m.kind) {
    case 'food_security':
      return purchasedFoodShare(state, a) <= 0;
    case 'gloves':
      return a.hasGloves;
    case 'gear':
      return a.hasGear;
    case 'tool':
      return a.hasTool;
    case 'weapon':
      return a.hasWeapon;
    case 'salt_cure':
      return a.saltLevel < 25;
    case 'clear_mind':
      return a.noise < 40;
  }
}

/** 物品を近くの作り手から買う（手元に品があり、言い値と付け値が合い、払えるときだけ。Trade）。買えたら true */
function tryBuy(state: SimulationWorldState, a: WorldAgent, kind: MissionKind): boolean {
  const good = MISSION_GOOD[kind];
  if (!good) return false;
  const urgency = clamp(a.mission?.urgency ?? 0.5, 0, 1);
  if (good === 'mistWater') {
    if (buyGood(state, a, 'mistWater', urgency) < 0) return false;
    a.noise = Math.max(0, a.noise - 45);
    a.w[0] = clamp(a.w[0] + 0.035, -1, 1);
    return true;
  }
  // 長く使う物品は、貯めた塩貨を形を変えて持ち続ける投資（その日の支出に数えない。霧水・診療代のような使い切る出費だけを支出とする）
  const paid = buyGood(state, a, good, urgency);
  if (paid < 0) return false;
  a.daySpend -= paid;
  a.dayExemptLoss += paid;
  if (good === 'gloves') a.hasGloves = true;
  else if (good === 'gear') a.hasGear = true;
  else if (good === 'tool') newTool(a);
  else a.hasWeapon = true;
  return true;
}

/** 助けを求める声の結末：聞き取った人・塩貨を分けた人・声の方へ向かった人 */
export interface HelpVoice {
  heard: WorldAgent[];
  answered: ReturnType<typeof answerVoice>;
  went: WorldAgent[];
}

/** 助けを求める声を上げ、聞き取った者の応えを受ける（民の課題の行き詰まりと、介入者の「助けを呼ぶ」が同じ道を通る） */
function raiseHelpVoice(state: SimulationWorldState, a: WorldAgent, detail: string): HelpVoice {
  // 骨笛の声は霧と水に減衰する。聞き取れた人間だけが応えられる（InformationPropagation）
  const heard = broadcastSos(state, a, detail);
  // 声を聞き取り、子を知覚した親は、子の課題を読まずに自分の余りを手渡す（2026-12-21 判断8・候補B。ChildVoiceHandOff）
  answerChildVoice(state, a, heard);
  // 既存の応え手：呼び手の課題・不足・本物の W を読まず、応え手自身の余りと呼び手についての推量で応える（2026-12-21 判断16。VoiceResponder）
  const answered = answerVoice(state, a, heard);
  if (answered) {
    const helper = answered.helper;
    reportDeed(state, helper, 'rescue', 1, `#${helper.id}が行き詰まった#${a.id}に塩貨を分けた`, {
      alsoAbout: [{ kind: 'person', id: a.id }],
    });
  }
  // 駆けつける応え：聞き取った人が一人ずつ、自分の状態と呼び手についての推量で、声の場所へ向かうかを決める（2026-12-29。VoiceRush）
  return { heard, answered, went: rushToVoice(state, a, heard) };
}

/** あと何拍たてば、この困りごとで助けを求められるか（0 なら求められる）。民も介入者も、課題では STUCK_TICKS だけ待ち、脅威に襲われた時は待たない */
export const helpWait = (state: SimulationWorldState, t: Trouble): number => (t.kind === 'attacked' ? 0 : Math.max(0, t.since + STUCK_TICKS - state.tick));

/** 自分の番で声を上げるか。手で動かしている人が声を上げるかは、プレイヤーが決める（PlayerActs の「助けを呼ぶ」） */
const callsByItself = (state: SimulationWorldState, a: WorldAgent, t: Trouble): boolean => !t.askedHelp && helpWait(state, t) === 0 && a.id !== state.players.manualId;

/** ④ 助けを求める（1つの困りごとに1度だけ。介入者の「助けを呼ぶ」も同じ印 askedHelp を使う） */
export function callForHelp(state: SimulationWorldState, a: WorldAgent, m: Trouble): HelpVoice {
  m.askedHelp = true;
  const voice = raiseHelpVoice(state, a, m.kind);
  const { answered } = voice;
  state.missionStats.sos++;
  if (answered) {
    const helper = answered.helper;
    state.missionStats.helped++;
    logSos(state, a, m, helper);
  } else logSos(state, a, m, null);
  return voice;
}

function logSos(state: SimulationWorldState, a: WorldAgent, m: Trouble, helper: WorldAgent | null): void {
  if (state.tick - state.missionStats.lastSosLogTick < SOS_LOG_INTERVAL) return;
  state.missionStats.lastSosLogTick = state.tick;
  const who = `#${a.id}`;
  if (helper) {
    appendWorldLog(
      state,
      `🤝【助け合い】${who}が「${TROUBLE_LABELS[m.kind]}」に行き詰まって助けを求め、思いの近い#${helper.id}が塩貨を分けました。`,
      'text-teal-300'
    );
  } else {
    appendWorldLog(
      state,
      `🆘【助けを求める声】${who}は「${TROUBLE_LABELS[m.kind]}」に行き詰まり、骨笛で助けを求めましたが、応える者はいませんでした。`,
      'text-orange-300'
    );
  }
}

/**
 * 道具の扱いの粗さ（壊れやすさの倍率 0.4〜1.8）。過程を重んじる者（w1）は手入れを怠らず、
 * 時間執着の強い者（w4）は物を長く大事に使う。どちらも低い者ほど道具を早く壊す。
 */
export function toolWearFactor(a: WorldAgent): number {
  return clamp(1.4 - 0.5 * a.w[0] - 0.5 * a.w[3], 0.4, 1.8);
}

/** 新しい道具を手にする（疲労は0から） */
function newTool(a: WorldAgent): void {
  a.hasTool = true;
  a.toolFatigue = 0;
  a.toolSign = 0;
}

/** 武具・装具の消耗（見直しごと） */
function wearItems(a: WorldAgent, rng: SeededRandom): void {
  if (a.hasWeapon && rng.next() < WEAPON_BREAK_PER_REVIEW) a.hasWeapon = false;
  if (a.hasGear && rng.next() < GEAR_BREAK_PER_REVIEW) a.hasGear = false;
}

/** 見直し1回分の課題の進行。終わった（解決・破綻）ら mission を null にする */
function advanceMission(state: SimulationWorldState, a: WorldAgent, m: Mission): void {
  const finish = (ok: boolean): void => {
    a.mission = null;
    // 課題の破綻率（最近の課題ほど重い移動平均）
    a.missionFailRate += FAIL_RATE_SMOOTHING * ((ok ? 0 : 1) - a.missionFailRate);
    if (ok) {
      state.missionStats.completed++;
      easeGrievance(a, GRIEVANCE_EASED_PER_SUCCESS);
      reportDeed(state, a, 'quest', 1, `#${a.id}が「${MISSION_LABELS[m.kind]}」をやり遂げた`);
      // 終わらせたい欲（完遂欲）は、やり遂げることで満たされる
      satisfyDesire(state, a, 'complete');
    }
    else {
      state.missionStats.failed++;
      a.noise = Math.min(100, a.noise + 10);
      // 期限までに果たせなかった課題は消え、本人に不満が残る（不満が W と反抗思想を動かす：Grievance）
      if (!m.fromDesire) addGrievance(a, GRIEVANCE_PER_EXPIRED * clamp(m.urgency, 0.3, 1.5));
    }
  };

  if (m.route === 'make') {
    m.progress += MISSION_REVIEW_TICKS / MAKE_TICKS;
    if (m.progress < 1) return;
    // 材は自分の手元のもの。なければ不足で止まり、買い付けに出る（OwnedStock・Carrying の supply）
    if (a.larder.materials < 1 - 1e-6) {
      useOwn(state, a, 'materials', 1, 'make');
      finish(false);
      return;
    }
    if (useOwn(state, a, 'materials', 1, 'make') < 1 - 1e-6) {
      finish(false);
      return;
    }
    // 聞いた作り方は、欠けていれば試しても成らない（話し手への信頼に返る。SpeakerTrust）
    if (!trialRecipe(state, a)) {
      finish(false);
      return;
    }
    if (m.kind === 'tool') newTool(a);
    else a.hasGloves = true;
    learnRecipeByPractice(state, a);
    finish(true);
    return;
  }

  if (m.kind === 'food_security' || m.kind === 'salt_cure') {
    if (a.wealth >= m.target) {
      finish(true);
      return;
    }
  } else if (tryBuy(state, a, m.kind)) {
    finish(true);
    return;
  }

  // 行き詰まったら一度だけ助けを求める。それでも果たせないまま期限が来たら課題は消える
  if (callsByItself(state, a, m)) {
    // 受け取った量は呼び手の不足に合わせていない（VoiceResponder）。食費・診療代の課題は本人の手持ちが目標に届いた時だけ果たす
    if (callForHelp(state, a, m).answered && (m.kind === 'food_security' || m.kind === 'salt_cure' ? a.wealth >= m.target : tryBuy(state, a, m.kind))) {
      finish(true);
      return;
    }
  }
  if (state.tick < m.deadline) return;
  finish(false);
}

/** 毎ティック呼ぶ。各個体は MISSION_REVIEW_TICKS ごと（id でずらす）に課題を見直して進める */
export function processMissions(state: SimulationWorldState, rng: SeededRandom): void {
  const phase = state.tick % MISSION_REVIEW_TICKS;
  for (const a of state.agents) {
    if (a.id % MISSION_REVIEW_TICKS !== phase) continue;
    // 自分の倉庫と市場を持つ集落・街の人は、その市場で買い、その領域の作り手に払う
    if (state.hasLocalEconomies && isSocialBeing(a)) {
      withAgentEconomyScoped(state, a, () => reviewMission(state, a, rng));
    } else {
      reviewMission(state, a, rng);
    }
  }
}

/**
 * 脅威を見失ったか：最後に襲われた・知覚した（目か耳。ThreatReaction の threatSeen）拍から、脅威の目撃の記憶が古びる長さ（TOPIC_DEFINITIONS）が過ぎた。
 * 読むのは本人が知りえたことだけ（脅威が今どこにいるか・人から聞いた噂・傷の残りは読まない）
 */
const lostThreat = (state: SimulationWorldState, a: WorldAgent, t: AttackTrouble): boolean =>
  state.tick - Math.max(t.since, a.lastThreatHitTick, a.spatial.threatSeen) > TOPIC_DEFINITIONS.threat.memoryTicks;

/**
 * 毎拍：襲われた困りごと。脅威を見失えば終わり（再び襲われれば新しい困りごと。ThreatSystem.hitPrey）、まだ助けを求めていなければ、
 * 待たずに1度だけ声を上げる。大人も子どもも同じ（子の飢えの声 ChildVoice も毎拍・待ちなし）
 */
export function processAttacked(state: SimulationWorldState): void {
  for (const a of state.agents) {
    const t = a.attacked;
    if (!t) continue;
    if (!isSocialBeing(a) || lostThreat(state, a, t)) {
      delete a.attacked;
      continue;
    }
    if (!callsByItself(state, a, t)) continue;
    if (state.hasLocalEconomies) withAgentEconomyScoped(state, a, () => callForHelp(state, a, t));
    else callForHelp(state, a, t);
  }
}

/** 一人の課題を見直して進める */
function reviewMission(state: SimulationWorldState, a: WorldAgent, rng: SeededRandom): void {
  {
    if (!isAdultCitizen(a)) {
      a.mission = null;
      return;
    }
    wearItems(a, rng);

    if (a.mission && isMissionObsolete(state, a, a.mission)) {
      a.mission = null;
      state.missionStats.completed++;
    }
    const candidates = perceiveMissions(state, a);
    let top: { kind: MissionKind; urgency: number; target: number } | null = null;
    for (const c of candidates) if (!top || c.urgency > top.urgency) top = c;

    // 今の課題より大きく差し迫った課題が現れたら乗り換える
    const current = a.mission;
    if (top && top.urgency >= MIN_URGENCY && (!current || (top.kind !== current.kind && top.urgency > current.urgency * 1.5))) {
      a.mission = {
        kind: top.kind,
        route: chooseRoute(state, a, top.kind),
        target: top.target,
        since: state.tick,
        progress: 0,
        urgency: top.urgency,
        deadline: state.tick + Math.round(clamp(DEADLINE_MAX_TICKS - (DEADLINE_MAX_TICKS - DEADLINE_MIN_TICKS) * top.urgency, DEADLINE_MIN_TICKS, DEADLINE_MAX_TICKS)),
      };
      state.missionStats.started++;
    } else if (current && top && top.kind === current.kind) {
      current.target = top.target;
      current.urgency = top.urgency;
    }
    if (a.mission) advanceMission(state, a, a.mission);
  }
}

/**
 * 完遂欲から課題を自分で引き受ける（差し迫りの下限に届かなくても、手の届く課題をいちばん差し迫ったものから1つ）。
 * 引き受けたら true
 */
export function startMissionByDesire(state: SimulationWorldState, a: WorldAgent): boolean {
  if (a.mission || !isAdultCitizen(a)) return false;
  let top: { kind: MissionKind; urgency: number; target: number } | null = null;
  for (const c of perceiveMissions(state, a)) if (!top || c.urgency > top.urgency) top = c;
  if (!top) return false;
  a.mission = {
    kind: top.kind,
    route: chooseRoute(state, a, top.kind),
    target: top.target,
    since: state.tick,
    progress: 0,
    urgency: top.urgency,
    deadline: state.tick + DEADLINE_MAX_TICKS,
    fromDesire: true,
  };
  state.missionStats.started++;
  return true;
}

/** 貯めている最中か（不要な出費を控える） */
export function isSavingForMission(a: WorldAgent): boolean {
  return a.mission !== null && a.mission.route === 'buy' && a.wealth < a.mission.target;
}
