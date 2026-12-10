/**
 * 必需品の圧力：曝露と、衣・住まい（docs/necessities-commerce-spec-2026-12-11.md 1章）
 *
 * 世界の物理として置くのは圧力だけ。寒さ（高み・深み・夜）・濃霧・濁り（分解者層の濁度）に身をさらすと体が削れる。
 * 種族ごとに耐えられるものが違う（海の民は深みの冷たさと濁りに強く、山の民は高みの寒さと霧に強い。人間は中間）。
 * 衣と住まいは配らない。削れが溜まると個体の失敗（曝露 exposure）になり、失敗と改善のサイクルの仮説として
 * 「衣を作る」「住まいを建てる」が試され、確かめられたものが語られ、概念として結晶する。
 *  - 衣：種族の材（人間はアシの繊維・海の民は塩晶珊瑚の塩の衣・山の民は霧吸い苔の霧除け）で作る。他種族の衣は効かない
 *  - 住まい：故郷に建てる（人間は黒木材・海の民は塩晶珊瑚・山の民は霧吸い苔）。そこにいる間は曝露を遮り、
 *    脅威の傷を和らげ、そこで生まれた子を守る。使わなくても傷み、崩れればなくなる
 * 乱数は使わない。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { EnvClocks, Species } from '../models/types';
import type { Dwelling } from '../models/NecessityTypes';
import type { EcoProduct } from '../data/ecologyAndIndustries';
import { harvestProduct } from '../models/EcosystemGrid';
import { turbidityAt } from '../models/DecomposerLayer';
import { isSocialBeing } from '../models/SpeciesSociety';
import { clamp } from '../utils/math';
import { encounterProblem } from './LearningCycle';

const EXPOSURE_INTERVAL = 4;
/** 身体がそのまま耐えられる曝露（これを越えた分が削る） */
const EXPOSURE_TOLERANCE = 0.25;
/** 曝露1（耐えられる分を越えた分）・1ティックあたりの体力の削れ */
const EXPOSURE_DAMAGE = 0.25;
/** 削れがこれだけ溜まると、曝露の失敗として気づく */
const STRAIN_FAILURE = 8;
/** 衣・住まいの守り */
const CLOTHING_GUARD = 0.55;
const GEAR_GUARD = 0.2;
const DWELLING_GUARD = 0.85;
const DWELLING_REACH = 0.03;
/** 擦り切れ・傷み（1ティックあたり） */
const CLOTHING_WEAR = 0.0006;
const DWELLING_WEAR = 0.00012;
/** 作る・建てるのに要る材（採取の手間）と、要る量 */
const CLOTHING_EFFORT = 1.2;
const CLOTHING_MIN = 0.5;
const DWELLING_EFFORT = 3;
const DWELLING_MIN = 2.5;

/** 種族ごとの耐え方（成分ごとの倍率）：高みの寒さ・深みの冷たさ・夜・濃霧・濁り */
const TOLERANCE: Record<Species, [number, number, number, number, number]> = {
  human: [1, 1, 1, 1, 1],
  abyssal: [1.2, 0.1, 0.5, 1.2, 0.3],
  highlander: [0.3, 1.5, 0.5, 0.25, 1.2],
};

/** 衣と住まいの材（種族の形） */
export const CLOTHING_MATERIAL: Record<Species, EcoProduct> = { human: 'reeds', abyssal: 'coral', highlander: 'mistMoss' };
export const DWELLING_MATERIAL: Record<Species, EcoProduct> = { human: 'materials', abyssal: 'coral', highlander: 'mistMoss' };

/** いまの場所と時刻の曝露（守りの前） */
export function rawExposure(state: SimulationWorldState, a: WorldAgent, env: Pick<EnvClocks, 'rhythmProgress' | 'mistLevel'>): number {
  const t = TOLERANCE[a.species];
  const altitude = a.y < 0.28 ? (0.28 - a.y) / 0.28 : 0;
  const deep = a.y > 0.84 ? (a.y - 0.84) / 0.16 : 0;
  const night = env.rhythmProgress < 0.22 || env.rhythmProgress > 0.62 ? 1 : 0;
  const mist = env.mistLevel > 0.45 && a.y < 0.5 ? (env.mistLevel - 0.45) / 0.55 : 0;
  const murk = Math.min(1, 2 * turbidityAt(state.ecosystem.decomposer, a.x, a.y));
  return 0.8 * altitude * t[0] + 0.8 * deep * t[1] + 0.3 * night * t[2] + mist * t[3] + murk * t[4];
}

