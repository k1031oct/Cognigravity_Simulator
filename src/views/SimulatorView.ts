/**
 * シミュレーターメイン画面 View: SimulatorView（DATA_FLOW.md 準拠・docs/ui-space-parity-and-3d-view-spec-2026-12-13.md）
 *
 * 縦スクロールなしの1画面：時代見出しの1行・一行表示窓・世界キャンバス・プレイヤーの1行・操作行・プレイヤー投入欄。
 * キャンバス右上のアイコン（ステータス・表示フィルター・2D/3D・最大化）と、3D の視点プリセットを持つ。
 * 描画の切り替え（2D/3D・フィルター・最大化・ステータスの開閉）は世界の状態を読むだけで、シミュレーションには触らない。
 */

import '../models/desktopBridge';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldConfigRepository } from '../repositories/WorldConfigRepository';
import type { SimulatorViewModel } from '../viewmodels/SimulatorViewModel';
import type { ChronicleViewModel } from '../viewmodels/ChronicleViewModel';
import type { RecordsViewModel } from '../viewmodels/RecordsViewModel';
import type { SimulatorUiState } from '../state/SimulatorUiState';
import type { RecordsTab } from '../state/RecordsUiState';
import type { DisplayFilter } from '../state/DisplayFilter';
import { POLICIES, type GiveGoods, type PlayerOrder, type TellTopic } from '../models/PlayerTypes';
import { OBSERVE_SPEED } from '../viewmodels/SimulatorViewModel';
import { WorldCanvasRenderer } from './WorldCanvasRenderer';
import { WorldRenderer3D } from './WorldRenderer3D';
import { paintDetailLayer } from './render3d/DetailTextures';
import { foliageTexture } from './render3d/FoliageTexture';
import { ChartCanvasRenderer } from './ChartCanvasRenderer';
import { TickerView } from './TickerView';
import { FilterPanelView } from './FilterPanelView';
import { StatusWindowView, type StatusItem } from './StatusWindowView';
import { PolicyDropdown } from './PolicyDropdown';
import { ManualInput } from './ManualInput';
import { ManualHeight, type HeightEnv, type VerticalInput } from './ManualHeight';
import { personZAt } from '../engine/render3d/Scene3D';
import { groundSampler } from '../engine/render3d/Ground';
import { seaAt } from '../engine/space/Terrain';
import { GROUND_COLS, GROUND_PER_X, GROUND_PER_Y, GROUND_ROWS } from '../models/SpaceTypes';
import type { WorldAgent } from '../models/WorldAgent';
import { renderInspector, renderLegendSlots, renderLogs, renderMetrics, renderPlayers } from './StatusContentRenderer';
import { WORLD_SPAN } from '../data/worldScale';
import { LANG_COUNT, LANG_SHORT, type LangId } from '../models/LanguageTypes';

/** 創世の確認：1回目から 2回目までの猶予（ms） */
const RESET_CONFIRM_MS = 4000;
/** 記録庫の件数をメニューに出す間隔（ms） */
const COUNTS_MS = 1000;

/** 2D の地図で歩く時の前の向き：画面の上（y の負＝山の方） */
const MAP_UP = -Math.PI / 2;

const $ = (id: string): HTMLElement => document.getElementById(id)!;

export class SimulatorView {
  private readonly worldRenderer: WorldCanvasRenderer;
  /** 3D の描画（初めて 3D に切り替えた時に作る） */
  private world3d: WorldRenderer3D | null = null;
  private readonly chartRenderer: ChartCanvasRenderer;
  private readonly ticker = new TickerView();
  private readonly filterPanel: FilterPanelView;
  private readonly status: StatusWindowView;
  private readonly policy: PolicyDropdown;
  private readonly worldCanvas = $('world-canvas') as HTMLCanvasElement;
  private readonly container = $('world-canvas-container');
  private resetArmedUntil = 0;
  private resetTimer: number | null = null;
  private lastCounts = 0;
  /** 古い Tick との補間を捨てる合図（再生・速度・世界・一括実行・プレイヤー数が変わったら捨てる） */
  private interpKey = '';
  private lastWorldRef: SimulationWorldState | null = null;
  /** 直前に集落の視点へ移った時の範囲内の数（検査用） */
  private lastTown: ReturnType<WorldRenderer3D['viewSettlement']> = null;
  /** 手動確認モードの入力と、地図で置く待ち */
  private readonly manual: ManualInput;
  private placing = false;
  private lastManualId: number | null = null;
  /** 手動対象の視点の高さ（画面だけが持つ。世界の状態には書かない）と、それがどの世界の誰のものか */
  private readonly height = new ManualHeight();
  private heightOf: { world: SimulationWorldState; id: number } | null = null;
  /** 描く地面の高さを引く道具（地面の値と Tick が同じ間は使い回す） */
  private drawnGround: { h: ArrayLike<number>; tick: number; at: (gx: number, gy: number) => number } | null = null;
  /** 検査用：直前のスクリーンショット */
  private lastShot: { filename: string; width: number; height: number; bytes: number; savedTo: string | null; error: string | null } | null = null;

