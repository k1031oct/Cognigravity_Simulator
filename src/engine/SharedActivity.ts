/**
 * 活動を「誰と共にしたか」（2026-12-20 その12：個体モデルの塊 A-個体 14・9 の W・濁りの変化）。
 *
 * これまで市・酒場・夕べの集まりでの W・濁りの変化（LifestyleFeedback.applyLifestyleDay と毎ティックの小さな変化）は、
 * その行き先の分岐を通っただけで、着く前や独りの時でも、活動の種類だけで掛かっていた（採掘でも「商い」の日が掛かった）。
 * ここでは、本人が実際にその場所にいて（Venues.isAt）、同じ場所にいる誰かを本人がいま知覚している（InterpreterSense.perceivesPerson）時だけ
 * 「その活動を共にした」とする。抗争は、関わった人どうしのうち本人が知覚している相手がいた時だけ。
 * 変化の量・1生活日に1回の決まりは既存のまま（LifestyleFeedback）。生活日の区切りは本人の生きてきたティック（a.age）で数える。
 * 新しい閾値・確率は置いていない。測定（「個体:」の欄）は数えるだけ。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { applyLifestyleDay, type LifestyleActivity } from '../models/LifestyleFeedback';
import { isSocialBeing } from '../models/SpeciesSociety';
import { nearbyAgents } from './InformationPropagation';
import { perceivesPerson } from './InterpreterSense';
import { AT_VENUE_M, isAt } from './Venues';
import { metersToNorm } from '../data/worldScale';
import { bumpIndividual } from './IndividualMeter';

/** 本人がその場所にいて、同じ場所にいる誰か（社会的存在）をいま知覚しているか */
export function sharedHere(state: SimulationWorldState, a: WorldAgent, place: { x: number; y: number }): boolean {
  if (!isAt(state, a, place)) return false;
  for (const o of nearbyAgents(state, place.x, place.y, metersToNorm(state.scale, AT_VENUE_M))) {
    if (o === a || !isSocialBeing(o) || !isAt(state, o, place)) continue;
    if (perceivesPerson(state, a, o)) return true;
  }
  return false;
}

/** その場所で活動を誰かと共にした時だけ、その生活日の W・濁りの変化を掛ける（掛かれば true） */
export function lifestyleShared(state: SimulationWorldState, a: WorldAgent, activity: LifestyleActivity, place: { x: number; y: number }): boolean {
  if (!sharedHere(state, a, place)) {
    bumpIndividual(state, `14 活動のWと濁り:${activity}:その場で共にした人を知覚していない（掛けない。延べ）`);
    return false;
  }
  const done = applyLifestyleDay(a, activity);
  if (done) bumpIndividual(state, `14 活動のWと濁り:${activity}:その場で知覚した人と共にした日に掛けた`);
  return done;
}

/** 抗争：関わった人どうしのうち、本人がいま知覚している相手がいた人だけに掛ける */
export function conflictShared(state: SimulationWorldState, participants: readonly WorldAgent[]): void {
  for (const a of participants) {
    const withSomeone = participants.some((o) => o !== a && perceivesPerson(state, a, o));
    if (!withSomeone) {
      bumpIndividual(state, '14 活動のWと濁り:conflict:関わった相手を知覚していない（掛けない）');
      continue;
    }
    if (applyLifestyleDay(a, 'conflict')) bumpIndividual(state, '14 活動のWと濁り:conflict:知覚した相手と共にした日に掛けた');
  }
}
