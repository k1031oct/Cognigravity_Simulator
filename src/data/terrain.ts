/**
 * 地形の高さと海の深さ（docs/terrain-height-spec-2026-12-12.md。DATA_FLOW.md 7章）
 *
 * 高さは平均の海面を 0 とするメートル（海の底は負）。北ほど高い基本勾配（地形の段 0 山頂〜1 外洋ごとの高さ）に、
 * 大域のうねりと川の谷（models/Geography。シードで決まる）を入れ、尾根と窪地（粗い層の hollow）の起伏を重ねる。物質の側の値なので固定してよい。
 */

import type { Species } from '../models/types';
import { clamp } from '../utils/math';

/**
 * 地形の段（level。0 山頂〜1 外洋）ごとの高さ（m）と、尾根から窪地までの起伏の幅（m）。間は直線でつなぐ
 * 結晶峰・古岩帯 → 霧樹林・渓谷帯（0.14〜）→ 沖積平野・境界草原（0.28〜）→ 潮汐の坩堝（0.5〜）→ 珊瑚棚・発光藻場（0.68〜）→ 深淵海溝・外洋（0.84〜）
 */
const PROFILE: readonly { level: number; height: number; relief: number }[] = [
  { level: 0, height: 700, relief: 160 },
  { level: 0.14, height: 420, relief: 180 },
  { level: 0.28, height: 110, relief: 90 },
  { level: 0.36, height: 45, relief: 20 },
  { level: 0.5, height: 8, relief: 6 },
  { level: 0.57, height: 4, relief: 2 },
  { level: 0.68, height: 0.8, relief: 1.5 },
  { level: 0.74, height: -4, relief: 2 },
  { level: 0.84, height: -25, relief: 12 },
  { level: 0.9, height: -150, relief: 80 },
  { level: 1, height: -600, relief: 150 },
];

/** 段の高さの表（models/Geography が標高から段へ戻すのに読む） */
export const PROFILE_LEVELS: readonly { level: number; height: number }[] = PROFILE;

/** 地形の段 level での高さ（m）。hollow は 0 尾根〜1 窪地 */
export function profileHeight(level: number, hollow: number): number {
  let i = 1;
  while (i < PROFILE.length - 1 && level > PROFILE[i].level) i++;
  const a = PROFILE[i - 1];
  const b = PROFILE[i];
  const k = clamp((level - a.level) / (b.level - a.level), 0, 1);
  return a.height + (b.height - a.height) * k + (0.5 - hollow) * (a.relief + (b.relief - a.relief) * k);
}

/** 潮の満ち引きの幅（平均の海面から上下に何m） */
const TIDE_HALF_RANGE_M = 4;

/** 潮律（0 干潮〜1 満潮）での海面の高さ（m） */
export const seaLevelOf = (tideLevel: number): number => (tideLevel * 2 - 1) * TIDE_HALF_RANGE_M;

/** 体が水に浸かったとみなす深さ・足が着かず泳ぐ深さ・深い海の水の重さになる深さ（m） */
export const IMMERSED_M = 1;
export const SWIM_M = 1.5;
export const DEEP_WATER_M = 20;

/** 登りで歩みが重くなる度合い（勾配1あたり）。下りはどの種族もわずかに軽くなる */
export const CLIMB_WEIGHT: Record<Species, number> = { human: 2, abyssal: 2.8, highlander: 0.6 };
export const DESCENT_RELIEF = 0.4;
/** 勾配の上限と、下りで軽くなる上限 */
export const GRADE_MAX = 0.6;
export const DESCENT_MAX = 0.12;
/** 登り・下りと数える勾配（外から数えるため） */
export const GRADE_MARK = 0.05;
/** 道中の費え：登り1mは平らな道の8m、下り1mは平らな道の2mぶん軽い */
export const CLIMB_AS_M = 8;
export const DESCENT_AS_M = 2;

/** 見晴らし：まわり（VANTAGE_RING_M）の平均との高さの差が VANTAGE_FULL_M で、目の届く距離の倍率が上限になる */
export const VANTAGE_RING_M = 500;
export const VANTAGE_FULL_M = 40;
export const VANTAGE_GAIN = 0.6;
export const VANTAGE_MIN = 0.6;
/** 見晴らしのよい所・悪い所と数える倍率（外から数えるため） */
export const HIGH_VANTAGE = 1.1;
export const LOW_VANTAGE = 0.9;
