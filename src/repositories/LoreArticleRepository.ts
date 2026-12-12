/**
 * ロアWiki記事データ・リンク解決・検索リポジトリ（DATA_FLOW.md 準拠）
 */

import type { LoreArticle, LoreCategory } from '../models/types';
import { LORE_CATEGORIES, LORE_LINK_ALIASES } from '../data/loreCategories';
import { LORE_ARTICLES_CORE_AND_CRUCIBLE } from '../data/loreArticlesCoreAndCrucible';
import { LORE_ARTICLES_HISTORY_AND_CULTURE } from '../data/loreArticlesHistoryAndCulture';
import { LORE_ARTICLES_LEGENDS } from '../data/loreArticlesLegends';
import { LORE_ARTICLES_ITEMS_AND_ECO } from '../data/loreArticlesItemsAndEco';
import { LORE_ARTICLES_ECOLOGY_AND_SOCIETY } from '../data/loreArticlesEcologyAndSociety';
import { LORE_ARTICLES_MIND_AND_SOCIETY } from '../data/loreArticlesMindAndSociety';
import { LORE_ARTICLES_BODY_AND_NATURE } from '../data/loreArticlesBodyAndNature';
import { LORE_ARTICLES_TRADE_AND_TONGUES } from '../data/loreArticlesTradeAndTongues';

export class LoreArticleRepository {
  private readonly categories: readonly LoreCategory[];
  private readonly articles: readonly LoreArticle[];
  private readonly idMap = new Map<string, LoreArticle>();
  private readonly titleToIdMap = new Map<string, string>();

  constructor() {
    this.categories = LORE_CATEGORIES;
    this.articles = [
      ...LORE_ARTICLES_CORE_AND_CRUCIBLE,
      ...LORE_ARTICLES_HISTORY_AND_CULTURE,
      ...LORE_ARTICLES_LEGENDS,
      ...LORE_ARTICLES_ITEMS_AND_ECO,
      ...LORE_ARTICLES_ECOLOGY_AND_SOCIETY,
      ...LORE_ARTICLES_MIND_AND_SOCIETY,
      ...LORE_ARTICLES_BODY_AND_NATURE,
      ...LORE_ARTICLES_TRADE_AND_TONGUES,
    ];

    for (const art of this.articles) {
      this.idMap.set(art.id, art);
      this.titleToIdMap.set(art.title, art.id);
      const shortTitle = art.title.split('（')[0].trim();
      if (!this.titleToIdMap.has(shortTitle)) {
        this.titleToIdMap.set(shortTitle, art.id);
      }
    }

    // サブ概念エイリアス登録（既存タイトルと衝突しない場合のみ）
    for (const [alias, targetId] of Object.entries(LORE_LINK_ALIASES)) {
      if (!this.titleToIdMap.has(alias) && this.idMap.has(targetId)) {
        this.titleToIdMap.set(alias, targetId);
      }
    }
  }

  /** 全7カテゴリを取得する */
  public getCategories(): readonly LoreCategory[] {
    return this.categories;
  }

  /** カテゴリIDからカテゴリ情報を取得する */
  public getCategoryById(catId: string): LoreCategory | undefined {
    return this.categories.find((c) => c.id === catId);
  }

  /** 全33記事を取得する */
  public getAllArticles(): readonly LoreArticle[] {
    return this.articles;
  }

  /** ID指定で記事を取得する */
  public getArticleById(id: string): LoreArticle | undefined {
    return this.idMap.get(id);
  }

  /** Wikiリンク文字列 [[TargetTitle]] から遷移先記事IDを解決する */
  public resolveLinkTarget(targetTitle: string): { id: string; isAlias: boolean } | null {
    const clean = targetTitle.trim();
    const resolvedId = this.titleToIdMap.get(clean);
    if (!resolvedId) return null;

    const exactOrShort = this.articles.some(
      (a) => a.title === clean || a.title.split('（')[0].trim() === clean
    );
    return { id: resolvedId, isAlias: !exactOrShort };
  }

  /** クエリ文字列で記事を全文フィルタリングする */
  public searchArticles(query: string): readonly LoreArticle[] {
    const q = query.trim().toLowerCase();
    if (!q) return this.articles;

    return this.articles.filter((a) => {
      if (a.title.toLowerCase().includes(q)) return true;
      if (a.tags.some((t) => t.toLowerCase().includes(q))) return true;
      if (a.summary.toLowerCase().includes(q)) return true;
      return a.sections.some(
        (s) =>
          s.heading.toLowerCase().includes(q) ||
          (s.body?.toLowerCase().includes(q) ?? false) ||
          (s.list?.some((l) => l.toLowerCase().includes(q)) ?? false)
      );
    });
  }

  /** 指定記事を参照している逆リンク記事群と同カテゴリ関連記事群を算出する */
  public getRelatedArticles(articleId: string): {
    backlinks: LoreArticle[];
    siblings: LoreArticle[];
  } {
    const current = this.idMap.get(articleId);
    if (!current) return { backlinks: [], siblings: [] };

    const backlinks: LoreArticle[] = [];
    for (const other of this.articles) {
      if (other.id === current.id) continue;
      const allText = other.sections
        .map((s) => (s.body ?? '') + ' ' + (s.list ?? []).join(' '))
        .join(' ');
      const regex = /\[\[([^\]]+)\]\]/g;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(allText)) !== null) {
        const targetTitle = match[1].split('|')[0].trim();
        const resolved = this.resolveLinkTarget(targetTitle);
        if (resolved?.id === current.id) {
          if (!backlinks.some((b) => b.id === other.id)) {
            backlinks.push(other);
          }
        }
      }
    }

    const siblings = this.articles.filter(
      (a) =>
        a.category === current.category &&
        a.id !== current.id &&
        !backlinks.some((b) => b.id === a.id)
    );

    return { backlinks, siblings };
  }
}
