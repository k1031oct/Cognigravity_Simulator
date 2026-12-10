/**
 * ミッションの創発と物品の購入（企画書 v2.2 第4章の4段階ループを2D シミュレーター向けに簡略化）
 *
 * 1生活日に4回、大人の人間（非偉人・非不死）一人ひとりが
 *   ① 現象の知覚：食料の値段と手持ちの塩貨、手袋・道具・武具の有無、戦乱、塩化、思考の濁り
 *   ② 課題認識：思考偏差 W と状態から、今いちばん差し迫った課題（ミッション）を1つ選ぶ
 *   ③ 自律解決：W で手段が分かれる
 *        - 買う（buy）：目標額を決めて不要な出費（酒場の一皿・霧水）を控えて貯め、貯まったら市場で買う
 *        - 作る（make）：時間執着 w4 が強く w3 を上回り、作り方（レシピ）を知る者は、道具と手袋を時間をかけて自分で作る（資材1を使う）
 *   ④ 解決不能 → 助けの表出：一定の日数で解決できなければ骨笛で周囲へ助けを求める（InformationPropagation の会話）。
 *        霧と水に減衰する声を聞き取れた、思考の近い（近似率0.65以上）、余裕のある者が塩貨を分ければ解決し、
 *        誰も応えなければ課題は破綻し、濁りが増す（その結末が次の現象になる）。助けを求めた記録がイベントとして残る。
 *        破綻は反抗思想（rebellion）に変わる：破綻の瞬間に +5、さらに最近の破綻率に応じて見直しごとに溜まる
 *        （どちらも × (1 − 同調性)）。反抗思想は塩一揆・反逆者化・襲撃の火種になる。
 *
 * 物品は市場で塩貨と交換する。値段は需要と供給で動く（MarketPrices）。代金は作り手へ渡る（作り手がいなければ都市の鋳造庫へ入り、賃金として巡る）。
 *   手袋（goodsStock・工房の作り手）：塩貨の溶解を抑える（既存）
 *   道具（tools・道具職人）：仕事の進みが 1.15 倍。1日に約3% × 扱いの粗さ（w1・w4 が低いほど壊しやすい）の確率で壊れる
 *   武具（weapons・武具師）：紛争の消耗に対する闘う力が 1.2 倍。1日に約2% の確率で壊れる
 *   霧水（kirimizuStock・調合師）：神殿で思考の濁りを晴らす（既存の施設利用）
 * 税の制度はない。
 */

import { isSocialBeing, noteTrade } from '../models/SpeciesSociety';
import { addGrievance, easeGrievance } from './Grievance';
import { inEconomyScope, withAgentEconomyScoped } from './LocalEconomy';
import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { SeededRandom } from '../utils/prng';
import type { JobId } from '../data/ecologyAndIndustries';
import { getJobDefinition } from '../data/ecologyAndIndustries';
import { FERTILE_START_RATIO } from '../data/worldConstants';
import { calcAffinity, clamp } from '../utils/math';
import { purchasedFoodShare } from './FoodMarket';
import type { GoodKind } from './MarketPrices';
import { personalDailyFoodNeed } from './PopulationCarryingCapacity';
import { knowsRecipe } from './InformationPropagation';
import { askForRecipe, broadcastSos, learnRecipeByPractice } from './InformationSituations';
import { reportDeed } from './Renown';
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

export const MISSION_LABELS: Record<MissionKind, string> = {
  food_security: '数日分の食費を蓄える',
  gloves: '亜鉛手袋を手に入れる',
  gear: '濁りと霧の毒を防ぐ防護具を手に入れる',
  tool: '仕事の道具を手に入れる',
  weapon: '身を守る武具を手に入れる',
  salt_cure: '塩化を治す診療代を工面する',
  clear_mind: '霧水で濁りを晴らす',
};

/** 診療代（サービスの料金で、需給では動かない）。物品の値段は MarketPrices が需給で動かす */
export const SALT_CURE_FEE = 3;

