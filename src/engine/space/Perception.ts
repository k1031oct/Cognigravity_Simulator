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
import { seaRises, waterDepth } from './Terrain';
import { coverNear, coverOf } from './Vegetation';
import { levelOf } from '../../models/Geography';

/** 段の境目（ちょうど気づける差。物質の側の値で、社会の側には渡さない） */
const MIST_STEPS = [0.2, 0.45, 0.7];
const WIND_STEPS = [0.15, 0.4, 0.7];
const HEAT_STEPS = [-0.4, 0.3];
/** 植生の被覆の段：まばら／ふつう／豊か／茂り（食べて体が休まる線 0.35 と、土壌の上限の並び〔平野 0.65・森林 0.95〕） */
const GREEN_STEPS = [0.35, 0.65, 0.95];
/** 潮に気づける所：水辺（この y より海側）か、足元が水 */
const SHORE_LEVEL = 0.45;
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

const isDark = (sunAltitude: number): boolean => sunAltitude <= -6;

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
  // 植生：今いる升と、近くの升のいちばん豊かな所（洞窟の中では 0）。霧と同じく段だけを持つ。行き先の判断には配線していない
  pv.green = stepOf(coverOf(state, a), GREEN_STEPS);
  pv.greenNear = stepOf(coverNear(state, a), GREEN_STEPS);

  // 潮：水辺の外・屋内では気づかない。その場所の海面の満ち・引きの向きが変わった時に気づく（内海・湾では外洋より遅れる）
  const trend = seaRises(state, a.x, a.y) ? 1 : -1;
  const shore = !indoors && (levelOf(a) > SHORE_LEVEL || waterDepth(state, a.x, a.y) > 0);
  if (shore && pv.tide !== 0 && trend !== pv.tide) note(state, a, trend > 0 ? 'tide_rising' : 'tide_falling');
  pv.tide = shore ? trend : 0;
  pv.seaSeen = state.space.terrain.seaLevel;

  // 月：夜に外にいて、濃霧でなければ見える。明るい夜・闇夜に変わった時に気づく
  const visible = !indoors && isDark(env.sunAltitude) && mist < 2;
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

/* ─────────────── 社会の判断が読む「感じた空間」（docs/3d-implementation-spec-2026-12-13.md） ─────────────── */

/**
 * 社会の側の判断（どこへ行くか・何を対策と考えるか）は、空間の生の数字を読まず、個体が知覚した段だけを読む。
 * 段ごとの代表の値（その段の真ん中あたり）を返すので、これまでの閾値の判断はそのまま段の判断になる。
 * 体への作用（霧の毒・冷え・声の減衰・歩みの重さ）は物質の側なので、これまでどおり足元の値を使う。
 */
const MIST_FELT = [0.1, 0.33, 0.58, 0.85];
/** 潮の段：引き切り・引き・満ち・満ち切り（潮の時刻は暮らしの中で誰もが知っているので、水辺にいなくても段では分かる） */
const TIDE_STEPS = [0.25, 0.5, 0.75];
const TIDE_FELT = [0.12, 0.38, 0.62, 0.88];

/** 感じている霧の濃さ（段の代表の値）。まだ足元を知覚していなければ、世界の霧律を段に丸めて使う */
export function feltMist(a: WorldAgent, env: Pick<EnvClocks, 'mistLevel'>): number {
  const pv = a.spatial.perceived;
  return MIST_FELT[pv.mist >= 0 ? pv.mist : stepOf(env.mistLevel, MIST_STEPS)];
}

/** 感じている潮の段の代表の値 */
export function feltTide(env: Pick<EnvClocks, 'tideLevel'>): number {
  return TIDE_FELT[stepOf(env.tideLevel, TIDE_STEPS)];
}

/** 判断に使ってよい空間（感じた段だけ。生の数字は入れない） */
export function feltClimate(a: WorldAgent, env: Pick<EnvClocks, 'mistLevel' | 'tideLevel'>): { mist: number; tide: number } {
  return { mist: feltMist(a, env), tide: feltTide(env) };
}
