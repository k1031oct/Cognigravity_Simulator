/**
 * シミュレーション進行中核エンジン SimulationEngine（DATA_FLOW.md v3.5 第4節パイプライン準拠）
 */

import { mechanisms } from './Mechanisms';
import { processTrustChecks } from './SpeakerTrust';
import { sampleMeter } from './EmergenceMeter';
import { sweepRelations } from './AttentionMeter';
import { processHarvesting } from './Harvesting';
import { beginSpace, endSpace } from './space/SpaceSystem';
import { processConstruction } from './Construction';
import { processGrievance } from './Grievance';
import type { ChronicleEntry } from '../models/types';
import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog, computeEnvClocks, createInitialWorldState } from '../models/WorldState';
import { WorldAgent } from '../models/WorldAgent';
import type { WorldConfigRepository } from '../repositories/WorldConfigRepository';
import type { SimulationHistoryRepository } from '../repositories/SimulationHistoryRepository';
import { generateRandomSeed, SeededRandom } from '../utils/prng';
import { SpatialGrid } from '../utils/spatialGrid';
import { WORLD_SCALE, scaleCount } from '../data/worldScale';
import { processRebellionAndAttacks, processReproduction } from './WorldProcesses';
import {
  checkCultureAndFaithEmergence,
  processPlaceGeneration,
  processWorldDecayAndHealing,
} from './WorldLifecycleProcesses';
import { observeEra } from './EraObserver';
import {
  processEnvironmentMaintenance,
  processLifeCycleAndFates,
} from './FateAndMortalityProcessor';
import { processWorldObjects } from './WorldObjects';
import { processRenown } from './Renown';
import { processEcologyAndSupply } from './IndustrySupplyChainEngine';
import { processConflictsAndCommunities } from './ConflictAndCommunityEngine';
import { processTerritories } from './TerritorySystem';
import { processSociety } from './SocietySystem';
import { processCarrying } from './Carrying';
import { processVenues } from './Venues';
import { pruneContacts } from './Relations';
import { processLanguages } from './Languages';
import { processUpbringing } from './Upbringing';
import { processLedgers } from './TradeLedger';
import { holdManualBegin, holdManualEnd, processPlayers } from './PlayerCharacters';
import { observePlayerActs, processPlayerActs } from './PlayerActs';
import { processCivilization } from './CivilizationSystem';
import { processBelief } from './BeliefSystem';
import { forEachEconomy, withAgentEconomy } from './LocalEconomy';
import { reviewJobs } from './JobAssignment';
import { processFoodConsumptionAndRegime } from './PopulationCarryingCapacity';
import { processNativeMetabolism } from './NativeMetabolism';
import { processClothingCare, processExposure } from './Exposure';
import { processParentHandOff } from './ParentHandOff';
import { recordOrigin } from './NativeOrigin';
import { processChildVoices } from './ChildVoice';
import { processUnsold } from './Trade';
import { processWorkRounds } from './WorkRounds';
import { processEstates } from './Inheritance';
import { processGreatCrystal } from './GreatCrystal';
import { processAttacked, processMissions } from './MissionSystem';
import { moveThreats, processThreats } from './ThreatSystem';
import { stepVoiceRush } from './VoiceRush';
import { advanceBody, moveAgentFor } from '../models/AgentMotion';
import { BEAT_SECONDS, DEFAULT_DAY_PACE, periodicDue } from '../data/timeScale';
import { moveParked, ticksBeforeBeat, type ParkedOptions, type ParkedStats } from './ParkedMotion';
import { activityOf, QUIET_STEPS, STEP_WIDTHS, takeBaseline, ticksToTake, type Activity } from './AdaptiveStep';
import type { EnvClocks } from '../models/types';
import { processWildPredators } from './WildPredators';
import { processDens } from './space/ThreatDens';
import { processFamilies } from './Family';
import { processMedicine } from './Medicine';
import { processInformation } from './InformationSituations';
import { processLearningCycle } from './LearningCycle';
import { processLearningExchange } from './LearningExchange';
import { processConcepts } from './ConceptEmergence';
import { processDesires } from './Desires';
import { SHIOHAKU_NODE_VALUE_MAX } from '../data/worldConstants';
import { useGeography, homelandX, homelandAtLevel } from '../models/Geography';
import { canStartAt } from './space/Barriers';

