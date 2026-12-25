/**
 * 一人ひとりの食料値（性質定義 4）
 *
 * 社会全体の食料局面（R_food による豊穣・均衡・緊縮・飢饉の切り替え）は持たない。
 * 人はそれぞれ食料値 satiety（0〜100）を持ち、暮らすほど減る（personalDailyFoodNeed）。
 * 減ってきたら自分の蓄え・家族（伴侶・親）の蓄えから食べ、足りなければ近くで食料を余らせている人から買う（Trade）。
 * 払えない分は売り手の施しで一部だけ食べられ、近くに売り手がいなければ食べられない。食料値が尽きかけると体が削れる（高齢・虚弱ほど重い）。
 * 倉庫と市場はない（必需品と商売 2章）。
 * 伴侶と結ばれるか・身ごもった子が育つかは、本人の食料値と体で決まる（canBond・gestationRate）。
 *
 * R_food（人間の蓄えの合計と納品の流れが消費の何日分か）は、観測のための値として残す。行いを決めることはない。
 * 局面の名（豊穣期など）も、R_food から後で読んだラベルにすぎない。
 *
 * 人間同士の出産には「育児の糧」BIRTH_FOOD_COST を母と父の蓄えから出す。
 */

import { lifeBeats, perLifeBeat } from '../data/timeScale';
import { inEconomyScope } from './LocalEconomy';
import type { SimulationWorldState } from '../models/WorldState';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import type { WorldAgent } from '../models/WorldAgent';
import { getJobDefinition } from '../data/ecologyAndIndustries';
import { preservedFoodTotal, rawFoodTotal, takeFood } from '../models/EcosystemGrid';
import { purchasedFoodShare, settleSavingsDay } from './FoodMarket';
import { isOwnDayBoundary, noteOwnDay } from './OwnDay';
import { barterForFood, buyFood, buyToLarder, receiveCharity, CHILD_CHARITY_SHARE } from './Trade';
import { dispose } from './WorkRounds';
import { noteCausal, meterOf } from './EmergenceMeter';
import { isAt } from './Venues';
import { restoreByGreen } from './space/Vegetation';
import { eatFromPlace } from './PlaceStoring';
import { eatFromLarder, noteFood } from './FoodSources';

/** 人間1人が1日に食べる食料ユニット */
export const DAILY_FOOD_PER_CAPITA = 1;

/** 人間同士の出産1回で倉庫から支払う育児の糧（食料ユニット） */
export const BIRTH_FOOD_COST = 2;

/** 飢えの毎ティックのダメージ（食料値 0 のとき。高齢・虚弱ほど重い） */
export const FAMINE_ENERGY_DAMAGE = perLifeBeat(1.2);

/** 1生活日の標準の食事量（1日分）を食べたときに戻る食料値。暮らしで1日に減る量も同じ */
export const SATIETY_PER_DAY = 60;
/** これを下回ると食事を取りに行く（腹が減った） */
export const APPETITE_SATIETY = 70;
/** 1回の食事で食べる上限（1生活日分の何割か） */
const MEAL_DAY_SHARE = 0.5;
/** これを下回ると体が削れ始める */
export const STARVING_SATIETY = 15;
/** 空腹で思考が濁る（食料値がこれを下回ると、毎ティック noise が増える） */
const HUNGER_NOISE_SATIETY = 30;
const HUNGER_NOISE = perLifeBeat(0.4);
/** 伴侶と結ばれるのに必要な食料値（自分が食べられていないと、人を想う余裕がない） */
export const BOND_SATIETY = 60;
/** 胎の子が育つ食料値（これより下では胎の子は育たない）と、よく育つ食料値 */
const GESTATION_SATIETY = 60;
const GESTATION_RICH_SATIETY = 85;
/** 身ごもる前に二人の懐で見込む、子の糧の日数 */
const CHILD_FOOD_DAYS = 4;
/** 身ごもる前に、今養っている子の何日分を見込むか */
const DEPENDENT_FOOD_DAYS = 2;
/** 親がこれより飢えていれば、子の分を残さずに食べる */
const PARENT_SELF_FIRST = 30;
/** 親が「子が飢えている」と見る子の食料値 */
const CHILD_HUNGRY_SATIETY = 15;
/** 満ち足りた体に蓄えられる滋養（vigor）：食料値がこれ以上で満ち、下回ると抜ける */
const VIGOR_SATIETY = 80;
const VIGOR_GAIN_TICKS = lifeBeats(120);
const VIGOR_DECAY_TICKS = lifeBeats(240);

