/**
 * CogniGravity Simulator ドメイン型定義（DATA_FLOW.md 準拠）
 */

import type { InformationPacket } from './InformationTypes';

/** 三種族識別子 */
export type Species = 'highlander' | 'abyssal' | 'human';

/** 性別（懐胎は女性が担う） */
export type Sex = 'female' | 'male';

/** 空間領域識別子 */
export type ZoneType = 'yama' | 'tidal' | 'umi';

/** 4次元思考偏差ベクトル W = (w1:過程・終焉, w2:言語・枠組み, w3:社会・貨幣, w4:時間執着) */
export type CognitionVector = [number, number, number, number];

/**
 * 個体の回遊・残留サイクル状態。
 * apart＝反抗して離れている（2026-12-26 ユーザー判断）：反抗した山・海の民が、体の食べ・休める帯にいる時の表示。帯の外では stranded。
 * 表示のための値で、判断と相互作用は stranded と同じに扱う（inStrandedCycle）。残留のカウント strandedCycles も帰還の記録も動かさない
 */
export type AgentCycleState = 'home' | 'excursion' | 'stranded' | 'apart';

/** 残留として扱う状態か（反抗者の表示 apart を含む）。表示の言葉で振る舞いが変わらないよう、振る舞いの側はこれを読む */
export const inStrandedCycle = (a: { cycleState: AgentCycleState }): boolean => a.cycleState === 'stranded' || a.cycleState === 'apart';

/** 偉人の終焉運命タイプ */
export type FateType =
  | 'fade_mountain'
  | 'salt_statue_remnant'
  | 'wind_dispersal'
  | 'abyss_crystal_remnant'
  | 'core_melt'
  | 'peaceful_end'
  | 'lonely_control'
  | 'final_shore';

/** 時代分岐ID */
export type BranchId =
  | 'lang_translator'
  | 'silent_merchant'
  | 'nomad_bridge'
  | 'spiral_admiral'
  | 'salt_theocracy'
  | 'nameless_hermit'
  | 'immortal_swordsman'
  | 'silent_saint'
  | 'tidal_alchemist'
  | 'utopia_architect'
  | 'bloodline_tyrant'
  | 'shell_people'
  | 'wind_people'
  | 'last_witness'
  | 'eternal_shell';

/** 施設ID */
export type FacilityId = 'shrine' | 'tavern' | 'clinic' | 'workshop' | 'bellpost' | 'market';

/** 施設の種類の表示（種類の呼び名と色だけ。場所は持たない：施設は営みの繰り返しから結晶化する。Venues） */
export interface FacilityDefinition {
  id: FacilityId;
  name: string;
  color: string;
}

/** 施設稼働マップ */
export type FacilityActiveMap = Record<FacilityId, boolean>;

/**
 * 環境クロック情報
 * - すべて創世からの暦秒（SimulationWorldState.calendarSec）から導く
 * - rhythmProgress / tideLevel / mistLevel は「社会のリズム」（1巡 = 暦の1日）で、個体の行動判定はこちらを使う
 */
export interface EnvClocks {
  /** ゲーム内の日付（1始まり） */
  day: number;
  /** ゲーム内の時刻（0〜24 時間） */
  gameHour: number;
  /** ゲーム時間の潮位（表示・ゲーム側の境界条件用） */
  physicalTide: number;
  /** ゲーム時間の白霧の濃さ（表示・ゲーム側の境界条件用） */
  physicalMist: number;
  /** 社会のリズム1巡（SOCIAL_RHYTHM_TICKS）の進み [0, 1)。日中の行き先などを決める */
  rhythmProgress: number;
  /** 社会のリズムの潮律（SOCIAL_TIDE_TICKS 周期）。越境の衝動・帰還判定に使う。振幅は月齢で変わる（新月・満月で大潮） */
  tideLevel: number;
  /** 月齢 [0, 1)（29.53日周期。SkyClock）。0 = 新月、0.5 = 満月 */
  moonPhase: number;
  /** 太陽高度（度。SkyClock）。光と気温の日周はここから導く */
  sunAltitude: number;
  /** 社会のリズムの霧律（SOCIAL_RHYTHM_TICKS 周期＋mistBoost）。暦の1日に一度濃くなる */
  mistLevel: number;
  /**
   * 風の強さ [0, 1]。風の仕組みはまだ無く常に 0（後で風の時計を入れるとここに値が入る）。
   * 情報の伝播（声・骨笛が流される）と記録媒体（砂絵が崩れる・アシ紙が飛ばされる）がすでにこの値を読む
   */
  windLevel: number;
}

