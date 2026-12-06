/**
 * ロアWiki 7カテゴリ定義およびタイトル解決エイリアス辞書
 */

import type { LoreCategory } from '../models/types';

export const LORE_CATEGORIES: readonly LoreCategory[] = [
  { id: 'cat-core', title: '0. 世界の根源ルール・力学', icon: '⚡' },
  { id: 'cat-crucible', title: '1. 二元坩堝と三種族', icon: '🌊' },
  { id: 'cat-history', title: '2. 創世〜終焉の全10期年代記', icon: '⏳' },
  { id: 'cat-culture', title: '3. 信仰・失敗文化・芸術・法', icon: '🏛️' },
  { id: 'cat-legends', title: '4. 歴史の転換点と8人の偉人', icon: '👑' },
  { id: 'cat-items', title: '5. ユニーク遺物と量産品体系', icon: '⚒️' },
  { id: 'cat-eco', title: '6. 自律生態系・生活・経済ロジック', icon: '⚙️' },
];

/**
 * 本文中の [[リンク名]] で個別記事に内包されている用語を該当親記事へ解決する補助エイリアス辞書
 */
export const LORE_LINK_ALIASES: Readonly<Record<string, string>> = {
  '第0期：原初の混沌と二元坩堝の誕生': 'era-0-2',
  '第III期：両立の盟約と人間の誕生': 'era-3-5',
  '第VI期：大潮律と大少子化': 'era-6-9',
  '第IX期：全種族の消滅と原初への回帰': 'era-6-9',
  '8人の偉人アーカイブ': 'turning-points',
  'ユニーク遺物と量産品': 'unique-artifacts',
  '不死の結晶兵': 'legend-galen',
  '言語外共鳴（センス）': 'highlander',
  '潮珀（記憶結晶）': 'material-shiohaku',
  '塩貨': 'material-shiohaku',
  '霧水': 'yama',
  '大潮律（タイダル・オーダー）': 'legend-solon',
  '偽の近似率（乖離熱）': 'failure-culture',
  '塩化（えんか）の呪い': 'umi',
  '白霧（はくむ）': 'yama',
  '風化（ふうか）の昇華': 'yama',
  '無言の風鈴': 'mass-products',
  '冷感の亜鉛手袋': 'mass-products',
  '双響の貝笛': 'unique-artifacts',
  '原初の天秤': 'unique-artifacts',
  '白紙の石板': 'unique-artifacts',
  '慟哭の蒼槍': 'unique-artifacts',
  '未完の折れ剣': 'unique-artifacts',
  '涙染めの麻布': 'unique-artifacts',
  '無記憶の立方体': 'unique-artifacts',
  '空っぽの観測日誌': 'unique-artifacts',
  '旅人の骨笛': 'mass-products',
  '減り止めの革袋': 'mass-products',
  '潮珀の耳栓': 'mass-products',
  '結晶砕きの槌': 'mass-products',
  '結い紐の腕輪': 'mass-products',
  '安眠の芳香結晶': 'mass-products',
};
