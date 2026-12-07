/**
 * ゲーム時間クロック（ゲーム統合仕様：現実1時間 = ゲーム内1日）
 *
 * 歴史クロックの tick を、ゲーム内の日付・時刻と、その時刻の物理的な潮汐・白霧に変換する。
 * シミュレーションの行動判定には使わない（行動は歴史クロック側の「社会のリズム」で刻む）。
 * ゲーム本体のミクロ層が境界条件として読むための値で、DOM 非依存・乱数なし（決定論的）。
 */

import {
  GAME_HOURS_PER_TICK,
  PHYSICAL_MIST_PEAK_HOUR,
  PHYSICAL_TIDE_PERIOD_HOURS,
} from '../data/worldConstants';

export interface GameTimeClock {
  /** ゲーム内の日付（1始まり） */
  gameDay: number;
  /** ゲーム内の時刻（0 以上 24 未満の時間） */
  gameHour: number;
  /** ゲーム時間の潮位 [0, 1]（半日周潮。0 = 干潮、1 = 満潮） */
  physicalTide: number;
  /** ゲーム時間の白霧の濃さ [0, 1]（明け方に最も濃く、昼過ぎに晴れる） */
  physicalMist: number;
}

/** 世界創世からの経過ゲーム時間（時間） */
export function gameHoursAtTick(tick: number): number {
  return tick * GAME_HOURS_PER_TICK;
}

/** 歴史クロックの tick からゲーム時間クロックを算出する */
export function computeGameTimeClock(tick: number): GameTimeClock {
  const totalHours = gameHoursAtTick(tick);
  const gameDay = Math.floor(totalHours / 24) + 1;
  const gameHour = totalHours % 24;
  const physicalTide = 0.5 - 0.5 * Math.cos((totalHours / PHYSICAL_TIDE_PERIOD_HOURS) * Math.PI * 2);
  // 明け方の放射冷却で濃くなり、日中の気温上昇で晴れる（一日周期）
  const mistPhase = ((gameHour - PHYSICAL_MIST_PEAK_HOUR) / 24) * Math.PI * 2;
  const physicalMist = Math.max(0, Math.cos(mistPhase)) ** 2;
  return { gameDay, gameHour, physicalTide, physicalMist };
}
