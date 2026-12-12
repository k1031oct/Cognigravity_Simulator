/**
 * 技能の型（docs/fix-plan-2-2026-12-12.md 4章。DATA_FLOW.md 4章）
 *
 * 職業は技能の集まりとして扱う。技能は個人が持ち（習熟・使った数・その技能で人から受け取った塩貨）、
 * これまでの職業はそれぞれ一つの技能として読み替える（潮珀採掘師は「掘る」）。職に就いていなくても使う技能
 * （言葉を取り持つ・運ぶ・衣を作る）を足す。職業名は、最もよく使い、最も稼ぐ技能から後で付くラベル。
 * 世界の側に置くのは、外から数えるための累計（SkillStats）だけ。
 */

import { JOBS, type JobId } from '../data/ecologyAndIndustries';

export type CraftId = 'interpret' | 'carry' | 'sew';
export type SkillId = JobId | CraftId;
const CRAFT_LABEL: Record<CraftId, string> = { interpret: '通訳', carry: '運び手', sew: '衣作り' };
const JOB_LABEL = Object.fromEntries(JOBS.map((j) => [j.id, j.label])) as Record<JobId, string>;
export const SKILL_IDS: readonly SkillId[] = [...JOBS.map((j) => j.id), 'interpret', 'carry', 'sew'];
export const isJobSkill = (s: SkillId): s is JobId => !(s in CRAFT_LABEL);
/** その技能で暮らす人の呼び名 */
export const skillLabel = (s: SkillId): string => (isJobSkill(s) ? JOB_LABEL[s] : CRAFT_LABEL[s]);

export interface Skill {
  /** 習熟（0〜1） */
  level: number;
  /** 使った数（職の仕事は、仕事の一巡りを1と数える）と、この技能で人から受け取った塩貨 */
  uses: number;
  earned: number;
  /** 近ごろ使った量・稼いだ塩貨（1生活日ごとに薄れる。呼び名はここから決まる） */
  recentUse: number;
  recentEarn: number;
}
export type SkillSet = Partial<Record<SkillId, Skill>>;

/** 外から数える累計（検証・観察用） */
export interface SkillStats {
  uses: Partial<Record<SkillId, number>>;
  /** 支払いを受けた回数・相手に持ち合わせがなく受け取れなかった回数・受け取った塩貨 */
  paid: Partial<Record<SkillId, number>>;
  unpaid: Partial<Record<SkillId, number>>;
  coin: Partial<Record<SkillId, number>>;
  /** 教わった回数（技能ごと） */
  taught: Partial<Record<SkillId, number>>;
  /** 呼び名：その技能の名で呼ばれ始めた回数と、呼ばれていた人日（1生活日ごとに1人を1と数える） */
  labelStarts: Partial<Record<SkillId, number>>;
  labelDays: Partial<Record<SkillId, number>>;
  /** 昼の仕事と違う技能の名で呼ばれていた人日 */
  labelOffJob: number;
  /** 治す職に就いていない人が、身についた技能で治療した回数・治せた回数 */
  treatedOffJob: number;
  curedOffJob: number;
  /** 通訳になった人の、なってからの人日・仲介・受け取った塩貨・通訳の名で呼ばれていた人日 */
  interpreterDays: number;
  interpreterLabelDays: number;
  mediationsAfter: number;
  coinAfter: number;
}

export function createSkillStats(): SkillStats {
  return {
    uses: {}, paid: {}, unpaid: {}, coin: {}, taught: {}, labelStarts: {}, labelDays: {}, labelOffJob: 0,
    treatedOffJob: 0, curedOffJob: 0, interpreterDays: 0, interpreterLabelDays: 0, mediationsAfter: 0, coinAfter: 0,
  };
}

/** 累計の、技能ごとの欄に足す */
export function tallySkill(to: Partial<Record<SkillId, number>>, s: SkillId, n = 1): void {
  to[s] = (to[s] ?? 0) + n;
}
