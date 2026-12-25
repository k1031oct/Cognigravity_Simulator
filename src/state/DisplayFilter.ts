/**
 * 表示フィルター（docs/ui-space-parity-and-3d-view-spec-2026-12-13.md「オーバーレイと表示フィルター」）
 *
 * 描画だけの切り替え。シミュレーションは常にすべてを計算し、ここは「何を描くか」だけを持つ。
 * 21 項目・4 カテゴリ（個体 6、集まりと道 6、ものと記録 5、環境と脅威 4）。既定はすべて表示。
 * in3d は 3D 描画に対応させたかどうか（false の項目は 3D に対象がないので 2D だけに効く）。
 * 3D の線の印（伴侶・境・道・依頼・人の印など）は engine/render3d/SceneMarks、置かれた物は SceneObjects の側で同じ項目に従う。
 */

export type FilterKey =
  // 個体
  | 'highlander'
  | 'human'
  | 'abyssal'
  | 'legend'
  | 'player'
  | 'partner'
  // 集まりと道
  | 'territory'
  | 'road'
  | 'gathering'
  | 'creed'
  | 'caravan'
  | 'quest'
  // ものと記録
  | 'venue'
  | 'structure'
  | 'inscription'
  | 'object'
  | 'seabed'
  // 環境と脅威
  | 'tide'
  | 'mist'
  | 'night'
  | 'threat';

export type FilterCategoryId = 'individuals' | 'gatherings' | 'things' | 'environment';

export interface FilterItem {
  key: FilterKey;
  label: string;
  /** 3D でも効くか。効かない理由は note3d */
  in3d: boolean;
  note3d?: string;
}

export const FILTER_CATEGORIES: { id: FilterCategoryId; label: string; items: FilterItem[] }[] = [
  {
    id: 'individuals',
    label: '個体',
    items: [
      { key: 'highlander', label: '山の民', in3d: true },
      { key: 'human', label: '人間', in3d: true },
      { key: 'abyssal', label: '海の民', in3d: true },
      { key: 'legend', label: '語られる人（偉人）', in3d: true },
      { key: 'player', label: 'プレイヤー', in3d: true },
      { key: 'partner', label: '伴侶の結線', in3d: true },
    ],
  },
  {
    id: 'gatherings',
    label: '集まりと道',
    items: [
      { key: 'territory', label: '領域（集落・街・国）', in3d: true, note3d: '3D は境の輪だけで、領域と国の名前の文字は描かない' },
      { key: 'road', label: '街道', in3d: true },
      { key: 'gathering', label: '市・祭り', in3d: true },
      { key: 'creed', label: '信念の特異点', in3d: true, note3d: '3D は本拠の二重の輪だけで、特異点の名の文字は描かない' },
      { key: 'caravan', label: '隊商', in3d: true },
      { key: 'quest', label: '依頼', in3d: true },
    ],
  },
  {
    id: 'things',
    label: 'ものと記録',
    items: [
      { key: 'venue', label: '集まり場（施設の芽）', in3d: true, note3d: '3D は輪だけで、名前の文字は描かない' },
      { key: 'structure', label: '建築物（住まい・施設）', in3d: true },
      { key: 'inscription', label: '刻まれた記録・砂絵', in3d: true },
      { key: 'object', label: '置かれた物・塩化礎石', in3d: true },
      { key: 'seabed', label: '珊瑚・大結晶・潮珀', in3d: true, note3d: '3D は珊瑚と潮珀の結節、海の底の大結晶' },
    ],
  },
  {
    id: 'environment',
    label: '環境と脅威',
    items: [
      { key: 'tide', label: '潮（満ち引きの海面）', in3d: true },
      { key: 'mist', label: '濃霧', in3d: true },
      { key: 'night', label: '月と夜の暗さ', in3d: true },
      { key: 'threat', label: '自然の脅威', in3d: true },
    ],
  },
];

export const ALL_FILTER_KEYS: FilterKey[] = FILTER_CATEGORIES.flatMap((c) => c.items.map((i) => i.key));

/** 表示する項目の集まり（描画側はこれを読むだけ） */
export type DisplayFilter = ReadonlySet<FilterKey>;

export const showAll = (): Set<FilterKey> => new Set(ALL_FILTER_KEYS);

/** 種族の表示キー */
export const speciesKey = (species: 'highlander' | 'human' | 'abyssal'): FilterKey => species;
