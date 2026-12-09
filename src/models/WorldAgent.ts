/**
 * 個体エンティティモデル WorldAgent（DATA_FLOW.md 準拠）
 * 属性初期化・非遺伝w4計算・文化反抗・偉人昇格を担当する。
 */

import type { SocialTask } from './SocietyTypes';
import type { LifestyleActivity } from './LifestyleFeedback';
import type { Mission } from '../engine/MissionSystem';
import type { InfoTopic, KnownMemory } from './InformationTypes';
import { GRUDGE_BASE_TICKS } from '../data/conflictsAndCommunities';
import {
  FEMALE_BIRTH_RATIO,
  FEMALE_FERTILE_END_RATIO,
  FERTILE_START_RATIO,
  VIGOR_COMBAT_BONUS,
  WEAPON_COMBAT_BONUS,
  MALE_FERTILE_END_RATIO,
} from '../data/worldConstants';
import type {
  AgentCycleState,
  BranchId,
  CandidateAgentSnapshot,
  ChronicleEntry,
  CognitionVector,
  EnvClocks,
  FateType,
  LegendAgentState,
  Sex,
  Species,
  ZoneType,
} from './types';
import type { SimulationWorldState } from './WorldState';
import { appendWorldLog } from './WorldState';
import type { SeededRandom } from '../utils/prng';
import type { JobId } from '../data/ecologyAndIndustries';
import { clamp } from '../utils/math';
import { decideAgentTarget } from './AgentBehavior';
import { applyAgentInteractionsAndMovement } from './AgentInteraction';

export class WorldAgent implements CandidateAgentSnapshot {
  public readonly id: number;
  public species: Species;
  public sex: Sex;
  /** 滋養（0〜1）。食料に余裕のある時代に男性が多く食べて蓄え、紛争での生存率を上げる */
  public vigor = 0;
  public x: number;
  public y: number;
  public vx = 0;
  public vy = 0;
  public homeX: number;
  public homeY: number;

  public isLegend = false;
  public legendState: LegendAgentState = 'none';
  public legendEntryId: string | null = null;
  public branchId: BranchId | null = null;
  public fateType: FateType | null = null;
  public name: string | null = null;
  public artifactName: string | null = null;
  public legendColor: string | null = null;

  public scaleCharge: number;
  public chargeBase = 0;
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
  /** 仕事の道具（市場で買うか自作する。壊れることがある） */
  public hasTool = false;
  /** 身を守る武具（市場で買う。壊れることがある） */
  public hasWeapon = false;
  /** 今取り組んでいる課題（ミッション）。MissionSystem が1生活日ごとに見直す */
  public mission: Mission | null = null;
  /** 最近の課題の破綻率（0〜1、移動平均）。反抗思想を育てる */
  public missionFailRate = 0;
  /** 知っている情報（話題ごとに最新1件。InformationPropagation） */
  public knownMemories: Partial<Record<InfoTopic, KnownMemory>> = {};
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
  /** 再分化を逃れた隠れ里の遺民（次の文明紀が始まるまで人間のまま暮らす。CivilizationSystem） */
  public holdout = false;
  /** 最後に自然の脅威から傷を受けたティック */
  public lastThreatHitTick = -9999;
  public saltLevel = 0;
  public etherealness = 0;
  public isMute = false;
  public isImmortal = false;
  /** 不死の個体が受けた風化の蓄積（IMMORTAL_ENDURANCE で自然へ還る） */
  public dissolveTicks = 0;
  /** 遺物（塩像・深海結晶）が受けた風化の蓄積（REMNANT_ENDURANCE で自然へ還る） */
  public remnantTicks = 0;
  /** 再分化期に海・山へ還ろうとする引力の蓄積（1 で再分化する） */
  public rediffPull = 0;

  public partnerId: number | null = null;
  public bondTimer = 0;
  public gestationTimer = 0;
  public cooldown = 0;
  public intent = '環境適応中';
  public lastZone: ZoneType;

  public cycleState: AgentCycleState = 'home';
  public lastCyclePhase: 'low_tide' | 'high_tide' | null = null;
  public strandedCycles = 0;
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
    this.x = clamp(x, 0.05, 0.95);
    this.y = clamp(y, 0.05, 0.95);
    this.homeX = this.x;
    this.homeY = clamp(this.y, 0.34, 0.60);

    this.scaleCharge = rng.range(0, 14);
    this.speedFactor = rng.range(0.8, 1.25);
    this.curiosity = rng.range(0.45, 1.0);
    this.conformity = rng.range(0.40, 0.95);
    this.rebellion = rng.range(0, 22);
    this.sex = rng.next() < FEMALE_BIRTH_RATIO ? 'female' : 'male';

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

      // 不変条件1: w4（時間執着）は遺伝しない。出生地周辺の思想環境平均で初期化する。
      let envW4Sum = 0;
      let envW4Count = 0;
      for (const nb of state.agents) {
        const d = Math.hypot(nb.x - this.x, nb.y - this.y);
        if (d <= 0.18) {
          envW4Sum += nb.w[3];
          envW4Count++;
        }
      }
      const w3 = envW4Count > 0 ? clamp(envW4Sum / envW4Count + rng.range(-0.05, 0.05), -1, 1) : 0;
      this.w = [w0, w1, w2, w3];

      this.scaleCharge = 24 + this.humanAutonomy * 25;
      this.chargeBase = this.scaleCharge;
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

    if (species === 'highlander') {
      this.maxAge = Math.floor(rng.range(420, 560));
      this.role = '山の流動氏族';
    } else if (species === 'abyssal') {
      this.maxAge = Math.floor(rng.range(450, 600));
      this.role = '深海結晶民';
    } else {
      this.maxAge = Math.floor(rng.range(280, 400));
      // 職業は次の職業見直し（JobAssignment.reviewJobs）で W と都市の需要から決まる
      this.role = '見習い';
    }

