/**
 * 蓄財と見栄の欲（w3 高。docs/desire-intellect-scale-spec-2026-12-10.md 1章）
 *
 * 公理3「貨幣は社会を形成するが、社会は生き物にとって過剰な力」：w3 の高い個体がその力に引かれる、という読みで置く。
 * 1. 溜める：必要を超えた目標まで、不要な出費を控えて塩貨を溜める。届くと目標が引き上がる（慣れ。余剰を求め続ける）
 * 2. 見せる（見栄）：届いたら、見る者のいる場で品を買って見せる・振る舞う。見る者がいなければ見栄は満たされない。
 *    見た人はその行いを覚えて語る（Renown の出来事＝名声に直結）
 * 3. 貸す：行き詰まった近くの人に塩貨を貸し、利を付けて返させる。自立欲（w3 低）の人は借りを断る
 * 4. 雇う：余裕があれば採取の依頼を出して人を雇い（QuestBoard の依頼）、持ち帰った資材を倉庫へ売って利を取る（SocietySystem）
 *
 * 乱数は使わない。
 */

import { recordObstruction } from './TradeLedger';
import { isSocialBeing } from '../models/SpeciesSociety';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { AgentDesire } from '../models/DesireTypes';
import type { Quest } from '../models/SocietyTypes';
import { infoDistance } from '../data/informationChannels';
import { clamp } from '../utils/math';
import { nearbyAgents } from './InformationPropagation';
import { reportDeed } from './Renown';
import { postPersonalQuest } from './QuestBoard';
import { buyGood } from './Trade';
import { inEconomyScope } from './LocalEconomy';
import { desireStrength, satisfyDesire } from './Desires';
import { yAtLevel } from '../models/Geography';
import { clampWorld } from '../data/worldScale';

/** 届くたびに目標が引き上がる割合（慣れ） */
const HOARD_RAISE = 1.25;
const HOARD_TARGET_MAX = 400;
/** 溜めることで得られる充足（1回分と、溜めるだけで届く上限） */
const HOARD_SATISFACTION = 0.4;
const HOARD_SATISFACTION_CAP = 0.6;
/** 見栄に要る見る者の数（本人を除く） */
const AUDIENCE_MIN = 3;
/** 見せる品の値（手袋の値段の何倍か）・振る舞いに使う割合 */
const DISPLAY_URGENCY = 1;
const FEAST_SHARE = 0.1;
/** 貸す：手持ちに対する上限、利、返す期限、同時に貸す数 */
const LEND_SHARE = 0.3;
const INTEREST_BASE = 0.15;
const INTEREST_W3 = 0.2;
const LOAN_TICKS = 200;
const MAX_LOANS = 2;
/** 自立欲がこれ以上の人は借りを断る */
const REFUSE_AUTONOMY = 0.2;

/** 溜めている最中か（不要な出費を控える：HumanBehavior） */
export function isHoarding(a: WorldAgent): boolean {
  return a.desire?.goal?.desire === 'wealth' && a.wealth < a.desire.hoardTarget;
}

export function pursueWealth(state: SimulationWorldState, a: WorldAgent, d: AgentDesire): void {
  const st = state.desires.stats;
  // 1. 溜める（届いたら半分だけ満たされ、目標が上がる）
  if (a.wealth >= d.hoardTarget) {
    st.hoardReached++;
    st.hoardTargetSum += d.hoardTarget;
    d.hoardTarget = Math.min(HOARD_TARGET_MAX, d.hoardTarget * HOARD_RAISE);
    // 溜めるだけでは半ばまでしか満たされない（見せて初めて満ちる）
    satisfyDesire(state, a, 'wealth', Math.max(0, Math.min(HOARD_SATISFACTION, HOARD_SATISFACTION_CAP - d.satisfaction.wealth)));
    if (!a.desire?.goal) return;
    // 2. 見せる（見る者がいて初めて満たされる）
    display(state, a);
  }
  if (!a.desire?.goal) return;
  // 3. 貸す・4. 雇う（溜めた余裕で利を取る）
  if (a.wealth >= d.hoardTarget * 0.5) lend(state, a);
  if (a.wealth >= d.hoardTarget * 0.6) hire(state, a, d);
}

function audienceOf(state: SimulationWorldState, a: WorldAgent): WorldAgent[] {
  const r = infoDistance(state.scale, 'deedSee');
  const out: WorldAgent[] = [];
  for (const o of nearbyAgents(state, a.x, a.y, r)) {
    if (o !== a && isSocialBeing(o) && Math.hypot(o.x - a.x, o.y - a.y) <= r) out.push(o);
  }
  return out;
}

