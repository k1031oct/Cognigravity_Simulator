/**
 * 暦から導く空（太陽・月・季節）。すべて創世からの暦秒だけの関数で、状態も乱数も持たない。
 *
 * 創世は 1月1日 0時（通日 0）。1年は 365日で、うるう年は置かない。
 * 太陽高度は、これまで描画だけが持っていた式 70·cos−10（南中60°固定）に、夏至・冬至で ±25° の季節の揺れを足したもの。
 * 南中高度は夏至 85°・冬至 35°、昼の長さは約 13.6〜8.0 時間になる。
 */

import { DAYS_PER_YEAR, SECONDS_PER_DAY } from '../data/timeScale';

/** 月齢の1巡（日） */
export const MOON_CYCLE_DAYS = 29.53;
/** 創世の時の月齢（変換前の Tick 0 の月齢と同じ：上弦） */
const MOON_PHASE_AT_GENESIS = 0.25;
/** 夏至の通日（1月1日 = 0） */
export const SUMMER_SOLSTICE_DOY = 171;
const SUN_SWING = 70;
const SUN_OFFSET = -10;
const SUN_SEASON = 25;

export type Season = '春' | '夏' | '秋' | '冬';

/** 通日（1月1日 = 0。端数は時刻） */
export const dayOfYearAt = (calendarSec: number): number => (calendarSec / SECONDS_PER_DAY) % DAYS_PER_YEAR;
export const hourAt = (calendarSec: number): number => ((calendarSec % SECONDS_PER_DAY) / SECONDS_PER_DAY) * 24;

/** 季節（日本の四半期：3〜5月 春、6〜8月 夏、9〜11月 秋、12〜2月 冬） */
export function seasonAt(calendarSec: number): Season {
  const d = Math.floor(dayOfYearAt(calendarSec));
  if (d < 59 || d > 333) return '冬';
  if (d <= 150) return '春';
  if (d <= 242) return '夏';
  return '秋';
}

/** 通日と時刻の太陽高度（度）。通日はその日の初めの値で読む（1日の中では季節を動かさない） */
export function sunAltitudeOn(doy: number, hour: number): number {
  const season = SUN_SEASON * Math.cos(((doy - SUMMER_SOLSTICE_DOY) / DAYS_PER_YEAR) * Math.PI * 2);
  return SUN_SWING * Math.cos(((hour - 12) / 24) * Math.PI * 2) + SUN_OFFSET + season;
}
export const sunAltitudeAt = (calendarSec: number): number => sunAltitudeOn(Math.floor(dayOfYearAt(calendarSec)), hourAt(calendarSec));

/** 月齢 [0, 1)。0 = 新月、0.25 = 上弦、0.5 = 満月 */
export const moonPhaseAt = (calendarSec: number): number => (calendarSec / SECONDS_PER_DAY / MOON_CYCLE_DAYS + MOON_PHASE_AT_GENESIS) % 1;

/** 潮の振幅の倍率：新月・満月で 1、上弦・下弦で neap */
export const tideAmplitudeOf = (moonPhase: number, neap: number): number => neap + (1 - neap) * Math.abs(Math.cos(moonPhase * Math.PI * 2));
