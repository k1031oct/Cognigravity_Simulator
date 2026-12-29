/**
 * 個体エンティティモデル WorldAgent（DATA_FLOW.md 準拠）
 * 属性初期化・非遺伝w4計算・文化反抗・偉人昇格を担当する。
 */

import type { BasePlan } from './BaseBuildTypes';
import { createInitialWarehouse, type WarehouseInventory } from './EcosystemGrid';
import { createPriceMemory, type CarryTrip, type TradeKind } from './CommerceTypes';
import { createAgentSpatial, type AgentSpatial } from './SpaceTypes';
import type { ContactMemory, SeenPending } from './RelationTypes';
import type { LedgerEntry } from './LedgerTypes';
import type { PlayerPolicy } from './PlayerTypes';
import type { SeenThing } from './SightTypes';
import type { SkillId, SkillSet } from './SkillTypes';
import { createUpbringing, type Upbringing } from './UpbringingTypes';
import { LANG_COUNT, langPos, motherTongue, nativeLangOf, speaksNoWords, spokenLang, type LangId } from './LanguageTypes';
import { metersToNorm, clampWorld } from '../data/worldScale';
import { perceivesPerson } from '../engine/InterpreterSense';
import type { BeliefMission } from './BeliefTypes';
import type { SocialTask } from './SocietyTypes';
import type { LifestyleActivity } from './LifestyleFeedback';
import type { Mission } from '../engine/MissionSystem';
import type { EventMemory, InfoTopic, KnownMemory } from './InformationTypes';
import type { InstitutionExpectation } from './ExpectationTypes';
import type { AgentLearning } from './LearningTypes';
import type { AgentDesire } from './DesireTypes';
import { innateIntellect, oppositeSexParent, recordIntellectBirth } from './IntellectEndowment';
import { drawBody, noteEndowment, SPECIES_MIGHT, wDeviation } from './SpeciesEndowment';
import type { AgentMotion } from './AgentMotion';
import { yearsToBeats } from '../data/timeScale';
import type { SexTraits } from '../data/sexTraits';
import type { Dwelling } from './NecessityTypes';
import { GRUDGE_BASE_TICKS } from '../data/conflictsAndCommunities';
import {
  AGE_LINES,
  WORK_CAPACITY_START_RATIO,
  FEMALE_BIRTH_RATIO,
  LIFESPAN_YEARS,
  VIGOR_COMBAT_BONUS,
  WEAPON_COMBAT_BONUS,
} from '../data/worldConstants';
import type {
  AgentCycleState,
  CognitionVector,
  EnvClocks,
  Sex,
  Species,
  ZoneType,
} from './types';
import type { SimulationWorldState } from './WorldState';
import { appendWorldLog } from './WorldState';
import type { SeededRandom } from '../utils/prng';
import type { JobId } from '../data/ecologyAndIndustries';
import type { MaterialId } from '../data/materials';
import type { CraftKind } from '../data/harvestDefinitions';
import { clamp } from '../utils/math';
import { decideAgentTarget } from './AgentBehavior';
import { applyAgentInteractionsAndMovement } from './AgentInteraction';
import { bandAt, nearestInLevels, nearestAtLevel } from './Geography';
import { bandZone, type BandId } from '../data/biomes';

/** 海・山の民の生理の故郷の帯の高さ（帰還の旧判定 NativeImpulses.canReturnHome と同じ値。種族の生理と地形） */
/** 海・山の民の故郷の帯の地形の段（models/Geography。以前の y と同じ値） */
export const NATIVE_HOME_LEVEL: Record<'highlander' | 'abyssal', number> = { highlander: 0.15, abyssal: 0.88 };

/** 測定のみ（IndividualMeter と同じ欄「個体:」。循環する読み込みを避けてここで直接数える） */
function bumpCount(state: SimulationWorldState, k: string, n = 1): void {
  const c = state.familyMeter.counts;
  c['個体:' + k] = (c['個体:' + k] ?? 0) + n;
}

