/**
 * インタラクティブ・ロアWiki ViewModel: LoreWikiViewModel（DATA_FLOW.md 準拠）
 */

import type { LoreArticleRepository } from '../repositories/LoreArticleRepository';
import type {
  LoreCategoryTreeGroup,
  LoreWikiUiState,
} from '../state/LoreWikiUiState';

export type LoreWikiStateListener = (state: LoreWikiUiState) => void;

export class LoreWikiViewModel {
  private readonly repo: LoreArticleRepository;
  private readonly listeners = new Set<LoreWikiStateListener>();

  private currentId = 'home';
  private history: string[] = ['home'];
  private historyIndex = 0;
  private readonly expandedCategories: Set<string>;
  private searchQuery = '';
  private mobileSidebarOpen = false;
  private uiState: LoreWikiUiState;

  constructor(repo: LoreArticleRepository) {
    this.repo = repo;
    this.expandedCategories = new Set(repo.getCategories().map((c) => c.id));
    this.uiState = this.computeUiState();
  }

  /** UI状態の購読を登録する */
  public subscribe(listener: LoreWikiStateListener): () => void {
    this.listeners.add(listener);
    listener(this.uiState);
    return () => this.listeners.delete(listener);
  }

  /** 現在のUI状態を取得する */
  public getUiState(): LoreWikiUiState {
    return this.uiState;
  }

  /** 指定記事IDへ遷移する */
  public navigateTo(articleId: string, pushHistory = true): void {
    const article = this.repo.getArticleById(articleId);
    if (!article) return;

    this.currentId = articleId;
    this.expandedCategories.add(article.category);
    this.mobileSidebarOpen = false;

    if (pushHistory) {
      if (this.history[this.historyIndex] !== articleId) {
        this.history = this.history.slice(0, this.historyIndex + 1);
        this.history.push(articleId);
        this.historyIndex = this.history.length - 1;
      }
    }

    this.emitChange();
  }

  /** 前の記事へ戻る */
  public goBack(): void {
    if (this.historyIndex > 0) {
      this.historyIndex--;
      this.navigateTo(this.history[this.historyIndex], false);
    }
  }

  /** 次の記事へ進む */
  public goForward(): void {
    if (this.historyIndex < this.history.length - 1) {
      this.historyIndex++;
      this.navigateTo(this.history[this.historyIndex], false);
    }
  }

  /** カテゴリの開閉をトグルする */
  public toggleCategory(categoryId: string): void {
    if (this.expandedCategories.has(categoryId)) {
      this.expandedCategories.delete(categoryId);
    } else {
      this.expandedCategories.add(categoryId);
    }
    this.emitChange();
  }

  /** 全カテゴリを展開する */
  public expandAll(): void {
    for (const c of this.repo.getCategories()) {
      this.expandedCategories.add(c.id);
    }
    this.emitChange();
  }

  /** 全カテゴリを折りたたむ */
  public collapseAll(): void {
    this.expandedCategories.clear();
    this.emitChange();
  }

  /** 検索クエリを更新する */
  public setSearchQuery(query: string): void {
    this.searchQuery = query;
    this.emitChange();
  }

  /** タグで検索フィルタを適用する */
  public filterByTag(tag: string): void {
    this.searchQuery = tag;
    this.mobileSidebarOpen = true;
    this.emitChange();
  }

  /** モバイル用ドロワー開閉を切り替える */
  public setMobileSidebarOpen(open: boolean): void {
    this.mobileSidebarOpen = open;
    this.emitChange();
  }

  /** Wikiリンク解決をリポジトリへ委譲する */
  public resolveLinkTarget(targetTitle: string): { id: string; isAlias: boolean } | null {
    return this.repo.resolveLinkTarget(targetTitle);
  }

  private computeUiState(): LoreWikiUiState {
    const allArticles = this.repo.getAllArticles();
    const currentArticle =
      this.repo.getArticleById(this.currentId) ?? allArticles[0];
    const currentCategory = this.repo.getCategoryById(currentArticle.category);
    const matched = this.repo.searchArticles(this.searchQuery);
    const hasQuery = this.searchQuery.trim().length > 0;

    const categoryTree: LoreCategoryTreeGroup[] = [];
    for (const cat of this.repo.getCategories()) {
      const items = matched.filter((a) => a.category === cat.id);
      if (hasQuery && items.length === 0) continue;
      categoryTree.push({
        category: cat,
        isExpanded: hasQuery ? true : this.expandedCategories.has(cat.id),
        items,
      });
    }

    const { backlinks, siblings } = this.repo.getRelatedArticles(currentArticle.id);

    return {
      currentArticle,
      currentCategory,
      categoryTree,
      totalArticleCount: allArticles.length,
      backlinks,
      siblings,
      canGoBack: this.historyIndex > 0,
      canGoForward: this.historyIndex < this.history.length - 1,
      searchQuery: this.searchQuery,
      mobileSidebarOpen: this.mobileSidebarOpen,
    };
  }

  private emitChange(): void {
    this.uiState = this.computeUiState();
    for (const listener of this.listeners) {
      listener(this.uiState);
    }
  }
}
