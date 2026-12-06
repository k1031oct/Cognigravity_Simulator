/**
 * インタラクティブ・ロアWiki View: LoreWikiView（DATA_FLOW.md 準拠）
 */

import type { LoreWikiViewModel } from '../viewmodels/LoreWikiViewModel';
import type { LoreWikiUiState } from '../state/LoreWikiUiState';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class LoreWikiView {
  private readonly viewModel: LoreWikiViewModel;
  private lastRenderedArticleId = '';

  constructor(viewModel: LoreWikiViewModel) {
    this.viewModel = viewModel;
    this.bindEvents();
    this.viewModel.subscribe((state) => this.render(state));
  }

  private bindEvents(): void {
    document.getElementById('wiki-btn-back')?.addEventListener('click', () => {
      this.viewModel.goBack();
    });
    document.getElementById('wiki-btn-forward')?.addEventListener('click', () => {
      this.viewModel.goForward();
    });
    document.getElementById('wiki-btn-expand-all')?.addEventListener('click', () => {
      this.viewModel.expandAll();
    });
    document.getElementById('wiki-btn-collapse-all')?.addEventListener('click', () => {
      this.viewModel.collapseAll();
    });
    document.getElementById('wiki-btn-home')?.addEventListener('click', () => {
      this.viewModel.navigateTo('home');
    });

    const searchInput = document.getElementById('wiki-search-input') as HTMLInputElement;
    const clearBtn = document.getElementById('wiki-btn-clear-search')!;

    searchInput?.addEventListener('input', () => {
      this.viewModel.setSearchQuery(searchInput.value);
    });
    clearBtn?.addEventListener('click', () => {
      searchInput.value = '';
      this.viewModel.setSearchQuery('');
    });

    document.getElementById('wiki-btn-mobile-menu')?.addEventListener('click', () => {
      const open = !this.viewModel.getUiState().mobileSidebarOpen;
      this.viewModel.setMobileSidebarOpen(open);
    });
    document.getElementById('wiki-sidebar-backdrop')?.addEventListener('click', () => {
      this.viewModel.setMobileSidebarOpen(false);
    });

    // イベントデリゲーション（記事遷移・カテゴリ開閉・タグフィルタ）
    const lorePane = document.getElementById('pane-lore')!;
    lorePane.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      const navEl = target.closest('[data-wiki-nav]') as HTMLElement | null;
      if (navEl) {
        e.preventDefault();
        const id = navEl.getAttribute('data-wiki-nav');
        if (id) this.viewModel.navigateTo(id);
        return;
      }
      const catEl = target.closest('[data-wiki-cat]') as HTMLElement | null;
      if (catEl) {
        const catId = catEl.getAttribute('data-wiki-cat');
        if (catId) this.viewModel.toggleCategory(catId);
        return;
      }
      const tagEl = target.closest('[data-wiki-tag]') as HTMLElement | null;
      if (tagEl) {
        const tag = tagEl.getAttribute('data-wiki-tag');
        if (tag) {
          searchInput.value = tag;
          this.viewModel.filterByTag(tag);
        }
      }
    });
  }

  /** 本文中の太字と [[WikiLink]] を安全なHTMLに変換する */
  private formatWikiText(text: string): string {
    if (!text) return '';
    let html = escapeHtml(text);
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong class="text-white font-semibold">$1</strong>');
    html = html.replace(/\n/g, '<br>');
    html = html.replace(/\[\[([^\]]+)\]\]/g, (_match, inner: string) => {
      const parts = inner.split('|');
      const targetTitle = parts[0].trim();
      const displayLabel = (parts[1] || parts[0]).trim();
      const resolved = this.viewModel.resolveLinkTarget(targetTitle);

      if (resolved) {
        return `<a href="#${resolved.id}" data-wiki-nav="${resolved.id}" class="wiki-link" title="「${targetTitle}」へジャンプ">${displayLabel}</a>`;
      }
      return `<span class="wiki-link-missing" title="未作成ページ: ${targetTitle}">${displayLabel}</span>`;
    });
    return html;
  }

  private render(state: LoreWikiUiState): void {
    const backBtn = document.getElementById('wiki-btn-back') as HTMLButtonElement;
    const fwdBtn = document.getElementById('wiki-btn-forward') as HTMLButtonElement;
    const clearBtn = document.getElementById('wiki-btn-clear-search')!;
    backBtn.disabled = !state.canGoBack;
    fwdBtn.disabled = !state.canGoForward;
    clearBtn.classList.toggle('hidden', state.searchQuery.length === 0);

    // モバイルドロワー状態
    const sidebar = document.getElementById('wiki-sidebar')!;
    const backdrop = document.getElementById('wiki-sidebar-backdrop')!;
    if (state.mobileSidebarOpen) {
      sidebar.classList.remove('-translate-x-full');
      backdrop.classList.remove('hidden');
    } else {
      sidebar.classList.add('-translate-x-full');
      backdrop.classList.add('hidden');
    }

    // サイドバー描画
    document.getElementById('wiki-article-count')!.textContent =
      `全 ${state.totalArticleCount} 項目収録`;
    const treeNav = document.getElementById('wiki-tree-nav')!;
    if (state.categoryTree.length === 0) {
      treeNav.innerHTML = `<div class="text-center text-slate-500 py-8 text-xs">「${escapeHtml(state.searchQuery)}」に一致する項目はありません</div>`;
    } else {
      treeNav.innerHTML = state.categoryTree
        .map(
          (group) => `
          <div class="mb-1">
            <button data-wiki-cat="${group.category.id}" class="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-slate-800/80 text-left font-semibold text-slate-300 transition">
              <span class="flex items-center gap-2 truncate">
                <span>${group.category.icon}</span>
                <span class="truncate">${escapeHtml(group.category.title)}</span>
              </span>
              <span class="text-[10px] text-slate-500 ml-1">${group.isExpanded ? '▼' : '▶'}</span>
            </button>
            ${
              group.isExpanded
                ? `
              <div class="mt-0.5 ml-3 pl-2.5 border-l border-slate-800 space-y-0.5">
                ${group.items
                  .map((item) => {
                    const active = item.id === state.currentArticle.id;
                    return `
                    <button data-wiki-nav="${item.id}" class="w-full text-left px-2.5 py-1.5 rounded-md transition flex items-center justify-between gap-1 ${active ? 'bg-sky-500/20 text-sky-300 font-semibold border border-sky-500/30' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'}">
                      <span class="truncate">${escapeHtml(item.title)}</span>
                    </button>
                  `;
                  })
                  .join('')}
              </div>
            `
                : ''
            }
          </div>
        `
        )
        .join('');
    }

    // 記事本体＆パンくず描画
    const art = state.currentArticle;
    const cat = state.currentCategory;

    document.getElementById('wiki-breadcrumbs')!.innerHTML = `
      <button data-wiki-nav="home" class="hover:text-sky-400 transition">TOP</button>
      <span>/</span>
      <span class="text-slate-400">${cat ? escapeHtml(cat.title) : ''}</span>
      <span>/</span>
      <span class="text-slate-200 font-medium">${escapeHtml(art.title)}</span>
    `;

    const metaHtml = art.meta
      ? `
      <div class="my-5 bg-slate-950/90 border border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        ${Object.entries(art.meta)
          .map(
            ([k, v]) => `
          <div class="border-l-2 border-sky-500/60 pl-3">
            <div class="text-[10px] font-mono uppercase text-slate-400">${escapeHtml(k)}</div>
            <div class="text-xs font-semibold text-slate-200 mt-0.5">${escapeHtml(v)}</div>
          </div>
        `
          )
          .join('')}
      </div>
    `
      : '';

    const sectionsHtml = art.sections
      .map((sec) => {
        let contentHtml = '';
        if (sec.body) {
          contentHtml += `<p class="text-sm sm:text-[15px] leading-relaxed text-slate-300 space-y-2">${this.formatWikiText(sec.body)}</p>`;
        }
        if (sec.list) {
          contentHtml += `
            <ul class="mt-2.5 space-y-2 text-sm sm:text-[15px] leading-relaxed text-slate-300">
              ${sec.list
                .map(
                  (li) => `
                <li class="flex items-start gap-2.5">
                  <span class="text-sky-400 mt-1 text-xs">◆</span>
                  <span>${this.formatWikiText(li)}</span>
                </li>
              `
                )
                .join('')}
            </ul>
          `;
        }
        return `
          <section class="mt-7 pt-5 border-t border-slate-800/80 first:border-t-0 first:pt-0 first:mt-4">
            <h2 class="text-base sm:text-lg font-bold text-white mb-3 flex items-center gap-2">
              <span class="w-1.5 h-5 rounded-full bg-sky-500 inline-block"></span>
              ${escapeHtml(sec.heading)}
            </h2>
            ${contentHtml}
          </section>
        `;
      })
      .join('');

    const tagsHtml = art.tags
      .map(
        (t) => `
      <button data-wiki-tag="${escapeHtml(t)}" class="px-2 py-0.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] transition">
        #${escapeHtml(t)}
      </button>
    `
      )
      .join('');

    document.getElementById('wiki-article-container')!.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
        <span class="text-xs font-semibold text-sky-400">${cat ? `${cat.icon} ${escapeHtml(cat.title)}` : ''}</span>
        <div class="flex flex-wrap gap-1.5">${tagsHtml}</div>
      </div>
      <h1 class="font-serif text-2xl sm:text-3xl font-bold text-white tracking-tight leading-snug">
        ${escapeHtml(art.title)}
      </h1>
      <p class="mt-3 text-sm text-slate-400 leading-relaxed bg-slate-850/60 border-l-4 border-amber-500/70 p-3.5 rounded-r-lg">
        ${escapeHtml(art.summary)}
      </p>
      ${metaHtml}
      <div class="mt-4">${sectionsHtml}</div>
    `;

    // 逆リンク＆関連項目
    const backlinksHtml = state.backlinks
      .map(
        (b) => `
      <button data-wiki-nav="${b.id}" class="px-3 py-1.5 rounded-lg bg-sky-950/60 hover:bg-sky-900/70 border border-sky-700/50 text-sky-300 text-xs font-medium transition flex items-center gap-1.5">
        <span>🔗</span><span>${escapeHtml(b.title)}</span>
      </button>
    `
      )
      .join('');
    const siblingsHtml = state.siblings
      .map(
        (s) => `
      <button data-wiki-nav="${s.id}" class="px-3 py-1.5 rounded-lg bg-slate-850 hover:bg-slate-800 border border-slate-700/80 text-slate-300 text-xs transition flex items-center gap-1.5">
        <span class="text-slate-500">📄</span><span>${escapeHtml(s.title)}</span>
      </button>
    `
      )
      .join('');
    document.getElementById('wiki-backlinks-list')!.innerHTML =
      backlinksHtml + siblingsHtml || `<span class="text-xs text-slate-500">関連リンクはありません</span>`;

    if (this.lastRenderedArticleId !== art.id) {
      this.lastRenderedArticleId = art.id;
      const scrollEl = document.getElementById('wiki-main-scroll');
      if (scrollEl) scrollEl.scrollTop = 0;
    }
  }
}
