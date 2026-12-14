/**
 * 疎な制度予期の型（docs/emergence-measurement-trust-returns-expectation-spec-2026-12-14.md 4章）
 *
 * 住民は、参加・目撃・噂・記録で触れた制度の担い手についてだけ予期を持つ（1人あたり最大 EXPECTATION_CAP 件）。
 * 全住民×全制度の表は作らない。薄れは読む時に計算し、毎ティックの減衰走査はしない。
 */

/** 予期の役割：通訳・裁き・免許（治療は今回つないでいない） */
export type ExpectRole = 'interpret' | 'trial' | 'license';
export const EXPECT_ROLES: readonly ExpectRole[] = ['interpret', 'trial', 'license'];

export const EXPECTATION_CAP = 12;

export interface InstitutionExpectation {
  role: ExpectRole;
  /** 担い手が個体か、組織（ギルド）か */
  holderKind: 'person' | 'org';
  holderId: number;
  /** 組織の担い手を最後に見た時の長（長が替われば正当性が揺らぐ） */
  leaderId?: number;
  /** 場所または領域（領域がなければ null） */
  x: number;
  y: number;
  territoryId: number | null;
  /** 予期の強さ（0〜1。seenTick からの経過で薄れる。薄れは読む時に計算する） */
  strength: number;
  /** 正当性の感じ方（0〜1。中立 0.5） */
  legitimacy: number;
  /** 制裁や拒否が起きるという予期（0〜1） */
  sanction: number;
  /** 最後に目撃・参加したティック */
  seenTick: number;
  /** 自分が利用した回数と、第三者として見た回数 */
  used: number;
  watched: number;
}
