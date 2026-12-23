/**
 * 海・山の民の行き先と帰還（2026-12-20 その12：個体モデルの塊 A-個体 5・6）。
 *
 * これまで山の民・海の民の行き先は、id と世界の時計 tick の式（例：0.22 + ((id*19)%56)*0.01 + sin(tick*0.025+id)*0.14）で決まっていた。
 * ここでは、行き先を本人の知覚・記憶と本人の今いる場所から選ぶ：
 *  - 越境・反抗・濃霧に乗る：注意対象（実際に接触して蓄積した相手。見えていれば今の位置、見えていなければ最後に見た場所。Attention）。
 *    なければ、本人の今いる x のまま潮間帯へ下りる・上がる（高さは以前の式の中心の値。id・tick のずれは使わない）
 *  - 伴侶のいる山の民：伴侶が見えていればそのそば、見えなければ結ばれた場所（拠点）、なければ最後に見た伴侶の場所（海の民の伴侶の扱いと同じ）
 *  - 稜線・海の深み・霧の避け場・霧水を恵む所：本人の今いる x のまま、種族の故郷の帯の段（WorldAgent.NATIVE_HOME_LEVEL）・既存の段へ（y は地形の段から引く。models/Geography）
 *  - 山の民の帰還：潮が満ちた時に稜線へ歩いて帰り始め、本人が実際に稜線の帯（NativeMetabolism.naturalFoodAtHand）に入れば帰り着いた。
 *    次の潮の変わり目までに入れなければ残留と記録する（海の民の homeward と同じ考え方。旧判定 canReturnHome・世界の returnFailBoost は読まない）
 * 種族で違うのは、故郷の帯の高さ（生理と地形）と、既存の体の速さ・生理の線だけ。新しい閾値・確率は置いていない。
 */
import type { Point2D } from '../models/types';
import type { SimulationWorldState } from '../models/WorldState';
import { NATIVE_HOME_LEVEL, type WorldAgent } from '../models/WorldAgent';
import type { SeededRandom } from '../utils/prng';
import { excursionDestination, seenById } from './Attention';
import { infoDistance } from '../data/informationChannels';
import { naturalFoodAtHand } from './NativeMetabolism';
import { bumpIndividual } from './IndividualMeter';
import { groundFrom } from './JudgmentMeter';
import { yAtLevel } from '../models/Geography';

/** 越境・反抗・濃霧の行き先：注意対象（見えていれば今の位置、見えなければ最後に見た場所）。なければ本人の今いる x のまま地形の段 level の帯へ */
export function bandAim(state: SimulationWorldState, a: WorldAgent, level: number, path: string): Point2D {
  const dest = excursionDestination(state, a);
  if (dest) {
    bumpIndividual(state, `5 行き先:${path}:注意対象の${dest.visible ? '今の位置（見えている）' : '最後に見た場所'}`);
    groundFrom(dest.visible ? '知覚した対象' : '最後に見た場所');
    return { x: dest.x, y: dest.y };
  }
  bumpIndividual(state, `5 行き先:${path}:本人の今いる所から帯へ`);
  groundFrom('本人の今いる位置＋帯');
  return { x: a.x, y: yAtLevel(a.x, level, a.y) };
}

/**
 * 故郷の帯（稜線・海の深み）：本人の今いる x のまま、故郷の帯の高さへ。
 * 行き先の判断（OneJudgment）からは身体の条件の帯の高さ（BodyTerms.homeBandLevel）を渡す。渡されなければ種族の故郷の帯の高さ
 */
export function homeBandAim(state: SimulationWorldState, a: WorldAgent, path: string, level: number = NATIVE_HOME_LEVEL[a.species === 'abyssal' ? 'abyssal' : 'highlander']): Point2D {
  bumpIndividual(state, `5 行き先:${path}:本人の今いる所から故郷の帯へ`);
  groundFrom('本人の今いる位置＋帯');
  return { x: a.x, y: yAtLevel(a.x, level, a.y) };
}

/** 伴侶のいる山の民：伴侶が見えていればそのそば、見えなければ結ばれた場所（拠点）、なければ最後に見た伴侶の場所、それもなければその場 */
export function partneredHighlanderAim(state: SimulationWorldState, a: WorldAgent): Point2D {
  const p = a.partnerId !== null ? seenById(state, a, a.partnerId, infoDistance(state.scale, 'deedSee')) : null;
  if (p) {
    a.mateX = p.x;
    a.mateY = p.y;
    a.mateSeen = state.tick;
    bumpIndividual(state, '5 行き先:伴侶のいる山の民:見えている伴侶のそば');
    groundFrom('知覚した対象');
    return { x: p.x, y: p.y };
  }
  if (a.bondSet) {
    bumpIndividual(state, '5 行き先:伴侶のいる山の民:結ばれた場所・拠点');
    groundFrom('記憶');
    return { x: a.bondX, y: a.bondY };
  }
  if (a.mateSeen >= 0) {
    bumpIndividual(state, '5 行き先:伴侶のいる山の民:最後に見た伴侶の場所');
    groundFrom('最後に見た場所');
    return { x: a.mateX, y: a.mateY };
  }
  bumpIndividual(state, '5 行き先:伴侶のいる山の民:手がかりがなくその場');
  groundFrom('本人の今いる位置＋帯');
  return { x: a.x, y: a.y };
}

/**
 * 山の民の潮の変わり目（伴侶のいない時だけ。呼ぶ側が判定する）。満ちたら越境中・残留中の者は稜線へ歩いて帰り始める。
 * 引いた時に、まだ帰り着いていなければ残留と記録する（残留しても帰ろうとし続ける）。帰り着いていれば越境の衝動で出る（呼ぶ側）
 */
export function highlanderTideTurn(state: SimulationWorldState, a: WorldAgent, phase: 'low_tide' | 'high_tide', rng: SeededRandom): void {
  if (phase === 'high_tide') {
    if ((a.cycleState === 'excursion' || a.cycleState === 'stranded') && a.ridgeReturnStart < 0) {
      a.ridgeReturnStart = state.tick;
      bumpIndividual(state, '6 山の民の帰還:潮が満ちて稜線へ歩いて帰り始めた');
    }
    return;
  }
  if (a.ridgeReturnStart >= 0) {
    a.cycleState = 'stranded';
    a.strandedCycles++;
    state.strandedEvents++;
    a.gainTransgression(rng.range(7, 13), state);
    bumpIndividual(state, '6 山の民の帰還:次の潮の変わり目までに稜線に届かず残留と記録した');
  }
}

/** 帰り始めた山の民が、実際に稜線の帯に入ったか（入れば故郷の暮らしへ）。atHome は身体の条件の帯にいるか（渡されなければ naturalFoodAtHand） */
export function highlanderReached(state: SimulationWorldState, a: WorldAgent, atHome: boolean = naturalFoodAtHand(a)): void {
  if (a.ridgeReturnStart < 0 || !atHome) return;
  bumpIndividual(state, a.cycleState === 'stranded' ? '6 山の民の帰還:残留と記録された後に稜線に歩いて着いた' : '6 山の民の帰還:潮の変わり目までに稜線に歩いて着いた');
  bumpIndividual(state, '6 山の民の帰還:帰り始めてから着くまでのTick（計）', state.tick - a.ridgeReturnStart);
  a.ridgeReturnStart = -1;
  a.cycleState = 'home';
  a.strandedCycles = 0;
}
