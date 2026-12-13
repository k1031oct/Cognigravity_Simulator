/**
 * 記録庫モーダル ViewModel: RecordsViewModel（DATA_FLOW.md 準拠）
 *
 * 組織・統治・外交・年表・刻まれた記録を、ワールドログ（会話）とは別に一覧する。
 * 開いている間は、シミュレーションが進むのに合わせて1秒おきに中身を新しくする。
 */

import type { SimulationEngine } from '../engine/SimulationEngine';
import type { OrgRecordCategory } from '../data/organizations';
import { computeRecordsUiState, formatRecordsMarkdown, type RecordsTab, type RecordsUiState } from '../state/RecordsUiState';

export type RecordsStateListener = (state: RecordsUiState) => void;

const REFRESH_MS = 1000;

export class RecordsViewModel {
  private readonly engine: SimulationEngine;
  private readonly listeners = new Set<RecordsStateListener>();
  private isOpen = false;
  private tab: RecordsTab = 'organizations';
  private category: OrgRecordCategory | null = null;
  private lastRefresh = 0;
  private lastTick = -1;

  constructor(engine: SimulationEngine) {
    this.engine = engine;
  }

  public subscribe(listener: RecordsStateListener): () => void {
    this.listeners.add(listener);
    listener(this.compute());
    return () => this.listeners.delete(listener);
  }

  public openModal(): void {
    this.isOpen = true;
    this.emit();
  }

  public closeModal(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.emit();
  }

  public selectTab(tab: RecordsTab): void {
    this.tab = tab;
    this.emit();
  }

  public selectCategory(category: OrgRecordCategory | null): void {
    this.category = category;
    this.emit();
  }

  /** アニメーションフレームごとに呼ぶ。開いていて世界が進んでいれば、1秒おきに描き直す */
  public refreshIfOpen(now: number): void {
    if (!this.isOpen || now - this.lastRefresh < REFRESH_MS) return;
    if (this.engine.getState().tick === this.lastTick) return;
    this.emit(now);
  }

  /** 7項目それぞれの件数（ステータスのサイドメニューに出す） */
  public getCounts(): Record<RecordsTab, number> {
    return this.compute().counts;
  }

  public getCopyableMarkdown(): string {
    return formatRecordsMarkdown(this.engine.getState());
  }

  private compute(): RecordsUiState {
    return computeRecordsUiState(this.engine.getState(), this.isOpen, this.tab, this.category);
  }

  private emit(now = performance.now()): void {
    this.lastRefresh = now;
    this.lastTick = this.engine.getState().tick;
    const state = this.compute();
    for (const l of this.listeners) l(state);
  }
}
