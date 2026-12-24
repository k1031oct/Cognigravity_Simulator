/**
 * 異種の組（山の民と海の民）の拠点づくり：決める → 歩く → 採る → 運ぶ → 置く → 建てる（Family.ensureBase の family 経路）
 *
 * 同種の組は、建てる本人が建築地を覚えて歩き、着いたら buildDwellingAt で建てる（材の往復はない。kin）。
 * 建築地と「その組の拠点づくり」は本人の記憶（WorldAgent.basePlan）として持つ。置かれた材は、場所と持ち主の組を持つ
 * 「置かれた材」（BaseSite）として世界の側に残り、その建築地の建築にだけ使われる（遠くから使わず、別の場所へ流用しない）。
 * 集計（counts・samples）は外から数えるだけで、判断には戻さない。
 */

/** 材を取りに出ている（out）か、運んで／手ぶらで建築地へ戻っている（back） */
export type BasePhase = 'out' | 'back';

export interface BaseTrip {
  phase: BasePhase;
  /** 往復を始めたティックと、材の帯に着いたティック（-1 は未到着）・採ったティック（-1 は未） */
  start: number;
  arrived: number;
  harvested: number;
  /** 始めた時の位置の、建築地・材の帯域との関係（測定） */
  alreadyInReach: boolean;
}

/** 本人の記憶：どの建築地へ、誰と、どこまで進めたか */
export interface BasePlan {
  siteId: number;
  partnerId: number;
  x: number;
  y: number;
  decidedTick: number;
  trip: BaseTrip | null;
  /** いま背負っている材（単位。重さは space/Load が MATERIAL_UNIT_KG で数える） */
  carry: number;
  /** 拠点づくりの行動に最後に届いたティック（測定：届かなかったTickの理由を分ける） */
  advanced: number;
  /** 同種の組：建てる本人だけが持つ建築地の記憶（材の往復はせず、建築地へ歩いて1度だけ建てる） */
  kin: boolean;
}

/** 建築地：決めた組と、置かれた材 */
export interface BaseSite {
  id: number;
  /** 組（小さい id・大きい id）と、それぞれの種族 */
  a: number;
  b: number;
  speciesA: string;
  speciesB: string;
  x: number;
  y: number;
  band: number;
  decidedTick: number;
  /** 既存の住まい（子の領域の外）から移す形の拠点づくりか */
  moved: boolean;
  /** 建築地に置かれて残っている材（単位） */
  units: number;
  /** 置いた延べ・建築で使った延べ・運び手を失って建築地の外に落ちた延べ（単位） */
  placed: number;
  consumed: number;
  stray: number;
  /** 往復の数（始めた・材を採った・置けた）と、運び手の最後の id・交代の数 */
  trips: number;
  delivered: number;
  lastCarrier: number;
  handovers: number;
  builtTick: number;
  /** 終わり：built／partner_lost／dead／shared（既存の拠点を共有）／open（実行の終わりまで続いた） */
  endTick: number;
  endReason: string;
}

export interface BaseBuildState {
  sites: BaseSite[];
  nextSiteId: number;
  /** 測定：件数（キー別）と、分布の標本 */
  counts: Record<string, number>;
  samples: {
    /** 往復の長さ（Tick。始めてから置くまで） */
    tripTicks: number[];
    /** 往路（始めてから材の帯に着くまで） */
    outTicks: number[];
    /** 採った量（単位）・携行の重さ（kg）・持てる上限に対する割合 */
    got: number[];
    kg: number[];
    ratio: number[];
    /** 持てる上限（kg）：種族別 */
    capHighlander: number[];
    capAbyssal: number[];
    /** 材を決めた時の建築地の y と、採った場所の y */
    siteY: number[];
    gatherY: number[];
  };
}

export const createBaseBuildState = (): BaseBuildState => ({
  sites: [],
  nextSiteId: 1,
  counts: {},
  samples: { tripTicks: [], outTicks: [], got: [], kg: [], ratio: [], capHighlander: [], capAbyssal: [], siteY: [], gatherY: [] },
});