/** 見栄：見る者の前で、工房の品を買って身に着けるか、振る舞う */
function display(state: SimulationWorldState, a: WorldAgent): void {
  const st = state.desires.stats;
  const audience = audienceOf(state, a);
  if (audience.length < AUDIENCE_MIN) {
    st.displaysNoAudience++;
    return;
  }
  let text: string;
  // 見栄の買い物は、近くの作り手から上乗せの付け値で買う（市場はない。Trade）
  const paid = buyGood(state, a, 'gloves', DISPLAY_URGENCY);
  if (paid >= 0) {
    a.daySpend -= paid;
    a.dayExemptLoss += paid;
    text = `#${a.id}が人前で工房の上等な品を買い、身に着けて見せた`;
  } else {
    const feast = a.wealth * FEAST_SHARE;
    a.wealth -= feast;
    a.dayExemptLoss += feast;
    for (const o of audience) o.wealth += feast / audience.length;
    text = `#${a.id}が人前で塩貨を振る舞い、羽振りの良さを見せた`;
  }
  st.displays++;
  st.displayWitnesses += audience.length;
  reportDeed(state, a, 'display', 1, text);
  satisfyDesire(state, a, 'wealth');
}

/** 貸す：近くで買い物の課題に行き詰まった人に、足りない分を利付きで貸す */
function lend(state: SimulationWorldState, a: WorldAgent): void {
  const st = state.desires.stats;
  const mine = state.desires.loans.filter((l) => l.lenderId === a.id).length;
  if (mine >= MAX_LOANS) return;
  for (const o of audienceOf(state, a)) {
    const m = o.mission;
    if (!m || m.route !== 'buy' || o.wealth >= m.target || !inEconomyScope(o)) continue;
    if (state.desires.loans.some((l) => l.borrowerId === o.id)) continue;
    const need = m.target - o.wealth;
    if (need <= 0 || need > a.wealth * LEND_SHARE) continue;
    if (desireStrength(o, 'autonomy') >= REFUSE_AUTONOMY) {
      st.loansRefused++;
      continue;
    }
    const rate = INTEREST_BASE + INTEREST_W3 * clamp(a.w[2], 0, 1);
    a.wealth -= need;
    a.dayExemptLoss += need;
    o.wealth += need;
    state.desires.loans.push({ lenderId: a.id, borrowerId: o.id, principal: need, due: need * (1 + rate), dueTick: state.tick + LOAN_TICKS });
    st.loans++;
    st.loanPrincipal += need;
    return;
  }
}

/** 貸し手の見直しで、返せる借り手には返させる。期限を過ぎたら返せる分だけ返させ、残りは貸し倒れ */
export function settleLoans(state: SimulationWorldState, lender: WorldAgent, byId: Map<number, WorldAgent>): void {
  const loans = state.desires.loans;
  if (loans.length === 0) return;
  const st = state.desires.stats;
  for (let i = loans.length - 1; i >= 0; i--) {
    const l = loans[i];
    if (l.lenderId !== lender.id) continue;
    const b = byId.get(l.borrowerId);
    let settled = false;
    if (b && b.wealth >= l.due + 1) {
      b.wealth -= l.due;
      lender.wealth += l.due;
      st.repaid++;
      st.interestEarned += l.due - l.principal;
      satisfyDesire(state, lender, 'wealth', 0.3);
      settled = true;
    } else if (!b || state.tick > l.dueTick) {
      const part = b ? Math.min(l.due, b.wealth * 0.5) : 0;
      if (b) b.wealth -= part;
      lender.wealth += part;
      st.defaulted++;
      // 返されずに終わった貸しは、債務不履行として記録する（TradeLedger）
      if (b) recordObstruction(state, lender, b, 'default', 'loan', l.due - part);
      settled = true;
    }
    if (settled) loans.splice(i, 1);
  }
}

/** 雇う：採取の依頼を出して人を雇う（依頼が開いている間は次を出さない） */
function hire(state: SimulationWorldState, a: WorldAgent, d: AgentDesire): void {
  if (a.territoryId === null) return;
  if (d.hireQuestId !== null && state.quests.some((q) => q.id === d.hireQuestId && (q.status === 'open' || q.status === 'taken'))) return;
  const q = postPersonalQuest(state, a, {
    kind: 'gather',
    territoryId: a.territoryId,
    targetId: null,
    employerId: a.id,
    x: clampWorld(a.homeX + 0.06, 0.05),
    y: yAtLevel(clampWorld(a.homeX + 0.06, 0.05), 0.54, a.y),
    slots: 2,
    expiresTick: state.tick + 80,
    text: `#${a.id}が人を雇い、資材の採取を任せる`,
  });
  if (!q) return;
  d.hireQuestId = q.id;
  state.desires.stats.hires++;
  state.desires.stats.wagesPaid += q.reward;
}

/** 雇われた人が資材を持ち帰ったら、雇い主が倉庫へ売って利を取る（SocietySystem から呼ぶ） */
export function onHireDelivered(state: SimulationWorldState, q: Quest, employer: WorldAgent | undefined): void {
  const st = state.desires.stats;
  st.hiresDone++;
  if (!employer) return;
  // 倉庫へ売って利を取る道はない（docs/human-emergence-causal-repair-spec-2026-12-14.md）。材は雇い主の手元にあり、売れた時に利になる
  st.hireProfit -= q.reward;
  satisfyDesire(state, employer, 'wealth', 0.3);
}
