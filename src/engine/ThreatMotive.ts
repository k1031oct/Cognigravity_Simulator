/**
 * 脅威が人里へ下りる動機を、その獣が自分の居る所（巣、巣がなければ出てくる所）で嗅いだ・見た局所の情報と、獣自身の体（飢え）から決める
 * （2026-12-20 脅威・空間の塊。棚卸し 025bb89 の A-脅威・空間 1）。
 *
 * - 嗅ぐ・見る範囲は、脅威の種類ごとの既存の知覚の距離 THREAT_DEFINITIONS[kind].sense（ThreatSense.preyWithin。人里で人を狙う時と同じ定義）
 * - 世界全体の集計（全員の蓄え÷食べた人間の数・水辺や森の近くにいる人の割合・浜近くの全員の思考の偏り・人間の数による繁栄・
 *   名簿の飢えの平均・獲物の台帳の減り・世界の社会の者の数による出現の抑え）は読まない。式の形と値（0.8＋0.4×割合、30人・60人、0.3 倍など）は以前のまま、
 *   入力だけを「その獣が嗅いだ人たち」に置き換えた
 * - 誰も嗅げなければ、割合・匂い・繁栄は 0（獣は何も知らない）。飢えだけで下りてくる種類は飢えのまま来る
 * 新しい閾値・確率・全体共有の値は置いていない。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { SeededRandom } from '../utils/prng';
import { DENSITY_BRAKE, DENSITY_BRAKE_HUMANS, THREAT_DEFINITIONS, isApexKind, isPredatorKind, type ThreatKind } from '../data/threats';
import { bandAt, nearestInLevels, levelOf, homelandX, homelandAtLevel } from '../models/Geography';
import { getSpeciesDefinition, preservedFoodTotal, rawFoodTotal } from '../models/EcosystemGrid';
import { isSocialBeing } from '../models/SpeciesSociety';
import { clamp } from '../utils/math';
import { availableIndividuals, type WildIndividual } from './WildPredators';
import { denPlace } from './space/ThreatDens';
import { preyWithin } from './ThreatSense';
import { bumpThreatSpace } from './ThreatSpaceMeter';

/** 繁栄として特異点獣を呼ぶのに要る人の数（以前の APEX_MIN_HUMANS と同じ値。いまは獣が嗅いだ人の数に掛かる） */
export const APEX_LOCAL_MIN = 30;

/** 出てくる獣（群れの先頭）と、その獣が居る所 */
export interface SpawnPlan {
  kind: ThreatKind;
  /** 野に生きる個体（③・④）は名簿から飢えた順。その種類でなければ null */
  individuals: WildIndividual[] | null;
  leader: WildIndividual | null;
  x: number;
  y: number;
  /** 巣から出る */
  fromDen: boolean;
}

const heldFood = (a: WorldAgent): number => rawFoodTotal(a.larder) + preservedFoodTotal(a.larder);

/** 出てくる所：巣のある個体は巣、なければ種類の既存の出現の帯の中（以前と同じ乱数の引き方） */
export function planSpawn(state: SimulationWorldState, kind: ThreatKind, rng: SeededRandom): SpawnPlan {
  const def = THREAT_DEFINITIONS[kind];
  const individuals = isPredatorKind(kind) || isApexKind(kind) ? availableIndividuals(state, kind) : null;
  const leader = individuals && individuals.length > 0 ? individuals[0] : null;
  let x = homelandX(rng.range(0.15, 0.85));
  // 出現の帯の段の場所（地形から。始まりの土地の中で、引いた x の線に最も近い所。homelandAtLevel）
  let y: number;
  ({ x, y } = homelandAtLevel(x, rng.range(def.spawnLevel[0], def.spawnLevel[1])));
  const den = leader ? denPlace(state, leader.denId) : null;
  if (den) {
    ({ x, y } = nearestInLevels(den.x, den.y, def.rangeLevel[0], def.rangeLevel[1]));
  }
  return { kind, individuals, leader, x, y, fromDen: den !== null };
}

/** その獣が居る所から嗅げる・見える社会の者（既存の脅威の知覚の距離 def.sense） */
export function sensedFrom(state: SimulationWorldState, plan: Pick<SpawnPlan, 'kind' | 'x' | 'y'>): WorldAgent[] {
  return preyWithin(state, plan.x, plan.y, THREAT_DEFINITIONS[plan.kind].sense, isSocialBeing);
}

