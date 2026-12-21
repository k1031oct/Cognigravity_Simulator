/**
 * 概念の創発（第2段階。docs/learning-cycle-spec-2026-12-10.md 10章）
 *
 * 概念を直接置かず、概念が生まれる条件を置く。
 * - 駆動部：自分の問題の記憶に、解消されないまま似た失敗（S≧0.75）が3つ以上溜まった人のうち、実効の知性の高い人が
 *   個別の失敗ではなく「欠けている機能」を抽象する（失敗の構造の型から部品の組み合わせを選ぶ）
 * - 概念は既存の部品（原始操作）の組み合わせ：場所に溜める・役割に委ねる・物に持たせる・時刻を決めて集まる・印をつける・書き残す。
 *   効き目は概念の種類ではなく、持っている部品の組み合わせで決まる（部品が欠けた変異は効かないことがある）
 *     場所に溜める×物に持たせる＝担い手が野から集めて溜め（動機が飢えなら食料を、飢えた近くの人が食べる。傷・毒なら薬草を、近くの治療者が使う）
 *     役割に委ねる×時刻を決めて集まる＝決まった日に近くの治療者が集まり、経済をまたいで1人多く診る
 *     印をつける＝印を知っている人は、印の近くで毒を浴びる量が減る
 *     書き残す×場所に溜める＝患者が利用者評価を入れておき、通りがかった治療者（同じ系譜の人）が読む
 * - 試行と淘汰：一人が安く試し、試しの期間（300tick）に実際に使われ（3回以上）、動機になった失敗（同じ単位・同じ構造の型）が
 *   近く（集落の半径）で、世界全体の変化と比べて人数あたり2割以上減れば定着して名前が付き（行いとして語られる）、そうでなければ廃れる
 * - 名前の付いた概念は評価として語られ（ConceptViews）、複数の出所から良い評価に行き当たった人や、同じ失敗を抱えた人が
 *   自分の近くに真似て立てる。聞き取りが不正確だと部品が1つ入れ替わり、集落ごとの変異になる
 * 試行の実行はこのモジュールの実体（ConceptInstance）で行い、既存の建築・職業の仕組みとはまだつないでいない。
 */

import { noteCausal, observeConcept, observeLabel } from './EmergenceMeter';
import { reachableBands } from './Harvesting';
import { bandAt } from '../models/Geography';
import { aliveById } from './InstitutionExpectation';
import { isSocialBeing } from '../models/SpeciesSociety';
import { noteFood } from './FoodSources';
import { isNativeUnit, isSpatialUnit } from '../models/LearningTypes';
import { runNativeStore, runStrandedGathering } from './NativeConcepts';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import {
  STRUCT_CHAIN,
  STRUCT_CONTENTION,
  STRUCT_DEPLETION,
  STRUCT_THRESHOLD,
  VECTOR_DIMS,
  type Concept,
  type ConceptInstance,
  type ConceptPrimitive,
} from '../models/LearningTypes';
import { territoryDistance } from '../data/territories';
import { getSpeciesDefinition, harvestProduct } from '../models/EcosystemGrid';
import { MATCH_THRESHOLD, dominantStruct, learningOf, problemSimilarity } from './LearningVectors';
import { reportDeed } from './Renown';
import { experienceConcept, fadeViews, nameConcept } from './ConceptViews';
import { sightReach } from './space/Sight';
import { bumpInfoLearn } from './InfoLearnMeter';
import { processConceptTalk } from './ConceptSpread';
import { satisfyDesire } from './Desires';
import { runClothingStore } from './NecessityConcepts';

