/**
 * 創発の測定器（docs/emergence-measurement-trust-returns-expectation-spec-2026-12-14.md 1章）
 *
 * 世界の外側に置く観測の記録。状態（SimulationWorldState）には入れず、状態ごとの WeakMap に持つ。
 * ここに書かれた値は住民の判断・制度の成立・時代判定のどこからも読まない（読むのは測定スクリプトだけ）。
 *
 * - 制度ごとの反復：市場・工房（施設の営み）、通訳、裁き、免許、概念、協定、民兵（数えるだけ）
 * - 崩壊と継承の標本：SAMPLE_TICKS ごとに三種族・技能・言語・記憶・貯蔵・場所・概念を数える
 * - 今回の三機構（信頼・実収穫・制度予期）の出来事の数
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Species } from '../models/types';
import { LANG_COUNT, PRACTICAL_UNDERSTANDING, understanding, type LangId } from '../models/LanguageTypes';
import { langOf } from '../models/WorldAgent';
import { SKILL_IDS, type SkillId } from '../models/SkillTypes';
import { rawFoodTotal, preservedFoodTotal } from '../models/EcosystemGrid';

/** 測る制度 */
export type InstitutionKind = 'market' | 'workshop' | 'interpret' | 'trial' | 'license' | 'concept' | 'pact' | 'militia';
export const INSTITUTION_KINDS: readonly InstitutionKind[] = ['market', 'workshop', 'interpret', 'trial', 'license', 'concept', 'pact', 'militia'];

export interface InstitutionTrack {
  repeats: number;
  users: Set<number>;
  carriers: Set<number>;
  paid: number;
  unpaid: number;
  payTotal: number;
  firstTick: number;
  lastTick: number;
  /** 最初の観測から BASE_WINDOW の間に関わった担い手・利用者の世代の最大（これを越えた世代の関わりを世代越えに数える） */
  baseGen: number;
  baseUntil: number;
  afterGen: number;
  /** 反作用（制裁・拒否・不満・協定違反など）の種類ごとの数 */
  reactions: Record<string, number>;
  /** 名前・種類のラベルが最初に付いたティックと、その前に観測された行動上の反復 */
  labelTick: number;
  repeatsBeforeLabel: number;
}

/** 崩壊と継承の標本（SAMPLE_TICKS ごと） */
export interface CollapseSample {
  tick: number;
  pop: Record<Species, number>;
  /** 前の標本から現れた・消えた個体（出生と死亡。場所の生成で現れた個体も含む） */
  appeared: Record<Species, number>;
  vanished: Record<Species, number>;
  /** 年齢（寿命に対する割合）の中央値 */
  ageMedian: Record<Species, number>;
  maxGeneration: number;
  /** 習熟0.3以上の保持者の数（技能ごと）と、保持者が0になった技能（前の標本では保持者がいた） */
  skillHolders: Partial<Record<SkillId, number>>;
  skillsLost: SkillId[];
  /** 母語ごとの人数・母語以外を実用水準で話す人（橋渡し）・通訳の予期を持つ人 */
  tongue: number[];
  bridges: number;
  interpretExpectations: number;
  contacts: number;
  ledgerEntries: number;
  pactsAlive: number;
  pactsBroken: number;
  records: number;
  food: { raw: number; preserved: number };
  materials: number;
  tideLevel: number | null;
  roads: number;
  venues: number;
  dwellings: number;
  caves: number;
  ruins: number;
  territoriesRuined: number;
  concepts: { trial: number; established: number; abandoned: number; orphaned: number };
  /** 予期：役割ごとの件数・持つ人・第三者予期（見ただけで使ったことのない予期）を持つ人 */
  expectations: Record<string, { total: number; holders: number; thirdParty: number }>;
  /** 脅威・鉱脈・作り方の説：今信じている説の数・二説を持つ数・確信と客観的な正確さの合計 */
  beliefs: { held: number; twoStories: number; confSum: number; fidSum: number; heardHeld: number };
  /** 話し手としての信頼が動いた接触記憶の数と、信頼の分布（0〜0.2〜…〜1 の5区分） */
  trust: { moved: number; hist: number[] };
}