const shareOf = (list: readonly WorldAgent[], pred: (a: WorldAgent) => boolean): number => (list.length > 0 ? list.filter(pred).length / list.length : 0);

/** 嗅いだ人たちの蓄えの匂い（嗅いだ人1人あたり。以前は世界全員の蓄え÷食べた人間の数） */
export function smellOf(list: readonly WorldAgent[]): number {
  if (list.length === 0) return 0;
  let held = 0;
  for (const a of list) held += heldFood(a);
  return clamp(held / list.length / 3, 0, 1);
}

function speciesFullness(state: SimulationWorldState, id: 'twobreath_crab'): number {
  const sp = state.ecosystem.species.find((s) => s.speciesId === id);
  if (!sp) return 1;
  const K = getSpeciesDefinition(id).carryingCapacity;
  return sp.patches.reduce((s, b) => s + b / K, 0) / sp.patches.length;
}

/**
 * 動機（0〜1）：その獣がいま居る所で嗅いだ人たちと、自分の飢えから。
 * sensed は sensedFrom の結果。leader は出てくる個体（名簿の種類でなければ null）
 */
export function localMotive(plan: SpawnPlan, sensed: readonly WorldAgent[], state: SimulationWorldState, tideLevel: number, mistLevel: number): number {
  const hunger = plan.leader ? plan.leader.hunger : 0;
  switch (plan.kind) {
    case 'salt_eel':
      if (!plan.leader) return 0;
      return clamp(hunger * (0.8 + 0.4 * shareOf(sensed, (a) => levelOf(a) > 0.6)), 0, 1) * (tideLevel > 0.55 ? 1 : 0.2);
    case 'scissor_shark':
      if (!plan.leader) return 0;
      return clamp(hunger * (0.8 + 0.4 * shareOf(sensed, (a) => levelOf(a) > 0.62)), 0, 1) * (tideLevel > 0.6 ? 1 : 0.15);
    case 'mist_wolf':
      if (!plan.leader) return 0;
      return clamp(hunger * (0.8 + 0.4 * shareOf(sensed, (a) => levelOf(a) < 0.42)), 0, 1) * (mistLevel > 0.45 ? 1 : 0.3);
    case 'rock_devourer':
    case 'abyss_wyrm': {
      if (!plan.leader) return 0;
      const n = sensed.length;
      const pros = n < APEX_LOCAL_MIN ? 0 : clamp((n - APEX_LOCAL_MIN) / 60, 0, 1) * (0.4 + 0.6 * smellOf(sensed));
      return pros * (0.5 + 0.5 * hunger);
    }
    case 'memory_jelly': {
      // 浜近く（平野と坩堝）に居て、クラゲが感じ取れる人の思考の偏り（w4 の過剰とノイズ）。人の内側を読むのは世界の設定（記憶クラゲは思考に引かれる）として残した
      if (tideLevel <= 0.6) return 0;
      let sum = 0;
      let k = 0;
      for (const a of sensed) {
        const b = bandAt(a.x, a.y);
        if (b !== 3 && b !== 4) continue;
        sum += Math.max(0, a.w[3] - 0.3) + a.noise / 250;
        k++;
      }
      return clamp((tideLevel - 0.6) / 0.4, 0, 1) * clamp(0.3 + 1.4 * (k > 0 ? sum / k : 0), 0, 1);
    }
    case 'twobreath_crab':
      // 坩堝の台帳（帯域の生き物の量。世界の物理）と、カニが居る所で嗅いだ蓄えの匂い
      return smellOf(sensed) * clamp(speciesFullness(state, 'twobreath_crab') / 0.6, 0, 1) * (tideLevel < 0.4 ? 1 : 0.15);
  }
}

/** 出現の抑え：その獣が嗅いだ人が少なければ（以前は世界の社会の者の数）、寄りつきにくい */
export const localBrake = (sensed: readonly WorldAgent[]): number => (sensed.length < DENSITY_BRAKE_HUMANS ? DENSITY_BRAKE : 1);

/** 測定のみ：動機を評価した（嗅いだ人の有無）・出てきた */
export function noteMotive(state: SimulationWorldState, plan: SpawnPlan, sensed: readonly WorldAgent[], spawned: boolean): void {
  if (spawned) bumpThreatSpace(state, `出現:出てきた（獣が居る所で嗅いだ人 ${sensed.length > 0 ? 'あり' : 'なし'}・${plan.fromDen ? '巣から' : '出現の帯から'}）`);
}