export class WorldAgent {
  /** いまのティック（SimulationEngine が毎ティック合わせる。紛争の傷を負った時を記すのに使う） */
  public static currentTick = 0;
  public readonly id: number;
  /** 名（人の名はシードと id から決まる。名乗る前は null） */
  public name: string | null = null;
  public species: Species;
  public sex: Sex;
  /** 滋養（0〜1）。食料に余裕のある時代に男性が多く食べて蓄え、紛争での生存率を上げる */
  public vigor = 0;
  /** 本人の記憶：直前に自分の手で採ろうとして何も採れなかった海の帯（いちばん新しい失敗だけ。engine/NativeMetabolism.eatSeaBiomass） */
  public seaEmpty: BandId[] = [];
  /** 食料値（0〜100）。暮らすほど減り、自分で買って食べて戻す（性質定義 4） */
  public satiety = 70;
  /** 身体（種族の中心 × 個体のずれ × 性差。体力の上限・回復・滋養の抜け・塩化と霧化の溜まりやすさ・食べる量。SpeciesEndowment） */
  public body: SexTraits;
  /** 山の民の風化欲求（欲求が満たされるたびに溜まり、稜線で風化に身を任せると抜ける。WeatheringDesire） */
  public weatherUrge = 0;
  /** 衣（曝露を減らす。0〜1、着るほど擦り切れる）と、その形の種族（他種族の衣はそのまま着られない。Exposure） */
  /** 自分の蓄え（食料・品物・材。倉庫と市場はなく、物は人が持つ。docs/necessities-commerce-spec-2026-12-11.md 2章） */
  public larder: WarehouseInventory = createInitialWarehouse();
  /** 品目ごとに覚えている値段（売り買いの記録だけが動かす。生まれた子は母の覚えを受け継ぐ） */
  public priceSeen: Record<TradeKind, number>;
  /** 最後に売れた・売ろうとして売れなかったティック（売れ残れば言い値を下げる） */
  public lastSoldTick = 0;
  /** 最後に食料を買えた場所（売り手のいた所）。近くで買えない時に買い出しに行く先（Carrying） */
  public foodSource: { x: number; y: number; tick: number; heard?: boolean; seen?: SeenThing } | null = null;
  /** 買い出しで空振りした人が、次に考えるまでのティック */
  public fetchRestUntil = 0;
  /** 次に集まり場へ売り買いに出られるティック（Carrying） */
  public marketRestUntil = 0;
  /** 養っている子の1日分の食料（親が売りに出さずに残す分。PopulationCarryingCapacity が毎ティック数える） */
  public familyNeed = 0;
  /** 売り置き：遠くの飢えを聞いた作り手が、遠くから来る人と運び売りのために取っておく食料（地元の売り買いには出さない。Trade・Carrying） */
  public setAside = 0;
  /** 養っている子が飢えている（PopulationCarryingCapacity が毎ティック見る） */
  public childHungry = false;
  /** 遠くから買いに来た人の住まい（そこでは食料が足りていない、と売り手が知る。Carrying） */
  public demandAt: { x: number; y: number; tick: number } | null = null;
  /** 近くに売り手がいなくて食料を買えなかった最後のティック */
  public noSellerTick = -9999;
  /** 運んで売る道中（買い出し・運び売り）。成功の回数が溜まると担い手になる（Carrying） */
  public trip: CarryTrip | null = null;
  public carrySuccess = 0;
  public carrier = false;
  /** 会話で聞いた・記録で読んだ送り手ごとの記憶（近似率と非対称の重みを残す。関係値はこの集計として読む。Relations） */
  public contacts: ContactMemory[] = [];
  /** 器の外の、知覚した居合わせの積み（器に載っていない相手だけ。器に入った時点で消える。Relations.notePerceivedPresence） */
  public seenPending: SeenPending[] = [];
  /** 母語（人間は山寄り1・独自2・海寄り3。海・山の民は種族の言語で、langOf が種族から読む。LanguageTypes） */
  public tongue: LangId = 2;
  /**
   * 母語が定着したか。出生した人間の子は false で生まれ、大人の線（AGE_LINES の adult）に達した時に、出生後に本人が聞いて覚えた
   * 習熟のいちばん高い言葉が母語になる（engine/Upbringing。2026-12-20 判断1・案1。大人の線の前に実用水準に達した言葉はその時に）。
   * 生まれずに現れた人（第一世代・海・山の民）は true
   */
  public tongueSettled = true;
  /** 出生した子の育ちの記録（出生した人間の子だけ。生まれずに現れた人は null。models/UpbringingTypes） */
  public upbringing: Upbringing | null = null;
  /** 言語ごとの学習した習熟（0〜1。理解＝素＋(1−素)×習熟）と、最後に聞いたティック（使わなければ衰える） */
  public langSkill: number[] = new Array(LANG_COUNT).fill(0);
  public langHeard: number[] = new Array(LANG_COUNT).fill(-9999);
  /** 言葉の仲介の成功（そのうち領域・種族をまたいだもの）。重なると通訳・外交官的役割になる（Languages） */
  /** 学習して実用水準に達した言語の数の最高 */
  public langPeak = 0;
  public mediations = 0;
  public mediationsAcross = 0;
  public interpreter = false;
  /** 取引の相手ごとの覚え（TradeLedger）と、協定が損失を減らすと学んだか */
  public ledger: LedgerEntry[] = [];
  public pactLearned = false;
  /** プレイヤーキャラクターとして投入された人の方針（NPC は null。PlayerCharacters） */
  public player: PlayerPolicy | null = null;
  public diplomat = false;
  public clothing = 0;
  public clothingSpecies: Species | null = null;
  /** 住まい（そこにいる間は曝露を遮る。Exposure） */
  public dwelling: Dwelling | null = null;
  /** 独り立ちしたか（親の拠点で生まれた子は false から始まる。Family） */
  public independent = true;
  /** いまの曝露（寒さ・濃霧・濁り、0〜）と、削れの溜まり（溜まると曝露の失敗になる） */
  public exposureLevel = 0;
  public exposureStrain = 0;
  /** 足元の気候と、空間の出来事の記憶・対策（engine/space） */
  public spatial: AgentSpatial = createAgentSpatial();
  public x: number;
  public y: number;
  /** 通れない地形を伝って歩いている間の覚え（space/Barriers。伝っていなければ null） */
  public detour: import('../engine/space/Barriers').Detour | null = null;
  /** 直前の伝い歩きが輪になった手（1 右手・−1 左手・0 覚えなし）。輪にならずに伝い終えるか、行き先に着けば忘れる（space/Barriers） */
  public loopHand: 1 | 0 | -1 = 0;
  /** この移動の間に伝うのをやめた升（輪に気づいた・行き先に近づいた。次は選ばない。着くか行き先が変われば忘れる。space/Barriers） */
  public loopExits: import('../engine/space/Barriers').LoopExits = { cells: [], tx: 0, ty: 0 };
  /** 本人の記憶：伝い歩きで輪を回りきり、着けないと知った行き先と、知った拍（古い順。どこかの行き先に着いて移動が終われば忘れる。engine/NoWay） */
  public noWay: { x: number; y: number; t: number }[] = [];
  public vx = 0;
  public vy = 0;
  public homeX: number;
  public homeY: number;


  public scaleCharge: number;
  public formerHuman = false;
  public rebellion: number;
  public attackCooldown = 0;
  public speedFactor: number;
  public scaleFactor = 1.0;
  public transgressionCount = 0;
  public curiosity: number;
  public conformity: number;
  public isRebel = false;

  public generation: number;
  public heritage: number;
  public humanAutonomy: number;
  public w: CognitionVector;

  public age = 0;
  public maxAge: number;
  public role: string;
  /** 人間の職業（v3_5.md 第3節）。海・山の民・不死・偉人は null */
  public job: JobId | null = null;
  /** 生活スタイルの効果を最後に受けた生活日（v3_5.md 5.3） */
  public lifestyleDays: Partial<Record<LifestyleActivity, number>> = {};
  /** 破局の恨みが残っている期限（このティックまで決闘に応じる） */
  public grudgeUntil = -1;

