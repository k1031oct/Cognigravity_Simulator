/**
 * 本人の営みの一巡り（経済・産業の1次創発への置き換え。2026-12-20）。
 *
 * 以前は MacroTick（10 Tick）ごとに世界が全働き手の一次〜三次産業を一括で回し、そのあと全員の workedTicks を一斉に0にしていた。
 * 今は、本人が仕事場で働いたティック（workedTicks）が一人前の一巡り分（OwnedStock.workShare の満：ECOLOGY_MACRO_TICK×0.4 ティック）たまった人だけが、
 * その時に仕事場で一巡り分を仕上げ、仕上げた分だけ自分の workedTicks を減らす。世界が個人の状態を一斉に書き換える処理はない。
 * 一巡りの量（perMacro の量）と、働いたティックの数え方（markWork）は変えていない。新しい閾値・確率・全体共有の値は置いていない。
 *
 * 野の仕事の職場：本人が実際に働いて獲れた場所を覚え（workSpot）、次はそこへ向かう。獲れなかった巡りの後は忘れ、
 * 住まいのx・職の帯域（JOBS の workY）の基点へ戻る。id から作る職場の式は使わない。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { JobId } from '../data/ecologyAndIndustries';
import { ECOLOGY_MACRO_TICK } from '../data/ecologyAndIndustries';
import { bumpFamily } from './FamilyMeter';

/** 一人前の一巡り分の、働いたティック（OwnedStock.workShare が満になる数と同じ） */
export const ROUND_WORK_TICKS = ECOLOGY_MACRO_TICK * 0.4;

/** 本人が仕事場で働いたティックを数える（職が変われば、前の職の働きは新しい職の一巡りに数えない） */
export function countWorkTick(a: WorldAgent): void {
  if (a.workedJob !== a.job) {
    a.workedTicks = 0;
    a.workedJob = a.job;
  }
  a.workedTicks++;
}

/** このティックに仕事場で働き、一巡り分の働きがたまった本人か */
export function roundReady(state: SimulationWorldState, a: WorldAgent): boolean {
  return a.atWorkTick === state.tick && a.workedTicks >= ROUND_WORK_TICKS && a.workedJob === a.job;
}

/** 一巡りを仕上げた：仕上げた分だけ本人の workedTicks を減らす */
export function closeRound(state: SimulationWorldState, a: WorldAgent): void {
  a.workedTicks -= ROUND_WORK_TICKS;
  bumpFamily(state, `産業:一巡りを仕上げた（本人の働いたティックから）:${a.job ?? 'なし'}`);
}

/** 野の仕事の行き先：本人が獲れた場所の覚えがあればそこ、なければ基点（住まいから四方で最も近い職の段の所） */
export function fieldSpot(state: SimulationWorldState, a: WorldAgent, job: JobId, baseX: number, baseY: number): { x: number; y: number } {
  if (a.workSpot && a.workSpot.job === job) {
    bumpFamily(state, '職場:野の仕事:本人が獲れた場所の覚え');
    return { x: a.workSpot.x, y: a.workSpot.y };
  }
  bumpFamily(state, '職場:野の仕事:基点（住まいのx・職の帯域）');
  return { x: baseX, y: baseY };
}

/** 野の仕事の巡りの結果を覚える：獲れたら今いる場所を覚え、獲れなければ忘れる */
export function noteFieldYield(state: SimulationWorldState, a: WorldAgent, job: JobId, got: number): void {
  if (got > 1e-9) {
    a.workSpot = { job, x: a.x, y: a.y };
    bumpFamily(state, '職場:野の仕事:獲れて場所を覚えた');
  } else if (a.workSpot) {
    a.workSpot = null;
    bumpFamily(state, '職場:野の仕事:獲れず場所を忘れた');
  }
}

/** 測定のみ：一巡りを仕上げた本人の判断・量が読む情報の内訳（職ごとの既存のコードの入力。判断へは戻さない） */
export function noteSettleInputs(state: SimulationWorldState, a: WorldAgent): void {
  const P = '産業:一巡り:読んだ情報:';
  bumpFamily(state, `${P}本人の働いたティック（本人の状態）`);
  switch (a.job) {
    case 'forester':
    case 'fisher_hunter':
      bumpFamily(state, `${P}本人の今いる位置から手の届く帯域（本人の位置・野生の残り）`);
      break;
    case 'aquaculturist':
      bumpFamily(state, `${P}本人のいる区画の開発度（区画の土地の状態。LandPlots）`);
      break;
    case 'farmer':
      bumpFamily(state, `${P}なし（本人の働きだけで量が決まる）`);
      break;
    case 'minter':
      bumpFamily(state, `${P}手元の原料（本人の持ち物）`);
      break;
    case 'artisan':
    case 'apothecary':
    case 'weaponsmith':
      bumpFamily(state, `${P}手元の原料（本人の持ち物）`);
      bumpFamily(state, `${P}値段の覚えと手元の売れ残り（本人の記憶・持ち物）`);
      break;
    case 'innkeeper':
    case 'storyteller':
    case 'mercenary':
      bumpFamily(state, `${P}仕上げた場の距離の内の働き手（既存の距離 deedSee。知覚の判定なし。今回は変えていない）`);
      break;
    default:
      bumpFamily(state, `${P}その職の一巡りの仕上げはない（数えるだけ）`);
  }
}