/** 衣と防護具の守り（他種族の衣は効かない） */
export function coverOf(a: WorldAgent): number {
  const clothing = a.clothingSpecies === a.species ? a.clothing * CLOTHING_GUARD : 0;
  return clamp(clothing + (a.hasGear ? GEAR_GUARD : 0), 0, 0.8);
}

/** 住まいの中にいれば、その守り（0〜） */
export function shelterOf(a: WorldAgent): number {
  const d = a.dwelling;
  if (!d) return 0;
  return Math.hypot(a.x - d.x, a.y - d.y) <= DWELLING_REACH ? DWELLING_GUARD * d.integrity : 0;
}

/** 毎ティック：曝露で体が削れ、削れが溜まると失敗になる。衣は擦り切れ、住まいは傷む */
export function processExposure(state: SimulationWorldState, env: EnvClocks): void {
  const ns = state.necessities;
  const phase = state.tick % EXPOSURE_INTERVAL;
  const sample = state.tick % 100 === 0;
  // 住まいは家族で分け合う（親の住まいで生まれた子）。傷みは住まい1つにつき1回
  const worn = new Set<Dwelling>();
  for (const a of state.agents) {
    const d = a.dwelling;
    if (d) {
      if (!worn.has(d)) {
        worn.add(d);
        d.integrity -= DWELLING_WEAR;
        if (d.integrity <= 0) ns.dwellingsCollapsed[d.species]++;
      }
      if (d.integrity <= 0) a.dwelling = null;
    }
    if (sample && isSocialBeing(a)) {
      ns.samples[a.species]++;
      if (a.clothing > 0.1 && a.clothingSpecies === a.species) ns.clothedSamples[a.species]++;
      if (a.dwelling) ns.housedSamples[a.species]++;
    }
    if (a.id % EXPOSURE_INTERVAL !== phase) continue;
    const raw = rawExposure(state, a, env);
    const felt = raw * (1 - coverOf(a)) * (1 - shelterOf(a));
    a.exposureLevel += (felt - a.exposureLevel) * 0.25;
    if (raw > 0 && a.clothing > 0) a.clothing = Math.max(0, a.clothing - CLOTHING_WEAR * EXPOSURE_INTERVAL);
    const over = felt - EXPOSURE_TOLERANCE;
    if (over <= 0) continue;
    const damage = EXPOSURE_DAMAGE * over * EXPOSURE_INTERVAL;
    a.energy -= damage;
    ns.exposureDamage[a.species] += damage;
    a.exposureStrain += damage;
    if (a.exposureStrain >= STRAIN_FAILURE) {
      a.exposureStrain = 0;
      if (isSocialBeing(a)) {
        ns.exposureFailures[a.species]++;
        encounterProblem(state, a, a, 'exposure', false);
      }
    }
  }
}

/** 対策：衣を作る（種族の材を採って、その種族の形の衣を作る） */
export function makeClothing(state: SimulationWorldState, a: WorldAgent): boolean {
  if (a.energy < 20) return false;
  const got = harvestProduct(state.ecosystem, CLOTHING_MATERIAL[a.species], CLOTHING_EFFORT);
  a.energy -= 4;
  if (got < CLOTHING_MIN) {
    state.necessities.materialShort++;
    return false;
  }
  a.clothing = Math.min(1, 0.5 + got / (CLOTHING_EFFORT * 2));
  a.clothingSpecies = a.species;
  state.necessities.clothingMade[a.species]++;
  return true;
}

/** 対策：住まいを建てる（故郷に、種族の材で） */
export function buildDwelling(state: SimulationWorldState, a: WorldAgent): boolean {
  if (a.energy < 35 || (a.dwelling && a.dwelling.integrity > 0.6)) return false;
  const got = harvestProduct(state.ecosystem, DWELLING_MATERIAL[a.species], DWELLING_EFFORT);
  a.energy -= 12;
  if (got < DWELLING_MIN) {
    state.necessities.materialShort++;
    return false;
  }
  a.dwelling = { x: a.homeX, y: a.homeY, integrity: 1, species: a.species, builtTick: state.tick };
  state.necessities.dwellingsBuilt[a.species]++;
  return true;
}

/** 住まいの中で受ける脅威の傷は和らぐ（ThreatSystem・WildPredators から使う） */
export function shelterDamageFactor(a: WorldAgent): number {
  return 1 - 0.5 * shelterOf(a) / DWELLING_GUARD;
}