  /** 恨みを抱える（同調性の低い者ほど長く引きずる） */
  public holdGrudge(tick: number): void {
    this.grudgeUntil = tick + Math.round(GRUDGE_BASE_TICKS * (1.5 - this.conformity));
  }
  public energy: number;
  public noise: number;
  public wealth: number;
  /** 1生活日の帳簿：日の初めの塩貨・その日に使った額・稼ぎにも支出にも数えない目減り（溶解・仕送り） */
  public dayWealthStart = 0;
  public daySpend = 0;
  public dayExemptLoss = 0;
  public hasGloves: boolean;
  /** 濁りと霧の毒を防ぐ防護具（毒の溜まりが PROTECTIVE_GEAR_FACTOR 倍になる） */
  public hasGear = false;
  /** 仕事の道具（市場で買うか自作する。壊れることがある） */
  public hasTool = false;
  /** 道具のマテリアルの疲労（使うほど溜まり、限界で使えなくなる）と、出ている兆しの段（space/Fatigue） */
  public toolFatigue = 0;
  public toolSign: 0 | 1 | 2 | 3 = 0;
  /** 身を守る武具（市場で買う。壊れることがある） */
  public hasWeapon = false;
  /** 採取・狩りで得た素材（マテリアルごとの体積 L。素材採取定義 docs/harvest-definition-spec-2026-12-13.md） */
  public pouch: Partial<Record<MaterialId, number>> = {};
  /** 作って手元に置いている品（防具・靴・防寒具・装飾具の数。現物で売る） */
  public crafted: Partial<Record<CraftKind, number>> = {};
  /** 身に着けている防具・靴・防寒具と、持っている装飾具の数 */
  public hasArmor = false;
  public hasShoes = false;
  public hasColdwear = false;
  public ornaments = 0;
  /** 今取り組んでいる課題（ミッション）。MissionSystem が1生活日ごとに見直す */
  public mission: Mission | null = null;
  /** 最近の課題の破綻率（0〜1、移動平均）。反抗思想を育てる */
  public missionFailRate = 0;
  /** 知っている情報（話題ごとに最新1件。InformationPropagation） */
  public knownMemories: Partial<Record<InfoTopic, KnownMemory>> = {};
  /**
   * 同じ話題で食い違う、もう一つの説（脅威・鉱脈・作り方だけ。話題ごとに最大2説＝knownMemories と合わせて2件）。
   * knownMemories が「今信じている説」（確信の高い方）。SpeakerTrust
   */
  public altMemories: Partial<Record<InfoTopic, KnownMemory>> = {};
  /** 制度の担い手についての予期（最大12件。InstitutionExpectation） */
  public expectations: InstitutionExpectation[] = [];
  /** 出来事の記憶（大きな出来事は長期、小さな出来事は短期。Renown） */
  public eventMemories: EventMemory[] = [];
  /**
   * 目的の大きさ（1〜5）。大きな出来事を長期記憶に多く持ち、発見を重ねた人ほど大きな範囲の課題を自分の目的にする
   * （性質定義 10-1-3。Renown の見直しで決まる）
   */
  public ambition = 1;
  /** 最後に人に語られる行いをしたティック（偉人の物語が本人を追い越すと、期待が不満になる） */
  public lastDeedTick = -9999;
  /**
   * 不満（0〜100）。期限内に解決しなかった課題、認識できる範囲の貧富の差などから溜まり、W を動かす（性質定義 3）
   */
  public grievance = 0;
  /** 熱量（0〜1）。組織の結成・加入で付与され、信念型ミッションの成否で増減する（性質定義 6-2） */
  public zeal = 0;
  /** これまでに取引した相手（外から広がりを数えるだけ。TradeTrace） */
  public tradedWith = new Set<number>();
  /** 技能（習熟・使った数・稼ぎ）と、いま呼ばれている名の技能（engine/Skills） */
  public skills: SkillSet = {};
  public label: SkillId | null = null;

  /** 没入・習熟（0〜1）：昼の仕事の技能の習熟。職に就いていなければ、身についた技能のいちばん高い習熟（性質定義 10-1-1） */
  public get mastery(): number {
    if (this.job !== null) return this.skills[this.job]?.level ?? 0;
    let best = 0;
    for (const id in this.skills) best = Math.max(best, this.skills[id as SkillId]!.level);
    return best;
  }

  public set mastery(level: number) {
    if (this.job === null) return;
    (this.skills[this.job] ??= { level: 0, uses: 0, earned: 0, recentUse: 0, recentEarn: 0 }).level = level;
  }
  /**
   * 知性（0〜1。身体の値として保存する1つ。docs/learning-cycle-spec-2026-12-10.md 2章）。
   * 問題解決の試行・教える行為・発見で伸び、年齢で頭打ちになる。生まれつきの値は異性の親から弱く受け継ぐ（IntellectEndowment）。
   * w2（言語・枠組み）は傾向、知性は身体の側の能力で、混同しない。実効値は effectiveIntellect
   */
  public intellect: number;
  /** 生まれつきの知性（年齢の頭打ちはこれを下回らない。異性の子へ弱く受け継がれる） */
  public innateIntellect: number;
  /** 母・父の id（いなければ −1。系譜の観測用） */
  public motherId: number;
  public fatherId: number;
  /** 学習の器（問題の記憶・仮説・利用者評価・概念への評価。3種族とも持つ。LearningCycle） */
  public learning: AgentLearning | null = null;
  /** 欲求の器（充足・目的・蓄財の目標。3種族の大人が持つ。Desires） */
  public desire: AgentDesire | null = null;
  /** 持っている物（WorldObjects の id）。物の物語は持ち主に情報の大きさを貸す */
  public heldObjectId: number | null = null;
  /** まだ誰にも語られていない発見の量（越境の蓄積の増分）。見直しで出来事として語られる */
  public unspokenDiscovery = 0;
  /** これまでに達した越境の蓄積の最高値 */
  public discoveryPeak = -1;
  /** 知ったことを記録に残したい衝動（w2 の高い人間が溜める。RecordedMedia） */
  public recordUrge = 0;
  /** 住んでいる領域（集落・街）の id。領域の見直し（TerritorySystem）で決まる */
  public territoryId: number | null = null;
  /** 属している組織の id（OrganizationSystem） */
  public orgId: number | null = null;
  /** 引き受けている務め（依頼・隊商・市・祭り・民兵。SocietySystem） */
  public task: SocialTask | null = null;
  /** 信念の特異点の重力場で溜まる改宗の圧（1で改宗する。BeliefSystem） */
  public creedPressure = 0;
  /** 信念型ミッション（BeliefMissions）と、次の課題までの溜まり */
  public beliefMission: BeliefMission | null = null;
  public zealCharge = 0;
  /** 脅威に襲われて負った傷の困りごと（MissionSystem.reviewAttacked。襲われていない・癒えた人はキーを持たない） */
  declare public attacked?: import('../engine/MissionSystem').AttackTrouble;
  /** 介入者だけ：画面で選んだ、声に出す言葉（選んでいなければキーを持たず、母語で話す。LanguageTypes.voiceLang） */
  declare public playerLang?: LangId;
  /** 最後に自然の脅威から傷を受けたティック */
  public lastThreatHitTick = -9999;
  /** 最後に紛争・脅威で傷を負ったティック（医療の「傷」の判定。Medicine） */
  public lastWoundTick = -9999;
  /** 死因が先に決まっている時（出産・新生児の脆弱期）の死因（Medicine.classifyDeath） */
  public deathCause: 'childbirth' | 'newborn' | null = null;
  /** 最後に傷を負わせた脅威の id（野の捕食者なら、その個体の履歴に倒した人として数える） */
  public lastThreatHitBy: number | null = null;
  public saltLevel = 0;
  /** 海の民：浅瀬の鉱脈がいっぱいで潮珀を吐き出せなかった最後のティック（排出の滞り。NativeProblems） */
  public shedBlockedTick = -9999;
  /** 海の民の本人の記憶：この越境の間に、吐こうとして結節がいっぱいで吐けなかった浅瀬の場所（PlaceCapacity.capacityPlaceOf）。吐けた場所は消し、次の越境に出る時に忘れる（BandStages.shedAmber） */
  public fullShallows: number[] = [];
  public etherealness = 0;
  public isMute = false;

