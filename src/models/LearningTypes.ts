/**
 * 失敗と改善のサイクル（docs/learning-cycle-spec-2026-12-10.md）の型
 *
 * 学習と制度は社会の値にしない。すべて個体が持つ問題の記憶・仮説・評価の窓・概念への評価の集積として置く。
 * 世界の側に置くのは、外から数えるための累計（LearningStats）と、場所を持った概念の実体（ConceptInstance）だけ。
 */

import { createIntellectBirthStats, type IntellectBirthStats } from './IntellectEndowment';
/** 第1段階のドメイン：身体・医療（傷・塩化・霧の毒・飢え） */
export type HumanProblemUnit = 'wound' | 'salt' | 'mist' | 'hunger';
/**
 * 海・山の民の生理のドメイン（docs/three-species-society-spec-2026-12-10.md 1章）。
 * 海：濁りの蓄積（murk）・潮珀の排出の滞り（shed）・潮の周期とのずれ（tide）
 * 山：風化の停滞（weather）・霧化の進み過ぎ（overmist）・無所有の戒律との摩擦（vow）
 */
export type NativeProblemUnit = 'murk' | 'shed' | 'tide' | 'weather' | 'overmist' | 'vow';
/**
 * 3種族に共通の必需品のドメイン（docs/necessities-commerce-spec-2026-12-11.md 1章）。
 * 曝露 exposure：寒さ・濃霧・濁りに身をさらして体が削れる（衣と住まいで防ぐ）
 */
export type CommonProblemUnit = 'exposure';
/**
 * 空間の出来事のドメイン（docs/spatial-social-coupling-spec-2026-12-12.md。3種族共通）。
 * 道に迷った astray・声が届かなかった unheard・荷を落とした spill・
 * 崩落の予兆に出くわした omen・探すものが霧で見えなかった unseen・見誤った misseen・
 * 崩れた穴に閉じ込められた trapped・人が埋まるのを見た／自分が埋まった cavein・
 * 住まい・施設・道具の傷みの兆し（ひび・きしみ・予兆）に気づいた／壊れた decay（docs/material-fatigue-spec-2026-12-13.md）。
 * trapped の値はいま塞いでいる土砂、ほかの値は危ない機会のうちしくじった割合
 */
export type SpatialProblemUnit = 'astray' | 'unheard' | 'spill' | 'omen' | 'unseen' | 'misseen' | 'trapped' | 'cavein' | 'decay' | 'den' | 'beast_talk';
export type ProblemUnit = HumanProblemUnit | NativeProblemUnit | CommonProblemUnit | SpatialProblemUnit;
export const SPATIAL_UNITS: readonly SpatialProblemUnit[] = ['astray', 'unheard', 'spill', 'omen', 'unseen', 'misseen', 'trapped', 'cavein', 'decay', 'den', 'beast_talk'];
export const isSpatialUnit = (u: ProblemUnit): u is SpatialProblemUnit => (SPATIAL_UNITS as readonly string[]).includes(u);
export const NATIVE_UNITS: readonly NativeProblemUnit[] = ['murk', 'shed', 'tide', 'weather', 'overmist', 'vow'];
export const isNativeUnit = (u: ProblemUnit): u is NativeProblemUnit => (NATIVE_UNITS as readonly string[]).includes(u);

/**
 * 問題ベクトル（31成分）。
 * 表層 0〜8：傷・塩化・霧の毒・飢え・お産（予約）・山・潮間帯・海・提供側（治療者として見た問題か）
 * 構造 9〜12：枯渇型・閾値超過型・競合型・連鎖型
 * 表層 13〜18：海・山の民の生理（濁り・排出の滞り・潮のずれ・風化の停滞・霧化の進み過ぎ・戒律との摩擦）。人間では常に0
 * 表層 19：曝露（寒さ・濃霧・濁りで体が削れる。3種族共通。衣と住まいで減る）
 * 表層 20〜27：空間の出来事（道に迷う・声が届かない・荷を落とす・崩落の予兆に出くわす・見えない・見誤る・閉じ込められた・人が埋まった。3種族共通）
 * 表層 28：物の傷み（住まい・施設・道具の傷みの兆しと壊れ。3種族共通）
 * 表層 29：脅威の巣（知っている巣の縄張りで襲われる。3種族共通。docs/threat-dens-spec-2026-12-13.md）
 * 表層 30：脅威との意思疎通のしくじり（巣へ帰そうとして通じない。docs/threat-society-spec-2026-12-13.md）
 */
