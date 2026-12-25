/**
 * 地面の踏み固め（docs/coupling-fix-plan-2026-12-12.md 4章。DATA_FLOW.md 7章）
 *
 * 誰かが通るたびに、通った所の地面が少し踏み固められ、通らなければ少しずつ元へ戻る。社会の側の街道の記録とは別の、
 * 空間の側の状態で、歩きやすさ（動く重さ・迷いにくさ・道中の体力の費え）はこの値だけで決まる。乱数は使わない。
 */

import { perCalendarBeat } from '../../data/timeScale';
import type { SimulationWorldState } from '../../models/WorldState';
import { GROUND_PER_X, GROUND_PER_Y, groundIndex } from '../../models/SpaceTypes';
import { treadOn } from './Vegetation';

/** 1回通るごとの踏み固め（残りの柔らかさに掛かる）と、1ティックに戻る割合（半分に戻るまで約29日） */
const TREAD = 0.012;
const RECOVERY = perCalendarBeat(0.002);
/** 踏み固まった道と数える度合いと、元に戻ったと数える度合い */
export const HARD_GROUND = 0.5;
export const SOFT_AGAIN = 0.25;
/** 一度にこれより遠くへ動いたら、歩いたのではない */
const LEAP = 0.1;

/** 線分の上の升を順に見る（始まりの升は含めない） */
function eachCell(ax: number, ay: number, bx: number, by: number, f: (cell: number) => void): void {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax) * GROUND_PER_X, Math.abs(by - ay) * GROUND_PER_Y) * 2));
  let last = groundIndex(ax, ay);
  for (let i = 1; i <= steps; i++) {
    const c = groundIndex(ax + ((bx - ax) * i) / steps, ay + ((by - ay) * i) / steps);
    if (c === last) continue;
    last = c;
    f(c);
  }
}

/** 毎ティック：地面が少し戻り、前のティックからの歩みの下が踏み固まる */
export function wearGround(state: SimulationWorldState): void {
  const f = state.space.field;
  const st = state.space.stats;
  const t = f.trodden;
  for (let i = 0; i < t.length; i++) {
    if (t[i] === 0) continue;
    t[i] = t[i] < 1e-4 ? 0 : t[i] * (1 - RECOVERY);
    if (f.hard[i] === 1 && t[i] < SOFT_AGAIN) {
      f.hard[i] = 0;
      st.groundSoftened++;
    }
  }
  for (const a of state.agents) {
    const s = a.spatial;
    if (s.sensed && Math.hypot(a.x - s.lastX, a.y - s.lastY) < LEAP) {
      eachCell(s.lastX, s.lastY, a.x, a.y, (c) => {
        t[c] += TREAD * (1 - t[c]);
        st.treads++;
        treadOn(state, c);
        if (f.hard[c] === 0 && t[c] >= HARD_GROUND) {
          f.hard[c] = 1;
          st.groundHardened++;
        }
      });
    }
    s.lastX = a.x;
    s.lastY = a.y;
  }
}

/** 道のりの踏み固まり具合（0〜1 の平均） */
export function troddenAlong(state: SimulationWorldState, ax: number, ay: number, bx: number, by: number): number {
  const t = state.space.field.trodden;
  let sum = t[groundIndex(ax, ay)];
  let n = 1;
  eachCell(ax, ay, bx, by, (c) => {
    sum += t[c];
    n++;
  });
  return sum / n;
}
