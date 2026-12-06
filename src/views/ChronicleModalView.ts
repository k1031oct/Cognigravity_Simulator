/**
 * 長編編纂年代記モーダル View: ChronicleModalView（DATA_FLOW.md 準拠）
 */

import type { ChronicleViewModel } from '../viewmodels/ChronicleViewModel';
import type { SimulatorViewModel } from '../viewmodels/SimulatorViewModel';
import type { ChronicleUiState } from '../state/ChronicleUiState';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class ChronicleModalView {
  private readonly modalEl: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly bodyEl: HTMLElement;
  private readonly viewModel: ChronicleViewModel;
  private readonly simViewModel: SimulatorViewModel;

  constructor(viewModel: ChronicleViewModel, simViewModel: SimulatorViewModel) {
    this.viewModel = viewModel;
    this.simViewModel = simViewModel;

    this.modalEl = document.getElementById('chronicle-modal')!;
    this.titleEl = document.getElementById('modal-world-title')!;
    this.bodyEl = document.getElementById('chronicle-body')!;

    document.getElementById('btn-close-chronicle')?.addEventListener('click', () => {
      this.viewModel.closeModal();
    });
    document.getElementById('btn-copy-chronicle')?.addEventListener('click', () => {
      const md = this.viewModel.getCopyableMarkdown();
      if (!md) return;
      navigator.clipboard.writeText(md).then(() => {
        this.simViewModel.notifyToast(
          '自動生成された長編年代記テキストをクリップボードにコピーしました！'
        );
      });
    });

    this.modalEl.addEventListener('click', (e) => {
      if (e.target === this.modalEl) {
        this.viewModel.closeModal();
      }
    });

    this.viewModel.subscribe((state) => this.render(state));
  }

  private render(state: ChronicleUiState): void {
    if (!state.isOpen) {
      this.modalEl.classList.add('hidden');
      return;
    }

    this.modalEl.classList.remove('hidden');
    this.titleEl.textContent = `世界線 #${state.worldSeed}（サイクル ${state.cycleCount}）長編編纂年代記（現在：${state.eraName}）`;

    if (state.entries.length === 0) {
      this.bodyEl.innerHTML = `
        <div class="text-center py-10 text-slate-400">
          <p class="text-base font-serif mb-2">まだこの世界線では特異点（偉人）が鋳造されていません。</p>
          <p class="text-xs">「▶ 開始」または「⏩ 歴史早送り(+300T)」を押して、モブたちの越境と反抗から長編の歴史を創発させてください。</p>
        </div>
      `;
      return;
    }

    const introHtml = `
      <div class="bg-slate-950/80 border border-amber-500/30 rounded-xl p-4 text-xs sm:text-sm text-slate-300 space-y-1.5">
        <div class="font-serif font-bold text-amber-300 text-sm">【世界線 #${state.worldSeed} 序章：二元坩堝の記録】</div>
        <p>海と山の境界に立ち上がる潮間帯において、名もなき個体たちの越境と帰還の揺らぎ、そして文化への同調と反抗が積み重なった結果、この世界だけの固有の系譜が紡がれた。以下に刻まれるのは、各時代で臨界を超えた特異点たちの歩みとその余韻である。</p>
      </div>
    `;

    const chaptersHtml = state.entries
      .map(
        (e, idx) => `
      <div class="bg-slate-950 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-3.5">
        <div class="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <span class="text-[11px] font-mono text-slate-400">${escapeHtml(e.phaseCode)} / Tick ${e.birthTick} 昇格</span>
            <h3 class="font-serif text-base sm:text-lg font-bold mt-0.5" style="color:${escapeHtml(e.color)}">${idx + 1}. ${escapeHtml(e.fullName)}</h3>
            <div class="text-xs text-slate-300 font-medium mt-0.5">${escapeHtml(e.eraTitle)}</div>
          </div>
          <div class="text-right font-mono text-[10px] text-slate-400 space-y-0.5">
            <div>偏差 W: (${e.w.map((v) => v.toFixed(2)).join(', ')})</div>
            <div>出自: ${escapeHtml(e.originDesc)}</div>
            <div>昇格時人口: ${e.worldContext.popAtBirth}名 / 混血累計: ${e.worldContext.hybridsBorn}名</div>
          </div>
        </div>
        <div class="space-y-2.5 text-slate-300 text-xs sm:text-sm leading-relaxed">
          ${e.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}
        </div>
        <div class="bg-slate-900/90 border border-slate-800/90 rounded-lg p-3.5 text-xs space-y-2">
          <div class="text-slate-300"><span class="text-teal-300 font-semibold">🏙️ 時代の市井・情景：</span>${escapeHtml(e.streetScene)}</div>
          <div class="text-amber-300 font-semibold">🗡️ ユニーク遺物：${escapeHtml(e.artifactName)}</div>
          <div class="text-slate-300 pl-3 border-l-2 border-amber-500/40 text-[11px]">${escapeHtml(e.artifactLore)}</div>
          <div class="text-sky-300 font-semibold pt-1">⚒️ 派生した量産品：${escapeHtml(e.massProduct)}</div>
          <div class="text-slate-300 pl-3 border-l-2 border-sky-500/40 text-[11px]">${escapeHtml(e.massProductLore)}</div>
          <div class="text-slate-300 pt-1.5 border-t border-slate-800/80 font-medium">${escapeHtml(e.fateOutcomeText)}</div>
        </div>
      </div>
    `
      )
      .join('');

    this.bodyEl.innerHTML = introHtml + chaptersHtml;
  }
}