export type ProblemVector = number[];
export const SURFACE_DIMS = 9;
export const VECTOR_DIMS = 31;
/** 海・山の民の生理の表層成分の始まり（ここから先は表層として重み付ける） */
export const NATIVE_SURFACE_START = 13;
export const isSurfaceDim = (i: number): boolean => i < SURFACE_DIMS || i >= NATIVE_SURFACE_START;
export const STRUCT_DEPLETION = 9;
export const STRUCT_THRESHOLD = 10;
export const STRUCT_CONTENTION = 11;
export const STRUCT_CHAIN = 12;
/** 問題の単位 → 表層の成分の位置 */
export const UNIT_INDEX: Record<ProblemUnit, number> = { wound: 0, salt: 1, mist: 2, hunger: 3, murk: 13, shed: 14, tide: 15, weather: 16, overmist: 17, vow: 18, exposure: 19, astray: 20, unheard: 21, spill: 22, omen: 23, unseen: 24, misseen: 25, trapped: 26, cavein: 27, decay: 28, den: 29, beast_talk: 30 };

/** 要因（何のせいだと考えたか） */
export type FactorId =
  | 'skill'
  | 'supply'
  | 'weakness'
  | 'no_care'
  | 'no_healer'
  | 'place'
  | 'exposure'
  | 'hunger'
  | 'fate'
  /* 海・山の民の生理の要因 */
  | 'held_murk'
  | 'tide_misread'
  | 'far_from_home'
  | 'possession'
  /* 必需品（衣・住）の要因 */
  | 'no_cover'
  /* 空間の出来事の要因 */
  | 'no_landmark'
  | 'unknown_ground'
  | 'thick_air'
  | 'voice_fades'
  | 'loose_load'
  | 'heavy_load'
  | 'weak_ground'
  | 'dug_too_deep'
  | 'blurred_sight'
  | 'rubble'
  | 'too_much_alone'
  | 'spent_strength'
  | 'deep_hole'
  /* 物の傷みの要因 */
  | 'worn_out'
  | 'rough_use'
  /* 脅威の巣の要因 */
  | 'den_near'
  | 'den_alive'
  | 'den_hungry'
  /* 脅威との意思疎通の要因 */
  | 'words_unknown'
  | 'no_interpreter'
  | 'beast_unreasonable'
  /* 稼ぎの道（技能）の要因 */
  | 'no_trade';
/** 対策（何をしてみるか） */
export type CountermeasureId =
  | 'learn_from_master'
  | 'stay_in_craft'
  | 'stock_herbs'
  | 'nourish_patient'
  | 'seek_skilled_healer'
  | 'take_up_healing'
  | 'move_home'
  | 'get_gear'
  | 'eat_from_store'
  | 'pray'
  /* 海・山の民の生理の対策（既存の振る舞いに実際に効く行動） */
  | 'shed_at_tide'
  | 'drink_mist_water'
  | 'sink_to_crystal'
  | 'climb_home'
  | 'leave_the_mist'
  | 'give_away'
  /* 必需品（衣・住）の対策 */
  | 'make_clothing'
  | 'build_dwelling'
  /* 空間の出来事の対策 */
  | 'set_waymark'
  | 'learn_way'
  | 'wait_clear'
  | 'speak_close'
  | 'leave_note'
  | 'bind_load'
  | 'lighten_load'
  | 'avoid_omen'
  | 'shore_up'
  | 'stop_digging'
  | 'look_twice'
  | 'dig_out'
  | 'call_help'
  | 'save_strength'
  | 'avoid_caves'
  /* 物の傷みの対策 */
  | 'mend'
  | 'spare_use'
  /* 脅威の巣の対策 */
  | 'avoid_den'
  | 'clear_den'
  | 'leave_offering'
  /* 脅威との意思疎通の対策 */
  | 'learn_beast_tongue'
  | 'ask_interpreter'
  | 'avoid_beasts'
  /* 技能を教わる対策（Skills） */
  | 'learn_trade';

