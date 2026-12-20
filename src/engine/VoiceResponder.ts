/**
 * 助けを求める声への既存の応え手（親の受け渡し ChildVoiceHandOff とは別の経路）を、呼び手の内部を読まない形にする（2026-12-21 判断16）。
 *
 * 以前（5e80dda まで）の MissionSystem.callForHelp の応え手は、呼び手の課題の不足 need＝m.target − a.wealth（呼び手の内部の目標額と手持ち）を読み、
 *   - 応える資格：x.wealth ≥ need × 2 + 3
 *   - 選び方：wForce(x.w, a.w)（呼び手の本物の W を読む）の引力が斥力以上で、引力の最大の者
 *   - 量：need ちょうど
 * としていた。ここでは呼び手の内部（課題・目標額・不足量・本物の W）を読まず、応え手が持つ手がかりだけで決める：
 *   - 手がかり1：声そのもの（broadcastSos が返した、意味の取れた聞き手であること）
 *   - 手がかり2：応え手自身の蓄積
 *       - 余り＝応え手の手持ち − ParentHandOff.coinKeepOf（応え手本人と扶養分の食費の蓄え＋応え手本人の買い課題の目標額。親の受け渡しと同じ既存の式）
 *       - 呼び手についての応え手の推量（WInference.guessOf。接触の記憶の guessW）。説法（BeliefMissions）・伝播（AgentInteraction）と同じ既存の持ち方で、
 *         wForce(応え手の W, 推量) の引力が斥力以上の時だけ応える。推量が無ければ W 由来の引力は 0（既定。応えない）
 *   - 選び方：引力の最大の者（従来の順のまま。同じ値なら先に聞き取った者）
 *   - 量：応え手の余りの全部（不足を読まないので不足ぴったりは狙えない。新しい割合は置かない）
 * 移転であって複製ではない（応え手の減少＝呼び手の増加）。応え手は dayExemptLoss を足す（従来のまま）。
 * 新しい値・半径・確率・倍率はない。測定（接頭辞「応え手:」）は数えるだけで判断へ戻さない。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { isSocialBeing } from '../models/SpeciesSociety';
import { wForce } from './WForces';
import { guessOf } from './WInference';
import { coinKeepOf } from './ParentHandOff';
import { bumpFamily } from './FamilyMeter';

const P = '応え手:';
const bump = (state: SimulationWorldState, k: string, n = 1): void => bumpFamily(state, P + k, n);

/**
 * 声の主 a の声を聞き取った heard のうちから応え手を選び、応え手の余りを渡す。渡った応え手と量を返す（いなければ null）。
 * 呼び手 a について読むのは id（推量の引き当て）と、受け取りの手持ちの加算だけ
 */
export function answerVoice(state: SimulationWorldState, a: WorldAgent, heard: readonly WorldAgent[]): { helper: WorldAgent; amount: number } | null {
  let helper: WorldAgent | null = null;
  let best = 0;
  let spareOf = 0;
  for (const x of heard) {
    if (x === a || !isSocialBeing(x)) continue;
    bump(state, '聞き手（延べ）');
    const spare = x.wealth - coinKeepOf(state, x);
    if (spare <= 1e-9) {
      bump(state, '聞き手:余りなし（応えない）');
      continue;
    }
    const g = guessOf(x, a.id);
    if (!g) {
      bump(state, '聞き手:呼び手の推量なし（引力0。応えない）');
      continue;
    }
    const force = wForce(x.w, g);
    if (force.pull < force.push) {
      bump(state, '聞き手:推量の斥力が勝る（応えない）');
      continue;
    }
    if (force.pull > best) {
      best = force.pull;
      helper = x;
      spareOf = spare;
    }
  }
  if (!helper) return null;
  const h0 = helper.wealth;
  const a0 = a.wealth;
  helper.wealth -= spareOf;
  helper.dayExemptLoss += spareOf;
  a.wealth += spareOf;
  bump(state, '応答（件）');
  bump(state, '応答（量）', spareOf);
  if (a.motherId === helper.id || a.fatherId === helper.id) bump(state, '応答:応え手が呼び手の親（件）');
  // 測定のみ：移転の前後の差（判断には使わない）
  const gained = a.wealth - a0;
  const lost = h0 - helper.wealth;
  if (Math.abs(lost - gained) > 1e-9) bump(state, '保存:応え手の減少と呼び手の増加が合わない（件）');
  return { helper, amount: spareOf };
}
