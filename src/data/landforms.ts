/**
 * 地形の要素（2026-12-22 ユーザー指示：離島・半島・山間部・森林・密林・湖・沼地・平野・岩壁・河川・浅瀬・内海・外海と自然洞窟を、成因の条件の上に置く）
 *
 * ここには要素の名と、地形をつくる・見分けるための値だけを置く。値は物質の側の固定値で、社会の判断には使わない。
 * 要素の判定は models/Geography の classifyBiome（バイオームと同じ単一の正本）だけが行う。
 * 値はすべて 2026-12-22 に新しく置いた（根拠は各行。既存の定数を使った所はその旨を書く）。参考の地形は九州・宮崎県。
 */

import { GRADE_MAX, profileHeight, seaLevelOf } from './terrain';

/** 地表・水面の要素（升ごとに1つ） */
export const ELEMENTS = [
  'outer_sea', 'inner_sea', 'tidal_flat', 'rock_shoal',
  'mountain', 'forest', 'jungle', 'plain', 'marsh', 'grassland', 'cliff', 'river', 'lake',
] as const;
export type ElementId = (typeof ELEMENTS)[number];
export const ELEMENT_LABELS: Record<ElementId, string> = {
  outer_sea: '外海', inner_sea: '内海', tidal_flat: '浅瀬（堆積の干潟）', rock_shoal: '浅瀬（地層の露出する岩盤）',
  mountain: '山間部', forest: '森林', jungle: '密林', plain: '平野', marsh: '沼地', grassland: '台地の草原', cliff: '岩壁', river: '河川', lake: '湖',
};

/** 大きな地形（升ごとに1つ。要素と重なる：離島の上の岩壁など） */
export const LANDFORMS = ['open_water', 'enclosed_water', 'mainland', 'peninsula', 'island', 'tied_island'] as const;
export type LandformId = (typeof LANDFORMS)[number];
export const LANDFORM_LABELS: Record<LandformId, string> = {
  open_water: '外に開いた海', enclosed_water: '囲まれた海', mainland: '本土', peninsula: '半島', island: '離島', tied_island: '陸繋島',
};

/** 潮の満ち引きの半幅（m。既存の seaLevelOf の満潮の高さ＝4） */
export const TIDE_M = seaLevelOf(1);

/** 判定の値（classifyBiome だけが読む） */
export const LANDFORM_RULES = {
  /** 外海のうねりが届く向きの割合がこれ以下なら穏やかな水（まっすぐな海岸で約0.5。その3分の1） */
  calmSwell: 0.17,
  /** 穏やかな水のまとまりがこれ以上（km²）で内海（小さな入江・島の陰は入れない） */
  calmAreaKm2: 0.4,
  /** うねりがこれ以下の湾では、泥と砂が浅瀬にとどまる */
  bayMudSwell: 0.36,
  /** 岩盤の露出がこれ以上で、岩壁・岩の浅瀬 */
  bareRock: 0.5,
  /** 岩壁の勾配（0.8≒39°。広い山腹の斜面は入らず、升1つで切れ落ちる所が入る） */
  cliffGrade: 0.8,
  /** 堆積物がとどまれず岩がむき出しになる勾配（既存の勾配の上限 GRADE_MAX＝0.6） */
  bareGrade: GRADE_MAX,
  /** 低地の上端（m。既存の基本勾配の段 0.36＝沖積平野の中ほどの高さ） */
  lowlandM: 45,
  /** 密林：低地で、湿り気がこれ以上 */
  jungleWetness: 0.5,
  /** 沼地：川の面（谷底）からの高さがこれ以下の、自然堤防の外の沖積地（m） */
  marshHandM: 2.6,
  /** 半島：まわり16向きのうち海に当たる割合（三方が海に囲まれる＝4分の3 に届く前後。まっすぐな海岸は約半分） */
  peninsulaSeaAround: 0.7,
} as const;