/** 仮説：問題ベクトル → 要因 → 対策の組（試行回数と成否の内訳を持つ。信頼度は成功率そのもの） */
export interface Hypothesis {
  id: number;
  /** 元になった仮説の id（伝わっても変わらない。同じ考えかどうかはこれで見分ける） */
  lineage: number;
  problem: ProblemVector;
  unit: ProblemUnit;
  /** 治療者として（提供側）の仮説か、自分の身体についての仮説か */
  provider: boolean;
  factor: FactorId;
  counter: CountermeasureId;
  trials: number;
  /** 利用者評価（患者の事後の評価）で裏付けられた成功・失敗 */
  userOk: number;
  userNg: number;
  /** 自分の身で直接確かめた成功（自分の身体の問題） */
  directOk: number;
  /** 自己評価だけで確定した成功（未裏付け。割り引いて数える） */
  selfOnlyOk: number;
  /** 評価の窓（ティック）。短期成功・長期失敗の反転を経験するたびに延びる */
  window: number;
  /** 伝え聞いた時の前評判（試す前の信頼度の見込み） */
  prior: number;
  /** 誰から聞いたか（自分で立てた仮説は null） */
  heardFrom: number | null;
  /** 深海の大結晶から受け取った知識（GreatCrystal） */
  fromCrystal?: boolean;
  formedTick: number;
  lastUsedTick: number;
}

/** 開いている評価（行動が終わっても、窓が閉じるか利用者評価が届くまで開いたまま） */
export interface OpenEvaluation {
  id: number;
  hypothesisId: number;
  lineage: number;
  ownerId: number;
  /** 問題を抱えている当人（治療者の仮説なら患者、自分の身体なら本人） */
  subjectId: number;
  unit: ProblemUnit;
  before: ProblemVector;
  startTick: number;
  window: number;
  /** 副作用まで見張るか（実行時の知性で決まる） */
  watchSide: boolean;
  shortChecked: boolean;
  shortOk: boolean;
  /** 提供側の暫定評価（窓が閉じた時点のもの。利用者評価が届けば本確定で置き換わる） */
  selfResult: boolean | null;
  /** 患者を見失った（亡くなった・来なくなった）ことを「治った」と読んだか（生存者バイアス） */
  lostReadAsCured: boolean;
  /**
   * 持ち主が自分の手でこの当人を治したティック（Medicine の治療の場で、治療者の側に残る。2026-12-20 その11）。
   * 成功の帰属は、患者の内側（lastCuredBy）ではなく、治療者が自分でしたことの覚えで決める
   */
  ownerCuredTick?: number;
  /** 患者が窓の終わりに自分の評価（利用者評価）を下したか（治療者の見立てとは別に、患者の側で一度だけ。2026-12-20 その11） */
  verdictMade?: boolean;
  /** 自己評価のまま確定する期限 */
  settleBy: number;
}

/** 利用者評価：患者が窓の終わりに自分の問題ベクトルで下した評価。伝播が届いた時だけ提供側を修整する */
export interface Verdict {
  evalId: number;
  /** 患者が問題を抱えた時の問題ベクトル（届くまで、患者は自分の今の状態と比べ直し続ける） */
  before: ProblemVector;
  unit: ProblemUnit;
  patientId: number;
  /** 宛先の治療者と、その仮説の系譜（本人が亡くなっていれば、同じ系譜を持つ人に届けばよい） */
  healerId: number;
  lineage: number;
  ok: boolean;
  tick: number;
  /** 伝聞の回数（悪い評価は不満として伝わりやすく、人づてに運ばれる） */
  hops: number;
}

/** 問題の記憶（失敗の記録。解消されたかどうかを持つ。概念の需要はここから計算する） */
export interface ProblemMemory {
  vec: ProblemVector;
  unit: ProblemUnit;
  tick: number;
  x: number;
  y: number;
  resolved: boolean;
}

/** 概念・語り手についての個人の評価（11章。値・根拠・出所・いつ付けたか） */
export interface PersonalView {
  value: number;
  basis: 'direct' | 'hearsay';
  sourceId: number | null;
  tick: number;
  /** 何人の出所からこの評価に行き当たったか（評判の密度） */
  sources?: number;
  /**
   * 本人がこの概念を名で呼んでいるか（2026-12-20 その11）：定着を見届けて名を付けた担い手か、名で語る人から聞いた人。
   * 世界の登録簿の named は、語る・真似るかの判断には使わない
   */
  named?: boolean;
}

