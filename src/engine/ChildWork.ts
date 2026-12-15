/**
 * 年齢由来でまだ働けない独り立ち前の子（WorldAgent.tooYoungToWork＝寿命の8%まで。閉じ込めによる働けなさは含まない）の、職の入口と出口。
 *  - 入口：職選択（JobAssignment.reviewJobs）は、この子を見直しの対象にしない（需要記憶からの割り当て・乗り換えもその中）。学び（take_up_healing）は既存の workCapacity>0 の条件のまま
 *  - 出口：目標を決める前に、職に由来する状態だけを外す（職・職由来の務め＝建築の task・開いている仕事の一巡り）。
 *    技能・持ち物・W・関係値・住まい・家族・記憶・需要の記憶には触らない（技能があることと、今その職に就いていることは別）
 * 働けるようになった後は、既存の見直し（接触・需要・記憶）で職に就ける。年齢の線・値は変えない。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { finishProduction } from './WorkRounds';
import { bumpFamily } from './FamilyMeter';

/** 職の入口：この子は職選択の対象にしない（測定：止めた回数） */
export function holdsBackFromJobs(state: SimulationWorldState, a: WorldAgent): boolean {
  if (!a.tooYoungToWork) return false;
  bumpFamily(state, '子の職:働けない子を職選択の対象から身体（年齢）で外したTick');
  if (a.job !== null) bumpFamily(state, '子の職:止めた時に職を持っていた');
  return true;
}

/** 職の出口：目標を決める前に、職に由来するものだけを外す */
export function shedWorkFromChild(state: SimulationWorldState, a: WorldAgent): void {
  if (!a.tooYoungToWork) return;
  if (a.job !== null) {
    bumpFamily(state, '子の職:外した職');
    if (a.label === null) a.role = '見習い';
    a.job = null;
  }
  if (a.task?.kind === 'build') {
    bumpFamily(state, '子の職:外した職由来の務め（建築）');
    a.task = null;
  }
  if (a.workRound) {
    bumpFamily(state, '子の職:閉じた仕事の一巡り');
    // 作った品があれば既存の作り終え（結末待ちへ）。何も作っていなければ、その職の技能・失敗の記録を付けずに閉じるだけ
    if (a.workRound.made > 1e-9) finishProduction(state, a);
    else a.workRound = null;
  }
}
