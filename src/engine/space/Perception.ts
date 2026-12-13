/**
 * 空間演算と社会の接続：知覚できる変化（docs/3d-preparation-spec-2026-12-13.md「準備すること」5）
 *
 * 空間の状態（霧・風・熱・潮・月の光）は社会の側へ生の数字で渡さず、個体が知覚できる段（晴れ／霞／濃霧／白い闇 など）に直し、
 * 段が変わった時だけ「霧が濃くなった」「潮が満ちてきた」のような変化として個体に残す（AgentSpatial.perceived・signs）。
 * 社会の区画（SocialPackets）は、区画の人が気づいた変化の数だけを下から集める。
 * 気づけるかどうかは体の置かれた所で決まる：屋内（場所の中）では月と潮に気づかず、濃霧の中では月が見えず、
 * 潮は水辺（潮間帯・海）にいる者だけが気づく。乱数は使わない。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import type { WorldAgent } from '../../models/WorldAgent';
import type { EnvClocks } from '../../models/types';
import { PERCEIVED_SIGNS, type PerceivedSign } from '../../models/SpaceTypes';
import { waterDepth } from './Terrain';

/** 段の境目（ちょうど気づける差。物質の側の値で、社会の側には渡さない） */
const MIST_STEPS = [0.2, 0.45, 0.7];
const WIND_STEPS = [0.15, 0.4, 0.7];
const HEAT_STEPS = [-0.4, 0.3];
/** 潮に気づける所：水辺（この y より海側）か、足元が水 */
const SHORE_Y = 0.45;
/** 月：明るい夜・闇夜と感じる光の割合と、夜の時刻 */
const MOON_BRIGHT = 0.8;
const MOON_DARK = 0.15;
/** 覚えておく変化の数 */
const SIGNS_MAX = 8;

const stepOf = (v: number, steps: readonly number[]): number => {
  let i = 0;
  while (i < steps.length && v >= steps[i]) i++;
  return i;
};

const isNightHour = (h: number): boolean => h < 5 || h >= 19;

function note(state: SimulationWorldState, a: WorldAgent, kind: PerceivedSign): void {
  const s = a.spatial;
  s.signs.unshift({ kind, tick: state.tick });
  if (s.signs.length > SIGNS_MAX) s.signs.length = SIGNS_MAX;
  const st = state.space.perception;
  st.noticed[kind]++;
  st.bySpecies[a.species]++;
}

/** 足元の空間の状態を、知覚できる段の変化として個体に入れる（beginSpace が気候を入れた後に呼ぶ） */
export function perceive(state: SimulationWorldState, a: WorldAgent, env: EnvClocks, indoors: boolean): void {
  const s = a.spatial;
  const pv = s.perceived;
  const mist = stepOf(s.mist, MIST_STEPS);
  const wind = stepOf(s.wind, WIND_STEPS);
  const heat = stepOf(s.heat, HEAT_STEPS);
  if (pv.mist >= 0) {
    if (mist > pv.mist) note(state, a, 'mist_thickens');
    else if (mist < pv.mist) note(state, a, 'mist_clears');
    if (wind > pv.wind) note(state, a, 'wind_rises');
    else if (wind < pv.wind) note(state, a, 'wind_falls');
    if (heat < pv.heat) note(state, a, 'cold_comes');
    else if (heat > pv.heat) note(state, a, 'warmth_returns');
  }
  pv.mist = mist;
  pv.wind = wind;
  pv.heat = heat;

  // 潮：水辺の外・屋内では気づかない。満ち・引きの向きが変わった時に気づく
  const trend = state.space.terrain.seaLevel >= pv.seaSeen ? 1 : -1;
  const shore = !indoors && (a.y > SHORE_Y || waterDepth(state, a.x, a.y) > 0);
  if (shore && pv.tide !== 0 && trend !== pv.tide) note(state, a, trend > 0 ? 'tide_rising' : 'tide_falling');
  pv.tide = shore ? trend : 0;
  pv.seaSeen = state.space.terrain.seaLevel;

  // 月：夜に外にいて、濃霧でなければ見える。明るい夜・闇夜に変わった時に気づく
  const visible = !indoors && isNightHour(env.gameHour) && mist < 2;
  if (visible) {
    const light = (1 - Math.cos(env.moonPhase * Math.PI * 2)) / 2;
    const moon = light >= MOON_BRIGHT ? 1 : light <= MOON_DARK ? -1 : 0;
    if (moon !== pv.moon && moon !== 0) note(state, a, moon > 0 ? 'moon_bright' : 'moon_dark');
    pv.moon = moon;
  }
}

/** 区画の人が、この間に気づいた変化の数（社会の区画へ渡す。数字の値ではなく、気づいた件数だけ） */
export function signsSince(a: WorldAgent, since: number, into: Partial<Record<PerceivedSign, number>>): void {
  for (const g of a.spatial.signs) {
    if (g.tick <= since) break;
    into[g.kind] = (into[g.kind] ?? 0) + 1;
  }
}

export const emptySigns = (): Partial<Record<PerceivedSign, number>> => Object.fromEntries(PERCEIVED_SIGNS.map((k) => [k, 0]));
