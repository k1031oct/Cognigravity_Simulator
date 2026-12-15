/**
 * 脅威が実際に知覚している社会の者（脅威の側の知覚）。
 *
 * 脅威の感覚は種類ごとの既存の定義 THREAT_DEFINITIONS[kind].sense（「近くの人間を感知する距離」）。社会の側の threatSee（80m）とは別の定義で、流用していない。
 * 候補の絞り込みは既存の空間の区切り（nearbyAgents。区切りがなければ全員）で、距離の判定は今の位置で行う。
 * 感知の内にいない人・蓄え・集まり場は、脅威の判断には使わない（全体の一覧から最寄り・最豊富を選ばない）。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { nearbyAgents } from './InformationPropagation';

/** (x, y) から半径 r（正規化座標）の内にいる獲物（元の配列の順）。距離は今の位置で判定する */
export function preyWithin(state: SimulationWorldState, x: number, y: number, r: number, isPrey: (a: WorldAgent) => boolean): WorldAgent[] {
  const out: WorldAgent[] = [];
  for (const a of nearbyAgents(state, x, y, r)) {
    if (!isPrey(a)) continue;
    if (Math.abs(a.x - x) > r || Math.abs(a.y - y) > r) continue;
    if (Math.hypot(a.x - x, a.y - y) <= r) out.push(a);
  }
  return out;
}

/** 知覚している獲物のうち、いちばん近いもの（半径 radius の内。同じ近さなら配列で先のもの） */
export function nearestWithin(x: number, y: number, list: readonly WorldAgent[], radius: number): WorldAgent | null {
  let best: WorldAgent | null = null;
  let bestD = radius;
  for (const a of list) {
    const d = Math.hypot(a.x - x, a.y - y);
    if (d < bestD) {
      bestD = d;
      best = a;
    }
  }
  return best;
}