export interface StepResult {
  /** このティックに年代記へ記された人・物（語りが結晶した事後の記録） */
  chronicled: ChronicleEntry | null;
  newCivilizationStarted: boolean;
}

export class SimulationEngine {
  private readonly configRepo: WorldConfigRepository;
  private readonly historyRepo: SimulationHistoryRepository;
  private state: SimulationWorldState;
  private rng: SeededRandom;
  /** ワールドの規模（広さと人口の目安。規模は1つに統一） */
  private readonly scale = WORLD_SCALE;
  private dayPace = DEFAULT_DAY_PACE;
  /** 近くの相手探しの区切り（人と人の距離は実寸で短いので、升目も細かくする） */
  private agentGrid = new SpatialGrid<WorldAgent>(0.02);

  constructor(configRepo: WorldConfigRepository, historyRepo: SimulationHistoryRepository, initialSeed?: number) {
    this.configRepo = configRepo;
    this.historyRepo = historyRepo;
    const seed = initialSeed ?? generateRandomSeed();
    this.rng = new SeededRandom(seed);
    this.state = createInitialWorldState(seed);
    this.initSimulation(seed);
  }

  /** 現在の世界状態を取得する */
  public getState(): SimulationWorldState {
    return this.state;
  }

  /** 設定「一日の早さ」：動作 1 Tick で進む暦秒（1 = 圧縮なし）。動きの速さは変わらない。新しい世界を創っても保つ */
  public setDayPace(pace: number): void {
    this.dayPace = Number.isFinite(pace) && pace > 0 ? pace : DEFAULT_DAY_PACE;
    this.state.dayPace = this.dayPace;
  }

  /** 指定シード（省略時は新ランダムシード）で世界を創世初期化する */
  public initSimulation(customSeed?: number): void {
    const seed = customSeed ?? generateRandomSeed();
    this.rng.reset(seed);
    this.state = createInitialWorldState(seed);
    this.state.dayPace = this.dayPace;
    this.historyRepo.clear();
    const natives = scaleCount(this.scale, 20);

    // 生まれる場所は地形から：x を引き、始まりの土地の中でその x の線に最も近い、以前の y の範囲と同じ地形の段の所（山の民は結晶峰〜霧樹林、海の民は珊瑚棚〜深淵）
    for (let i = 0; i < natives; i++) {
      const x = homelandX(this.rng.range(0.10, 0.90));
      const p = homelandAtLevel(x, this.rng.range(0.08, 0.28), canStartAt);
      const first = new WorldAgent(
        this.state.nextId++,
        'highlander',
        p.x,
        p.y,
        this.state,
        this.rng
      );
      // 創世の第一世代：元にあたる個体が実在しない。記録しない（NativeOrigin）
      recordOrigin(this.state, first, '創世', null, '創世の第一世代（元の個体が実在しない）');
      this.state.agents.push(first);
    }
    for (let i = 0; i < natives; i++) {
      const x = homelandX(this.rng.range(0.10, 0.90));
      const p = homelandAtLevel(x, this.rng.range(0.68, 0.94), canStartAt);
      const first = new WorldAgent(
        this.state.nextId++,
        'abyssal',
        p.x,
        p.y,
        this.state,
        this.rng
      );
      recordOrigin(this.state, first, '創世', null, '創世の第一世代（元の個体が実在しない）');
      this.state.agents.push(first);
    }

    for (let i = 0; i < scaleCount(this.scale, 14); i++) {
      // 珊瑚の結節は深淵の段、潮珀の結節は浅瀬の段（以前の y の範囲と同じ段。引いた x の線に最も近い所）
      const rx = homelandX(this.rng.range(0.15, 0.85));
      this.state.reefNodes.push({
        ...homelandAtLevel(rx, this.rng.range(0.84, 0.96)),
        size: this.rng.range(6, 12),
      });
      const sx = homelandX(this.rng.range(0.15, 0.85));
      this.state.shiohakuNodes.push({
        ...homelandAtLevel(sx, this.rng.range(0.69, 0.78)),
        value: this.rng.range(16, SHIOHAKU_NODE_VALUE_MAX),
        origin: 'initial',
        born: 0,
      });
    }
    this.state.sandArts.push(
      { ...homelandAtLevel(homelandX(0.35), 0.16), life: 90 },
      { ...homelandAtLevel(homelandX(0.68), 0.14), life: 75 }
    );

    appendWorldLog(
      this.state,
      `[World #${this.state.worldSeed}] 二元坩堝が創世されました。海と山の呼吸の狭間で、続く世界の歴史が始まります。`,
      'text-amber-300'
    );
    this.historyRepo.recordSnapshot(this.state);
  }

