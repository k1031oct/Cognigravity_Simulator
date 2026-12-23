import { createFamilyMeterState, type FamilyMeterState } from './FamilyMeterTypes';
import type { ReactionGoal } from '../engine/ReactionMove';
/**
 * シミュレーション世界全体の状態モデル（DATA_FLOW.md 準拠）
 */

import { createBaseBuildState, type BaseBuildState } from './BaseBuildTypes';
import { createHarvestWorld, type HarvestWorld } from './HarvestTypes';
import { COARSE_CELLS, createSpaceState, type SpaceState } from './SpaceTypes';
import { seedNaturalCaves } from '../engine/space/NaturalCaves';
import { createVenueState, type VenueState } from './VenueTypes';
import { createRelationStats, type RelationStats } from './RelationTypes';
import { createSkillStats, type SkillStats } from './SkillTypes';
import { createLanguageStats, type LanguageStats } from './LanguageTypes';
import { createPlayerState, type PlayerState } from './PlayerTypes';
import { createSpeciesTraitStats, type SpeciesTraitStats } from './SpeciesEndowment';
import { createGreatCrystal, type GreatCrystal } from './GreatCrystalTypes';
import { createCommerceStats, type CommerceStats } from './CommerceTypes';
import { createNecessityStats, type NecessityStats } from './NecessityTypes';
import { createLearningWorld, type LearningWorld } from './LearningTypes';
import { createDesireWorld, type DesireWorld } from './DesireTypes';
import { createSpeciesSocietyStats, type SpeciesSocietyStats } from './SpeciesSociety';
import type { Community } from '../engine/CommunityPatterns';
import type { BuildProject, Building, NoticeBoard, SocialStats } from './SocialTypes';
import { createSocialStats } from './SocialTypes';
import type { Threat, ThreatKind } from '../engine/ThreatSystem';
import { createWildState } from '../engine/WildPredators';
import {
  createFamilyStats,
  createFoodSourceStats,
  createThreatEncounterStats,
  type FamilyStats,
  type FoodSourceStats,
  type ThreatEncounterStats,
} from './ThreatSocietyTypes';
import { createMedicalStats } from '../engine/Medicine';
import type { MedicalStats } from '../engine/Medicine';
import type { WildState } from '../engine/WildPredators';
import type { EraObservation } from '../engine/EraObserver';
import type { RenownEntry, RenownStats } from '../engine/Renown';
import { createRenownStats } from '../engine/Renown';
import type { ObjectStats, WorldObject } from '../engine/WorldObjects';
import { createObjectStats } from '../engine/WorldObjects';
import { createEraObservation } from '../engine/EraObserver';
import type {
  ChronicleEntry,
  EmergedPractice,
  EnvClocks,
  NamelessTraveler,
  FacilityActiveMap,
  Point2D,
  ReefNode,
  RippleEffect,
  SandArtNode,
  ShiohakuNode,
  SimulationLogEntry,
} from './types';
import type { WorldAgent } from './WorldAgent';
import type { EcosystemState, WarehouseInventory } from './EcosystemGrid';
import { createInitialEcosystem, createInitialWarehouse } from './EcosystemGrid';
import type { FoodRegime } from '../engine/PopulationCarryingCapacity';
import type { ConflictType } from '../data/conflictsAndCommunities';
import { clamp } from '../utils/math';
import { DEFAULT_DAY_PACE, SECONDS_PER_DAY } from '../data/timeScale';
import { moonPhaseAt, sunAltitudeAt, tideAmplitudeOf } from './SkyClock';
import { INITIAL_ERA_NAME, KIRIMIZU_PLACE_INITIAL, MIST_PEAK_RHYTHM, NEAP_TIDE_AMPLITUDE, SOCIAL_RHYTHM_TICKS, SOCIAL_TIDE_TICKS } from '../data/worldConstants';
import { computeGameTimeClock } from './GameTimeClock';
import { WORLD_SCALE, scaleCount, type WorldScale } from '../data/worldScale';
import { PATCHES_PER_ZONE } from '../data/ecologyAndIndustries';
import type { SpatialGrid } from '../utils/spatialGrid';
import type { InformationPacket, InformationStats, RecordedMedium } from './InformationTypes';
import { createInformationStats } from './InformationTypes';
import type { Nation, Territory, TerritoryStats } from './TerritoryTypes';
import { createTerritoryStats } from './TerritoryTypes';
import type { Organization, OrgRecord, OrganizationStats, PolityRelation } from './OrganizationTypes';
import { createOrganizationStats } from './OrganizationTypes';
import type { Caravan, Gathering, Quest, Road, SocietyStats } from './SocietyTypes';
import { createSocietyStats } from './SocietyTypes';
import type { CivilizationState, LegacySite } from './CivilizationTypes';
import { createCivilizationState } from './CivilizationTypes';
import type { BeliefSingularity, BeliefStats } from './BeliefTypes';
import { createBeliefStats } from './BeliefTypes';