/** 個体の学習の器（人間だけが持つ。記憶は器なので数に上限がある） */
export interface AgentLearning {
  hypotheses: Hypothesis[];
  problems: ProblemMemory[];
  verdicts: Verdict[];
  /** 問題の単位ごとに学んだ評価の窓（短期成功・長期失敗の反転で延びる） */
  windowByUnit: Partial<Record<ProblemUnit, number>>;
  /** 単位ごとの、次に新しい試行を始められるティック（同じ問題で毎回試さない） */
  nextTrialTick: Partial<Record<ProblemUnit, number>>;
  /** 「この道に留まる」と決めた期限（職の見直しで転職しない） */
  committedUntil: number;
  /** 頼ると決めた治療者 */
  preferredHealerId: number | null;
  /** 自分で集めて持っている薬草 */
  herbReserve: number;
  /** 知性の成長を数えた時の発見の最高値 */
  lastDiscoveryPeak: number;
  /** 概念への評価（概念 id → 評価） */
  conceptViews: Map<number, PersonalView>;
  /** 語り手への信頼（個体 id → 評価。概念への評価と同じ保存のパターン） */
  trust: Map<number, PersonalView>;
  /** 毒場の印に守られている期限（印の近くで毒を浴びる量が減る） */
  markGuardUntil: number;
  /** 最後に自分を治した治療者と、そのティック（成功の帰属に使う） */
  lastCuredBy: number | null;
  lastCuredTick: number;
  /** 次に概念を思いつける・真似られるティック */
  conceptCooldownUntil: number;
  /** 山の民：霧を避けて稜線の低いほうに留まる期限（対策「霧から離れる」） */
  mistShelterUntil: number;
  /**
   * 本人が自分の身で経験した・その場で見た（知覚した）失敗（2026-12-20 その11）。概念の試しの見届けに使う。
   * FAILURE_KEEP_TICKS を過ぎたものは薄れる。世界の失敗の記録（LearningWorld.failures）は使わない
   */
  seenFailures: FailureRecord[];
}

/* ─────────────────────── 第2段階：概念 ─────────────────────── */

/** 組み合わせの部品（原始操作） */
export type ConceptPrimitive = 'store_at_place' | 'delegate_role' | 'carry_object' | 'gather_on_schedule' | 'mark' | 'record';

/** 概念（既存部品の組み合わせ。名前は効いた時に後から付く） */
export interface Concept {
  id: number;
  primitives: ConceptPrimitive[];
  /** 動機になった失敗クラスタ（問題の単位と構造の型） */
  motiveUnit: ProblemUnit;
  motiveStruct: number;
  inventorId: number;
  /** 発明したときの発明者（観測用：知性・性別・世代・両親） */
  inventor: { intellect: number; innate: number; sex: 'male' | 'female'; generation: number; motherId: number; fatherId: number };
  /** 発明者（写した人）の種族（種族を越えた伝播を数える） */
  inventorSpecies?: 'human' | 'abyssal' | 'highlander';
  parentId: number | null;
  name: string | null;
  bornTick: number;
  instances: number;
  named: boolean;
  abandoned: number;
}

/** 概念の実体（一人が安く試す・場所と担い手を持つ） */
export interface ConceptInstance {
  id: number;
  conceptId: number;
  /** 担い手（いなくなれば −1。場所に残った物は担い手がいなくても働くが、運び物は担い手がいないと止まる） */
  keeperId: number;
  x: number;
  y: number;
  foundedTick: number;
  /** 試しの期間の終わり（ここで動機の失敗が減ったかを見る） */
  trialUntil: number;
  /** 動機の失敗の、立てる前の同じ長さの件数と、立ててからの件数 */
  failuresBefore: number;
  failuresAfter: number;
  status: 'trial' | 'established' | 'abandoned';
  /** 立てた時の、半径の中の人間の数（失敗の件数を人数で割って比べる） */
  popBefore: number;
  /** 立てる前の同じ長さの、世界全体の動機の失敗の件数と人間の数（世界全体の増減を差し引くため） */
  worldFailuresBefore: number;
  worldPopBefore: number;
  /** 溜め場の蓄え（動機が飢えなら食料、身体の傷・毒なら薬草） */
  stock: number;
  /** 意見箱に入っている利用者評価 */
  box: Verdict[];
  uses: number;
  /** 最後に使われたティック（担い手がいなくなり、長く使われなければ廃れる） */
  lastUseTick: number;
  /** 試しの終わりの判定：近くの人数あたりの失敗の変化と、世界全体の変化（倍率） */
  nearChange: number | null;
  worldChange: number | null;
}

/** 失敗の記録（場所つき。概念の効果を測るために世界の側で外から数える） */
export interface FailureRecord {
  tick: number;
  x: number;
  y: number;
  unit: ProblemUnit;
  struct: number;
}

