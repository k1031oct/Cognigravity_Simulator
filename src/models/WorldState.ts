/**
 * シミュレーション世界全体の状態モデル（DATA_FLOW.md 準拠）
 */

import type { MarketState } from '../engine/MarketPrices';
import type { Threat, ThreatKind } from '../engine/ThreatSystem';
import { createMarketState } from '../engine/MarketPrices';
import type {
  BranchId,
  ChronicleEntry,
  EmergedPractice,
  EnvClocks,
  InheritedRelic,
  NamelessTraveler,
  FacilityActiveMap,
  LegendRecordStatus,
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
import type { CommunityTypeId, ConflictType } from '../data/conflictsAndCommunities';
import { clamp } from '../utils/math';
import { INITIAL_ERA_NAME, SOCIAL_RHYTHM_TICKS, SOCIAL_TIDE_TICKS } from '../data/worldConstants';
import { computeGameTimeClock } from './GameTimeClock';
import { DEFAULT_WORLD_SCALE, scaleCount, type WorldScale } from '../data/worldScale';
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
  tick: number;
  eraName: string;
  currentPhaseIdx: number;
  activeBranchIds: Set<BranchId>;
  chronicleEntries: ChronicleEntry[];
  archivedChronicles: ChronicleEntry[];
  nextLegendSeq: number;
  legendStatuses: Record<string, LegendRecordStatus | boolean>;
  agents: WorldAgent[];
  ripples: RippleEffect[];
  shiohakuNodes: ShiohakuNode[];
  reefNodes: ReefNode[];
  sandArts: SandArtNode[];
  statues: Point2D[];
  /** 前の世界の名もなき旅人が残した遺物（このサイクル中だけ作用する） */
  inheritedRelics: InheritedRelic[];
  /** 現サイクルの終わりに確定した名もなき旅人と、次の世界へ渡す遺物 */
  namelessTravelers: NamelessTraveler[];
  pendingRelics: InheritedRelic[];
  coreMemory: number;
  kirimizuStock: number;
  /** ワールドの規模（広さと人口の目安。data/worldScale.ts） */
  scale: WorldScale;
  /** 近くの相手を探す空間の区切り（個体数が規模の下限を超えたティックだけ作る。保存しない） */
  agentGrid: SpatialGrid<WorldAgent> | null;
  /** 三領域の野生動植物バイオマス（v3_5.md 第2節） */
  ecosystem: EcosystemState;
  /** 都市倉庫の資源在庫（v3_5.md 2.2） */
  warehouse: WarehouseInventory;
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
  /** 食料1ユニットの市場値（塩貨）。食料事情の実感で上下する */
  foodPrice: number;
  /** 食料市場の金庫（食べる者の代金を受け取り、納めた者に払う） */
  foodMarketCoin: number;
  /** 需給で動く物品の値段と、見直し期間の需要・供給の集計 */
  market: MarketState;
  /** 人里に現れている自然の脅威（ThreatSystem） */
  threats: Threat[];
  nextThreatId: number;
  /** 自然の脅威の累計（現れた数・仕留めた数・脅威による人間の死者・かすめ取られた食料） */
  threatStats: { appeared: number; slain: number; humanDeaths: number; foodStolen: number; lastLogTick: Partial<Record<ThreatKind, number>> };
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
  legacyStats: { revivals: number; lineages: number; nations: number; enclaves: number; enclavesRestored: number };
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
  communities: { type: CommunityTypeId; memberIds: number[] }[];
  lastCommunityLogTick: number;
  /** 共同体を最後に判定した時代名 */
  communityEraName: string;
  goodsStock: number;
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
  phaseStartTick: number;
  /** 今の時代に入ってからの人間（非偉人）の最多人数 */
  phasePeakHumans: number;
  /** この時代に積み上げられた越境チャージの総量（時代の張力） */
  eraTension: number;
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
  /** 戦乱期中に人間が減りすぎて前線が停止している状態 */
  warExhausted: boolean;
  rediffActive: boolean;
  rediffDone: boolean;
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
export function createInitialWorldState(worldSeed: number, scale: WorldScale = DEFAULT_WORLD_SCALE): SimulationWorldState {
  return {
    worldSeed,
    tick: 0,
    eraName: INITIAL_ERA_NAME,
    currentPhaseIdx: 0,
    activeBranchIds: new Set<BranchId>(),
    chronicleEntries: [],
    archivedChronicles: [],
    nextLegendSeq: 1,
    legendStatuses: {},
    agents: [],
    ripples: [],
    shiohakuNodes: [],
    reefNodes: [],
    sandArts: [],
    statues: [],
    inheritedRelics: [],
    namelessTravelers: [],
    pendingRelics: [],
    coreMemory: 400,
    kirimizuStock: 50,
    ecosystem: createInitialEcosystem(scaleCount(scale, PATCHES_PER_ZONE)),
    scale,
    agentGrid: null,
    warehouse: createInitialWarehouse(),
    foodSufficiency: 0,
    foodSufficiencyFelt: 0,
    foodInflowDaily: 0,
    foodInflowThisTick: 0,
    foodRegime: 'abundance',
    menRationFactor: 1,
    foodPrice: 0.5,
    foodMarketCoin: 0,
    market: createMarketState(),
    threats: [],
    nextThreatId: 1,
    threatStats: { appeared: 0, slain: 0, humanDeaths: 0, foodStolen: 0, lastLogTick: {} },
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
    legacyStats: { revivals: 0, lineages: 0, nations: 0, enclaves: 0, enclavesRestored: 0 },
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
    goodsStock: 0,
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
    phaseStartTick: 0,
    phasePeakHumans: 0,
    eraTension: 0,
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
    warExhausted: false,
    rediffActive: false,
    rediffDone: false,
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
 * 現在のTickからゲーム時間クロックと社会のリズム（潮律・霧律）を算出する（mistBoost減衰を含む場合は consumeBoost=true）
 */
export function computeEnvClocks(state: SimulationWorldState, consumeBoost = false): EnvClocks {
  const { gameDay, gameHour, physicalTide, physicalMist } = computeGameTimeClock(state.tick);
  const tickInRhythm = state.tick % SOCIAL_RHYTHM_TICKS;
  const rhythmProgress = tickInRhythm / SOCIAL_RHYTHM_TICKS;
  const tideLevel =
    0.5 - 0.5 * Math.cos(((tickInRhythm % SOCIAL_TIDE_TICKS) / SOCIAL_TIDE_TICKS) * Math.PI * 2);
  let mistLevel = Math.max(0, Math.sin((rhythmProgress - 0.55) * Math.PI * 2.2));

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

/** 第IV期〜第V期不死兵総力戦期（聖女による停戦前、かつ第VI期秩序再建前）の戦乱期に該当するか */
export function isWarPhase(state: SimulationWorldState): boolean {
  if (state.activeBranchIds.has('silent_saint')) return false;
  if (state.currentPhaseIdx === 2) return true;
  // 第V期で『不死兵総力戦ルート』に分岐した場合も、第VI期へ進むまで総力戦の戦火が続く
  return state.currentPhaseIdx === 3 && state.activeBranchIds.has('immortal_swordsman');
}

/** 戦乱の効果（戦闘被害・繁殖抑制）が現在有効か。前線疲弊中は停止する */
export function isWarEraActive(state: SimulationWorldState): boolean {
  return isWarPhase(state) && !state.warExhausted;
}

/**
 * 大潮律（第VI期ユートピアルート）の完全管理が働いているか。
 * 文明紀が終わるまで管理体系は残り、食料の配給・保存・職業の割り振りを計画的に整える。
 */
export function isTidalLawActive(state: SimulationWorldState): boolean {
  return state.activeBranchIds.has('utopia_architect');
}