/**
 * 1つの世界線（サイクル進行含む）の全可変状態を保持するルートモデル
 */
export interface SimulationWorldState {
  worldSeed: number;
  /** 暦の拍（暦360秒。240拍 = 1日）。*_TICKS・*Tick の値はすべてこれで数える（data/timeScale） */
  tick: number;
  /** 動作の時計（1 Tick = 1秒）で進んだ Tick 数 */
  motionTick: number;
  /** 創世からの暦秒 */
  calendarSec: number;
  /** 早送りの今の刻み幅（Tick。1→4→16→60。engine/AdaptiveStep）。通常モードは読まず、1 のまま */
  macroDt: number;
  /** 早送りで静かなステップが続いた数 */
  quietSteps: number;
  /** 設定「一日の早さ」：動作 1 Tick で進む暦秒（1 = 圧縮なし） */
  dayPace: number;
  eraName: string;
  /** 時代の観測（事後のラベルと、その記録。EraObserver） */
  eraObservation: EraObservation;
  chronicleEntries: ChronicleEntry[];
  archivedChronicles: ChronicleEntry[];
  nextLegendSeq: number;
  /** 人・物の情報の大きさ（語る人の数と記録。Renown） */
  renown: Record<string, RenownEntry>;
  renownStats: RenownStats;
  /** 世界に置かれた物（遺物・名工の作・出土物。WorldObjects） */
  worldObjects: WorldObject[];
  nextObjectId: number;
  /** 人が出した依頼（性質定義 8-1） */
  /** 違う領域の住人どうしの揉め事の数（領域の id の組 → 回数。外交の見直しで数えて消す） */
  crossIncidents: Record<string, number>;
  /** 領域ごとに最後に市・祭りが開かれたティック */
  lastGatheringTick: Record<number, number>;
  /** 仲介屋が営む掲示板 */
  noticeBoards: NoticeBoard[];
  /** 建てている途中の施設と、建った施設（性質定義 9-1） */
  buildProjects: BuildProject[];
  buildings: Building[];
  nextSocialId: number;
  socialStats: SocialStats;
  objectStats: ObjectStats;
  /** 失われた物の名（物語として語られ続けるため） */
  lostObjectNames: Record<number, string>;
  agents: WorldAgent[];
  /** 空間の状態：霧・風・熱の粗い層、場所、道しるべ、社会の区画（engine/space。DATA_FLOW.md 7章） */
  space: SpaceState;
  ripples: RippleEffect[];
  shiohakuNodes: ShiohakuNode[];
  reefNodes: ReefNode[];
  sandArts: SandArtNode[];
  statues: Point2D[];
  /** 直近の文明紀の終わりに残っていた名もなき旅人 */
  namelessTravelers: NamelessTraveler[];
  coreMemory: number;
  /**
   * 霧水の場所ごとの在庫（粗い場の区画 coarseIndex ごと。engine/KirimizuPlaces）。世界で一つの在庫は持たない。
   * その場所の霧から凝結・蒸発し、山の民は本人のいる場所へ恵み、神殿に着いた本人はその神殿の場所の在庫だけを使う
   */
  kirimizuPlaces: number[];
  /** ワールドの規模（広さと人口の目安。data/worldScale.ts） */
  scale: WorldScale;
  /** 近くの相手を探す空間の区切り（個体数が規模の下限を超えたティックだけ作る。保存しない） */
  agentGrid: SpatialGrid<WorldAgent> | null;
  /** 三領域の野生動植物バイオマス（v3_5.md 第2節） */
  ecosystem: EcosystemState;
  /** 都市倉庫の資源在庫（v3_5.md 2.2） */
  warehouse: WarehouseInventory;
  /** 受け継ぐ人のいない亡くなった人の物：住まいの場所に残り、見つけた人が使う（Inheritance） */
  estates: import('../engine/Inheritance').Estate[];
  /** 食料充足率 R_food（v3_5.md 第4節） */
  foodSufficiency: number;
  /**
   * 人々が肌で感じている食料事情（R_food をゲーム内1日ほどでならした値）。
   * 食料局面（出生・ボンディング・転職）はこの値で決まり、納品の一回ごとの上下では揺れない。
   */
  foodSufficiencyFelt: number;
  /** 倉庫に納められる食料の流れ（1生活日あたり、1生活日でならした値）と、このティックに納められた量 */
  foodInflowDaily: number;
  foodInflowThisTick: number;
  foodRegime: FoodRegime;
  /**
   * 男性の配給率（標準の消費に対する倍率）。豊穣期は 1.2 倍に増え、緊縮期・飢饉期は女性と子どもが
   * 出産できる水準を保てるところまで、最低 0.4 倍まで切り詰められる。
   */
  menRationFactor: number;
  /** 人里に現れている自然の脅威（ThreatSystem） */
  threats: Threat[];
  nextThreatId: number;
  /** 自然の脅威の累計（現れた数・仕留めた数・脅威による人間の死者・かすめ取られた食料） */
  threatStats: {
    appeared: number;
    slain: number;
    /** 傷ついて退いた（撃退） */
    repelled: number;
    humanDeaths: number;
    foodStolen: number;
    lastLogTick: Partial<Record<ThreatKind, number>>;
    /** 種類ごとの累計 */
    byKind: Partial<Record<ThreatKind, { appeared: number; slain: number; repelled: number; humanDeaths: number }>>;
  };
  /** 野の捕食者（③）と特異点獣（④）の名簿（WildPredators） */
  wild: WildState;
  /** 脅威と三種族の出会い・食料の源泉・親子の累計（外から数えるだけ。docs/threat-society-spec-2026-12-13.md） */
  threatEncounters: ThreatEncounterStats;
  foodSources: FoodSourceStats;
  /** 素材採取（個人の採取・狩り、素材と品の時価、開発。docs/harvest-definition-spec-2026-12-13.md） */
  harvest: HarvestWorld;
  family: FamilyStats;
  /** 異種の組の拠点づくり：建築地と置かれた材（BaseBuilding） */
  baseBuild: BaseBuildState;
  /** 家族の測定（出生位置・出生時の食料・出生後の親の関係・懐胎の距離。FamilyMeter） */
  familyMeter: FamilyMeterState;
  /** 社会の者の脅威への反応の向かう点・離れる点（前の Tick の終わりに置かれ、次の Tick の通常移動だけが読む。ReactionMove） */
  reactionGoals: Map<number, ReactionGoal[]>;
  /** 医療の累計（治療・出産・新生児・死因。Medicine） */
  medicalStats: MedicalStats;
  /** 失敗と改善のサイクル：開いている評価の台帳・概念とその実体・失敗の記録・累計（LearningCycle） */
  learning: LearningWorld;
  /** 欲求の層：貸し借りの記録と観測用の累計（Desires） */
  desires: DesireWorld;
  /** 3種族の社会形成の種族別の累計（外から数える。SpeciesSociety） */
  speciesSociety: SpeciesSocietyStats;
  /** 種族偏差・集合知・風化欲求・欲求の対・食性の累計（外から数える。SpeciesEndowment） */
  speciesTraits: SpeciesTraitStats;
  /** 深海の大結晶：海の民が知識（成功した仮説）を預け、受け取る世界の実体（GreatCrystal） */
  greatCrystal: GreatCrystal;
  /** 必需品（衣・住）と商売の累計（外から数える。NecessityTypes） */
  necessities: NecessityStats;
  /** 売り買い・施し・運搬の累計（外から数えるだけ。CommerceTypes） */
  commerce: CommerceStats;
  /** 結晶化した施設と、営みの繰り返しの記録（Venues） */
  venues: VenueState;
  /** 関係値の内訳と W の寄りの集計（Relations） */
  relationStats: RelationStats;
  /** 三言語の累計（Languages） */
  languages: LanguageStats;
  /** 技能の累計（Skills） */
  skills: SkillStats;
  /** 投入されたプレイヤーキャラクター（PlayerCharacters） */
  players: PlayerState;
  /** ミッションの創発の累計（引き受け・解決・破綻・助けを求めた回数・助けが得られた回数） */
  missionStats: { started: number; completed: number; failed: number; sos: number; helped: number; lastSosLogTick: number };
  /** 空間に刻まれた記録（砂絵・アシ紙・木札・潮珀結晶・塩像・石碑。RecordedMedia） */
  infoRecords: RecordedMedium[];
  /** 情報伝播の累計（InformationPropagation） */
  infoStats: InformationStats;
  /** 創発した領域（集落・街・廃墟）と国（TerritorySystem） */
  territories: Territory[];
  nations: Nation[];
  territoryStats: TerritoryStats;
  /** 自分の倉庫と市場を持つ領域があるか（なければ経済はこれまでどおり世界で一つ。LocalEconomy） */
  hasLocalEconomies: boolean;
  /** 続いていく組織、国・領域どうしの関係、組織・統治・外交の記録（OrganizationSystem） */
  organizations: Organization[];
  relations: PolityRelation[];
  orgRecords: OrgRecord[];
  orgStats: OrganizationStats;
  /** 依頼（クエスト掲示板）・道中の隊商・街道・開かれている市と祭り・累計（SocietySystem） */
  quests: Quest[];
  caravans: Caravan[];
  roads: Road[];
  gatherings: Gathering[];
  societyStats: SocietyStats;
  /** 文明の歪み（衰退期の門と崩れ方を決める）、文明紀を越えて残る遺構と再興の累計（CivilizationSystem） */
  civ: CivilizationState;
  legacies: LegacySite[];
  legacyStats: { revivals: number; lineages: number; nations: number };
  /** 信念の特異点（今のものと、終わったもの）・最後に終わった tick・累計（BeliefSystem） */
  singularities: BeliefSingularity[];
  lastSingularityEndTick: number;
  beliefStats: BeliefStats;
  /** 今の文明紀の「道具と手袋の作り方」と、それが編み出された文明紀 */
  recipePacket: InformationPacket | null;
  recipeCycle: number;
  /** 傾斜配給のあとに女性と子どもが感じる食料充足率（懐胎とボンディングはこの値で決まる） */
  maternalFoodSufficiency: number;
  /** maternalFoodSufficiency から決まる食料局面 */
  maternalFoodRegime: FoodRegime;
  /** 前のティックに倉庫で食べていた人間の数 */
  lastFedHumans: number;
  /** 人間間抗争・一揆・決闘の累計（v3_5.md 5.1） */
  internalConflictsCount: number;
  /** 今の文明紀の抗争回数（新しい文明紀の誕生で 0 に戻る） */
  cycleConflictsCount: number;
  conflictCounts: Record<ConflictType, number>;
  /** 抗争の種類ごとに次に起こりうるティック */
  /** 抗争の火種（原因の強さに比例して溜まり、1 で抗争が起きて 0 に戻る） */
  conflictFuse: Record<ConflictType, number>;
  lastConflictLogTick: number;
  /** 創発中の共同体（v3_5.md 5.2） */
  /** 目的の一致から生まれた共同体（CommunityPatterns） */
  communities: Community[];
  lastCommunityLogTick: number;
  /** 共同体を最後に判定した時代名 */
  communityEraName: string;
  sedimentCount: number;
  dispersedCount: number;
  naturalDeaths: number;
  warCasualties: number;
  totalTransgressions: number;
  totalHybridsBorn: number;
  cycleHybridsBorn: number;
  mistBoost: number;
  returnFailBoost: number;
  selectedId: number | null;
  nextId: number;
  cycleCount: number;
  isDormantEra: boolean;
  dormantStartTick: number;
  /** 静寂期の始まりに生きていた（偉人・遺物以外の）個体のID。世代交代の進み具合を測る */
  dormantGenerationIds: number[];
  /** 海・山の民が生まれ直す力の蓄積（死んだ者が霧・深海結晶へ還った分） */
  rebirthCredit: { highlander: number; abyssal: number };
  /** 満潮の浅瀬に潮珀鉱脈が浮かぶ力の蓄積 */
  veinCredit: number;
  awakeningLogged: boolean;
  pendingCycleReset: boolean;
  cycleResetTick: number;
  placeGenCount: number;
  capBreakLogged: boolean;
  dissolvedCount: number;
  maxHumanPop: number;
  /** 再分化（人間が殻の民・風の民へ移った）の累計と最後にログを出した tick */
  rediffCount: number;
  lastRediffLogTick: number;
  /** 終わった文明紀の記録（人間が絶えた時） */
  cycleEndings: { cycle: number; startTick: number; endTick: number; peakHumans: number; travelersText: string }[];
  strandedEvents: number;
  muteEvents: number;
  reemergedCount: number;
  lastAttackLogTick: number;
  cultures: Record<string, EmergedPractice>;
  faiths: Record<string, EmergedPractice>;
  facilityActive: FacilityActiveMap;
  logs: SimulationLogEntry[];
  nextLogId: number;
}

