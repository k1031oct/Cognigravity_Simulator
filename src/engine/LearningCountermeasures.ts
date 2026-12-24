/**
 * 要因と対策の候補（身体・医療ドメイン。docs/learning-cycle-spec-2026-12-10.md 2〜3章）
 *
 * 要因候補は問題ベクトルと見えるもの（物資がなかった・治せる人がいなかった・住まいの帯域など）から点を付けて並べる。
 * 思いつける候補の数は知性で決まり（1 + floor(3×知性)）、知性が低いほど「巡り合わせ（操作できない要因）」を上位に置く。
 * 対策は既存の仕組みに実際に効く行動で、成否は確率で振らず、窓の終わりの問題ベクトルの前後比較で決まる。
 */

import { partsTaker, reachableBands } from './Harvesting';
import { isAt, notePrayer, venueAt } from './Venues';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import {
  STRUCT_CONTENTION,
  UNIT_INDEX,
  type CountermeasureId,
  type FactorId,
  type ProblemUnit,
  type ProblemVector,
} from '../models/LearningTypes';
import { clamp } from '../utils/math';
import { noteCausal } from './EmergenceMeter';
import { kirimizuAt, kirimizuPlaceOf, takeKirimizuAt } from './KirimizuPlaces';
import { noteConsumed, noteEmptyAt, noteOthersMoved, placesDropped, snapshotPlaces } from './KirimizuMeter';
import { departOnExcursion, excursionHeldBack } from '../models/AgentBehavior';
import { noteSnapshot } from './IgnitionFunnel';
import { getSpeciesDefinition, harvestProduct, takeFood } from '../models/EcosystemGrid';
import { bandAt, nearestInLevels, terrainLevelAt } from '../models/Geography';
import { MEDICAL_JOBS, careSkillOf, careJobsFor } from './Medicine';
import { learnFrom, learnTrade, skillLevel } from './Skills';
import type { JobId } from '../data/ecologyAndIndustries';
import { rememberedDeedBy, rememberedPersonIds } from './Renown';
import { perceivesPerson } from './InterpreterSense';
import { clearReach } from './space/Sight';
import { bumpInfoLearn } from './InfoLearnMeter';
import { learningOf } from './LearningVectors';
import { isNativeUnit, isSpatialUnit } from '../models/LearningTypes';
import { executeSpatialCountermeasure, spatialCandidates } from './space/SpatialCountermeasures';
import { sawCover } from './space/SightChoices';
import { isSocialBeing, noteTrade } from '../models/SpeciesSociety';
import { infoDistance } from '../data/informationChannels';
import { nearbyAgents } from './InformationPropagation';
import { buyFood, buyGood } from './Trade';
import { buildDwelling, makeClothing } from './Exposure';

export interface Candidate {
  factor: FactorId;
  counter: CountermeasureId;
  score: number;
}