  public partnerId: number | null = null;
  /**
   * 伴侶形成の蓄積（相手ごと、最大4人。docs/human-emergence-causal-repair-spec-2026-12-14.md 第1段階。MateBonds）。
   * x・y・seen は、その相手を最後に実際に見た（deedSee 以内にいた）場所とティック（見た記録がなければ seen＝-1）。注意（Attention）の基準になる。
   * offer は、本人の側の蓄積が閾値に達して「結びたい」と申し出たティック（申し出ていなければなし。MateConsent）。
   * offerSeen は、本人がその相手の申し出の表れを知覚して覚えた最後のティック（知覚していなければなし。MateConsent.expressOffer）。
   * missed は、本人が最後に見た場所に着いて、その相手を知覚できなかったティック（なければ未到着）。ある間はその場所へ向かわず、相手をまた実際に見たら消える（Attention.excursionDestination／MateBonds.markSeen）。記憶（蓄積・場所）は消さない
   */
  public bondWith: { id: number; v: number; t: number; x: number; y: number; seen: number; offer?: number; offerSeen?: number; missed?: number }[] = [];
  /** 伴侶との摩擦の蓄積（W4 の差と斥力で溜まり、W4 の絶対値と引力で抜ける。MateBonds） */
  public partnerStrain = 0;
  /** 職の需要の記憶（受けた依頼・見た不足。最大8件。JobDemand） */
  public demandNotes: import('../engine/JobDemand').DemandNote[] = [];
  /** 仕事で足りない原料（一度に一つ。Carrying の買い付けが満たす。docs/human-emergence-stage1-fix-spec-2026-12-14.md） */
  public supplyWant: { kind: import('./CommerceTypes').RawKind; qty: number; since: number; retry?: number } | null = null;
  /** 原料が足りずに止まった仕事を、次に試すティック（同じ不足のまま毎回試さない） */
  public workWaitUntil = -1;
  /**
   * 仕事場に着いて働いた最後のティックと、まだ仕上げていない働いたティック数（HumanBehavior.markWork）。
   * workedTicks は本人が一巡り分働いて仕上げた時に、その分だけ減る（WorkSettlement。世界の一斉リセットはない）。workedJob はその働いた職
   */
  public atWorkTick = -9999;
  public workedTicks = 0;
  public workedJob: JobId | null = null;
  /** 野の仕事（漁・畑・養殖・牧畜・伐採）で、本人が実際に働いて獲れた場所の覚え。獲れなかった巡りの後は忘れる（WorkSettlement） */
  public workSpot: { job: JobId; x: number; y: number } | null = null;
  /** 原料を買えた相手の覚え（最大6件）：相手・品・会った場所・時刻 */
  public suppliers: { id: number; kind: import('./CommerceTypes').RawKind; x: number; y: number; t: number }[] = [];
  /** 仕事の一巡り：今まさに働いている巡り（始め・場所・働いた時間・作った量。WorkRounds） */
  public workRound: import('../engine/WorkRounds').OpenRound | null = null;
  /** 作り終えて、まだ結末（売る・交換・自分で使う・渡す・売れ残り・失う）の出ていない一巡りの品（最大6件。WorkRounds） */
  public workLots: import('../engine/WorkRounds').WorkLot[] = [];
  /** 原料の売り先の覚え（最大4件）：品・相手・場所・時刻。売れた・使う人を見た時に書く（WorkRounds） */
  public rawOutlets: { kind: import('./CommerceTypes').RawKind; id: number; x: number; y: number; t: number }[] = [];
  /** 本人の作った・売った品の履歴（品×働き方ごとに1件。作り終えた時・売れた時に書く。減衰しない。OwnGoods） */
  public ownGoods: import('../engine/OwnGoods').OwnGood[] = [];
  /** 親から子への手渡しの記録（渡した親・受けた子の両方に1件。いつ・誰から誰へ・何を・どれだけ。ParentHandOff） */
  public handOffs: import('../engine/ParentHandOff').HandOffRecord[] = [];
  /** 飢えで体が削られている間に、助けを求める声をもう上げたか（未成年の子の声。食料値が飢えの線へ戻れば下ろす。ChildVoice） */
  public hungerVoiced = false;
  /** 自給の道中（職とは別の、本人と家族の食料を得る営み。SelfProvision） */
  public provision: import('../engine/SelfProvision').ProvisionTrip | null = null;
  /** 余った食料を拠点へ運んでいる荷と、自分が置いた蓄えの覚え（PlaceStoring） */
  public storeHaul: import('../engine/PlaceStoring').StoreHaul | null = null;
  public storeNote: import('../engine/PlaceStoring').StoreNote | null = null;
  /** 食料を得られる場所の覚え（最大4件）：自分で採れた・見た・家族から聞いた（SelfProvision） */
  public foodSpots: import('../engine/SelfProvision').FoodSpot[] = [];
  /** 自分の不足（自分が欲しい物。他人へ売れる需要には数えない。品ごとに1件。JobDemand） */
  public ownWants: { kind: import('./CommerceTypes').TradeKind; short: number; x: number; y: number; t: number; n: number }[] = [];
  public gestationTimer = 0;
  public cooldown = 0;
  public intent = '環境適応中';
  public lastZone: ZoneType;