/**
 * 施設稼働フラグの初期値を生成する
 */
export function createInitialFacilityState(): FacilityActiveMap {
  return {
    shrine: false,
    tavern: false,
    clinic: false,
    workshop: false,
    bellpost: false,
    market: false,
  };
}

/**
 * 新規世界状態の初期インスタンスを生成する
 */
export function createInitialWorldState(worldSeed: number, scale: WorldScale = WORLD_SCALE): SimulationWorldState {
  return {
    worldSeed,
    tick: 0,
    motionTick: 0,
    calendarSec: 0,
    macroDt: 1,
    quietSteps: 0,
    dayPace: DEFAULT_DAY_PACE,
    eraName: INITIAL_ERA_NAME,
    eraObservation: createEraObservation(),
    chronicleEntries: [],
    archivedChronicles: [],
    nextLegendSeq: 1,
    renown: {},
    renownStats: createRenownStats(),
    worldObjects: [],
    nextObjectId: 1,
    crossIncidents: {},
    lastGatheringTick: {},
    noticeBoards: [],
    buildProjects: [],
    buildings: [],
    nextSocialId: 1,
    socialStats: createSocialStats(),
    objectStats: createObjectStats(),
    lostObjectNames: {},
    agents: [],
    space: seedNaturalCaves(createSpaceState(worldSeed), worldSeed, scale),
    ripples: [],
    shiohakuNodes: [],
    reefNodes: [],
    sandArts: [],
    statues: [],
    namelessTravelers: [],
    coreMemory: 400,
    kirimizuPlaces: createKirimizuPlaces(),
    ecosystem: createInitialEcosystem(scaleCount(scale, PATCHES_PER_ZONE)),
    scale,
    agentGrid: null,
    warehouse: createInitialWarehouse(),
    estates: [],
    foodSufficiency: 0,
    foodSufficiencyFelt: 0,
    foodInflowDaily: 0,
    foodInflowThisTick: 0,
    foodRegime: 'abundance',
    menRationFactor: 1,
    threats: [],
    nextThreatId: 1,
    threatStats: { appeared: 0, slain: 0, repelled: 0, humanDeaths: 0, foodStolen: 0, lastLogTick: {}, byKind: {} },
    wild: createWildState(),
    threatEncounters: createThreatEncounterStats(),
    foodSources: createFoodSourceStats(),
    harvest: createHarvestWorld(),
    family: createFamilyStats(),
    baseBuild: createBaseBuildState(),
    familyMeter: createFamilyMeterState(),
    reactionGoals: new Map(),
    medicalStats: createMedicalStats(),
    learning: createLearningWorld(),
    desires: createDesireWorld(),
    speciesSociety: createSpeciesSocietyStats(),
    speciesTraits: createSpeciesTraitStats(),
    greatCrystal: createGreatCrystal(),
    necessities: createNecessityStats(),
    commerce: createCommerceStats(),
    venues: createVenueState(),
    relationStats: createRelationStats(),
    languages: createLanguageStats(),
    skills: createSkillStats(),
    players: createPlayerState(),
    missionStats: { started: 0, completed: 0, failed: 0, sos: 0, helped: 0, lastSosLogTick: -9999 },
    infoRecords: [],
    infoStats: createInformationStats(),
    territories: [],
    nations: [],
    territoryStats: createTerritoryStats(),
    hasLocalEconomies: false,
    organizations: [],
    relations: [],
    orgRecords: [],
    orgStats: createOrganizationStats(),
    quests: [],
    caravans: [],
    roads: [],
    gatherings: [],
    societyStats: createSocietyStats(),
    civ: createCivilizationState(),
    legacies: [],
    legacyStats: { revivals: 0, lineages: 0, nations: 0 },
    singularities: [],
    lastSingularityEndTick: -100000,
    beliefStats: createBeliefStats(),
    recipePacket: null,
    recipeCycle: 0,
    maternalFoodSufficiency: 0,
    maternalFoodRegime: 'abundance',
    lastFedHumans: 0,
    internalConflictsCount: 0,
    cycleConflictsCount: 0,
    conflictCounts: { mining_skirmish: 0, faction_strife: 0, salt_riot: 0, tidepool_duel: 0 },
    conflictFuse: { mining_skirmish: 0, faction_strife: 0, salt_riot: 0, tidepool_duel: 0 },
    lastConflictLogTick: -999,
    communities: [],
    lastCommunityLogTick: -999,
    communityEraName: '',
    sedimentCount: 0,
    dispersedCount: 0,
    naturalDeaths: 0,
    warCasualties: 0,
    totalTransgressions: 0,
    totalHybridsBorn: 0,
    cycleHybridsBorn: 0,
    mistBoost: 0,
    returnFailBoost: 0,
    selectedId: null,
    nextId: 1,
    cycleCount: 1,
    isDormantEra: false,
    dormantStartTick: 0,
    dormantGenerationIds: [],
    rebirthCredit: { highlander: 0, abyssal: 0 },
    veinCredit: 0,
    awakeningLogged: false,
    pendingCycleReset: false,
    cycleResetTick: 0,
    placeGenCount: 0,
    capBreakLogged: false,
    dissolvedCount: 0,
    maxHumanPop: 0,
    rediffCount: 0,
    lastRediffLogTick: -9999,
    cycleEndings: [],
    strandedEvents: 0,
    muteEvents: 0,
    reemergedCount: 0,
    lastAttackLogTick: -999,
    cultures: {},
    faiths: {},
    facilityActive: createInitialFacilityState(),
    logs: [],
    nextLogId: 1,
  };
}

