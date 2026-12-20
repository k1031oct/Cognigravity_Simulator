/**
 * 空間の出来事：道に迷った・声が届かなかった・荷を落とした（DATA_FLOW.md 7章）
 *
 * 出来事は個体の記憶に残り、失敗と改善のサイクル（encounterProblem）の問題になる。
 * 問題の値は「危ない機会のうち失敗した割合」をならした値で、機会がなければ動かない（待つだけで治ったことにしない）。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import type { WorldAgent } from '../../models/WorldAgent';
import type { SpatialEventKind } from '../../models/SpaceTypes';
import { FOOD_ITEMS } from '../../data/foodItems';
import { ROUGH_WIND, THICK_MIST } from '../../data/spaceMedia';
import { metersToNorm } from '../../data/worldScale';
import { addFood } from '../../models/EcosystemGrid';
import { isSocialBeing } from '../../models/SpeciesSociety';
import { encounterProblem } from '../LearningCycle';
import { nearbyAgents } from '../InformationPropagation';
import { writeWhatIKnow } from '../RecordedMedia';
import { noteAtPlace } from './PlacePackets';
import { goodsReach } from './Sight';
import { bumpThreatSpace } from '../ThreatSpaceMeter';

const MEMORIES_MAX = 12;
/** 1つの機会が値を動かす重み（声は機会が多いので軽い） */
const WEIGHT: Record<SpatialEventKind, number> = { astray: 0.35, unheard: 0.12, spill: 0.35, omen: 0.35, unseen: 0.12, misseen: 0.35, trapped: 1, cavein: 0.35, decay: 0.25, den: 0.35, beast_talk: 0.35 };
const LEVEL: Record<SpatialEventKind, 'strayLevel' | 'unheardLevel' | 'spillLevel' | 'omenLevel' | 'unseenLevel' | 'misseenLevel' | 'trappedLevel' | 'caveinLevel' | 'decayLevel' | 'denLevel' | 'talkLevel'> = { astray: 'strayLevel', unheard: 'unheardLevel', spill: 'spillLevel', omen: 'omenLevel', unseen: 'unseenLevel', misseen: 'misseenLevel', trapped: 'trappedLevel', cavein: 'caveinLevel', decay: 'decayLevel', den: 'denLevel', beast_talk: 'talkLevel' };
/** 続けてこれだけ声が届かなければ、出来事として気づく */
const UNHEARD_RUN = 3;
/** 荷の煽られ（1ティックあたり）：荒い風・迷い・重い足元 */
const JOSTLE_WIND = 0.12;
const JOSTLE_ASTRAY = 0.06;
const JOSTLE_DRAG = 0.15;
/** 一度に落とす割合・落ちた荷が傷むまで・拾える距離（m） */
const SPILL_SHARE = 0.35;
const DROP_LIFE = 60;
const PICK_M = 60;

/** 危ない機会を1つ数える。failed なら値が上がり、無事なら下がる */
export function noteChance(state: SimulationWorldState, a: WorldAgent, kind: SpatialEventKind, failed: boolean): void {
  const st = state.space.stats;
  st.chances[kind]++;
  const key = LEVEL[kind];
  a.spatial[key] += ((failed ? 1 : 0) - a.spatial[key]) * WEIGHT[kind];
  if (!failed) return;
  st.events[kind]++;
}

/** 出来事：記憶に残し、問題として学習のサイクルに渡す */
export function spatialFailure(state: SimulationWorldState, a: WorldAgent, kind: SpatialEventKind): void {
  const s = a.spatial;
  s.memories.push({ kind, cell: s.cell, x: a.x, y: a.y, tick: state.tick });
  if (s.memories.length > MEMORIES_MAX) s.memories.shift();
  if (!isSocialBeing(a)) return;
  state.space.stats.toLearning[kind]++;
  encounterProblem(state, a, a, kind, false);
}

/* ─────────────── 声 ─────────────── */

/** 霧か風で声が弱まる所で、話すのを控える人か（対策「収まるのを待つ」） */
export function holdsTongue(state: SimulationWorldState, a: WorldAgent): boolean {
  const s = a.spatial;
  if (s.hushUntil <= state.tick || (s.mist <= THICK_MIST && s.wind <= ROUGH_WIND)) return false;
  state.space.stats.heldTongue++;
  return true;
}

/**
 * 発話のあと：晴れていれば届いたはずの相手に届かなかったか。range はいま届く距離、clear は晴れた日の距離、
 * hidden は晴れていれば届く所に聞き手がいたか（呼び出し側が数える）
 */
export function noteVoice(state: SimulationWorldState, a: WorldAgent, heard: boolean, hidden: boolean): void {
  const s = a.spatial;
  if (heard) {
    noteChance(state, a, 'unheard', false);
    s.unheardRun = 0;
    return;
  }
  if (!hidden) return;
  // 「書き残す」と決めた人は、届かなかった言葉を記録に残す（残せれば、伝えるのには成功している）
  if (s.noteUntil > state.tick && writeWhatIKnow(state, a)) {
    state.space.stats.notesLeft++;
    noteChance(state, a, 'unheard', false);
    s.unheardRun = 0;
    return;
  }
  noteChance(state, a, 'unheard', true);
  if (++s.unheardRun < UNHEARD_RUN) return;
  s.unheardRun = 0;
  spatialFailure(state, a, 'unheard');
}

/** 晴れた日の距離の中に、いまの距離では届かない聞き手がいるか */
export function someoneBeyond(state: SimulationWorldState, a: WorldAgent, range: number, clear: number): boolean {
  for (const o of nearbyAgents(state, a.x, a.y, clear)) {
    if (o === a) continue;
    const d = Math.hypot(o.x - a.x, o.y - a.y);
    if (d > range && d <= clear) return true;
  }
  return false;
}

