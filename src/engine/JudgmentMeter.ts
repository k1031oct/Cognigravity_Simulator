/**
 * 行き先の一つの判断（2026-12-20 decideTarget の種族切替の統合）の測定の欄。外から数えるだけで、判断・移動・性質へは戻さない。
 * 欄は FamilyMeter.bumpFamily（result.family.counts）に接頭辞「判断:」で置く。
 *
 * 判断材料（行き先の座標を何から取ったか）は、行き先を返す場所で groundFrom を呼んで印を付け、OneJudgment.decideOne が
 * 段の終わりに読む。印のない返り（人里の暮らしの段の中など）は「未分離」と数える（推測で割り振らない）。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { bumpFamily } from './FamilyMeter';

export const JQ = '判断:';
export const bumpJudgment = (state: SimulationWorldState, k: string, n = 1): void => bumpFamily(state, JQ + k, n);

/** 判断材料の分け方（指示の欄の名前そのまま。「本能」は海の民が生まれつき知る大結晶の場所。2026-12-26） */
export type Ground = '知覚した対象' | '最後に見た場所' | '本人の今いる位置＋帯' | '記憶' | '身体の状態' | '本能';

let mark: Ground | null = null;

/** 行き先を返す場所で、その行き先を何から取ったかの印を付ける（測定のみ） */
export function groundFrom(g: Ground): void {
  mark = g;
}

/** 印を読んで消す */
export function takeGround(): Ground | null {
  const g = mark;
  mark = null;
  return g;
}

/** 一つの判断で行き先が決まった（種族ごと・段ごと・判断材料ごと） */
export function noteDecided(state: SimulationWorldState, a: WorldAgent, stage: string, ground: Ground | null): void {
  const sp = a.species;
  const g = ground ?? '未分離';
  bumpJudgment(state, `一つの判断で行き先が決まった:${sp}`);
  bumpJudgment(state, `段:${sp}:${stage}`);
  bumpJudgment(state, `材料:${sp}:${g}`);
  bumpJudgment(state, `段と材料:${sp}:${stage}:${g}`);
}