export interface TrustCounters {
  /** 確信を持って受けた（話し手のいる）説・目撃・記録 */
  heard: number;
  witnessed: number;
  fromRecord: number;
  /** 独立した裏付け・同じ話し手からの反復（確信は上げない） */
  independentSupport: number;
  sameSourceRepeat: number;
  /** 同じ脅威・鉱脈を自分の目で見直した */
  witnessRepeat: number;
  /** 検証で裏付けられた・外れた（話題ごと） */
  confirmed: Record<string, number>;
  refuted: Record<string, number>;
  /** 話し手・仲介者の信頼の上げ下げ（接触記憶にいない相手は数えるだけ） */
  speakerUp: number;
  speakerDown: number;
  mediatorUp: number;
  mediatorDown: number;
  noContact: number;
  /** 二説：持ち始めた・切り替えた・三つ目で押し出した・確信が尽きて捨てた、二説を持っていた期間の合計と件数 */
  secondHeld: number;
  switched: number;
  thirdEvicted: number;
  dropped: number;
  twoHeldTicks: number;
  twoHeldEnded: number;
  /** 作り方を試した：成功・情報の欠けで失敗 */
  recipeTried: number;
  recipeFailed: number;
}

export interface ReturnCounters {
  rounds: number;
  /** 経路ごとの記録の数 */
  byRoute: Record<string, number>;
  /** 仕事選びで実績の倍率が効いた回数（1から離れた）と、倍率の上下限に当たった回数 */
  factorApplied: number;
  factorAtMin: number;
  factorAtMax: number;
  /** 実績の倍率がなければ別の職を選んでいた回数 */
  choiceChanged: number;
}

export interface ExpectationCounters {
  formed: number;
  strengthened: number;
  evicted: number;
  /** 役割ごと：利用・目撃・正当性の上げ下げ・制裁予期の上げ・担い手不在・届かない担い手 */
  used: Record<string, number>;
  watched: Record<string, number>;
  legitUp: Record<string, number>;
  legitDown: Record<string, number>;
  sanctionUp: Record<string, number>;
  holderGone: Record<string, number>;
  outOfReach: number;
  /** 予期から担い手を選んだ（通訳・裁き手）・予期がなく W で選んだ */
  pickedByExpectation: Record<string, number>;
  pickedByW: Record<string, number>;
  /** 免許：予期で守った・予期で守らなかった（W だけなら逆だった）・長の交代・組織の消滅 */
  licenseFlippedComply: number;
  licenseFlippedDefy: number;
  leaderChanged: number;
  orgGone: number;
}

/** 上限を越えた記憶・説・予期・技能要約の件数（測定のたびに数える） */
export interface CapCounters {
  contactsOver: number;
  storiesOver: number;
  expectationsOver: number;
  skillSummaryOver: number;
  checks: number;
}

export interface EmergenceMeter {
  institutions: Record<InstitutionKind, InstitutionTrack>;
  samples: CollapseSample[];
  trust: TrustCounters;
  returns: ReturnCounters;
  expectation: ExpectationCounters;
  caps: CapCounters;
  /** 協定のラベル前に観測された、領域をまたぐ売り買い */
  crossTradesBeforePact: number;
  lastIds: Map<number, Species>;
  lastSkillHolders: Partial<Record<SkillId, number>>;
}

const BASE_WINDOW = 200;
export const SAMPLE_TICKS = 100;

function track(): InstitutionTrack {
  return {
    repeats: 0, users: new Set(), carriers: new Set(), paid: 0, unpaid: 0, payTotal: 0,
    firstTick: -1, lastTick: -1, baseGen: -1, baseUntil: -1, afterGen: 0, reactions: {}, labelTick: -1, repeatsBeforeLabel: 0,
  };
}

const meters = new WeakMap<SimulationWorldState, EmergenceMeter>();

export function meterOf(state: SimulationWorldState): EmergenceMeter {
  let m = meters.get(state);
  if (!m) {
    m = {
      institutions: Object.fromEntries(INSTITUTION_KINDS.map((k) => [k, track()])) as Record<InstitutionKind, InstitutionTrack>,
      samples: [],
      trust: {
        heard: 0, witnessed: 0, fromRecord: 0, independentSupport: 0, sameSourceRepeat: 0, witnessRepeat: 0, confirmed: {}, refuted: {},
        speakerUp: 0, speakerDown: 0, mediatorUp: 0, mediatorDown: 0, noContact: 0,
        secondHeld: 0, switched: 0, thirdEvicted: 0, dropped: 0, twoHeldTicks: 0, twoHeldEnded: 0, recipeTried: 0, recipeFailed: 0,
      },
      returns: { rounds: 0, byRoute: {}, factorApplied: 0, factorAtMin: 0, factorAtMax: 0, choiceChanged: 0 },
      expectation: {
        formed: 0, strengthened: 0, evicted: 0, used: {}, watched: {}, legitUp: {}, legitDown: {}, sanctionUp: {}, holderGone: {},
        outOfReach: 0, pickedByExpectation: {}, pickedByW: {}, licenseFlippedComply: 0, licenseFlippedDefy: 0, leaderChanged: 0, orgGone: 0,
      },
      caps: { contactsOver: 0, storiesOver: 0, expectationsOver: 0, skillSummaryOver: 0, checks: 0 },
      crossTradesBeforePact: 0,
      lastIds: new Map(),
      lastSkillHolders: {},
    };
    meters.set(state, m);
  }
  return m;
}

