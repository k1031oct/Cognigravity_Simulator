/**
 * 目に入る潮珀の鉱脈（2026-12-20 その12 で HumanBehavior から移した。定義は以前と同じ：見える距離 deedSee の3倍まで。干潟は見通しがよい）。
 * 人間の採掘と、人型を成したばかりの山の民が触れに行く結節の両方で使う。世界の鉱脈の一覧のうち、本人の目に入るものだけを返す。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { infoDistance } from '../data/informationChannels';

/** 自分の目に入る鉱脈（見える距離の3倍まで）。近い順 */
export function veinsInSight(state: SimulationWorldState, a: WorldAgent): SimulationWorldState['shiohakuNodes'] {
  const r = infoDistance(state.scale, 'deedSee') * 3;
  return state.shiohakuNodes
    .filter((n) => Math.hypot(n.x - a.x, n.y - a.y) <= r)
    .sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y));
}