  public cycleState: AgentCycleState = 'home';
  public lastCyclePhase: 'low_tide' | 'high_tide' | null = null;
  public strandedCycles = 0;
  /**
   * 山の民の成り立ち（性質定義 9-2）。潮間帯で霧と潮珀から原型が生まれ（prototype）、人型を成し（humanoid）、
   * 潮珀と触れ合って意識を持ち（conscious）、山を登って山の民になる（climbed）。初めからいる山の民と、ほかの種族は climbed
   */
  public genesis: 'prototype' | 'humanoid' | 'conscious' | 'climbed' = 'climbed';
  /** 原型からの時間・潮珀に触れて満ちていく意識（0〜1） */
  public genesisTimer = 0;
  public awareness = 0;
  /**
   * 意識の主（性質定義 9-2）：意識が満ちたティックに触れていた海の民（id）か潮珀の結節（場所）。
   * 意識を得たばかりの山の民は、この主（場所）のそばに佇む。主の居場所は最後に見た場所（awareX/Y・awareSeen）として持ち、
   * 見える範囲（deedSee）で実際に見えた時だけ更新する。伴侶ができた後は、伴侶の最後に見た場所（mateX/Y）を同じように持つ
   */
  public awareOf: { kind: 'abyssal'; id: number } | { kind: 'node' } | null = null;
  public awareX = 0;
  public awareY = 0;
  public awareSeen = -1;
  /**
   * 人型の山の民が、実際に知覚した海の民を最後に見た場所とティック（-1＝持っていない）。知覚できる相手がいない時だけ、ここへ向かう。
   * 着いても誰も知覚できなければ忘れる（HumanoidSense）
   */
  public seekX = 0;
  public seekY = 0;
  public seekSeen = -1;
  public mateX = 0;
  public mateY = 0;
  public mateSeen = -1;
  /**
   * 結ばれた異種の組の戻る場所：伴侶が成り立った時に本人が実際にいた場所。拠点が整った後はその拠点（Family.ensureBase）。
   * 伴侶のいる海の民が食べに海へ出ている間の記録（forage）：出た・食べられる深さに着いた・腹が戻ったティック
   */
  public bondX = 0;
  public bondY = 0;
  public bondSet = false;
  /** 拠点づくりの記憶（BaseBuilding）。異種の組：決めた建築地と往復の進み。同種の組：建てる本人だけが、歩いて向かう建築地を持つ（kin） */
  public basePlan: BasePlan | null = null;
  public forage: { start: number; reached: number; fed: number; ate: number; energyLine: boolean; /** 持ち帰る食料を採り終えたか（PlaceStoring。1往復に1度） */ hauled?: boolean } | null = null;
  /**
   * 伴侶のいない海の民が、越境先から故郷の海の食料帯へ帰ろうとしている間の記録（homeward）。
   * 行動は「帰ろうとしているか」だけを見る。届いたか・潮が満ちるまでに届かなかったか（残留）は結果として記録する
   */
  public homeward: { start: number; reason: string; reached: number; ate: number; stranded: number; gateOk: boolean; energyLine: boolean; /** 測定のみ：帰還を始めた時の区分（retClassOf） */ startCls: string } | null = null;
  /**
   * 山の民が潮の満ちで故郷の稜線へ歩いて帰り始めたティック（帰っていなければ -1）。届いたかは本人が実際に稜線の帯に入ったかで決まり、
   * 次の潮の変わり目までに届かなければ残留と記録する（2026-12-20 その12 A-個体 6。旧判定 canReturnHome の置き換え）
   */
  public ridgeReturnStart = -1;
  /** 鈴守りに導かれて、霧の線の下の場所へ自分で歩いている間の行き先（導かれていなければ null。2026-12-20 その12 A-個体 10） */
  public guidedTo: { x: number; y: number; by: number } | null = null;
  /** 最後に越境に出たティック（測定：出発直後の反転） */
  public excursionStart = -1;
  /** 越境の衝動（潮の変わり目ごとに溜まり、1 で越境に出る） */
  public excursionUrge = 0;
  /** 工房での量産の進み（1 で量産品が1つできる） */
  public craftProgress = 0;
  /** 食料を納める仕事の進み（1 で漁・収穫・乳搾り・交易の1回分を倉庫へ納める） */
  public supplyProgress = 0;

