/**
 * ステータス ⇄ 生活スタイルの双方向フィードバック（v3_5.md 5.3）
 *
 * 市場・酒場・霧浴・抗争に「参加した日」ごとに思考偏差 W と濁りが変わる。
 * 「日」は経済と同じ生活日（FOOD_DAY_TICKS）で、同じ活動の効果は1生活日に1回だけ掛かる。
 */

import type { WorldAgent } from './WorldAgent';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { clamp } from '../utils/math';

export type LifestyleActivity = 'commerce' | 'tavern' | 'mist_bath' | 'conflict';

function shift(agent: WorldAgent, index: number, delta: number): void {
  agent.w[index] = clamp(agent.w[index] + delta, -1, 1);
}

/** 活動の効果を1日分そのまま掛ける */
export function applyLifestyleEffect(agent: WorldAgent, activity: LifestyleActivity): void {
  switch (activity) {
    case 'commerce':
      // 市場採掘・商業の日：Δw3 +0.03, Δw2 +0.02, Δw4 −0.015
      shift(agent, 2, 0.03);
      shift(agent, 1, 0.02);
      shift(agent, 3, -0.015);
      break;
    case 'tavern':
      // 酒場で和音と食事を共有した日：Δw4 +0.03, 濁り −18, W ← 0.94W（無偏差への調律）
      shift(agent, 3, 0.03);
      agent.noise = Math.max(0, agent.noise - 18);
      for (let i = 0; i < 4; i++) agent.w[i] *= 0.94;
      break;
    case 'mist_bath':
      // 山麓で霧浴・砂絵に参加した日：Δw1 +0.04, Δw2 −0.05, Δw3 −0.05, 濁り = 0
      shift(agent, 0, 0.04);
      shift(agent, 1, -0.05);
      shift(agent, 2, -0.05);
      agent.noise = 0;
      break;
    case 'conflict':
      // 抗争・一揆・決闘に参加した日：Δw1 +0.06, Δw4 +0.05, 濁り +15
      shift(agent, 0, 0.06);
      shift(agent, 3, 0.05);
      agent.noise = Math.min(100, agent.noise + 15);
      break;
  }
}

/**
 * その生活日にまだ参加していなければ効果を掛けて true を返す。生活日は本人の生きてきたティック（age）で数える
 * （2026-12-20 その12：世界の tick の一斉の生活日の置き換え。呼ぶ側は、活動を実際に誰かと共にした時だけ呼ぶ。engine/SharedActivity）
 */
export function applyLifestyleDay(agent: WorldAgent, activity: LifestyleActivity): boolean {
  const day = Math.floor(agent.age / FOOD_DAY_TICKS);
  if (agent.lifestyleDays[activity] === day) return false;
  agent.lifestyleDays[activity] = day;
  applyLifestyleEffect(agent, activity);
  return true;
}
