/**
 * シミュレーター画面の不変UI状態モデル SimulatorUiState（DATA_FLOW.md 第3節準拠）
 */

import type { EnvClocks, HistoryRecord, SimulationLogEntry } from '../models/types';
import type { SimulationWorldState } from '../models/WorldState';
import { computeEnvClocks } from '../models/WorldState';
import type { WorldConfigRepository } from '../repositories/WorldConfigRepository';
import type { SimulationHistoryRepository } from '../repositories/SimulationHistoryRepository';
import { BEATS_PER_YEAR } from '../data/timeScale';
import { clamp } from '../utils/math';
import { FOOD_REGIME_LABELS } from '../engine/PopulationCarryingCapacity';
import { personName } from '../data/organizations';
import { personRenown } from '../engine/Renown';
import { POLICIES } from '../models/PlayerTypes';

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

/** 年代記に記された偉人（直近6件）のカード表示データ */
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
  /** 設定「一日の早さ」（動作 1 Tick で進む暦秒） */
  dayPace: number;
  /** 一括実行の進み（0〜1。実行中でなければ null） */
  bulkProgress: number | null;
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
  /** 投入中のプレイヤー（選んでいればその人、なければ最後に投入して世界にいる人）の 方針・資産・食料・体力 */
  playerSummary: { policy: string; agentId: number; wealth: number; satiety: number; energy: number } | null;
  /** 世界の総人口（最新の記録） */
  totalPop: number;
}

/**
 * 現在のドメイン状態とリポジトリから SimulatorUiState を構築する
 */
export function buildSimulatorUiState(params: {
  activeTab: AppTabMode;
  running: boolean;
  speed: number;
  bulkProgress: number | null;
  toastMessage: string | null;
  worldState: SimulationWorldState;
  configRepo: WorldConfigRepository;
  historyRepo: SimulationHistoryRepository;
}): SimulatorUiState {
  const { activeTab, running, speed, bulkProgress, toastMessage, worldState, configRepo, historyRepo } = params;
  const envClocks = computeEnvClocks(worldState, false);
  const { maxPopulation } = configRepo.getConstants();
  const SLOT_COUNT = 6;

  let selectedAgent: SelectedAgentUiData | null = null;
  if (worldState.selectedId !== null) {
    const target = worldState.agents.find((a) => a.id === worldState.selectedId);
    if (target) {
      selectedAgent = {
        id: target.id,
        displayName: `${personName(worldState.worldSeed, target.id)}（#${target.id}）`,
        speciesLabel: `(${target.getOriginLabel()})`,
        role: target.role,
        scaleText: `${target.scaleFactor.toFixed(1)}x (${Math.round(target.scaleCharge)}/100)`,
        scalePercent: clamp(target.scaleCharge, 0, 100),
        energyText: `${(target.age / BEATS_PER_YEAR).toFixed(1)}/${(target.maxAge / BEATS_PER_YEAR).toFixed(1)}年 | ${Math.round(target.energy)}`,
        energyPercent: clamp(target.energy, 0, 100),
        noiseText: `${Math.round(target.rebellion)} / ${Math.round(target.noise)}`,
        rebellionPercent: clamp(target.rebellion, 0, 100),
        heritagePosture: `${target.isRebel ? '文化反抗(異端)' : '文化遵守'} | 語る人${personRenown(worldState, target)} | 不満${Math.round(target.grievance)} | 熱量${target.zeal.toFixed(2)}`,
        artifactName: worldState.worldObjects.find((o) => o.id === target.heldObjectId)?.name ?? 'なし',
        w12Text: `${target.w[0].toFixed(2)} / ${target.w[1].toFixed(2)}`,
        w34Text: `${target.w[2].toFixed(2)} / ${target.w[3].toFixed(2)}`,
        intent: target.intent,
      };
    }
  }

  const recent = [...worldState.archivedChronicles, ...worldState.chronicleEntries].slice(-SLOT_COUNT).reverse();
  const legendSlots: LegendCardSlotUiData[] = Array.from({ length: SLOT_COUNT }, (_, i) => {
    const entry = recent[i];
    if (entry) {
      const told = entry.status === 'told';
      return {
        phaseIndex: i,
        phaseCode: `第${entry.cycleNumber}文明紀・${entry.phaseCode.replace(/^第\d+文明紀：/, '')}`,
        isForged: true,
        isNext: false,
        badgeText: told ? '語られている' : '忘れられた',
        badgeClass: told ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-700/70 text-slate-300',
        fullName: entry.fullName,
        eraShortTitle: entry.eraTitle.split('：')[1] || entry.eraTitle,
        artifactName: entry.artifactName,
        color: entry.color,
      };
    }
    return {
      phaseIndex: i,
      phaseCode: '―',
      isForged: false,
      isNext: i === recent.length,
      badgeText: i === recent.length ? '語られ待ち…' : '未記載',
      badgeClass: i === recent.length ? 'text-sky-400' : 'text-slate-600',
      fullName: '？？？',
      eraShortTitle: i === recent.length ? '語られるから語られる輪に入った人・物が年代記に記されます' : '',
      artifactName: '',
      color: '#64748b',
    };
  });

  // 投入中のプレイヤー：選んだ個体がプレイヤーならその人、なければ最後に投入されていまも世界にいる人
  const live = worldState.agents.filter((a) => a.player);
  const sel = live.find((a) => a.id === worldState.selectedId);
  const lastRec = [...worldState.players.list].reverse().find((r) => r.endedTick === null && live.some((a) => a.id === r.agentId));
  const pa = sel ?? (lastRec ? live.find((a) => a.id === lastRec.agentId) : undefined);
  const playerSummary = pa?.player
    ? { policy: POLICIES[pa.player].label, agentId: pa.id, wealth: pa.wealth, satiety: pa.satiety, energy: pa.energy }
    : null;
  const latest = historyRepo.getLatestRecord();

  return {
    activeTab,
    bulkProgress,
    playerSummary,
    totalPop: latest?.totalPop ?? worldState.agents.length,
    worldSeed: worldState.worldSeed,
    tick: worldState.motionTick,
    dayPace: worldState.dayPace,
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