  constructor(
    private readonly viewModel: SimulatorViewModel,
    private readonly chronicleViewModel: ChronicleViewModel,
    private readonly recordsViewModel: RecordsViewModel,
    configRepo: WorldConfigRepository
  ) {
    this.worldRenderer = new WorldCanvasRenderer(this.worldCanvas, this.container, configRepo.getFacilities());
    this.chartRenderer = new ChartCanvasRenderer($('chart-canvas') as HTMLCanvasElement, $('chart-container'));
    this.filterPanel = new FilterPanelView((f) => this.onFilter(f));
    this.status = new StatusWindowView((open, item) => this.onStatus(open, item));
    this.policy = new PolicyDropdown((p) => {
      const d = POLICIES[p];
      $('pc-policy-desc').textContent = `${d.label}：${d.summary}（W = ${d.w.map((v) => v.toFixed(1)).join(' / ')}）`;
    });

    this.manual = new ManualInput(
      $('manual-stick'),
      $('manual-stick-knob'),
      $('btn-manual-up'),
      $('btn-manual-down'),
      () => this.manualActive(),
      () => this.mapWalkActive(),
      () => (this.is3d() ? (this.world3d?.povYaw() ?? null) : MAP_UP),
      (dx, dy) => {
        const at = this.viewModel.moveManual(dx, dy);
        if (!at) return;
        if (!this.is3d()) {
          this.worldRenderer.keepInView(at.x, at.y);
          this.redraw();
        }
        this.syncManualPose();
        this.syncActs();
      },
      (dt, v) => this.stepVertical(dt, v)
    );
    this.bindControls();
    this.bindCanvas();
    this.bindOverlay();
    this.bindManual();
    // 検査用（scripts/inspection/uiCheck.cjs）：3D のカメラと、集落の視点の範囲内の数を読む
    (window as unknown as { __cgView: unknown }).__cgView = {
      renderer: () => this.world3d,
      camera: () => (this.is3d() ? this.world3d!.stats() : null),
      town: () => this.lastTown,
      pov: () => this.world3d?.povInfo() ?? null,
      povProbe: (alpha: number) => this.world3d?.povProbe(alpha) ?? null,
      povNearby: (r: number) => this.world3d?.povNearby(r) ?? null,
      perf: () => this.world3d?.perfStats() ?? null,
      resetPerf: () => this.world3d?.resetPerf(),
      look: (dx: number, dy: number) => this.world3d?.lookBy(dx, dy),
      stepTimes: () => this.viewModel.getObserveStepTimes(),
      manual: () => ({ id: this.viewModel.manualId(), active: this.manualActive(), map: this.mapWalkActive(), placing: this.placing, fast: this.manual.fast(), intent: this.manual.intent(), log: { ...this.manual.log }, vertical: this.manual.vertical(), height: this.heightInfo() }),
      manualStep: (dt: number) => this.manual.stepBy(dt),
      shot: () => this.lastShot,
      toWorld2d: (fx: number, fy: number) => this.worldRenderer.toWorld(fx, fy),
    };
    this.viewModel.subscribe((uiState, worldState) => {
      this.render(uiState, worldState);
      this.chronicleViewModel.refreshIfOpen();
    });
    void this.prepare3d();
  }

  /* ─────────── 操作行・投入・タブ ─────────── */

