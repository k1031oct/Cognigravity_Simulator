/**
 * 自然の脅威の定義（企画書 v2.2 2.3 ／ バイオーム仕様 docs/ecosystem-biome-threats-spec-2026-12-10.md 3〜6節）
 *
 * 食物連鎖の段階：
 *  - ② 一次消費者：二息ガニ（倉庫の食料を食べるデトリタス食。人を狩らない。圧力は資源競合として帯域4→3への侵入で出る）
 *  - ③ 二次消費者：霧狼（霧樹林 → 平野）・塩食いウツボ（坩堝・珊瑚棚）・鋏鮫（珊瑚棚・外洋）。本来の獲物は②の台帳
 *  - ④ 頂点脅威（特異点獣）：岩喰いの巨獣（棲み家は結晶峰）・深淵の海竜（棲み家は外洋）。長く生き、人を襲った履歴が
 *    語られるほど大きくなった③の個体が昇格する（WildPredators）
 *  - 認知の逆流連鎖：記憶クラゲは物理的な食物網の外にあり、人の思考の偏り（特に w4 の過剰）とノイズに引き寄せられる
 *
 * 出現の強さは A帯（バイオーム仕様 6節：現行のおよそ2.5倍）。
 */

import type { EcoSpeciesId } from './ecologyAndIndustries';
import type { BandId } from './biomes';

export type ThreatKind =
  | 'salt_eel'
  | 'memory_jelly'
  | 'twobreath_crab'
  | 'mist_wolf'
  | 'scissor_shark'
  | 'rock_devourer'
  | 'abyss_wyrm';

/** 個体として野にいて、②の台帳を食べる捕食者（③） */
export type PredatorKind = 'salt_eel' | 'mist_wolf' | 'scissor_shark';
/** 特異点獣（④） */
export type ApexKind = 'rock_devourer' | 'abyss_wyrm';

export interface ThreatDefinition {
  label: string;
  /** 食物連鎖の段階（0 は認知の逆流連鎖） */
  trophic: 0 | 2 | 3 | 4;
  /** 群れの大きさ [最小, 最大] */
  pack: [number, number];
  hp: number;
  /** 1ティックの移動 */
  speed: number;
  /** 近くの人間を感知する距離 */
  sense: number;
  /** 1ティックに与える傷（接触時） */
  damage: number;
  /** この量だけ満たされたら帰る */
  satiety: number;
  /** 現れる場所の地形の段の範囲（models/Geography。以前の y の範囲と同じ値） */
  spawnLevel: [number, number];
  /** 入ってこられる地形の段の範囲（棲み家の帯域から、獲物のいる帯域まで。以前の y の範囲と同じ値） */
  rangeLevel: [number, number];
  /** 現れる基準確率（MacroTick ごと、動機1のとき） */
  spawnChance: number;
  /** 仕留めたときに得られる肉 */
  meat: number;
  /** 死骸の大きさ（人間 1.0 基準。分解者層へ） */
  body: number;
}

export const THREAT_DEFINITIONS: Record<ThreatKind, ThreatDefinition> = {
  salt_eel: {
    label: '塩食いウツボ', trophic: 3, pack: [1, 1], hp: 30, speed: 0.007, sense: 0.14, damage: 4.0, satiety: 40,
    spawnLevel: [0.74, 0.8], rangeLevel: [0.58, 0.82], spawnChance: 0.12, meat: 3, body: 1.5,
  },
  memory_jelly: {
    label: '記憶クラゲ', trophic: 0, pack: [4, 8], hp: 5, speed: 0.003, sense: 0.06, damage: 0.6, satiety: 8,
    spawnLevel: [0.72, 0.8], rangeLevel: [0.6, 0.82], spawnChance: 0.09, meat: 0, body: 0.3,
  },
  twobreath_crab: {
    label: '二息ガニ', trophic: 2, pack: [6, 12], hp: 7, speed: 0.0045, sense: 0.08, damage: 0.4, satiety: 0.6,
    spawnLevel: [0.62, 0.68], rangeLevel: [0.44, 0.7], spawnChance: 0.1, meat: 0.5, body: 0.2,
  },
  mist_wolf: {
    label: '霧狼', trophic: 3, pack: [2, 4], hp: 14, speed: 0.006, sense: 0.12, damage: 2.5, satiety: 24,
    spawnLevel: [0.18, 0.26], rangeLevel: [0.14, 0.5], spawnChance: 0.12, meat: 2, body: 0.8,
  },
  scissor_shark: {
    label: '鋏鮫', trophic: 3, pack: [1, 2], hp: 26, speed: 0.0075, sense: 0.14, damage: 3.5, satiety: 36,
    spawnLevel: [0.8, 0.88], rangeLevel: [0.62, 0.92], spawnChance: 0.12, meat: 4, body: 1.6,
  },
  rock_devourer: {
    label: '岩喰いの巨獣', trophic: 4, pack: [1, 1], hp: 240, speed: 0.005, sense: 0.2, damage: 9, satiety: 80,
    spawnLevel: [0.04, 0.1], rangeLevel: [0.03, 0.55], spawnChance: 0.05, meat: 20, body: 6,
  },
  abyss_wyrm: {
    label: '深淵の海竜', trophic: 4, pack: [1, 1], hp: 260, speed: 0.006, sense: 0.2, damage: 10, satiety: 90,
    spawnLevel: [0.9, 0.96], rangeLevel: [0.55, 0.97], spawnChance: 0.05, meat: 24, body: 8,
  },
};

