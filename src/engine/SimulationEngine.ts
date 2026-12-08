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
import { reviewJobs } from './JobAssignment';
import { processFoodConsumptionAndRegime } from './PopulationCarryingCapacity';
import { processMissions } from './MissionSystem';
import { processThreats } from './ThreatSystem';
import { processInformation } from './InformationPropagation';

export interface StepResult {
  forgedLegend: { forged: ChronicleEntry; oldId: number } | null;
  newCivilizationStarted: boolean;
}

export class SimulationEngine {
  private readonly configRepo: WorldConfigRepository;
  private readonly historyRepo: SimulationHistoryRepository;
  private state: SimulationWorldState;
  private rng: SeededRandom;

  constructor(
    configRepo: WorldConfigRepository,
    historyRepo: SimulationHistoryRepository,
    initialSeed?: number
  ) {
    this.configRepo = configRepo;
    this.historyRepo = historyRepo;
    const seed = initialSeed ?? generateRandomSeed();
    this.rng = new SeededRandom(seed);
    this.state = createInitialWorldState(seed);
    this.initSimulation(seed);
  }

  /** 現在の世界状態を取得する */
  public getState(): SimulationWorldState {
    return this.state;
  }

  /** 指定シード（省略時は新ランダムシード）で世界を創世初期化する */
  public initSimulation(customSeed?: number): void {
    const seed = customSeed ?? generateRandomSeed();
    this.rng.reset(seed);
    this.state = createInitialWorldState(seed);
    this.historyRepo.clear();

    for (let i = 0; i < 20; i++) {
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
    for (let i = 0; i < 20; i++) {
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

    for (let i = 0; i < 14; i++) {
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

    for (let i = 0; i < state.agents.length; i++) {
      state.agents[i].step(env, state, rng);
    }
    applyInheritedRelicFields(state);
    reviewJobs(state);
    processEcologyAndSupply(state, env.tideLevel, env.mistLevel);
    processFoodConsumptionAndRegime(state);
    processMissions(state, rng);
    processThreats(state, rng, env.tideLevel);
    processInformation(state, env);
    processConflictsAndCommunities(state, env.tideLevel);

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
