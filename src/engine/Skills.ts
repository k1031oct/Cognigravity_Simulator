/**
 * 技能（docs/fix-plan-2-2026-12-12.md 4章。DATA_FLOW.md 4章）
 *
 * - 習熟は使うことと教わることで上がる。昼の仕事（job）は働くほど、取り持つ・治す・運ぶ・縫う・掘る は使うたびに上がる。
 *   職を替えても身についた技能は残り、次の職を選ぶ時の見込みに効く（JobAssignment）
 * - 使った時に相手から支払いを受ける（earnFrom）。まず通訳（仲介のたび。Languages）と医療（治療のたび。Medicine）。
 *   品を売った代金・塩漬けの手間賃は、それを作った技能の稼ぎに数える
 * - 職業名（role）は後から付くラベル：近ごろ使った割合と稼いだ割合の和がいちばん大きい技能の名で呼ばれる
 * - 稼ぐ技がなくて飢える人は、稼いでいる人に技を教わることを思いつく（学習の対策 learn_trade）
 *
 * 職の枠や賃金を社会の値として持たない。乱数は使わない。
 */

import { perceivesPerson } from './InterpreterSense';
import { remembers } from './space/Sight';
import { bumpInfoLearn } from './InfoLearnMeter';
import { atWorkNow } from './OwnedStock';
import type { SimulationWorldState } from '../models/WorldState';
import { langOf, type WorldAgent } from '../models/WorldAgent';
import { isJobSkill, skillLabel, tallySkill, type Skill, type SkillId } from '../models/SkillTypes';
import type { TradeKind } from '../models/CommerceTypes';
import { FOOD_DAY_TICKS, getJobDefinition, type JobId } from '../data/ecologyAndIndustries';
import { understanding } from '../models/LanguageTypes';
import { isSocialBeing } from '../models/SpeciesSociety';
import { metersToNorm } from '../data/worldScale';
import { nearbyAgents } from './InformationPropagation';
import { GROW_TEACH, growIntellect } from './LearningVectors';
import { noteIncome, noteUnpaid } from './WorkReturns';

/** 昼の仕事の習熟が溜まる時定数（働き盛りが1ティック働くと、残りの 1/τ だけ近づく） */
const WORK_TAU = 50;
/** 昼の仕事の一巡り（ティック）。これだけ働いて、使った数1と数える */
const WORK_ROUND = 12;
/** 使うたびに上がる習熟（残りの伸びしろに掛かる） */
const USE_GAIN: Partial<Record<SkillId, number>> = { interpret: 0.1, carry: 0.1, sew: 0.1 };
const USE_GAIN_OTHER = 0.02;
/** 近ごろの使用と稼ぎが1生活日に残る割合 */
const RECENT_KEEP = 0.8;
/** 今の呼び名より、これだけ上回る技能があれば呼び名が変わる */
const LABEL_MARGIN = 0.1;
/** 技を教わる相手の、届く距離（m）・自分との習熟の差・教わる量（差に対する割合） */
const TEACH_M = 300;
const TEACH_GAP = 0.2;
const TEACH_SHARE = 0.35;

export const skillLevel = (a: WorldAgent, s: SkillId): number => a.skills[s]?.level ?? 0;

export function skillOf(a: WorldAgent, s: SkillId): Skill {
  return (a.skills[s] ??= { level: 0, uses: 0, earned: 0, recentUse: 0, recentEarn: 0 });
}

/** 技能を使った（amount：使用いくつ分か） */
export function practise(state: SimulationWorldState, a: WorldAgent, s: SkillId, amount = 1): void {
  const k = skillOf(a, s);
  k.uses += amount;
  k.recentUse += amount;
  k.level += (1 - k.level) * Math.min(1, (USE_GAIN[s] ?? USE_GAIN_OTHER) * amount);
  tallySkill(state.skills.uses, s, amount);
}

/** 技能で塩貨を得た（支払いそのものは済んでいる） */
export function noteEarning(state: SimulationWorldState, a: WorldAgent, s: SkillId, coin: number): void {
  if (coin <= 0) return;
  const k = skillOf(a, s);
  k.earned += coin;
  k.recentEarn += coin;
  noteIncome(a, s, coin);
  tallySkill(state.skills.paid, s);
  tallySkill(state.skills.coin, s, coin);
}

