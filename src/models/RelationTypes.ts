/**
 * 関係値の正の入口と W の非対称な関係（docs/necessities-commerce-spec-2026-12-11.md 4章）
 *
 * 関係値を別に持たせない。会話で聞いた・記録で読んだ記憶の側に、誰から受けたかと、受けた時の近似率 S と
 * 非対称の重み（受け手の W × 重み行列 × 送り手の W）をセットで残し、関係はその記憶の集計として読む。
 */

/** 誰かから受け取った記憶（送り手ごとに1件。聞き直すと強まり、思い出さなければ薄れる） */
export interface ContactMemory {
  fromId: number;
  /** 受け取った時の近似率 S=(1+cos)/2（観測にだけ残す。関係値・判断には使わない） */
  s: number;
  /** 受け取った時の引力・斥力（WForces。関係値の判断はこちらと重み・強さ・信頼で読む） */
  pull?: number;
  push?: number;
  /** 受け取った時の非対称の重み（−1〜1。負なら離れる・関係が下がる） */
  influence: number;
  /** 記憶の強さ（聞き直すたびに積まれ、思い出さなければ薄れる） */
  strength: number;
  /** 最後に受け取ったティック */
  refreshed: number;
  /**
   * どう受け取ったか（最後に書いた経路）。'seen'＝本人が知覚した居合わせ（2026-12-21 ユーザー判断。Relations.notePerceivedPresence。
   * 言葉の理解を条件にしない）
   */
  via: 'talk' | 'record' | 'seen';
  /**
   * 情報の話し手としての信頼（0〜1。無ければ中立 0.5）。鉱脈・脅威・作り方・記録が当たった・外れたで動く
   * （SpeakerTrust。2026-12-14 指示書 2.3）。取引や治療の成否は混ぜない
   */
  trust?: number;
  /**
   * 本人が推し量った、この相手の W（2026-12-20 設計判断項目4。WInference）。本人が実際に見聞きした言動の時だけ動く。
   * 無ければ推量なし（W 由来の効果は掛けない）。本物の W ではない
   */
  guessW?: [number, number, number, number];
}

/**
 * 器の外の、知覚した居合わせの積み（2026-12-21 ユーザー判断。停止報告 44859f8 の判断1）。本人ごと・相手ごとに1件。
 * via 'seen' の書き込みで相手が器（接触の記憶）に載っていない時にだけ積む。居合わせが続く Tick ごとに一回の強さ（0.3）ずつ増え、
 * 上限は器の上限（CONTACT_STRENGTH_CAP）。器へ入れる時はこの強さで入れ、器に入った時点で消す（二重に効かせない）。
 * 途切れたら接触の記憶と同じ規則で薄れ（600 Tick で 1/e）、薄れの下限（0.05）を割ったら消える（Relations）
 */
export interface SeenPending {
  fromId: number;
  /** 積んだ強さ（最後に積んだ時点の値） */
  strength: number;
  /** 最後に積んだティック */
  refreshed: number;
}

/** 記憶の強さの上限（Relations。推量の一回の動きの尺にも使う。WInference） */
export const CONTACT_STRENGTH_CAP = 3;

export interface RelationStats {
  /** 受け取った接触（会話・記録）と、その正負 */
  talk: number;
  record: number;
  positive: number;
  negative: number;
  /** 関係への寄与の累計（会話・記録ごと、正負ごと） */
  talkGain: number;
  talkLoss: number;
  recordGain: number;
  recordLoss: number;
  /** 亡くなった送り手の記憶を受け取った（記録・伝説で関係が続く） */
  fromDead: number;
  /** 器から押し出された記憶・薄れて消えた記憶 */
  evicted: number;
  faded: number;
  /** W の寄り（近づいた・離れた）の量 */
  wToward: number;
  wAway: number;
  /** 領域どうしの関係へ下から積まれた量（正・負） */
  territoryUp: number;
  territoryDown: number;
}

export function createRelationStats(): RelationStats {
  return {
    talk: 0, record: 0, positive: 0, negative: 0,
    talkGain: 0, talkLoss: 0, recordGain: 0, recordLoss: 0,
    fromDead: 0, evicted: 0, faded: 0, wToward: 0, wAway: 0, territoryUp: 0, territoryDown: 0,
  };
}