/** ③の捕食者ごとの本来の獲物（②の台帳）と、棲み家の帯域 */
export const PREDATOR_PREY: Record<PredatorKind, readonly EcoSpeciesId[]> = {
  mist_wolf: ['forest_deer', 'white_serow', 'white_serow_high', 'rock_sheep', 'rock_sheep_low', 'salt_goat'],
  salt_eel: ['mirror_sardine', 'glow_minnow'],
  scissor_shark: ['glow_minnow', 'migratory_shoal', 'mirror_sardine'],
};
export const APEX_PREY: Record<ApexKind, readonly EcoSpeciesId[]> = {
  rock_devourer: ['rock_sheep', 'white_serow_high', 'forest_deer', 'white_serow'],
  abyss_wyrm: ['migratory_shoal', 'shellback_turtle', 'mirror_sardine'],
};
export const LAIR_BAND: Record<PredatorKind | ApexKind, BandId> = {
  mist_wolf: 2,
  salt_eel: 5,
  scissor_shark: 6,
  rock_devourer: 1,
  abyss_wyrm: 6,
};
/**
 * 生息域（巣を作れる帯域。docs/threat-society-spec-2026-12-13.md）：霧狼＝霧樹林、塩食いウツボ＝坩堝・珊瑚棚、
 * 鋏鮫＝珊瑚棚・外洋。特異点獣は棲み家の帯域（岩喰いの巨獣＝結晶峰、深淵の海竜＝外洋）
 */
export const HABITAT_BANDS: Record<PredatorKind | ApexKind, readonly BandId[]> = {
  mist_wolf: [2],
  salt_eel: [4, 5],
  scissor_shark: [5, 6],
  rock_devourer: [1],
  abyss_wyrm: [6],
};
/** 傷ついて退く体力の割合（これを下回ると巣・棲み家へ退く。特異点獣は粘る） */
export const RETREAT_HP: Record<ThreatKind, number> = {
  salt_eel: 0.45,
  memory_jelly: 0,
  twobreath_crab: 0.5,
  mist_wolf: 0.5,
  scissor_shark: 0.4,
  rock_devourer: 0.25,
  abyss_wyrm: 0.25,
};

/** 昇格先：山の捕食者は岩喰いの巨獣、海の捕食者は深淵の海竜になる */
export const APEX_OF: Record<PredatorKind, ApexKind> = {
  mist_wolf: 'rock_devourer',
  salt_eel: 'abyss_wyrm',
  scissor_shark: 'abyss_wyrm',
};

export const isPredatorKind = (k: ThreatKind): k is PredatorKind => k === 'salt_eel' || k === 'mist_wolf' || k === 'scissor_shark';
export const isApexKind = (k: ThreatKind): k is ApexKind => k === 'rock_devourer' || k === 'abyss_wyrm';

/** 同時に人里に現れていられる脅威の上限（規模の倍率 scaleCount で連動） */
export const MAX_THREATS = 60;
/** 人間がこの数より少ないとき、出現は DENSITY_BRAKE 倍（捕食者・収奪者は獲物と食料のあるところに集まる） */
export const DENSITY_BRAKE_HUMANS = 5;
export const DENSITY_BRAKE = 0.3;
/** 二息ガニが倉庫で1ティックに抱える量 */
export const CRAB_GRAB_PER_TICK = 0.12;
