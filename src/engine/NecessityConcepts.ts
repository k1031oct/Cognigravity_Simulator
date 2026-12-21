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
import { getSpeciesDefinition, harvestProduct } from '../models/EcosystemGrid';
import { noteCausal } from './EmergenceMeter';
import { reachableBands } from './Harvesting';
import { bandAt } from '../models/Geography';
import { isSocialBeing } from '../models/SpeciesSociety';
import { CLOTHING_MATERIAL } from './Exposure';
import { experienceConcept } from './ConceptViews';
import { seesInstance } from './ConceptEmergence';
import { bumpInfoLearn } from './InfoLearnMeter';

const STORE_CAP = 5;
const STORE_EFFORT = 0.4;
/** 衣ひとつ分の材 */
const CLOTH_UNIT = 0.6;
/** 身をさらしているとみなす曝露 */
const EXPOSED = 0.2;

/**
 * 衣の材の溜め場の担い手が野から集める（材は担い手の種族の衣の材：人間 reeds・海の民 coral・山の民 mistMoss）。
 * 集める帯域は、担い手 keeper の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・道しるべ・修繕・補強・自立欲の採取・蓄え場・SelfProvision・goHarvest と同じ既存の判定。
 * 新しい半径・閾値・移動や旅・記憶・在庫は置いていない）だけ。手の届く帯域にその材の種がなければ、生態系の減少・inst.stock の変化・担い手の体力消費のどれも起こさない。
 * 手の届く帯域だった場合の既存の扱い（量0でも体力を1使う・inst.stock を STORE_CAP で切る）と値は変えていない。
 * 未接続：生態系のパッチは帯域の中の個々のx位置を持たない／担い手が実体 inst の場所自体に在場しているか／STORE_CAP で切れて蓄えに入らなかった分は生態系から減ったまま行き先がない。
 * 測定は storeForage: のキーで数える（判断には戻さない）。
 */
function forageForStore(state: SimulationWorldState, inst: ConceptInstance, keeper: WorldAgent): void {
  const material = CLOTHING_MATERIAL[keeper.species];
  const mk = `storeForage:${material}:`;
  const reach = reachableBands(keeper);
  const defs = state.ecosystem.species.map((sp) => ({ sp, d: getSpeciesDefinition(sp.speciesId) })).filter(({ d }) => d.product === material);
  const inReach = defs.some(({ d }) => reach.includes(d.band));
  const outBiomass = (): number => defs.reduce((t, { sp, d }) => (reach.includes(d.band) ? t : t + sp.patches.reduce((v, x) => v + x, 0)), 0);
  const out0 = outBiomass();
  const stock0 = inst.stock;
  const energy0 = keeper.energy;
  noteCausal(state, `${mk}試みた延べ（種族）:${keeper.species}`);
  noteCausal(state, `${mk}試みた延べ（本人の帯域）:${bandAt(keeper.x, keeper.y)}`);
  noteCausal(state, `${mk}手の届く帯域に${material}の種が${inReach ? '含まれていた' : '含まれていなかった'}`);
  const oops = 'storeForage:' + material + ':範囲外で起きた:生態系減少・蓄え・体力';
  if (!inReach) {
    // 手の届く帯域にその材の種がない：何も採らず、蓄えも体力も動かさない
    noteCausal(state, `${mk}手の届く範囲になく集めなかった`);
    if (outBiomass() < out0 - 1e-9 || inst.stock !== stock0 || keeper.energy !== energy0) noteCausal(state, oops);
    return;
  }
  const got = harvestProduct(
    state.ecosystem,
    material,
    STORE_EFFORT,
    (id, amount) => noteCausal(state, `${mk}採れた種の帯域別内訳（本人の帯域:種の帯域）:${bandAt(keeper.x, keeper.y)}:${getSpeciesDefinition(id).band}`, amount),
    reach
  );
  inst.stock = Math.min(STORE_CAP, inst.stock + got);
  keeper.energy -= 1;
  if (outBiomass() < out0 - 1e-9) noteCausal(state, oops);
  if (got <= 0) {
    noteCausal(state, `${mk}手の届く範囲だったが量0だった`);
    return;
  }
  noteCausal(state, `${mk}採れた件数（種族）:${keeper.species}`);
  noteCausal(state, `${mk}採れた件数（本人の帯域）:${bandAt(keeper.x, keeper.y)}`);
  noteCausal(state, `${mk}採れた量（計）`, got);
  const lost = stock0 + got - inst.stock;
  if (lost > 1e-9) noteCausal(state, `${mk}上限で切れて蓄えに入らなかった量（計。生態系からは減ったまま）`, lost);
}

export function runClothingStore(state: SimulationWorldState, inst: ConceptInstance, c: Concept, keeper: WorldAgent | undefined, r: number): void {
  const species = keeper?.species ?? c.inventorSpecies ?? 'human';
  if (keeper && inst.stock < STORE_CAP && keeper.energy > 30) forageForStore(state, inst, keeper);
  for (const a of state.agents) {
    if (inst.stock < CLOTH_UNIT) break;
    if (a.species !== species || !isSocialBeing(a) || a.exposureLevel < EXPOSED) continue;
    if (a.clothingSpecies === a.species && a.clothing >= 0.3) continue;
    if (Math.hypot(a.x - inst.x, a.y - inst.y) > r) continue;
    // 材を受け取るのは、溜め場をいま目にしている者だけ（2026-12-20 その11）
    if (!seesInstance(state, a, inst)) {
      bumpInfoLearn(state, '概念の効き目:衣の材の溜め場の近くにいたが目にしていない（受け取らない。延べ）');
      continue;
    }
    bumpInfoLearn(state, '概念の効き目:衣の材の溜め場を目にした者が衣を仕立てた');
    inst.stock -= CLOTH_UNIT;
    a.clothing = 0.8;
    a.clothingSpecies = a.species;
    state.necessities.clothingFromStore++;
    inst.uses++;
    inst.lastUseTick = state.tick;
    experienceConcept(state, a, c.id, 1);
  }
}