const MISSION_GOOD: Partial<Record<MissionKind, GoodKind>> = {
  gloves: 'gloves',
  gear: 'gear',
  tool: 'tool',
  weapon: 'weapon',
  clear_mind: 'mistWater',
};
/** 課題を見直す間隔（ティック。人間の一生は7〜10生活日と短いため、1日に4回見直す） */
const MISSION_REVIEW_TICKS = 10;
/** 見直し1回ごとに道具・武具が壊れる確率（1日にそれぞれ約3%・2%） */
const TOOL_BREAK_PER_REVIEW = 0.0075;
const WEAPON_BREAK_PER_REVIEW = 0.005;
const GEAR_BREAK_PER_REVIEW = 0.006;
/** 食費の蓄えの目標（何日分の食費か） */
const FOOD_RESERVE_DAYS = 3;
/** このティック数で解決できなければ助けを求める（1.5生活日） */
const STUCK_TICKS = 60;
/** 課題の期限：差し迫った課題ほど短い（ティック） */
const DEADLINE_MIN_TICKS = 80;
const DEADLINE_MAX_TICKS = 240;
/** 期限を過ぎた課題が残す不満（差し迫り具合 1 のとき） */
const GRIEVANCE_PER_EXPIRED = 18;
/** やり遂げた課題が和らげる不満 */
const GRIEVANCE_EASED_PER_SUCCESS = 4;
/** 作る手間（ティック、2生活日） */
const MAKE_TICKS = 80;
/** 課題として引き受ける差し迫り具合の下限 */
const MIN_URGENCY = 0.25;
/** 助けに応える近似率（声が届く範囲は骨笛の伝達様式で決まる。晴れた空気中で 0.2） */
const HELP_AFFINITY = 0.65;
/** 課題の破綻率の移動平均のならし（1回の結末が占める重み） */
const FAIL_RATE_SMOOTHING = 0.3;
/** 助けを求めるイベントのログ間隔（ティック） */
const SOS_LOG_INTERVAL = 120;