  /**
   * 動作の時計を ticks Tick（1 Tick = 1秒）進める。通常は 1。
   * 暦の時計は 1 Tick につき dayPace 暦秒だけ進み、拍（360暦秒）の番が来るたびに判断・相互作用・社会・環境を1回進める。
   * 番の数は刻み幅によらない（periodicDue）。移動と身体の連続の率は、進んだ分だけまとめて進む
   */
  public step(ticks = 1): StepResult {
    const state = this.state;
    this.actForPlayer();
    const prevSec = state.calendarSec;
    state.motionTick += ticks;
    const nowSec = prevSec + ticks * state.dayPace;
    state.calendarSec = nowSec;
    const beats = periodicDue(prevSec, nowSec, BEAT_SECONDS);
    let res: StepResult = { chronicled: null, newCivilizationStarted: false };
    for (let i = 0; i < beats; i++) {
      const last = i === beats - 1;
      // 1 Tick に何拍も進む時（「一日の早さ」が 360 を超える時）は、拍ごとにその拍の時刻で環境を読む
      state.calendarSec = last ? nowSec : Math.min(nowSec, (state.tick + 1) * BEAT_SECONDS);
      const r = this.beat(last ? ticks : 0);
      res = { chronicled: r.chronicled ?? res.chronicled, newCivilizationStarted: res.newCivilizationStarted || r.newCivilizationStarted };
    }
    if (beats === 0) {
      useGeography(state.worldSeed);
      WorldAgent.currentTick = state.tick;
      const held = holdManualBegin(state);
      this.indexAgents();
      this.move(ticks, computeEnvClocks(state), false);
      holdManualEnd(state, held);
    }
    return res;
  }

  /**
   * デバッグ用の早送り：世界が静かな間は刻み幅を広げて1ステップ進める（条件は AdaptiveStep）。limit を超えては進まない。
   * 返す ticks は実際に進めた Tick 数、activity は静けさを破った条件（空なら静かだった）
   */
  public stepAdaptive(limit = Infinity): StepResult & { ticks: number; activity: Activity[] } {
    const state = this.state;
    const ticks = ticksToTake(state, limit);
    const before = takeBaseline(state);
    const res = this.step(ticks);
    const activity = activityOf(state, before, ticks);
    if (activity.length > 0) {
      state.macroDt = STEP_WIDTHS[0];
      state.quietSteps = 0;
    } else if (++state.quietSteps >= QUIET_STEPS) {
      state.macroDt = STEP_WIDTHS.find((w) => w > state.macroDt) ?? state.macroDt;
      state.quietSteps = 0;
    }
    return { ...res, ticks, activity };
  }

  /**
   * デバッグ用の早送り（個体パーキング。ParkedMotion）：次の拍の手前までをまとめて進めるか、拍の1 Tick を進める。limit を超えては進まない。
   * 拍は step(1) と同じ暦秒・同じ処理で、まとめて進む分は移動と身体の連続の率だけ。画面のバッチ実行にはつないでいない。
   * 既定は近似なし（刻み1と同じ移動の計算）。近似ありは options に PARKED_APPROX を渡す
   */
  public stepParked(limit = Infinity, options?: Partial<ParkedOptions>, stats?: ParkedStats): StepResult & { ticks: number } {
    const state = this.state;
    const ticks = Math.min(limit, ticksBeforeBeat(state));
    if (ticks < 1) return { ...this.step(1), ticks: 1 };
    this.actForPlayer();
    useGeography(state.worldSeed);
    WorldAgent.currentTick = state.tick;
    const held = holdManualBegin(state);
    this.indexAgents();
    moveParked(state, ticks, options, stats);
    holdManualEnd(state, held);
    return { chronicled: null, newCivilizationStarted: false, ticks };
  }