  constructor(
    id: number,
    species: Species,
    x: number,
    y: number,
    state: SimulationWorldState,
    rng: SeededRandom,
    parentA: WorldAgent | null = null,
    parentB: WorldAgent | null = null
  ) {
    this.id = id;
    this.species = species;
    // 仕事の周期の始まりを人ごとにずらす（全員が同じ瞬間に納品しない）
    this.supplyProgress = (id * 0.6180339887) % 1;
    this.x = clampWorld(x, 0.05);
    this.y = clampWorld(y, 0.05);
    // 人の住まいは平野〜坩堝の地形の段（0.34〜0.6）の内（四方で最も近い所へ寄せる）
    let home = nearestInLevels(this.x, this.y, 0.34, 0.6);
    // 海・山の民の住まいは、生理の故郷の帯（山の民は稜線、海の民は深み）。帯の高さは種族の生理と地形（NATIVE_HOME_Y。
    // 帰還の旧判定 canReturnHome の故郷の高さと同じ値）。id で個体ごとにずらす式は使わない（2026-12-20 その12 A-個体 2）
    if (species !== 'human') home = nearestAtLevel(this.x, this.y, NATIVE_HOME_LEVEL[species]);
    this.homeX = home.x;
    this.homeY = home.y;

    this.scaleCharge = rng.range(0, 14);
    this.speedFactor = rng.range(0.8, 1.25);
    this.curiosity = rng.range(0.45, 1.0);
    this.conformity = rng.range(0.40, 0.95);
    this.rebellion = rng.range(0, 22);
    this.sex = rng.next() < FEMALE_BIRTH_RATIO ? 'female' : 'male';
    this.motherId = parentA?.sex === 'female' ? parentA.id : parentB?.sex === 'female' ? parentB.id : -1;
    this.priceSeen = createPriceMemory(parentA?.sex === 'female' ? parentA.priceSeen : parentB?.priceSeen);
    this.fatherId = parentA?.sex === 'male' ? parentA.id : parentB?.sex === 'male' ? parentB.id : -1;
    // 生まれつきの知性：大多数は低く稀に外れ値。異性の親からだけ弱く寄せる（IntellectEndowment。シード乱数の流れは消費しない）
    const oppositeParent = oppositeSexParent(this.sex, parentA, parentB);
    this.innateIntellect = innateIntellect(state.worldSeed, id, oppositeParent, species);
    // 身体：種族の中心 × 個体のずれ × 性差（SpeciesEndowment。乱数の流れは消費しない）
    this.body = drawBody(state.worldSeed, id, species, this.sex);
    this.intellect = this.innateIntellect;

    if (parentA && parentB) {
      this.generation = Math.max(parentA.generation, parentB.generation) + 1;
      this.heritage = clamp(
        (parentA.heritage + parentB.heritage) / 2 + rng.range(-0.24, 0.24),
        -1,
        1
      );
      const parentAutonomy = ((parentA.humanAutonomy || 0) + (parentB.humanAutonomy || 0)) / 2;
      this.humanAutonomy = clamp(parentAutonomy + 0.38 + rng.range(0.05, 0.22), 0.25, 1.0);

      const retainBias = 1.0 - this.humanAutonomy * 0.72;
      const w0 = clamp(((parentA.w[0] + parentB.w[0]) / 2) * retainBias + rng.range(-0.18, 0.18), -1, 1);
      const w1 = clamp(((parentA.w[1] + parentB.w[1]) / 2) * retainBias + rng.range(-0.18, 0.18), -1, 1);
      const w2 = clamp(((parentA.w[2] + parentB.w[2]) / 2) * retainBias + rng.range(-0.18, 0.18), -1, 1);

      // 不変条件1: w4（時間執着）は遺伝しない。子は生まれた時に w4 を親・種族・世界から受け取らず、中立 0 で生まれる
      // （0 は以前の式で「知覚した人がいなかった」時の値と同じ既存の持ち方）。w4 はその後、本人がそばで知覚した人の言動・会話と
      // 本人の暮らしの経験（既存の W の経路）で動いて形づくられる（engine/Upbringing。2026-12-20 設計判断項目8）。
      // 生まれた場所で知覚した人の今の w をその場で平均して読む式は外した。子は母と同じ場所の空気（霧）の中で生まれる
      const mother0 = parentA?.sex === 'female' ? parentA : parentB?.sex === 'female' ? parentB : null;
      if (mother0) this.spatial.mist = mother0.spatial.mist;
      const w3 = 0;
      this.w = [w0, w1, w2, w3];

      this.scaleCharge = 24 + this.humanAutonomy * 25;
    } else {
      this.generation = 0;
      if (species === 'highlander') {
        this.heritage = -1.0;
        this.humanAutonomy = 0.0;
        this.w = [
          rng.range(0.45, 0.90),
          rng.range(-0.90, -0.45),
          rng.range(-0.90, -0.45),
          rng.range(0.10, 0.45),
        ];
      } else if (species === 'abyssal') {
        this.heritage = 1.0;
        this.humanAutonomy = 0.0;
        this.w = [
          rng.range(-0.60, -0.15),
          rng.range(0.45, 0.90),
          rng.range(0.50, 0.90),
          rng.range(0.25, 0.70),
        ];
      } else {
        this.heritage = 0.0;
        this.humanAutonomy = 1.0;
        this.w = [
          rng.range(-0.2, 0.2),
          rng.range(-0.2, 0.2),
          rng.range(-0.2, 0.2),
          rng.range(0.25, 0.50),
        ];
      }
    }

    // W の個体のずれ（種族の分布の中で個体ごとにずれる。人間がいちばん大きく揺れる。SpeciesEndowment）。
    // 出生した子の w4 には掛けない（ずれの幅は種族の値なので、w4 を種族から受け取らない。2026-12-20 設計判断項目8）
    const dev = wDeviation(state.worldSeed, id, species);
    const born = parentA !== null && parentB !== null;
    this.w = this.w.map((v, i) => (born && i === 3 ? v : clamp(v + dev[i], -1, 1))) as WorldAgent['w'];
    noteEndowment(state.speciesTraits, this);

    if (species === 'highlander') {
      this.maxAge = lifespanOf('highlander', rng.range(420, 560), 490);
      this.role = '山の流動氏族';
    } else if (species === 'abyssal') {
      this.maxAge = lifespanOf('abyssal', rng.range(450, 600), 525);
      this.role = '深海結晶民';
    } else {
      this.maxAge = lifespanOf('human', rng.range(280, 400), 340);
      // 職業は次の職業見直し（JobAssignment.reviewJobs）で W と都市の需要から決まる
      this.role = '見習い';
    }

    if (species === 'human') recordIntellectBirth(state.learning.stats.intellectBirths, this, oppositeParent !== null);
    // 母語：出生した人間の子は、生まれた時に母語を持たない（親の言葉の複製・血統・生まれた場所の言葉からは決めない）。
    // 出生後に本人が聞いて覚えた言葉（会話を聞く・その日に一緒にいた身内の言葉。既存の Languages の学び）のうち、
    // 大人の線で習熟のいちばん高い言葉が母語になる（engine/Upbringing。2026-12-20 設計判断項目8・判断1 案1）。
    // 生まれずに現れた人間（第一世代）は、これまでどおり血統と現れた場所で知覚した人の言葉から決まる（LanguageTypes.motherTongue）
    if (species === 'human' && parentA && parentB) {
      this.tongueSettled = false;
      this.upbringing = createUpbringing(state.tick, LANG_COUNT);
      bumpCount(state, '8 出生:w4は中立0・母語は未定着で生まれた（人間の子）');
    } else if (species === 'human') {
      const r = metersToNorm(state.scale, 1000);
      let sum = 0;
      let n = 0;
      let unheard = 0;
      for (const o of state.agents) {
        if (Math.abs(o.x - this.x) > r || Math.abs(o.y - this.y) > r || Math.hypot(o.x - this.x, o.y - this.y) > r) continue;
        if (!perceivesPerson(state, this, o)) {
          unheard++;
          continue;
        }
        // 2026-12-20 判断2：習熟のある言葉が1つもない未定着の子は話さないので、その場で話されている言葉に数えない
        if (speaksNoWords(o)) continue;
        sum += langPos(langOf(o));
        n++;
      }
      bumpCount(state, n > 0 ? '情報8 母語:生まれた場所で知覚した人の言葉から' : '情報8 母語:知覚した人がいなかった（親・血統だけ）');
      if (unheard > 0) bumpCount(state, '情報8 母語:1kmの内にいたが知覚していない人（数えない。人数）', unheard);
      this.tongue = motherTongue(this.heritage, n > 0 ? sum / n : 0, null, null);
      state.languages.births[this.tongue]++;
    } else {
      this.tongue = nativeLangOf(species);
    }

    this.energy = rng.range(75, 98);
    this.noise = rng.range(5, 22);
    // 無からの塩貨発行は行わない。生まれた時に親の塩貨・手袋が自動で子へ移る経路は置かない（2026-12-20 その12 A-個体 3）。
    // 子は塩貨0・素手で生まれ、食べ物は親が既存の行為（家族の食事の手渡し）で与え、手袋は自分で手に入れる（MissionSystem）
    this.wealth = 0;
    this.dayWealthStart = 0;
    this.hasGloves = false;
    if (species === 'human' && parentA && parentB) bumpCount(state, '3 出生:親の塩貨・手袋が自動で移らずに生まれた（人間の子）');
    this.lastZone = this.getZone();
  }

