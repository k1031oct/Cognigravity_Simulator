/**
 * インタラクティブ・ロアWikiの不変UI状態モデル LoreWikiUiState（DATA_FLOW.md 第3節準拠）
 */

import type { LoreArticle, LoreCategory } from '../models/types';

export interface LoreCategoryTreeGroup {
  category: LoreCategory;
  isExpanded: boolean;
  items: readonly LoreArticle[];
}

export interface LoreWikiUiState {
  currentArticle: LoreArticle;
  currentCategory: LoreCategory | undefined;
  categoryTree: readonly LoreCategoryTreeGroup[];
  totalArticleCount: number;
  backlinks: readonly LoreArticle[];
  siblings: readonly LoreArticle[];
  canGoBack: boolean;
  canGoForward: boolean;
  searchQuery: string;
  mobileSidebarOpen: boolean;
}