  /** 介入者の行い：手動の人に頼まれた行いを、Tick の初めに、いまの位置で1つ行う（頼まれていなければ何もしない。PlayerActs） */
  private actForPlayer(): void {
    const state = this.state;
    if (!state.players.orders?.length) return;
    useGeography(state.worldSeed);
    WorldAgent.currentTick = state.tick;
    this.indexAgents();
    processPlayerActs(state, computeEnvClocks(state));
  }

  /** 移動（個体・脅威）と身体の連続の率を進める */
  private move(ticks: number, env: EnvClocks, meter: boolean): void {
    const state = this.state;
    const dtBeats = (ticks * state.dayPace) / BEAT_SECONDS;
    for (const a of state.agents) {
      // 手で動かす人の歩みと疲れは、動かした時に済んでいる（PlayerCharacters.moveManual）
      if (a.id !== state.players.manualId) moveAgentFor(a, state, ticks, dtBeats, meter);
      const advance = (): void => advanceBody(a, state, env, dtBeats);
      if (state.hasLocalEconomies && (a.species === 'human' || a.job !== null)) withAgentEconomy(state, a, advance);
      else advance();
    }
    moveThreats(state, ticks, meter);
  }

  /** 個体が多い規模では、近くの相手を探す空間の区切りを今の位置で作る */
  private indexAgents(): void {
    const state = this.state;
    if (state.agents.length >= (mechanisms.gridMinAgents ?? state.scale.spatialIndexMinAgents)) {
      // 生きている配列そのものを区切る。誕生・死・場所の生成で配列が書き換わると invalidate され、次の問い合わせで区切り直す
      this.agentGrid.rebuild(state.agents);
      state.agentGrid = this.agentGrid;
    } else {
      state.agentGrid = null;
    }
  }

