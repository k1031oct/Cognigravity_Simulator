/**
 * シミュレーター画面の不変UI状態モデル SimulatorUiState（DATA_FLOW.md 第3節準拠）
 */

import type {
  EnvClocks,
  HistoryRecord,
  LegendRecordStatus,
  SimulationLogEntry,
} from '../models/types';
import type { SimulationWorldState } from '../models/WorldState';
import { computeEnvClocks } from '../models/WorldState';
import type { WorldConfigRepository } from '../repositories/WorldConfigRepository';
import type { SimulationHistoryRepository } from '../repositories/SimulationHistoryRepository';
import { clamp } from '../utils/math';
import { FOOD_REGIME_LABELS } from '../engine/PopulationCarryingCapacity';

export type AppTabMode = 'simulator' | 'lore';

/** 選択中個体のインスペクタ表示データ */
export interface SelectedAgentUiData {
  id: number;
  displayName: string;
  speciesLabel: string;
  role: string;
  scaleText: string;
  scalePercent: number;
  energyText: string;
  energyPercent: number;
  noiseText: string;
  rebellionPercent: number;
  heritagePosture: string;
  artifactName: string;
  w12Text: string;
  w34Text: string;
  intent: string;
}

/** 6つのフェーズ偉人カードスロット表示データ */
export interface LegendCardSlotUiData {
  phaseIndex: number;
  phaseCode: string;
  isForged: boolean;
  isNext: boolean;
  badgeText: string;
  badgeClass: string;
  fullName: string;
  eraShortTitle: string;
  artifactName: string;
  color: string;
}

/** シミュレーター全体UI状態 */
export interface SimulatorUiState {
  activeTab: AppTabMode;
  worldSeed: number;
  tick: number;
  cycleCount: number;
  running: boolean;
  speed: number;
  eraName: string;
  chronicleCount: number;
  maxPopulation: number;
  envClocks: EnvClocks;
  sandArtCount: number;
  dispersedCount: number;
  /** 食料局面の表示名（v3_5.md 第4節） */
  foodRegimeLabel: string;
  latestMetrics: HistoryRecord | null;
  recentHistory: readonly HistoryRecord[];
  selectedAgent: SelectedAgentUiData | null;
  legendSlots: readonly LegendCardSlotUiData[];
  logs: readonly SimulationLogEntry[];
  toastMessage: string | null;
}

/**
 * 現在のドメイン状態とリポジトリから SimulatorUiState を構築する
 */
export function buildSimulatorUiState(params: {
  activeTab: AppTabMode;
  running: boolean;
  speed: number;
  toastMessage: string | null;
  worldState: SimulationWorldState;
  configRepo: WorldConfigRepository;
  historyRepo: SimulationHistoryRepository;
}): SimulatorUiState {
  const { activeTab, running, speed, toastMessage, worldState, configRepo, historyRepo } = params;
  const envClocks = computeEnvClocks(worldState, false);
  const { maxPopulation } = configRepo.getConstants();
  const phases = configRepo.getAllPhases();

  let selectedAgent: SelectedAgentUiData | null = null;
  if (worldState.selectedId !== null) {
    const target = worldState.agents.find((a) => a.id === worldState.selectedId);
    if (target) {
      selectedAgent = {
        id: target.id,
        displayName: target.name || `個体 #${target.id}`,
        speciesLabel: `(${target.getOriginLabel()})`,
        role: target.role,
        scaleText: `${target.scaleFactor.toFixed(1)}x (${Math.round(target.scaleCharge)}/100)`,
        scalePercent: clamp(target.scaleCharge, 0, 100),
        energyText: `${target.age}/${target.maxAge} | ${Math.round(target.energy)}`,
        energyPercent: clamp(target.energy, 0, 100),
        noiseText: `${Math.round(target.rebellion)} / ${Math.round(target.noise)}`,
        rebellionPercent: clamp(target.rebellion, 0, 100),
        heritagePosture: target.isRebel ? '文化反抗(異端)' : '文化遵守',
        artifactName: target.artifactName || 'なし',
        w12Text: `${target.w[0].toFixed(2)} / ${target.w[1].toFixed(2)}`,
        w34Text: `${target.w[2].toFixed(2)} / ${target.w[3].toFixed(2)}`,
        intent: target.intent,
      };
    }
  }

  const legendSlots: LegendCardSlotUiData[] = phases.map((phaseDef, i) => {
    const entry = worldState.chronicleEntries[i];
    if (entry) {
      const st = worldState.legendStatuses[entry.entryId] as LegendRecordStatus | undefined;
      let badgeText = '降臨中';
      let badgeClass = 'bg-amber-500/20 text-amber-300';
      if (st === 'remnant') {
        badgeText = '遺物残留';
        badgeClass = 'bg-cyan-500/20 text-cyan-300';
      } else if (st === 'completed') {
        badgeText = '完結・退場';
        badgeClass = 'bg-slate-700/70 text-slate-300';
      }
      return {
        phaseIndex: i,
        phaseCode: entry.phaseCode,
        isForged: true,
        isNext: false,
        badgeText,
        badgeClass,
        fullName: entry.fullName,
        eraShortTitle: entry.eraTitle.split('：')[1] || entry.eraTitle,
        artifactName: entry.artifactName,
        color: entry.color,
      };
    }

    const isNext = i === worldState.currentPhaseIdx;
    return {
      phaseIndex: i,
      phaseCode: phaseDef.phaseCode,
      isForged: false,
      isNext,
      badgeText: isNext ? '特異点蓄積中…' : '未確定',
      badgeClass: isNext ? 'text-sky-400' : 'text-slate-600',
      fullName: '？？？',
      eraShortTitle: isNext
        ? '昇格したモブの出自と偏差(W)により分岐します'
        : '前の時代の帰結待ち',
      artifactName: '',
      color: '#64748b',
    };
  });

  return {
    activeTab,
    worldSeed: worldState.worldSeed,
    tick: worldState.tick,
    cycleCount: worldState.cycleCount,
    running,
    speed,
    eraName: worldState.eraName,
    chronicleCount: worldState.archivedChronicles.length + worldState.chronicleEntries.length,
    maxPopulation,
    envClocks,
    sandArtCount: worldState.sandArts.length,
    dispersedCount: worldState.dispersedCount,
    foodRegimeLabel: FOOD_REGIME_LABELS[worldState.foodRegime],
    latestMetrics: historyRepo.getLatestRecord(),
    recentHistory: historyRepo.getRecentRecords(160),
    selectedAgent,
    legendSlots,
    logs: worldState.logs,
    toastMessage,
  };
}
