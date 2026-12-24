/**
 * 海・山の民の衝動と限界（乱数ではなく個体と世界の状態から決まる）
 *  - 越境の衝動：好奇心に応じて潮の変わり目ごとに溜まり、満ちると越境に出る
 *  - 帰還の限界：故郷までの距離を残りの体力で帰りきれなければ残留する
 *  - 前線の混み具合：戦乱期の消耗の強さ
 */

import type { SimulationWorldState } from './WorldState';
import type { WorldAgent } from './WorldAgent';
import { EXCURSION_URGE_BASE, EXCURSION_URGE_CURIOSITY, RETURN_REACH } from '../data/worldConstants';
import { nearestAtLevel } from './Geography';

/** 空腹が越境の衝動を強める倍率（食料値0で 1+これ） */
const HUNGER_EXCURSION = 2;
/** 風化欲求が満ちた山の民の越境の衝動の抑え（1 で衝動が 1−これ倍） */
const WEATHER_EXCURSION_DAMP = 0.75;

/** 潮の変わり目ごとに越境の衝動を溜め、満ちた時に越境へ出る */
export function feelsExcursionUrge(agent: WorldAgent, ready = true): boolean {
  // 空腹は越境の圧力になる（山の民は潮珀を吸いに下り、海の民は海が枯れると陸側へ寄る。食性と食料事情）。
  // 風化欲求の溜まった山の民は、潮間帯から距離を置く（WeatheringDesire）
  const hunger = agent.genesis === 'climbed' ? Math.max(0, (50 - agent.satiety) / 50) : 0;
  const weather = agent.species === 'highlander' ? 1 - WEATHER_EXCURSION_DAMP * Math.min(1, agent.weatherUrge) : 1;
  agent.excursionUrge += (EXCURSION_URGE_BASE + agent.curiosity * EXCURSION_URGE_CURIOSITY) * (1 + HUNGER_EXCURSION * hunger) * weather;
  if (agent.excursionUrge < 1) return false;
  // 身体が出られない間（呼び出し側が ready=false）は出ず、満ちた衝動は捨てずに持ち越す
  if (!ready) return false;
  agent.excursionUrge -= 1;
  return true;
}

/** 潮が変わった時、故郷までの距離を残りの体力で帰りきれるか */
export function canReturnHome(agent: WorldAgent, state: SimulationWorldState): boolean {
  // 故郷は本人の今いる所から四方で最も近い、故郷の段の所
  const home = nearestAtLevel(agent.x, agent.y, agent.species === 'highlander' ? 0.15 : 0.88);
  const strain = Math.hypot(agent.x - home.x, agent.y - home.y) / Math.max(0.05, agent.energy / 100);
  return strain <= RETURN_REACH * (1 - state.returnFailBoost);
}
