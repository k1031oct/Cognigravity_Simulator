/**
 * 場所ごとの霧・風・熱の読み取り口（DATA_FLOW.md 7章）
 *
 * これまで世界一律だった霧律・風を、足元の値に置き換えるための入口。場がまだ進んでいない
 * （生まれたばかりの個体・場面だけを作った検証）なら、世界の時計の値をそのまま返す。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import type { WorldAgent } from '../../models/WorldAgent';
import type { EnvClocks } from '../../models/types';
import { coarseIndex } from '../../models/SpaceTypes';
import { dayOfYearAt } from '../../models/SkyClock';
import { seasonC, temperatureAt, weatherGroundFor, windSpeedAt } from './CoarseField';

export const mistOf = (a: WorldAgent, env: Pick<EnvClocks, 'mistLevel'>): number => (a.spatial.sensed ? a.spatial.mist : env.mistLevel);
export const windOf = (a: WorldAgent, env: Pick<EnvClocks, 'windLevel'>): number => (a.spatial.sensed ? a.spatial.wind : env.windLevel);

/** 冷え（0〜。夜の寒さ1回分を 1 とする）：温まった空気では減り、風に当たると増える */
export function chillOf(a: WorldAgent, env: Pick<EnvClocks, 'sunAltitude'>): number {
  if (!a.spatial.sensed) return env.sunAltitude <= 0 ? 1 : 0;
  return Math.max(0, (1 - a.spatial.heat) / 2 + 0.6 * Math.max(0, a.spatial.wind - 0.25));
}

/** 本人の足元の気温（°C）と、そのうち季節・地熱によるずれ（°C。昼夜と標高の分は chillOf・曝露の高さの項が既に持つ） */
export function airOf(state: SimulationWorldState, a: WorldAgent): { c: number; shift: number } {
  const i = coarseIndex(a.x, a.y);
  const doy = dayOfYearAt(state.calendarSec);
  const g = weatherGroundFor(state.worldSeed);
  return { c: temperatureAt(state.worldSeed, i, a.spatial.heat, doy), shift: seasonC(doy, g.water[i]) + g.geoC[i] };
}

export function placeClimate(state: SimulationWorldState, x: number, y: number, env: Pick<EnvClocks, 'mistLevel' | 'windLevel'>): { mist: number; wind: number } {
  if (!state.space.running) return { mist: env.mistLevel, wind: env.windLevel };
  const i = coarseIndex(x, y);
  return { mist: state.space.field.mist[i], wind: windSpeedAt(state.space.field, i) };
}
