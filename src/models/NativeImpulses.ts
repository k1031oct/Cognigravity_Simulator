/**
 * 海・山の民の衝動と限界（乱数ではなく個体と世界の状態から決まる）
 *  - 越境の衝動：好奇心に応じて潮の変わり目ごとに溜まり、満ちると越境に出る
 *  - 帰還の限界：故郷までの距離を残りの体力で帰りきれなければ残留する
 *  - 前線の混み具合：戦乱期の消耗の強さ
 */

import type { SimulationWorldState } from './WorldState';
import type { WorldAgent } from './WorldAgent';
import { EXCURSION_URGE_BASE, EXCURSION_URGE_CURIOSITY, RETURN_REACH } from '../data/worldConstants';

/** 潮の変わり目ごとに越境の衝動を溜め、満ちた時に越境へ出る */
export function feelsExcursionUrge(agent: WorldAgent): boolean {
  agent.excursionUrge += EXCURSION_URGE_BASE + agent.curiosity * EXCURSION_URGE_CURIOSITY;
  if (agent.excursionUrge < 1) return false;
  agent.excursionUrge -= 1;
  return true;
}

/** 潮が変わった時、故郷までの距離を残りの体力で帰りきれるか */
export function canReturnHome(agent: WorldAgent, state: SimulationWorldState): boolean {
  const homeY = agent.species === 'highlander' ? 0.15 : 0.88;
  const strain = Math.abs(agent.y - homeY) / Math.max(0.05, agent.energy / 100);
  return strain <= RETURN_REACH * (1 - state.returnFailBoost);
}