/**
 * 現在の暦秒からゲーム時間クロックと社会のリズム（潮律・霧律）を算出する（mistBoost減衰を含む場合は consumeBoost=true）
 */
export function computeEnvClocks(state: SimulationWorldState, consumeBoost = false): EnvClocks {
  const sec = state.calendarSec;
  const { gameDay, gameHour, physicalTide, physicalMist } = computeGameTimeClock(sec);
  const rhythmProgress = (sec % SECONDS_PER_DAY) / SECONDS_PER_DAY;
  // 月齢：0 = 新月、0.5 = 満月。潮の振幅は新月・満月で大きく（大潮）、上弦・下弦で小さい（小潮）
  const moonPhase = moonPhaseAt(sec);
  const tideAmp = tideAmplitudeOf(moonPhase, NEAP_TIDE_AMPLITUDE);
  const tideLevel = 0.5 - 0.5 * tideAmp * Math.cos(rhythmProgress * (SOCIAL_RHYTHM_TICKS / SOCIAL_TIDE_TICKS) * Math.PI * 2);
  // 霧律：暦の1日に一度濃くなる（変換前も 240 Tick に一度。月齢の周期が 29.53日になっても、霧は社会のリズムの側に残す）
  let mistLevel = Math.max(0, (Math.cos((rhythmProgress - MIST_PEAK_RHYTHM) * Math.PI * 2) - 0.1) / 0.9);

  if (state.mistBoost > 0) {
    mistLevel = clamp(mistLevel + state.mistBoost, 0, 1);
    if (consumeBoost) {
      state.mistBoost = Math.max(0, state.mistBoost - 0.004);
    }
  }
  return {
    day: gameDay,
    gameHour,
    physicalTide,
    physicalMist,
    rhythmProgress,
    tideLevel,
    moonPhase,
    sunAltitude: sunAltitudeAt(sec),
    mistLevel,
    // 風の仕組みは未実装。入れるときはここに値を渡せば、情報の伝播と記録媒体に効く
    windLevel: 0,
  };
}

/**
 * 世界状態へイベントログを追加する（最新90件を保持）
 */
export function appendWorldLog(
  state: SimulationWorldState,
  message: string,
  colorClass = 'text-slate-300'
): void {
  const { day } = computeEnvClocks(state, false);
  state.logs.unshift({
    id: state.nextLogId++,
    day,
    tick: state.tick,
    message,
    colorClass,
  });
  if (state.logs.length > 90) {
    state.logs.pop();
  }
}

/**
 * 個体の配列を書き換えた（追加・削除・置き換え）後に呼ぶ。近くの相手を探す空間の区切りは、次の問い合わせの前に
 * その時の配列と位置で区切り直す（docs/emergence-meter-expectation-grid-fix-spec-2026-12-14.md 6章）
 */
export function agentsChanged(state: SimulationWorldState): void {
  state.agentGrid?.invalidate();
}

/** 霧水の場所ごとの在庫の初期（各場所に従来の初期値 50 の写し） */
export function createKirimizuPlaces(): number[] {
  return new Array<number>(COARSE_CELLS).fill(KIRIMIZU_PLACE_INITIAL);
}
