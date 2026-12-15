/**
 * 年齢由来でまだ働けない独り立ち前の子（WorldAgent.tooYoungToWork＝寿命の8%まで。閉じ込めによる働けなさは含まない）の、職の入口と出口。
 *  - 入口：職選択（JobAssignment.reviewJobs）は、この子を見直しの対象にしない（需要記憶からの割り当て・乗り換えもその中）。学び（take_up_healing）は既存の workCapacity>0 の条件のまま
 *  - 出口：目標を決める前に、職に由来する状態だけを外す（職・職由来の務め＝建築の task・開いている仕事の一巡り）。
 *    技能・持ち物・W・関係値・住まい・家族・記憶・需要の記憶には触らない（技能があることと、今その職に就いていることは別）
 * 働けるようになった後は、既存の見直し（接触・需要・記憶）で職に就ける。年齢の線・値は変えない。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { Point2D } from '../models/types';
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

/** 置き換える経路：大人の通常周期の受け皿（3つ）と、身体・環境が先に決める遠い行き先（体力・塩化・神殿・混血の環境周期） */
export type StayRoute =
  | '昼の集まり場' | '夕べの集まり場' | '夜の自宅'
  | '体力35未満:集まり場・酒場へ食事に' | '体力35未満:自宅へ休息に'
  | '塩化25以上:診療所へ' | '塩化25以上:塩剥ぎ師のもと・自宅へ'
  | '濁り85以上:神殿へ' | '山寄り混血周期:山麓へ' | '海寄り混血周期:水辺へ';

/**
 * 年齢由来でまだ働けない独り立ち前の子は、大人の通常周期の受け皿（昼の集まり場の日常活動・夕べの集まり場の社交・夜の遠い自宅への帰り）へ
 * 自力で向かわず、そのTickの本人の実際の位置を目標にして留まる（拠点にいれば拠点、拠点外なら今いる場所。座標は固定・代入しない）。
 * 通常の目標決定と通常の移動の中で表す。身体・環境が先に決める遠い行き先（体力・塩化・神殿・混血の環境周期）にも同じく使う（身体の状態の変化と、その場に着いた時だけ起きる処理は呼び出し側に残る）。
 * 周囲の人が実際にそばへ来た時の接触・関係・食料・治療の処理は止めない。対象でなければ dest をそのまま返す
 */
export function stayIfTooYoung(state: SimulationWorldState, a: WorldAgent, dest: Point2D, route: StayRoute): Point2D {
  if (!a.tooYoungToWork) return dest;
  state.familyMeter.kidRoute[a.id] = route;
  const away = Math.hypot(dest.x - a.x, dest.y - a.y) * state.scale.sizeM;
  bumpFamily(state, `子の留まり:大人の周期の目標を置き換えた:${route}`);
  bumpFamily(state, `子の留まり:置き換えた目標までの距離（m・計）:${route}`, away);
  if (away > 150) bumpFamily(state, `子の留まり:置き換えた目標が150mより遠かった:${route}`);
  a.intent = '年齢でまだ働けない：今いる場所に留まる';
  return { x: a.x, y: a.y };
}

/**
 * 夕べ・夜の効果（体力の回復・濁りの低下・W の動き）が、そのTickの本人の実際の場所で受けられるか。
 * 年齢由来で働けない子は、実際にその場所（place から radius の内）にいる時だけ受ける。大人は従来どおり常に受ける（周期の効果は変えない）。
 * 測定：子が受けた／場所にいなくて受けなかった
 */
export function effectHere(state: SimulationWorldState, a: WorldAgent, place: Point2D, radius: number, kind: '夜の体力回復' | '夕べの濁り・W'): boolean {
  if (!a.tooYoungToWork) return true;
  const here = Math.hypot(a.x - place.x, a.y - place.y) <= radius;
  bumpFamily(state, `子の夕べ夜:${kind}:${here ? '本人がその場所にいて受けた' : '本人がその場所にいなかったので受けなかった'}`);
  if (here) bumpFamily(state, `子の夕べ夜:${kind}:受けた時の体力${a.energy < 35 ? '35未満' : '35以上'}`);
  return here;
}