/** 隆起した山脚・半島の尾根・島 */
export const RIDGE = {
  /** 半島の尾根の付け根を探す x の範囲（中央の湾と東の湾の間の岬） */
  peninsulaX: [0.58, 0.8] as const,
  /** 西の山脚を探す x の範囲（中央の湾の西の岬） */
  spurX: [0.12, 0.4] as const,
  /** 山脚が始まる y（山地の前面。既存の段 0.28 の前後） */
  startY: 0.27,
  /** 稜線の高さ（m）：半島の付け根〜先端・山脚の海側 */
  peninsulaCrestM: [150, 105] as const,
  spurCrestM: [150, 95] as const,
  /** 稜線から両側へ下る勾配（岩の斜面。岩壁の勾配より緩い＝そのままでは岩壁にならない）と、支尾根・沢による幅の揺らぎの割合 */
  flank: 0.44,
  flankWave: 0.32,
  /** 尾根の裾が大陸棚の縁（m）より深い所へ落ちる時の急さの倍率（深い海の底まで裾を広げない） */
  shelfM: -60,
  slopeSteepen: 3,
  /** 稜線の横の揺らぎ（正規化）と、高さの揺らぎの割合（峠と峰） */
  wander: 0.034,
  crestWave: 0.22,
  /** 半島の先端が岬の海岸線より沖へ出る長さ・西の山脚の出る長さ（正規化。約 790 m・約 120 m） */
  peninsulaReach: 0.13,
  spurReach: 0.02,
  /** 先端の東への寄り（内海を抱える向き） */
  peninsulaBend: 0.035,
  /** 沈んだ延長の稜線の深さ（m）と、東の縁までに沖へ下がる長さ（正規化） */
  sillM: -9,
  chainDrop: 0.03,
  /** 延長に並ぶ島の間隔（m。数は延長の長さで決まる）・頂の高さの幅（m）・稜線に沿った平らな頂の半分の長さの幅（m） */
  islandPitchM: 420,
  islandCrestM: [55, 85] as const,
  islandHalfM: [35, 75] as const,
  /** 島の斜面の勾配（波に裾を削られた、尾根より急な岩山） */
  islandFlank: 0.55,
  /** 陸繋島：岸からの隔たり（m）・頂の高さ（m）・頂の半径（m） */
  tiedOffshoreM: 330,
  tiedCrestM: 60,
  tiedHalfM: 50,
} as const;

/** 波の浸食・堆積 */
export const COAST = {
  /** うねりを見る向きの数 */
  rays: 48,
  /** 波が岩を削って後退させる距離（m）：どこでも立つ風波の分 ＋ うねりの割合に掛ける分 */
  retreatM: 45,
  retreatSwellM: 220,
  /** これより高い岩の塊は削り切れずに崖として残る（m） */
  notchM: 45,
  /** 波食台の深さ（m。潮の半幅 4 の内）と、地層の凹凸（m）・繰り返しの間隔（m） */
  platformM: [0.5, 2.4] as const,
  strataM: 0.8,
  strataSpacingM: 110,
  /** 静かな海に泥の干潟が広がる幅（m）・その沖の海底の深さ（m）・そこまでの幅（m） */
  mudFlatM: 230,
  basinM: 16,
  basinReachM: 450,
  /** 堆積が満ちる・なくなるうねりの割合 */
  settleSwell: [0.1, 0.24] as const,
  /** 陸繋砂州の高さ（m） */
  tomboloM: 1.4,
} as const;

/** 川の下流・上流・湖 */
export const VALLEYS = {
  /** 沖積地の段の範囲（既存の段 0.36＝平野の中ほど〜0.68＝水際） */
  plainLevel: [0.36, 0.68] as const,
  /** 沖積地の片側の幅（m。水際での値）：√流量（合わさった源の数）に掛ける */
  plainWidthM: 330,
  /** 扇の要（沖積地の上端）での幅の割合・幅の揺らぎの割合 */
  plainApex: 0.3,
  plainWave: 0.3,
  /** 川べりの土砂の高まり（自然堤防）の高さ（m）と、沖積地の幅に対する広がりの割合。その外の低い所が後背地 */
  leveeM: 1.6,
  leveeShare: 0.5,
  /** 峡谷：硬い岩の山地で川が余分に刻む深さ（m）と段の範囲 */
  gorgeM: 42,
  gorgeLevel: [0.17, 0.27] as const,
  /** 堰止湖：谷を塞ぐ土砂の高さの候補（m。大きい順に、谷に収まるもの）と段の範囲・最大の湖の数・最小の升 */
  damM: [80, 65, 50, 40, 30] as const,
  damLevel: [0.08, 0.165] as const,
  damLakes: 2,
  damMinCells: 6,
  /** 旧河道の蛇行の振幅（m）・波長（m）・残る頂の範囲（振幅に対する割合） */
  meanderM: 170,
  meanderLengthM: 640,
  oxbowApex: 0.72,
  /** 旧河道の残る段の上端（既存の河口の汽水の段 0.42＝勾配の緩い下流） */
  oxbowLevel: 0.42,
} as const;

