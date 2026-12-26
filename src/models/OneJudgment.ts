/**
 * 行き先の一つの判断（2026-12-20 ユーザー判断：decideTarget の種族切替を一つの判断に統合する）。
 *
 * これまで AgentBehavior.decideTarget は種族で nativePurposeTarget / behaveHighlander / behaveAbyssal / behaveHuman の
 * どれを通るかを決めていた。ここでは、すべての個体が同じ段の並びを上から通り、最初に行き先を返した段で決まる。
 * 段は種族を読まず、本人の知覚・欲求・記憶・身体の状態と、身体の条件（BodyTerms：故郷の帯・生理・体の作り）だけを見る。
 * 種族の違いは bodyTermsOf で身体の条件として一度だけ読む。各段の中身は前回までの置き換えをそのまま使う。
 */
import type { Point2D } from './types';
import { behaveHuman } from './HumanBehavior';
import { nativePurposeTarget } from './NativeSocialLife';
import { behaveNascentHighlander } from './NascentBody';
import { familyNightTarget } from '../engine/FamilyReturn';
import { groundFrom, noteDecided, takeGround } from '../engine/JudgmentMeter';
import {
  HIGHLANDER_MIST_RECOVERY,
  awayStage,
  bondLossStage,
  bondStage,
  funeralStage,
  homeAttentionStage,
  homeStage,
  mistStage,
  rebelOverBondStage,
  rebelStage,
  rebelWhereaboutsStage,
  ridgeReturnStage,
  ridgeTideStage,
  seaTideStage,
  type JudgeCtx,
} from './BandStages';

export type { JudgeCtx } from './BandStages';

interface Stage {
  name: string;
  run: (c: JudgeCtx) => Point2D | null;
}

/** 夜、独り立ち前の子のいる家族の拠点へ戻る（FamilyReturn。身体・既に始まった往復が先で、務め・職・社交より前） */
function familyNightStage(c: JudgeCtx): Point2D | null {
  const p = familyNightTarget(c.agent, c.env, c.state);
  if (p) groundFrom('記憶');
  return p;
}

/** 形を成していない身体（原型・人型・意識直後）：霧と潮珀・知覚した海の民・覚えた主と場所から（NascentBody） */
function formingStage(c: JudgeCtx): Point2D | null {
  if (c.body.formed || c.body.homeBandLevel === null) return null;
  return behaveNascentHighlander(c.agent, c.state);
}

/**
 * 引き受けた務め・職：故郷の帯に縛られた身体は、生理に差し迫った引きがなければ務め・職へ（NativeSocialLife）。
 * 帯に縛られない身体の務め・職は、人里の暮らしの段の中（体力の線・導かれている途中が先）で扱う
 */
function purposeStage(c: JudgeCtx): Point2D | null {
  if (c.body.homeBandLevel === null) return null;
  const p = nativePurposeTarget(c.agent, c.env, c.state, c.rng, c.body);
  if (!p) return null;
  if (c.body.mistBody && c.agent.etherealness > 0) c.agent.etherealness = Math.max(0, c.agent.etherealness - HIGHLANDER_MIST_RECOVERY);
  groundFrom('記憶');
  return p;
}

/** 人里の暮らし（帯に縛られない身体）：務め・自給・伴侶・休息・治療・職・昼夜（HumanBehavior）。中の判断材料は今回分けていない */
function settledStage(c: JudgeCtx): Point2D | null {
  return behaveHuman(c.agent, c.env.rhythmProgress, c.tide, c.mist, c.state, c.rng);
}

/** 判断の段の並び（上から通り、最初に行き先を返した段で決まる）。これまでの4つの経路の順を保つ並び */
export const JUDGMENT_STAGES: readonly Stage[] = [
  { name: '反抗した山・海の民のいる所の表示', run: rebelWhereaboutsStage },
  { name: '夜の家族の拠点', run: familyNightStage },
  { name: '引き受けた務め・職', run: purposeStage },
  { name: '形を成していない身体', run: formingStage },
  { name: '終わりの身体', run: funeralStage },
  { name: '反抗（伴侶との暮らしより先の身体）', run: rebelOverBondStage },
  { name: '伴侶を失った往復の片付け', run: bondLossStage },
  { name: '潮の変わり目（稜線へ歩いて帰る身体）', run: ridgeTideStage },
  { name: '伴侶との暮らし', run: bondStage },
  { name: '反抗（伴侶のない時）', run: rebelStage },
  { name: '潮と生理の線（海の食料帯へ帰る身体）', run: seaTideStage },
  { name: '稜線へ歩いて帰る途中', run: ridgeReturnStage },
  { name: '越境中', run: awayStage },
  { name: '霧', run: mistStage },
  { name: '接触した相手への注意（故郷の周期の海の身体）', run: homeAttentionStage },
  { name: '故郷の帯', run: homeStage },
  { name: '人里の暮らし', run: settledStage },
];

/** 判断の段の通った跡（構造確認のためだけに読む。判断には戻さない） */
export interface JudgeTrace {
  stage: string;
  ground: string;
}

/**
 * 行き先の一つの判断。本人の身体の条件 body は呼ぶ側が bodyTermsOf(agent) で渡す（構造確認では同じ身体を強制して渡す）
 */
export function decideOne(c: JudgeCtx, trace?: JudgeTrace): Point2D {
  takeGround();
  for (const s of JUDGMENT_STAGES) {
    const p = s.run(c);
    if (!p) continue;
    const g = takeGround();
    noteDecided(c.state, c.agent, s.name, g);
    if (trace) {
      trace.stage = s.name;
      trace.ground = g ?? '未分離';
    }
    return p;
  }
  // 人里の暮らしの段は必ず行き先を返すので、ここには来ない
  return { x: c.agent.x, y: c.agent.y };
}

