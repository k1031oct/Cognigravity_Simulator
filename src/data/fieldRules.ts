/**
 * 場の計算の値（霧の流れ・天気・場所の潮・噴火の始まり・土壌と植生・通れない地形・場所の物理。2026-12-25 正本指示 第1部）
 *
 * 設計版（6.1 km 四方・旧 Tick）の値のうち、長さ・時間に依存するものは、この世界（約61 km 四方・1拍＝暦360秒）で意味が同じになるよう直して置く。
 * 換算の根拠と、一つに決まらなかった値の候補は reports/2026-12-25-field-integration.md。値は物質の側の固定値で、社会の判断には使わない。
 */

import { lifeBeats } from './timeScale';
import { LANDFORM_RULES, type ElementId } from './landforms';

/* ─────────────── 天気（気温） ─────────────── */

export const WEATHER = {
  /**
   * 海面の高さの年平均の気温・年較差の半分（陸・水）・最も暑い通日（陸・水。水は遅れる）。°C。
   * 熱の場（−1〜1）を °C で読むのに要る。地形の参考（data/landforms：九州・宮崎県）と太陽高度の式（南中の年平均 60°＝緯度30°の海岸）が
   * どちらも指す、日本の南九州の海岸の気候から置いた（判断事項として報告に挙げた）
   */
  meanC: 17.5,
  seasonLandC: 10,
  seasonWaterC: 5,
  peakDoyLand: 211,
  peakDoyWater: 236,
  /** 昼夜の揺れの半分（熱の場 1 あたり °C）。水による緩和は熱の場の側（data/spaceMedia の heatSwing）が既に持つ */
  dayC: 5,
  /** 標高の逓減（°C／m。標準大気） */
  lapseCPerM: 0.0065,
} as const;

/* ─────────────── 噴火の始まり ─────────────── */

/**
 * 灰の厚さ T(r) ＝ T0・exp(−r/λ)（円の等厚線）。T0 と λ は、設計版の2つの面積（≥0.05 m で 4.36 km²、≥0.15 m で 3.09 km²）から一意に決まる。
 * 面積は降り積もった物の広がり（m²）なので、世界の広さの比では直さない（始まりの土地は設計版の世界1つ分のまま）
 */
const ASH_THIN_M = 0.05;
const ASH_THICK_M = 0.15;
const U = Math.log(ASH_THICK_M / ASH_THIN_M) / (Math.sqrt(4.36 / 3.09) - 1);
const ASH_T0_M = ASH_THICK_M * Math.exp(U);
const ASH_LAMBDA_M = Math.sqrt((3.09e6 / Math.PI)) / U;
export const VOLCANO = {
  ashT0M: ASH_T0_M,
  ashLambdaM: ASH_LAMBDA_M,
  /** 灰が数えられる厚さ・植生が失われる厚さ（m） */
  ashThinM: ASH_THIN_M,
  ashThickM: ASH_THICK_M,
  /** 灰の外縁（≥0.05 m）の半径（m） */
  ashEdgeM: ASH_LAMBDA_M * Math.log(ASH_T0_M / ASH_THIN_M),
  /** 地熱（°C）：火口で最大、灰の外縁で最小。その外は 0 */
  heatMaxC: 4.5,
  heatMinC: 0.6,
  /** 火口（溶岩湖）：噴出物が通れない段差（12 m）を超えて積もる範囲の半径（m） */
  lakeM: ASH_LAMBDA_M * Math.log(ASH_T0_M / 12),
  /** カルデラの縁を見る輪の半径（m）と向きの数 */
  rimM: 1000,
  rimDirs: 16,
  /** 流出路が止まる勾配（これより緩い所では溶岩が広がって止まる） */
  flowStopGrade: 0.05,
} as const;

/** 灰の厚さ（m）と地熱（°C）。r は火口の中心からの距離（m） */
export const ashAt = (r: number): number => (r > VOLCANO.ashEdgeM ? 0 : VOLCANO.ashT0M * Math.exp(-r / VOLCANO.ashLambdaM));
export const geothermalAt = (r: number): number =>
  r > VOLCANO.ashEdgeM ? 0 : VOLCANO.heatMaxC * Math.pow(VOLCANO.heatMinC / VOLCANO.heatMaxC, r / VOLCANO.ashEdgeM);

/* ─────────────── 土壌の上限と植生 ─────────────── */

/** 土壌・地質で決まる被覆の上限（要素ごと。平野は沖積、grassland のうち低地は「平野（その他）」） */
export const SOIL_CAP: Partial<Record<ElementId, number>> = {
  marsh: 1.15, jungle: 1.02, forest: 0.95, plain: 0.9, river: 0.55, grassland: 0.44, mountain: 0.3, cliff: 0.12,
};
export const SOIL = {
  otherPlain: 0.65,
  /** 火山灰の上書き（薄い縁〜植生が失われる厚さ） */
  ash: [1.0, 1.3] as const,
  /** 氾濫原：沖積地のうち、川の面からの高さが floodM 以下（自然堤防 1.6 m ＋ 平地の川の深さ 2 m ＝ 洪水が越える高さ） */
  flood: 1.05,
  floodM: 3.6,
  /** 陸の上限の最終範囲 */
  range: [0.05, 1.3] as const,
  /** 海草床：深さがこれ以下の海（m）と、その目標 */
  seagrassM: 25,
  seagrass: 1,
} as const;

export const GREEN = {
  /** 升に1回入るごとに減る被覆 */
  tread: 0.02,
  /** 再生の時定数（拍）：陸 900・海草 800・灰 700（設計版 Tick）を、生態の値と同じ生活日の読み（1 Tick＝6拍。data/timeScale.lifeBeats）で直す＝22.5・20・17.5日 */
  tauLand: lifeBeats(900),
  tauSea: lifeBeats(800),
  tauAsh: lifeBeats(700),
  /** 食べて体力が戻る有効被覆の下限と、1拍あたりの最大（基礎代謝 0.1／拍との比 1.2 を保つ） */
  restFrom: 0.35,
  restEnergy: 0.12,
} as const;

/* ─────────────── 通れない地形 ─────────────── */

export const BARRIER = {
  /**
   * 局所の段差（m）と、その段差が立ち上がる隔たり（m）。隔たりは既存の岩壁の勾配 cliffGrade＝0.8 から 12÷0.8＝15 m。
   * 隣の升の高さの差をそのまま 12 m と比べると、升の辺が 21〜32 m なので勾配 0.38〜0.57 で塞がり、
   * この地形が土と岩のとどまる普通の山腹として作っている斜面（data/landforms の MACRO.maxGrade＝0.62）まで通れなくなる
   */
  stepM: 12,
  spanM: 12 / LANDFORM_RULES.cliffGrade,
  /** 急な下り：この勾配を超える下りで、体力の費えが加わる（登りの重さ data/terrain.CLIMB_WEIGHT を、超えた分に掛ける） */
  steepDown: 0.3,
} as const;

/* ─────────────── 場所の物理（競合需要のうち入れたもの） ─────────────── */

export const PLACE_PHYSICS = {
  /** 被覆が脅威の傷を減らす割合の最大 */
  coverShield: 0.7,
  /** 致命打の割合（開けた場所・単独・気づいていない個体への命中だけ） */
  fatalShare: 0.05,
  /** 嵐：風の強さと気温（°C）の線・さらされた時の体力の削れ（1拍。基礎代謝 0.1／拍との比 1.5 を保つ） */
  stormWind: 0.55,
  stormC: 10,
  stormDamage: 0.15,
} as const;
