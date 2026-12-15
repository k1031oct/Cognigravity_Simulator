/**
 * 測定のみ：脅威への反応（ThreatSystem.processThreats の、通常移動の外で座標を直接動かす一歩）の変位を、対象別に数える。
 * 判断・移動へは戻さない。反応した個体だけを数える（全個体の走査はしない）。
 * 向かう・逃げる先は、見えている脅威、または記憶に残る場所（nearest にその座標を渡す。基準の差は action／basis で分ける）。対象は WorldAgent の状態から：人間（働けない子／働ける力ありの独り立ち前の子／独り立ちした大人）・山の民・海の民
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { bumpFamily } from './FamilyMeter';

export type ThreatStep = '逃げる一歩' | '向かう一歩';

export function threatGroup(a: WorldAgent): string {
  if (a.species === 'highlander') return '山の民';
  if (a.species === 'abyssal') return '海の民';
  return a.tooYoungToWork ? '人間・働けない子' : a.independent ? '人間・独り立ちした大人' : '人間・働ける力ありの独り立ち前の子';
}

/**
 * 一歩を動かした後に呼ぶ。from＝動かす前の座標、nearest＝反応した脅威、step＝既存の歩幅、radius＝その反応半径
 */
export function noteThreatShift(
  state: SimulationWorldState, a: WorldAgent, kind: ThreatStep, step: number, from: { x: number; y: number }, nearest: { x: number; y: number }, radius: number,
  action: string, basis: string
): void {
  const m = state.scale.sizeM;
  const g = `脅威:${threatGroup(a)}:${kind}`;
  const actual = Math.hypot(a.x - from.x, a.y - from.y);
  const before = Math.hypot(nearest.x - from.x, nearest.y - from.y);
  const after = Math.hypot(nearest.x - a.x, nearest.y - a.y);
  const c = state.familyMeter.counts;
  bumpFamily(state, `${g}:Tick`);
  bumpFamily(state, `${g}:歩幅の計（m）`, step * m);
  bumpFamily(state, `${g}:実際の変位の計（m）`, actual * m);
  c[`${g}:実際の変位の最大（m）`] = Math.max(c[`${g}:実際の変位の最大（m）`] ?? 0, actual * m);
  const ratio = step > 0 ? actual / step : 0;
  bumpFamily(state, `${g}:変位の分布:${ratio <= 1.0001 ? '歩幅以下' : ratio <= 2 ? '歩幅の2倍まで' : ratio <= 5 ? '歩幅の5倍まで' : '歩幅の5倍超'}`);
  if (ratio > 1.0001) {
    bumpFamily(state, `${g}:歩幅を越えたTick`);
    bumpFamily(state, `${g}:歩幅を越えた超過距離の計（m）`, (actual - step) * m);
  }
  bumpFamily(state, `${g}:逃走前の高さ:${from.y >= 0.3 && from.y <= 0.7 ? '帯内（0.3〜0.7）' : '帯外'}`);
  bumpFamily(state, `${g}:反応半径:${radius}`);
  bumpFamily(state, `${g}:行動:${action}`);
  bumpFamily(state, `${g}:根拠:${basis}`);
  bumpFamily(state, `${g}:脅威までの距離の計（m）`, before * m);
  c[`${g}:脅威までの距離の最大（m）`] = Math.max(c[`${g}:脅威までの距離の最大（m）`] ?? 0, before * m);
  bumpFamily(state, `${g}:脅威との距離が${kind === '逃げる一歩' ? (after > before ? '開いた' : '開かなかった') : (after < before ? '縮まった' : '縮まらなかった')}Tick`);
  bumpFamily(state, `${g}:通常移動の外の直接座標ステップ（Tick）`);
}
