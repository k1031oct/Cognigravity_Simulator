/**
 * 助けを求める声へ、駆けつける応え（2026-12-29 の決定。塩貨を分ける応え VoiceResponder とは別の応え）。
 *
 * 声の意味を聞き取った人（broadcastSos の戻り）が、一人ずつ自分で決める。呼び手の課題・不足・体・本物の W は読まない：
 *   - 自分の状態：崩れた穴へ助けに行く人（space/CaveIns.goRescue）と同じ。体力 RESCUE_ENERGY 以上・働ける・閉じ込められていない・ほかの助けに向かっていない
 *   - 相手への推量：塩貨を分ける応え（VoiceResponder.answerVoice）と同じ。呼び手についての自分の推量（guessOf）への引力があり、斥力が上回らない。
 *     推量がない（会ったことのない）相手の声には向かわない
 * 向かう先は、声の聞こえた場所（声を上げた時の位置）。呼び手がその後に動いても追わない。
 * 向かう長さ RESCUE_TICKS も救助と同じ。体力が RESCUE_ENERGY の半分を切る・閉じ込められる・着く（arrive）・長さが過ぎる、で終わり、いつもの判断に戻る。
 * 歩みは脅威への反応と同じ力（ReactionMove。身体の速さ・足元・勾配・荷・霧）。その間は自分の用事へは歩かず（space/SpatialMovement）、
 * 伴侶や気の合う人のそばへ寄る力も働かない（採食の往復と同じ順。AgentMotion.errandFirst・AgentInteraction.wApproachHeldBy）。
 * 身に迫る脅威への反応があれば、そちらが先（その拍は声の方へ押さない）。
 * 着いた後に何かをする決まりは置いていない（見える・話す・戦う・手渡すは、その場での既存の仕組みのまま）。
 * 新しい値・半径・確率はない。乱数は使わない。向かっていない人は状態にキーを持たず、測定（接頭辞「駆けつけ:」）も誰かが向かった時だけ数える
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { isSocialBeing } from '../models/SpeciesSociety';
import { infoDistance } from '../data/informationChannels';
import { wForce } from './WForces';
import { guessOf } from './WInference';
import { setReaction } from './ReactionMove';
import { RESCUE_ENERGY, RESCUE_TICKS } from './space/CaveIns';
import { bumpFamily } from './FamilyMeter';

const P = '駆けつけ:';
const bump = (state: SimulationWorldState, k: string): void => bumpFamily(state, P + k);

/** 声の方へ押す。着いたとみなす距離の半分で止まる（記録の場所へ向かう時 ThreatReaction と同じ） */
function headFor(state: SimulationWorldState, x: WorldAgent, to: { x: number; y: number }): void {
  setReaction(state, x, { x: to.x, y: to.y, mode: 'approach', stop: infoDistance(state.scale, 'arrive') * 0.5, kind: '助けを求める声', action: '駆けつける' });
}

/** 声の主 a の声を聞き取った heard の一人ずつが、向かうかを決める。向かった人を返す */
export function rushToVoice(state: SimulationWorldState, a: WorldAgent, heard: readonly WorldAgent[]): WorldAgent[] {
  const went: WorldAgent[] = [];
  const arrive = infoDistance(state.scale, 'arrive');
  for (const x of heard) {
    if (x === a || !isSocialBeing(x)) continue;
    // 手で動かしている人が向かうかは、プレイヤーが決める
    if (x.id === state.players.manualId) continue;
    const s = x.spatial;
    // もうその場にいる人は、向かわない
    if (Math.hypot(x.x - a.x, x.y - a.y) <= arrive) continue;
    if (x.energy < RESCUE_ENERGY || x.workCapacity <= 0 || s.trapped || s.rescue || s.answering) continue;
    const g = guessOf(x, a.id);
    if (!g) continue;
    const f = wForce(x.w, g);
    if (f.pull <= 0 || f.pull < f.push) continue;
    s.answering = { callerId: a.id, x: a.x, y: a.y, until: state.tick + RESCUE_TICKS };
    if (!state.reactionGoals.has(x.id)) headFor(state, x, s.answering);
    // 次の拍の判断を待たずに、自分の用事を置く
    if (x.motion) {
      x.motion.rel = 0;
      x.motion.approach = null;
    }
    went.push(x);
    bump(state, '向かった（件）');
  }
  return went;
}

/** 毎拍（脅威への反応 processThreats の後）：向かっている人を、声の方へ押す。終わる条件に当たれば、いつもの判断に戻す */
export function stepVoiceRush(state: SimulationWorldState): void {
  const arrive = infoDistance(state.scale, 'arrive');
  for (const x of state.agents) {
    const r = x.spatial.answering;
    if (!r) continue;
    const end = Math.hypot(x.x - r.x, x.y - r.y) <= arrive ? '着いた' : x.spatial.trapped ? '閉じ込められた' : x.energy < RESCUE_ENERGY / 2 ? '疲れてやめた' : r.until <= state.tick ? '時間が過ぎた' : null;
    if (end) {
      delete x.spatial.answering;
      bump(state, `終わり:${end}`);
      continue;
    }
    x.intent = '助けを求める声の方へ駆けつける';
    if (!state.reactionGoals.has(x.id)) headFor(state, x, r);
  }
}
