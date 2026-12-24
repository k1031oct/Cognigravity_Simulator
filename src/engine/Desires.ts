/**
 * 欲求の層（docs/desire-intellect-scale-spec-2026-12-10.md 1章）
 *
 * 不満（Grievance）は「避けたい」、欲求は「得たい」。欲求は不満とは別の経路で目的を生む。
 * - W の各軸の両端に欲求を置く（DesireTypes）。強さは軸の偏りの大きさに比例し、W が 0 に近い人は欲求も弱い
 * - 欲求ごとに充足（0〜1）を持つ。満たされると上がり、見直しごとに慣れて下がる（適応して、また湧く）
 * - 満たされていない分（強さ × (1 − 充足)）がいちばん大きい欲求が、目的を1つ生む。期限までに満たせなければ目的は消えるが、
 *   不満は残さない
 * - 目的の実行は既存の器を使う：課題（MissionSystem）・務め（SocialTask）・職（JobAssignment）・記録（RecordedMedia）・
 *   依頼（QuestBoard）・名声（Renown）。w3 高の蓄財・見栄・貸借・雇用は DesireWealth
 *
 * 乱数は使わない（行き先などは id とティックからの決定論的なハッシュ）。
 */

import { perceivesPerson } from './InterpreterSense';
import { bumpInfoLearn } from './InfoLearnMeter';
import { partsTaker, reachableBands } from './Harvesting';
import { noteCausal } from './EmergenceMeter';
import { bandAt, terrainLevelAt, nearestAtLevel } from '../models/Geography';
import { isSocialBeing } from '../models/SpeciesSociety';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { DESIRE_AXIS, DESIRE_IDS, createAgentDesire, type AgentDesire, type DesireId } from '../models/DesireTypes';
import { FERTILE_START_RATIO } from '../data/worldConstants';
import { infoDistance } from '../data/informationChannels';
import { metersToNorm, clampWorld } from '../data/worldScale';
import { getSpeciesDefinition, harvestProduct } from '../models/EcosystemGrid';
import { clamp } from '../utils/math';
import { nearbyAgents } from './InformationPropagation';
import { startMissionByDesire } from './MissionSystem';
import { personalDailyFoodNeed } from './PopulationCarryingCapacity';
import { pursueWealth, settleLoans } from './DesireWealth';
import { withAgentEconomyScoped } from './LocalEconomy';
import { gainWeatherUrge } from './WeatheringDesire';
import { feedSelf } from './NativeMetabolism';
import { noteLeak } from './LeakMeter';

export const DESIRE_REVIEW_TICKS = 20;
/** 見直しごとの慣れ（充足が下がる割合。半減に約 14 回＝約 280 ティック） */
const ADAPTATION = 0.05;
/** 満たされていない分がこれを越えたら目的を生む */
const GOAL_THRESHOLD = 0.12;
/** 目的の期限（ティック） */
const GOAL_TICKS = 160;
/** 没入欲：目的の間に溜まった習熟がこれだけあれば満たされる */
const IMMERSE_MASTERY_GAIN = 0.03;
/** 自立欲：自分で採る食料の手間と、採れた分あたりの食料値 */
const FORAGE_EFFORT = 0.4;
const FORAGE_SATIETY = 50;
/** 体験欲：遠くへ触れに行く務めの長さと、着いたとみなす距離（m） */
const JOURNEY_TICKS = 60;
const ARRIVE_M = 60;
/** 秩序・残存の欲：記したい気持ちの押し上げ（RecordedMedia の recordUrge） */
const ORDER_RECORD_PUSH = 0.25;
const REMAIN_RECORD_PUSH = 0.35;
/** 解放欲：手放す割合 */
const RELEASE_SHARE = 0.3;
/** 解放欲：住まいを移す幅（正規化座標） */
const RELOCATE_SPAN = 0.06;

/** 欲求の対（W の同じ軸の反対側）と、満たされた分のうち対の充足を下げる割合 */
const DESIRE_PAIR: Record<DesireId, DesireId> = {
  complete: 'immerse',
  immerse: 'complete',
  order: 'experience',
  experience: 'order',
  wealth: 'autonomy',
  autonomy: 'wealth',
  remain: 'release',
  release: 'remain',
};
const PAIR_COUPLING = 0.5;
/** 渇き（充足の負の分）1あたりの、満たされていない分 */
const PAIR_THIRST = 0.5;

const isAdult = (a: WorldAgent): boolean => isSocialBeing(a) && a.age / Math.max(1, a.maxAge) >= FERTILE_START_RATIO;

