/**
 * シミュレーターメイン画面 View: SimulatorView（DATA_FLOW.md 準拠）
 */

import '../models/desktopBridge';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldConfigRepository } from '../repositories/WorldConfigRepository';
import type { SimulatorViewModel } from '../viewmodels/SimulatorViewModel';
import type { ChronicleViewModel } from '../viewmodels/ChronicleViewModel';
import type { SimulatorUiState } from '../state/SimulatorUiState';
import { WorldCanvasRenderer } from './WorldCanvasRenderer';
import { WorldRenderer3D } from './WorldRenderer3D';
import { ChartCanvasRenderer } from './ChartCanvasRenderer';
import { POLICIES, POLICY_ACT_LABELS, POLICY_CATEGORIES, POLICY_ORDER, type PlayerPolicy } from '../models/PlayerTypes';
import type { InterventionMetrics } from '../engine/PlayerCharacters';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class SimulatorView {
  private readonly viewModel: SimulatorViewModel;
  private readonly chronicleViewModel: ChronicleViewModel;
  private readonly worldRenderer: WorldCanvasRenderer;
  /** 3D の描画（初めて 3D に切り替えた時に作る） */
  private world3d: WorldRenderer3D | null = null;
  private readonly chartRenderer: ChartCanvasRenderer;
  private toastTimer: number | null = null;

  constructor(
    viewModel: SimulatorViewModel,
    chronicleViewModel: ChronicleViewModel,
    configRepo: WorldConfigRepository
  ) {
    this.viewModel = viewModel;
    this.chronicleViewModel = chronicleViewModel;

    const worldCanvas = document.getElementById('world-canvas') as HTMLCanvasElement;
    const worldContainer = document.getElementById('world-canvas-container')!;
    const chartCanvas = document.getElementById('chart-canvas') as HTMLCanvasElement;
    const chartContainer = document.getElementById('chart-container')!;

    this.worldRenderer = new WorldCanvasRenderer(
      worldCanvas,
      worldContainer,
      configRepo.getFacilities()
    );
    this.chartRenderer = new ChartCanvasRenderer(chartCanvas, chartContainer);

    this.bindEvents(worldCanvas);
    this.bindViewToggle(worldCanvas, worldContainer);
    this.viewModel.subscribe((uiState, worldState) => {
      this.render(uiState, worldState);
      this.chronicleViewModel.refreshIfOpen();
    });
  }

  private bindEvents(worldCanvas: HTMLCanvasElement): void {
    document.getElementById('tab-simulator')?.addEventListener('click', () => {
      this.viewModel.setActiveTab('simulator');
    });
    document.getElementById('tab-lore')?.addEventListener('click', () => {
      this.viewModel.setActiveTab('lore');
    });

    document.getElementById('btn-toggle')?.addEventListener('click', () => {
      this.viewModel.toggleRunning(performance.now());
    });
    document.getElementById('btn-speed')?.addEventListener('click', () => {
      this.viewModel.cycleSpeed();
    });
    document.getElementById('btn-fast-sim')?.addEventListener('click', () => {
      this.viewModel.fastForward(300);
    });
    document.getElementById('btn-chronicle')?.addEventListener('click', () => {
      this.chronicleViewModel.openModal();
    });
    document.getElementById('btn-reset')?.addEventListener('click', () => {
      const seedInput = document.getElementById('seed-input') as HTMLInputElement | null;
      const raw = seedInput?.value.trim() ?? '';
      const parsed = raw ? Number.parseInt(raw, 10) : Number.NaN;
      this.viewModel.resetWorld(Number.isFinite(parsed) && parsed > 0 ? parsed : undefined);
    });
    document.getElementById('btn-export')?.addEventListener('click', async () => {
      const csv = this.viewModel.buildCsvExport();
      if (!csv) {
        this.viewModel.notifyToast('まだ履歴データがありません（1Tick以上進めてから保存してください）');
        return;
      }
      if (window.desktopApi?.saveCsv) {
        const res = await window.desktopApi.saveCsv(csv.filename, csv.content);
        if (res.saved) {
          this.viewModel.notifyToast(`CSVを保存しました: ${res.filePath}`);
        } else {
          this.viewModel.notifyToast(`CSV保存エラー: ${res.error ?? '不明なエラー'}`);
        }
        return;
      }
      const blob = new Blob([csv.content], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = csv.filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      this.viewModel.notifyToast(`CSVをダウンロードしました: ${csv.filename}`);
    });
    // プレイヤーキャラクターの投入：方針は分類ごとのまとまり（optgroup）で、同じ分類が隣り合う
    const policySelect = document.getElementById('pc-policy') as HTMLSelectElement | null;
    if (policySelect) {
      policySelect.innerHTML = POLICY_CATEGORIES.map(
        (c) =>
          `<optgroup label="${escapeHtml(c.label)}">${POLICY_ORDER.filter((p) => POLICIES[p].category === c.id)
            .map((p) => `<option value="${p}">${escapeHtml(POLICIES[p].label)}</option>`)
            .join('')}</optgroup>`
      ).join('');
      const describe = (): void => {
        const d = POLICIES[policySelect.value as PlayerPolicy];
        const desc = document.getElementById('pc-policy-desc');
        if (d && desc) desc.textContent = `${d.label}：${d.summary}（W = ${d.w.map((v) => v.toFixed(1)).join(' / ')}）`;
      };
      policySelect.addEventListener('change', describe);
      describe();
    }
    document.getElementById('btn-pc-insert')?.addEventListener('click', () => {
      const v = (policySelect?.value ?? 'evangelist') as PlayerPolicy;
      this.viewModel.insertPlayer(v);
    });
    document.getElementById('btn-pc-compare')?.addEventListener('click', () => {
      this.viewModel.compareBaseline();
    });

    document.getElementById('btn-stimulate')?.addEventListener('click', () => {
      this.viewModel.stimulateTransgression();
    });
    document.getElementById('btn-clear-logs')?.addEventListener('click', () => {
      this.viewModel.clearLogs();
    });

    const cardsContainer = document.getElementById('legend-cards-container');
    cardsContainer?.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement).closest('[data-forged-card="true"]');
      if (target) {
        this.chronicleViewModel.openModal();
      }
    });

    // 地図の拡大（ホイール）・移動（ドラッグ）・全体に戻す（ダブルクリック）・個体の選択（クリック）
    const frac = (e: MouseEvent): { fx: number; fy: number } => {
      const rect = worldCanvas.getBoundingClientRect();
      return { fx: (e.clientX - rect.left) / rect.width, fy: (e.clientY - rect.top) / rect.height };
    };
    const redraw = (): void => {
      const ui = this.viewModel.getUiState();
      this.worldRenderer.render(this.viewModel.getWorldState(), ui.envClocks);
    };
    worldCanvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const { fx, fy } = frac(e);
        this.worldRenderer.zoomAt(fx, fy, Math.exp(-e.deltaY * 0.0015));
        redraw();
      },
      { passive: false }
    );
    let drag: { x: number; y: number; moved: boolean } | null = null;
    worldCanvas.addEventListener('mousedown', (e) => {
      drag = { x: e.clientX, y: e.clientY, moved: false };
    });
    window.addEventListener('mousemove', (e) => {
      if (!drag) return;
      const rect = worldCanvas.getBoundingClientRect();
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      drag.moved = true;
      this.worldRenderer.panBy(dx / rect.width, dy / rect.height);
      drag.x = e.clientX;
      drag.y = e.clientY;
      worldCanvas.style.cursor = 'grabbing';
      redraw();
    });
    window.addEventListener('mouseup', () => {
      worldCanvas.style.cursor = '';
      // ドラッグの直後のクリックでは選択しない
      if (drag?.moved) setTimeout(() => (drag = null), 0);
      else drag = null;
    });
    worldCanvas.addEventListener('dblclick', () => {
      this.worldRenderer.resetView();
      redraw();
    });
    worldCanvas.addEventListener('click', (e) => {
      if (drag?.moved) return;
      const { fx, fy } = frac(e);
      const p = this.worldRenderer.toWorld(fx, fy);
      this.viewModel.selectAgentAt(p.x, p.y, 0.045 / this.worldRenderer.getZoom());
    });

    window.addEventListener('resize', () => {
      const ui = this.viewModel.getUiState();
      if (ui.activeTab === 'simulator') {
        if (this.world3d?.isVisible()) this.world3d.resize();
        else this.worldRenderer.render(this.viewModel.getWorldState(), ui.envClocks);
        this.chartRenderer.render(ui.recentHistory);
      }
    });
  }

  /** 2D の地図と 3D の描画を切り替える */
  private bindViewToggle(worldCanvas: HTMLCanvasElement, container: HTMLElement): void {
    const btn = document.getElementById('btn-view-3d');
    const hint = document.getElementById('view-3d-hint');
    btn?.addEventListener('click', () => {
      try {
        if (!this.world3d) this.world3d = new WorldRenderer3D(container);
      } catch (e) {
        this.showToast(`3D 描画を始められませんでした：${String(e)}`);
        return;
      }
      const to3d = !this.world3d.isVisible();
      if (to3d) {
        worldCanvas.style.display = 'none';
        this.world3d.show();
        const ui = this.viewModel.getUiState();
        this.world3d.update(this.viewModel.getWorldState(), ui.envClocks);
      } else {
        this.world3d.hide();
        worldCanvas.style.display = '';
        const ui = this.viewModel.getUiState();
        this.worldRenderer.render(this.viewModel.getWorldState(), ui.envClocks);
      }
      btn.textContent = to3d ? '2D の地図' : '3D で見る';
      hint?.classList.toggle('hidden', !to3d);
    });
    this.world3dDblclick(container);
  }

  /** 3D ではダブルクリックで全体の眺めに戻す */
  private world3dDblclick(container: HTMLElement): void {
    container.addEventListener('dblclick', (e) => {
      if (this.world3d?.isVisible() && e.target === this.world3d.canvas) this.world3d.resetView();
    });
  }

  /** 世界の描画：3D を見ていれば 3D、そうでなければ 2D の地図 */
  private drawWorld(world: SimulationWorldState, env: SimulatorUiState['envClocks']): void {
    if (this.world3d?.isVisible()) this.world3d.update(world, env);
    else this.worldRenderer.render(world, env);
  }

  /** 投入したプレイヤーキャラクターの様子と、介入なしのベースラインとの比較 */
  private renderPlayers(world: SimulationWorldState): void {
    const list = document.getElementById('pc-list');
    if (list) {
      const byId = new Map(world.agents.filter((a) => a.player).map((a) => [a.id, a]));
      list.innerHTML = world.players.list
        .map((r) => {
          const d = POLICIES[r.policy];
          const a = byId.get(r.agentId);
          const trust = r.trustDays > 0 ? (r.trustSum / r.trustDays).toFixed(2) : '—';
          const acts = r.policy === 'merchant' ? r.acts.toFixed(1) : String(Math.round(r.acts));
          const state = r.endedTick !== null ? `Tick ${r.endedTick} に去った` : a ? escapeHtml(a.intent) : '';
          return `<div class="rounded-lg border border-fuchsia-900/50 bg-slate-950/70 p-2 text-[11px] leading-relaxed">
            <div class="flex justify-between"><span class="font-bold text-fuchsia-300">${escapeHtml(d.label)} #${r.agentId}</span><span class="font-mono text-slate-500">Tick ${r.insertedTick}〜</span></div>
            <div class="text-slate-300">${escapeHtml(POLICY_ACT_LABELS[r.policy])} <b class="font-mono text-slate-100">${acts}</b>・信頼（1km 以内の S 平均）<b class="font-mono text-slate-100">${trust}</b>・S≥0.9 の人 <b class="font-mono text-slate-100">${r.closeAllies}</b></div>
            <div class="text-slate-400">組織 ${r.orgType ? escapeHtml(r.orgType) : 'なし'}・${r.territoryId !== null ? `領域 ${r.territoryId} に住む` : '領域に住まない'}${a?.interpreter ? '・通訳' : ''}${a?.diplomat ? '・外交の口' : ''}</div>
            <div class="text-slate-500 truncate">${state}</div>
          </div>`;
        })
        .join('');
    }
    const box = document.getElementById('pc-compare');
    if (!box) return;
    const cmp = this.viewModel.getComparison();
    if (!cmp) {
      box.classList.toggle('hidden', !this.viewModel.isComparing());
      if (this.viewModel.isComparing()) box.innerHTML = '<p class="text-[11px] text-slate-400">介入しなかった世界を進めています…</p>';
      return;
    }
    box.classList.remove('hidden');
    const rows: [string, (m: InterventionMetrics) => string][] = [
      ['人間（介入者を除く）', (m) => String(m.humans)],
      ['飢えの割合', (m) => `${(100 * m.hungerShare).toFixed(0)}%`],
      ['生きた領域・統治', (m) => `${m.territories}・${m.governed}`],
      ['組織', (m) => String(m.organizations)],
      ['W の標準偏差', (m) => m.wSd.map((v) => v.toFixed(2)).join(' / ')],
      ['成った売り買い', (m) => String(m.trades)],
      ['妨害・協定', (m) => `${m.obstructions}・${m.pacts}`],
      ['書かれた記録', (m) => String(m.records)],
      ['通訳・運ぶ担い手', (m) => `${m.interpreters}・${m.carriers}`],
      ['介入者と NPC の S 平均', (m) => (m.meanSToPlayers === null ? '—' : m.meanSToPlayers.toFixed(3))],
    ];
    box.innerHTML = `<table class="w-full text-[11px]"><thead><tr class="text-slate-500"><th class="text-left font-medium">Tick ${cmp.current.tick} の比較</th><th class="text-right font-medium">介入した世界</th><th class="text-right font-medium">介入しなかった世界</th></tr></thead><tbody>${rows
      .map(([label, f]) => `<tr class="border-t border-slate-800"><td class="text-slate-400">${label}</td><td class="text-right font-mono text-fuchsia-200">${f(cmp.current)}</td><td class="text-right font-mono text-slate-300">${f(cmp.baseline)}</td></tr>`)
      .join('')}</tbody></table><p class="mt-1 text-[10px] text-slate-500">差には介入者の行いと、その後の偶然の揺らぎの両方が含まれます。</p>`;
  }

  private render(ui: SimulatorUiState, world: SimulationWorldState): void {
    // タブ表示切替
    const simPane = document.getElementById('pane-simulator')!;
    const lorePane = document.getElementById('pane-lore')!;
    const simCtrl = document.getElementById('sim-header-controls')!;
    const tabSimBtn = document.getElementById('tab-simulator')!;
    const tabLoreBtn = document.getElementById('tab-lore')!;

    if (ui.activeTab === 'simulator') {
      simPane.classList.remove('hidden');
      simCtrl.classList.remove('hidden');
      lorePane.classList.add('hidden');
      tabSimBtn.className =
        'px-3 py-1 rounded-md text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40 transition';
      tabLoreBtn.className =
        'px-3 py-1 rounded-md text-xs font-medium text-slate-400 hover:text-slate-200 transition';
    } else {
      simPane.classList.add('hidden');
      simCtrl.classList.add('hidden');
      lorePane.classList.remove('hidden');
      tabLoreBtn.className =
        'px-3 py-1 rounded-md text-xs font-semibold bg-sky-500/20 text-sky-300 border border-sky-500/40 transition';
      tabSimBtn.className =
        'px-3 py-1 rounded-md text-xs font-medium text-slate-400 hover:text-slate-200 transition';
    }

    if (ui.toastMessage) {
      this.showToast(ui.toastMessage);
    }

    // ヘッダー状態更新
    document.getElementById('world-seed-lbl')!.textContent = `#${ui.worldSeed} (C${ui.cycleCount})`;
    document.getElementById('tick-counter')!.textContent = String(ui.tick);
    document.getElementById('era-badge')!.textContent = ui.eraName;
    document.getElementById('chronicle-count-badge')!.textContent = String(ui.chronicleCount);
    document.getElementById('btn-speed')!.textContent = `${ui.speed}x`;

    const toggleBtn = document.getElementById('btn-toggle')!;
    const playIcon = document.getElementById('icon-play')!;
    if (ui.running) {
      playIcon.textContent = '⏸ 一時停止';
      toggleBtn.className = 'h-8 w-28 inline-flex items-center justify-center gap-1 rounded-md text-xs font-medium border transition bg-amber-600 hover:bg-amber-500 border-amber-500 text-white';
    } else {
      playIcon.textContent = '▶ 開始';
      toggleBtn.className = 'h-8 w-28 inline-flex items-center justify-center gap-1 rounded-md text-xs font-medium border transition bg-sky-600 hover:bg-sky-500 border-sky-500 text-white';
    }

    this.renderPlayers(world);

    // 環境クロック（日付はゲーム時間、潮位・白霧は行動を刻む社会のリズム）
    const { day, gameHour } = ui.envClocks;
    const hh = String(Math.floor(gameHour)).padStart(2, '0');
    const mm = String(Math.floor((gameHour % 1) * 60)).padStart(2, '0');
    document.getElementById('game-time')!.textContent = `${day}日目 ${hh}:${mm}`;
    // 月・潮・濃霧は HUD に出さず、世界の描画（WorldCanvasRenderer）で表す

    // メトリクス更新
    const latest = ui.latestMetrics;
    if (latest) {
      document.getElementById('hybrid-counter')!.textContent =
        `${latest.rebelCount}人 / ${latest.totalHybridsBorn}人`;
      document.getElementById('total-pop')!.textContent =
        `総人口: ${latest.totalPop}（食料自律収束）`;
      document.getElementById('pop-yama')!.textContent = `⛰️ 山の民: ${latest.yamaPop}`;
      document.getElementById('pop-human')!.textContent = `⚖️ 人間(混血系): ${latest.humanPop}`;
      document.getElementById('pop-umi')!.textContent = `🌊 海の民: ${latest.umiPop}`;

      const tot = latest.totalPop || 1;
      (document.getElementById('bar-yama') as HTMLElement).style.width =
        `${(latest.yamaPop / tot) * 100}%`;
      (document.getElementById('bar-human') as HTMLElement).style.width =
        `${(latest.humanPop / tot) * 100}%`;
      (document.getElementById('bar-umi') as HTMLElement).style.width =
        `${(latest.umiPop / tot) * 100}%`;

      document.getElementById('stat-wealth')!.textContent = latest.totalWealth.toLocaleString();
      document.getElementById('stat-core-mem')!.textContent = latest.coreMemory.toLocaleString();
      document.getElementById('stat-yama-metrics')!.textContent =
        `${latest.kirimizuStock} / ${ui.sandArtCount} / ${ui.dispersedCount}`;
      document.getElementById('stat-noise')!.textContent = `${Math.round(latest.avgNoise)}%`;
      document.getElementById('stat-repel')!.textContent =
        `${latest.activePairs}組 / ${latest.avgRepulsion.toFixed(2)}x`;
      document.getElementById('stat-incidents')!.textContent =
        `${latest.statues}体 / ${latest.naturalDeaths}`;

      document.getElementById('stat-biomass')!.textContent = `${Math.round(latest.wildBiomassIndex)}%`;
      document.getElementById('stat-food')!.textContent =
        latest.foodSufficiency !== null
          ? `${latest.foodSufficiency.toFixed(2)}（${ui.foodRegimeLabel}）`
          : '-';
      document.getElementById('stat-food-stock')!.textContent =
        `生 ${Math.round(latest.rawFoodStock)} / 保存 ${Math.round(latest.preservedFoodStock)}`;
      document.getElementById('stat-sectors')!.textContent =
        `${latest.primarySectorPop} / ${latest.secondarySectorPop} / ${latest.tertiarySectorPop}`;
      document.getElementById('stat-conflicts')!.textContent = `${latest.internalConflicts}`;
      document.getElementById('stat-communities')!.textContent =
        latest.activeCommunityTypes.length > 0 ? latest.activeCommunityTypes.join(' / ') : 'なし';

      document.getElementById('lbl-w1')!.textContent =
        `w1:${latest.w1 >= 0 ? '+' : ''}${latest.w1.toFixed(2)}`;
      document.getElementById('lbl-w2')!.textContent =
        `w2:${latest.w2 >= 0 ? '+' : ''}${latest.w2.toFixed(2)}`;
      document.getElementById('lbl-w3')!.textContent =
        `w3:${latest.w3 >= 0 ? '+' : ''}${latest.w3.toFixed(2)}`;
      document.getElementById('lbl-w4')!.textContent =
        `w4:${latest.w4 >= 0 ? '+' : ''}${latest.w4.toFixed(2)}`;
    }

    // 個体インスペクタ
    const insp = document.getElementById('agent-inspector')!;
    if (ui.selectedAgent) {
      const sa = ui.selectedAgent;
      insp.classList.remove('hidden');
      document.getElementById('insp-name')!.textContent = sa.displayName;
      document.getElementById('insp-species')!.textContent = sa.speciesLabel;
      document.getElementById('insp-role')!.textContent = sa.role;
      document.getElementById('insp-scale-val')!.textContent = sa.scaleText;
      (document.getElementById('insp-scale-bar') as HTMLElement).style.width = `${sa.scalePercent}%`;
      document.getElementById('insp-energy-val')!.textContent = sa.energyText;
      (document.getElementById('insp-energy-bar') as HTMLElement).style.width = `${sa.energyPercent}%`;
      document.getElementById('insp-noise-val')!.textContent = sa.noiseText;
      (document.getElementById('insp-noise-bar') as HTMLElement).style.width =
        `${sa.rebellionPercent}%`;
      document.getElementById('insp-heritage')!.textContent = sa.heritagePosture;
      document.getElementById('insp-artifact')!.textContent = sa.artifactName;
      document.getElementById('insp-w12')!.textContent = sa.w12Text;
      document.getElementById('insp-w34')!.textContent = sa.w34Text;
      document.getElementById('insp-intent')!.textContent = sa.intent;
    } else {
      insp.classList.add('hidden');
    }

    // 偉人スロット・ログ・Canvas描画
    this.renderLegendSlots(ui);
    this.renderLogs(ui);
    if (ui.activeTab === 'simulator') {
      this.drawWorld(world, ui.envClocks);
      this.chartRenderer.render(ui.recentHistory);
    }
  }

  private renderLegendSlots(ui: SimulatorUiState): void {
    const container = document.getElementById('legend-cards-container')!;
    container.innerHTML = ui.legendSlots
      .map((slot) => {
        if (slot.isForged) {
          return `
            <div data-forged-card="true" class="cursor-pointer p-2.5 rounded-lg bg-slate-950 border border-slate-700/90 hover:border-amber-500/60 transition flex flex-col justify-between">
              <div>
                <div class="flex items-center justify-between gap-1">
                  <span class="text-[10px] font-mono text-slate-400">${escapeHtml(slot.phaseCode)}</span>
                  <span class="text-[9px] font-mono px-1.5 py-0.2 rounded ${slot.badgeClass}">${escapeHtml(slot.badgeText)}</span>
                </div>
                <div class="font-serif text-xs font-bold mt-0.5 truncate" style="color:${escapeHtml(slot.color)}">${escapeHtml(slot.fullName)}</div>
                <div class="text-[10px] text-slate-300 truncate mt-0.5">${escapeHtml(slot.eraShortTitle)}</div>
              </div>
              <div class="mt-1.5 pt-1 border-t border-slate-800/80 text-[9px] text-amber-300/90 truncate">
                🗡️ ${escapeHtml(slot.artifactName)}
              </div>
            </div>
          `;
        }
        return `
          <div class="p-2.5 rounded-lg border ${slot.isNext ? 'bg-slate-850 border-sky-500/40' : 'bg-slate-950/50 border-slate-800/60 opacity-50'} flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between">
                <span class="text-[10px] font-mono text-slate-400">${escapeHtml(slot.phaseCode)}</span>
                <span class="text-[9px] font-mono ${slot.badgeClass}">${escapeHtml(slot.badgeText)}</span>
              </div>
              <div class="text-xs font-bold text-slate-500 mt-1">？？？</div>
            </div>
            <p class="text-[9px] text-slate-500 mt-1.5 leading-tight">${escapeHtml(slot.eraShortTitle)}</p>
          </div>
        `;
      })
      .join('');
  }

  private renderLogs(ui: SimulatorUiState): void {
    const logEl = document.getElementById('event-log')!;
    logEl.innerHTML = ui.logs
      .map(
        (item) =>
          `<div class="${item.colorClass}">[Day ${item.day} / T${item.tick}] ${escapeHtml(item.message)}</div>`
      )
      .join('');
  }

  private showToast(msg: string): void {
    const t = document.getElementById('toast')!;
    t.textContent = msg;
    t.classList.remove('translate-y-20', 'opacity-0');
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
    }
    this.toastTimer = window.setTimeout(() => {
      t.classList.add('translate-y-20', 'opacity-0');
    }, 3000);
  }
}