const FACTOR_LABEL: Record<FactorId, string> = {
  skill: '腕が足りない',
  supply: '薬が足りない',
  weakness: '体が弱っている',
  no_care: '治してもらえていない',
  no_healer: '治せる人がいない',
  place: '毒の場所に住んでいる',
  exposure: '身を守る物がない',
  hunger: '食べていない',
  fate: '巡り合わせ',
  held_murk: '濁りを抱え込んだ',
  tide_misread: '潮を読み違えた',
  far_from_home: '故郷から離れ過ぎた',
  possession: '持ち物を持った',
  no_cover: '身を覆う衣や住まいがない',
  no_landmark: '目印がない',
  unknown_ground: '道を知らない',
  thick_air: '霧や風が強い',
  voice_fades: '声は残らない',
  loose_load: '荷の縛りが甘い',
  heavy_load: '荷が重すぎる',
  weak_ground: '穴が崩れかけている',
  dug_too_deep: '掘り過ぎた',
  blurred_sight: 'ぼんやりとしか見ていない',
  rubble: '土砂が塞いでいる',
  too_much_alone: '一人では掘り切れない',
  spent_strength: '力を使い過ぎている',
  deep_hole: '深い穴に近づいた',
  worn_out: '傷んだまま使っている',
  rough_use: '手荒く使っている',
  den_near: '獣の巣の縄張りに入っている',
  den_alive: '獣が巣に住み着いている',
  den_hungry: '巣の獣が飢えている',
  words_unknown: '獣の言葉を知らない',
  no_interpreter: '通じる者がそばにいない',
  beast_unreasonable: '獣には言葉が通じない',
  no_trade: '稼ぐ技がない',
};
export const COUNTER_LABEL: Record<CountermeasureId, string> = {
  learn_from_master: '腕の立つ治療者に教わる',
  stay_in_craft: 'この道に留まる',
  stock_herbs: '薬草を集めて蓄える',
  nourish_patient: '食べさせてから診る',
  seek_skilled_healer: '腕の立つ治療者を探して頼る',
  take_up_healing: '自分が治す道に入る',
  move_home: '住まいを移す',
  get_gear: '防護具を手に入れる',
  eat_from_store: '蓄えから多めに食べる',
  pray: '祈る',
  shed_at_tide: '潮に合わせて浅瀬で吐き出す',
  drink_mist_water: '霧水を買って濁りを晴らす',
  sink_to_crystal: '深みの大結晶へ戻る',
  climb_home: '稜線へ帰る',
  leave_the_mist: '霧の濃い所から離れて暮らす',
  give_away: '持ち物を手放す',
  make_clothing: '衣を作る',
  build_dwelling: '住まいを建てる',
  set_waymark: '道しるべを立てる',
  learn_way: '道を知る人に教わる',
  wait_clear: '霧や風が収まるのを待つ',
  speak_close: '近寄って話す',
  leave_note: '書き残す',
  bind_load: '荷を縛る',
  lighten_load: '荷を減らす',
  avoid_omen: '予兆のある穴を避ける',
  shore_up: '穴を補強する',
  stop_digging: '掘るのをやめる',
  look_twice: '近寄って確かめる',
  dig_out: '土砂を掘って抜け出す',
  call_help: '声を上げて助けを呼ぶ',
  save_strength: '力を残して少しずつ掘る',
  avoid_caves: '深い穴に近づかない',
  mend: '傷んだ所を直す',
  spare_use: '大事に使う',
  avoid_den: '巣の縄張りを避ける',
  clear_den: '巣を潰しに行く',
  leave_offering: '巣の近くに食べ物を置いて共に暮らす',
  learn_beast_tongue: '獣の言葉を学ぶ',
  ask_interpreter: '通訳を頼る',
  avoid_beasts: '通じない相手を避ける',
  learn_trade: '稼げる技を教わる',
};
export const factorLabel = (f: FactorId): string => FACTOR_LABEL[f];

/** 思いつける要因候補の数 */
export const candidateCount = (intellect: number): number => 1 + Math.floor(4 * clamp(intellect, 0, 1));

/** これだけしか塩貨を持たない人は、懐が空だと感じる（食料2〜3日分） */
const BROKE = 1.5;
/** 見て覚えているものが、対策の思いつきを後押しする点 */
const SEEN_IDEA = 0.12;

/**
 * 要因候補を点の高い順に並べる（同点は並べた順。決定的）。
 * noSupply：物資がなかったのが見えている。provider：治療者として失敗した
 */