  private bindControls(): void {
    const tab = (t: 'simulator' | 'lore'): void => {
      this.viewModel.setActiveTab(t);
      this.viewModel.setVisible(t === 'simulator' && !document.hidden, performance.now());
      if (t === 'simulator') requestAnimationFrame(() => this.redraw());
    };
    $('tab-simulator').addEventListener('click', () => tab('simulator'));
    $('tab-lore').addEventListener('click', () => tab('lore'));
    document.addEventListener('visibilitychange', () => {
      this.viewModel.setVisible(!document.hidden && this.viewModel.getUiState().activeTab === 'simulator', performance.now());
    });

    $('btn-toggle').addEventListener('click', () => this.viewModel.toggleRunning(performance.now()));
    $('btn-speed').addEventListener('click', () => this.viewModel.cycleSpeed());
    $('btn-day-pace').addEventListener('click', () => this.viewModel.cycleDayPace());
    $('btn-fast-sim').addEventListener('click', () => this.viewModel.toggleBulkRun());

    // シードは数字だけ
    const seedInput = $('seed-input') as HTMLInputElement;
    seedInput.addEventListener('input', () => {
      const digits = seedInput.value.replace(/[^0-9]/g, '');
      if (digits !== seedInput.value) seedInput.value = digits;
    });
    // 進行中の世界があれば、1回目は「本当に？」、4秒以内の2回目で創世する
    const resetBtn = $('btn-reset');
    const disarm = (): void => {
      this.resetArmedUntil = 0;
      resetBtn.textContent = '🌱 創世';
      resetBtn.classList.remove('btn-warn');
    };
    resetBtn.addEventListener('click', () => {
      const now = performance.now();
      if (this.viewModel.getWorldState().motionTick > 0 && now > this.resetArmedUntil) {
        this.resetArmedUntil = now + RESET_CONFIRM_MS;
        resetBtn.textContent = '本当に？';
        resetBtn.classList.add('btn-warn');
        if (this.resetTimer !== null) window.clearTimeout(this.resetTimer);
        this.resetTimer = window.setTimeout(disarm, RESET_CONFIRM_MS);
        return;
      }
      disarm();
      const parsed = seedInput.value ? Number.parseInt(seedInput.value, 10) : Number.NaN;
      seedInput.value = '';
      this.viewModel.resetWorld(Number.isFinite(parsed) && parsed > 0 ? parsed : undefined);
    });

    $('btn-export').addEventListener('click', () => void this.exportCsv());
    $('btn-pc-insert').addEventListener('click', () => this.viewModel.insertPlayer(this.policy.policy));
    $('btn-pc-control').addEventListener('click', () => {
      const id = this.viewModel.insertPlayer(this.policy.policy);
      this.viewModel.setManual(id);
      if (!this.is3d()) this.toggle3d();
      // 3D を始められない機械では、2D の地図で「地図で置く」から動かす
      if (this.is3d()) this.enterPovOrMap(id);
    });
    $('act-row').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
      if (!b) return;
      const kind = b.dataset.act as PlayerOrder['kind'];
      if (kind === 'tell') this.viewModel.orderAct({ kind, topic: b.dataset.topic as TellTopic });
      else if (kind === 'give') {
        const goods = b.dataset.goods as GiveGoods;
        this.viewModel.orderAct(goods === 'coin' ? { kind, goods, amount: Number(($('act-coin') as HTMLInputElement).value) || 0 } : { kind, goods });
      } else this.viewModel.orderAct({ kind });
    });
    $('btn-act-fold').addEventListener('click', () => this.setActsOpen(!$('act-row').classList.contains('is-open')));
    const lang = $('act-lang') as HTMLSelectElement;
    for (let l = 0; l < LANG_COUNT; l++) lang.add(new Option(`${LANG_SHORT[l as LangId]}の言葉`, String(l)));
    lang.addEventListener('change', () => {
      this.viewModel.choosePlayerLang(Number(lang.value) as LangId);
      lang.blur();
    });
    $('btn-beat-1').addEventListener('click', () => this.viewModel.advanceBeats(1));
    $('btn-beat-20').addEventListener('click', () => this.viewModel.advanceBeats(20));
    $('btn-pc-compare').addEventListener('click', () => {
      this.viewModel.compareBaseline();
      this.status.open('players');
    });
    $('btn-clear-logs').addEventListener('click', () => this.viewModel.clearLogs());
    $('legend-cards-container').addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('[data-forged-card="true"]')) this.status.open('chronicle');
    });
    window.addEventListener('resize', () => this.redraw());
  }

  private async exportCsv(): Promise<void> {
    const csv = this.viewModel.buildCsvExport();
    if (!csv) {
      this.ticker.notify('まだ履歴データがありません（1Tick以上進めてから保存してください）', true);
      return;
    }
    if (window.desktopApi?.saveCsv) {
      const res = await window.desktopApi.saveCsv(csv.filename, csv.content);
      if (res.saved) this.ticker.notify(`CSVを保存しました: ${res.filePath}`);
      else this.ticker.notify(`CSV保存エラー: ${res.error ?? '不明なエラー'}`, true);
      return;
    }
    const url = URL.createObjectURL(new Blob([csv.content], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = csv.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    this.ticker.notify(`CSVをダウンロードしました: ${csv.filename}`);
  }

  /* ─────────── 2D の地図：拡大・移動・選択 ─────────── */

  private bindCanvas(): void {
    const canvas = this.worldCanvas;
    const frac = (e: MouseEvent): { fx: number; fy: number } => {
      const rect = canvas.getBoundingClientRect();
      return { fx: (e.clientX - rect.left) / rect.width, fy: (e.clientY - rect.top) / rect.height };
    };
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const { fx, fy } = frac(e);
        this.worldRenderer.zoomAt(fx, fy, Math.exp(-e.deltaY * 0.0015));
        this.redraw();
      },
      { passive: false }
    );
    let drag: { x: number; y: number; moved: boolean } | null = null;
    canvas.addEventListener('mousedown', (e) => {
      drag = { x: e.clientX, y: e.clientY, moved: false };
    });
    window.addEventListener('mousemove', (e) => {
      if (!drag) return;
      const rect = canvas.getBoundingClientRect();
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      drag.moved = true;
      this.worldRenderer.panBy(dx / rect.width, dy / rect.height);
      drag.x = e.clientX;
      drag.y = e.clientY;
      canvas.style.cursor = 'grabbing';
      this.redraw();
    });
    window.addEventListener('mouseup', () => {
      canvas.style.cursor = '';
      if (drag?.moved) setTimeout(() => (drag = null), 0);
      else drag = null;
    });
    canvas.addEventListener('dblclick', () => {
      this.worldRenderer.resetView();
      this.redraw();
    });
    canvas.addEventListener('click', (e) => {
      if (drag?.moved) return;
      const { fx, fy } = frac(e);
      const p = this.worldRenderer.toWorld(fx, fy);
      // 地図で置く：次に押した位置が、手動対象のいまいる場所の中なら、そこへ動かして待ちを終える（離れた所へは置けない）
      if (this.placing) {
        this.placing = false;
        const at = this.viewModel.placeNearby(p.x, p.y);
        // 置き直した所では立った高さから
        this.height.reset();
        if (at) this.ticker.notify(`#${this.viewModel.manualId()} が (${at.x.toFixed(4)}, ${at.y.toFixed(4)}) へ動きました`);
        else if (at === false) this.ticker.notify('離れた所へは置けません。いまいる場所の中だけです（遠くへは歩いて行きます）');
        this.syncManual();
        this.redraw();
        return;
      }
      // 非表示にした種族の個体は選べない
      const f = this.filterPanel.filter;
      this.viewModel.selectAgentAt(p.x, p.y, (0.045 * WORLD_SPAN) / this.worldRenderer.getZoom(), (a) => f.has(a.species));
      if (this.viewModel.getWorldState().selectedId !== null) this.status.open('agent');
    });
  }

  /* ─────────── 右上のアイコン・3D・最大化 ─────────── */

  private bindOverlay(): void {
    $('btn-status').addEventListener('click', () => this.status.toggle());
    $('btn-filter').addEventListener('click', () => {
      this.filterPanel.setOpen(!this.filterPanel.isOpen());
      this.syncOverlay();
    });
    $('btn-view-3d').addEventListener('click', () => this.toggle3d());
    $('btn-maximize').addEventListener('click', () => this.setMaximized(!this.isMaximized()));
    $('btn-shot').addEventListener('click', () => void this.saveScreenshot());
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (this.filterPanel.isOpen()) {
        this.filterPanel.setOpen(false);
        this.syncOverlay();
      } else if (this.isMaximized()) this.setMaximized(false);
    });
    $('view-presets').addEventListener('click', (e) => {
      const preset = (e.target as HTMLElement).closest<HTMLElement>('[data-preset]')?.dataset.preset;
      if (!preset || !this.world3d) return;
      if (preset === 'pov') {
        this.onPovButton();
        return;
      }
      if (preset === 'front') {
        this.world3d.povFront();
        return;
      }
      this.closePovList();
      if (preset === 'world') this.world3d.resetView();
      else if (preset === 'town') {
        this.lastTown = this.world3d.viewSettlement();
        if (!this.lastTown) this.ticker.notify('まだ建物がないので、集落の視点はありません');
      } else if (preset === 'focus') {
        const w = this.viewModel.getWorldState();
        const a = w.agents.find((x) => x.id === w.selectedId);
        if (a) this.world3d.viewFocus(a.x, a.y);
      }
      // 停止中は次の描画が来ないので、離れた視点の操作（正面・▲▼・スティックなど）をここで隠す
      this.syncPov();
      this.syncManual();
    });
    $('pov-list').addEventListener('click', (e) => {
      const id = (e.target as HTMLElement).closest<HTMLElement>('[data-pov-id]')?.dataset.povId;
      if (id) this.enterPovOrMap(Number(id));
    });
    this.container.addEventListener('dblclick', (e) => {
      if (this.world3d?.isVisible() && e.target === this.world3d.canvas) {
        this.world3d.resetView();
        this.syncPov();
        this.syncManual();
      }
    });
  }

  /* ─────────── プレイヤー視点 ─────────── */

  /** 投入済みで生きているプレイヤー（#id と方針） */
  private livePlayers(): { id: number; label: string }[] {
    const w = this.viewModel.getWorldState();
    const alive = new Set(w.agents.map((a) => a.id));
    return w.players.list.filter((r) => r.endedTick === null && alive.has(r.agentId)).map((r) => ({ id: r.agentId, label: POLICIES[r.policy].label }));
  }

  private onPovButton(): void {
    const ps = this.livePlayers();
    if (ps.length === 0) return;
    if (ps.length === 1 && this.world3d?.povId() === null) {
      this.enterPovOrMap(ps[0].id);
      return;
    }
    // 複数なら一覧から選ぶ（視点中に押しても、対象を切り替える一覧を開く）
    const list = $('pov-list');
    if (!list.classList.contains('hidden')) {
      this.closePovList();
      return;
    }
    const cur = this.world3d?.povId() ?? null;
    list.innerHTML = ps
      .map((p) => `<button type="button" class="pov-item${p.id === cur ? ' is-on' : ''}" data-pov-id="${p.id}" role="option" aria-selected="${p.id === cur}">#${p.id} ${p.label}</button>`)
      .join('');
    list.classList.remove('hidden');
  }

  private closePovList(): void {
    $('pov-list').classList.add('hidden');
  }

  /**
   * 視点に入る。入れない人（描く範囲の外など）は、2D の地図へ戻してすぐキーで歩けるようにする（2026-12-29 の決定）。
   * 手動操作の人がいなければ、選んだ人を手動操作にする。ほかの人を手動操作にしている間は、その人のまま（視点を選んでも手動の対象は替えない）
   */
  private enterPovOrMap(id: number): void {
    if (this.enterPov(id)) return;
    if (this.viewModel.manualId() === null) this.viewModel.setManual(id);
    if (this.is3d()) this.toggle3d();
    const a = this.viewModel.getWorldState().agents.find((x) => x.id === id);
    if (a) {
      this.worldRenderer.keepInView(a.x, a.y);
      this.redraw();
    }
    const walker = this.viewModel.manualId();
    const how = walker === null || walker === id ? 'WASD・矢印で歩けます' : `WASD・矢印で歩くのは、手動操作中の #${walker} です`;
    this.ticker.notify(`#${id} は場面にいないので、2D の地図に戻しました。${how}`);
  }

  /** 視点に入れたら true */
  private enterPov(id: number): boolean {
    this.closePovList();
    if (!this.world3d) return false;
    // 停止中でも入れるように、今の状態で場面を組んでから入る
    this.world3d.update(this.viewModel.getWorldState(), this.viewModel.getUiState().envClocks);
    // 視点を離れた後に入り直す・別の人へ移る時は、立った高さから
    if (this.world3d.povId() !== id) this.height.reset();
    const entered = this.world3d.enterPov(id);
    this.syncPov();
    this.syncManual();
    return entered;
  }

  /** プレイヤー視点のボタン（未投入なら無効）・正面ボタン */
  private syncPov(): void {
    const btn = $('btn-pov') as HTMLButtonElement;
    const n = this.livePlayers().length;
    const on = this.world3d?.povId() != null;
    btn.disabled = n === 0;
    btn.textContent = n === 0 ? 'プレイヤー視点（未投入）' : on ? `プレイヤー視点 #${this.world3d!.povId()}` : 'プレイヤー視点';
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', String(on));
    $('btn-pov-front').classList.toggle('hidden', !on);
    if (n === 0) this.closePovList();
  }

  /* ─────────── 手動確認モード・スクリーンショット ─────────── */

  private bindManual(): void {
    $('btn-manual').addEventListener('click', () => {
      const cur = this.viewModel.manualId();
      const pov = this.is3d() ? (this.world3d?.povId() ?? null) : null;
      if (cur !== null && (pov === null || pov === cur)) this.viewModel.setManual(null);
      else if (pov !== null) this.viewModel.setManual(pov);
      this.manual.releaseAll();
      this.placing = false;
      this.syncManual();
      this.redraw();
    });
    $('btn-manual-place').addEventListener('click', () => {
      this.placing = !this.placing;
      if (this.placing) this.ticker.notify('いまいる場所の中で、地図を押した位置へ動きます');
      this.syncManual();
    });
    $('btn-manual-fast').addEventListener('click', () => {
      this.manual.fastToggle = !this.manual.fastToggle;
      this.syncManual();
    });
  }

  /** 介入の行いの行：手動の人がいる間だけ。語れる記憶のない話題は押せない */
  private syncActs(): void {
    const st = this.viewModel.actStatus();
    $('act-row').classList.toggle('hidden', st === null);
    $('btn-act-fold').classList.toggle('hidden', st === null);
    if (!st) {
      this.setActsOpen(false);
      return;
    }
    for (const b of $('act-row').querySelectorAll<HTMLButtonElement>('[data-topic]')) b.disabled = !st.can[b.dataset.topic as TellTopic];
    const pct = (v: number): string => `${Math.round(v * 100)}%`;
    const near = st.nearest ? `・近い人 #${st.nearest.id} ${Math.round(st.nearest.meters)}m（言葉：聞いてわかる ${pct(st.nearest.mine)}・${LANG_SHORT[st.nearest.lang]}の言葉で話して通じる ${pct(st.nearest.theirs)}）` : '・見える所に人はいない';
    // 話す言葉：話せる線に達した言葉だけを選べる
    const lang = $('act-lang') as HTMLSelectElement;
    for (const o of lang.options) o.disabled = !st.speaks.includes(Number(o.value) as LangId);
    if (document.activeElement !== lang) lang.value = String(st.voice);
    // 助けを呼べるのは、1つの困りごとに1度だけ（課題は行き詰まってから、襲われた時はすぐ。民と同じ）
    ($('act-row').querySelector('[data-act="help"]') as HTMLButtonElement).disabled = !st.trouble || st.trouble.asked || st.trouble.wait > 0;
    const trouble = `・困りごと ${st.trouble ? `「${st.trouble.label}」${st.trouble.asked ? '（助けは求めた）' : st.trouble.wait > 0 ? `（助けを呼べるまで${st.trouble.wait}拍）` : ''}` : 'なし'}`;
    $('act-info').textContent = `体力 ${Math.round(st.energy)}${trouble}・声の届く所 ${st.hearers}人${near}${st.waiting > 0 ? `・待ち ${st.waiting}` : ''}`;
  }

  /** 低い画面で畳んである介入の行いの行を開く・閉じる（ほかの画面では行は出たままで、見え方は変わらない） */
  private setActsOpen(open: boolean): void {
    $('act-row').classList.toggle('is-open', open);
    const b = $('btn-act-fold');
    b.classList.toggle('is-on', open);
    b.setAttribute('aria-expanded', String(open));
    b.textContent = `介入の行い ${open ? '▾' : '▴'}`;
  }

  /** 手動対象をプレイヤー視点で見ている間だけ、入力で動かす */
  private manualActive(): boolean {
    const id = this.viewModel.manualId();
    return id !== null && this.is3d() && this.world3d!.povId() === id && !this.status.isOpen();
  }

  /** 2D の地図を見ている間も、手動対象をキーで歩かせる（描く範囲の外にいて視点に入れない人も動かせるように。2026-12-29 の決定） */
  private mapWalkActive(): boolean {
    return this.viewModel.manualId() !== null && !this.is3d() && !this.status.isOpen() && this.viewModel.getUiState().activeTab === 'simulator';
  }

  /** 3D のカメラを手動対象の今の位置へ（Tick の組み直しを待たない） */
  private syncManualPose(): void {
    if (!this.world3d) return;
    const w = this.viewModel.getWorldState();
    const id = this.viewModel.manualId();
    const a = id !== null ? w.agents.find((x) => x.id === id) : undefined;
    if (!a) {
      this.height.reset();
      this.heightOf = null;
      this.world3d.setManualPose(null);
      return;
    }
    // 対象や世界が変わった時と、対象の視点を離れた時は、高さを持ち越さない
    if (this.heightOf?.world !== w || this.heightOf.id !== a.id || this.world3d.povId() !== a.id) this.height.reset();
    this.heightOf = { world: w, id: a.id };
    this.height.follow(this.heightEnv(w, a));
    this.world3d.setManualPose({ id: a.id, x: a.x, y: a.y, ...this.height.pose() });
    if (this.height.busy && this.world3d.povId() === a.id) this.manual.wake();
  }

  /**
   * 対象のいる所の地面と、立つ（浮く）高さ。地面は personZAt が足元に使うものと同じ「描く地面」
   * （世界の判断が読む heightAt とは数 m 違うことがあり、混ぜると陸で目の高さがずれる）
   */
  private heightEnv(w: SimulationWorldState, a: WorldAgent): HeightEnv {
    const h = w.space.terrain.height;
    let s = this.drawnGround;
    if (!s || s.h !== h || s.tick !== w.tick) s = this.drawnGround = { h, tick: w.tick, at: groundSampler(h, GROUND_COLS, GROUND_ROWS) };
    return { ground: s.at(a.x * GROUND_PER_X, a.y * GROUND_PER_Y), base: personZAt(w, a.x, a.y, a.species) };
  }

  /** 上下の入力で視点の高さを進める（世界の状態は読むだけ）。まだ続きがあれば true */
  private stepVertical(dt: number, v: VerticalInput): boolean {
    const w = this.viewModel.getWorldState();
    const id = this.viewModel.manualId();
    const a = id !== null ? w.agents.find((x) => x.id === id) : undefined;
    if (!a || !this.is3d() || this.world3d!.povId() !== a.id) return false;
    this.height.step(dt, v, this.heightEnv(w, a));
    this.syncManualPose();
    return this.height.busy;
  }

  /** 検査用：視点の高さと、対象のいる所の地面・立つ高さ・海面 */
  private heightInfo(): { z: number; eyeM: number; crouch: number; submerged: boolean; airborne: boolean; ground: number; base: number; sea: number } | null {
    const w = this.viewModel.getWorldState();
    const id = this.viewModel.manualId();
    const a = id !== null ? w.agents.find((x) => x.id === id) : undefined;
    if (!a) return null;
    const { crouch, submerged, airborne } = this.height;
    return { ...this.height.pose(), crouch, submerged, airborne, ...this.heightEnv(w, a), sea: seaAt(w, a.x, a.y) };
  }

  /** 手動操作の行・高速・地図で置く・スティックと上下ボタンの表示と押された状態 */
  private syncManual(): void {
    const id = this.viewModel.manualId();
    if (this.lastManualId !== null && id === null) {
      this.manual.releaseAll();
      this.placing = false;
    }
    if (this.lastManualId !== null && id === null && this.viewModel.getWorldState().agents.every((a) => a.id !== this.lastManualId)) {
      this.ticker.notify(`手動操作の対象 #${this.lastManualId} がいなくなったので、手動操作を解除しました`);
    }
    this.lastManualId = id;
    this.syncActs();
    const pov = this.is3d() ? (this.world3d?.povId() ?? null) : null;
    $('manual-bar').classList.toggle('hidden', id === null && pov === null);
    const btn = $('btn-manual');
    const on = id !== null;
    btn.textContent = !on ? '手動操作' : pov !== null && pov !== id ? `手動 #${id}→#${pov}` : `手動 #${id} 解除`;
    const keys = this.is3d() ? '（Space ジャンプ・水中で上昇／Ctrl・C しゃがみ・水中で下降）' : '（地図の上で WASD・矢印で歩く。画面の上が前、Shift で高速）';
    btn.title = !on ? 'プレイヤー視点の対象を手動で動かす' : (pov !== null && pov !== id ? `#${id} を解除して #${pov} を手動操作にする` : `#${id} の手動操作を解除して方針どおりに戻す`) + keys;
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', String(on));
    const place = $('btn-manual-place');
    if (!on || this.is3d()) this.placing = false;
    place.classList.toggle('hidden', !on || this.is3d());
    place.classList.toggle('is-on', this.placing);
    place.setAttribute('aria-pressed', String(this.placing));
    const fast = $('btn-manual-fast');
    fast.classList.toggle('hidden', !on);
    fast.classList.toggle('is-on', this.manual.fastToggle);
    fast.setAttribute('aria-pressed', String(this.manual.fastToggle));
    const stick = on && pov === id;
    $('manual-stick').classList.toggle('hidden', !stick);
    $('manual-updown').classList.toggle('hidden', !stick);
    $('view-presets').classList.toggle('with-stick', stick);
    this.worldCanvas.style.cursor = this.placing ? 'crosshair' : '';
    this.syncManualPose();
  }

  /** 今表示しているキャンバス（2D/3D）だけを PNG で保存する（UI は含めない。実画素数のまま） */
  private async saveScreenshot(): Promise<void> {
    const w = this.viewModel.getWorldState();
    const ui = this.viewModel.getUiState();
    const three = this.is3d();
    const pov = three ? (this.world3d?.povId() ?? null) : null;
    const d = new Date();
    const p2 = (n: number): string => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
    const filename = `cognigravity_seed${w.worldSeed}_t${w.motionTick}_${three ? '3d' : '2d'}${pov !== null ? `_pov${pov}` : ''}_${stamp}.png`;
    let width = 0;
    let height = 0;
    try {
      let url: string;
      if (three) {
        // 保存の直前に今の状態を描く（停止中でも空白にしない）
        this.world3d!.update(w, ui.envClocks);
        url = this.world3d!.capture();
        width = this.world3d!.canvas.width;
        height = this.world3d!.canvas.height;
      } else {
        this.worldRenderer.render(w, ui.envClocks, this.filterPanel.filter);
        url = this.worldCanvas.toDataURL('image/png');
        width = this.worldCanvas.width;
        height = this.worldCanvas.height;
      }
      const bin = atob(url.slice(url.indexOf(',') + 1));
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      if (bytes.length < 100) throw new Error('画像が空です');
      if (window.desktopApi?.savePng) {
        const res = await window.desktopApi.savePng(filename, bytes);
        if (!res.saved) throw new Error(res.error ?? '不明なエラー');
        this.lastShot = { filename, width, height, bytes: bytes.length, savedTo: res.filePath ?? null, error: null };
        this.ticker.notify(`スクリーンショットを保存しました: ${res.filePath}`);
        return;
      }
      const blobUrl = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
      this.lastShot = { filename, width, height, bytes: bytes.length, savedTo: null, error: null };
      this.ticker.notify(`スクリーンショットをダウンロードしました: ${filename}`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      this.lastShot = { filename, width, height, bytes: 0, savedTo: null, error: msg };
      this.ticker.notify(`スクリーンショットを保存できませんでした: ${msg}`, true);
    }
  }

  private is3d(): boolean {
    return this.world3d?.isVisible() ?? false;
  }

  private create3d(): WorldRenderer3D {
    const r = new WorldRenderer3D(this.container);
    r.setFilter(this.filterPanel.filter);
    r.setObserve(this.viewModel.getUiState().speed === OBSERVE_SPEED);
    r.onPovLost = () => {
      this.syncPov();
      this.syncManual();
      // syncManual も解除を知らせることがあるので、視点の知らせを後に出して残す
      this.ticker.notify('プレイヤー視点の対象がいなくなったので、全体の視点へ戻しました');
    };
    return r;
  }

  /** 起動の後の空き時間に、3D の質感・場面・プログラムを少しずつ用意しておく（始められない機械では何もしない。切り替えた時に知らせる） */
  private async prepare3d(): Promise<void> {
    const idle = (): Promise<void> => new Promise((r) => requestIdleCallback(() => r(), { timeout: 1500 }));
    try {
      await idle();
      while (!this.world3d && paintDetailLayer()) await idle();
      if (!this.world3d) foliageTexture();
      await idle();
      this.world3d ??= this.create3d();
      await this.world3d.prepare(() => ({ world: this.viewModel.getWorldState(), env: this.viewModel.getUiState().envClocks }), idle);
    } catch {
      /* 用意できなくても、3D を開いた時にふつうに作る */
    }
  }

  /** 2D の地図と 3D の描画を切り替える（世界は作り直さない。Tick・選んだ個体・プレイヤーはそのまま） */
  private toggle3d(): void {
    if (!this.world3d) {
      try {
        this.world3d = this.create3d();
      } catch (e) {
        this.ticker.notify(`3D を始められませんでした（2D のまま続けます）：${e instanceof Error ? e.message : String(e)}`, true);
        return;
      }
    }
    if (!this.is3d()) {
      this.worldCanvas.style.display = 'none';
      this.world3d.show();
      this.world3d.setSuspended(this.status.isOpen());
    } else {
      // 2D へ切り替えたらプレイヤー視点を終える（手動操作は続ける。押したままの入力は解く）
      this.manual.releaseAll();
      this.world3d.exitPov();
      this.closePovList();
      this.world3d.hide();
      this.worldCanvas.style.display = '';
    }
    this.syncOverlay();
    this.redraw();
  }

  private isMaximized(): boolean {
    return $('sim-shell').classList.contains('is-max');
  }

  /** 最大化：ページ内の固定表示（ブラウザの全画面 API は使わない） */
  private setMaximized(on: boolean): void {
    $('sim-shell').classList.toggle('is-max', on);
    this.syncOverlay();
    requestAnimationFrame(() => this.redraw());
  }

  private onFilter(f: DisplayFilter): void {
    this.world3d?.setFilter(f);
    // 非表示にした種族の個体を選んでいたら外す
    const w = this.viewModel.getWorldState();
    const sel = w.agents.find((a) => a.id === w.selectedId);
    if (sel && !f.has(sel.species)) this.viewModel.selectAgentAt(-9, -9, 0);
    this.redraw();
  }

  private onStatus(open: boolean, item: StatusItem): void {
    // 年代記と記録庫は、その項目を見ている間だけ開いて中身を新しくする
    if (open && item === 'chronicle') this.chronicleViewModel.openModal();
    else this.chronicleViewModel.closeModal();
    if (open && item.startsWith('records:')) {
      this.recordsViewModel.selectTab(item.slice('records:'.length) as RecordsTab);
      this.recordsViewModel.openModal();
    } else this.recordsViewModel.closeModal();
    // 覆われた世界キャンバスは描かない（世界は進み続ける）
    this.world3d?.setSuspended(open);
    this.syncOverlay();
    if (open) this.renderStatus(this.viewModel.getUiState(), this.viewModel.getWorldState());
    else this.redraw();
  }

  /** アイコンの状態（開いている間・3D 中はアクセント色で不透明） */
  private syncOverlay(): void {
    const set = (id: string, on: boolean): void => {
      const el = $(id);
      el.classList.toggle('is-on', on);
      el.setAttribute('aria-pressed', String(on));
    };
    set('btn-status', this.status.isOpen());
    set('btn-filter', this.filterPanel.isOpen());
    set('btn-view-3d', this.is3d());
    set('btn-maximize', this.isMaximized());
    const v3 = $('btn-view-3d');
    v3.title = this.is3d() ? '2D の地図に戻す' : '3D で見る';
    v3.setAttribute('aria-label', v3.title);
    const mx = $('btn-maximize');
    mx.title = this.isMaximized() ? '最大化を解除（Esc）' : '最大化';
    mx.setAttribute('aria-label', mx.title);
    $('view-presets').classList.toggle('hidden', !this.is3d());
    this.syncPov();
    this.syncManual();
  }

  /** 世界の描画：3D を見ていれば 3D、そうでなければ 2D の地図。ステータスで覆われている間は描かない */
  private redraw(): void {
    const ui = this.viewModel.getUiState();
    if (ui.activeTab !== 'simulator') return;
    if (this.is3d()) this.world3d!.resize();
    if (this.status.isOpen() && this.status.item() === 'wchart') this.chartRenderer.render(ui.recentHistory);
    if (this.status.isOpen()) return;
    this.drawWorld(this.viewModel.getWorldState(), ui.envClocks);
  }

  private drawWorld(world: SimulationWorldState, env: SimulatorUiState['envClocks']): void {
    if (this.is3d()) this.world3d!.update(world, env);
    else this.worldRenderer.render(world, env, this.filterPanel.filter);
  }

  /* ─────────── 描画 ─────────── */

  private render(ui: SimulatorUiState, world: SimulationWorldState): void {
    const sim = ui.activeTab === 'simulator';
    $('pane-simulator').classList.toggle('hidden', !sim);
    $('pane-lore').classList.toggle('hidden', sim);
    for (const [id, on] of [['tab-simulator', sim], ['tab-lore', !sim]] as const) {
      $(id).classList.toggle('is-active', on);
      $(id).setAttribute('aria-selected', String(on));
    }

    if (ui.toastMessage) this.ticker.notify(ui.toastMessage);
    const log = ui.logs[0];
    this.ticker.idle(log ? `[Day ${log.day} / 拍${log.tick}] ${log.message}` : '世界はまだ静かです。▶ 開始 で時間が流れ始めます。');

    // 時代見出しの1行
    const { day, gameHour } = ui.envClocks;
    const hh = String(Math.floor(gameHour)).padStart(2, '0');
    const mm = String(Math.floor((gameHour % 1) * 60)).padStart(2, '0');
    $('era-badge').textContent = ui.eraName;
    $('world-seed-lbl').textContent = `#${ui.worldSeed}`;
    $('tick-counter').textContent = ui.tick.toLocaleString();
    $('game-time').textContent = `${day}日目 ${hh}:${mm}`;
    $('cycle-lbl').textContent = `${ui.cycleCount}周目`;
    $('pop-lbl').textContent = String(ui.totalPop);
    ($('seed-input') as HTMLInputElement).placeholder = `#${ui.worldSeed}`;
    $('status-tick').textContent = ui.tick.toLocaleString();

    // プレイヤー投入中のみの1行
    const row = $('player-row');
    const ps = ui.playerSummary;
    row.classList.toggle('hidden', ps === null);
    if (ps) {
      row.innerHTML = `<span class="text-fuchsia-300 font-bold">🧭 ${ps.policy} #${ps.agentId}</span><span class="sep"></span><span class="text-slate-400">資産</span><span class="font-mono text-amber-200">${ps.wealth.toFixed(1)}</span><span class="sep"></span><span class="text-slate-400">食料</span><span class="font-mono text-lime-200">${Math.round(ps.satiety)}</span><span class="sep"></span><span class="text-slate-400">体力</span><span class="font-mono text-emerald-200">${Math.round(ps.energy)}</span>`;
    }
    const badge = $('status-badge');
    badge.classList.toggle('hidden', world.players.list.length === 0);

    // 操作行
    const playing = ui.running;
    $('icon-play').textContent = playing ? '⏸ 停止' : '▶ 開始';
    $('btn-toggle').className = `btn ${playing ? 'btn-selected' : 'btn-primary'}`;
    $('btn-speed').textContent = ui.speed === OBSERVE_SPEED ? '観察 1/秒' : `×${ui.speed}`;
    $('btn-day-pace').textContent = `一日の早さ ×${ui.dayPace}`;
    // 観察再生と補間：一時停止・再開・速度変更・創世・一括実行・プレイヤー投入の直後は、古い Tick との補間を捨てる
    if (this.world3d) {
      this.world3d.setObserve(ui.speed === OBSERVE_SPEED);
      const key = `${ui.running}|${ui.speed}|${ui.bulkProgress !== null}|${world.players.list.length}`;
      if (key !== this.interpKey || world !== this.lastWorldRef) this.world3d.resetInterp();
      this.interpKey = key;
      this.lastWorldRef = world;
      if (this.is3d()) this.syncPov();
    }
    const bulk = $('btn-fast-sim');
    if (ui.bulkProgress !== null) {
      bulk.textContent = `■ 中止 ${Math.floor(ui.bulkProgress * 100)}%`;
      bulk.className = 'btn btn-selected';
      bulk.style.background = `linear-gradient(90deg, #0f766e ${ui.bulkProgress * 100}%, #134e4a ${ui.bulkProgress * 100}%)`;
    } else {
      bulk.textContent = '⏩ 20,000T';
      bulk.className = 'btn btn-gold';
      bulk.style.background = '';
    }
    $('btn-pc-compare').classList.toggle('btn-selected', this.viewModel.isComparing());

    this.syncManual();
    // 3D：選んだ人へ寄る視点は、選んでいる時だけ
    $('view-presets').querySelector('[data-preset="focus"]')?.classList.toggle('hidden', ui.selectedAgent === null);

    if (this.status.isOpen()) this.renderStatus(ui, world);
    else if (sim) this.drawWorld(world, ui.envClocks);
  }

  /** ステータスの中身（開いている間だけ） */
  private renderStatus(ui: SimulatorUiState, world: SimulationWorldState): void {
    renderMetrics(ui);
    renderInspector(ui);
    renderLegendSlots(ui);
    renderPlayers(world, this.viewModel);
    if (this.status.item() === 'logs') renderLogs(ui);
    if (this.status.item() === 'wchart') this.chartRenderer.render(ui.recentHistory);
    const now = performance.now();
    if (now - this.lastCounts >= COUNTS_MS) {
      this.lastCounts = now;
      const rc = this.recordsViewModel.getCounts();
      const counts: Partial<Record<StatusItem, number>> = {
        legends: ui.chronicleCount,
        players: world.players.list.length,
        chronicle: ui.chronicleCount,
        logs: ui.logs.length,
      };
      for (const [k, v] of Object.entries(rc)) counts[`records:${k as RecordsTab}`] = v;
      this.status.setCounts(counts);
    }
  }
}
