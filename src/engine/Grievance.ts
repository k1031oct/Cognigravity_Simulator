/**
 * 不満（性質定義 3）
 *
 * 文明の疲れ・歪みのような全体の値は持たない。社会の衰えや崩れが起きるなら、それは不満を抱えた個人の集まりとして起きる。
 * 不満は一人ひとりに溜まる：
 *  - 期限までに果たせなかった自分の課題（MissionSystem）
 *  - 出した依頼が誰にも引き受けられずに消えた（SocialActivities）
 *  - 解けなかった恨み（裁き）、語られる自分に追いつけない期待（Renown）
 * 不満は W を動かす：社会への帰属（w3）が薄れ、反抗思想（rebellion）に変わる。
 * 不満は時とともに少しずつ薄れ、課題をやり遂げたり、目的の合う人と共同体で不満を解いたりすると軽くなる。
 */

import { isSocialBeing } from '../models/SpeciesSociety';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { clamp } from '../utils/math';

/** 不満の上限 */
export const GRIEVANCE_MAX = 100;
/** 見直しの間隔（ティック） */
const REVIEW_TICKS = 10;
/** 見直しごとに自然に薄れる割合 */
const FADE_PER_REVIEW = 0.015;
/** 不満 100 の人の w3 が見直しごとに動く量 */
const W3_DRIFT = 0.006;
/** 不満 100 の人の反抗思想が見直しごとに増える量（規範に従わない人ほど） */
const REBELLION_PER_REVIEW = 3;

export function addGrievance(a: WorldAgent, amount: number): void {
  a.grievance = clamp(a.grievance + amount, 0, GRIEVANCE_MAX);
}

export function easeGrievance(a: WorldAgent, amount: number): void {
  a.grievance = Math.max(0, a.grievance - amount);
}

/** 毎ティック呼ぶ。人それぞれ自分の見直しの日に、不満が W と反抗思想を動かし、少し薄れる */
export function processGrievance(state: SimulationWorldState): void {
  const phase = state.tick % REVIEW_TICKS;
  for (const a of state.agents) {
    if (!isSocialBeing(a) || a.grievance <= 0 || a.id % REVIEW_TICKS !== phase) continue;
    const g = a.grievance / GRIEVANCE_MAX;
    a.w[2] = clamp(a.w[2] - W3_DRIFT * g, -1, 1);
    a.rebellion = Math.min(100, a.rebellion + REBELLION_PER_REVIEW * g * (1 - a.conformity));
    a.grievance = Math.max(0, a.grievance * (1 - FADE_PER_REVIEW) - 0.05);
  }
}