export function rankCandidates(
  state: SimulationWorldState,
  owner: WorldAgent,
  unit: ProblemUnit,
  provider: boolean,
  vec: ProblemVector,
  seen: { noSupply: boolean; untreated: boolean },
  intellect: number
): Candidate[] {
  const list: Candidate[] = [];
  const fate = 0.7 * (1 - intellect);
  const hunger = vec[UNIT_INDEX.hunger];
  if (isNativeUnit(unit)) {
    nativeCandidates(owner, unit, list);
  } else if (isSpatialUnit(unit)) {
    spatialCandidates(state, owner, unit, list);
  } else if (unit === 'exposure') {
    // 身をさらして削れた：衣・住まい（種族の形）を作るか、場所を変えるか、防護具か
    // 衣をまとった人や誰かの住まいを見て覚えていれば、自分もと思いつきやすい
    const saw = sawCover(state, owner);
    const bare = owner.clothing < 0.3 || owner.clothingSpecies !== owner.species;
    if ((saw.clothes && bare) || (saw.home && !owner.dwelling)) state.space.sight.stats.coverIdeas++;
    list.push({ factor: 'no_cover', counter: 'make_clothing', score: bare ? 0.7 + (saw.clothes ? SEEN_IDEA : 0) : 0.2 });
    // 故郷で削れたなら住まいが、出先で削れたなら衣が先に思い浮かぶ
    const atHome = Math.hypot(owner.x - owner.homeX, owner.y - owner.homeY) < 0.05;
    list.push({ factor: 'no_cover', counter: 'build_dwelling', score: owner.dwelling ? 0.15 : (atHome ? 0.8 : 0.5) + (saw.home ? SEEN_IDEA : 0) });
    if (isSocialBeing(owner)) {
      list.push({ factor: 'place', counter: 'move_home', score: 0.35 });
      if (!owner.hasGear) list.push({ factor: 'exposure', counter: 'get_gear', score: 0.3 });
    }
  } else if (provider) {
    list.push({ factor: 'supply', counter: 'stock_herbs', score: seen.noSupply ? 1 : 0.15 });
    list.push({ factor: 'skill', counter: 'learn_from_master', score: seen.noSupply ? 0.3 : 0.62 });
    list.push({ factor: 'skill', counter: 'stay_in_craft', score: seen.noSupply ? 0.25 : 0.55 });
    list.push({ factor: 'weakness', counter: 'nourish_patient', score: 0.2 + 0.8 * hunger });
  } else if (unit === 'hunger') {
    list.push({ factor: 'hunger', counter: 'eat_from_store', score: 0.8 });
    list.push({ factor: 'place', counter: 'move_home', score: 0.3 });
    // 懐が空で買えないなら、稼ぐ技がないせいだと考える
    if (isSocialBeing(owner) && owner.workCapacity > 0) list.push({ factor: 'no_trade', counter: 'learn_trade', score: owner.wealth < BROKE ? 0.6 : 0.2 });
  } else {
    const zone = owner.getZone();
    const exposedPlace = (unit === 'salt' && (zone === 'umi' || terrainLevelAt(owner.homeX, owner.homeY) > 0.55)) || (unit === 'mist' && (zone === 'yama' || terrainLevelAt(owner.homeX, owner.homeY) < 0.4));
    list.push({ factor: 'no_care', counter: 'seek_skilled_healer', score: seen.untreated ? 0.35 : 0.45 + 0.5 * vec[STRUCT_CONTENTION] });
    // 治せる人がいないなら、自分がその道に入る（職業の選択の仕組みで実行する。働ける年齢の人だけ）
    if (owner.workCapacity > 0 && (owner.job === null || !MEDICAL_JOBS.has(owner.job))) {
      list.push({ factor: 'no_healer', counter: 'take_up_healing', score: seen.untreated ? 0.6 : 0.2 });
    }
    if (unit !== 'wound') {
      list.push({ factor: 'place', counter: 'move_home', score: exposedPlace ? 0.7 : 0.3 });
      if (!owner.hasGear) list.push({ factor: 'exposure', counter: 'get_gear', score: 0.5 });
    }
    list.push({ factor: 'weakness', counter: 'eat_from_store', score: 0.1 + 0.8 * hunger });
  }
  list.push({ factor: 'fate', counter: 'pray', score: fate });
  return list.map((c, i) => ({ c, i })).sort((p, q) => q.c.score - p.c.score || p.i - q.i).map((x) => x.c);
}

/**
 * 海・山の民の生理の要因と対策の候補。生理の行動台本（排出・帰還・霧水）を早める・遅らせる・場所を変える行動に限る。
 * 点は今の居場所と持ち物から付け、知性の高い人ほど多くの候補を思いつける（人間と同じ）
 */
