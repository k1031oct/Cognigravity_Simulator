/**
 * 伴侶成立の一方ずつの相互同意（2026-12-20。社会は人物から）。
 *
 *  - 本人の側の蓄積（MateBonds の相手ごとの蓄積）が閾値に達した時、本人はその相手へ「結びたい」と申し出る。
 *    申し出は本人の相手ごとの蓄積の記録（bondWith の offer）に残すだけで、相手の partnerId は書かない。
 *  - 相手は、相手自身の番に、相手自身が本人を知覚していて（呼ぶ側の copresent）、相手自身の本人への蓄積が閾値に達し、
 *    既存の組の条件（無伴侶・冷却・体の条件など。呼ぶ側の条件）を満たした時に、本人の申し出が生きていれば同意する。
 *    同意した側の処理の中で、初めて双方の partnerId を書く（呼ぶ側）。
 *  - 申し出が生きている：申し出た側の記録がまだあり、申し出た側の今の蓄積（会わない間は既存の BOND_FADE_TICKS で薄れる）が
 *    同じ閾値以上で、申し出た側に伴侶がいない。新しい期限の値は置かない（既存の蓄積の薄れと4人の枠の押し出しがそのまま期限になる）。
 *  - 申し出た側・相手が別の相手と結ばれると、結ばれた二人の蓄積の記録は既存のとおり空になり、申し出も消える。
 *    死んだ人は世界から外れるので、その人への・その人からの同意は進まない。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { liveBondOf } from './MateBonds';
import { perceivesPerson } from './InterpreterSense';
import { noteConsented, noteOffered, noteBelowThreshold } from './MateConsentMeter';

export type MateKind = '人間同士' | '意識直後の異種';

/** offerer の target への申し出が今も生きているか（offerer の側の記録と蓄積だけを読む） */
export function offerOpen(state: SimulationWorldState, offerer: WorldAgent, target: WorldAgent, threshold: number): boolean {
  if (offerer.partnerId !== null) return false;
  const e = offerer.bondWith.find((x) => x.id === target.id);
  if (!e || e.offer === undefined) return false;
  return liveBondOf(state, offerer, target.id) >= threshold;
}

/**
 * self の番：self の other への蓄積が bond になった後に呼ぶ（呼ぶ側で self が other を知覚し、既存の組の条件を満たしている時だけ）。
 *  - bond が閾値未満：何もしない（'none'）
 *  - bond が閾値以上で、other の self への申し出が生きている：self が同意する（'consented'。呼ぶ側で双方の partnerId を書く）
 *  - bond が閾値以上で、other の申し出がない：self が other へ申し出る（'offered'。partnerId は書かない）
 */
export function mateIntent(state: SimulationWorldState, self: WorldAgent, other: WorldAgent, bond: number, threshold: number, kind: MateKind): 'none' | 'offered' | 'consented' {
  if (bond < threshold) {
    if (offerOpen(state, other, self, threshold)) noteBelowThreshold(state, kind);
    return 'none';
  }
  const perceived = perceivesPerson(state, self, other);
  if (offerOpen(state, other, self, threshold)) {
    noteConsented(state, kind, other, self, perceived);
    return 'consented';
  }
  const e = self.bondWith.find((x) => x.id === other.id);
  if (e && e.offer === undefined) {
    e.offer = state.tick;
    noteOffered(state, kind, self, other, perceived, threshold);
  }
  return 'offered';
}
