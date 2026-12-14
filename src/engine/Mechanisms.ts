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
}

const DEFAULTS: MechanismSwitches = { trust: true, returns: true, expectation: true, gridMinAgents: null };

export const mechanisms: MechanismSwitches = { ...DEFAULTS };

/** 測定スクリプトから条件を切り替える（指定しない項目は既定値に戻す） */
export function setMechanisms(next: Partial<MechanismSwitches>): void {
  Object.assign(mechanisms, DEFAULTS, next);
}