/** 欠けている機能を抽象できる実効の知性 */
export const CONCEPT_INTELLECT = 0.3;
/** 欠落とみなす、解消されない似た失敗の数 */
const CLUSTER_MIN = 3;
/** 見直しの間隔（人ごとにずれる） */
const CONCEPT_REVIEW = 50;
/** 試しの期間と、次に思いつけるまで */
const TRIAL_TICKS = 300;
const COOLDOWN_TICKS = 600;
/** 定着とみなす失敗の減り（人数あたり、試す前の何割未満か） */
const ESTABLISH_RATIO = 0.8;
/** 蓄え場の容量と、担い手が1回に集める手間 */
const CACHE_CAP = 5;
const CACHE_EFFORT = 0.4;
/** 飢えた人が溜め場から1回に食べる量と、飢えとみなす食料値 */
const CACHE_MEAL = 0.3;
const HUNGRY = 20;
/** 定着の判定に要る、試す前の失敗の件数と、試しの間に使われた回数（使われずに失敗が減っても、その概念の効き目ではない） */
const MIN_EVIDENCE = 3;
const MIN_USES = 3;
/** 当番の治療日の間隔（医療の見直し5tickの倍数） */
export const CARE_DAY_INTERVAL = 20;
/** 毒場の印の守り（毒を浴びる量の倍率）と、守りが続く長さ */
export const MARK_GUARD_FACTOR = 0.6;
const MARK_GUARD_TICKS = 12;
/** 担い手のいない実体が、使われないまま廃れるまで */
const ORPHAN_FADE_TICKS = 600;

const PRIMITIVE_ORDER: readonly ConceptPrimitive[] = ['store_at_place', 'delegate_role', 'carry_object', 'gather_on_schedule', 'mark', 'record'];
const PRIMITIVE_LABEL: Record<ConceptPrimitive, string> = {
  store_at_place: '溜め場',
  delegate_role: '当番',
  carry_object: '運び物',
  gather_on_schedule: '集いの日',
  mark: '印',
  record: '書き付け',
};
/** 失敗の構造の型 → 欠けている機能を埋める部品の組み合わせ */
const MOTIVE_PRIMITIVES: Record<number, ConceptPrimitive[]> = {
  [STRUCT_DEPLETION]: ['store_at_place', 'carry_object'],
  [STRUCT_CONTENTION]: ['delegate_role', 'gather_on_schedule'],
  [STRUCT_THRESHOLD]: ['mark', 'store_at_place'],
  [STRUCT_CHAIN]: ['record', 'store_at_place'],
};
const KNOWN_NAMES: Record<string, string> = {
  'carry_object+store_at_place': '薬草の蓄え場',
  'delegate_role+gather_on_schedule': '治療の当番日',
  'mark+store_at_place': '毒場の印',
  'record+store_at_place': '治療の意見箱',
};

const has = (c: Concept, p: ConceptPrimitive): boolean => c.primitives.includes(p);
const keyOf = (ps: ConceptPrimitive[]): string => [...ps].sort().join('+');
export function conceptName(c: Concept): string {
  const key = keyOf(c.primitives);
  if (key === 'carry_object+store_at_place' && c.motiveUnit === 'hunger') return '食料の溜め場';
  // 曝露が動機の溜め場は、衣の材を溜める（必需品の概念）
  if (c.primitives.includes('store_at_place') && c.primitives.includes('carry_object') && c.motiveUnit === 'exposure') return '衣の材の溜め場';
  // 海・山の民の生理が動機の概念は、溜めるもの・集う理由で呼ばれる
  const u = c.motiveUnit;
  if (c.primitives.includes('store_at_place') && (u === 'murk' || u === 'shed')) return c.primitives.includes('carry_object') ? '濁りの溜め場' : '濁りの吐き場';
  if (c.primitives.includes('store_at_place') && u === 'vow') return c.primitives.includes('carry_object') ? '共有の置き場' : '持たずの置き場';
  if (key === 'delegate_role+gather_on_schedule' && (u === 'tide' || u === 'weather')) return '潮見の集い';
  if (c.primitives.includes('mark') && u === 'overmist') return '霧場の印';
  return KNOWN_NAMES[key] ?? `${c.primitives.map((p) => PRIMITIVE_LABEL[p]).join('と')}の仕組み`;
}