    this.energy = rng.range(75, 98);
    this.noise = rng.range(5, 22);
    // 無からの塩貨発行は行わない。両親が塩貨を持つ場合のみ各15%を生前分与（仕送り）として受け継ぐ
    let inheritedWealth = 0;
    if (species === 'human') {
      if (parentA && parentA.wealth > 0) {
        const giftA = parentA.wealth * 0.15;
        parentA.wealth -= giftA;
        parentA.dayExemptLoss += giftA;
        inheritedWealth += giftA;
      }
      if (parentB && parentB.wealth > 0) {
        const giftB = parentB.wealth * 0.15;
        parentB.wealth -= giftB;
        parentB.dayExemptLoss += giftB;
        inheritedWealth += giftB;
      }
    }
    this.wealth = inheritedWealth;
    this.dayWealthStart = inheritedWealth;
    // 亜鉛手袋は親から子へ受け継がれる（最初の世代は市場で買うまで素手）
    this.hasGloves = Boolean(parentA?.hasGloves || parentB?.hasGloves);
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

  /** 現在のY座標から領域を判定する */
  public getZone(): ZoneType {
    if (this.y < 0.28) return 'yama';
    if (this.y > 0.68) return 'umi';
    return 'tidal';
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
    const r = this.age / Math.max(1, this.maxAge);
    if (r < 0.08) return 0;
    if (r < 0.2) return 0.3 + 0.7 * ((r - 0.08) / 0.12);
    if (r < 0.7) return 1;
    return Math.max(0.4, 1 - 0.6 * ((r - 0.7) / 0.3));
  }

  /**
   * 子を持てる年齢か。寿命に対する年齢の割合で、一人前になる 20% から、
   * 女性は 60%、男性は 80% まで（種族を問わない）。
   */
  public get isFertile(): boolean {
    const r = this.age / Math.max(1, this.maxAge);
    return r >= FERTILE_START_RATIO && r < (this.sex === 'female' ? FEMALE_FERTILE_END_RATIO : MALE_FERTILE_END_RATIO);
  }

  /** 相手と子を持てる組み合わせか（異性で、互いに子を持てる年齢） */
  public canConceiveWith(other: WorldAgent): boolean {
    return this.sex !== other.sex && this.isFertile && other.isFertile;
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
    return this.survivalPower * (1 + VIGOR_COMBAT_BONUS * this.vigor) * (this.hasWeapon ? WEAPON_COMBAT_BONUS : 1);
  }

  /** 闘う力で割り引いた紛争の消耗を体力から差し引く */
  public sufferCombatAttrition(amount: number): void {
    this.energy -= amount / this.combatPower;
  }

  /** 食料難のときに優先して配給を受ける側か（女性と、一人前になる前の子ども） */
  public get isRationPriority(): boolean {
    return this.sex === 'female' || this.age / Math.max(1, this.maxAge) < FERTILE_START_RATIO;
  }

  /** 前フェーズ到達以降の実効チャージを返す */
  public get effCharge(): number {
    return this.scaleCharge - (this.chargeBase || 0);
  }

  /** キャンバス描画用の色を返す */
  public getColor(): string {
    if (this.isLegend) return this.legendColor || '#facc15';
    if (this.isImmortal) return '#f43f5e';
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
    if (this.isLegend) return;
    const before = this.scaleCharge;
    this.scaleCharge = clamp(this.scaleCharge + amount, 0, 100);
    // 時代の張力：この時代に世界が積み上げた越境の総量（亡くなった者の分も残る）
    state.eraTension += Math.max(0, this.scaleCharge - before);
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
    if (this.isRebel || this.isLegend) return;
    if (
      state.legendStatuses['phase4_done'] ||
      state.activeBranchIds.has('utopia_architect') ||
      state.activeBranchIds.has('bloodline_tyrant')
    ) {
      return;
    }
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

  /** 特異点（プロシージャル偉人）へと昇格させる */
  public promoteToProceduralLegend(forgedData: ChronicleEntry, state: SimulationWorldState): void {
    this.isLegend = true;
    this.legendState = 'active';
    this.legendEntryId = forgedData.entryId;
    this.branchId = forgedData.branchId;
    this.fateType = forgedData.fateType;
    this.name = forgedData.fullName;
    this.role = forgedData.eraTitle.split('：')[0];
    this.job = null;
    this.artifactName = forgedData.artifactName;
    this.legendColor = forgedData.color;
    this.w = [...forgedData.w] as CognitionVector;
    this.scaleCharge = 100;
    this.scaleFactor = 8.5;
    this.energy = 100;
    this.age = 0;
    // 最後の観測者は寿命ではなく「見届け終えた時」に目を閉じる（FateAndMortalityProcessor）
    this.maxAge = forgedData.fateType === 'final_shore' ? Number.POSITIVE_INFINITY : 280;

    state.legendStatuses[forgedData.entryId] = 'active';

    if (state.ripples.length < 24) {
      state.ripples.push({
        x: this.x,
        y: this.y,
        r: 0.02,
        maxR: 0.45,
        alpha: 0.95,
        color: forgedData.color,
      });
    }
  }

  /** 1ティック分の個体状態更新を実行する */
  public step(env: EnvClocks, state: SimulationWorldState, rng: SeededRandom): void {
    const target = decideAgentTarget(this, env, state, rng);
    if (target === null) {
      // 遺物残留状態（remnant）の場合は移動をスキップ
      return;
    }
    applyAgentInteractionsAndMovement(this, target, env, state, rng);
  }
}
