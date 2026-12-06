/**
 * 長編編纂年代記モーダル ViewModel: ChronicleViewModel（DATA_FLOW.md 準拠）
 */

import type { SimulationEngine } from '../engine/SimulationEngine';
import {
  type ChronicleUiState,
  formatChronicleMarkdown,
} from '../state/ChronicleUiState';

export type ChronicleStateListener = (state: ChronicleUiState) => void;

export class ChronicleViewModel {
  private readonly engine: SimulationEngine;
  private readonly listeners = new Set<ChronicleStateListener>();
  private isOpen = false;
  private uiState: ChronicleUiState;

  constructor(engine: SimulationEngine) {
    this.engine = engine;
    this.uiState = this.computeUiState();
  }

  /** UI状態の購読を登録する */
  public subscribe(listener: ChronicleStateListener): () => void {
    this.listeners.add(listener);
    listener(this.uiState);
    return () => this.listeners.delete(listener);
  }

  /** モーダルを開く */
  public openModal(): void {
    this.isOpen = true;
    this.emitChange();
  }

  /** モーダルを閉じる */
  public closeModal(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.emitChange();
  }

  /** 開いている場合に最新の世界状態を反映する */
  public refreshIfOpen(): void {
    if (!this.isOpen) return;
    this.emitChange();
  }

  /** コピー用の長編年代記Markdown文字列を生成する */
  public getCopyableMarkdown(): string | null {
    const world = this.engine.getState();
    if (world.archivedChronicles.length + world.chronicleEntries.length === 0) return null;
    return formatChronicleMarkdown(this.computeUiState());
  }

  private computeUiState(): ChronicleUiState {
    const world = this.engine.getState();
    return {
      isOpen: this.isOpen,
      worldSeed: world.worldSeed,
      eraName: world.eraName,
      tick: world.tick,
      cycleCount: world.cycleCount,
      entries: [...world.archivedChronicles, ...world.chronicleEntries],
    };
  }

  private emitChange(): void {
    this.uiState = this.computeUiState();
    for (const listener of this.listeners) {
      listener(this.uiState);
    }
  }
}