/** 技能を使ってもらった相手が支払う（持っている分まで）。受け取った額を返す */
export function earnFrom(state: SimulationWorldState, a: WorldAgent, payer: WorldAgent, s: SkillId, fee: number): number {
  const coin = payer.spend(fee);
  if (coin <= 0) {
    tallySkill(state.skills.unpaid, s);
    noteUnpaid(a, s);
    return 0;
  }
  a.wealth += coin;
  noteEarning(state, a, s, coin);
  return coin;
}

/** 品を売った代金を、それを作った技能の稼ぎに数える（運んで売れば運ぶ技能。作った技能が分からなければ数えない） */
const FOOD_SKILLS: readonly JobId[] = ['fisher_hunter', 'farmer', 'aquaculturist', 'herder', 'merchant', 'food_preserver'];
const GOODS_SKILL: Record<Exclude<TradeKind, 'food'>, JobId> = {
  gloves: 'artisan',
  tool: 'artisan',
  gear: 'artisan',
  weapon: 'weaponsmith',
  mistWater: 'apothecary',
  // 原料は採った・掘った技能の稼ぎ（潮珀は採掘。養殖で得た潮珀を売れば、売り手の職が養殖ならそちら）
  materials: 'forester',
  reeds: 'forester',
  mistMoss: 'farmer',
  herbs: 'farmer',
  rawShiohaku: 'miner',
};
export function noteSale(state: SimulationWorldState, s: WorldAgent, kind: TradeKind, coin: number): void {
  let by: SkillId | null = null;
  if (kind === 'food') {
    if (s.trip?.kind === 'carry' || s.task?.kind === 'caravan') by = 'carry';
    else if (s.job !== null && FOOD_SKILLS.includes(s.job)) by = s.job;
    else for (const f of FOOD_SKILLS) if (skillLevel(s, f) > (by ? skillLevel(s, by) : 0)) by = f;
  } else if (kind === 'rawShiohaku' && s.job === 'aquaculturist') by = 'aquaculturist';
  else if (s.job === GOODS_SKILL[kind] || skillLevel(s, GOODS_SKILL[kind]) > 0) by = GOODS_SKILL[kind];
  else if (kind === 'gloves' && s.job !== null && getJobDefinition(s.job).behavior === 'workshop') by = s.job;
  // 売れた代金は、次に閉じるその技能の一巡りへ足す。品の一巡りは売れた時に WorkRounds が閉じる
  // （docs/self-provisioning-work-round-fix-spec-2026-12-14.md 2章。売れた時点だけで別の巡りを立てない）
  if (by) noteEarning(state, s, by, coin);
}

/* ─────────────── 毎ティック ─────────────── */

/** 毎ティック：昼の仕事の技能が上がり、1生活日ごとに呼び名を付け直す */
export function processSkills(state: SimulationWorldState): void {
  const st = state.skills;
  for (const a of state.agents) {
    // 技能は仕事場で働いた間だけ上がる（職に就いているだけでは上がらない。docs/human-emergence-stage1-fix-spec-2026-12-14.md 2章）
    if (a.job !== null && isSocialBeing(a) && atWorkNow(state, a)) {
      const w = a.workCapacity;
      if (w > 0) {
        const k = skillOf(a, a.job);
        k.level += ((1 - k.level) * w) / WORK_TAU;
        k.uses += w / WORK_ROUND;
        k.recentUse += w / WORK_ROUND;
        tallySkill(st.uses, a.job, w / WORK_ROUND);
      }
    }
    if ((state.tick + a.id) % FOOD_DAY_TICKS !== 0) continue;
    relabel(state, a);
    if (a.interpreter) {
      st.interpreterDays++;
      if (a.label === 'interpret') st.interpreterLabelDays++;
    }
    for (const id in a.skills) {
      const k = a.skills[id as SkillId]!;
      k.recentUse *= RECENT_KEEP;
      k.recentEarn *= RECENT_KEEP;
    }
  }
}

/** 近ごろ使った割合と稼いだ割合の和（0〜2） */
function standing(a: WorldAgent): { best: SkillId | null; score: number; of: (s: SkillId) => number } {
  let use = 0;
  let earn = 0;
  for (const id in a.skills) {
    use += a.skills[id as SkillId]!.recentUse;
    earn += a.skills[id as SkillId]!.recentEarn;
  }
  const of = (s: SkillId): number => {
    const k = a.skills[s];
    return k ? (use > 0 ? k.recentUse / use : 0) + (earn > 0 ? k.recentEarn / earn : 0) : 0;
  };
  let best: SkillId | null = null;
  let score = 0;
  for (const id in a.skills) {
    const v = of(id as SkillId);
    if (v <= score) continue;
    best = id as SkillId;
    score = v;
  }
  return { best, score, of };
}

