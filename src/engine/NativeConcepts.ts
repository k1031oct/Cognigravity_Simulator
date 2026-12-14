/**
 * 海・山の民の生理が動機になった概念の効き目（3種族の社会形成。ConceptEmergence の部品の組み合わせ）
 *
 * 効き目は概念の種類ではなく部品の組み合わせで決まる、という原則は人間の概念と同じ。動機（問題の単位）が
 * 海・山の民の生理である時、溜め場は野から集めるのではなく、近くの者が抱えたもの（濁り・持ち物）を溜める。
 *  - 濁り・排出の滞りが動機の溜め場：近くの海の民が溜まった濁りを置いていく（潮珀として溜まる）。
 *    運び物があれば、担い手が溜まった潮珀を人の倉庫（鋳造の素材）へ運ぶ
 *  - 戒律との摩擦が動機の溜め場：近くの山の民が持ってしまった塩貨を置いていく（誰のものでもない置き場）。
 *    運び物があれば、担い手が近くのいちばん貧しい者へ配る
 *  - 当番×集いの日が、潮のずれ・風化の停滞を動機に立った：集いの日に、取り残された近くの海・山の民が集まって休む
 * それ以外の組み合わせ（溜めるものがない・配る手がない）は効かず、試しの終わりに廃れる。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Concept, ConceptInstance } from '../models/LearningTypes';
import { ABYSSAL_SHED_NOISE } from '../data/worldConstants';
import { conceptRadius, useInstance } from './ConceptEmergence';
import { experienceConcept } from './ConceptViews';
import { isSocialBeing } from '../models/SpeciesSociety';

const CACHE_CAP = 5;
/** 1回に置いていく濁りと、それが溜め場に溜まる量 */
const MURK_DEPOSIT = 6;
const MURK_TO_STOCK = 0.25;
/** 置いていく塩貨の下限 */
const COIN_DEPOSIT_MIN = 2;
/** 担い手が1回に運ぶ量 */
const CARRY_PER_TRIP = 1;
/** 集いの日に取り残された者が取り戻す体力 */
const GATHER_REST = 15;

export function runNativeStore(state: SimulationWorldState, inst: ConceptInstance, c: Concept, keeper: WorldAgent | undefined, carry: boolean): void {
  const r = conceptRadius(state);
  const murk = c.motiveUnit === 'murk' || c.motiveUnit === 'shed';
  const vow = c.motiveUnit === 'vow';
  if (!murk && !vow) return;
  for (const a of state.agents) {
    if (murk && inst.stock >= CACHE_CAP) break;
    if (!isSocialBeing(a) || Math.hypot(a.x - inst.x, a.y - inst.y) > r) continue;
    if (murk && a.species === 'abyssal' && a.noise >= ABYSSAL_SHED_NOISE) {
      a.noise -= MURK_DEPOSIT;
      inst.stock = Math.min(CACHE_CAP, inst.stock + MURK_TO_STOCK);
      useInstance(state, inst, 'murk_store', [a]);
      experienceConcept(state, a, c.id, 1);
    } else if (vow && a.species === 'highlander' && a.wealth >= COIN_DEPOSIT_MIN) {
      inst.stock = Math.min(CACHE_CAP * 10, inst.stock + a.wealth);
      a.dayExemptLoss += a.wealth;
      a.wealth = 0;
      useInstance(state, inst, 'vow_store', [a]);
      experienceConcept(state, a, c.id, 1);
    }
  }
  if (!carry || !keeper || keeper.energy <= 30 || inst.stock < CARRY_PER_TRIP) return;
  if (murk) {
    // 溜まった潮珀を運ぶ人の手元へ：人間の鋳造師が買えば塩貨の素材になる（種族を越えた物の流れ。倉庫はない）
    inst.stock -= CARRY_PER_TRIP;
    keeper.larder.rawShiohaku += CARRY_PER_TRIP;
    keeper.energy -= 1;
    return;
  }
  // 置き場の塩貨を、近くのいちばん貧しい者へ（種族を問わない）
  let poorest: WorldAgent | null = null;
  for (const a of state.agents) {
    if (a === keeper || !isSocialBeing(a) || a.species === 'highlander' || Math.hypot(a.x - inst.x, a.y - inst.y) > r * 2) continue;
    if (!poorest || a.wealth < poorest.wealth || (a.wealth === poorest.wealth && a.id < poorest.id)) poorest = a;
  }
  if (!poorest) return;
  const gift = Math.min(inst.stock, 5);
  inst.stock -= gift;
  poorest.wealth += gift;
  keeper.energy -= 1;
}

export function runStrandedGathering(state: SimulationWorldState, inst: ConceptInstance, c: Concept): void {
  const r = conceptRadius(state) * 2;
  for (const a of state.agents) {
    if (a.species === 'human' || a.strandedCycles <= 0 || Math.hypot(a.x - inst.x, a.y - inst.y) > r) continue;
    a.energy = Math.min(100, a.energy + GATHER_REST);
    useInstance(state, inst, 'stranded_gathering', [a]);
    experienceConcept(state, a, c.id, 1);
  }
}
