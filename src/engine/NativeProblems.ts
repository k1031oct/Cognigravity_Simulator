/**
 * 海・山の民の生理の問題ドメイン（docs/three-species-society-spec-2026-12-10.md 1章）
 *
 * 人間の問題ベクトルの成分（傷・毒・飢え）をそのまま流用せず、種族の身体と生理に即した表層成分を置く。
 * 生理的な行動（潮珀の排出・風化への帰還・潮間帯での寄り添い）は廃止しない。生理は制約であり、失敗の発生源になる。
 *
 * 海の民
 *  - 濁りの蓄積 murk：深海で大結晶と同期するほど濁り（思考の濁り noise）が溜まる。溜まり切ると沈殿葬へ向かう
 *  - 潮珀の排出の滞り shed：濁りが排出の閾値を越えたのに、越境に出られない・浅瀬の鉱脈がいっぱいで吐き出せない
 *  - 潮の周期とのずれ tide：潮の変わり目に帰りきれず、潮間帯に取り残される
 * 山の民
 *  - 風化の停滞 weather：稜線へ帰れず取り残される、老いて霧散葬を望むのに山を離れている
 *  - 霧化の進み過ぎ overmist：霧の濃い稜線に居続けて、老いる前に体が霧へ寄っていく
 *  - 無所有の戒律との摩擦 vow：塩貨を持ってしまう、戒律への反発が溜まる
 *
 * 照合はイベント駆動（10tick ごとの自分の見直しで、上の状態に直面している時だけ）。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { NativeProblemUnit } from '../models/LearningTypes';
import { clamp } from '../utils/math';
import { ABYSSAL_SHED_NOISE } from '../data/worldConstants';
import { capacityPlaceOf, nodeRoomAt } from './PlaceCapacity';
import { encounterProblem } from './LearningCycle';
import { isSocialBeing } from '../models/SpeciesSociety';
import { levelOf } from '../models/Geography';

const band = (v: number): number => Math.min(0.75, Math.floor(clamp(v, 0, 99.9) / 25) * 0.25);

/** 老いて風化（霧散葬・沈殿葬）を望み始める寿命の割合（AgentBehavior と同じ） */
export const NATIVE_LATE_LIFE = 0.88;
/** 排出が「滞った」とみなす、吐き出せなかったことの記憶の長さ */
const SHED_BLOCK_MEMORY = 60;
/** 見直しの間隔（人ごとにずれる） */
const NATIVE_REVIEW = 10;
/** 失敗とみなす閾値 */
export const MURK_FAILURE_NOISE = 58;
const SHED_STALL_NOISE = ABYSSAL_SHED_NOISE;
export const OVERMIST_FAILURE = 30;
const VOW_WEALTH = 4;
const VOW_REBELLION = 40;

/** その場所（本人が吐く浅瀬の区画）の鉱脈がいっぱいで吐き出せないか（世界の総数ではなく場所ごと：engine/PlaceCapacity） */
export function shedBlockedAt(state: SimulationWorldState, x: number, y: number): boolean {
  return !nodeRoomAt(state, capacityPlaceOf(x, y));
}

/** 海・山の民の生理の表層成分 [濁り, 排出の滞り, 潮のずれ, 風化の停滞, 霧化の進み過ぎ, 戒律との摩擦]（人間は全部0） */
export function nativeSurface(state: SimulationWorldState, a: WorldAgent): number[] {
  const v = [0, 0, 0, 0, 0, 0];
  if (a.species === 'abyssal') {
    v[0] = band(a.noise);
    if (a.noise >= SHED_STALL_NOISE) {
      const blocked = state.tick - a.shedBlockedTick <= SHED_BLOCK_MEMORY ? 0.25 : 0;
      v[1] = clamp(0.25 + (a.noise - SHED_STALL_NOISE) / 60 + blocked, 0, 0.75);
    }
    v[2] = Math.min(0.75, 0.25 * a.strandedCycles);
  } else if (a.species === 'highlander') {
    const late = a.age >= a.maxAge * NATIVE_LATE_LIFE;
    v[3] = Math.min(0.75, 0.25 * a.strandedCycles + (late && levelOf(a) > 0.3 ? 0.5 : 0));
    v[4] = late ? 0 : band(a.etherealness);
    v[5] = Math.min(0.75, clamp(a.wealth / 20, 0, 0.5) + (a.isRebel ? 0 : (a.rebellion / 100) * 0.5));
  }
  return v;
}

/** 判定用の今の値（単位の成分） */
export function nativeUnitValue(state: SimulationWorldState, a: WorldAgent, unit: NativeProblemUnit): number {
  const v = nativeSurface(state, a);
  const at: Record<NativeProblemUnit, number> = { murk: 0, shed: 1, tide: 2, weather: 3, overmist: 4, vow: 5 };
  return v[at[unit]];
}

/** いま直面している生理の失敗（いちばん差し迫ったもの1つ。なければ null） */
export function nativeFailureOf(state: SimulationWorldState, a: WorldAgent): NativeProblemUnit | null {
  if (a.species === 'abyssal') {
    if (a.strandedCycles > 0) return 'tide';
    if (a.noise >= MURK_FAILURE_NOISE) return 'murk';
    if (a.noise >= SHED_STALL_NOISE && ((a.cycleState === 'home' && a.partnerId === null) || state.tick - a.shedBlockedTick <= SHED_BLOCK_MEMORY)) return 'shed';
    return null;
  }
  if (a.species === 'highlander') {
    const late = a.age >= a.maxAge * NATIVE_LATE_LIFE;
    if (a.strandedCycles > 0 || (late && levelOf(a) > 0.3)) return 'weather';
    if (!late && a.etherealness >= OVERMIST_FAILURE) return 'overmist';
    if (a.wealth >= VOW_WEALTH || (!a.isRebel && a.rebellion >= VOW_REBELLION)) return 'vow';
  }
  return null;
}

/** 毎ティック呼ぶ（学習の評価の窓の見回りの後）：生理の失敗に直面している海・山の民が、問題として扱う */
export function processNativeProblems(state: SimulationWorldState): void {
  if (!state.learning.enabled) return; // （静寂期は観測ラベル。人間が0でも止めない。docs/human-emergence-causal-repair-spec-2026-12-14.md）
  const phase = state.tick % NATIVE_REVIEW;
  const st = state.speciesSociety;
  for (const a of state.agents) {
    if (a.species === 'human' || a.id % NATIVE_REVIEW !== phase || !isSocialBeing(a)) continue;
    const unit = nativeFailureOf(state, a);
    if (!unit) continue;
    st.nativeFailures[unit] = (st.nativeFailures[unit] ?? 0) + 1;
    encounterProblem(state, a, a, unit, false);
  }
}
