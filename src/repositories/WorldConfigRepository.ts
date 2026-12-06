/**
 * 世界設定・定数・フェーズ定義リポジトリ（DATA_FLOW.md 準拠）
 */

import type {
  FacilityDefinition,
  PhaseDefinition,
  Species,
} from '../models/types';
import {
  DAY_TICKS,
  FACILITIES,
  HUMAN_POPULATION_CAP,
  INITIAL_ERA_NAME,
  MAX_POPULATION,
  NAME_POOLS,
} from '../data/worldConstants';
import { PHASE_DEFINITIONS_1_TO_3 } from '../data/phaseDefinitionsPhase1To3';
import { PHASE_DEFINITIONS_4_TO_6 } from '../data/phaseDefinitionsPhase4To6';

export class WorldConfigRepository {
  private readonly phases: readonly PhaseDefinition[];

  constructor() {
    this.phases = [...PHASE_DEFINITIONS_1_TO_3, ...PHASE_DEFINITIONS_4_TO_6];
  }

  /** 全6フェーズ定義を取得する */
  public getAllPhases(): readonly PhaseDefinition[] {
    return this.phases;
  }

  /** 指定インデックスのフェーズ定義を取得する */
  public getPhaseByIndex(index: number): PhaseDefinition | undefined {
    return this.phases[index];
  }

  /** 全6施設マスター定義を取得する */
  public getFacilities(): readonly FacilityDefinition[] {
    return FACILITIES;
  }

  /** 指定種族の名前候補プールを取得する */
  public getNamePool(species: Species): readonly string[] {
    return NAME_POOLS[species] ?? NAME_POOLS.human;
  }

  /** 基本シミュレーション定数を取得する */
  public getConstants(): {
    dayTicks: number;
    maxPopulation: number;
    humanPopulationCap: number;
    initialEraName: string;
  } {
    return {
      dayTicks: DAY_TICKS,
      maxPopulation: MAX_POPULATION,
      humanPopulationCap: HUMAN_POPULATION_CAP,
      initialEraName: INITIAL_ERA_NAME,
    };
  }
}
