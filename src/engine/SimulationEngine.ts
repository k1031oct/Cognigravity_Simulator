/**
 * シミュレーション進行中核エンジン SimulationEngine（DATA_FLOW.md v3.5 第4節パイプライン準拠）
 */

import type { ChronicleEntry } from '../models/types';
import type { SimulationWorldState } from '../models/WorldState';
import {
  appendWorldLog,
  computeEnvClocks,
  createInitialWorldState,
  isWarEraActive,
} from '../models/WorldState';
import { WorldAgent } from '../models/WorldAgent';
import type { WorldConfigRepository } from '../repositories/WorldConfigRepository';
import type { SimulationHistoryRepository } from '../repositories/SimulationHistoryRepository';
import { generateRandomSeed, SeededRandom } from '../utils/prng';
import { SpatialGrid } from '../utils/spatialGrid';
import { DEFAULT_WORLD_SCALE, scaleCount, type WorldScale } from '../data/worldScale';
import { addDerivedFigures } from './LegendForger';
import {
  checkProceduralEmergence,
  processRebellionAndAttacks,
  processRedifferentiation,
  processReproduction,
  updateWarExhaustion,
} from './WorldProcesses';
import {
  checkCultureAndFaithEmergence,
  processBiorhythmTransition,
  processPlaceGeneration,
  processWorldDecayAndHealing,
} from './WorldLifecycleProcesses';
import {
  processEnvironmentMaintenance,
  processLifeCycleAndFates,
} from './FateAndMortalityProcessor';
import { applyInheritedRelicFields } from './NamelessTravelers';
import { processEcologyAndSupply } from './IndustrySupplyChainEngine';
import { processConflictsAndCommunities } from './ConflictAndCommunityEngine';
import { processTerritories } from './TerritorySystem';
import { processSociety } from './SocietySystem';
import { processCivilization } from './CivilizationSystem';
import { processBelief } from './BeliefSystem';
import { forEachEconomy, withAgentEconomy } from './LocalEconomy';
import { reviewJobs } from './JobAssignment';
import { processFoodConsumptionAndRegime } from './PopulationCarryingCapacity';
import { processMissions } from './MissionSystem';
import { processThreats } from './ThreatSystem';
import { processInformation } from './InformationSituations';

export interface StepResult {
  forgedLegend: { forged: ChronicleEntry; oldId: number } | null;
  newCivilizationStarted: boolean;
}

export class SimulationEngine {
  private readonly configRepo: WorldConfigRepository;
  private readonly historyRepo: SimulationHistoryRepository;
  private state: SimulationWorldState;
  private rng: SeededRandom;
  /** ワールドの規模（広さと人口の目安）。initSimulation に規模を渡したときだけ変わる */
  private scale: WorldScale;
  /** 近くの相手探しの区切り。距離を実寸で扱う規模では人と人の距離が短いので、升目も細かくする */
  private agentGrid = new SpatialGrid<WorldAgent>(0.05);

  constructor(
    configRepo: WorldConfigRepository,
    historyRepo: SimulationHistoryRepository,
    initialSeed?: number,
    scale: WorldScale = DEFAULT_WORLD_SCALE
  ) {
    this.configRepo = configRepo;
    this.historyRepo = historyRepo;
    this.scale = scale;
    this.agentGrid = new SpatialGrid<WorldAgent>(scale.physicalDistances ? 0.02 : 0.05);
    const seed = initialSeed ?? generateRandomSeed();
    this.rng = new SeededRandom(seed);
    this.state = createInitialWorldState(seed, scale);
    this.initSimulation(seed);
  }

  /** 現在の世界状態を取得する */
  public getState(): SimulationWorldState {
    return this.state;
  }

