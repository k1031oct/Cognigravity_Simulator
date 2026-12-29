/**
 * 未成年の子が、自分の状態から助けを求める声を上げる（2026-12-21 判断15）。
 *
 * 既存の助けを求める声（MissionSystem.callForHelp）は、行き詰まった課題（Mission）を持つ大人だけが上げる。課題は
 * isAdultCitizen（WorldAgent.isAdultAge＝age/maxAge ≥ 種族の成人の線）でない者には立たないので、未成年の子には声の起点がなかった。
 * ここでは子自身の側の量だけで声が起こる：
 *  - 誰が：自分で食料を買わない社会の担い手（FoodMarket.purchasedFoodShare が 0。親の蓄えと施しで食べる、という子の置かれた状況）
 *  - いつ：本人の食料値が既存の飢えの線（PopulationCarryingCapacity.STARVING_SATIETY＝体が削れ始める線。人間・海山の民とも同じ線）を
 *    下回っている時。本人の体が飢えで削られ始めた、という本人の状態
 *  - 何度：飢えの続く間に1度だけ（課題1つにつき1度の askedHelp と同じ持ち方）。食料値が飢えの線へ戻れば下ろし、次に飢えれば再び上げる
 * 声そのものは既存の broadcastSos（人間は骨笛、海山の民は既存の緊急の様式。霧と水で減衰し、意味の取れた聞き手が返る）をそのまま使う。
 * 声が上がった時だけ、既存の候補Bの経路（ChildVoiceHandOff.answerChildVoice：声を聞き取り子を知覚した親が、在場する子へ余りを渡す）へ渡す。
 * 親や他人が子の内部を読んで声を起こすことはない（この関数は子本人の量だけを読む）。
 * 新しい値・線・倍率・確率・半径はない。測定（接頭辞「声:子:」）は数えるだけで判断へ戻さない。
 */
import type { SimulationWorldState } from '../models/WorldState';
import { isSocialBeing } from '../models/SpeciesSociety';
import { purchasedFoodShare } from './FoodMarket';
import { STARVING_SATIETY } from './PopulationCarryingCapacity';
import { broadcastSos } from './InformationSituations';
import { answerChildVoice } from './ChildVoiceHandOff';
import { rushToVoice } from './VoiceRush';
import { bumpFamily } from './FamilyMeter';

const P = '声:子:';
/** 声の中身（課題の種類の代わり。骨笛では既存の FLUTE_CODE に置き換わる） */
export const HUNGER_VOICE = '飢え';

/** 毎ティック：飢えで体が削られ始めた未成年の子が、1度だけ声を上げる。上げた声の数を返す */
export function processChildVoices(state: SimulationWorldState): number {
  let n = 0;
  for (const c of state.agents) {
    if (!isSocialBeing(c) || purchasedFoodShare(state, c) > 0) {
      c.hungerVoiced = false;
      continue;
    }
    if (c.satiety >= STARVING_SATIETY) {
      c.hungerVoiced = false;
      continue;
    }
    if (c.hungerVoiced) continue;
    c.hungerVoiced = true;
    const heard = broadcastSos(state, c, HUNGER_VOICE);
    bumpFamily(state, P + '飢えで声を上げた（件）');
    bumpFamily(state, P + '聞き取った人（人数の計）', heard.length);
    if (heard.length === 0) bumpFamily(state, P + '誰にも聞き取られなかった（件）');
    const given = answerChildVoice(state, c, heard);
    rushToVoice(state, c, heard);
    if (given > 0) bumpFamily(state, P + '声から塩貨が渡った（件。親の数ではなく声の数）');
    n++;
  }
  return n;
}