  /** 暦の1拍（360暦秒）：判断・相互作用・社会・環境を1回進める。ticks はこの Tick に合わせて進める移動の分 */
  private beat(ticks: number): StepResult {
    const state = this.state;
    const rng = this.rng;
    state.tick++;
    WorldAgent.currentTick = state.tick;
    // 地理はこの世界のシードのもの（同じプロセスで別の世界を進めた後でも、帯域・地形の段をこの世界から引く）
    useGeography(state.worldSeed);
    const chronicleCount = state.chronicleEntries.length;

    const env = computeEnvClocks(state, true);
    // 手動確認モードの対象は Tick で位置を変えない（使っていなければ何もしない）
    const manualHeld = holdManualBegin(state);

    this.indexAgents();

    // 空間：粗い層と中区画を進め、個体の足元の霧・風・熱を入れる（engine/space）
    beginSpace(state, env);

    // 自分の倉庫と市場を持つ集落・街の人は、その倉庫と市場で暮らす（LocalEconomy）
    for (let i = 0; i < state.agents.length; i++) {
      const a = state.agents[i];
      if (state.hasLocalEconomies && (a.species === 'human' || a.job !== null)) withAgentEconomy(state, a, () => a.step(env, state, rng));
      else a.step(env, state, rng);
    }
    if (ticks > 0) this.move(ticks, env, true);
    forEachEconomy(state, () => reviewJobs(state));
    processEcologyAndSupply(state, env.tideLevel, env.mistLevel);
    forEachEconomy(state, () => processFoodConsumptionAndRegime(state));
    // 売れ残った売り手は言い値を下げる（値段は人ごとの覚え。Trade）
    processUnsold(state);
    // 仕事の一巡りの結末待ちの突き合わせ・売れ残り（WorkRounds）と、亡くなった人の残した物の劣化と発見（Inheritance）
    processWorkRounds(state);
    processEstates(state);
    // 海・山の民は自分の食料源（海のバイオマス・霧と鉱物）で食べる。食料は種族ごとに閉じる（NativeMetabolism）
    processNativeMetabolism(state, env.mistLevel);
    // 寒さ・濃霧・濁りへの曝露が体を削る。衣・住まいが守る（Exposure）
    processExposure(state, env);
    processClothingCare(state);
    // 生きている親が、在場し知覚している自分の子へ、自分の余りの塩貨・手袋を手渡す（ParentHandOff。出生時には何も移らない）
    processParentHandOff(state);
    // 飢えで体が削られ始めた未成年の子が、自分で助けを求める声を上げる。聞き取り知覚した親が余りの塩貨を渡す（ChildVoice。判断15）
    processChildVoices(state);
    // 脅威に襲われた人が、大人も子も、待たずに1度だけ助けを求める。脅威を見失えばその困りごとは終わる（MissionSystem）
    processAttacked(state);
    processMissions(state, rng);
    // 個体の id 引き（医療・学習・概念で使う。このティックの繁殖より前の顔ぶれ）
    const byId = new Map<number, WorldAgent>();
    for (const a of state.agents) byId.set(a.id, a);
    processMedicine(state);
    processHarvesting(state);
    processLearningCycle(state, byId);
    processGreatCrystal(state);
    processGrievance(state);
    // 欲求（得たい）は不満（避けたい）とは別の経路で目的を生む
    processDesires(state, byId);
    processWildPredators(state, rng);
    processDens(state, rng);
    processThreats(state, rng, env.tideLevel, env.mistLevel);
    stepVoiceRush(state);
    processInformation(state, env);
    // 聞いた脅威の場所に着いた人が確かめる（話し手への信頼。SpeakerTrust）
    processTrustChecks(state);
    byId.clear();
    for (const a of state.agents) byId.set(a.id, a);
    processLearningExchange(state, byId);
    processConcepts(state, byId);
    processRenown(state);
    processWorldObjects(state, env);
    processConflictsAndCommunities(state, env.tideLevel);
    processTerritories(state);
    processSociety(state);
    processCarrying(state);
    processVenues(state);
    pruneContacts(state);
    processLanguages(state);
    processUpbringing(state);
    processLedgers(state);
    processPlayers(state);
    processConstruction(state);
    processCivilization(state);
    processBelief(state);

    const newCivilizationStarted = processReproduction(state, rng);
    // 親子：子は拠点で育ち、親は夜に拠点へ戻り、子はやがて独り立ちする（Family）
    processFamilies(state, env);
    processRebellionAndAttacks(state);
    processPlaceGeneration(state, this.configRepo, rng, env.mistLevel);
    processWorldDecayAndHealing(state);
    checkCultureAndFaithEmergence(state);

    processLifeCycleAndFates(state, rng);
    processEnvironmentMaintenance(state, rng, env.tideLevel, env.mistLevel, env.windLevel);
    endSpace(state, env.tideLevel);
    observeEra(state);
    // 創発の測定器の標本（世界の外側の観測。判断には戻さない。EmergenceMeter）
    sampleMeter(state, env.tideLevel);
    // 関係記憶の接触の終わり（測定のみ：このティックに蓄積されなかった開いた一続きを、観測できる状態で閉じる）
    sweepRelations(state);
    holdManualEnd(state, manualHeld);
    // 介入の跡（外から読むだけ。判断には戻さない）
    observePlayerActs(state);

    this.historyRepo.recordSnapshot(state);
    const chronicled = state.chronicleEntries.length > chronicleCount ? state.chronicleEntries[state.chronicleEntries.length - 1] : null;
    return { chronicled, newCivilizationStarted };
  }

  /**
   * 観察のための外側の刺激（デバッグ用）。シミュレーション内側の仕組みではなく、霧と潮のうねりで越境と反抗を後押しする
   * （性質定義 10-4：外部からの刺激は観察の道具としてだけ残す）
   */
  public stimulateTransgression(): { ok: boolean; message: string } {
    const state = this.state;
    state.returnFailBoost = 0.45;
    state.mistBoost = 0.55;
    let affected = 0;
    for (const a of state.agents) {
      if (a.species !== 'human' && a.cycleState === 'home' && affected < 10) {
        a.cycleState = 'excursion';
        a.curiosity = 1.0;
        affected++;
      }
      if (!a.isRebel && this.rng.next() < 0.28) {
        a.rebellion += 38;
      }
      a.gainTransgression(8, state);
    }
    appendWorldLog(
      state,
      '【境界衝動＆反抗刺激】潮汐と霧が大きくうねり、越境と文化反抗の波が高まりました。',
      'text-amber-300'
    );
    return { ok: true, message: '境界衝動と文化反抗を刺激しました' };
  }
}