/** 外から数える累計（世界の内側の値ではない。検証用） */
export interface LearningStats {
  generated: number;
  matchHits: number;
  /** 表層の違う（別の単位の）仮説を引けた照合 */
  crossHits: number;
  executed: number;
  unexecutable: number;
  shortOk: number;
  longOk: number;
  longNg: number;
  /** 短期成功・長期失敗の食い違い */
  mismatches: number;
  windowExtensions: number;
  maxWindow: number;
  propagated: number;
  adopted: number;
  adoptedByAuthority: number;
  garbled: number;
  verdictsMade: number;
  verdictsDelivered: number;
  verdictsDeliveredBad: number;
  verdictsRelayed: number;
  verdictsLost: number;
  /** 自己評価のまま確定した評価（うち患者を見失ったのを治ったと読んだもの） */
  selfSettled: number;
  lostReadAsCured: number;
  /** 利用者評価で自己評価が覆った数 */
  overturned: number;
  apprenticeships: number;
  commitments: number;
  unresolved: number;
  /** 祈り（操作できない要因への対策）が成功に数えられた回数（迷信の芽） */
  prayerSuccesses: number;
  byCounter: Partial<Record<CountermeasureId, { executed: number; ok: number }>>;
  /** 治療の成否の推移（ティックの区切りごと：治療回数・治った数） */
  cureByEpoch: { treated: number; cured: number }[];
  /* 第2段階 */
  clustersDetected: number;
  conceptsTried: number;
  conceptsNamed: number;
  conceptsAbandoned: number;
  conceptCopies: number;
  conceptMutants: number;
  conceptTold: number;
  viewsDirect: number;
  viewsHearsay: number;
  /** 生まれつきの知性の分布（性別・世代別、外れ値。IntellectEndowment） */
  intellectBirths: IntellectBirthStats;
}

export function createLearningStats(): LearningStats {
  return {
    generated: 0,
    matchHits: 0,
    crossHits: 0,
    executed: 0,
    unexecutable: 0,
    shortOk: 0,
    longOk: 0,
    longNg: 0,
    mismatches: 0,
    windowExtensions: 0,
    maxWindow: 0,
    propagated: 0,
    adopted: 0,
    adoptedByAuthority: 0,
    garbled: 0,
    verdictsMade: 0,
    verdictsDelivered: 0,
    verdictsDeliveredBad: 0,
    verdictsRelayed: 0,
    verdictsLost: 0,
    selfSettled: 0,
    lostReadAsCured: 0,
    overturned: 0,
    apprenticeships: 0,
    commitments: 0,
    unresolved: 0,
    prayerSuccesses: 0,
    byCounter: {},
    intellectBirths: createIntellectBirthStats(),
    cureByEpoch: [],
    clustersDetected: 0,
    conceptsTried: 0,
    conceptsNamed: 0,
    conceptsAbandoned: 0,
    conceptCopies: 0,
    conceptMutants: 0,
    conceptTold: 0,
    viewsDirect: 0,
    viewsHearsay: 0,
  };
}

/** 世界の側の学習の器（開いている評価の台帳・概念とその実体・失敗の記録・累計） */
export interface LearningWorld {
  /** 学習のサイクルを回すか（検証の比較用。既定 true） */
  enabled: boolean;
  nextId: number;
  /** 開いている評価（持ち主が亡くなっても台帳に残り、同じ系譜を持つ人が引き継げる） */
  openEvals: OpenEvaluation[];
  concepts: Concept[];
  instances: ConceptInstance[];
  /** 世界の失敗の記録。2026-12-20 その11 から書かない（概念の見届けは各人の seenFailures）。型の互換のために残す */
  failures: FailureRecord[];
  stats: LearningStats;
}

export function createLearningWorld(): LearningWorld {
  return { enabled: true, nextId: 1, openEvals: [], concepts: [], instances: [], failures: [], stats: createLearningStats() };
}

export function createAgentLearning(): AgentLearning {
  return {
    hypotheses: [],
    problems: [],
    verdicts: [],
    windowByUnit: {},
    nextTrialTick: {},
    committedUntil: -1,
    preferredHealerId: null,
    herbReserve: 0,
    lastDiscoveryPeak: -1,
    conceptViews: new Map(),
    trust: new Map(),
    markGuardUntil: -1,
    lastCuredBy: null,
    lastCuredTick: -9999,
    conceptCooldownUntil: -1,
    mistShelterUntil: -1,
    seenFailures: [],
  };
}
