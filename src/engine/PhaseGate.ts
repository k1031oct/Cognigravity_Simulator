/**
 * フェーズゲート判定と特異点（主人公）の選出（DATA_FLOW.md v3.5 Step 4 準拠）
 *
 * 固定の解錠Tickは持たない。時代のゲート（isPhaseGateOpen）が世界の状態から開いた時に、
 * 主条件 eligibleCheck を満たす候補から主人公を選出する。
 * 主条件を満たす候補が誰もいない場合に限り fallbackEligibleCheck で候補を探す（デッドロック防止）。
 *
 * 主人公選出ファースト（v3.5）：
 *  1. 適格候補を effCharge 順に並べ、トップ層（最大値の72%以上 かつ 差18以内、最大10名）から
 *     effCharge に比例したシード乱数抽選で主人公を1名選ぶ。
 *  2. 主人公の W・個性が合致する分岐を集める。末尾の分岐はそのフェーズの既定ルートとして扱い、
 *     末尾以外に合致する分岐があれば、それらの中から分岐ごとの weight（省略時 1）で抽選する。
 *     どれにも合致しなければ末尾の既定ルートとなる。
 *  3. 選ばれた分岐に正史種族（canonSpecies）があり主人公が別種族なら、トップ層内に
 *     同じ分岐条件を満たす正史種族がいればその個体を主人公とする。
 */

import { CIV_REVIEW_INTERVAL, effectiveStrain, noteHeldOut, STRAIN_DECLINE_THRESHOLD } from './CivilizationSystem';
import type { PhaseBranchDefinition, PhaseDefinition, PhaseWorldStats } from '../models/types';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import {
  DECLINE_GATE_RATIO,
  ERA_CRITICAL_CHARGE,
  NEAR_EXTINCTION_HUMAN_COUNT,
  LAST_WITNESS_COUNT,
} from '../data/worldConstants';
import type { SeededRandom } from '../utils/prng';

type EligibleCheck = PhaseDefinition['eligibleCheck'];

export interface PhaseCandidate {
  candidate: WorldAgent;
  branch: PhaseBranchDefinition;
}

/** 非伝説の人間個体数（隠れ里の遺民は、時代の歩みからは外れているので数えない） */
export function countLivingHumans(state: SimulationWorldState): number {
  return state.agents.filter((a) => a.species === 'human' && !a.isLegend && !a.holdout).length;
}

/**
 * 時代の張力：この時代に世界が積み上げた越境チャージの総量を、いま生きている個体（偉人・残骸を除く）の数で割ったもの。
 * 亡くなった者の越境も時代の記憶として残るため、何かが起き続ける限り張力は必ず高まっていく。
 */
export function computeEraTension(state: SimulationWorldState): number {
  const living = state.agents.filter((a) => !a.isLegend && a.legendState !== 'remnant').length;
  return state.eraTension / Math.max(1, living);
}

/**
 * 時代のゲート（固定の時刻は持たない）。
 *  - 興隆期（第II〜V期）：時代の張力が臨界 ERA_CRITICAL_CHARGE に達すると開く
 *  - 衰退期（大潮律・老王）：人間がその時代の最盛期の DECLINE_GATE_RATIO まで減ると開く
 *  - 再分化期（殻の民・風の民）：人が絶え、元人間が最後の一人まで減ると開く
 *    （静かな大少子化・孤立自壊 → 再分化 → 最後の観測者、というロアの流れ）
 */
export function isPhaseGateOpen(state: SimulationWorldState, humanCount: number): boolean {
  const latest = [...state.activeBranchIds].pop();
  if (latest === 'shell_people' || latest === 'wind_people') return isRedifferentiationSettled(state, humanCount);
  const isDeclineEra = latest === 'utopia_architect' || latest === 'bloodline_tyrant';
  if (isDeclineEra) {
    return humanCount <= Math.max(NEAR_EXTINCTION_HUMAN_COUNT, state.phasePeakHumans * DECLINE_GATE_RATIO);
  }
  if (computeEraTension(state) < ERA_CRITICAL_CHARGE) return false;
  // 衰退期（第VI期）へは、時代の張力に加えて文明の歪みが限界を超えたときだけ進む（CivilizationSystem）。
  // 食料が足り、統治が認められ、人が結びついている文明紀は、張力が満ちても持ちこたえる
  if (state.currentPhaseIdx === 3 && effectiveStrain(state) < STRAIN_DECLINE_THRESHOLD) {
    if (state.tick % CIV_REVIEW_INTERVAL === 0) noteHeldOut(state);
    return false;
  }
  return true;
}

