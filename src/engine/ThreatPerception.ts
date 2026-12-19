/**
 * 社会の者が脅威を知る経路（逃げる・防衛する・狩りに向かうの前段）。
 *
 * 知るのは二つの経路だけ：
 *  - 知覚している脅威：既存の視界の定義（engine/space/Sight.sightReach と同じ組み立て）で、目か耳の届く範囲の内にいる脅威。
 *      ・目：既存の脅威の見える距離（INFO_DISTANCES.threatSee）× 見晴らし（vantageAt）×（1 − 種族・母語の eyeFade × 霧 mistBetween）
 *      ・遮蔽：間の地面・建物が、脅威のてっぺん（data/threatSenses の tall）までの見通し線を越えれば、目では見えない（space/Occlusion.shadeOf）
 *      ・耳（音・振動）：本人の耳 senses.earM × 脅威の立てる音（data/threatSenses の ear）×（1 − earFade × 霧）。音は遮られない
 *        （海の民は耳が遠くまで届くので、音・振動で知る。人間・山の民の耳は短い）
 *    届く距離 ＝ 遮られていれば耳だけ、遮られていなければ目と耳の遠いほう（sightReach と同じ）。新しい半径・確率・減衰は置いていない。
 *    候補の絞り込みは既存の空間の区切り（nearbyAgents）で、脅威から見て近い個体だけを調べる
 *  - 本人の記憶に実際に残っている場所：脅威の目撃・噂・記録（KnownMemory.packet の x,y）。古びていて確信が足りない記憶は使えない。
 *    記憶の場所は記録のままで、脅威が今もそこにいるかは分からない（着いて見えなくても現在位置へ追尾しない）
 * 知覚していない脅威（距離内でも霧・見晴らし・遮蔽で見えず、音も届かない脅威を含む）の現在位置・最寄りの脅威は、社会の者の判断には使わない。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { KnownMemory } from '../models/InformationTypes';
import type { Threat } from './ThreatSystem';
import { THREAT_DEFINITIONS, type ThreatKind } from '../data/threats';
import { infoDistance } from '../data/informationChannels';
import { VANTAGE_GAIN } from '../data/terrain';
import { MAX_EAR_M, sensesOf } from '../data/senses';
import { MAX_THREAT_EAR, THREAT_SENSE_SIZE } from '../data/threatSenses';
import { metersToNorm } from '../data/worldScale';
import type { ShadeCause } from '../models/OcclusionTypes';
import { shadeOf } from './space/Occlusion';
import { clamp } from '../utils/math';
import { mistBetween } from './space/Sight';
import { vantageAt } from './space/Terrain';
import { noteSightPair } from './ThreatPerceptionMeter';
import { nearbyAgents, recalledThreatMemory } from './InformationPropagation';

/** 脅威が見える距離の土台（正規化座標）。既存の定義（目撃が記憶に入る距離）のまま */
export const threatSightRange = (state: SimulationWorldState): number => infoDistance(state.scale, 'threatSee');

/** この個体が、目で t を見て取れる距離（正規化座標）。見晴らしと霧（遮蔽は別に threatSense で見る） */
export function threatEyeReach(state: SimulationWorldState, a: WorldAgent, t: { x: number; y: number }): number {
  const fog = 1 - sensesOf(a).eyeFade * clamp(mistBetween(state, a, t.x, t.y), 0, 1);
  return threatSightRange(state) * vantageAt(state, a.x, a.y) * fog;
}

/** この個体が、t の立てる音・振動で t を知れる距離（正規化座標）。既存の耳の定義 earM × 脅威の音 ×（1 − earFade × 霧） */
export function threatEarReach(state: SimulationWorldState, a: WorldAgent, t: { x: number; y: number; kind: ThreatKind }): number {
  const s = sensesOf(a);
  const mist = clamp(mistBetween(state, a, t.x, t.y), 0, 1);
  return metersToNorm(state.scale, s.earM * THREAT_SENSE_SIZE[t.kind].ear) * (1 - s.earFade * mist);
}

export interface ThreatSense {
  /** 知覚できたか、どの経路で（目／音・振動）。null は知覚できない */
  by: 'eye' | 'ear' | null;
  eye: number;
  ear: number;
  /** 目の届く距離の内で、見通し線を遮ったもの（目の届く外なら調べないので null） */
  shade: ShadeCause | null;
}

/** 距離 d にいる t を、a がいま知覚できるか（sightReach と同じ組み立て：遮られていれば耳だけ、遮られていなければ目と耳） */
export function threatSense(state: SimulationWorldState, a: WorldAgent, t: { x: number; y: number; kind: ThreatKind }, d: number): ThreatSense {
  const eye = threatEyeReach(state, a, t);
  const ear = threatEarReach(state, a, t);
  const shade = d <= eye ? shadeOf(state, a, t.x, t.y, THREAT_SENSE_SIZE[t.kind].tall) : null;
  const by = d <= eye && !shade ? 'eye' : d <= ear ? 'ear' : null;
  return { by, eye, ear, shade };
}

/** この個体が、いま t を知覚できる距離（正規化座標）。遮られていれば耳だけ、遮られていなければ目と耳の遠いほう */
export function threatSightReach(state: SimulationWorldState, a: WorldAgent, t: { x: number; y: number; kind: ThreatKind }): number {
  const eye = threatEyeReach(state, a, t);
  const ear = threatEarReach(state, a, t);
  return shadeOf(state, a, t.x, t.y, THREAT_SENSE_SIZE[t.kind].tall) ? ear : Math.max(eye, ear);
}

/** 候補を探す半径：見晴らしの最大の倍率の目と、いちばん遠い耳×いちばん大きな音のどちらでも届く範囲（霧は縮めるだけ）。判断の距離ではない */
export const threatSightSearch = (state: SimulationWorldState): number =>
  Math.max(threatSightRange(state) * (1 + VANTAGE_GAIN), metersToNorm(state.scale, MAX_EAR_M * MAX_THREAT_EAR));

export interface SeenThreat {
  t: Threat;
  d: number;
  /** 目で見えている／音・振動で知った */
  by: 'eye' | 'ear';
}

/**
 * 脅威ごとに、見える範囲にいる社会の者を集める（人 → 見えている脅威の一覧。近い順）。
 * 全個体と全脅威の組は調べない：脅威の位置から nearbyAgents の候補だけを、いまの位置で距離判定する。
 * hidden：距離は threatSee の内なのに、霧・見晴らし・遮蔽で見えず、音も届かなかった組（測定と、その人の反応の分類にだけ使う。判断には使わない）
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
      const sense = threatSense(state, a, t, d);
      noteSightPair(state, a, t, d, sense, base);
      if (!sense.by) {
        if (d <= base && hidden) hidden.add(a);
        continue;
      }
      const list = out.get(a);
      if (list) list.push({ t, d, by: sense.by });
      else out.set(a, [{ t, d, by: sense.by }]);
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
