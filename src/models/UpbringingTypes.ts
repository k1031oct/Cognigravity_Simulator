/**
 * 出生後の育ち（2026-12-20。残りの設計判断項目8）：出生した子の w4・母語が、出生後に本人が知覚して蓄積したものから決まるまでの記録。
 * 判断・行動はこの記録を読まない（測定と、母語が定着したかの区別だけ）。中身の動きは engine/Upbringing.ts
 */
export interface Upbringing {
  /** 生まれたティック */
  bornTick: number;
  /** w4 の蓄積：経路を数えた件数（そばで知覚した人の言動・会話・説法から本人の W が動いた回数） */
  w4Inputs: number;
  /** w4 の蓄積：本人の1生活日の区切りで見た、経路を数えていない変化（本人の暮らし・物など。未分離）があった日数 */
  w4OtherDays: number;
  /** 本人の1生活日の始めの w4 と、その日に経路を数えた変化の和（未分離の残りを出すため） */
  w4DayStart: number;
  w4Attributed: number;
  /** w4 の形成が決まったティック（-1＝まだ）と、その時の値。大人の線（FERTILE_START_RATIO）で、蓄積が1件以上あれば決まる */
  w4FormedTick: number;
  w4AtFormed: number;
  /** 大人の線に達した時に蓄積が0だった（w4 は中立 0 のまま。未形成） */
  w4Unformed: boolean;
  /** 母語の蓄積：言語ごとに習熟が伸びた回数 */
  langInputs: number[];
  /** 母語が定着したティック（-1＝まだ） */
  tongueSettledTick: number;
}

export function createUpbringing(tick: number, langCount: number): Upbringing {
  return {
    bornTick: tick,
    w4Inputs: 0,
    w4OtherDays: 0,
    w4DayStart: 0,
    w4Attributed: 0,
    w4FormedTick: -1,
    w4AtFormed: 0,
    w4Unformed: false,
    langInputs: new Array(langCount).fill(0),
    tongueSettledTick: -1,
  };
}
