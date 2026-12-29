/**
 * シミュレーター制御 ViewModel: SimulatorViewModel（DATA_FLOW.md 準拠）
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { SimulationEngine } from '../engine/SimulationEngine';
import type { WorldConfigRepository } from '../repositories/WorldConfigRepository';
import type { SimulationHistoryRepository } from '../repositories/SimulationHistoryRepository';
import { SimulationEngine as EngineClass } from '../engine/SimulationEngine';
import { WorldConfigRepository as ConfigRepoClass } from '../repositories/WorldConfigRepository';
import { SimulationHistoryRepository as HistoryRepoClass } from '../repositories/SimulationHistoryRepository';
import { insertPlayer, interventionMetrics, manualAgent, moveManual, placeNearby, setManual, type InterventionMetrics } from '../engine/PlayerCharacters';
import { PLAYER_ACT_LABELS, POLICIES, type PlayerOrder, type PlayerPolicy } from '../models/PlayerTypes';
import { aroundPlayer, choosePlayerLang, troubleOf, orderAct, tellable, type Nearest } from '../engine/PlayerActs';
import { speakableLangs, voiceLang, type LangId } from '../models/LanguageTypes';
import { ticksBeforeBeat } from '../engine/ParkedMotion';
import { BEAT_SECONDS } from '../data/timeScale';
import {
  type AppTabMode,
  buildSimulatorUiState,
  type SimulatorUiState,
} from '../state/SimulatorUiState';

export type SimulatorStateListener = (uiState: SimulatorUiState, worldState: SimulationWorldState) => void;

/**
 * 速度の循環：観察 1/秒 → ×1 → ×2 → ×4 → ×8 → 観察 1/秒（docs/player-viewpoint-inspection-spec-2026-12-13.md）。
 * 0 は観察再生（約 1 Tick／秒。遅れても複数 Tick をまとめて追いつかせない）
 */
