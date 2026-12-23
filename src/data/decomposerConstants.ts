/**
 * 分解者層の定数（docs/decomposer-layer-spec-2026-12-10.md 5節の出発点。検証で調整する）
 *
 * デトリタス・栄養塩の単位は生態系のバイオマスと同じ「食料ユニット」。人間1体の死骸を 1.0 とする。
 */

import { perLifeBeat } from '../data/timeScale';
import type { EcoZone } from './ecologyAndIndustries';

/** 帯域ごとの分解の速さ（海が最速、山が最遅） */
export const DECOMPOSE_SPEED: Record<EcoZone, number> = { yama: 0.3, kisui: 0.6, umi: 1.0 };
/** 帯域ごとの情報の保持（相対。忘却の速さの逆数のイメージ） */
export const INFO_RETENTION: Record<EcoZone, number> = { yama: 10, kisui: 3, umi: 1 };
/** 分解量のうち栄養塩として生産者へ還る割合（残りは呼吸で失われる） */
export const NUTRIENT_YIELD = 0.7;

/** 分解者層が全力（充足率1・速さ1）で1回の MacroTick に分解できるデトリタス */
export const DECOMPOSE_CAPACITY = 9;
/** 分解者層が半分まで育つデトリタスの量（餌の濃さ） */
export const DECOMPOSER_HALF_SAT = 5;
/** 分解者層の充足率が目標へ寄る速さ（MacroTick ごと） */
export const DECOMPOSER_ADAPT = 0.15;
/** 濃霧の山では菌糸が育ちやすい（充足率の目標への倍率） */
export const MIST_MYCELIUM_BOOST = 1.3;

/** 死骸の大きさ（人間 1.0 を基準にした種ごとの係数。自然の脅威は data/threats.ts の body） */
export const BODY_SIZE = {
  human: 1.0,
  highlander: 1.2,
  abyssal: 1.2,
} as const;
/** 1人の1ティックあたりの排泄（人と海・山の民） */
export const EXCRETA_PER_TICK = perLifeBeat(0.005);
/** 採取・狩猟で出る残渣（獲った量に対する割合） */
export const HARVEST_RESIDUE = 0.15;
/** 野生の動植物の入れ替わりで出る死骸・落ち葉（成長率 × バイオマス に対する割合、MacroTick ごと） */
export const WILD_TURNOVER = 0.25;

/** 生産者の成長に掛かる栄養塩の倍率：尽きれば基礎率、満ちれば最大 */
export const NUTRIENT_GROWTH_BASE = 0.5;
export const NUTRIENT_GROWTH_MAX = 1.5;
/** 栄養塩がこの量で倍率が基礎と最大の中間になる */
export const NUTRIENT_HALF_SAT = 6;
/** 生産者が成長したぶんだけ吸い上げる栄養塩（成長量に対する割合） */
export const NUTRIENT_UPTAKE = 0.5;
/** 栄養塩が流れ去る割合（MacroTick ごと） */
export const NUTRIENT_LEACH = 0.02;

/** 分解能力の何回分を超えて滞ると濁り始めるか、さらに何回分で濁りが満ちるか */
export const TURBID_BACKLOG_START = 3;
export const TURBID_BACKLOG_SPAN = 4;
/** 濁りが滞りの目標へ寄る速さ（MacroTick ごと） */
export const TURBID_ADAPT = 0.2;
/** 濁り1の場所にいる人間に1ティックで加わる思考の濁り（noise）と塩化 */
export const TURBID_NOISE_PER_TICK = 0.3;
export const TURBID_SALT_PER_TICK = 0.08;

/** 記憶の断片が分解者層に残る基準ティック（保持 1 あたり。山 10 → 1000 tick、海 1 → 100 tick） */
export const FRAGMENT_TICKS_PER_RETENTION = 100;
/** 死者1人が分解者層に残す断片の数（長期の記憶の大きく正確なものから） */
export const FRAGMENTS_PER_DEATH = 3;
/** 世界に残る断片の上限 */
export const MAX_FRAGMENTS = 300;
/** 断片のある場所にいる個体が MacroTick ごとに断片を取り込む確率 */
export const FRAGMENT_UPTAKE_CHANCE = 0.03;
/** 取り込まれた断片の正確さ（残っている正確さに対する割合）。0.3 未満ならノイズとして混入する */
export const FRAGMENT_UPTAKE_FIDELITY = 0.6;
/** ノイズとして混入したときの思考の濁り */
export const FRAGMENT_NOISE = 3;
/** 死んだ帯域の記録を覚えておく期間（これを過ぎた死者の帯域補正は消す） */
export const DEATH_ZONE_KEEP_TICKS = 6000;
