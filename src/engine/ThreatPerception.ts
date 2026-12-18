/**
 * 社会の者が脅威を知る経路（逃げる・防衛する・狩りに向かうの前段）。
 *
 * 知るのは二つの経路だけ：
 *  - 見えている脅威：既存の脅威の見える距離（INFO_DISTANCES.threatSee）を土台に、既存の視界の定義で見える範囲の内にいる脅威。
 *    既存の視界の定義（engine/space/Sight・data/senses）のうち、脅威にそのまま接続できるのは次の二つだけ：
 *      ・見晴らし（立っている所の vantageAt：尾根なら遠くまで、窪地なら近くまで。目の届く距離の倍率）
 *      ・霧（見る人と対象の間の霧 mistBetween × 本人の種族・母語の目の霧への弱さ senses.eyeFade。晴れていれば 1）
 *    届く距離 ＝ threatSee × 見晴らし × (1 − eyeFade × 霧)。新しい半径・確率・値は置いていない。
 *    ※ 間の地面・建物による遮蔽（Occlusion.shadeOf）には対象の高さ（SEEN_SIZE の tall）が要るが、脅威にはその定義がない。音・振動（senses.earM）も、脅威の立てる音の大きさ（SEEN_SIZE の ear）の定義がない。
 *      この二つは判断へ接続していない（未接続）。測定だけで、人の高さを仮に当てた参考の件数を数える（ThreatPerceptionMeter）
 *    候補の絞り込みは既存の空間の区切り（nearbyAgents）で、脅威から見て近い個体だけを調べる
 *  - 本人の記憶に実際に残っている場所：脅威の目撃・噂・記録（KnownMemory.packet の x,y）。古びていて確信が足りない記憶は使えない。
 *    記憶の場所は記録のままで、脅威が今もそこにいるかは分からない（着いて見えなくても現在位置へ追尾しない）
 * 見えていない脅威（距離内でも霧・見晴らしで見えない脅威を含む）の現在位置・最寄りの脅威は、社会の者の判断には使わない。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { KnownMemory } from '../models/InformationTypes';
import type { Threat } from './ThreatSystem';
import { THREAT_DEFINITIONS, type ThreatKind } from '../data/threats';
import { infoDistance } from '../data/informationChannels';
import { VANTAGE_GAIN } from '../data/terrain';
import { sensesOf } from '../data/senses';
import { clamp } from '../utils/math';
import { mistBetween } from './space/Sight';
import { vantageAt } from './space/Terrain';
import { noteSightPair } from './ThreatPerceptionMeter';
import { nearbyAgents, recalledThreatMemory } from './InformationPropagation';

/** 脅威が見える距離の土台（正規化座標）。既存の定義（目撃が記憶に入る距離）のまま */
export const threatSightRange = (state: SimulationWorldState): number => infoDistance(state.scale, 'threatSee');

/** この個体が、いま t を見て取れる距離（正規化座標）。見晴らしと霧だけが既存の視界の定義から掛かる */
export function threatSightReach(state: SimulationWorldState, a: WorldAgent, t: { x: number; y: number }): number {
  const fog = 1 - sensesOf(a).eyeFade * clamp(mistBetween(state, a, t.x, t.y), 0, 1);
  return threatSightRange(state) * vantageAt(state, a.x, a.y) * fog;
}

/** 候補を探す半径：見晴らしの最大の倍率でも届く範囲（霧は縮めるだけ）。判断の距離ではない */
export const threatSightSearch = (state: SimulationWorldState): number => threatSightRange(state) * (1 + VANTAGE_GAIN);

export interface SeenThreat {
  t: Threat;
  d: number;
}

/**
 * 脅威ごとに、見える範囲にいる社会の者を集める（人 → 見えている脅威の一覧。近い順）。
 * 全個体と全脅威の組は調べない：脅威の位置から nearbyAgents の候補だけを、いまの位置で距離判定する。
 * hidden：距離は threatSee の内なのに、霧・見晴らしで見えなかった組（測定と、その人の反応の分類にだけ使う。判断には使わない）
 */
export function seenThreatsByAgent(
  state: SimulationWorldState, isPrey: (a: WorldAgent) => boolean, hidden?: Set<WorldAgent>
): Map<WorldAgent, SeenThreat[]> {
  const search = threatSightSearch(state);
  const base = threatSightRange(state);
  const out = new Map<WorldAgent, SeenThreat[]>();
  for (const t of state.threats) {
    for (const a of nearbyAgents(state, t.x, t.y, search)) {
      if (!isPrey(a)) continue;
      const dx = a.x - t.x;
      const dy = a.y - t.y;
      if (Math.abs(dx) > search || Math.abs(dy) > search) continue;
      const d = Math.hypot(dx, dy);
      if (d > search) continue;
      const reach = threatSightReach(state, a, t);
      noteSightPair(state, a, t, d, reach, base);
      if (d > reach) {
        if (d <= base && hidden) hidden.add(a);
        continue;
      }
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