/** 空間オブジェクト群 */
export interface Point2D {
  x: number;
  y: number;
}

export interface ShiohakuNode extends Point2D {
  value: number;
  /**
   * 結節の由来（測定のための印。判断には使わない）：initial＝創世の時からある／crystal＝深海結晶から浮かんだ／shed＝海の民が吐いた。
   * shedBy は吐いた海の民の id（shed の時だけ）、born は生まれたティック。結節数・吐き出し条件・量・劣化は由来で変えない
   */
  origin?: 'initial' | 'crystal' | 'shed';
  shedBy?: number;
  born?: number;
  /** 誰かが見つけて情報になったときの、その鉱脈の情報（InformationPropagation） */
  infoPacket?: InformationPacket;
}

/** 世界の終わりに残った「名もなき旅人」の記録（偉人・非偉人を問わない） */
export interface NamelessTraveler {
  agentId: number;
  displayName: string;
  species: Species;
  w: [number, number, number, number];
}

/** 名もなき旅人が次の世界へ残した遺物。次の1サイクルの間、周囲の思考偏差を自分の W へ引き寄せる */
export interface InheritedRelic extends Point2D {
  relicId: string;
  name: string;
  /** 遺物の性質を決めた思考偏差成分（0:w1 過程 / 1:w2 言語 / 2:w3 社会・貨幣 / 3:w4 時間執着） */
  axis: 0 | 1 | 2 | 3;
  w: [number, number, number, number];
  sourceName: string;
  originCycle: number;
}

export interface ReefNode extends Point2D {
  size: number;
}

export interface SandArtNode extends Point2D {
  life: number;
}

export interface RippleEffect extends Point2D {
  r: number;
  maxR: number;
  alpha: number;
  color: string;
}

/** 文化・信仰の創発記録 */
export interface EmergedPractice {
  name: string;
  tick: number;
}

/** イベントログエントリ */
export interface SimulationLogEntry {
  id: number;
  day: number;
  tick: number;
  message: string;
  colorClass: string;
}

/** 偉人が記された時の世界コンテキスト */
export interface ForgedWorldContext {
  popAtBirth: number;
  hybridsBorn: number;
  transgressions: number;
  saltStatues: number;
}

/** 偉人を押し上げた燃料（どれが臨界に達したかで偉人の型の出方が変わる。性質定義 10-1-1） */
export type LegendFuel = 'grievance' | 'zeal' | 'immersion' | 'discovery' | 'story';

/**
 * 年代記の項目（事後の記録）。人・物についての情報が「語られるから語られる」ループに入った時（結晶）、
 * 年代記がループの起点になった行いを偉人（物の偉人）の所業として記す。システム側に偉人フラグは持たない。
 */
export interface ChronicleEntry {
  entryId: string;
  cycleNumber: number;
  /** 結晶した時の時代の名（事後のラベル） */
  phaseCode: string;
  subjectKind: 'person' | 'object';
  subjectId: number;
  /** 照合した分岐カタログの型（型に合う行いをした偉人に年代記の中で与える称号。合う型がなければ null） */
  branchId: BranchId | null;
  /** 型の名（例：「第III期：言語翻訳者と緩やかな交易の時代」）。型がなければ時代の名 */
  eraTitle: string;
  rawName: string;
  /** 年代記での呼び名（称号つき） */
  fullName: string;
  originDesc: string;
  species: Species | null;
  w: CognitionVector;
  fuel: LegendFuel;
  /** ループの起点になった行い */
  originDeed: string;
  originTick: number;
  /** 年代記が記したティック（結晶） */
  birthTick: number;
  /** 語る人の数の最大 */
  renownPeak: number;
  /** 物語を運ぶ物（人→物の経路で物が生まれていれば） */
  artifactName: string;
  artifactLore: string;
  color: string;
  worldContext: ForgedWorldContext;
  /** 語られ続けているか、忘れられたか */
  status: 'told' | 'forgotten';
  /** 結末（本人の死・物の喪失・忘却）の記録 */
  fateOutcomeText: string;
  paragraphs: string[];
}