export const OBSERVE_SPEED = 0;
export const OBS_TICK_MS = 1000;
const SPEED_OPTIONS = [OBSERVE_SPEED, 1, 2, 4, 8] as const;
/** 設定「一日の早さ」の選択肢（動作 1 Tick で進む暦秒。1 = 圧縮なし） */
export const DAY_PACE_OPTIONS = [1, 2, 6, 24] as const;
/** 一括実行の Tick 数と、1回のひと区切りで使ってよい時間（ms。画面を止めないため） */
export const BULK_TICKS = 20000;
const BULK_SLICE_MS = 30;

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
    this.paceLog = [{ at: 0, pace: engine.getState().dayPace }];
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

  /** 再生速度（観察 1/秒 → ×1 → ×2 → ×4 → ×8 → 観察 1/秒）を切り替える */
  public cycleSpeed(): void {
    const idx = SPEED_OPTIONS.indexOf(this.speed as (typeof SPEED_OPTIONS)[number]);
    this.speed = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    this.emitChange();
  }

  /** この世界で「一日の早さ」を変えた Tick と値（介入しなかった世界を同じ条件で進めるため。変えた前の値は最初の1件） */
  private paceLog: { at: number; pace: number }[] = [];

  /** 設定「一日の早さ」を切り替える（動きの速さは変わらず、暦だけが早く進む） */
  public cycleDayPace(): void {
    const idx = DAY_PACE_OPTIONS.indexOf(this.engine.getState().dayPace as (typeof DAY_PACE_OPTIONS)[number]);
    this.engine.setDayPace(DAY_PACE_OPTIONS[(idx + 1) % DAY_PACE_OPTIONS.length]);
    const world = this.engine.getState();
    this.paceLog.push({ at: world.motionTick, pace: world.dayPace });
    this.emitChange();
  }

  /** 一括実行の進み（実行中でなければ null） */
  private bulk: { done: number; total: number; world: SimulationWorldState } | null = null;

  /**
   * 一括実行（既定 20,000 Tick）。実行中にもう一度呼ぶと中止する。
   * 通常の進行と同じ engine.step() を同じ順に呼ぶだけなので、計算結果は通常の進行と同じ。画面を止めないよう少しずつ進める。
   */
  public toggleBulkRun(ticks = BULK_TICKS): void {
    if (this.bulk) {
      const done = this.bulk.done;
      this.bulk = null;
      this.notifyToast(`一括実行を中止しました（${done.toLocaleString()} Tick 進めた所。Tick ${this.engine.getState().motionTick}）`);
      return;
    }
    this.running = false;
    const world = this.engine.getState();
    this.bulk = { done: 0, total: ticks, world };
    const job = this.bulk;
    const chunk = (): void => {
      if (this.bulk !== job || this.engine.getState() !== job.world) return;
      const until = performance.now() + BULK_SLICE_MS;
      while (job.done < job.total && performance.now() < until) {
        this.engine.step();
        job.done++;
      }
      if (job.done >= job.total) {
        this.bulk = null;
        const count = this.engine.getState().chronicleEntries.length;
        this.notifyToast(`${job.total.toLocaleString()} Tick 分の歴史を進めました（この文明紀の年代記: ${count}件）`);
        return;
      }
      this.emitChange();
      setTimeout(chunk, 0);
    };
    this.emitChange();
    setTimeout(chunk, 0);
  }

  /** 一括実行の進み（0〜1。実行中でなければ null） */
  public getBulkProgress(): number | null {
    return this.bulk ? this.bulk.done / this.bulk.total : null;
  }

  /** タブや窓が見えていない間は再生を止め、見えたら戻す */
  private pausedByHidden = false;
  public setVisible(visible: boolean, nowMs: number): void {
    if (!visible && this.running) {
      this.running = false;
      this.pausedByHidden = true;
      this.emitChange();
    } else if (visible && this.pausedByHidden) {
      this.pausedByHidden = false;
      if (this.activeTab === 'simulator' && !document.hidden) {
        this.running = true;
        this.lastStepTimestamp = nowMs;
        this.emitChange();
      }
    }
  }

  /** 新しい世界（シード指定があればそのシード、なければランダムシード）を創世する */
  public resetWorld(customSeed?: number): void {
    this.running = false;
    this.bulk = null;
    this.comparison = null;
    this.engine.initSimulation(customSeed);
    const state = this.engine.getState();
    this.paceLog = [{ at: 0, pace: state.dayPace }];
    const seed = state.worldSeed;
    this.notifyToast(
      (customSeed !== undefined
        ? `シード #${seed} の世界線を完全再現モードで創世しました`
        : `新たな世界線 #${seed} を創世しました`)
    );
  }

  /** 介入なしのベースラインとの比較（比べた時点の今の世界と、同じシードで介入しなかった世界） */
  private comparison: { current: InterventionMetrics; baseline: InterventionMetrics } | null = null;
  private comparing = false;

  public getComparison(): { current: InterventionMetrics; baseline: InterventionMetrics } | null {
    return this.comparison;
  }

  public isComparing(): boolean {
    return this.comparing;
  }

  /** 方針を持つプレイヤーキャラクターを投入する（個体を選んでいればそのそば、なければ人のいちばん多い所） */
  public insertPlayer(policy: PlayerPolicy): number {
    const world = this.engine.getState();
    const sel = world.selectedId !== null ? world.agents.find((a) => a.id === world.selectedId) : undefined;
    const a = insertPlayer(world, policy, sel ? { x: sel.x, y: sel.y } : undefined);
    world.selectedId = a.id;
    this.notifyToast(`${POLICIES[policy].label}の方針を持つ #${a.id} を投入しました（Tick ${world.motionTick}）`);
    return a.id;
  }

  /**
   * 介入なしのベースラインと比べる：同じシードの世界を、介入しなかったまま今の Tick まで進める（画面を止めないよう少しずつ）。
   * 介入した人の行いだけでなく、その後の偶然の揺らぎも差に混ざる（複数シードでの比較は scripts/playerComparison.ts）
   */
  public compareBaseline(): void {
    if (this.comparing) return;
    const world = this.engine.getState();
    if (world.players.list.length === 0) {
      this.notifyToast('まだプレイヤーキャラクターを投入していません');
      return;
    }
    this.comparing = true;
    this.comparison = null;
    const target = world.motionTick;
    const current = interventionMetrics(world);
    const base = new EngineClass(new ConfigRepoClass(), new HistoryRepoClass(), world.worldSeed);
    // 途中で「一日の早さ」を変えていれば、同じ Tick で同じように変える
    const paces = this.paceLog.filter((p) => p.at <= target);
    const pace = (): void => {
      while (paces.length > 0 && paces[0].at <= base.getState().motionTick) base.setDayPace(paces.shift()!.pace);
    };
    this.notifyToast(`介入しなかった世界 #${world.worldSeed} を Tick ${target} まで進めています…`);
    const chunk = (): void => {
      if (this.engine.getState() !== world) {
        // 途中で新しい世界を作ったら比べるのをやめる
        this.comparing = false;
        return;
      }
      for (let k = 0; k < 200 && base.getState().motionTick < target; k++) {
        pace();
        base.step();
      }
      if (base.getState().motionTick < target) {
        setTimeout(chunk, 0);
        return;
      }
      this.comparison = { current, baseline: interventionMetrics(base.getState()) };
      this.comparing = false;
      this.notifyToast('介入しなかった世界との比較ができました');
    };
    setTimeout(chunk, 0);
  }

  /** 正規化クリック座標 (cx, cy) から最も近い個体を選択する */
  public selectAgentAt(cx: number, cy: number, pickRadius = 0.045, selectable: (a: SimulationWorldState['agents'][number]) => boolean = () => true): void {
    const world = this.engine.getState();
    let closestId: number | null = null;
    let minDist = pickRadius;
    for (const a of world.agents) {
      if (!selectable(a)) continue;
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

  /** 41列時系列CSV文字列と推奨ファイル名を生成する */
  public buildCsvExport(): { filename: string; content: string } | null {
    if (this.historyRepo.getAllRecords().length === 0) return null;
    const world = this.engine.getState();
    const content = this.historyRepo.exportToCsvString();
    const filename = `procedural_world_${world.worldSeed}_tick_${world.motionTick}.csv`;
    return { filename, content };
  }

  /** requestAnimationFrame ループから毎フレーム呼ばれる進行ティック処理 */
  public onAnimationFrame(timestampMs: number): void {
    if (!this.running || this.bulk) return;
    const interval = this.speed === OBSERVE_SPEED ? OBS_TICK_MS : this.stepIntervalMs / this.speed;
    if (timestampMs - this.lastStepTimestamp >= interval) {
      const stepRes = this.engine.step();
      // 進めた時刻から次を数える（遅れても複数 Tick をまとめて追いつかせない）
      if (this.speed === OBSERVE_SPEED) {
        this.obsStepAt.push(timestampMs);
        if (this.obsStepAt.length > 300) this.obsStepAt.shift();
      }
      this.lastStepTimestamp = timestampMs;
      if (stepRes.chronicled) {
        this.toastMessage = `📜 「${stepRes.chronicled.fullName}」が語られ、年代記に記された`;
      } else {
        this.toastMessage = null;
      }
      this.emitChange();
    }
  }

  /** 観察再生で Tick を進めた時刻（検査用：実際の Tick 間隔） */
  private readonly obsStepAt: number[] = [];
  public getObserveStepTimes(): number[] {
    return [...this.obsStepAt];
  }

  /* ─────────── 手動確認モード（docs/player-manual-inspection-and-screenshot-spec-2026-12-13.md） ─────────── */

  /** 手動操作の対象の id（いなければ null。対象がいなくなっていれば解除する） */
  public manualId(): number | null {
    return manualAgent(this.engine.getState())?.id ?? null;
  }

  /** 手動操作を始める・切り替える（null で解除し、方針 AI へ戻す） */
  public setManual(id: number | null): void {
    const world = this.engine.getState();
    const prev = this.manualId();
    const a = setManual(world, id);
    if (id === null) this.notifyToast(prev !== null ? `#${prev} の手動操作を解除しました（方針どおりに戻ります）` : '手動操作を解除しました');
    else if (a) this.notifyToast(`#${a.id} を手動操作にしました${prev !== null && prev !== a.id ? `（#${prev} は解除）` : ''}（務め・用事・速度を解除。WASD・矢印・スティックで動かします）`);
    else this.notifyToast(`#${id} は手動操作にできません`);
  }

  /** 地図で置く：手動操作の対象がいまいる場所の中だけ（離れた所は false。画面は呼び出し側で描き直す） */
  public placeNearby(x: number, y: number): { x: number; y: number } | false | null {
    return placeNearby(this.engine.getState(), x, y);
  }

  /** 手動操作の対象を m 単位で動かす（Tick は進めない。画面は呼び出し側で描き直す） */
  public moveManual(dxM: number, dyM: number): { x: number; y: number } | null {
    return moveManual(this.engine.getState(), dxM, dyM);
  }

  /* ─────────── 介入者の行い（engine/PlayerActs） ─────────── */

  /** 手動の人へ行いを頼む。行うのは次の Tick。止まっている時は、その場で行えるように 1 Tick だけ進める */
  public orderAct(order: PlayerOrder): void {
    const world = this.engine.getState();
    if (!orderAct(world, order)) {
      this.notifyToast('行いを頼めるのは、手動操作にした人だけです');
      return;
    }
    if (!this.running && !this.bulk) this.engine.step();
    const waiting = world.players.orders?.length ?? 0;
    const last = world.players.acts?.[world.players.acts.length - 1];
    if (waiting > 0) this.notifyToast(`「${PLAYER_ACT_LABELS[order.kind]}」を頼みました（待ち ${waiting}。行いは1拍に1つ、語る・助けを呼ぶのは4拍おきです）`);
    else if (last) this.notifyToast(`${PLAYER_ACT_LABELS[last.kind]}：${last.note}`);
  }

  /** 拍を n 回進める（通常の進行と同じ engine.step() を、必要な Tick の数だけ。一括実行と同じく実行中に押すと中止） */
  public advanceBeats(n: number): void {
    const world = this.engine.getState();
    this.toggleBulkRun(ticksBeforeBeat(world) + 1 + Math.max(0, n - 1) * Math.ceil(BEAT_SECONDS / world.dayPace));
  }

  /** 手動の人の、行いの様子（手動の人がいなければ null） */
  public actStatus(): { id: number; waiting: number; can: Record<'event' | 'threat' | 'vein' | 'recipe', boolean>; energy: number; hearers: number; nearest: Nearest | null; trouble: ReturnType<typeof troubleOf>; voice: LangId; speaks: LangId[] } | null {
    const world = this.engine.getState();
    const a = manualAgent(world);
    if (!a) return null;
    const can = { event: !!tellable(world, a, 'event'), threat: !!tellable(world, a, 'threat'), vein: !!tellable(world, a, 'vein'), recipe: !!tellable(world, a, 'recipe') };
    return { id: a.id, energy: a.energy, waiting: world.players.orders?.length ?? 0, can, trouble: troubleOf(world, a), voice: voiceLang(a).lang, speaks: speakableLangs(a), ...aroundPlayer(world, a) };
  }

  /** 手動の人の話す言葉を選ぶ（話せる言葉だけ。世界は進めない） */
  public choosePlayerLang(lang: LangId): void {
    const a = manualAgent(this.engine.getState());
    if (a && !choosePlayerLang(a, lang)) this.notifyToast('その言葉は、まだ話せるほど覚えていません');
  }

  /** 画面を今の世界の状態で描き直す（世界は変えない。検査用の進行の後など） */
  public refresh(): void {
    this.emitChange();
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
      bulkProgress: this.getBulkProgress(),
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