function nativeCandidates(owner: WorldAgent, unit: ProblemUnit, list: Candidate[]): void {
  const home = owner.cycleState === 'home';
  switch (unit) {
    case 'murk':
      list.push({ factor: 'held_murk', counter: 'shed_at_tide', score: home ? 0.7 : 0.35 });
      list.push({ factor: 'held_murk', counter: 'drink_mist_water', score: owner.wealth >= 8 ? 0.75 : 0.3 });
      list.push({ factor: 'tide_misread', counter: 'sink_to_crystal', score: 0.25 });
      return;
    case 'shed':
      list.push({ factor: 'tide_misread', counter: 'shed_at_tide', score: home ? 0.8 : 0.4 });
      list.push({ factor: 'held_murk', counter: 'drink_mist_water', score: owner.wealth >= 8 ? 0.6 : 0.25 });
      return;
    case 'tide':
      list.push({ factor: 'tide_misread', counter: 'sink_to_crystal', score: 0.7 });
      list.push({ factor: 'far_from_home', counter: 'give_away', score: owner.wealth > 2 ? 0.2 : 0.05 });
      return;
    case 'weather':
      list.push({ factor: 'far_from_home', counter: 'climb_home', score: 0.75 });
      list.push({ factor: 'possession', counter: 'give_away', score: owner.wealth > 2 ? 0.4 : 0.1 });
      return;
    case 'overmist':
      list.push({ factor: 'place', counter: 'leave_the_mist', score: 0.7 });
      list.push({ factor: 'far_from_home', counter: 'climb_home', score: 0.2 });
      return;
    case 'vow':
      list.push({ factor: 'possession', counter: 'give_away', score: owner.wealth > 2 ? 0.8 : 0.2 });
      list.push({ factor: 'far_from_home', counter: 'climb_home', score: 0.45 });
      return;
  }
}

/** 霧水の値（神殿で買う一杯。HumanBehavior と同じ） */
const MIST_WATER_PRICE = 8;
/** 霧の濃い所から離れて暮らす長さ（評価の窓の何倍か） */
const SHELTER_WINDOWS = 2;

