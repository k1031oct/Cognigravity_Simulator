/**
 * 欲求の層（docs/desire-intellect-scale-spec-2026-12-10.md 1章）の型
 *
 * 欲求は個体の属性として置く（社会の欲求レベルのような集計値は世界の内側に持たない）。
 * 世界の側に置くのは、外から数える累計（DesireStats）と、人と人の間の貸し借りの記録（Loan）だけ。
 */

/** W の各軸の両端に対応する欲求（軸 0〜3 × 高・低） */
export type DesireId =
  | 'complete' // w1 高：完遂欲
  | 'immerse' // w1 低：没入欲
  | 'order' // w2 高：秩序と伝達の欲
  | 'experience' // w2 低：体験欲
  | 'wealth' // w3 高：蓄財と見栄の欲
  | 'autonomy' // w3 低：自立欲
  | 'remain' // w4 高：残存欲
  | 'release'; // w4 低：解放欲

export const DESIRE_IDS: readonly DesireId[] = ['complete', 'immerse', 'order', 'experience', 'wealth', 'autonomy', 'remain', 'release'];

/** 欲求の軸（w の添字）と向き（+1 高 / −1 低） */
export const DESIRE_AXIS: Record<DesireId, { axis: 0 | 1 | 2 | 3; dir: 1 | -1 }> = {
  complete: { axis: 0, dir: 1 },
  immerse: { axis: 0, dir: -1 },
  order: { axis: 1, dir: 1 },
  experience: { axis: 1, dir: -1 },
  wealth: { axis: 2, dir: 1 },
  autonomy: { axis: 2, dir: -1 },
  remain: { axis: 3, dir: 1 },
  release: { axis: 3, dir: -1 },
};

export const DESIRE_LABELS: Record<DesireId, string> = {
  complete: '完遂欲（終わらせたい）',
  immerse: '没入欲（続けていたい）',
  order: '秩序と伝達の欲（教えたい・記したい）',
  experience: '体験欲（直に触れたい）',
  wealth: '蓄財と見栄の欲（溜めたい・見せたい）',
  autonomy: '自立欲（借りを作りたくない）',
  remain: '残存欲（残したい）',
  release: '解放欲（手放したい）',
};

/** 欲求から生まれた目的（いま追っている1つ） */
export interface DesireGoal {
  desire: DesireId;
  since: number;
  /** これを過ぎても満たせなければ目的は消える（不満は残さない：不満は「避けたい」、欲求は「得たい」の別経路） */
  until: number;
  /** 目的を立てたときの習熟（没入欲：続けて溜まったかを見る） */
  masteryAtStart: number;
}

/** 一人の欲求の状態 */
export interface AgentDesire {
  /** 欲求ごとの充足（0〜1）。満たされると上がり、見直しごとに慣れて下がる（適応して、また湧く） */
  satisfaction: Record<DesireId, number>;
  goal: DesireGoal | null;
  /** 蓄財の目標（必要を超えた額）。届くたびに引き上がる（慣れ） */
  hoardTarget: number;
  /** 雇った採取の依頼（開いている間は次を出さない） */
  hireQuestId: number | null;
}

/** 貸し借り（貸し手が利を取る） */
export interface Loan {
  lenderId: number;
  borrowerId: number;
  principal: number;
  /** 返す額（元本＋利） */
  due: number;
  dueTick: number;
}

export interface DesireStats {
  generated: Record<DesireId, number>;
  satisfied: Record<DesireId, number>;
  lapsed: Record<DesireId, number>;
  /** 蓄財の目標に届いた回数（必要を超えた蓄積）と、その目標の合計 */
  hoardReached: number;
  hoardTargetSum: number;
  displays: number;
  /** 見せたいのに見る者がいなかった */
  displaysNoAudience: number;
  displayWitnesses: number;
  loans: number;
  loanPrincipal: number;
  repaid: number;
  interestEarned: number;
  defaulted: number;
  /** 自立欲の人が借りを断った */
  loansRefused: number;
  hires: number;
  hiresDone: number;
  wagesPaid: number;
  hireProfit: number;
  forages: number;
  gifts: number;
  relocations: number;
  /** 欲求の手段：課題を自分から引き受けた・ひとつの職に留まった・記した/教えた・遠くへ触れに行った */
  missionsByDesire: number;
  stayedInJob: number;
  recordsByDesire: number;
  journeys: number;
}

const zero = (): Record<DesireId, number> => ({
  complete: 0,
  immerse: 0,
  order: 0,
  experience: 0,
  wealth: 0,
  autonomy: 0,
  remain: 0,
  release: 0,
});

export function createAgentDesire(initialHoardTarget: number): AgentDesire {
  return { satisfaction: zero(), goal: null, hoardTarget: initialHoardTarget, hireQuestId: null };
}

export interface DesireWorld {
  loans: Loan[];
  stats: DesireStats;
}

export function createDesireWorld(): DesireWorld {
  return {
    loans: [],
    stats: {
      generated: zero(),
      satisfied: zero(),
      lapsed: zero(),
      hoardReached: 0,
      hoardTargetSum: 0,
      displays: 0,
      displaysNoAudience: 0,
      displayWitnesses: 0,
      loans: 0,
      loanPrincipal: 0,
      repaid: 0,
      interestEarned: 0,
      defaulted: 0,
      loansRefused: 0,
      hires: 0,
      hiresDone: 0,
      wagesPaid: 0,
      hireProfit: 0,
      forages: 0,
      gifts: 0,
      relocations: 0,
      missionsByDesire: 0,
      stayedInJob: 0,
      recordsByDesire: 0,
      journeys: 0,
    },
  };
}