/** 観測のためのラベル（行いを決めない） */
export type FoodRegime = 'abundance' | 'balance' | 'austerity' | 'famine';

export const FOOD_REGIME_LABELS: Record<FoodRegime, string> = {
  abundance: '豊かな食卓',
  balance: '足りている',
  austerity: '細る食卓',
  famine: '飢えが広がる',
};

/** 倉庫で食べる人間 */
function isFedHuman(a: WorldAgent): boolean {
  return a.species === 'human' && inEconomyScope(a);
}

/** 倉庫で食べる人間の人数 */
export function countFedHumans(state: SimulationWorldState): number {
  return state.agents.filter(isFedHuman).length;
}

/**
 * 1人の1生活日の食事量（DAILY_FOOD_PER_CAPITA が標準）。
 *  - 一次産業と傭兵の体を使う仕事が標準で、工房・酒場・市場の仕事は少し少ない
 *  - 生まれて間もない子（寿命の15%まで）と老いた者（寿命の80%以降）は少ない
 *  - 身重の者は多い
 */
export function personalDailyFoodNeed(a: WorldAgent): number {
  let need = DAILY_FOOD_PER_CAPITA;
  if (a.job) {
    const def = getJobDefinition(a.job);
    if (def.sector !== 'primary' && a.job !== 'mercenary') need *= 0.9;
  }
  const lifeRatio = a.age / Math.max(1, a.maxAge);
  if (lifeRatio < 0.15) need *= 0.7;
  else if (lifeRatio > 0.8) need *= 0.85;
  if (a.gestationTimer > 0) need *= 1.1;
  return need;
}

/** 倉庫で食べる人間全員の1生活日の消費量（観測用） */
export function computeDailyFoodNeed(state: SimulationWorldState): number {
  let sum = 0;
  for (const a of state.agents) if (isFedHuman(a)) sum += personalDailyFoodNeed(a);
  return sum;
}

/**
 * 出産時に育児の糧を母の蓄え、足りなければ父の蓄えから取る（傷みやすいものから使う。ある分だけ。足りなくても出産は進む）。
 * 胎は一度始まれば父が離れて働いていても育つが、父の手元の食料は運ぶ人も時間もなく出産時の糧になることはないので、
 * 母の蓄えで足りない残りを父から取れるのは、父 father が母 mother から AT_VENUE_M（Venues.isAt）以内にいる時だけ。
 * 父が不在の時は、父の蓄えのどの品目も動かさず、母の蓄えにある分だけで出産は進む。新しい半径・閾値・優先順位・移動・配達・記憶・在庫・所要時間は置かない
 */
export function payBirthFood(state: SimulationWorldState, mother: WorldAgent, father: WorldAgent | null): boolean {
  // 以下の noteCausal・snapshot は測定のためだけで、判断には戻さない
  const sp = mother.species;
  const fatherFood = (): number => (father ? Object.values(father.larder.food).reduce((t, v) => t + v, 0) : 0);
  const f0 = fatherFood();
  let fatherAbsent = false;
  noteCausal(state, 'birthF:payBirthFood に届いた延べ');
  noteCausal(state, `birthF:payBirthFood に届いた延べ（種族）:${sp}`);
  const got = takeFood(mother.larder, BIRTH_FOOD_COST);
  noteCausal(state, 'birthF:母の蓄えから取れた量', got);
  let fromFather = 0;
  if (got >= BIRTH_FOOD_COST) noteCausal(state, 'birthF:母の蓄えだけで足りた延べ');
  else if (!father) {
    noteCausal(state, 'birthF:母の蓄えで足りず父の判定に届いた延べ');
    noteCausal(state, 'birthF:父がいなかった延べ');
  } else {
    noteCausal(state, 'birthF:母の蓄えで足りず父の判定に届いた延べ');
    noteCausal(state, `birthF:母の蓄えで足りず父の判定に届いた延べ（種族）:${sp}`);
    if (isAt(state, father, mother)) {
      noteCausal(state, 'birthF:父が在場していた延べ');
      fromFather = takeFood(father.larder, BIRTH_FOOD_COST - got);
      if (fromFather > 0) {
        noteCausal(state, 'birthF:在場する父の蓄えから取れた件数');
        noteCausal(state, 'birthF:在場する父の蓄えから取れた量', fromFather);
      }
    } else {
      noteCausal(state, 'birthF:父が在場していなかった延べ');
      noteCausal(state, `birthF:父が在場していなかった延べ（種族）:${sp}`);
      fatherAbsent = true;
    }
  }
  // 見送りでは父の蓄えに何も触れない。関数の入りから出までに動いていれば数える（構造上0。経路を通らなければ未検証）
  if (fatherAbsent && Math.abs(fatherFood() - f0) > 1e-12) noteCausal(state, 'birthF:不在なのに父の蓄えが動いた件数');
  if (got + fromFather < BIRTH_FOOD_COST - 1e-9) noteCausal(state, 'birthF:合計が BIRTH_FOOD_COST に足りなかった延べ');
  return true;
}