  /** 指定シード（省略時は新ランダムシード）で世界を創世初期化する。規模を渡せば、その規模で創り直す */
  public initSimulation(customSeed?: number, scale?: WorldScale): void {
    if (scale) {
      this.scale = scale;
      this.agentGrid = new SpatialGrid<WorldAgent>(scale.physicalDistances ? 0.02 : 0.05);
    }
    const seed = customSeed ?? generateRandomSeed();
    this.rng.reset(seed);
    this.state = createInitialWorldState(seed, this.scale);
    this.historyRepo.clear();
    const natives = scaleCount(this.scale, 20);

    for (let i = 0; i < natives; i++) {
      this.state.agents.push(
        new WorldAgent(
          this.state.nextId++,
          'highlander',
          this.rng.range(0.10, 0.90),
          this.rng.range(0.08, 0.28),
          this.state,
          this.rng
        )
      );
    }
    for (let i = 0; i < natives; i++) {
      this.state.agents.push(
        new WorldAgent(
          this.state.nextId++,
          'abyssal',
          this.rng.range(0.10, 0.90),
          this.rng.range(0.68, 0.94),
          this.state,
          this.rng
        )
      );
    }

    for (let i = 0; i < scaleCount(this.scale, 14); i++) {
      this.state.reefNodes.push({
        x: this.rng.range(0.15, 0.85),
        y: this.rng.range(0.84, 0.96),
        size: this.rng.range(6, 12),
      });
      this.state.shiohakuNodes.push({
        x: this.rng.range(0.15, 0.85),
        y: this.rng.range(0.69, 0.78),
        value: this.rng.range(16, 26),
      });
    }
    this.state.sandArts.push(
      { x: 0.35, y: 0.16, life: 90 },
      { x: 0.68, y: 0.14, life: 75 }
    );

    appendWorldLog(
      this.state,
      `[World #${this.state.worldSeed}] 二元坩堝が創世されました。海と山の呼吸の狭間で、続く世界の歴史が始まります。`,
      'text-amber-300'
    );
    this.historyRepo.recordSnapshot(this.state);
  }

  /** 1ティック分のシミュレーションを進行させる */
  public step(): StepResult {
    const state = this.state;
    const rng = this.rng;
    state.tick++;

    const env = computeEnvClocks(state, true);
    updateWarExhaustion(state);
    const isWarEra = isWarEraActive(state);

    // 個体が多い規模では、近くの相手を探す空間の区切りをこのティックの初めの位置で作る
    if (state.agents.length >= state.scale.spatialIndexMinAgents) {
      this.agentGrid.rebuild(state.agents.slice());
      state.agentGrid = this.agentGrid;
    } else {
      state.agentGrid = null;
    }

    // 自分の倉庫と市場を持つ集落・街の人は、その倉庫と市場で暮らす（LocalEconomy）
    for (let i = 0; i < state.agents.length; i++) {
      const a = state.agents[i];
      if (state.hasLocalEconomies && a.species === 'human') withAgentEconomy(state, a, () => a.step(env, state, rng));
      else a.step(env, state, rng);
    }
    applyInheritedRelicFields(state);
    forEachEconomy(state, () => reviewJobs(state));
    processEcologyAndSupply(state, env.tideLevel, env.mistLevel);
    forEachEconomy(state, () => processFoodConsumptionAndRegime(state));
    processMissions(state, rng);
    processThreats(state, rng, env.tideLevel);
    processInformation(state, env);
    processConflictsAndCommunities(state, env.tideLevel);
    processTerritories(state);
    processSociety(state);
    processCivilization(state);
    processBelief(state);

    const newCivilizationStarted = processReproduction(state, this.configRepo, rng);
    const forgedLegend = checkProceduralEmergence(state, this.configRepo, rng);
    processRedifferentiation(state);
    processRebellionAndAttacks(state);
    processPlaceGeneration(state, this.configRepo, rng);
    processWorldDecayAndHealing(state, env);
    processBiorhythmTransition(state, env.tideLevel);
    checkCultureAndFaithEmergence(state);
    addDerivedFigures(state, this.configRepo, rng);

    processLifeCycleAndFates(state, rng, isWarEra);
    processEnvironmentMaintenance(state, rng, env.tideLevel, env.mistLevel, env.windLevel);

    this.historyRepo.recordSnapshot(state);
    return { forgedLegend, newCivilizationStarted };
  }

  /** 境界衝動＆文化反抗の手動刺激を与える */
  public stimulateTransgression(): { ok: boolean; message: string } {
    const state = this.state;
    if (state.legendStatuses['phase4_done']) {
      // 静寂期の刺激は越境再開を早める自然現象として機能させる
      processBiorhythmTransition(state, computeEnvClocks(state).tideLevel, true);
    }
    state.returnFailBoost = 0.45;
    state.mistBoost = 0.55;
    let affected = 0;
    for (const a of state.agents) {
      if (a.isLegend || a.legendState === 'remnant') continue;
      if (a.species !== 'human' && a.cycleState === 'home' && affected < 10) {
        a.cycleState = 'excursion';
        a.curiosity = 1.0;
        affected++;
      }
      if (!a.isRebel && this.rng.next() < 0.28) {
        a.rebellion += 38;
      }
      a.gainTransgression(8, state);
    }
    appendWorldLog(
      state,
      '【境界衝動＆反抗刺激】潮汐と霧が大きくうねり、越境と文化反抗の波が高まりました。',
      'text-amber-300'
    );
    return { ok: true, message: '境界衝動と文化反抗を刺激しました' };
  }
}