/** 海・山の民の対策を実行する（生理の台本の状態を切り替える。実行できなければ false、生理の線で今は出ないなら 'deferred'） */
function executeNativeCountermeasure(state: SimulationWorldState, counter: CountermeasureId, owner: WorldAgent, window: number): boolean | 'deferred' | null {
  switch (counter) {
    case 'shed_at_tide': {
      // 次の潮を待たずに浅瀬へ出て、濁りを潮珀として吐き出す（伴侶のそばにいる間は出られない）
      noteCausal(state, 'shed:選ばれた');
      if (owner.species !== 'abyssal' || owner.partnerId !== null || owner.cycleState !== 'home') {
        noteCausal(state, `shed:実行できなかった:${owner.species !== 'abyssal' ? '海の民でない' : owner.partnerId !== null ? '伴侶あり' : '故郷にいない'}`);
        return false;
      }
      // 潮での出発と同じ既存の生理の線を通る。線を下回っている・線で始まった帰還が戻っていない間は出ず、
      // 学んだ対策は失敗とせず持ち越す（身体が戻った後に、既存の判断で再び選ばれる）
      const held = excursionHeldBack(owner);
      if (held !== null) {
        noteCausal(state, `shed:生理の線で見送った:${held}`);
        return 'deferred';
      }
      departOnExcursion(owner, state, '対策で越境に出た');
      noteCausal(state, 'shed:越境に出た');
      noteCausal(state, 'shed:出発時の食料値（計）', owner.satiety);
      noteCausal(state, 'shed:出発時の体力（計）', owner.energy);
      noteSnapshot(state, '越境に出た時:対策（shed_at_tide）', owner);
      return true;
    }
    case 'drink_mist_water': {
      // 霧水を、近くの調合師から買う。買えなければ神殿の湧き霧水を塩貨の供え物で汲む：種族を越えた売り買い。
      // 湧き霧水は、本人が実在する神殿（shrine）に着いている（Venues.isAt）時だけ使える。着いていなければ、
      // 支払い・在庫の減少・濁りの低下・取引の記録のどれも起こさず、対策は成立しなかったものとする。
      // 判断（この対策を選ぶか）は全体在庫を読まない。在庫は着いた時にだけ確かめる
      const mk = 'shrine:霧水:';
      noteCausal(state, `${mk}試みた延べ（種族）:${owner.species}`);
      const bought = buyGood(state, owner, 'mistWater', 0.8);
      if (bought >= 0) {
        noteCausal(state, `${mk}近くの売り手から買えた`);
      } else {
        noteCausal(state, `${mk}買えなかった`);
        const wealth0 = owner.wealth;
        // 霧水の在庫は場所ごと（engine/KirimizuPlaces）。読む・減らすのは、本人が着いた神殿の立つ場所の在庫だけ
        const before = snapshotPlaces(state);
        const noise0 = owner.noise;
        const shrine = venueAt(state, 'shrine', owner.x, owner.y);
        if (!shrine || !isAt(state, owner, shrine)) {
          // 神殿が世界にない／あるが本人の近くにない／近くにあるが着いていない、を分ける（測定のみ。判断へ戻さない）
          const none = !state.venues.venues.some((v) => v.kind === 'shrine');
          noteCausal(state, `${mk}神殿に着いておらず使わなかった:${none ? '神殿が世界にない' : shrine ? '神殿の近くだが着いていない' : '神殿が近くにない'}`);
          noteCausal(state, `${mk}神殿に着いておらず使わなかった（種族）:${owner.species}`);
          // 場所なしに支払い・在庫減少・濁り低下が起きていないかの確認（起きていれば数える。構造上は0）
          if (owner.wealth < wealth0) noteCausal(state, `${mk}場所なしに起きた:支払い`);
          if (placesDropped(state, before)) noteCausal(state, `${mk}場所なしに起きた:在庫減少`);
          noteOthersMoved(state, '神殿の代替に着いていない（LearningCountermeasures）', before, null);
          if (owner.noise < noise0) noteCausal(state, `${mk}場所なしに起きた:濁り低下`);
          return false;
        }
        noteCausal(state, `${mk}神殿に着いた`);
        const place = kirimizuPlaceOf(shrine.x, shrine.y);
        if (owner.wealth < MIST_WATER_PRICE || kirimizuAt(state, place) < 1) {
          noteCausal(state, `${mk}着いたが${owner.wealth < MIST_WATER_PRICE ? '塩貨が足りなかった' : '在庫がなかった'}`);
          if (owner.wealth >= MIST_WATER_PRICE) noteEmptyAt(state, '神殿の代替（LearningCountermeasures）', place);
          noteOthersMoved(state, '神殿の代替（LearningCountermeasures）', before, place);
          return false;
        }
        // 供え物は神殿に置かれる（受け手のいない支払い。測定器で数える）
        const paid = owner.spend(MIST_WATER_PRICE);
        noteCausal(state, 'stock:受け手のない支払い:供え物');
        takeKirimizuAt(state, place);
        noteConsumed(state, '神殿の代替（LearningCountermeasures）', place);
        noteOthersMoved(state, '神殿の代替（LearningCountermeasures）', before, place);
        noteTrade(state.speciesSociety, owner, 'human', paid);
        noteCausal(state, `${mk}神殿に着いて湧き霧水を使った`);
        noteCausal(state, `${mk}神殿に着いて湧き霧水を使った（種族）:${owner.species}`);
      }
      owner.noise = Math.max(0, owner.noise - 45);
      return true;
    }
    case 'sink_to_crystal':
    case 'climb_home':
      // 故郷（深みの大結晶・稜線）へ戻る：取り残された状態を自分で切り上げる
      if (counter === 'sink_to_crystal' ? owner.species !== 'abyssal' : owner.species !== 'highlander') return false;
      if (owner.partnerId !== null) return false;
      owner.cycleState = 'home';
      owner.strandedCycles = 0;
      owner.energy -= 4;
      return true;
    case 'leave_the_mist':
      if (owner.species !== 'highlander') return false;
      learningOf(owner).mistShelterUntil = state.tick + window * SHELTER_WINDOWS;
      return true;
    case 'give_away': {
      // 持ち物を、近くのいちばん貧しい者へ手放す（種族を問わない）
      if (owner.wealth <= 2) return false;
      const r = infoDistance(state.scale, 'deedSee');
      let poorest: WorldAgent | null = null;
      for (const o of nearbyAgents(state, owner.x, owner.y, r)) {
        if (o === owner || !isSocialBeing(o) || Math.hypot(o.x - owner.x, o.y - owner.y) > r) continue;
        // 手放す相手は、本人がいま知覚している者だけ（2026-12-20 その11）。誰がいちばん貧しいか（相手の持ち塩貨）を読む部分は残した
        if (!perceivesPerson(state, owner, o)) continue;
        if (!poorest || o.wealth < poorest.wealth || (o.wealth === poorest.wealth && o.id < poorest.id)) poorest = o;
      }
      const gift = owner.wealth;
      owner.wealth = 0;
      owner.dayExemptLoss += gift;
      // 受け取る者がいなければ地に還す（溶けて消える）
      if (poorest) {
        bumpInfoLearn(state, '残した経路:手放す相手を知覚した相手の持ち塩貨で選んだ（相手の内側）');
        poorest.wealth += gift;
      }
      return true;
    }
    default:
      return null;
  }
}

