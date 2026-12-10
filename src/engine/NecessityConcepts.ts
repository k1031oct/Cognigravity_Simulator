/**
 * 必需品の概念の働き（docs/necessities-commerce-spec-2026-12-11.md 1章）
 *
 * 衣・住まいは配らない。曝露の失敗が溜まった知性の高い人が「場所に溜める×物に持たせる」を思いつくと、
 * それは衣の材の溜め場として働く：担い手が自分の種族の衣の材を野から集めて溜め、
 * 身をさらして衣を持たない同じ種族の近くの者が、そこで材を受け取って衣を仕立てる（他種族の材は使えない）。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Concept, ConceptInstance } from '../models/LearningTypes';
import { harvestProduct } from '../models/EcosystemGrid';
import { isSocialBeing } from '../models/SpeciesSociety';
import { CLOTHING_MATERIAL } from './Exposure';
import { experienceConcept } from './ConceptViews';

const STORE_CAP = 5;
const STORE_EFFORT = 0.4;
/** 衣ひとつ分の材 */
const CLOTH_UNIT = 0.6;
/** 身をさらしているとみなす曝露 */
const EXPOSED = 0.2;

export function runClothingStore(state: SimulationWorldState, inst: ConceptInstance, c: Concept, keeper: WorldAgent | undefined, r: number): void {
  const species = keeper?.species ?? c.inventorSpecies ?? 'human';
  if (keeper && inst.stock < STORE_CAP && keeper.energy > 30) {
    inst.stock = Math.min(STORE_CAP, inst.stock + harvestProduct(state.ecosystem, CLOTHING_MATERIAL[species], STORE_EFFORT));
    keeper.energy -= 1;
  }
  for (const a of state.agents) {
    if (inst.stock < CLOTH_UNIT) break;
    if (a.species !== species || !isSocialBeing(a) || a.exposureLevel < EXPOSED) continue;
    if (a.clothingSpecies === a.species && a.clothing >= 0.3) continue;
    if (Math.hypot(a.x - inst.x, a.y - inst.y) > r) continue;
    inst.stock -= CLOTH_UNIT;
    a.clothing = 0.8;
    a.clothingSpecies = a.species;
    state.necessities.clothingFromStore++;
    inst.uses++;
    inst.lastUseTick = state.tick;
    experienceConcept(state, a, c.id, 1);
  }
}
