/**
 * 測定のみ：家族（伴侶・母・父・子）の記録・住まい・計画・蓄えを、本人の判断が何を通して読んだかを数える。判断・移動へは戻さない。
 * 値は state.familyMeter.counts の「親族:」から始まる欄（FamilyMeter.bumpFamily）。
 *
 * カウンタ「親族:<経路>:<読み方>」の読み方：
 *  - 知覚：いま本人が相手を知覚している（既存の視界 InterpreterSense.perceivesPerson）か、声の届く範囲（既存の HEAR_M）で聞いた
 *  - 保持：本人の見えたものの記憶（spatial.seen）に残る相手の住まい
 *  - 読まなかった：知覚も保持もなく、家族の今の状態・場所を読まなかった（旧なら距離を問わず読んでいた件は「旧なら読んでいた」を併せて数える）
 *  - 世界処理（判断でない・距離を問わず読む・未変更）：出生・相続・同居の言葉の学びなど、本人の判断でない処理
 * 増やす場所は各経路の関数（Carrying.sourceFor・SelfProvision.pickSpot・Exposure.processClothingCare・BaseBuilding・Family.readyToLeave・Languages.processLanguages）。
 */
import type { SimulationWorldState } from '../models/WorldState';
import { bumpFamily } from './FamilyMeter';

export type KinPath =
  | 'Carrying.sourceFor:家族からの聞き伝え'
  | 'SelfProvision.pickSpot:家族の覚えた採り場'
  | 'Exposure:親の住まいがあるか（自分の住まいを建てる）'
  | 'Exposure:子の衣（子の身のさらし・衣）'
  | 'BaseBuilding:伴侶の計画・体力（往復の担い手）'
  | 'BaseBuilding:伴侶の拠点（計画の終わり）'
  | 'Family.readyToLeave:親の蓄え'
  | 'Languages:同居の言葉の学び';

export type KinHow = '知覚' | '保持' | '読まなかった' | '世界処理（判断でない・距離を問わず読む・未変更）';

export function noteKinRead(state: SimulationWorldState, path: KinPath, how: KinHow, wouldOld = false): void {
  bumpFamily(state, `親族:${path}:${how}`);
  if (how === '読まなかった' && wouldOld) bumpFamily(state, `親族:${path}:読まなかった:旧なら距離を問わず読んでいた`);
}
