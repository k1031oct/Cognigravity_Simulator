/**
 * 記録庫モーダル View: RecordsModalView（DATA_FLOW.md 準拠）
 */

import type { RecordsViewModel } from '../viewmodels/RecordsViewModel';
import type { SimulatorViewModel } from '../viewmodels/SimulatorViewModel';
import { RECORDS_TAB_LABELS, type RecordsTab, type RecordsUiState } from '../state/RecordsUiState';
import { ORG_RECORD_LABELS, type OrgRecordCategory } from '../data/organizations';

function escapeHtml(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** 一度に描く行の上限（年表・刻まれた記録は長くなるので、新しいものから） */
const MAX_LINES = 400;

export class RecordsModalView {
  private readonly modalEl: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly tabsEl: HTMLElement;
  private readonly filterEl: HTMLElement;
  private readonly bodyEl: HTMLElement;

  constructor(
    private readonly viewModel: RecordsViewModel,
    simViewModel: SimulatorViewModel
  ) {
    this.modalEl = document.getElementById('records-modal')!;
    this.titleEl = document.getElementById('records-title')!;
    this.tabsEl = document.getElementById('records-tabs')!;
    this.filterEl = document.getElementById('records-filter')!;
    this.bodyEl = document.getElementById('records-body')!;

    document.getElementById('btn-records')?.addEventListener('click', () => this.viewModel.openModal());
    document.getElementById('btn-close-records')?.addEventListener('click', () => this.viewModel.closeModal());
    document.getElementById('btn-copy-records')?.addEventListener('click', () => {
      navigator.clipboard.writeText(this.viewModel.getCopyableMarkdown()).then(() => {
        simViewModel.notifyToast('記録庫の内容をクリップボードにコピーしました！');
      });
    });
    this.modalEl.addEventListener('click', (e) => {
      if (e.target === this.modalEl) this.viewModel.closeModal();
    });
    this.tabsEl.addEventListener('click', (e) => {
      const tab = (e.target as HTMLElement).closest<HTMLElement>('[data-tab]')?.dataset.tab;
      if (tab) this.viewModel.selectTab(tab as RecordsTab);
    });
    this.filterEl.addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-category]');
      if (el) this.viewModel.selectCategory(el.dataset.category === 'all' ? null : (el.dataset.category as OrgRecordCategory));
    });

    this.viewModel.subscribe((state) => this.render(state));
  }

  private render(state: RecordsUiState): void {
    if (!state.isOpen) {
      this.modalEl.classList.add('hidden');
      return;
    }
    this.modalEl.classList.remove('hidden');
    this.titleEl.textContent = state.title;

    this.tabsEl.innerHTML = (Object.keys(RECORDS_TAB_LABELS) as RecordsTab[])
      .map((tab) => {
        const active = tab === state.tab;
        return `<button type="button" data-tab="${tab}" class="px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
          active ? 'bg-teal-500/25 border-teal-400/60 text-teal-200' : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
        }">${RECORDS_TAB_LABELS[tab]} <span class="text-[10px] opacity-70">${state.counts[tab]}</span></button>`;
      })
      .join('');

    if (state.tab === 'chronicle') {
      const cats: (OrgRecordCategory | 'all')[] = ['all', ...(Object.keys(ORG_RECORD_LABELS) as OrgRecordCategory[])];
      this.filterEl.classList.remove('hidden');
      this.filterEl.innerHTML = cats
        .map((c) => {
          const active = (c === 'all' && state.category === null) || c === state.category;
          return `<button type="button" data-category="${c}" class="px-2 py-1 rounded-md text-[11px] border ${
            active ? 'bg-amber-500/20 border-amber-400/50 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
          }">${c === 'all' ? 'すべて' : ORG_RECORD_LABELS[c]}</button>`;
        })
        .join('');
    } else {
      this.filterEl.classList.add('hidden');
      this.filterEl.innerHTML = '';
    }

    const scrollTop = this.bodyEl.scrollTop;
    this.bodyEl.innerHTML = state.sections
      .map((sec) => {
        const shown = sec.lines.slice(0, MAX_LINES);
        const more = sec.lines.length - shown.length;
        const body =
          shown.length === 0
            ? '<p class="text-slate-500 text-xs">まだ記録はありません。シミュレーションを進めると、組織・統治・外交の出来事がここに積み上がります。</p>'
            : `<ul class="space-y-1">${shown.map((l) => `<li class="text-xs text-slate-300 leading-relaxed border-b border-slate-800/60 pb-1">${escapeHtml(l)}</li>`).join('')}</ul>` +
              (more > 0 ? `<p class="text-[11px] text-slate-500 mt-2">ほか ${more} 件（「コピー」ですべて書き出せます）</p>` : '');
        return `<section><h3 class="font-serif text-sm font-bold text-teal-300 mb-2">${escapeHtml(sec.heading)}</h3>${body}</section>`;
      })
      .join('');
    this.bodyEl.scrollTop = scrollTop;
  }
}
