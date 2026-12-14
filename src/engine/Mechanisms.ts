/**
 * 2026-12-14 指示書で足した三機構の有効・無効（docs/emergence-measurement-trust-returns-expectation-spec-2026-12-14.md 1.3）
 *
 * 通常実行では三つとも有効。無効化は測定スクリプトから setMechanisms で明示した時だけ行い、UI には切替を置かない。
 * 世界の状態には持たせない（測定の条件であって、世界の一部ではない）。
 */

export interface MechanismSwitches {
  /** 話し手への信頼と矛盾する二説（SpeakerTrust） */
  trust: boolean;
  /** 実収穫による仕事の学習（WorkReturns） */
  returns: boolean;
  /** 疎な制度予期（InstitutionExpectation） */
  expectation: boolean;
  /**
   * 近くの相手を探す空間の区切りを作る人数の下限の上書き（測定用。null なら規模の既定値 spatialIndexMinAgents）
   */
  gridMinAgents: number | null;
  /**
   * 空間の区切りの監査（測定用）：問い合わせのたびに、全員を順に調べた結果と区切りの候補から距離で選んだ結果を比べて数える。
   * 返す候補は変えない（docs/emergence-meter-expectation-grid-fix-spec-2026-12-14.md 6章）
   */
  gridAudit: boolean;
}

const DEFAULTS: MechanismSwitches = { trust: true, returns: true, expectation: true, gridMinAgents: null, gridAudit: false };

export const mechanisms: MechanismSwitches = { ...DEFAULTS };

/** 測定スクリプトから条件を切り替える（指定しない項目は既定値に戻す） */
export function setMechanisms(next: Partial<MechanismSwitches>): void {
  Object.assign(mechanisms, DEFAULTS, next);
}

/** 空間の区切りの監査の結果（世界の外。測定スクリプトだけが読む） */
export interface GridAudit {
  queries: number;
  /** 集合が食い違った問い合わせ・順序だけが食い違った問い合わせ */
  setMismatch: number;
  orderMismatch: number;
  /** 食い違いの原因：区切りの後に加わった個体が欠けた・余白を越えて動いた個体が欠けた・配列にいない個体が混じった */
  missingAdded: number;
  missingMoved: number;
  extraGone: number;
  /** 正方形の範囲の中にいた個体の、区切った時からの動きの最大（正規化座標）と、使った余白 */
  maxMoved: number;
  margin: number;
}

export const gridAudit: GridAudit = { queries: 0, setMismatch: 0, orderMismatch: 0, missingAdded: 0, missingMoved: 0, extraGone: 0, maxMoved: 0, margin: 0 };

export function resetGridAudit(): void {
  Object.assign(gridAudit, { queries: 0, setMismatch: 0, orderMismatch: 0, missingAdded: 0, missingMoved: 0, extraGone: 0, maxMoved: 0, margin: 0 });
}
