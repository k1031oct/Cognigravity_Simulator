/**
 * 伴侶成立の一方ずつの相互同意（2026-12-20。社会は人物から）。申し出の知り方は 2026-12-21 ユーザー判断23。
 *
 *  - 本人の側の蓄積（MateBonds の相手ごとの蓄積）が閾値に達した時、本人はその相手へ「結びたい」と申し出る。
 *    申し出を出す条件は本人自身の状態だけ（本人の蓄積が閾値以上。相手の蓄積は見ない）。
 *    本人は自分の記録（bondWith の offer）に申し出たことを覚える。相手の partnerId は書かない。
 *  - 申し出は申し出る側の行為として表れる（expressOffer）。相手がそれを知るのは、既存の「人の行い・出来事を目撃する」
 *    経路で知覚した時だけ：見える距離（infoDistance 'deedSee'）の内で、相手が申し出る側をいま知覚している
 *    （InterpreterSense.perceivesPerson。視界・霧・遮蔽・種族の目と耳）。これは WInference.seeDeed と MateBonds の
 *    「見えた」と同じ定義で、新しい合図・半径・値は置いていない。
 *    知覚した相手は、相手自身の申し出る側への蓄積の記録（相手の bondWith）に「申し出を見た」ティック（offerSeen）を残す。
 *    記録の枠がない（まだ蓄積が始まっていない）相手は残さない（その時の表れは覚えない）。
 *  - 成立の判定は各側が自分の知覚・記憶だけから行う：（a）本人から相手への蓄積（本人の記録）が閾値以上、
 *    （b）本人が相手の申し出の表れを知覚して覚えている（本人の記録の offerSeen）。相手の bondWith・蓄積値・partnerId は読まない。
 *    （b）を満たせば本人が同意し、同意した側の処理の中で初めて双方の partnerId を書く（呼ぶ側）。
 *  - 覚えた申し出の期限：新しい期限の値は置かない。本人の記録が4人の枠から押し出される／結ばれて記録が空になると消える。
 *    （相手の今の蓄積・伴侶の有無は判定に使わない。呼ぶ側の既存の組の条件はそのまま。）
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { perceivesPerson } from './InterpreterSense';
import { infoDistance } from '../data/informationChannels';
import { noteConsented, noteOffered, noteBelowThreshold, noteOfferExpressed } from './MateConsentMeter';

export type MateKind = '人間同士' | '意識直後の異種';

/** self が、id の人の申し出の表れを知覚して覚えているか（self の記録だけを読む） */
export function heldOffer(self: WorldAgent, id: number): boolean {
  const e = self.bondWith.find((x) => x.id === id);
  return !!e && e.offerSeen !== undefined;
}

/**
 * 申し出る側 offerer の申し出の行為が表れる。target が既存の目撃の経路（見える距離 deedSee の内で、いま知覚している）で
 * 知覚した時だけ、target 自身の記録に「申し出を見た」ティックを残す。知覚したかを返す
 */
export function expressOffer(state: SimulationWorldState, offerer: WorldAgent, target: WorldAgent, kind: MateKind): boolean {
  const inDistance = Math.hypot(offerer.x - target.x, offerer.y - target.y) <= infoDistance(state.scale, 'deedSee');
  const perceived = inDistance && perceivesPerson(state, target, offerer);
  const e = perceived ? target.bondWith.find((x) => x.id === offerer.id) : undefined;
  if (e) e.offerSeen = state.tick;
  noteOfferExpressed(state, kind, offerer, target, inDistance, perceived, !!e);
  return !!e;
}

/**
 * self の番：self の other への蓄積が bond になった後に呼ぶ（呼ぶ側で self が other を知覚し、既存の組の条件を満たしている時だけ）。
 *  - bond が閾値未満：何もしない（'none'）
 *  - bond が閾値以上で、self が other の申し出の表れを知覚して覚えている：self が同意する（'consented'。呼ぶ側で双方の partnerId を書く）
 *  - bond が閾値以上で、覚えている申し出がない：self が other へ申し出る（'offered'。行為として表れ、other が知覚すれば other が覚える。partnerId は書かない）
 */
export function mateIntent(state: SimulationWorldState, self: WorldAgent, other: WorldAgent, bond: number, threshold: number, kind: MateKind): 'none' | 'offered' | 'consented' {
  const held = heldOffer(self, other.id);
  if (bond < threshold) {
    if (held) noteBelowThreshold(state, kind);
    return 'none';
  }
  const perceived = perceivesPerson(state, self, other);
  if (held) {
    noteConsented(state, kind, other, self, perceived, threshold);
    return 'consented';
  }
  const e = self.bondWith.find((x) => x.id === other.id);
  if (e && e.offer === undefined) {
    e.offer = state.tick;
    noteOffered(state, kind, self, other, perceived, threshold);
  }
  expressOffer(state, self, other, kind);
  return 'offered';
}