/* ─────────────────────── 対策の実行 ─────────────────────── */

/**
 * 教わる師（2026-12-20 その11）：本人がいま知覚している人（既存の人の視界。会って学ぶ）のうち、本人が「人を助けた・治した」行い（rescue の出来事）を
 * 覚えている人で、覚えている行いのいちばん大きい人（同じなら id の小さい人）。同じ経済の全員から習熟（相手の内側）を比べて探すことはしない。
 * 師が教える技能は、師が自分のいちばん身についた治す技能を選ぶ（師自身の判断）
 */
function bestMaster(state: SimulationWorldState, a: WorldAgent): { m: WorldAgent; skill: JobId } | null {
  let best: WorldAgent | null = null;
  let bestMag = -1;
  for (const h of nearbyAgents(state, a.x, a.y, clearReach(state, a, 'person'))) {
    if (h === a || !isSocialBeing(h) || h.spatial.trapped) continue;
    if (!perceivesPerson(state, a, h)) continue;
    const deed = rememberedDeedBy(a, h.id, 'rescue');
    if (!deed) continue;
    if (!best || deed.magnitude > bestMag || (deed.magnitude === bestMag && h.id < best.id)) {
      best = h;
      bestMag = deed.magnitude;
    }
  }
  if (!best) return null;
  let skill: JobId | null = null;
  let level = -1;
  for (const s of MEDICAL_JOBS) {
    const lv = skillLevel(best, s);
    if (lv > level || (lv === level && skill !== null && s < skill)) {
      skill = s;
      level = lv;
    }
  }
  return skill ? { m: best, skill } : null;
}

const isCareUnit = (u: ProblemUnit): u is 'wound' | 'salt' | 'mist' => u === 'wound' || u === 'salt' || u === 'mist';
/** 「この道に留まる」と決めた時の長さ（評価の窓の何倍か） */
const COMMIT_WINDOWS = 3;
/** 一度に集める薬草（生態系から）と、そのために使う体力 */
const FORAGE_EFFORT = 0.6;
const FORAGE_ENERGY = 6;

/**
 * 対策を実行する。実行できなかった（師がいない・買えない・倉庫が空）なら false。
 * owner は仮説の持ち主、subject は問題を抱えている当人（治療者の仮説なら患者）
 */