/** 人間の蓄えの合計（観測用：生食料・保存食） */
export function humanFoodHeld(state: SimulationWorldState): { raw: number; preserved: number } {
  let raw = 0;
  let preserved = 0;
  for (const a of state.agents) {
    if (a.species !== 'human') continue;
    raw += rawFoodTotal(a.larder);
    preserved += preservedFoodTotal(a.larder);
  }
  return { raw, preserved };
}

/** R_food（観測用）：人間の蓄え（保存食は1.5倍）＋1生活日の納品の見込みが、1生活日の消費の何日分か */
export function computeFoodSufficiency(state: SimulationWorldState, dailyNeed: number): number {
  const held = humanFoodHeld(state);
  return (held.raw + held.preserved * 1.5 + state.foodInflowDaily) / Math.max(1, dailyNeed);
}

/** 観測のためのラベル（人々の食料値の平均から読む） */
export function classifyFoodRegime(meanSatiety: number): FoodRegime {
  if (meanSatiety >= 75) return 'abundance';
  if (meanSatiety >= 50) return 'balance';
  if (meanSatiety >= 25) return 'austerity';
  return 'famine';
}

/**
 * 身ごもった子の育つ速さ：母本人の食料値で決まる（食べられていない母の胎は育たない）。
 * 加えて、身ごもるには、伴侶と二人の懐で、市場の値段で子の数日分の糧が買えると見込めること（本人たちの懐と、目に見える値段）
 */
const foodHeldOf = (a: WorldAgent): number => rawFoodTotal(a.larder) + preservedFoodTotal(a.larder);

export function gestationRate(_state: SimulationWorldState, mother: WorldAgent, partner: WorldAgent): number {
  if (mother.satiety < GESTATION_SATIETY) return 0;
  // 今いる子が飢えているうちは、次の子を身ごもらない（食べさせられない子を増やさない）
  if (mother.gestationTimer <= 0 && (mother.childHungry || partner.childHungry)) return 0;
  // 子の糧の見込みは、二人の蓄えと、母の覚えている食料の値段で買える分
  const means = foodHeldOf(mother) + foodHeldOf(partner) + (mother.wealth + partner.wealth) / Math.max(0.01, mother.priceSeen.food);
  // 今養っている子の分も見込む（食べさせられない子を増やさない）
  const dependents = Math.max(mother.familyNeed, partner.familyNeed);
  if (mother.gestationTimer <= 0 && means < (CHILD_FOOD_DAYS * DAILY_FOOD_PER_CAPITA + dependents * DEPENDENT_FOOD_DAYS) * 0.7) return 0;
  if (mother.satiety >= GESTATION_RICH_SATIETY) return 1.3;
  return 1;
}

/** 二人が伴侶として結ばれる体の余裕があるか（本人たちの食料値） */
export function canBond(a: WorldAgent, b: WorldAgent): boolean {
  return a.satiety >= BOND_SATIETY && b.satiety >= BOND_SATIETY;
}

/**
 * 毎ティック：一人ひとりの暮らしで食料値が減り、腹が減った人は倉庫（市場）で食料を買って食べる。
 * 払えない分は施しで一部だけ食べられる。倉庫が空なら食べられない。食料値が尽きかけると体が削れる。
 * 観測用に R_food と人々の食卓のラベルを更新し、需給で値段を動かす。
 */