/** 石灰岩体（地形生成の性質）：山地を横切る帯の中のレンズ */
export const LIMESTONE = {
  /** 帯の中心の y（x=0.5 で）・走向の傾き（東へ行くほど北。西南日本の帯状の地質の向き）・帯の半幅（m） */
  y: 0.165,
  strike: -0.07,
  halfWidthM: 260,
  /** レンズの並び（x の揺らぎの周波数）と、岩体になる揺らぎの下限 */
  lensFreq: 7,
  lensMin: 0.02,
  /** 山間部の下端（m。既存の段 0.28 の高さ） */
  minHeightM: 110,
} as const;

/**
 * 珊瑚の石灰岩体（地形生成の性質。2026-12-22 ユーザー判断）：暖かく浅く澄んだ穏やかな海で、固い岩の海底に珊瑚が積み重なった岩体。
 * 地形に水温の値はないので、暖かさは「日の光の届く浅さ」と「沖の水と入れ替わりにくい穏やかさ」で見る
 */
export const CORAL = {
  /** 深さの幅（m）：上端は干潮でも干上がらない深さ（潮の半幅 TIDE_M＝4）、下端は光の届く所（既存の珊瑚棚の下端の段 0.84＝25 m） */
  depthM: [TIDE_M, -profileHeight(0.84, 0.5)] as const,
  /** 穏やかさ：うねりの届く割合の上限（既存の、湾で水の動きが弱まる値と同じ。外海の荒い側に岩体はできない） */
  maxSwell: LANDFORM_RULES.bayMudSwell,
  /** 珊瑚が付く固い海底：岩の硬さの下限（既存の「岩」の下限と同じ。泥や砂の底には付かない） */
  minRock: LANDFORM_RULES.bareRock,
  /** 澄んだ水：川の口からの隔たり（m）。川の濁りと真水の広がりとして、√流量（合わさった源の数）に掛ける。沖積地の片側の幅 330 m より少し広い */
  clearRiverM: 400,
  /** 岩体と呼ぶ広さの下限（km²。最も浅い洞窟〔深さ 5・半径 37 m〕の広さ 0.0043 km² が収まる） */
  minAreaKm2: 0.005,
} as const;

/** 深海の岩壁（2026-12-22 ユーザー判断）：海溝の壁のうち、堆積物がとどまれず海底の岩盤が露出した所 */
export const DEEP_WALL = {
  /** 深さの下限（m。既存の段 0.90＝海溝の急な斜面が始まる所。150 m） */
  minDepthM: -profileHeight(0.9, 0.5),
  /** 勾配の下限（45°。堆積物がとどまれない勾配 0.6 と、海溝の斜面の基本勾配 約0.74〔段 0.90〜1〕を超えて切れ落ちる所） */
  minGrade: 1,
} as const;

/** 自然洞窟 */
export const CAVES = {
  /** 洞窟どうしの最小の間（m。既存の SPACING_M） */
  spacingM: 250,
  /** 世界の縁から離す割合（既存の EDGE） */
  edge: 0.04,
  /** 深さの幅（既存の岩の洞窟・潮に浸かる洞窟の値） */
  karstDepth: [8, 16] as const,
  seaDepth: [4, 8] as const,
  /** 海食洞：崖の基部が波打ち際から離れてよい距離（m。隣の升） */
  footM: 40,
  /** 海食洞ができる崖の高さの下限（m。洞の天井が残る高さ） */
  seaCliffM: 15,
  /** 海中洞窟の深さの幅（2dc07e4 までの珊瑚の海中洞窟・海溝の海中洞窟の値） */
  coralDepth: [5, 10] as const,
  trenchDepth: [6, 12] as const,
  /** 珊瑚の海中洞窟：岩体の縁からこれだけ内（m）で、できやすさが最大になる（最も浅い洞窟の半径 37 m の2倍） */
  coralCoreM: 75,
} as const;