function hash01(a: number, b: number): number {
  let h = Math.imul(a ^ Math.imul(b, 0x9e3779b1), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 概念の実体が働き、効き目を測る範囲（集落の基本の半径 250m） */
export const conceptRadius = (state: SimulationWorldState): number => territoryDistance(state.scale, 'settlementRadius');

function conceptOf(state: SimulationWorldState, id: number): Concept | undefined {
  return state.learning.concepts.find((c) => c.id === id);
}

/**
 * 本人が実体をいま目にしているか（既存の視界：施設として気づける距離 sightReach 'facility'。霧で縮み、遮られれば耳だけ）。2026-12-20 その11
 */
export function seesInstance(state: SimulationWorldState, a: WorldAgent, inst: ConceptInstance): boolean {
  return Math.hypot(inst.x - a.x, inst.y - a.y) <= sightReach(state, a, 'facility', inst.x, inst.y);
}

/** 本人が実体を知っているか：いま目にしているか、その概念を自分で使った（直接の評価がある） */
function knowsInstance(state: SimulationWorldState, a: WorldAgent, inst: ConceptInstance): boolean {
  return seesInstance(state, a, inst) || a.learning?.conceptViews.get(inst.conceptId)?.basis === 'direct';
}

/**
 * (x, y) の近くで動いている、部品 ps を全部持つ概念の実体のうち、本人 a が知っているもの（近い順・id 順の最初）。
 * how='see'：いま目にしている実体だけ（使う時）。how='know'：目にしているか、自分で使ったことのある概念の実体（あるかを思い浮かべる時）。
 * 2026-12-20 その11 から、世界の実体の一覧から本人の知らない実体を拾わない
 */
export function instanceNear(state: SimulationWorldState, a: WorldAgent, x: number, y: number, ps: ConceptPrimitive[], how: 'see' | 'know'): ConceptInstance | null {
  const r = conceptRadius(state);
  let best: ConceptInstance | null = null;
  let bestD = Infinity;
  let unknown = false;
  for (const inst of state.learning.instances) {
    if (inst.status === 'abandoned') continue;
    const c = conceptOf(state, inst.conceptId);
    if (!c || !ps.every((p) => has(c, p))) continue;
    const d = Math.hypot(inst.x - x, inst.y - y);
    if (d > r || d >= bestD) continue;
    if (!(how === 'see' ? seesInstance(state, a, inst) : knowsInstance(state, a, inst))) {
      unknown = true;
      continue;
    }
    best = inst;
    bestD = d;
  }
  if (!best && unknown) bumpInfoLearn(state, `概念の実体:近くにあったが本人が${how === 'see' ? '目にしていない' : '知らない'}（使わない・ないと思う）`);
  return best;
}

/* ─────────────────────── 効き目（部品の組み合わせ） ─────────────────────── */

export function useInstance(state: SimulationWorldState, inst: ConceptInstance, route: string, users: readonly WorldAgent[]): void {
  // 測定器：概念の実体が使われた。利用者は呼び出し側で確定している個体だけ、担い手は実体の担い手（生きていれば）。
  // どちらも分からなければ経路名で未接続に数える（EmergenceMeter。2026-12-14 修正指示 4章）
  const carrier = inst.keeperId >= 0 ? aliveById(state).get(inst.keeperId) ?? null : null;
  observeConcept(state, inst.conceptId, conceptOf(state, inst.conceptId)?.named ?? false, route, users, carrier);
  inst.uses++;
  inst.lastUseTick = state.tick;
}

/** 薬草の蓄え場から薬草を取る（治療者の近くに、溜め場×運び物を持つ実体があれば） */
export function drawConceptHerbs(state: SimulationWorldState, healer: WorldAgent, amount: number): boolean {
  if (!state.learning.enabled) return false;
  const inst = instanceNear(state, healer, healer.x, healer.y, ['store_at_place', 'carry_object'], 'see');
  const motive = conceptOf(state, inst?.conceptId ?? -1)?.motiveUnit;
  if (!inst || inst.stock < amount || motive === 'hunger' || motive === 'exposure' || (motive !== undefined && (isNativeUnit(motive) || isSpatialUnit(motive)))) return false;
  inst.stock -= amount;
  useInstance(state, inst, 'herb_store', [healer]);
  experienceConcept(state, healer, inst.conceptId, 1);
  return true;
}

/**
 * 当番の治療日：患者が目にしている当番×集いの日の実体が、その実体の決めた日（立てた時から CARE_DAY_INTERVAL ごと。
 * 2026-12-20 その11 から世界の tick%20 ではない）の診る巡り（roundTicks の内）にあれば、その実体
 */
export function careDayInstance(state: SimulationWorldState, patient: WorldAgent, roundTicks: number): ConceptInstance | null {
  if (!state.learning.enabled) return null;
  const inst = instanceNear(state, patient, patient.x, patient.y, ['delegate_role', 'gather_on_schedule'], 'see');
  return inst && isGatherDay(state, inst, roundTicks) ? inst : null;
}

/** 実体の決めた集いの日か（実体を立てたティックから数える。巡りの間隔 roundTicks の内の最初の巡りを、その日の巡りとする） */
export function isGatherDay(state: SimulationWorldState, inst: ConceptInstance, roundTicks: number): boolean {
  return (state.tick - inst.foundedTick) % CARE_DAY_INTERVAL < roundTicks;
}

/** 実体の見回りの番か（実体を立てたティックから数えて every ごと、その中の phase。世界の tick の位相ではない） */
const instancePhase = (state: SimulationWorldState, inst: ConceptInstance, every: number, phase: number): boolean => (state.tick - inst.foundedTick) % every === phase;

/** 毒場の印に守られているか（毒を浴びる量の倍率） */
export function markGuard(a: WorldAgent, tick: number): number {
  return a.learning && a.learning.markGuardUntil > tick ? MARK_GUARD_FACTOR : 1;
}

/**
 * 蓄え場の担い手が野から集める（溜め場×運び物。飢えが動機なら rawFood、傷・毒なら herbs）。
 * 集める帯域は、担い手 keeper の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・道しるべ・修繕・補強・自立欲の採取・SelfProvision・goHarvest と同じ既存の判定。
 * 新しい半径・閾値・移動や旅・記憶・在庫は置いていない）だけ。手の届く帯域にその産出物の種がなければ、生態系の減少・inst.stock の変化・担い手の体力消費のどれも起こさない。
 * 手の届く帯域だった場合の既存の扱い（量0でも体力を1使う・inst.stock を CACHE_CAP で切る）と値は変えていない。
 * 未接続：生態系のパッチは帯域の中の個々のx位置を持たない／担い手が実体 inst の場所自体に在場しているか／CACHE_CAP で切れて蓄えに入らなかった分は生態系から減ったまま行き先がない。
 * 測定は cacheForage: のキーで数える（判断には戻さない）。
 */
function forageForCache(state: SimulationWorldState, inst: ConceptInstance, keeper: WorldAgent, product: 'rawFood' | 'herbs'): void {
  const mk = `cacheForage:${product}:`;
  const reach = reachableBands(keeper);
  const defs = state.ecosystem.species.map((sp) => ({ sp, d: getSpeciesDefinition(sp.speciesId) })).filter(({ d }) => d.product === product);
  const inReach = defs.some(({ d }) => reach.includes(d.band));
  const biomass = (inside: boolean): number => defs.reduce((t, { sp, d }) => (reach.includes(d.band) === inside ? t + sp.patches.reduce((v, x) => v + x, 0) : t), 0);
  const out0 = biomass(false);
  const stock0 = inst.stock;
  const energy0 = keeper.energy;
  noteCausal(state, `${mk}試みた延べ（種族）:${keeper.species}`);
  noteCausal(state, `${mk}試みた延べ（本人の帯域）:${bandAt(keeper.x, keeper.y)}`);
  noteCausal(state, `${mk}手の届く帯域に${product}の種が${inReach ? '含まれていた' : '含まれていなかった'}`);
  if (!inReach) {
    // 手の届く帯域にその産出物の種がない：何も採らず、蓄えも体力も動かさない
    noteCausal(state, `${mk}手の届く範囲になく集めなかった`);
    if (biomass(false) < out0 - 1e-9 || inst.stock !== stock0 || keeper.energy !== energy0) noteCausal(state, `${mk}範囲外で起きた:生態系減少・蓄え・体力`);
    return;
  }
  const got = harvestProduct(
    state.ecosystem,
    product,
    CACHE_EFFORT,
    (id, amount) => noteCausal(state, `${mk}採れた種の帯域別内訳（本人の帯域:種の帯域）:${bandAt(keeper.x, keeper.y)}:${getSpeciesDefinition(id).band}`, amount),
    reach
  );
  inst.stock = Math.min(CACHE_CAP, inst.stock + got);
  keeper.energy -= 1;
  if (biomass(false) < out0 - 1e-9) noteCausal(state, `${mk}範囲外で起きた:生態系減少・蓄え・体力`);
  if (got <= 0) {
    noteCausal(state, `${mk}手の届く範囲だったが量0だった`);
    return;
  }
  noteCausal(state, `${mk}採れた件数（種族）:${keeper.species}`);
  noteCausal(state, `${mk}採れた件数（本人の帯域）:${bandAt(keeper.x, keeper.y)}`);
  noteCausal(state, `${mk}採れた量（計）`, got);
  const lost = stock0 + got - inst.stock;
  if (lost > 1e-9) noteCausal(state, `${mk}上限で切れて蓄えに入らなかった量（計。生態系からは減ったまま）`, lost);
}

function runEffects(state: SimulationWorldState, byId: Map<number, WorldAgent>): void {
  const r = conceptRadius(state);
  for (const inst of state.learning.instances) {
    // 実体ごとの見回り（立てた時から10ティックごと。2026-12-20 その11 から世界の tick%10 ではない）
    if (inst.status === 'abandoned' || !instancePhase(state, inst, 10, 0)) continue;
    const c = conceptOf(state, inst.conceptId);
    const keeper = byId.get(inst.keeperId);
    if (!c) continue;
    // 海・山の民の生理が動機の溜め場は、野からではなく、近くの者の濁り・持ち物を溜める（NativeConcepts）
    if (has(c, 'store_at_place') && isNativeUnit(c.motiveUnit)) {
      runNativeStore(state, inst, c, keeper, has(c, 'carry_object'));
    } else if (has(c, 'store_at_place') && has(c, 'carry_object') && c.motiveUnit === 'exposure') {
      // 曝露が動機の溜め場×運び物：担い手が自分の種族の衣の材を溜め、身をさらしている同じ種族の近くの者がそこで衣を仕立てる
      runClothingStore(state, inst, c, keeper, r);
    } else if (has(c, 'store_at_place') && has(c, 'carry_object')) {
      // 溜め場×運び物：担い手が野から集めて溜める（飢えが動機なら食料、傷・毒なら薬草）。飢えた近くの人は溜め場から食べる
      const food = c.motiveUnit === 'hunger';
      if (keeper && inst.stock < CACHE_CAP && keeper.energy > 30) forageForCache(state, inst, keeper, food ? 'rawFood' : 'herbs');
      if (food) {
        for (const a of state.agents) {
          if (inst.stock < CACHE_MEAL) break;
          // 溜めた食料は三種族の社会の者が食べる（docs/threat-society-spec-2026-12-13.md）。
          // 食べるのは、溜め場を自分の目で見ている飢えた者（2026-12-20 その11。半径の内にいるだけでは配られない）
          if (!isSocialBeing(a) || a.satiety >= HUNGRY || Math.hypot(a.x - inst.x, a.y - inst.y) > r) continue;
          if (!seesInstance(state, a, inst)) {
            bumpInfoLearn(state, '概念の効き目:溜め場の近くで飢えていたが溜め場を目にしていない（食べない）');
            continue;
          }
          bumpInfoLearn(state, '概念の効き目:溜め場を目にした飢えた者が食べた');
          inst.stock -= CACHE_MEAL;
          noteFood(state, a, 'cache', CACHE_MEAL);
          a.satiety = Math.min(100, a.satiety + 50 * CACHE_MEAL);
          useInstance(state, inst, 'food_cache', [a]);
          experienceConcept(state, a, c.id, 1);
        }
      }
    }
    // 印：印を知っている（良い評価を持つ）人は、印の近くで毒を浴びる量が減る
    if (has(c, 'mark')) {
      for (const a of state.agents) {
        if (!isSocialBeing(a) || Math.hypot(a.x - inst.x, a.y - inst.y) > r) continue;
        const v = a.learning?.conceptViews.get(c.id);
        if (a !== keeper && (!v || v.value <= 0)) continue;
        // 印に守られるのは、印をいま目にしている者だけ（2026-12-20 その11）
        if (!seesInstance(state, a, inst)) {
          bumpInfoLearn(state, '概念の効き目:印を知っているが目にしていない（守られない）');
          continue;
        }
        bumpInfoLearn(state, '概念の効き目:印を目にして守られた');
        learningOf(a).markGuardUntil = state.tick + MARK_GUARD_TICKS;
        useInstance(state, inst, 'mark', [a]);
        if (a.saltLevel < 25 && a.etherealness < 25) experienceConcept(state, a, c.id, 0.5);
      }
    }
    // 当番×集いの日が、潮のずれ・風化の停滞を動機に立った：取り残された海・山の民が集い、休んで帰る力を取り戻す
    if (has(c, 'delegate_role') && has(c, 'gather_on_schedule') && (c.motiveUnit === 'tide' || c.motiveUnit === 'weather') && instancePhase(state, inst, CARE_DAY_INTERVAL, 0)) {
      runStrandedGathering(state, inst, c);
    }
  }
}

/* ─────────────────────── 欠落の検知と発明 ─────────────────────── */

/** 解消されない失敗のクラスタ（いちばん大きいもの）。CLUSTER_MIN に届かなければ null */
export function unresolvedCluster(a: WorldAgent, intellect: number): { struct: number; size: number; unit: string } | null {
  const ps = (a.learning?.problems ?? []).filter((p) => !p.resolved);
  let best: { struct: number; size: number; unit: string } | null = null;
  for (const p of ps) {
    const members = ps.filter((q) => problemSimilarity(p.vec, q.vec, intellect) >= MATCH_THRESHOLD);
    if (members.length < CLUSTER_MIN || (best && members.length <= best.size)) continue;
    const mean = new Array<number>(VECTOR_DIMS).fill(0);
    for (const m of members) for (let i = 0; i < VECTOR_DIMS; i++) mean[i] += m.vec[i] / members.length;
    best = { struct: dominantStruct(mean), size: members.length, unit: p.unit };
  }
  return best;
}

/**
 * 動機になった失敗（同じ単位・同じ構造の型）のうち、本人が自分で経験したか、その場で見た（seenFailures）もので、
 * 実体の近く（集落の半径）で from〜to に起きた件数。2026-12-20 その11 から、世界の失敗の記録・人数（全体・半径内）は使わない
 */
function failuresSeen(state: SimulationWorldState, who: WorldAgent, x: number, y: number, c: Concept, from: number, to: number): number {
  const r = conceptRadius(state);
  let n = 0;
  for (const f of who.learning?.seenFailures ?? []) {
    if (f.tick > from && f.tick <= to && f.unit === c.motiveUnit && f.struct === c.motiveStruct && Math.hypot(f.x - x, f.y - y) <= r) n++;
  }
  return n;
}

/** 概念の実体を一つ立てる（担い手の住まいに） */
export function foundInstance(state: SimulationWorldState, keeper: WorldAgent, c: Concept): ConceptInstance {
  const lw = state.learning;
  const x = keeper.homeX;
  const y = keeper.homeY;
  const inst: ConceptInstance = {
    id: lw.nextId++,
    conceptId: c.id,
    keeperId: keeper.id,
    x,
    y,
    foundedTick: state.tick,
    trialUntil: state.tick + TRIAL_TICKS,
    // 立てる前の失敗は、立てた本人が経験した・見た分（2026-12-20 その11）
    failuresBefore: failuresSeen(state, keeper, x, y, c, state.tick - TRIAL_TICKS, state.tick),
    failuresAfter: 0,
    status: 'trial',
    // 人数・世界全体の比較は使わない（型の互換のために 0 を置く）
    popBefore: 0,
    worldFailuresBefore: 0,
    worldPopBefore: 0,
    stock: 0,
    box: [],
    uses: 0,
    lastUseTick: state.tick,
    nearChange: null,
    worldChange: null,
  };
  lw.instances.push(inst);
  c.instances++;
  lw.stats.conceptsTried++;
  state.speciesSociety.conceptTried[keeper.species]++;
  learningOf(keeper).conceptCooldownUntil = state.tick + COOLDOWN_TICKS;
  experienceConcept(state, keeper, c.id, 0.5);
  return inst;
}

/** 新しい概念を思いつく：失敗の構造の型から部品を選ぶ。知性が足りないと部品を1つ取り違える */
function invent(state: SimulationWorldState, a: WorldAgent, struct: number, unit: string, intellect: number): Concept {
  const lw = state.learning;
  const ps = [...(MOTIVE_PRIMITIVES[struct] ?? MOTIVE_PRIMITIVES[STRUCT_DEPLETION])];
  if (hash01(a.id, state.tick) < 0.6 - intellect) {
    const others = PRIMITIVE_ORDER.filter((p) => !ps.includes(p));
    ps[1] = others[Math.floor(hash01(a.id ^ 0x51ed, state.tick) * others.length)];
  }
  const c: Concept = {
    id: lw.nextId++,
    primitives: ps,
    motiveUnit: unit as Concept['motiveUnit'],
    motiveStruct: struct,
    inventorId: a.id,
    inventor: { intellect, innate: a.innateIntellect, sex: a.sex, generation: a.generation, motherId: a.motherId, fatherId: a.fatherId },
    inventorSpecies: a.species,
    parentId: null,
    name: null,
    bornTick: state.tick,
    instances: 0,
    named: false,
    abandoned: 0,
  };
  lw.concepts.push(c);
  return c;
}

function reviewInventor(state: SimulationWorldState, a: WorldAgent): void {
  const L = a.learning;
  if (!L || state.tick < L.conceptCooldownUntil) return;
  const intellect = a.effectiveIntellect;
  if (intellect < CONCEPT_INTELLECT) return;
  const cluster = unresolvedCluster(a, intellect);
  if (!cluster) return;
  state.learning.stats.clustersDetected++;
  if (instanceNear(state, a, a.homeX, a.homeY, MOTIVE_PRIMITIVES[cluster.struct] ?? [], 'know')) return;
  foundInstance(state, a, invent(state, a, cluster.struct, cluster.unit, intellect));
}

/* ─────────────────────── 試しの終わりと担い手の交代 ─────────────────────── */

/**
 * 試しの終わりの見届け（2026-12-20 その11）：見届けるのは今の担い手で、担い手が自分で経験した・その場で見た動機の失敗
 * （seenFailures）が、立てる前（failuresBefore。立てた人が見た分）と比べて ESTABLISH_RATIO 未満に減り、使われた回数が足りれば定着する。
 * 半径の内の人数・世界全体の失敗の変化（世界の集計）とは比べない。担い手がいなければ、引き継ぐ人が現れるまで見届けを待つ
 * （引き継ぐ人が現れないまま長く使われなければ succeed が廃れさせる）
 */
function settleTrial(state: SimulationWorldState, inst: ConceptInstance, byId: Map<number, WorldAgent>): void {
  const c = conceptOf(state, inst.conceptId);
  if (!c) return;
  const st = state.learning.stats;
  const keeper = byId.get(inst.keeperId);
  if (!keeper) {
    bumpInfoLearn(state, '概念の見届け:担い手がおらず見届けを待った（延べ）');
    return;
  }
  inst.failuresAfter = failuresSeen(state, keeper, inst.x, inst.y, c, inst.foundedTick, state.tick);
  const nearChange = (inst.failuresAfter + 1) / (inst.failuresBefore + 1);
  inst.nearChange = nearChange;
  inst.worldChange = null;
  if (inst.failuresBefore >= MIN_EVIDENCE && inst.uses >= MIN_USES && nearChange < ESTABLISH_RATIO) {
    inst.status = 'established';
    bumpInfoLearn(state, '概念の見届け:担い手が見た失敗の減りで定着した');
    // 定着を見届けた担い手は、この概念を名で呼ぶ（名の中身は部品と動機からの既存の呼び名）
    if (!c.named) {
      c.named = true;
      observeLabel(state, 'concept');
      c.name = conceptName(c);
      st.conceptsNamed++;
      state.speciesSociety.conceptNamed[keeper.species]++;
      bumpInfoLearn(state, '概念の命名:定着を見届けた担い手が名を付けた（初めて）');
      reportDeed(state, keeper, 'founding', 2, `#${keeper.id}が「${c.name}」を始めた`);
      // 名付けたい欲（秩序と伝達）は、名を付けることで満たされる
      satisfyDesire(state, keeper, 'order');
    }
    experienceConcept(state, keeper, c.id, 1);
    nameConcept(state, keeper, c.id);
  } else {
    bumpInfoLearn(state, inst.failuresBefore < MIN_EVIDENCE ? '概念の見届け:立てる前に見た失敗が足りず廃れた' : inst.uses < MIN_USES ? '概念の見届け:使われた回数が足りず廃れた' : '概念の見届け:担い手が見た失敗が減らず廃れた');
    abandon(state, inst);
    experienceConcept(state, keeper, c.id, -1);
  }
}

/**
 * 担い手が亡くなった実体は、近くに住んでいて、その実体をいま目にしていて、自分で良い評価を持つ人が引き継ぐと決める
 * （2026-12-20 その11：決めた人のうち、実体にいちばん近い人が先に手をかける。住人どうしの評価を世界が比べて選ぶことはしない）。
 * いなければ担い手のないまま場所に残り（印・箱・集いの日は働き続ける）、長く使われなければ廃れる
 */
function succeed(state: SimulationWorldState, inst: ConceptInstance, byId: Map<number, WorldAgent>): void {
  if (inst.keeperId >= 0 && byId.has(inst.keeperId)) return;
  const r = conceptRadius(state);
  let next: WorldAgent | null = null;
  let nextD = Infinity;
  for (const a of state.agents) {
    if (!isSocialBeing(a) || a.workCapacity <= 0 || Math.hypot(a.homeX - inst.x, a.homeY - inst.y) > r) continue;
    const v = a.learning?.conceptViews.get(inst.conceptId);
    if (!v || v.value <= 0) continue;
    if (!seesInstance(state, a, inst)) continue;
    const d = Math.hypot(a.x - inst.x, a.y - inst.y);
    if (!next || d < nextD || (d === nextD && a.id < next.id)) {
      next = a;
      nextD = d;
    }
  }
  if (next) bumpInfoLearn(state, '概念の担い手:実体を目にした住人が引き継いだ');
  inst.keeperId = next ? next.id : -1;
  if (!next && state.tick - inst.lastUseTick > ORPHAN_FADE_TICKS) abandon(state, inst);
}

function abandon(state: SimulationWorldState, inst: ConceptInstance): void {
  inst.status = 'abandoned';
  const c = conceptOf(state, inst.conceptId);
  if (c) c.abandoned++;
  state.learning.stats.conceptsAbandoned++;
  const inventor = c ? state.agents.find((x) => x.id === c.inventorId) : undefined;
  const sp = c?.inventorSpecies ?? inventor?.species;
  if (sp) state.speciesSociety.conceptAbandoned[sp]++;
}

/**
 * 失敗が起きた：近くに同じ構造の型を動機とする概念の実体があり、その概念を知っている人には「効かなかった」経験になる。
 * 2026-12-20 その11 から、本人が知っている実体（いま目にしているか、自分で使った概念の実体）だけ
 */
export function noteFailureNearConcepts(state: SimulationWorldState, a: WorldAgent, struct: number): void {
  const views = a.learning?.conceptViews;
  if (!views || views.size === 0) return;
  const r = conceptRadius(state);
  for (const inst of state.learning.instances) {
    if (inst.status === 'abandoned' || !views.has(inst.conceptId)) continue;
    const c = conceptOf(state, inst.conceptId);
    if (!c || c.motiveStruct !== struct || Math.hypot(inst.x - a.x, inst.y - a.y) > r) continue;
    if (!knowsInstance(state, a, inst)) {
      bumpInfoLearn(state, '概念の評価:失敗の近くの実体を本人が知らない（下げない）');
      continue;
    }
    bumpInfoLearn(state, '概念の評価:知っている実体の近くで失敗して下げた');
    experienceConcept(state, a, c.id, -1);
  }
}

/* ─────────────────────── 毎ティック ─────────────────────── */

/** 毎ティック呼ぶ（学習の伝播の後） */
export function processConcepts(state: SimulationWorldState, byId: Map<number, WorldAgent>): void {
  const lw = state.learning;
  if (!lw.enabled) return; // （静寂期は観測ラベル。人間が0でも止めない。docs/human-emergence-causal-repair-spec-2026-12-14.md）
  runEffects(state, byId);
  for (const inst of lw.instances) {
    if (inst.status === 'abandoned') continue;
    if (instancePhase(state, inst, 10, 5)) succeed(state, inst, byId);
    if (inst.status === 'trial' && state.tick >= inst.trialUntil) settleTrial(state, inst, byId);
  }
  if (lw.instances.length > 0 && state.tick % 100 === 0) lw.instances = lw.instances.filter((i) => i.status !== 'abandoned');
  const phase = state.tick % CONCEPT_REVIEW;
  for (const a of state.agents) {
    if (!isSocialBeing(a) || !a.learning || a.id % CONCEPT_REVIEW !== phase) continue;
    fadeViews(a);
    reviewInventor(state, a);
  }
  processConceptTalk(state, byId);
}

export { conceptOf };