export function processFoodConsumptionAndRegime(state: SimulationWorldState): void {
  let humans = 0;
  let dailyNeed = 0;
  let satietySum = 0;
  const cs = state.commerce;
  let byId: Map<number, WorldAgent> | null = null;
  const family = (id: number): WorldAgent | undefined => {
    if (id < 0) return undefined;
    if (!byId) {
      byId = new Map();
      for (const x of state.agents) byId.set(x.id, x);
    }
    return byId.get(id);
  };
  // 親は養っている子の分を売りに出さずに残す（子は自分で買わない）
  for (const a of state.agents) {
    a.familyNeed = 0;
    a.childHungry = false;
  }
  for (const a of state.agents) {
    if (!isFedHuman(a) || purchasedFoodShare(state, a) > 0) continue;
    const need = personalDailyFoodNeed(a);
    for (const id of [a.motherId, a.fatherId]) {
      const parent = family(id);
      if (!parent || parent.species !== 'human') continue;
      parent.familyNeed += need;
      if (a.satiety < CHILD_HUNGRY_SATIETY) parent.childHungry = true;
    }
  }
  for (const a of state.agents) {
    if (!isFedHuman(a)) continue;
    humans++;
    const need = personalDailyFoodNeed(a);
    dailyNeed += need;
    // 暮らしで減る
    a.satiety = Math.max(0, a.satiety - (SATIETY_PER_DAY / FOOD_DAY_TICKS) * a.body.satietyUse);
    // 腹が減ったら、1回の食事の分だけ食べる：自分の蓄え → 伴侶・親の蓄え → 近くの人から買う（子どもは施し）
    if (a.satiety < APPETITE_SATIETY) {
      const want = Math.min(need * MEAL_DAY_SHARE, (need * (100 - a.satiety)) / SATIETY_PER_DAY);
      // 子を養う親は、ひどく飢えていない限り子の分（半日分）を残して食べる
      const keepForChildren = a.familyNeed > 0 && a.satiety >= PARENT_SELF_FIRST ? a.familyNeed * 0.5 : 0;
      let got = eatFromLarder(state, a, a.larder, Math.min(want, Math.max(0, foodHeldOf(a) - keepForChildren)), 'stores');
      cs.foodOwn += got;
      // 自分の獲った食料を自分で食べた（一巡りの結末：自己消費。WorkRounds）
      dispose(state, a, 'food', got, 'self');
      // 家族の蓄えは持ち主 kin の手元の物なので、持ち主が本人 a から AT_VENUE_M（Venues.isAt）以内にいる時だけ食べられる。
      // 不在の家族は、その家族の larder・食料源泉・cs.foodFromParent・仕事の一巡りの given・扶養の測定・本人の食料値のどれも動かさずに見送り、
      // 残りの家族を既存の順（伴侶・母・父。人間の家族だけ）と条件のまま続けて見る。新しい半径・閾値・優先順位・移動・記憶・在庫・所要時間は置かない
      let skippedAbsent = 0;
      // 以下の noteCausal・snapshot は測定のためだけで、判断には戻さない
      if (got < want - 1e-9) {
        noteCausal(state, 'kinAtH:自分の蓄えのあとも不足があって家族の列へ入った延べ');
        if (![a.partnerId ?? -1, a.motherId, a.fatherId].some((id) => { const k = family(id); return !!k && k.species === 'human'; })) noteCausal(state, 'kinAtH:家族の列へ入ったが判定に届く家族が1人もいなかった延べ');
      }
      for (const [rel, id] of [['伴侶', a.partnerId ?? -1], ['母', a.motherId], ['父', a.fatherId]] as const) {
        if (got >= want - 1e-9) break;
        const kin = family(id);
        if (!kin || kin.species !== 'human') continue;
        noteCausal(state, 'kinAtH:不足があって家族の判定に届いた延べ');
        noteCausal(state, `kinAtH:不足があって家族の判定に届いた延べ（関係）:${rel}`);
        if (!isAt(state, kin, a)) {
          noteCausal(state, `kinAtH:家族が在場していなかった延べ（関係）:${rel}`);
          const sum = (): number =>
            Object.values(kin.larder.food).reduce((t, v) => t + v, 0) + Object.values(state.foodSources.human).reduce((t, v) => t + v, 0) + cs.foodFromParent +
            kin.workLots.reduce((t, l) => t + l.left + l.given, 0) + Number((meterOf(state).causal as Record<string, number>)['self:家族への扶養（手元の食料を分けた）'] ?? 0);
          const s0 = sum();
          skippedAbsent++;
          noteCausal(state, 'kinAtH:不在の家族を見送って残りの家族へ進んだ延べ');
          // 見送りでは何も呼ばない。動いていれば数える（構造上0。経路を通らなければ未検証）
          if (Math.abs(sum() - s0) > 1e-12) noteCausal(state, 'kinAtH:不在なのに家族の蓄え・食料源泉・foodFromParent・given・扶養の測定が動いた');
          continue;
        }
        noteCausal(state, `kinAtH:家族が在場していた延べ（関係）:${rel}`);
        const k = eatFromLarder(state, a, kin.larder, want - got, 'kin');
        got += k;
        cs.foodFromParent += k;
        // 家族への扶養：家族の手元の食料を分けた（docs/self-provisioning-work-round-fix-spec-2026-12-14.md 1章）
        dispose(state, kin, 'food', k, 'given');
        if (k > 0) {
          noteCausal(state, 'self:家族への扶養（手元の食料を分けた）', k);
          noteCausal(state, `kinAtH:在場する家族から食べられた件数（関係）:${rel}`);
          noteCausal(state, `kinAtH:在場する家族から食べられた量（関係）:${rel}`, k);
          if (skippedAbsent > 0) noteCausal(state, 'kinAtH:不在の家族の見送りの後、在場する家族から食べられた延べ');
        }
      }
      // その場に置かれた食料（本人が気づいている蓄え。PlaceStoring）
      if (got < want - 1e-9) got += eatFromPlace(state, a, want - got);
      if (got < want - 1e-9) {
        const urgency = 1 - a.satiety / APPETITE_SATIETY;
        if (purchasedFoodShare(state, a) > 0) {
          const b = buyFood(state, a, want - got, urgency);
          got += b;
          noteFood(state, a, 'bought', b);
          // 塩貨で買えなければ、手元の品（原料・道具・手袋）と食料を交換する（Trade.barterForFood）
          if (got < want - 1e-9 && a.wealth < a.priceSeen.food * (want - got)) {
            const bartered = barterForFood(state, a, want - got);
            if (bartered > 0) {
              const ate = eatFromLarder(state, a, a.larder, Math.min(bartered, want - got), 'stores');
              got += ate;
              noteCausal(state, 'self:交換で得て食べた', ate);
            }
          }
          // 子を養う親は、買えるうちに子の分（半日分）も持ち帰る
          const short = a.familyNeed * 0.5 - foodHeldOf(a);
          if (short > 0.05 && a.wealth > 0) cs.carry.childBought += buyToLarder(state, a, short);
        }
        else {
          // 子どもは自分で買わない：親が自分の懐で子の分を買い、それでも足りなければ余らせている人がまるごと分ける
          // 親は買った食料を運ぶ人も時間もなく子の食事にするので、親 parent が子 a から AT_VENUE_M（Venues.isAt）以内にいる時だけ買って食べさせられる。
          // 不在の親は、buyFood 自体を呼ばず（親の塩貨・売り手の蓄えと塩貨・価格の覚え・売り手不在や不足の記録・食料源泉 bought・cs.carry.childBought・扶養の測定・子の食料値のどれも動かさず）見送り、
          // 残りの親を既存の順（母・父。人間の親だけ・塩貨あり）と条件のまま続けて見る。新しい半径・閾値・優先順位・移動・配達・記憶・在庫・所要時間は置かない
          let skippedAbsent = 0;
          // 以下の noteCausal・snapshot は測定のためだけで、判断には戻さない
          noteCausal(state, 'kinBuyH:不足があって親の列へ入った延べ');
          if (![a.motherId, a.fatherId].some((id) => { const k = family(id); return !!k && k.species === 'human' && k.wealth > 0; })) noteCausal(state, 'kinBuyH:親の列へ入ったが判定に届く親が1人もいなかった延べ');
          for (const [rel, id] of [['母', a.motherId], ['父', a.fatherId]] as const) {
            if (got >= want - 1e-9) break;
            const parent = family(id);
            if (!parent || parent.species !== 'human' || parent.wealth <= 0) continue;
            noteCausal(state, 'kinBuyH:不足があって親の判定に届いた延べ');
            noteCausal(state, `kinBuyH:不足があって親の判定に届いた延べ（関係）:${rel}`);
            if (!isAt(state, parent, a)) {
              noteCausal(state, `kinBuyH:親が在場していなかった延べ（関係）:${rel}`);
              const sum = (): number =>
                parent.wealth + parent.priceSeen.food + parent.noSellerTick + cs.noSeller.food + cs.foodBought + cs.foodCharity + state.foodSources.human.bought + cs.carry.childBought +
                Number((meterOf(state).causal as Record<string, number>)['self:家族への扶養（親が買って食べさせた）'] ?? 0);
              const s0 = sum();
              skippedAbsent++;
              noteCausal(state, 'kinBuyH:不在の親を見送って残りの親へ進んだ延べ');
              // 見送りでは何も呼ばない。動いていれば数える（構造上0。経路を通らなければ未検証）
              if (Math.abs(sum() - s0) > 1e-12) noteCausal(state, 'kinBuyH:不在なのに親の塩貨・食料源泉 bought・childBought・扶養の測定が動いた');
              continue;
            }
            noteCausal(state, `kinBuyH:親が在場していた延べ（関係）:${rel}`);
            const bought = buyFood(state, parent, want - got, urgency);
            got += bought;
            noteFood(state, a, 'bought', bought);
            cs.carry.childBought += bought;
            if (bought > 0) {
              noteCausal(state, 'self:家族への扶養（親が買って食べさせた）', bought);
              noteCausal(state, `kinBuyH:在場する親が買って食べさせた件数（関係）:${rel}`);
              noteCausal(state, `kinBuyH:在場する親が買って食べさせた量（関係）:${rel}`, bought);
              if (skippedAbsent > 0) noteCausal(state, 'kinBuyH:不在の親の見送りの後、在場する親から買えた延べ');
            }
          }
          if (got < want - 1e-9) {
            const gift = receiveCharity(state, a, want - got, CHILD_CHARITY_SHARE);
            got += gift;
            noteFood(state, a, 'charity', gift);
          }
        }
      }
      if (got <= 1e-9) cs.foodUnmet++;
      a.satiety = Math.min(100, a.satiety + (got / need) * SATIETY_PER_DAY);
      // 豊かな植生の中で食べると体力が少し戻る（space/Vegetation）。食べた量が1日の量に占める分の拍だけ
      restoreByGreen(state, a, (got / need) * FOOD_DAY_TICKS, 1);
    }
  satietySum += a.satiety;
    if (a.satiety < HUNGER_NOISE_SATIETY) a.noise = Math.min(100, a.noise + HUNGER_NOISE);
    if (a.satiety < STARVING_SATIETY) {
      const frailty = 0.6 + 0.8 * Math.min(1, a.age / Math.max(1, a.maxAge));
      a.sufferAttrition(FAMINE_ENERGY_DAMAGE * frailty * (1 - a.satiety / STARVING_SATIETY));
    }
    // 滋養：満ち足りた体に蓄えられ、そうでない間は抜けていく
    if (a.satiety >= VIGOR_SATIETY) a.vigor = Math.min(1, a.vigor + 1 / VIGOR_GAIN_TICKS);
    else if (a.vigor > 0) a.vigor = Math.max(0, a.vigor - a.body.vigorDecay / VIGOR_DECAY_TICKS);
    // 体力の上限（性差）
    if (a.energy > a.body.energyCap) a.energy = a.body.energyCap;
    // 本人の1生活日の締め：稼ぎと支出の釣り合い（貯蓄）が時間執着 w4 を動かす。区切りは本人が生きてきたティック（OwnDay）で、世界の tick%40 ではない
    if (isOwnDayBoundary(a)) {
      settleSavingsDay(a);
      noteOwnDay(state, '貯蓄の日の締め:本人の日の区切りで締めた');
    }
  }


  // 観測：納品の流れを1生活日でならし、R_food と食卓のラベルを更新する
  state.foodInflowDaily += (state.foodInflowThisTick * FOOD_DAY_TICKS - state.foodInflowDaily) / FOOD_DAY_TICKS;
  state.foodInflowThisTick = 0;
  state.foodSufficiency = computeFoodSufficiency(state, dailyNeed);
  state.foodSufficiencyFelt =
    humans > 0 && state.lastFedHumans > 0
      ? state.foodSufficiencyFelt + (state.foodSufficiency - state.foodSufficiencyFelt) / FOOD_DAY_TICKS
      : state.foodSufficiency;
  state.lastFedHumans = humans;
  state.foodRegime = humans > 0 ? classifyFoodRegime(satietySum / humans) : 'abundance';
}