  /** 出自表示ラベルを返す */
  public getOriginLabel(): string {
    const rebelTag = this.isRebel ? '・反抗異端' : '';
    if (this.species === 'highlander') return `山民${rebelTag}`;
    if (this.species === 'abyssal') return `海民${rebelTag}`;
    if (this.humanAutonomy >= 0.72) return `独自人間(Gen${this.generation})${rebelTag}`;
    if (this.heritage < -0.25) return `山寄り混血(Gen${this.generation})`;
    if (this.heritage > 0.25) return `海寄り混血(Gen${this.generation})`;
    return `均衡混血(Gen${this.generation})`;
  }

  /** 今いる場所の領域（地形から引いた帯域 Geography.bandAt の属する領域。汽水の帯域は潮間帯） */
  public getZone(): ZoneType {
    const z = bandZone(bandAt(this.x, this.y));
    return z === 'kisui' ? 'tidal' : z;
  }

  /** 時間執着 w4 に応じた対人斥力係数を返す */
  public getRepulsion(): number {
    return clamp(1.0 - 0.65 * this.w[3], 0.25, 1.85);
  }

  /**
   * 生存力：戦乱・飢えの消耗に耐える力を思考偏差 W から求める（1 が標準、0.45〜1.9）。
   *  - w1（過程・終焉）：終わりと向き合い、過程を引き受ける者ほど修羅場で崩れない
   *  - w4（時間執着）：過去と未来に執着する者ほど生にしがみつく
   *  - w2（言語・枠組み）：言葉と枠組みに頼る者ほど、言葉の通じない前線で消耗する
   * 消耗はこの値で割って受けるため、同じ前線でも生き延びる者と倒れる者の差（偏差）が生まれる。
   */
  public get survivalPower(): number {
    return clamp(1 + 0.6 * this.w[0] + 0.4 * this.w[3] - 0.2 * this.w[1], 0.45, 1.9);
  }

  /**
   * 年齢による働ける力（0〜1）。寿命に対する年齢の割合で決まる。
   *  - 寿命の8%まで：幼子で働けない（0）
   *  - 8〜20%：見習いとして少しずつ一人前になる（0.3 → 1）
   *  - 20〜70%：働き盛り（1）
   *  - 70%以降：老いとともに衰える（1 → 0.4）
   * 生産量・加工量・サービスの量はこの値で重み付けした「労働力」から決まる。
   */
  public get workCapacity(): number {
    // 崩れた穴に閉じ込められている間は働けない（engine/space/CaveIns）
    if (this.spatial.trapped) return 0;
    return this.ageWorkCapacity;
  }

  /** 年齢だけで決まる働ける力（閉じ込めを見ない。workCapacity の年齢の線そのもの） */
  public get ageWorkCapacity(): number {
    const r = this.age / Math.max(1, this.maxAge);
    if (r < WORK_CAPACITY_START_RATIO) return 0;
    if (r < 0.2) return 0.3 + 0.7 * ((r - WORK_CAPACITY_START_RATIO) / 0.12);
    if (r < 0.7) return 1;
    return Math.max(0.4, 1 - 0.6 * ((r - 0.7) / 0.3));
  }

  /** 独り立ち前で、年齢だけの理由でまだ働けない（寿命の8%まで）。閉じ込めによる働けなさとは分ける。職の入口・出口が読む */
  public get tooYoungToWork(): boolean {
    return !this.independent && this.ageWorkCapacity <= 0;
  }

  /** 成人の線（本人の種族の AGE_LINES.adult。寿命に対する割合）に達しているか */
  public get isAdultAge(): boolean {
    return this.age / Math.max(1, this.maxAge) >= AGE_LINES[this.species].adult;
  }

  /**
   * 子を持てる年齢か。寿命に対する年齢の割合で、本人の種族の窓の始まり（fertileStart）から、性別ごとの終わりの線の手前まで
   * （AGE_LINES。始まりは山の民・人間が成人の線と同じ 20%、海の民は 8%。終わりは女性は 60%、男性は 80%）。
   */
  public get isFertile(): boolean {
    const r = this.age / Math.max(1, this.maxAge);
    const lines = AGE_LINES[this.species];
    return r >= lines.fertileStart && r < (this.sex === 'female' ? lines.femaleFertileEnd : lines.maleFertileEnd);
  }

  /** 相手と子を持てる組み合わせか（異性で、互いに子を持てる年齢） */
  public canConceiveWith(other: WorldAgent): boolean {
    return this.sex !== other.sex && this.isFertile && other.isFertile;
  }

