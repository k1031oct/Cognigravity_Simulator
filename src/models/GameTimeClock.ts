/**
 * 暦の時計（data/timeScale）
 *
 * 創世からの暦秒を、日付・時刻と、その時刻の物理的な潮汐・白霧に変換する。
 * シミュレーションの行動判定には使わない（行動は「社会のリズム」で刻む）。
 * ゲーム本体のミクロ層が境界条件として読むための値で、DOM 非依存・乱数なし（決定論的）。
 */

import {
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

/** 創世からの暦秒から日付・時刻を算出する */
export function computeGameTimeClock(calendarSec: number): GameTimeClock {
  const totalHours = calendarSec / 3600;
  const gameDay = Math.floor(totalHours / 24) + 1;
  const gameHour = totalHours % 24;
  const physicalTide = 0.5 - 0.5 * Math.cos((totalHours / PHYSICAL_TIDE_PERIOD_HOURS) * Math.PI * 2);
  // 明け方の放射冷却で濃くなり、日中の気温上昇で晴れる（一日周期）
  const mistPhase = ((gameHour - PHYSICAL_MIST_PEAK_HOUR) / 24) * Math.PI * 2;
  const physicalMist = Math.max(0, Math.cos(mistPhase)) ** 2;
  return { gameDay, gameHour, physicalTide, physicalMist };
}
