/**
 * シミュレーター制御 ViewModel: SimulatorViewModel（DATA_FLOW.md 準拠）
 */

import { getWorldScale } from '../data/worldScale';
import type { SimulationWorldState } from '../models/WorldState';
import type { SimulationEngine } from '../engine/SimulationEngine';
import type { WorldConfigRepository } from '../repositories/WorldConfigRepository';
import type { SimulationHistoryRepository } from '../repositories/SimulationHistoryRepository';
import {
  type AppTabMode,
  buildSimulatorUiState,
  type SimulatorUiState,
} from '../state/SimulatorUiState';

export type SimulatorStateListener = (uiState: SimulatorUiState, worldState: SimulationWorldState) => void;

const SPEED_OPTIONS = [1, 2, 4] as const;

export class SimulatorViewModel {
  private readonly engine: SimulationEngine;
  private readonly configRepo: WorldConfigRepository;
  private readonly historyRepo: SimulationHistoryRepository;
  private readonly listeners = new Set<SimulatorStateListener>();

  private activeTab: AppTabMode = 'simulator';
  private running = false;
  private speed = 1;
  private readonly stepIntervalMs = 80;
  private lastStepTimestamp = 0;
  private toastMessage: string | null = null;
  private uiState: SimulatorUiState;

  constructor(
    engine: SimulationEngine,
    configRepo: WorldConfigRepository,
    historyRepo: SimulationHistoryRepository
  ) {
    this.engine = engine;
    this.configRepo = configRepo;
    this.historyRepo = historyRepo;
    this.uiState = this.computeUiState();
  }

  /** UI状態の購読を登録する */
  public subscribe(listener: SimulatorStateListener): () => void {
    this.listeners.add(listener);
    listener(this.uiState, this.engine.getState());
    return () => this.listeners.delete(listener);
  }

  /** 現在の UI スナップショットを取得する */
  public getUiState(): SimulatorUiState {
    return this.uiState;
  }

  /** 現在のドメイン状態を取得する（Canvas高速描画参照用） */
  public getWorldState(): SimulationWorldState {
    return this.engine.getState();
  }

  /** タブ（シミュレーター / ロアWiki）を切り替える */
  public setActiveTab(tab: AppTabMode): void {
    if (this.activeTab === tab) return;
    this.activeTab = tab;
    this.emitChange();
  }

  /** 再生 / 一時停止をトグルする */
  public toggleRunning(nowMs: number): void {
    this.running = !this.running;
    if (this.running) {
      this.lastStepTimestamp = nowMs;
    }
    this.emitChange();
  }

  /** 再生速度（1x → 2x → 4x）を切り替える */
  public cycleSpeed(): void {
    const idx = SPEED_OPTIONS.indexOf(this.speed as 1 | 2 | 4);
    this.speed = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    this.emitChange();
  }

  /** 指定ティック数（デフォルト300T）を一括早送りする */
  public fastForward(ticks = 300): void {
    for (let k = 0; k < ticks; k++) {
      this.engine.step();
    }
    const count = this.engine.getState().chronicleEntries.length;
    this.notifyToast(`${ticks}ティック分の歴史を進めました（現在の鋳造偉人: ${count}名）`);
  }

  /** 新しい世界（シード指定があればそのシード、なければランダムシード）を創世する */
  public resetWorld(customSeed?: number, scaleId?: string): void {
    this.running = false;
    const scale = scaleId !== undefined ? getWorldScale(scaleId) : undefined;
    this.engine.initSimulation(customSeed, scale);
    const state = this.engine.getState();
    const seed = state.worldSeed;
    this.notifyToast(
      (customSeed !== undefined
        ? `シード #${seed} の世界線を完全再現モードで創世しました`
        : `新たな世界線 #${seed} を創世しました`) + `（${state.scale.label}）`
    );
  }

  /** 境界衝動＆文化反抗を刺激する */
  public stimulateTransgression(): void {
    const res = this.engine.stimulateTransgression();
    this.notifyToast(res.message);
  }

  /** 正規化クリック座標 (cx, cy) から最も近い個体を選択する */
  public selectAgentAt(cx: number, cy: number, pickRadius = 0.045): void {
    const world = this.engine.getState();
    let closestId: number | null = null;
    let minDist = pickRadius;
    for (const a of world.agents) {
      const d = Math.hypot(a.x - cx, a.y - cy);
      if (d < minDist) {
        minDist = d;
        closestId = a.id;
      }
    }
    world.selectedId = closestId;
    this.emitChange();
  }

  /** イベントログをクリアする */
  public clearLogs(): void {
    this.engine.getState().logs = [];
    this.emitChange();
  }

  /** 35列時系列CSV文字列と推奨ファイル名を生成する */
  public buildCsvExport(): { filename: string; content: string } | null {
    if (this.historyRepo.getAllRecords().length === 0) return null;
    const world = this.engine.getState();
    const content = this.historyRepo.exportToCsvString();
    const filename = `procedural_world_${world.worldSeed}_tick_${world.tick}.csv`;
    return { filename, content };
  }

  /** requestAnimationFrame ループから毎フレーム呼ばれる進行ティック処理 */
  public onAnimationFrame(timestampMs: number): void {
    if (!this.running) return;
    const interval = this.stepIntervalMs / this.speed;
    if (timestampMs - this.lastStepTimestamp >= interval) {
      const stepRes = this.engine.step();
      this.lastStepTimestamp = timestampMs;
      if (stepRes.forgedLegend) {
        this.toastMessage = `🎭 個体#${stepRes.forgedLegend.oldId}が「${stepRes.forgedLegend.forged.fullName}」へ昇格！`;
      } else {
        this.toastMessage = null;
      }
      this.emitChange();
    }
  }

  /** トースト通知メッセージをセットして状態を発行する */
  public notifyToast(message: string): void {
    this.toastMessage = message;
    this.emitChange();
    this.toastMessage = null;
  }

  private computeUiState(): SimulatorUiState {
    return buildSimulatorUiState({
      activeTab: this.activeTab,
      running: this.running,
      speed: this.speed,
      toastMessage: this.toastMessage,
      worldState: this.engine.getState(),
      configRepo: this.configRepo,
      historyRepo: this.historyRepo,
    });
  }

  private emitChange(): void {
    this.uiState = this.computeUiState();
    const world = this.engine.getState();
    for (const listener of this.listeners) {
      listener(this.uiState, world);
    }
  }
}