/** 呼び名を付け直す。プレイヤーと、職に就いていない海・山の民は、もとの呼び名のまま */
function relabel(state: SimulationWorldState, a: WorldAgent): void {
  if (a.player || (a.species !== 'human' && a.job === null) || !isSocialBeing(a)) {
    a.label = null;
    return;
  }
  const { best, score, of } = standing(a);
  if (best === null) return;
  const st = state.skills;
  if (a.label === null || (best !== a.label && score > of(a.label) + LABEL_MARGIN)) {
    a.label = best;
    tallySkill(st.labelStarts, best);
  }
  a.role = skillLabel(a.label);
  tallySkill(st.labelDays, a.label);
  if (a.job !== null && a.label !== a.job) st.labelOffJob++;
}

/* ─────────────── 教わる ─────────────── */

/** 教わった：師との差の一部が身につく（知性と、言葉の通じ方で変わる） */
export function learnFrom(state: SimulationWorldState, a: WorldAgent, master: WorldAgent, masterSkill: SkillId, s: SkillId, clear = 1): void {
  const k = skillOf(a, s);
  k.level = Math.min(1, k.level + Math.max(0, skillLevel(master, masterSkill) - k.level) * TEACH_SHARE * (0.5 + 0.5 * a.effectiveIntellect) * clear);
  growIntellect(master, GROW_TEACH);
  tallySkill(state.skills.taught, s);
}

/**
 * 稼ぎの道を教わる。教わる相手がいなければ false。2026-12-20 その11：
 * - 教わる相手は、教わる距離（TEACH_M）の内で本人がいま知覚している人のうち、本人が「売る荷を運んでいる姿」を見た覚え
 *   （見えたものの記憶 spatial.seen の人の様子 load。稼いでいる様子の見える手がかり）のある人を先に、なければいちばん近い人（同じなら id の小さい人）。
 *   相手の近ごろの稼ぎ（recentEarn）・習熟（相手の内側）を読んで相手を選ばない
 * - 教える技能は、教える人が自分の近ごろいちばん稼いだ技能を選ぶ（教える本人の判断）。会って教える場で、教わる人の腕と比べて教えるほどの差がなければ教えない（以前と同じ TEACH_GAP）
 */
export function learnTrade(state: SimulationWorldState, a: WorldAgent): boolean {
  const r = metersToNorm(state.scale, TEACH_M);
  let best: WorldAgent | null = null;
  let bestSeen = false;
  let bestD = Infinity;
  for (const o of nearbyAgents(state, a.x, a.y, r)) {
    if (o === a || !isSocialBeing(o)) continue;
    const d = Math.hypot(o.x - a.x, o.y - a.y);
    if (d > r || !perceivesPerson(state, a, o)) continue;
    const t = a.spatial.seen.get(o.id);
    const sawWork = t !== undefined && t.kind === 'person' && t.load && remembers(state, t);
    const better = !best || (sawWork && !bestSeen) || (sawWork === bestSeen && (d < bestD || (d === bestD && o.id < best.id)));
    if (better) {
      best = o;
      bestSeen = sawWork;
      bestD = d;
    }
  }
  if (!best) {
    bumpInfoLearn(state, '稼ぎの道を教わる:知覚している人がいなかった');
    return false;
  }
  // 教える人が自分の近ごろいちばん稼いだ技能を選ぶ（教える人自身の覚え）
  let skill: SkillId | null = null;
  let earn = 0;
  for (const id in best.skills) {
    const s = id as SkillId;
    const k = best.skills[s]!;
    // 取り持つ技は、言葉を二つ知る人でなければ教わっても使えない
    if (k.recentEarn <= 0 || k.level < skillLevel(a, s) + TEACH_GAP || (!isJobSkill(s) && s === 'interpret' && a.langPeak < 1)) continue;
    if (skill === null || k.recentEarn > earn) {
      skill = s;
      earn = k.recentEarn;
    }
  }
  if (!skill) {
    bumpInfoLearn(state, `稼ぎの道を教わる:${bestSeen ? '荷を運ぶ姿を見た人' : '近い人'}に尋ねたが教えるほどの技がなかった`);
    return false;
  }
  bumpInfoLearn(state, `稼ぎの道を教わる:${bestSeen ? '荷を運ぶ姿を見た覚えのある人' : '知覚しているいちばん近い人'}に会って教わった`);
  learnFrom(state, a, best, skill, skill, understanding(a, langOf(best)));
  return true;
}
