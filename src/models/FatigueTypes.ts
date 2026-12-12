/**
 * マテリアルの疲労の集計（docs/material-fatigue-spec-2026-12-13.md）
 *
 * 外から数えるだけの累計で、世界の内側の判断には使わない。疲労の量は空間の側の値で、社会の側へは
 * 知覚できる変化（ひび・きしみ・予兆・壊れる）としてだけ渡す（engine/space/Fatigue）。
 */

/** 疲労を持つ物：住まい・施設の建物・洞窟と穴・道具 */
export const FATIGUE_THINGS = ['dwelling', 'facility', 'cave', 'tool'] as const;
export type FatigueThing = (typeof FATIGUE_THINGS)[number];

/** 知覚できる変化の段（0 なし・1 ひび・2 きしみ・3 予兆）。疲労が限界に近づくほど進む */
export const SIGN_LABEL = ['なし', 'ひび', 'きしみ', '予兆'] as const;
export type SignStage = 0 | 1 | 2 | 3;

const byThing = (): Record<FatigueThing, number> => ({ dwelling: 0, facility: 0, cave: 0, tool: 0 });
const bySign = (): Record<FatigueThing, [number, number, number]> => ({ dwelling: [0, 0, 0], facility: [0, 0, 0], cave: [0, 0, 0], tool: [0, 0, 0] });

export interface FatigueStats {
  /** 兆しが出た回数（段ごと：ひび・きしみ・予兆） */
  signs: Record<FatigueThing, [number, number, number]>;
  /** 兆しに誰かが気づいた回数（段ごと） */
  noticed: Record<FatigueThing, [number, number, number]>;
  /** 疲労が限界を超えて壊れた（住まいは住めなくなる・施設は崩れる・洞窟は崩れる・道具は使えなくなる） */
  broken: Record<FatigueThing, number>;
  /** 壊れる前に兆しに気づいていた人がいた */
  brokenNoticed: Record<FatigueThing, number>;
  /** 直した（洞窟は補強）・材がなく直せなかった */
  mended: Record<FatigueThing, number>;
  mendNoMaterial: number;
  /** 「大事に使う」と決めた */
  spared: number;
  /** 溜まった疲労の内訳（条件ごとの合計。限界に対する割合で数える） */
  bySource: Record<'time' | 'mist' | 'tide' | 'murk' | 'relief' | 'use', number>;
}

export function createFatigueStats(): FatigueStats {
  return {
    signs: bySign(), noticed: bySign(), broken: byThing(), brokenNoticed: byThing(), mended: byThing(), mendNoMaterial: 0, spared: 0,
    bySource: { time: 0, mist: 0, tide: 0, murk: 0, relief: 0, use: 0 },
  };
}
