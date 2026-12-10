/**
 * 山の民の風化欲求（docs/species-deviation-spec-2026-12-10.md 4章）
 *
 * 山の民は欲求が満たされるたびに、風化欲求が溜まる。成長や達成が、そのまま山へ還る圧力になる。
 *  - 溜まった風化欲求は、潮間帯へ下りる衝動を抑え（NativeImpulses）、満ちると務めや職より稜線へ帰ることを選ばせる（NativeSocialLife）
 *  - 稜線で霧を吸うと、風化欲求はその分だけ霧化へ変わって抜ける（NativeMetabolism）。
 *    抜ける量は霧化の溜まりとしては小さく、風化までの存在期間（寿命の分布）は大きく動かさない
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';

/** 欲求が1回満たされるたびに溜まる風化欲求 */
const WEATHER_GAIN = 1;
/** 1回の霧の吸い込み（1日の食料の割合1あたり）で抜ける風化欲求と、抜けた分が霧化になる倍率 */
const WEATHER_SPEND = 0.15;
const WEATHER_TO_ETHEREAL = 6;
/** これ以上溜まると、務めや職より稜線へ帰ることを選ぶ */
export const WEATHER_PULL = 0.5;

/** 欲求が満たされた（Desires.satisfyDesire から呼ぶ） */
export function gainWeatherUrge(state: SimulationWorldState, a: WorldAgent, amount: number): void {
  if (a.species !== 'highlander' || amount <= 0) return;
  const before = a.weatherUrge;
  a.weatherUrge = Math.min(1.5, a.weatherUrge + WEATHER_GAIN * amount);
  state.speciesTraits.weatherGained += a.weatherUrge - before;
  if (before < WEATHER_PULL && a.weatherUrge >= WEATHER_PULL) state.speciesTraits.weatherPulls++;
}

/** 稜線で霧を吸った（吸った量は1日の食料に対する割合）。風化欲求が霧化に変わって抜ける */
export function spendWeatherUrge(a: WorldAgent, mistShare: number): void {
  if (a.weatherUrge <= 0 || mistShare <= 0) return;
  const spent = Math.min(a.weatherUrge, WEATHER_SPEND * mistShare);
  a.weatherUrge -= spent;
  a.etherealness = Math.min(100, a.etherealness + spent * WEATHER_TO_ETHEREAL);
}
