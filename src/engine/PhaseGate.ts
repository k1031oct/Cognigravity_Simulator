/**
 * フェーズゲート判定と特異点候補の選出（DATA_FLOW.md Step 4 準拠）
 *
 * 通常は「解錠Tick到達 → 主条件 eligibleCheck を満たす候補から分岐順に選出」。
 * ただし歴史が永久に停止するデッドロックを防ぐため、次の2つの救済を持つ。
 *  - 衰退期（第VI期以降）に人間が絶滅寸前まで減った場合は解錠Tickを待たずに判定する
 *  - 主条件を満たす候補が誰もいない場合に限り fallbackEligibleCheck で候補を探す
 */

import type { PhaseBranchDefinition, PhaseDefinition } from '../models/types';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { NEAR_EXTINCTION_HUMAN_COUNT } from '../data/worldConstants';

type EligibleCheck = PhaseDefinition['eligibleCheck'];

export interface PhaseCandidate {
  candidate: WorldAgent;
  branch: PhaseBranchDefinition;
}

/** 非伝説の人間個体数 */
export function countLivingHumans(state: SimulationWorldState): number {
  return state.agents.filter((a) => a.species === 'human' && !a.isLegend).length;
}

/** 解錠Tickを満たすか、衰退期の絶滅寸前特例に該当すればゲートを開く */
export function isPhaseGateOpen(state: SimulationWorldState, humanCount: number): boolean {
  if (state.tick >= state.nextPhaseTick) return true;
  const isDeclineEra =
    state.activeBranchIds.has('utopia_architect') ||
    state.activeBranchIds.has('bloodline_tyrant');
  return isDeclineEra && humanCount > 0 && humanCount <= NEAR_EXTINCTION_HUMAN_COUNT;
}

function selectByCheck(
  state: SimulationWorldState,
  phaseDef: PhaseDefinition,
  check: EligibleCheck,
  humanCount: number
): PhaseCandidate | null {
  const worldStats = {
    totalHybridsBorn: state.totalHybridsBorn,
    maxHumanPop: state.maxHumanPop,
  };
  for (const b of phaseDef.branches) {
    let cands = state.agents.filter(
      (a) => !a.isLegend && check(a, humanCount, worldStats) && b.match(a)
    );
    if (b.canonSpecies) {
      const ofSpecies = cands.filter((a) => a.species === b.canonSpecies);
      if (ofSpecies.length > 0) cands = ofSpecies;
    }
    if (cands.length > 0) {
      cands.sort((x, y) => y.effCharge - x.effCharge);
      return { candidate: cands[0], branch: b };
    }
  }
  return null;
}

/** 主条件 → （候補ゼロ時のみ）救済条件の順で特異点候補を選出する */
export function findPhaseCandidate(
  state: SimulationWorldState,
  phaseDef: PhaseDefinition,
  humanCount: number
): PhaseCandidate | null {
  const primary = selectByCheck(state, phaseDef, phaseDef.eligibleCheck, humanCount);
  if (primary || !phaseDef.fallbackEligibleCheck) return primary;
  return selectByCheck(state, phaseDef, phaseDef.fallbackEligibleCheck, humanCount);
}