function hash01(a: number, b: number): number {
  let h = Math.imul(a ^ 0x27d4eb2d, 0x9e3779b1) ^ Math.imul(b + 0x165667b1, 0x85ebca6b);
  h ^= h >>> 15;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** 欲求の強さ（その軸の偏りの、その向きの分。0〜1） */
export function desireStrength(a: WorldAgent, id: DesireId): number {
  const { axis, dir } = DESIRE_AXIS[id];
  return clamp(dir * a.w[axis], 0, 1);
}

/**
 * 満たされていない分：強さ ×（1 − 充足）に、対の欲求が満たされたことで生まれた渇き（充足の負の分）を足す。
 * 渇きは W の向きによらない（対の関係の反動。W がその向きに偏っていない人にも、反対側が満たされると湧く）
 */
function unmetOf(a: WorldAgent, d: AgentDesire, id: DesireId): number {
  const sat = d.satisfaction[id];
  return desireStrength(a, id) * (1 - sat) + Math.max(0, -sat) * PAIR_THIRST;
}

/** 蓄財の最初の目標：数日分の食費を超えた額（必要を超えて溜める） */
function initialHoardTarget(a: WorldAgent): number {
  return 6 + personalDailyFoodNeed(a) * 4;
}

export function desireOf(a: WorldAgent): AgentDesire {
  if (!a.desire) a.desire = createAgentDesire(initialHoardTarget(a));
  return a.desire;
}

/** 欲求が満たされた（他の仕組みから呼ぶ）。いま追っている目的の欲求なら目的を果たしたことにする */
export function satisfyDesire(state: SimulationWorldState, a: WorldAgent, id: DesireId, amount = 1): void {
  if (!a.desire) return;
  const d = a.desire;
  const before = d.satisfaction[id];
  d.satisfaction[id] = Math.min(1, d.satisfaction[id] + amount);
  const gained = d.satisfaction[id] - before;
  // 欲求の対：同じ軸の反対側の欲求は、こちらが満たされた分だけ充足が下がる（渇きが戻る。逆も同様）
  const pair = DESIRE_PAIR[id];
  // 充足は 0 を割って渇き（−1 まで）になりうる。渇きは W の向きによらず目的を生む力になる（unmetOf）
  const drop = Math.min(d.satisfaction[pair] + 1, PAIR_COUPLING * gained);
  if (drop > 0) {
    d.satisfaction[pair] -= drop;
    state.speciesTraits.pairDrops++;
    state.speciesTraits.pairDropSum += drop;
  }
  // 山の民は、欲求が満たされるたびに風化欲求が溜まる（WeatheringDesire）
  gainWeatherUrge(state, a, amount);
  if (d.goal && d.goal.desire === id && d.satisfaction[id] >= 0.8) {
    state.desires.stats.satisfied[id]++;
    const sat = state.speciesSociety.desireSatisfied[a.species];
    sat[id] = (sat[id] ?? 0) + 1;
    d.goal = null;
  }
}

/** いま追っている欲求の目的（なければ null） */
export function activeDesire(a: WorldAgent): DesireId | null {
  return a.desire?.goal?.desire ?? null;
}

/** 毎ティック呼ぶ。各人は自分の見直しの日に、欲求の慣れ・目的の生成・目的の実行を進める */
export function processDesires(state: SimulationWorldState, byId: Map<number, WorldAgent>): void {
  const phase = state.tick % DESIRE_REVIEW_TICKS;
  for (const a of state.agents) {
    if (a.id % DESIRE_REVIEW_TICKS !== phase || !isAdult(a)) continue;
    if (state.hasLocalEconomies) withAgentEconomyScoped(state, a, () => reviewDesires(state, a, byId));
    else reviewDesires(state, a, byId);
  }
}

function reviewDesires(state: SimulationWorldState, a: WorldAgent, byId: Map<number, WorldAgent>): void {
  const d = desireOf(a);
  const st = state.desires.stats;
  for (const id of DESIRE_IDS) d.satisfaction[id] *= 1 - ADAPTATION;
  settleLoans(state, a, byId);
  if (a.task?.kind === 'desire' && state.tick > a.task.until) a.task = null;

  if (d.goal && state.tick > d.goal.until) {
    st.lapsed[d.goal.desire]++;
    d.goal = null;
  }
  if (!d.goal) {
    let best: DesireId | null = null;
    let bestUnmet = GOAL_THRESHOLD;
    for (const id of DESIRE_IDS) {
      const unmet = unmetOf(a, d, id);
      if (unmet > bestUnmet) {
        bestUnmet = unmet;
        best = id;
      }
    }
    if (!best) return;
    d.goal = { desire: best, since: state.tick, until: state.tick + GOAL_TICKS, masteryAtStart: a.mastery };
    st.generated[best]++;
    const gen = state.speciesSociety.desireGenerated[a.species];
    gen[best] = (gen[best] ?? 0) + 1;
  }
  pursue(state, a, d);
}

/** 目的を1歩進める（既存の器で） */
function pursue(state: SimulationWorldState, a: WorldAgent, d: AgentDesire): void {
  const goal = d.goal!;
  const st = state.desires.stats;
  switch (goal.desire) {
    case 'complete':
      // 終わらせたい：手の届く課題を自分から引き受けてやり遂げる（課題の完了で満たされる：MissionSystem）
      if (!a.mission && startMissionByDesire(state, a)) st.missionsByDesire++;
      return;
    case 'immerse':
      // 続けていたい：ひとつの職に留まって習熟を積む（その間は転職しない：JobAssignment）
      if (a.job === null) return;
      if (a.mastery - goal.masteryAtStart >= IMMERSE_MASTERY_GAIN || a.mastery >= 0.98) {
        st.stayedInJob++;
        satisfyDesire(state, a, 'immerse');
      }
      return;
    case 'order':
      // 名付けたい・教えたい・記したい：記録へ向かう気持ちが強まる（記す・教える・名付けると満たされる）
      a.recordUrge += ORDER_RECORD_PUSH * desireStrength(a, 'order');
      return;
    case 'remain':
      // 残したい・継がせたい：記録へ向かう（記す・子が生まれると満たされる）
      a.recordUrge += REMAIN_RECORD_PUSH * desireStrength(a, 'remain');
      return;
    case 'experience':
      journey(state, a);
      return;
    case 'wealth':
      pursueWealth(state, a, d);
      return;
    case 'autonomy':
      forageForSelf(state, a);
      return;
    case 'release':
      release(state, a);
      return;
  }
}

/** 体験欲：住まいから遠い、別の帯の土地へ直に触れに行く（務めとして歩く。着けば満たされる） */
function journey(state: SimulationWorldState, a: WorldAgent): void {
  if (a.task?.kind === 'desire') {
    if (Math.hypot(a.x - a.task.x, a.y - a.task.y) < metersToNorm(state.scale, ARRIVE_M)) {
      a.task = null;
      state.desires.stats.journeys++;
      satisfyDesire(state, a, 'experience');
    }
    return;
  }
  if (a.task !== null) return;
  const h = hash01(a.id, state.tick);
  // 遠くの土地：住まいの地形の段から、海側か山側へ段をずらした所（ずらした x と本人の今いる y の点から、四方で最も近い所）
  const homeLevel = terrainLevelAt(a.homeX, a.homeY);
  const towardSea = homeLevel < 0.5;
  const tx = clampWorld(a.homeX + (h - 0.5) * 0.3, 0.08);
  a.task = {
    kind: 'desire',
    refId: -1,
    ...nearestAtLevel(tx, a.y, clamp(towardSea ? homeLevel + 0.12 + 0.1 * h : homeLevel - 0.12 - 0.1 * h, 0.12, 0.88)),
    until: state.tick + JOURNEY_TICKS,
    intent: '言葉より直に触れたくて、遠くの土地を歩く',
  };
}

/** 自立欲：買わずに、自分の手で食料を採って食べる */
export function forageForSelf(state: SimulationWorldState, a: WorldAgent): void {
  if (a.energy < 25) return;
  // 海・山の民は自分の食料源を自分の手で採る（食料は種族ごとに閉じる。NativeMetabolism）
  if (a.species !== 'human') {
    const ate = feedSelf(state, a, FORAGE_EFFORT);
    noteLeak(state, '自立欲の食事', ate > 0 ? '本人が食べた量で分岐:食べた' : '本人が食べた量で分岐:食べなかった');
    if (ate <= 0) return;
    a.energy -= 4;
    state.desires.stats.forages++;
    satisfyDesire(state, a, 'autonomy');
    return;
  }
  // 人間の自立欲の採取：食料は、本人の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・道しるべ・修繕・補強・SelfProvision・goHarvest と同じ既存の判定。
  // 新しい半径・閾値・移動や旅・記憶・在庫は置いていない）の rawFood だけから採る。手の届く帯域に rawFood の種がなければ（量0と同じく）何も変えず戻る。
  // 生態系のパッチは帯域の中の個々のx位置を持たない（未接続）。測定は forageMat: のキーで数える（判断には戻さない）
  const reach = reachableBands(a);
  const rawFoodDefs = state.ecosystem.species.map((sp) => ({ sp, d: getSpeciesDefinition(sp.speciesId) })).filter(({ d }) => d.product === 'rawFood');
  const inReach = rawFoodDefs.some(({ d }) => reach.includes(d.band));
  const mk = 'forageMat:';
  const outBiomass = (): number => rawFoodDefs.reduce((t, { sp, d }) => (reach.includes(d.band) ? t : t + sp.patches.reduce((v, x) => v + x, 0)), 0);
  const outTaken = (): number => rawFoodDefs.reduce((t, { sp, d }) => (reach.includes(d.band) ? t : t + (state.harvest.stats.personalTaken[sp.speciesId] ?? 0)), 0);
  const out0 = outBiomass();
  const outTaken0 = outTaken();
  const sat0 = a.satiety;
  const en0 = a.energy;
  const fg0 = state.desires.stats.forages;
  noteCausal(state, `${mk}試みた延べ（本人の帯域）:${bandAt(a.x, a.y)}`);
  noteCausal(state, `${mk}手の届く帯域に rawFood の種が${inReach ? '含まれていた' : '含まれていなかった'}`);
  const take = partsTaker(state, a, 'forage');
  const got = harvestProduct(
    state.ecosystem,
    'rawFood',
    FORAGE_EFFORT,
    (id, amount) => {
      noteCausal(state, `${mk}採れた種の帯域別内訳（本人の帯域:種の帯域）:${bandAt(a.x, a.y)}:${getSpeciesDefinition(id).band}`, amount);
      take(id, amount);
    },
    reach
  );
  // 手の届く帯域の外で、生態系の減少・パーツの付与・満腹・体力・forages が動いていれば数える（構造上0。測定のためだけで判断には戻さない）
  if (outBiomass() < out0 - 1e-9 || outTaken() > outTaken0 + 1e-9 || (got <= 0 && (a.satiety !== sat0 || a.energy !== en0 || state.desires.stats.forages !== fg0))) {
    noteCausal(state, `${mk}範囲外で起きた:生態系減少・パーツの付与・満腹・体力・forages`);
  }
  if (got <= 0) {
    noteCausal(state, `${mk}${inReach ? '手の届く範囲だったが量0だった' : '手の届く範囲になく採らなかった'}`);
    return;
  }
  noteCausal(state, `${mk}採れた件数（本人の帯域）:${bandAt(a.x, a.y)}`);
  noteCausal(state, `${mk}採れた量（計）`, got);
  a.satiety = Math.min(100, a.satiety + FORAGE_SATIETY * got);
  a.energy -= 4;
  state.desires.stats.forages++;
  satisfyDesire(state, a, 'autonomy');
}

/** 解放欲：持ち物を近くのいちばん貧しい人へ手放す。持つ物がなければ住まいを移す */
function release(state: SimulationWorldState, a: WorldAgent): void {
  const st = state.desires.stats;
  if (a.wealth > 2) {
    const r = infoDistance(state.scale, 'deedSee');
    let poorest: WorldAgent | null = null;
    for (const o of nearbyAgents(state, a.x, a.y, r)) {
      if (o === a || !isSocialBeing(o) || Math.hypot(o.x - a.x, o.y - a.y) > r) continue;
      // 手放す相手は、本人がいま知覚している者だけ（2026-12-20 その11）。誰がいちばん貧しいか（相手の持ち塩貨）を読む部分は残した
      if (!perceivesPerson(state, a, o)) continue;
      if (!poorest || o.wealth < poorest.wealth || (o.wealth === poorest.wealth && o.id < poorest.id)) poorest = o;
    }
    if (poorest && poorest.wealth < a.wealth) {
      bumpInfoLearn(state, '残した経路:解放欲で手放す相手を知覚した相手の持ち塩貨で選んだ（相手の内側）');
      const gift = a.wealth * RELEASE_SHARE;
      a.wealth -= gift;
      a.dayExemptLoss += gift;
      poorest.wealth += gift;
      st.gifts++;
      satisfyDesire(state, a, 'release');
      return;
    }
  }
  const h = hash01(a.id ^ 0x5f3, state.tick);
  a.homeX = clampWorld(a.homeX + (h - 0.5) * 2 * RELOCATE_SPAN, 0.06);
  st.relocations++;
  satisfyDesire(state, a, 'release');
}
