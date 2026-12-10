/**
 * 身体の性差（docs/desire-intellect-scale-spec-2026-12-10.md 3章）
 *
 * 能力の優劣ではなく、失敗の出方の違いとして置く。倍率はどれも穏やか（±10% 前後）。
 *   男性 … 体力の上限と回復が高く、食料の消費も速い。濃霧には少しだけ強い
 *   女性 … 滋養が抜けにくく、塩化に強い（お産の健康度は滋養と塩化に効く）
 * 男女で問題ベクトルの出方がずれ、立てる仮説も作る概念も性別で偏る（分業の圧力はここから自然に出る）。
 */

export interface SexTraits {
  /** 食料値の減り（暮らしの消費） */
  satietyUse: number;
  /** 体力の上限 */
  energyCap: number;
  /** 休息・食事での体力の回復 */
  energyRecovery: number;
  /** 滋養の抜けやすさ */
  vigorDecay: number;
  /** 塩化の溜まりやすさ（潮珀・濁り） */
  saltIntake: number;
  /** 霧化の溜まりやすさ（濃霧） */
  mistIntake: number;
}

export const SEX_TRAITS: Record<'male' | 'female', SexTraits> = {
  male: { satietyUse: 1.08, energyCap: 100, energyRecovery: 1.1, vigorDecay: 1, saltIntake: 1, mistIntake: 0.94 },
  female: { satietyUse: 0.94, energyCap: 94, energyRecovery: 0.95, vigorDecay: 0.7, saltIntake: 0.88, mistIntake: 1 },
};