/* ─────────────── 荷 ─────────────── */

/** 道中の1ティック：荷が煽られ、重なると落とす。落とした量を返す */
export function jostleLoad(state: SimulationWorldState, a: WorldAgent, carried: number, drag: number): number {
  const s = a.spatial;
  if (carried <= 0) return 0;
  let push = JOSTLE_WIND * Math.max(0, s.wind - ROUGH_WIND) / (1 - ROUGH_WIND) + JOSTLE_DRAG * Math.max(0, drag - 1.05);
  if (s.astrayUntil > state.tick) push += JOSTLE_ASTRAY;
  if (s.bindUntil > state.tick) push *= 0.2;
  if (s.lightUntil > state.tick) push *= 0.6;
  s.jostle += push;
  if (s.jostle < 1) return 0;
  s.jostle = 0;
  const lost = spill(state, a, carried * SPILL_SHARE);
  if (lost <= 0) return 0;
  noteChance(state, a, 'spill', true);
  spatialFailure(state, a, 'spill');
  return lost;
}

/** 荷を持った道中が終わった（落とさずに済んだ機会を数える） */
export function noteHaulDone(state: SimulationWorldState, a: WorldAgent, carried: number): void {
  // 煽られもしなかった道中は、危ない機会に数えない
  if (carried > 0 && a.spatial.jostle > 0.05) noteChance(state, a, 'spill', false);
  a.spatial.jostle = 0;
}

function spill(state: SimulationWorldState, a: WorldAgent, amount: number): number {
  let left = amount;
  const food: Partial<Record<(typeof FOOD_ITEMS)[number]['id'], number>> = {};
  for (const f of FOOD_ITEMS) {
    if (left <= 1e-9) break;
    const take = Math.min(a.larder.food[f.id], left);
    if (take <= 0) continue;
    a.larder.food[f.id] -= take;
    food[f.id] = take;
    left -= take;
  }
  const lost = amount - left;
  if (lost <= 1e-6) return 0;
  state.space.drops.push({ x: a.x, y: a.y, food, amount: lost, ownerId: a.id, tick: state.tick });
  state.space.stats.foodSpilled += lost;
  noteAtPlace(state, a.x, a.y, 'dropped', a.id, '道中で落ちた荷');
  return lost;
}

/** 仕留められた獣の体（肉）をその場に残す。持ち主はいない（ownerId −1） */
export function leaveCarcass(state: SimulationWorldState, x: number, y: number, meat: number, hunterId?: number): void {
  if (meat <= 0) return;
  state.space.drops.push({ x, y, food: { meat }, amount: meat, ownerId: -1, tick: state.tick, carcass: true, hunterId });
  bumpThreatSpace(state, '獲物の体:場に残った（体）');
  bumpThreatSpace(state, '獲物の体:場に残った肉の量', meat);
}

/**
 * 落ちた荷は、通りかかって気づいた人間が拾うか、傷んで土に還る。仕留められた獣の体（肉）は、気づいた社会の者（三種族）が拾う。
 * 気づくのは、拾える距離（PICK_M）の内で、荷を見分けられる距離（既存の Sight.goodsReach：人に気づける距離×荷まで見分ける割合。霧・遮蔽で縮む）の内にいる人だけ。
 * 気づいた人のうち、いちばん近い人が拾う（2026-12-20 脅威・空間の塊。以前は 60m 内の最寄りの人間が気づいたかを問わず拾った）
 */
export function processDrops(state: SimulationWorldState): void {
  const sp = state.space;
  if (sp.drops.length === 0) return;
  const r = metersToNorm(state.scale, PICK_M);
  sp.drops = sp.drops.filter((d) => {
    const what = d.carcass ? '獲物の体' : '落ちた荷';
    if (state.tick - d.tick > DROP_LIFE) {
      if (d.carcass) bumpThreatSpace(state, `${what}:誰も拾わず傷んだ`);
      else {
        sp.stats.foodRotted += d.amount;
        bumpThreatSpace(state, `${what}:誰も拾わず傷んだ`);
      }
      return false;
    }
    // 落とした当人は、その場では気づかない
    if (state.tick - d.tick < 2) return true;
    let best: WorldAgent | null = null;
    let bd = r;
    let unseen = false;
    for (const o of nearbyAgents(state, d.x, d.y, r)) {
      if (d.carcass ? !isSocialBeing(o) : o.species !== 'human') continue;
      const dist = Math.hypot(o.x - d.x, o.y - d.y);
      if (dist > r) continue;
      if (dist > goodsReach(state, o, d.x, d.y)) {
        unseen = true;
        continue;
      }
      if (dist < bd || (dist === bd && best && o.id < best.id)) {
        best = o;
        bd = dist;
      }
    }
    if (!best) {
      if (unseen) bumpThreatSpace(state, `${what}:拾える距離の内に人がいたが気づかなかった（延べ。以前なら拾われていた）`);
      return true;
    }
    for (const f of FOOD_ITEMS) addFood(best.larder, f.id, d.food[f.id] ?? 0);
    if (!d.carcass) sp.stats.foodFound += d.amount;
    bumpThreatSpace(state, `${what}:気づいた人が拾った（${best.species}${d.carcass ? (best.id === d.hunterId ? '・最後に傷を負わせた人' : '・他の人') : best.id === d.ownerId ? '・落とした本人' : '・他の人'}）`);
    if (d.carcass) bumpThreatSpace(state, '獲物の体:拾われた肉の量', d.amount);
    return false;
  });
}
