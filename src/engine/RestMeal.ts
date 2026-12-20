/**
 * 疲れた本人が「滋養の一皿」を欲しがるか（本人の体力と、本人が貯めているかだけで決まる）。
 * HumanBehavior の体力35未満の分岐（酒場・集まり場へ食事に）と、三次産業の酒場の受け手（TertiaryService）が同じ判定を使う。
 * 値は基準（HumanBehavior の 35 と 20）のまま。新しい閾値は置いていない。
 */
import type { WorldAgent } from '../models/WorldAgent';
import { isSavingForMission } from './MissionSystem';
import { isHoarding } from './DesireWealth';

/** これを下回ると、休むか一皿をとりに行く体力（HumanBehavior の既存の値） */
export const REST_MEAL_ENERGY = 35;
/** 貯めている間でも、これを下回るほど疲れていれば一皿を控えない（HumanBehavior の既存の値） */
export const THRIFT_FLOOR_ENERGY = 20;

/** 課題のために貯めている間は、倒れそうなほど疲れていなければ滋養の一皿を控える */
export function thriftyForMeal(a: WorldAgent): boolean {
  return (isSavingForMission(a) || isHoarding(a)) && a.energy >= THRIFT_FLOOR_ENERGY;
}

/** 本人の体の兆し：疲れていて（35未満）、控える理由がない */
export function wantsRestMeal(a: WorldAgent): boolean {
  return a.energy < REST_MEAL_ENERGY && !thriftyForMeal(a);
}