/** 記録の種類ごとの数に1を足す */
export function bump(rec: Record<string, number>, key: string, n = 1): void {
  rec[key] = (rec[key] ?? 0) + n;
}

/**
 * 制度の一回の反復を数える。carrier は担い手、user は利用者（分からなければ null）。
 * pay：対価（paid=false は支払われなかった）
 */
export function observe(
  state: SimulationWorldState,
  kind: InstitutionKind,
  carrier: WorldAgent | null,
  user: WorldAgent | null,
  pay?: { coin: number; paid: boolean }
): void {
  const t = meterOf(state).institutions[kind];
  const tick = state.tick;
  if (t.firstTick < 0) {
    t.firstTick = tick;
    t.baseUntil = tick + BASE_WINDOW;
  }
  t.repeats++;
  t.lastTick = tick;
  if (t.labelTick < 0) t.repeatsBeforeLabel++;
  const gen = Math.max(carrier?.generation ?? -1, user?.generation ?? -1);
  if (tick <= t.baseUntil) t.baseGen = Math.max(t.baseGen, gen);
  else if (gen > t.baseGen && t.baseGen >= 0) t.afterGen++;
  if (carrier) t.carriers.add(carrier.id);
  if (user) t.users.add(user.id);
  if (pay) {
    if (pay.paid) {
      t.paid++;
      t.payTotal += pay.coin;
    } else t.unpaid++;
  }
}

/** 制度への反作用（制裁・拒否・不満・協定違反など） */
export function observeReaction(state: SimulationWorldState, kind: InstitutionKind, reaction: string, n = 1): void {
  bump(meterOf(state).institutions[kind].reactions, reaction, n);
}

/** 制度に名前・種類のラベルが付いた（最初の一回だけ残る） */
export function observeLabel(state: SimulationWorldState, kind: InstitutionKind): void {
  const t = meterOf(state).institutions[kind];
  if (t.labelTick < 0) t.labelTick = state.tick;
}

/* ─────────────── 崩壊と継承の標本 ─────────────── */

const SPECIES: readonly Species[] = ['human', 'highlander', 'abyssal'];
const zero = (): Record<Species, number> => ({ human: 0, highlander: 0, abyssal: 0 });
const SKILL_HOLD = 0.3;

function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = xs.slice().sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

/** 上限の確認：接触記憶8人・話題ごとの説2件・予期12件・技能要約は技能の数まで */
export const CAPS = { contacts: 8, stories: 2, expectations: 12 } as const;

