/**
 * 社会の者が脅威を知る経路（逃げる・防衛する・狩りに向かうの前段）。
 *
 * 知るのは二つの経路だけ：
 *  - 見えている脅威：既存の脅威の見える距離（INFO_DISTANCES.threatSee。InformationSituations.perceiveThreats が目撃を記憶へ入れる距離と同じ定義）の内にいる脅威。
 *    候補の絞り込みは既存の空間の区切り（nearbyAgents）で、脅威から見て近い個体だけを調べる。新しい半径・確率は置いていない
 *  - 本人の記憶に実際に残っている場所：脅威の目撃・噂・記録（KnownMemory.packet の x,y）。古びていて確信が足りない記憶は使えない。
 *    記憶の場所は記録のままで、脅威が今もそこにいるかは分からない（着いて見えなくても現在位置へ追尾しない）
 * 見えていない脅威の現在位置・最寄りの脅威は、社会の者の判断には使わない。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { KnownMemory } from '../models/InformationTypes';
import type { Threat } from './ThreatSystem';
import { THREAT_DEFINITIONS, type ThreatKind } from '../data/threats';
import { infoDistance } from '../data/informationChannels';
import { nearbyAgents, recalledThreatMemory } from './InformationPropagation';

/** 脅威が見える距離（正規化座標）。既存の定義（目撃が記憶に入る距離）のまま */
export const threatSightRange = (state: SimulationWorldState): number => infoDistance(state.scale, 'threatSee');

export interface SeenThreat {
  t: Threat;
  d: number;
}

/**
 * 脅威ごとに、見える範囲にいる社会の者を集める（人 → 見えている脅威の一覧。近い順）。
 * 全個体と全脅威の組は調べない：脅威の位置から nearbyAgents の候補だけを、いまの位置で距離判定する
 */
export function seenThreatsByAgent(state: SimulationWorldState, isPrey: (a: WorldAgent) => boolean): Map<WorldAgent, SeenThreat[]> {
  const see = threatSightRange(state);
  const out = new Map<WorldAgent, SeenThreat[]>();
  for (const t of state.threats) {
    for (const a of nearbyAgents(state, t.x, t.y, see)) {
      if (!isPrey(a)) continue;
      const dx = a.x - t.x;
      const dy = a.y - t.y;
      if (Math.abs(dx) > see || Math.abs(dy) > see) continue;
      const d = Math.hypot(dx, dy);
      if (d > see) continue;
      const list = out.get(a);
      if (list) list.push({ t, d });
      else out.set(a, [{ t, d }]);
    }
  }
  for (const list of out.values()) list.sort((p, q) => p.d - q.d || p.t.id - q.t.id);
  return out;
}

/** 記憶に残っている脅威の場所（記録された座標・何だったか・いつ・どう知ったか） */
export interface RecalledThreat {
  x: number;
  y: number;
  /** 記録された種類（欠けて読めなければ null） */
  kind: ThreatKind | null;
  m: KnownMemory;
}

export function recalledThreat(state: SimulationWorldState, a: WorldAgent): RecalledThreat | null {
  const m = recalledThreatMemory(state, a);
  if (!m) return null;
  const detail = m.packet.detail;
  const kind = Object.prototype.hasOwnProperty.call(THREAT_DEFINITIONS, detail) ? (detail as ThreatKind) : null;
  return { x: m.packet.x, y: m.packet.y, kind, m };
}