function isAdultCitizen(a: WorldAgent): boolean {
  return (
    isSocialBeing(a) &&
    a.age / Math.max(1, a.maxAge) >= FERTILE_START_RATIO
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
  const prices = state.market.itemPrices;

  // 食費の蓄え：数日分の食費に手持ちが届かないほど、先を案じる者（w4）ほど差し迫る
  const bought = purchasedFoodShare(state, a);
  if (bought > 0) {
    const dailyCost = personalDailyFoodNeed(a) * bought * state.foodPrice;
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
  const threatened = false || a.job === 'mercenary' || a.grudgeUntil > state.tick;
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

/**
 * 長く使う物品（手袋・道具・武具）を買う。貯めた塩貨を形を変えて持ち続ける「投資」なので、
 * その日の貯蓄の釣り合いでは支出に数えない（食料・霧水・診療代のような使い切る出費だけを支出とする）。
 */
function investIn(a: WorldAgent, price: number): number {
  const paid = a.spend(price);
  a.daySpend -= paid;
  a.dayExemptLoss += paid;
  return paid;
}

/** 物品の代金を作り手へ渡す（作り手がいなければ都市の鋳造庫へ） */
export function paySellers(state: SimulationWorldState, sellerJob: JobId | 'workshop', coin: number, buyer: WorldAgent | null = null): void {
  const sellers = state.agents.filter(
    (x) =>
      isSocialBeing(x) &&
      inEconomyScope(x) &&
      x.job !== null &&
      (sellerJob === 'workshop' ? getJobDefinition(x.job).behavior === 'workshop' : x.job === sellerJob)
  );
  if (sellers.length === 0) {
    state.warehouse.saltCurrency += coin;
    return;
  }
  for (const s of sellers) {
    s.wealth += coin / sellers.length;
    // 種族を越えた売り買い（3種族の社会形成。外から数える）
    if (buyer) noteTrade(state.speciesSociety, buyer, s.species, coin / sellers.length);
  }
}

/** 市場で物品を買う（在庫があり、払えるときだけ）。買えたら true */
function tryBuy(state: SimulationWorldState, a: WorldAgent, kind: MissionKind): boolean {
  const wh = state.warehouse;
  const prices = state.market.itemPrices;
  switch (kind) {
    case 'gloves':
      if (state.goodsStock < 1 || a.wealth < prices.gloves) return false;
      state.goodsStock--;
      paySellers(state, 'workshop', investIn(a, prices.gloves), a);
      a.hasGloves = true;
      return true;
    case 'gear':
      if (state.goodsStock < 1 || a.wealth < prices.gear) return false;
      state.goodsStock--;
      paySellers(state, 'workshop', investIn(a, prices.gear), a);
      a.hasGear = true;
      return true;
    case 'tool':
      if (wh.tools < 1 || a.wealth < prices.tool) return false;
      wh.tools--;
      paySellers(state, 'artisan', investIn(a, prices.tool), a);
      a.hasTool = true;
      return true;
    case 'weapon':
      if (wh.weapons < 1 || a.wealth < prices.weapon) return false;
      wh.weapons--;
      paySellers(state, 'weaponsmith', investIn(a, prices.weapon), a);
      a.hasWeapon = true;
      return true;
    case 'clear_mind':
      if (state.kirimizuStock < 1 || a.wealth < prices.mistWater) return false;
      state.kirimizuStock--;
      paySellers(state, 'apothecary', a.spend(prices.mistWater), a);
      a.noise = Math.max(0, a.noise - 45);
      a.w[0] = clamp(a.w[0] + 0.035, -1, 1);
      return true;
    case 'food_security':
    case 'salt_cure':
      // 蓄え・診療代は手持ちが目標に届いた時点で解決（診療代は診療所で支払う）
      return false;
  }
}

/** ④ 助けを求める。応えた者がいれば塩貨を分けてもらって true */
function callForHelp(state: SimulationWorldState, a: WorldAgent, m: Mission): boolean {
  const need = Math.max(0, m.target - a.wealth);
  let helper: WorldAgent | null = null;
  let best = 0;
  // 骨笛の声は霧と水に減衰する。聞き取れた人間だけが応えられる（InformationPropagation）
  for (const x of broadcastSos(state, a, m.kind)) {
    if (!isSocialBeing(x)) continue;
    if (x.wealth < need * 2 + 3) continue;
    const aff = calcAffinity(a.w, x.w);
    if (aff >= HELP_AFFINITY && aff > best) {
      best = aff;
      helper = x;
    }
  }
  state.missionStats.sos++;
  if (helper && need > 0) {
    helper.wealth -= need;
    helper.dayExemptLoss += need;
    a.wealth += need;
    state.missionStats.helped++;
    reportDeed(state, helper, 'rescue', 1, `#${helper.id}が行き詰まった#${a.id}に塩貨を分けた`, {
      alsoAbout: [{ kind: 'person', id: a.id }],
    });
    logSos(state, a, m, helper);
    return true;
  }
  logSos(state, a, m, null);
  return false;
}

function logSos(state: SimulationWorldState, a: WorldAgent, m: Mission, helper: WorldAgent | null): void {
  if (state.tick - state.missionStats.lastSosLogTick < SOS_LOG_INTERVAL) return;
  state.missionStats.lastSosLogTick = state.tick;
  const who = `#${a.id}`;
  if (helper) {
    appendWorldLog(
      state,
      `🤝【助け合い】${who}が「${MISSION_LABELS[m.kind]}」に行き詰まって助けを求め、思いの近い#${helper.id}が塩貨を分けました。`,
      'text-teal-300'
    );
  } else {
    appendWorldLog(
      state,
      `🆘【助けを求める声】${who}は「${MISSION_LABELS[m.kind]}」に行き詰まり、骨笛で助けを求めましたが、応える者はいませんでした。`,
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

/** 道具・武具の消耗（見直しごと） */
function wearItems(a: WorldAgent, rng: SeededRandom): void {
  if (a.hasTool && rng.next() < TOOL_BREAK_PER_REVIEW * toolWearFactor(a)) a.hasTool = false;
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
    if (state.warehouse.materials < 1) {
      finish(false);
      return;
    }
    state.warehouse.materials--;
    if (m.kind === 'tool') a.hasTool = true;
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
  if (state.tick - m.since >= STUCK_TICKS && !m.askedHelp) {
    m.askedHelp = true;
    if (callForHelp(state, a, m) && (m.kind === 'food_security' || m.kind === 'salt_cure' || tryBuy(state, a, m.kind))) {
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
    // 市場で買いたいという需要が、物品の値段を押し上げる（MarketPrices）
    const good = a.mission && a.mission.route === 'buy' ? MISSION_GOOD[a.mission.kind] : undefined;
    if (good) state.market.wanted[good]++;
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
