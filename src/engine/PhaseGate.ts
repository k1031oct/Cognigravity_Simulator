/**
 * フェーズゲート判定と特異点候補の選出（DATA_FLOW.md Step 4 準拠）
 *
 * 通常は「解錠Tick到達 → 主条件 eligibleCheck を満たす候補から分岐順に選出」。
 * ただし歴史が永久に停止するデッドロックを防ぐため、次の2つの救済を持つ。
 *  - 衰退期（第VI期以降）に人間が絶滅寸前まで減った場合は解錠Tickを待たずに判定する
 *  - 主条件を満たす候補が誰もいない場合に限り fallbackEligibleCheck で候補を探す
 *
 * 分岐の決定：条件を満たす候補がいる分岐をすべて集め、分岐ごとの weight（省略時 1）による
 * シード乱数抽選で1つを選ぶ。評価順の先勝ちにしないことで、時代の分岐に自然な揺らぎが出る。
 * 選ばれた分岐の中では従来どおり正史種族を優先し、effCharge 最大の個体が偉人となる。
 */

import type { PhaseBranchDefinition, PhaseDefinition } from '../models/types';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { NEAR_EXTINCTION_HUMAN_COUNT } from '../data/worldConstants';
import type { SeededRandom } from '../utils/prng';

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
  humanCount: number,
  rng: SeededRandom
): PhaseCandidate | null {
  const worldStats = {
    totalHybridsBorn: state.totalHybridsBorn,
    maxHumanPop: state.maxHumanPop,
  };
  const options: PhaseCandidate[] = [];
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
      options.push({ candidate: cands[0], branch: b });
    }
  }
  return pickWeighted(options, rng);
}

/** 分岐の weight に比例したシード乱数抽選（候補が1つなら乱数を消費しない） */
function pickWeighted(options: PhaseCandidate[], rng: SeededRandom): PhaseCandidate | null {
  if (options.length <= 1) return options[0] ?? null;
  const weights = options.map((o) => Math.max(0, o.branch.weight ?? 1));
  const total = weights.reduce((x, y) => x + y, 0);
  if (total <= 0) return options[0];
  let r = rng.next() * total;
  for (let i = 0; i < options.length; i++) {
    r -= weights[i];
    if (r < 0) return options[i];
  }
  return options[options.length - 1];
}

/** 主条件 → （候補ゼロ時のみ）救済条件の順で特異点候補を選出し、分岐を重み付き抽選する */
export function findPhaseCandidate(
  state: SimulationWorldState,
  phaseDef: PhaseDefinition,
  humanCount: number,
  rng: SeededRandom
): PhaseCandidate | null {
  const primary = selectByCheck(state, phaseDef, phaseDef.eligibleCheck, humanCount, rng);
  if (primary || !phaseDef.fallbackEligibleCheck) return primary;
  return selectByCheck(state, phaseDef, phaseDef.fallbackEligibleCheck, humanCount, rng);
}