/**
 * 再分化期（第VII期）の終わり：人間が一人もいなくなり、海・山へ還った元人間（死ねる者）も寿命を迎えて
 * LAST_WITNESS_COUNT 人まで減った時。そこに不死の個体が残っていれば、それが永劫残骸ルートの担い手になる。
 */
function isRedifferentiationSettled(state: SimulationWorldState, humanCount: number): boolean {
  if (humanCount > 0) return false;
  const mortalFormer = state.agents.filter((a) => a.formerHuman && !a.isLegend && !a.isImmortal).length;
  return mortalFormer <= LAST_WITNESS_COUNT;
}

/** フェーズ判定に渡す世界統計を集計する */
export function buildPhaseWorldStats(state: SimulationWorldState): PhaseWorldStats {
  const humans = state.agents.filter((a) => a.species === 'human' && !a.isLegend);
  const avgHumanHeritage =
    humans.length > 0 ? humans.reduce((acc, h) => acc + h.heritage, 0) / humans.length : 0;
  return {
    totalHybridsBorn: state.totalHybridsBorn,
    cycleHybridsBorn: state.cycleHybridsBorn,
    maxHumanPop: state.maxHumanPop,
    avgHumanHeritage,
    ticksInPhase: state.tick - state.phaseStartTick,
    cycleConflicts: state.cycleConflictsCount,
  };
}

/** effCharge トップ層から effCharge 比例の抽選で主人公を1名選ぶ */
function pickProtagonist(
  eligible: WorldAgent[],
  rng: SeededRandom
): { protagonist: WorldAgent; topPool: WorldAgent[] } {
  const sorted = [...eligible].sort((x, y) => y.effCharge - x.effCharge);
  const maxEff = sorted[0].effCharge;
  const topPool = sorted
    .filter((a) => a.effCharge >= Math.max(maxEff * 0.72, maxEff - 18))
    .slice(0, 10);

  const totalWeight = topPool.reduce((sum, a) => sum + Math.max(1, a.effCharge), 0);
  let roll = rng.range(0, totalWeight);
  let protagonist = topPool[0];
  for (const c of topPool) {
    roll -= Math.max(1, c.effCharge);
    if (roll <= 0) {
      protagonist = c;
      break;
    }
  }
  return { protagonist, topPool };
}

/** 分岐の weight に比例したシード乱数抽選（候補が1つなら乱数を消費しない） */
function pickWeightedBranch(
  branches: PhaseBranchDefinition[],
  rng: SeededRandom
): PhaseBranchDefinition {
  if (branches.length === 1) return branches[0];
  const weights = branches.map((b) => Math.max(0, b.weight ?? 1));
  const total = weights.reduce((x, y) => x + y, 0);
  if (total <= 0) return branches[0];
  let r = rng.next() * total;
  for (let i = 0; i < branches.length; i++) {
    r -= weights[i];
    if (r < 0) return branches[i];
  }
  return branches[branches.length - 1];
}

function selectByCheck(
  state: SimulationWorldState,
  phaseDef: PhaseDefinition,
  check: EligibleCheck,
  humanCount: number,
  worldStats: PhaseWorldStats,
  rng: SeededRandom
): PhaseCandidate | null {
  const eligible = state.agents.filter((a) => !a.isLegend && check(a, humanCount, worldStats));
  if (eligible.length === 0) return null;

  const { protagonist, topPool } = pickProtagonist(eligible, rng);

  const defaultBranch = phaseDef.branches[phaseDef.branches.length - 1];
  const specific = phaseDef.branches
    .slice(0, -1)
    .filter((b) => b.match(protagonist, worldStats));
  const branch = specific.length > 0 ? pickWeightedBranch(specific, rng) : defaultBranch;

  let candidate = protagonist;
  if (branch.canonSpecies && candidate.species !== branch.canonSpecies) {
    const canonMatch = topPool.find(
      (a) => a.species === branch.canonSpecies && branch.match(a, worldStats)
    );
    if (canonMatch) candidate = canonMatch;
  }
  return { candidate, branch };
}

/** 主条件 → （候補ゼロ時のみ）救済条件の順で主人公を選出し、その主人公に合う分岐を決める */
export function findPhaseCandidate(
  state: SimulationWorldState,
  phaseDef: PhaseDefinition,
  humanCount: number,
  rng: SeededRandom
): PhaseCandidate | null {
  const worldStats = buildPhaseWorldStats(state);
  const primary = selectByCheck(state, phaseDef, phaseDef.eligibleCheck, humanCount, worldStats, rng);
  if (primary || !phaseDef.fallbackEligibleCheck) return primary;
  return selectByCheck(
    state,
    phaseDef,
    phaseDef.fallbackEligibleCheck,
    humanCount,
    worldStats,
    rng
  );
}