/** 分岐定義における候補個体の最小参照インターフェース */
export interface CandidateAgentSnapshot {
  species: Species;
  role: string;
  w: CognitionVector;
  humanAutonomy: number;
  effCharge: number;
  heritage: number;
  saltLevel: number;
  noise: number;
  wealth: number;
  isRebel: boolean;
  isMute: boolean;
  formerHuman: boolean;
  isImmortal: boolean;
}

/** フェーズ判定時に参照する世界統計コンテキスト */
export interface PhaseWorldStats {
  totalHybridsBorn: number;
  cycleHybridsBorn: number;
  maxHumanPop: number;
  avgHumanHeritage: number;
  ticksInPhase: number;
  /** 今の文明紀に起きた人間間抗争の回数（v3_5.md 5.1） */
  cycleConflicts: number;
}

/** 時代分岐ルート定義 */
export interface PhaseBranchDefinition {
  id: BranchId;
  canonName?: string;
  canonFullName?: string;
  canonSpecies?: Species;
  /**
   * 分岐の選ばれやすさ（省略時 1）。選出された主人公が複数の分岐条件を満たす場合、
   * 評価順ではなくこの重みによるシード乱数抽選で時代の分岐を決める。
   */
  weight?: number;
  match: (agent: CandidateAgentSnapshot, worldStats: PhaseWorldStats) => boolean;
  eraTitle: string;
  epithetPrefix: string;
  artifactBase: string;
  artifactLore: string;
  massProduct: string;
  massProductLore: string;
  streetScene: string;
  fateType: FateType;
  color: string;
  buildLongStory: (
    legend: { name: string; originDesc: string },
    ctx: ForgedWorldContext
  ) => string[];
}

/** フェーズ定義 */
export interface PhaseDefinition {
  phaseIndex: number;
  phaseCode: string;
  eligibleCheck: (
    agent: CandidateAgentSnapshot,
    humanCount: number,
    worldStats: PhaseWorldStats
  ) => boolean;
  /**
   * 主条件を満たす候補が誰もいない場合に限り使う救済条件（歴史停止デッドロック防止）。
   * 例：第VIII期で元人間・不死個体が全滅していても、海・山の民が最後の観測者となりうる。
   */
  fallbackEligibleCheck?: (
    agent: CandidateAgentSnapshot,
    humanCount: number,
    worldStats: PhaseWorldStats
  ) => boolean;
  branches: PhaseBranchDefinition[];
}

/** 時系列履歴スナップショット（CSV41列対応） */
export interface HistoryRecord {
  worldSeed: number;
  tick: number;
  day: number;
  era: string;
  forgedLegends: number;
  rebelCount: number;
  totalHybridsBorn: number;
  naturalDeaths: number;
  totalPop: number;
  yamaPop: number;
  humanPop: number;
  umiPop: number;
  totalWealth: number;
  coreMemory: number;
  kirimizuStock: number;
  avgNoise: number;
  activePairs: number;
  avgRepulsion: number;
  statues: number;
  w1: number;
  w2: number;
  w3: number;
  w4: number;
  /** 野生バイオマス残存率（%） */
  wildBiomassIndex: number;
  /** 食料充足率 R_food（倉庫で食べる人間がいない時は null） */
  foodSufficiency: number | null;
  rawFoodStock: number;
  preservedFoodStock: number;
  primarySectorPop: number;
  secondarySectorPop: number;
  tertiarySectorPop: number;
  /** 人間間抗争・一揆・決闘の累計 */
  internalConflicts: number;
  /** 創発中の共同体パターン名（重複なし） */
  activeCommunityTypes: string[];
  /** 生きている集落・街の数、国の数（TerritorySystem） */
  settlements: number;
  towns: number;
  nations: number;
  /** 帯1〜帯6の野生の食料の残量（収容量に対する %。data/biomes の BANDS の順） */
  bandFoodPct: number[];
}

/** ロアWiki カテゴリ定義 */
export interface LoreCategory {
  id: string;
  title: string;
  icon: string;
}

/** ロアWiki セクション定義 */
export interface LoreSection {
  heading: string;
  body?: string;
  list?: string[];
}

/** ロアWiki 記事データ */
export interface LoreArticle {
  id: string;
  category: string;
  title: string;
  tags: string[];
  summary: string;
  meta?: Record<string, string>;
  sections: LoreSection[];
}