export function executeCountermeasure(
  state: SimulationWorldState,
  counter: CountermeasureId,
  owner: WorldAgent,
  subject: WorldAgent,
  unit: ProblemUnit,
  window: number
): boolean | 'deferred' {
  const ls = state.learning.stats;
  const native = executeNativeCountermeasure(state, counter, owner, window);
  if (native !== null) return native;
  const spatial = executeSpatialCountermeasure(state, counter, owner, window, unit);
  if (spatial !== null) return spatial;
  switch (counter) {
    case 'learn_from_master': {
      // 自分が治すのに使っている技能（職の技能、または身についた治す技能）を教わる
      const mine = (isCareUnit(unit) ? careSkillOf(owner, unit)?.skill : null) ?? (owner.job !== null && MEDICAL_JOBS.has(owner.job) ? owner.job : null);
      if (!mine) return false;
      const found = bestMaster(state, owner);
      if (!found) {
        bumpInfoLearn(state, '師に学ぶ:知覚している人に行いを覚えている人がいなかった（成立しなかった）');
        return false;
      }
      bumpInfoLearn(state, '師に学ぶ:知覚している、行いを覚えている人に会って学んだ');
      const m = found.m;
      learnFrom(state, owner, m, found.skill, mine);
      m.energy -= 2;
      ls.apprenticeships++;
      return true;
    }
    case 'stay_in_craft': {
      if (owner.job === null || !MEDICAL_JOBS.has(owner.job)) return false;
      learningOf(owner).committedUntil = state.tick + window * COMMIT_WINDOWS;
      ls.commitments++;
      return true;
    }
    case 'take_up_healing': {
      if (unit === 'hunger' || unit === 'exposure' || isNativeUnit(unit) || isSpatialUnit(unit) || owner.workCapacity <= 0 || (owner.job !== null && MEDICAL_JOBS.has(owner.job))) return false;
      const job = careJobsFor(unit)[0];
      // 前の道で身についた技能は残る。決めた期限まではこの道に留まる
      owner.job = job;
      learningOf(owner).committedUntil = state.tick + window * COMMIT_WINDOWS;
      ls.commitments++;
      return true;
    }
    case 'stock_herbs': {
      // 薬草は、本人の今いる位置から手の届く帯域（Harvesting.reachableBands。SelfProvision・goHarvest と同じ判定）の薬草だけを集める。
      // 手の届く帯域に薬草がなければ harvestProduct は何も取らず（生態系・パーツ・蓄えは動かない）、体力も使わず、対策は成立しなかった。
      // パッチの帯域の中の個々のx位置は生態系が持たない（未接続）
      const mk = 'forage:薬草:';
      const reach = reachableBands(owner);
      const inReach = state.ecosystem.species.some((sp) => {
        const d = getSpeciesDefinition(sp.speciesId);
        return d.product === 'herbs' && reach.includes(d.band);
      });
      const herbBiomass = (): number => state.ecosystem.species.reduce((s, sp) => (getSpeciesDefinition(sp.speciesId).product === 'herbs' ? s + sp.patches.reduce((x, v) => x + v, 0) : s), 0);
      const eco0 = herbBiomass();
      const reserve0 = learningOf(owner).herbReserve;
      const energy0 = owner.energy;
      noteCausal(state, `${mk}試みた延べ（種族）:${owner.species}`);
      noteCausal(state, `${mk}試みた延べ（本人の帯域）:${bandAt(owner.x, owner.y)}`);
      noteCausal(state, `${mk}手の届く帯域に薬草の帯が${inReach ? '含まれていた' : '含まれていなかった'}`);
      const got = harvestProduct(state.ecosystem, 'herbs', FORAGE_EFFORT, partsTaker(state, owner, 'forage'), reach);
      if (got <= 0) {
        noteCausal(state, `${mk}${inReach ? '手の届く範囲だったが量0だった' : '手の届く範囲になく集めなかった'}`);
        if (!inReach && (herbBiomass() < eco0 - 1e-9 || learningOf(owner).herbReserve > reserve0 || owner.energy < energy0)) noteCausal(state, `${mk}範囲外で起きた:蓄え・生態系減少・体力消費`);
        return false;
      }
      learningOf(owner).herbReserve += got;
      owner.energy -= FORAGE_ENERGY;
      noteCausal(state, `${mk}集められた件数（種族）:${owner.species}`);
      noteCausal(state, `${mk}集められた量（計）`, got);
      noteCausal(state, `${mk}集められた件数（本人の帯域）:${bandAt(owner.x, owner.y)}`);
      if (!inReach) noteCausal(state, `${mk}範囲外で起きた:蓄え・生態系減少・体力消費`);
      return true;
    }
    case 'nourish_patient':
    case 'eat_from_store': {
      // 自分の蓄えから、足りなければ近くで食料を余らせている人から買って食べさせる（倉庫はない）
      let eaten = takeFood(owner.larder, 0.6);
      if (eaten < 0.6 && isSocialBeing(owner)) eaten += buyFood(state, owner, 0.6 - eaten, 0.8);
      if (eaten <= 0) return false;
      subject.satiety = Math.min(100, subject.satiety + 50 * eaten);
      return true;
    }
    case 'seek_skilled_healer': {
      // 頼る治療者は、本人が覚えている出来事に出てくる人（knowsStoryOf と同じ fidelity）のうち、人を助けた・治した行い（rescue）の行い手として
      // 覚えている人で、覚えている行いのいちばん大きい人（同じなら id の小さい人）。2026-12-20 その11 から、相手の治す技能・習熟（相手の内側）と
      // 相手が今も生きているか（世界の名簿）は読まない。候補がいなければ対策は成立しない
      noteCausal(state, 'seek:試み');
      let best: number | null = null;
      let bestMag = -1;
      if (isCareUnit(unit)) {
        for (const id of rememberedPersonIds(owner)) {
          if (id === owner.id) continue;
          const deed = rememberedDeedBy(owner, id, 'rescue');
          if (!deed) continue;
          if (best === null || deed.magnitude > bestMag || (deed.magnitude === bestMag && id < best)) {
            best = id;
            bestMag = deed.magnitude;
          }
        }
      }
      if (best === null) {
        noteCausal(state, 'seek:覚えている候補がいなかった（成立しなかった）');
        bumpInfoLearn(state, '腕の立つ治療者を探す:助けた行いを覚えている人がいなかった');
        return false;
      }
      noteCausal(state, 'seek:覚えている候補がいた');
      bumpInfoLearn(state, '腕の立つ治療者を探す:助けた行いを覚えている人に頼ると決めた');
      learningOf(owner).preferredHealerId = best;
      noteCausal(state, 'seek:preferredHealerId を置いた');
      return true;
    }
    case 'move_home': {
      // 毒の場所から離れる：塩化なら海から、霧の毒なら山から、潮間帯の真ん中のほうへ住まいを移す
      const toward = unit === 'mist' ? 0.05 : unit === 'salt' ? -0.05 : 0;
      if (toward === 0) return false;
      const home = nearestInLevels(owner.homeX, owner.homeY + toward, 0.34, 0.6);
      owner.homeX = home.x;
      owner.homeY = home.y;
      return true;
    }
    case 'learn_trade':
      return isSocialBeing(owner) && owner.workCapacity > 0 && learnTrade(state, owner);
    case 'make_clothing':
      return makeClothing(state, owner);
    case 'build_dwelling':
      return buildDwelling(state, owner);
    case 'get_gear': {
      // 近くの作り手から買う（市場はない。Trade）
      if (owner.hasGear) return false;
      const paid = buyGood(state, owner, 'gear', 0.7);
      if (paid < 0) return false;
      owner.daySpend -= paid;
      owner.dayExemptLoss += paid;
      owner.hasGear = true;
      return true;
    }
    case 'pray':
      // 操作できない要因への対策：世界には何も起きない（偶然の改善が成功に数えられると迷信になる）。
      // 人間は、近くに集まり場があればそこで祈る（祈る人が同じ場所に重なれば、そこが祈りの場になる。Venues）
      if (owner.species === 'human') notePrayer(state, owner);
      return true;
    default:
      return false;
  }
}
