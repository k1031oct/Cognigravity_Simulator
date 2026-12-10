/**
 * 要因と対策の候補（身体・医療ドメイン。docs/learning-cycle-spec-2026-12-10.md 2〜3章）
 *
 * 要因候補は問題ベクトルと見えるもの（物資がなかった・治せる人がいなかった・住まいの帯域など）から点を付けて並べる。
 * 思いつける候補の数は知性で決まり（1 + floor(3×知性)）、知性が低いほど「巡り合わせ（操作できない要因）」を上位に置く。
 * 対策は既存の仕組みに実際に効く行動で、成否は確率で振らず、窓の終わりの問題ベクトルの前後比較で決まる。
 */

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
import { economyOf } from './LocalEconomy';
import { harvestProduct, takeFood } from '../models/EcosystemGrid';
import { MASTERY_KEPT_ON_SWITCH, MEDICAL_JOBS, careJobsFor } from './Medicine';
import { getJobDefinition } from '../data/ecologyAndIndustries';
import { knowsStoryOf } from './Renown';
import { GROW_TEACH, growIntellect, learningOf } from './LearningVectors';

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
  eat_from_store: '倉庫から多めに食べる',
  pray: '祈る',
};
export const factorLabel = (f: FactorId): string => FACTOR_LABEL[f];

/** 思いつける要因候補の数 */
export const candidateCount = (intellect: number): number => 1 + Math.floor(4 * clamp(intellect, 0, 1));

/**
 * 要因候補を点の高い順に並べる（同点は並べた順。決定的）。
 * noSupply：物資がなかったのが見えている。provider：治療者として失敗した
 */
export function rankCandidates(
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
  if (provider) {
    list.push({ factor: 'supply', counter: 'stock_herbs', score: seen.noSupply ? 1 : 0.15 });
    list.push({ factor: 'skill', counter: 'learn_from_master', score: seen.noSupply ? 0.3 : 0.62 });
    list.push({ factor: 'skill', counter: 'stay_in_craft', score: seen.noSupply ? 0.25 : 0.55 });
    list.push({ factor: 'weakness', counter: 'nourish_patient', score: 0.2 + 0.8 * hunger });
  } else if (unit === 'hunger') {
    list.push({ factor: 'hunger', counter: 'eat_from_store', score: 0.8 });
    list.push({ factor: 'place', counter: 'move_home', score: 0.3 });
  } else {
    const zone = owner.getZone();
    const exposedPlace = (unit === 'salt' && (zone === 'umi' || owner.homeY > 0.55)) || (unit === 'mist' && (zone === 'yama' || owner.homeY < 0.4));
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

/* ─────────────────────── 対策の実行 ─────────────────────── */

/** 同じ経済で、自分より腕の立つ治療者（いちばん習熟の高い人。同点は id の小さい人） */
function bestMaster(state: SimulationWorldState, a: WorldAgent): WorldAgent | null {
  const eco = economyOf(state, a);
  let best: WorldAgent | null = null;
  for (const h of state.agents) {
    if (h === a || h.species !== 'human' || h.job === null || !MEDICAL_JOBS.has(h.job)) continue;
    if (h.mastery < a.mastery + 0.1 || economyOf(state, h) !== eco) continue;
    if (!best || h.mastery > best.mastery || (h.mastery === best.mastery && h.id < best.id)) best = h;
  }
  return best;
}

/** 習熟を教わる量：師との差の 35% を、実効の知性で 0.5〜1 倍 */
const TEACH_SHARE = 0.35;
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
): boolean {
  const ls = state.learning.stats;
  switch (counter) {
    case 'learn_from_master': {
      const m = bestMaster(state, owner);
      if (!m) return false;
      owner.mastery = Math.min(1, owner.mastery + (m.mastery - owner.mastery) * TEACH_SHARE * (0.5 + 0.5 * owner.effectiveIntellect));
      growIntellect(m, GROW_TEACH);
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
      if (unit === 'hunger' || owner.workCapacity <= 0 || (owner.job !== null && MEDICAL_JOBS.has(owner.job))) return false;
      const job = careJobsFor(unit)[0];
      // 転職と同じく、前の道の習熟は薄れる。決めた期限まではこの道に留まる
      if (owner.job !== null) owner.mastery *= MASTERY_KEPT_ON_SWITCH;
      owner.job = job;
      owner.role = getJobDefinition(job).label;
      learningOf(owner).committedUntil = state.tick + window * COMMIT_WINDOWS;
      ls.commitments++;
      return true;
    }
    case 'stock_herbs': {
      const got = harvestProduct(state.ecosystem, 'herbs', FORAGE_EFFORT);
      if (got <= 0) return false;
      learningOf(owner).herbReserve += got;
      owner.energy -= FORAGE_ENERGY;
      return true;
    }
    case 'nourish_patient':
    case 'eat_from_store': {
      const eaten = takeFood(economyOf(state, owner).warehouse, 0.6);
      if (eaten <= 0) return false;
      subject.satiety = Math.min(100, subject.satiety + 50 * eaten);
      return true;
    }
    case 'seek_skilled_healer': {
      // 治療の評判を覚えている治療者のうち習熟の高い人、いなければ同じ経済でいちばん習熟の高い人
      const eco = economyOf(state, owner);
      let best: WorldAgent | null = null;
      let bestKnown = false;
      for (const h of state.agents) {
        if (h === owner || h.species !== 'human' || h.job === null || unit === 'hunger' || !careJobsFor(unit).includes(h.job)) continue;
        if (economyOf(state, h) !== eco) continue;
        const known = knowsStoryOf(owner, 'person', h.id) !== null;
        if (!best || (known && !bestKnown) || (known === bestKnown && (h.mastery > best.mastery || (h.mastery === best.mastery && h.id < best.id)))) {
          best = h;
          bestKnown = known;
        }
      }
      if (!best) return false;
      learningOf(owner).preferredHealerId = best.id;
      return true;
    }
    case 'move_home': {
      // 毒の場所から離れる：塩化なら海から、霧の毒なら山から、潮間帯の真ん中のほうへ住まいを移す
      const toward = unit === 'mist' ? 0.05 : unit === 'salt' ? -0.05 : 0;
      if (toward === 0) return false;
      owner.homeY = clamp(owner.homeY + toward, 0.34, 0.6);
      return true;
    }
    case 'get_gear': {
      const eco = economyOf(state, owner);
      const price = eco.market.itemPrices.gear;
      if (owner.hasGear || eco.goodsStock < 1 || owner.wealth < price) return false;
      eco.goodsStock--;
      const paid = owner.spend(price);
      owner.daySpend -= paid;
      owner.dayExemptLoss += paid;
      eco.warehouse.saltCurrency += paid;
      owner.hasGear = true;
      return true;
    }
    case 'pray':
      // 操作できない要因への対策：世界には何も起きない（偶然の改善が成功に数えられると迷信になる）
      return true;
  }
}