/** SAMPLE_TICKS ごとに状態を読んで標本を取る（読むだけで、状態は変えない） */
export function sampleMeter(state: SimulationWorldState, tideLevel: number | null = null): void {
  if (state.tick % SAMPLE_TICKS !== 0) return;
  const m = meterOf(state);
  const pop = zero();
  const appeared = zero();
  const vanished = zero();
  const ages: Record<Species, number[]> = { human: [], highlander: [], abyssal: [] };
  const holders: Partial<Record<SkillId, number>> = {};
  const tongue = new Array(LANG_COUNT).fill(0);
  let bridges = 0;
  let interpretExpectations = 0;
  let contacts = 0;
  let ledgerEntries = 0;
  let raw = 0;
  let preserved = 0;
  let dwellings = 0;
  let maxGeneration = 0;
  const expectations: CollapseSample['expectations'] = {};
  const beliefs = { held: 0, twoStories: 0, confSum: 0, fidSum: 0, heardHeld: 0 };
  const trust = { moved: 0, hist: [0, 0, 0, 0, 0] };
  const ids = new Map<number, Species>();
  const caps = m.caps;
  caps.checks++;
  for (const a of state.agents) {
    ids.set(a.id, a.species);
    pop[a.species]++;
    if (!m.lastIds.has(a.id)) appeared[a.species]++;
    ages[a.species].push(a.age / Math.max(1, a.maxAge));
    maxGeneration = Math.max(maxGeneration, a.generation);
    for (const id in a.skills) if ((a.skills[id as SkillId]?.level ?? 0) >= SKILL_HOLD) holders[id as SkillId] = (holders[id as SkillId] ?? 0) + 1;
    const own = langOf(a);
    tongue[own]++;
    for (let l = 0 as LangId; l < LANG_COUNT; l = (l + 1) as LangId) {
      if (l !== own && understanding(a, l) >= PRACTICAL_UNDERSTANDING) {
        bridges++;
        break;
      }
    }
    if (a.expectations.some((e) => e.role === 'interpret')) interpretExpectations++;
    const roles = new Set<string>();
    const third = new Set<string>();
    for (const e of a.expectations) {
      const r = (expectations[e.role] ??= { total: 0, holders: 0, thirdParty: 0 });
      r.total++;
      roles.add(e.role);
      if (e.used === 0 && e.watched > 0) third.add(e.role);
    }
    for (const r of roles) expectations[r].holders++;
    for (const r of third) expectations[r].thirdParty++;
    for (const t of ['threat', 'vein', 'recipe'] as const) {
      const cur = a.knownMemories[t];
      if (!cur) continue;
      beliefs.held++;
      if (a.altMemories[t]) beliefs.twoStories++;
      if (cur.confidence !== undefined && cur.via !== 'witness') {
        beliefs.heardHeld++;
        beliefs.confSum += cur.confidence;
        beliefs.fidSum += cur.fidelity;
      }
    }
    for (const c of a.contacts) {
      if (c.trust === undefined) continue;
      trust.moved++;
      trust.hist[Math.min(4, Math.floor(c.trust * 5))]++;
    }
    contacts += a.contacts.length;
    ledgerEntries += a.ledger.length;
    raw += rawFoodTotal(a.larder);
    preserved += preservedFoodTotal(a.larder);
    if (a.dwelling) dwellings++;
    // 上限の確認
    if (a.contacts.length > CAPS.contacts) caps.contactsOver++;
    if (a.expectations.length > CAPS.expectations) caps.expectationsOver++;
    if (Object.keys(a.skills).length > SKILL_IDS.length) caps.skillSummaryOver++;
  }
  for (const [id, sp] of m.lastIds) if (!ids.has(id)) vanished[sp]++;
  m.lastIds = ids;
  const skillsLost: SkillId[] = [];
  for (const id in m.lastSkillHolders) if ((m.lastSkillHolders[id as SkillId] ?? 0) > 0 && !(holders[id as SkillId] ?? 0)) skillsLost.push(id as SkillId);
  m.lastSkillHolders = holders;
  const places = state.space.places;
  const L = state.commerce.ledger;
  const inst = state.learning.instances;
  const ageMedian = zero();
  for (const sp of SPECIES) ageMedian[sp] = median(ages[sp]);
  m.samples.push({
    tick: state.tick,
    pop,
    appeared,
    vanished,
    ageMedian,
    maxGeneration,
    skillHolders: holders,
    skillsLost,
    tongue,
    bridges,
    interpretExpectations,
    contacts,
    ledgerEntries,
    pactsAlive: L.pacts.filter((p) => p.broken === null).length,
    pactsBroken: L.pacts.filter((p) => p.broken !== null).length,
    records: state.infoRecords.length,
    food: { raw, preserved },
    materials: state.warehouse.materials,
    tideLevel,
    roads: state.roads.length,
    venues: state.venues.venues.length,
    dwellings,
    caves: places.filter((p) => p.kind === 'cave' || p.kind === 'pit').length,
    ruins: places.filter((p) => p.kind === 'ruin').length,
    territoriesRuined: state.territories.filter((t) => t.ruinTick !== null).length,
    concepts: {
      trial: inst.filter((i) => i.status === 'trial').length,
      established: inst.filter((i) => i.status === 'established').length,
      abandoned: inst.filter((i) => i.status === 'abandoned').length,
      orphaned: inst.filter((i) => i.status !== 'abandoned' && i.keeperId < 0).length,
    },
    expectations,
    beliefs,
    trust,
  });
}

/** 説の上限の確認（二説の保持を書き換えた時に呼ぶ） */
export function checkStoryCap(state: SimulationWorldState, held: number): void {
  if (held > CAPS.stories) meterOf(state).caps.storiesOver++;
}