  /**
   * 実効の知性：思考の濁り（noise）と、塩化・霧化（濃い潮珀・濃霧との接触）だけで落ちる。飢えでは下がらない
   */
  public get effectiveIntellect(): number {
    const clear = 1 - clamp(this.noise, 0, 100) / 200;
    const toxin = 1 - Math.max(clamp(this.saltLevel, 0, 100), clamp(this.etherealness, 0, 100)) / 200;
    return clamp(this.intellect * clear * toxin, 0, 1);
  }

  /** 塩貨で支払う（持っている分まで）。払えた額を返し、その日の支出に数える */
  public spend(amount: number): number {
    const paid = Math.max(0, Math.min(this.wealth, amount));
    this.wealth -= paid;
    this.daySpend += paid;
    return paid;
  }

  /** 生存力で割り引いた消耗を体力から差し引く */
  public sufferAttrition(amount: number): void {
    this.energy -= amount / this.survivalPower;
  }

  /**
   * 闘う力：生存力に、豊かな時代に男性が蓄えた滋養（vigor 0〜1）と武具の有無を上乗せした値。
   * 前線・決闘・暴動など紛争の消耗はこの値で割って受ける（飢えには効かない）。
   */
  public get combatPower(): number {
    return this.survivalPower * SPECIES_MIGHT[this.species] * (1 + VIGOR_COMBAT_BONUS * this.vigor) * (this.hasWeapon ? WEAPON_COMBAT_BONUS : 1);
  }

  /** 闘う力で割り引いた紛争の消耗を体力から差し引く */
  public sufferCombatAttrition(amount: number): void {
    this.energy -= amount / this.combatPower;
    this.lastWoundTick = WorldAgent.currentTick;
  }

  /** 食料難のときに優先して配給を受ける側か（女性と、一人前になる前の子ども） */
  public get isRationPriority(): boolean {
    return this.sex === 'female' || !this.isAdultAge;
  }

  /**
   * 越境の蓄積（発見の数）。境界を越えるたびに新しい場所・人・在り方に触れた経験が溜まり、活動を止めれば
   * 記憶とともに薄れていく（性質定義 10-1-2・10-1-3）
   */
  public get effCharge(): number {
    return this.scaleCharge;
  }

  /** キャンバス描画用の色を返す */
  public getColor(): string {
    if (this.species === 'highlander') return this.isRebel ? '#a7f3d0' : '#6ee7b7';
    if (this.species === 'abyssal') return this.isRebel ? '#67e8f9' : '#22d3ee';
    if (this.job === 'bell_warden' || this.job === 'salt_scraper') return '#fb7185';
    if (this.isMute) return '#cbd5e1';
    if (this.humanAutonomy < 0.72) {
      if (this.heritage < -0.25) return '#bef264';
      if (this.heritage > 0.25) return '#5eead4';
    }
    return '#fbbf24';
  }

  /** 越境・特異点チャージを加算し波紋を生成する */
  public gainTransgression(amount: number, state: SimulationWorldState): void {
    this.scaleCharge = clamp(this.scaleCharge + amount, 0, 100);
    // 発見とは、自分がまだ踏み込んだことのない深さまで境を越えたこと（同じ境を往復するだけでは発見にならない）
    if (this.discoveryPeak < 0) this.discoveryPeak = this.scaleCharge - amount;
    if (this.scaleCharge > this.discoveryPeak) {
      this.unspokenDiscovery += this.scaleCharge - this.discoveryPeak;
      this.discoveryPeak = this.scaleCharge;
    }
    this.scaleFactor = 1.0 + (this.scaleCharge / 100) * 3.5;

    if (amount >= 6 && state.ripples.length < 20) {
      state.ripples.push({
        x: this.x,
        y: this.y,
        r: 0.01,
        maxR: Math.max(0.02, 0.05 * this.scaleFactor),
        alpha: 0.5,
        color: this.getColor(),
      });
    }
  }

  /** 種族文化への反抗（異端化）を発火する */
  public triggerRebellion(state: SimulationWorldState): void {
    if (this.isRebel) return;
    this.isRebel = true;
    this.gainTransgression(26, state);
    if (this.species === 'highlander') {
      this.w[1] = clamp(this.w[1] + 0.65, -1, 1);
      this.w[2] = clamp(this.w[2] + 0.65, -1, 1);
      this.cycleState = 'stranded';
      appendWorldLog(
        state,
        `🔥【山民の文化反抗】ハイランダー#${this.id}が無所有の戒律に反抗し、タイダルゾーンへ降りました！`,
        'text-purple-300'
      );
    } else if (this.species === 'abyssal') {
      this.w[1] = clamp(this.w[1] - 0.75, -1, 1);
      this.w[0] = clamp(this.w[0] + 0.70, -1, 1);
      this.cycleState = 'stranded';
      appendWorldLog(
        state,
        `🔥【海民の文化反抗】アビサル#${this.id}が大結晶の同調圧力に反抗し、陸上へ脱走しました！`,
        'text-purple-300'
      );
    } else {
      if (this.w[2] > 0) this.w[2] = 0.85;
      else this.w[1] = -0.85;
    }
  }

  /** 次の拍までの歩み（拍ごとの判断が置き、毎 Tick の移動が読む。AgentMotion） */
  public motion: AgentMotion | null = null;
  /** 新生児の脆弱期（28日）の終わりの判定を済ませたか（Medicine.checkNewborns） */
  public newbornChecked = false;

  /** 1拍分の判断と相互作用を行う（移動と身体の連続の率は AgentMotion が毎 Tick 進める） */
  public step(env: EnvClocks, state: SimulationWorldState, rng: SeededRandom): void {
    const target = decideAgentTarget(this, env, state, rng);
    applyAgentInteractionsAndMovement(this, target, env, state, rng);
  }
}

/** 寿命（拍）：変換前の幅から引いた値 drawn を、その幅の平均 mean との比のまま新しい平均年数へ移す（相対の幅を保つ） */
export function lifespanOf(species: Species, drawn: number, mean: number): number {
  return Math.floor(yearsToBeats((drawn / mean) * LIFESPAN_YEARS[species]));
}

/** 話す言葉（人間は母語、海・山の民は種族の言語） */
export function langOf(a: { species: Species; tongue: LangId; tongueSettled?: boolean; langSkill?: number[]; langHeard?: number[] }): LangId {
  return spokenLang(a);
}
