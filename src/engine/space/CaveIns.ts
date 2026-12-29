/**
 * 崩れた穴に閉じ込められること（docs/fix-plan-2-2026-12-12.md 3章。DATA_FLOW.md 7章）
 *
 * 崩れる条件は変えない（PlacePackets.wearPits）。崩れた時に、土砂が入口と中を塞ぐ割合（blocked）が穴の深さと崩れた所で決まり、
 * 中にいた人は閉じ込められる。崩れた所の近くにいた人には土砂がかぶさる（pinned）。
 *
 * - 抜け出す：かぶさった土砂を除け、塞いでいる土砂を通れるまで（PASSABLE）掘れば出られる。中の人どうしは同じ土砂を掘る。
 *   放っておいてももがいて少しずつ掘る。掘る・助けを呼ぶ・力を残す は学習の対策（trapped）で、
 *   成否は評価の窓での「塞いでいる土砂」の前後比較で決まる（抜け出せば 0）
 * - 助ける：埋まるのを見た身内と親しい人、呼ぶ声の届いた人が外から掘る
 * - 見る：人が埋まる場面・閉じ込められたままの死を見た人と、抜け出した本人は、学習の問題（cavein）になる。
 *   値は「深い穴の近くにいた機会のうち、崩れる範囲にいた割合」
 *
 * 乱数は使わない（崩れた所は場所・ティックの決定論的ハッシュ）。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import type { WorldAgent } from '../../models/WorldAgent';
import { spaceHash, type PlacePacket, type Trapped } from '../../models/SpaceTypes';
import { metersToNorm } from '../../data/worldScale';
import { clamp } from '../../utils/math';
import { isSocialBeing } from '../../models/SpeciesSociety';
import { nearbyAgents } from '../InformationPropagation';
import { relationTo } from '../Relations';
import { practise, skillLevel } from '../Skills';
import { noteChance, spatialFailure } from './SpatialEvents';
import { CAVE_DEPTH, notePlace } from './PlacePackets';
import { sightReach } from './Sight';
import { bumpThreatSpace } from '../ThreatSpaceMeter';

/** 塞いでいる土砂がこれ以下なら、人が通れる */
const PASSABLE = 0.2;
/** これ以上塞げば、ほぼ完全に埋まったとみなす */
const COMPLETE = 0.9;
/** 1ティックに除ける土砂：もがく・掘ると決めて掘る・力を残して掘る・外から掘る。括弧の体力を使う */
const STRUGGLE = { power: 0.015, energy: 0.6 };
const DIG = { power: 0.035, energy: 1.6 };
const REST = { power: 0.008, energy: 0.1 };
const FROM_OUTSIDE = { power: 0.03, energy: 0.8 };
const TOOL_BONUS = 1.3;
/** 土砂を掘る1ティックを、掘る技能の使用いくつ分に数えるか */
const CRAWL_USE = 0.3;
/** 閉じ込められている間、問題として考え直す間隔・助けを呼ぶ間隔 */
const THINK_INTERVAL = 12;
const CALL_INTERVAL = 4;
/** 呼ぶ声の届く距離（m。霧で縮む）・助けに向かう長さ・向かう人に要る体力（後の2つは、助けを求める声へ駆けつける人も同じ。engine/VoiceRush） */
const CALL_M = 300;
export const RESCUE_TICKS = 60;
export const RESCUE_ENERGY = 35;
/** 助けに行く：見知った人はこの関係値から、知らない人の声にはこの近似率から */
const FRIEND = 0.1;
/** 深い穴とみなす深さ（洞窟と呼べる深さの半分）・崩れる範囲（縁からの m）・近くにいるとみなす距離・機会を数える間隔（CaveOmens と同じ） */
const DEEP = 2;
const DANGER_M = 60;
const NEAR_M = 350;
const CHANCE_INTERVAL = 12;
/** 見た人を探す範囲（m。どの目と耳にも足りる広さ。見えたかは Sight の届く距離で決まる） */
const SEEN_FROM_M = 900;

/** 掘る力（体力・道具・掘る技能） */
function digPower(a: WorldAgent, base: number): number {
  return base * clamp(a.energy / 40, 0.2, 1) * (a.hasTool ? TOOL_BONUS : 1) * (0.8 + 0.8 * skillLevel(a, 'miner'));
}

/* ─────────────── 崩れる ─────────────── */

/**
 * 崩れた：塞ぐ割合と残る深さを決め、中にいた人を閉じ込める。people は中にいた人。
 * 体に土砂がかぶさった人を返す（体力を失うのは呼び出し側）
 */
export function caveIn(state: SimulationWorldState, p: PlacePacket, people: readonly WorldAgent[]): WorldAgent[] {
  const st = state.space.stats.caveIns;
  const h = spaceHash(state.tick, p.id);
  // 深い穴ほど多く落ちる
  p.blocked = clamp(0.25 + 0.2 * Math.min(2, p.depth / CAVE_DEPTH) + 0.4 * h, 0, 1);
  if (p.blocked >= COMPLETE) st.complete++;
  else st.partial++;
  p.depth *= 1 - 0.7 * p.blocked;
  // 落ちた所と、その広がり
  const turn = spaceHash(p.id, state.tick) * Math.PI * 2;
  const fx = p.x + Math.cos(turn) * p.radius * 0.5 * h;
  const fy = p.y + Math.sin(turn) * p.radius * 0.5 * h;
  const reach = p.radius * p.blocked;
  const caught: WorldAgent[] = [];
  for (const a of people) {
    const d = Math.hypot(a.x - fx, a.y - fy);
    const pinned = d < reach ? p.blocked * (1 - 0.6 * (d / reach)) : 0;
    const t: Trapped = { placeId: p.id, x: a.x, y: a.y, since: state.tick, pinned, mode: null, modeUntil: -1, helped: false };
    a.spatial.trapped = t;
    a.spatial.rescue = null;
    a.spatial.trappedLevel = Math.max(p.blocked, pinned);
    state.space.stats.chances.trapped++;
    state.space.stats.events.trapped++;
    if (pinned > 0) {
      st.pinned++;
      caught.push(a);
    } else st.shutIn++;
  }
  if (people.length > 0) witness(state, p, people, 'sawBurial');
  return caught;
}

/** 場面を見た人を数え、学習に渡す。身内と親しい人は助けに向かう */
function witness(state: SimulationWorldState, p: { id: number; x: number; y: number }, victims: readonly { id: number }[], scene: 'sawBurial' | 'sawDeath'): void {
  const st = state.space.stats.caveIns;
  let n = 0;
  for (const w of nearbyAgents(state, p.x, p.y, metersToNorm(state.scale, SEEN_FROM_M))) {
    if (w.spatial.trapped || victims.some((v) => v.id === w.id) || w.workCapacity <= 0) continue;
    if (Math.hypot(w.x - p.x, w.y - p.y) > sightReach(state, w, 'person', p.x, p.y)) continue;
    n++;
    st[scene]++;
    if (isSocialBeing(w)) st.witnessLearned++;
    learnCaveIn(state, w);
    if (scene === 'sawBurial' && victims.some((v) => isDear(state, w, v.id))) goRescue(state, w, p.id);
  }
  if (n === 0) st.unseenScenes++;
}

/** 人が埋まるのを見た・自分が埋まった：記憶に残し、学習の問題にする */
function learnCaveIn(state: SimulationWorldState, a: WorldAgent): void {
  a.spatial.caveinTick = state.tick;
  noteChance(state, a, 'cavein', true);
  spatialFailure(state, a, 'cavein');
}

function isDear(state: SimulationWorldState, a: WorldAgent, id: number): boolean {
  if (a.partnerId === id || a.motherId === id || a.fatherId === id) return true;
  const o = state.agents.find((x) => x.id === id);
  if (o && (o.motherId === a.id || o.fatherId === a.id)) return true;
  return relationTo(state, a, id) >= FRIEND;
}

function goRescue(state: SimulationWorldState, a: WorldAgent, placeId: number): void {
  if (a.energy < RESCUE_ENERGY || a.spatial.trapped || a.spatial.rescue) return;
  a.spatial.rescue = { placeId, until: state.tick + RESCUE_TICKS };
  state.space.stats.caveIns.rescuers++;
}

/* ─────────────── 毎ティック ─────────────── */

/** 毎ティック（足元を入れた後）：閉じ込められた人が掘り、助けが外から掘り、深い穴の近くにいた機会を数える */
export function processCaveIns(state: SimulationWorldState): void {
  const sp = state.space;
  const m = (meters: number): number => metersToNorm(state.scale, meters);
  noteDeaths(state);
  sp.deepHoles = [];
  for (const p of sp.places) if ((p.kind === 'pit' || p.kind === 'cave') && p.depth >= DEEP) sp.deepHoles.push({ x: p.x, y: p.y, r: p.radius + m(DANGER_M) });
  const near = m(NEAR_M - DANGER_M);
  // 助ける人が中の人に届くよう、掘り始める前に、いま閉じ込められている人をまとめる
  sp.trapped = state.agents.filter((a) => a.spatial.trapped).map((a) => ({ id: a.id, placeId: a.spatial.trapped!.placeId, x: a.x, y: a.y }));
  for (const a of state.agents) {
    const s = a.spatial;
    if (s.trapped) escapeStep(state, a, s.trapped);
    else if (s.rescue) rescueStep(state, a, s.rescue);
    if (s.caveinTick < 0 || s.trapped || (a.id + state.tick) % CHANCE_INTERVAL !== 0) continue;
    let close = false;
    let inside = false;
    for (const q of sp.deepHoles) {
      const d = Math.hypot(a.x - q.x, a.y - q.y);
      if (d <= q.r + near) close = true;
      if (d <= q.r) inside = true;
    }
    if (!close) continue;
    sp.stats.caveIns.afterNear++;
    if (inside) sp.stats.caveIns.afterInside++;
    noteChance(state, a, 'cavein', inside);
  }
  if (sp.trapped.length > 0) {
    const still = new Set(state.agents.filter((a) => a.spatial.trapped).map((a) => a.id));
    sp.trapped = sp.trapped.filter((t) => still.has(t.id));
  }
}

/** 閉じ込められたまま亡くなった人：まわりの人がそれを見る */
function noteDeaths(state: SimulationWorldState): void {
  const sp = state.space;
  if (sp.trapped.length === 0) return;
  const alive = new Set(state.agents.map((a) => a.id));
  for (const t of sp.trapped) {
    if (alive.has(t.id)) continue;
    sp.stats.caveIns.died++;
    const p = sp.places.find((q) => q.id === t.placeId);
    if (p) notePlace(p, state.tick, 'collapsed', t.id, '閉じ込められたまま亡くなった');
    witness(state, { id: t.placeId, x: t.x, y: t.y }, [], 'sawDeath');
  }
}

function escapeStep(state: SimulationWorldState, a: WorldAgent, t: Trapped): void {
  const s = a.spatial;
  const st = state.space.stats.caveIns;
  const p = state.space.places.find((q) => q.id === t.placeId);
  if (!p) {
    st.released++;
    s.trapped = null;
    s.trappedLevel = 0;
    return;
  }
  st.trappedTicks++;
  a.x = t.x;
  a.y = t.y;
  a.vx = 0;
  a.vy = 0;
  const mode = t.mode !== null && t.modeUntil > state.tick ? t.mode : null;
  const way = mode === 'dig' ? DIG : mode === 'rest' ? REST : STRUGGLE;
  a.energy -= way.energy;
  let work = digPower(a, way.power);
  practise(state, a, 'miner', CRAWL_USE);
  // 体にかぶさった土砂を先に除ける
  const own = Math.min(t.pinned, work);
  t.pinned -= own;
  work -= own;
  const rubble = Math.min(p.blocked, work);
  p.blocked -= rubble;
  st.rubbleBySelf += own + rubble;
  if (mode === 'call' && (state.tick - t.since) % CALL_INTERVAL === 0) callHelp(state, a, p.id);
  s.trappedLevel = t.pinned > 1e-6 || p.blocked > PASSABLE ? Math.max(p.blocked, t.pinned) : 0;
  if (s.trappedLevel === 0) {
    s.trapped = null;
    st.escapeTicks += state.tick - t.since;
    if (t.helped) st.escapedHelped++;
    else st.escapedAlone++;
    notePlace(p, state.tick, 'escaped', a.id, t.helped ? '外から掘ってもらって抜け出した' : '自分で掘って抜け出した');
    if (isSocialBeing(a)) st.survivorLearned++;
    learnCaveIn(state, a);
    return;
  }
  if ((state.tick - t.since) % THINK_INTERVAL === 0) spatialFailure(state, a, 'trapped');
}

/**
 * 本人 o が、声の主 id について持つ接触の記憶（会話・記録で受け取った時に残した引力・斥力。ContactMemory）のうち最も強いものが、
 * 引かれる向き（引力があり、斥力が上回らない。WForces.drawnBy と同じ形）か。声の主の今の W は読まない。記憶がなければ偽
 */
function drawnByMemory(o: WorldAgent, id: number): boolean | null {
  let best: { pull: number; push: number; strength: number } | null = null;
  for (const c of o.contacts) {
    if (c.fromId !== id || c.pull === undefined || c.push === undefined) continue;
    if (!best || c.strength > best.strength) best = { pull: c.pull, push: c.push, strength: c.strength };
  }
  return best ? best.pull > 0 && best.pull >= best.push : null;
}

/**
 * 声の届いた人のうち、親しい人と、考え方の近い人が来る。来るかは聞いた本人が、自分の身内・関係の覚えと、声の主について持つ接触の記憶で決める
 * （2026-12-20 脅威・空間の塊。以前は声の主の今の W と聞き手の W を世界が比べていた）
 */
function callHelp(state: SimulationWorldState, a: WorldAgent, placeId: number): void {
  const r = metersToNorm(state.scale, CALL_M * (1 - 0.6 * a.spatial.mist));
  for (const o of nearbyAgents(state, a.x, a.y, r)) {
    if (o === a || o.workCapacity <= 0 || !isSocialBeing(o) || Math.hypot(o.x - a.x, o.y - a.y) > r) continue;
    if (isDear(state, o, a.id)) {
      bumpThreatSpace(state, '救助:声を聞いて向かった（身内・親しい人）');
      goRescue(state, o, placeId);
      continue;
    }
    if (relationTo(state, o, a.id) < 0) continue;
    const drawn = drawnByMemory(o, a.id);
    if (drawn) {
      bumpThreatSpace(state, '救助:声を聞いて向かった（声の主についての接触の記憶で引かれる）');
      goRescue(state, o, placeId);
    } else bumpThreatSpace(state, drawn === null ? '救助:声を聞いたが向かわなかった（声の主についての接触の記憶がない）' : '救助:声を聞いたが向かわなかった（接触の記憶で引かれない）');
  }
}

function rescueStep(state: SimulationWorldState, a: WorldAgent, r: { placeId: number; until: number }): void {
  const p = state.space.places.find((q) => q.id === r.placeId);
  if (!p || r.until <= state.tick || a.energy < RESCUE_ENERGY / 2 || !state.space.trapped.some((t) => t.placeId === r.placeId)) {
    a.spatial.rescue = null;
    return;
  }
  if (Math.hypot(a.x - p.x, a.y - p.y) > p.radius + metersToNorm(state.scale, 20)) return;
  a.energy -= FROM_OUTSIDE.energy;
  clearRubble(state, p, digPower(a, FROM_OUTSIDE.power));
  practise(state, a, 'miner', CRAWL_USE);
}

/** 外から土砂を除ける。通れるまでは塞いでいる土砂を、通れたら中の人にかぶさった土砂を。使った分を返す */
export function clearRubble(state: SimulationWorldState, p: PlacePacket, work: number): number {
  const rubble = Math.min(p.blocked, work);
  p.blocked -= rubble;
  let used = rubble;
  for (const t of state.space.trapped) {
    if (t.placeId !== p.id) continue;
    const a = state.agents.find((x) => x.id === t.id);
    if (!a?.spatial.trapped) continue;
    a.spatial.trapped.helped = true;
    const off = Math.min(a.spatial.trapped.pinned, work - used);
    a.spatial.trapped.pinned -= off;
    used += off;
  }
  state.space.stats.caveIns.rubbleByOthers += used;
  return used;
}

/* ─────────────── 歩みと掘る先 ─────────────── */

/** 助けに向かう人の歩み（いなければ null） */
export function rescueWay(state: SimulationWorldState, a: WorldAgent): { ux: number; uy: number; stop: boolean } | null {
  const r = a.spatial.rescue;
  if (!r) return null;
  const p = state.space.places.find((q) => q.id === r.placeId);
  if (!p) return null;
  const dx = p.x - a.x;
  const dy = p.y - a.y;
  const d = Math.hypot(dx, dy);
  return d <= p.radius ? { ux: 0, uy: 0, stop: true } : { ux: dx / d, uy: dy / d, stop: false };
}

/** 深い穴に近づかないと決めた人の歩み：崩れる範囲の中なら外へ出て、行き先が範囲の中なら手前で止まる */
export function avoidCaves(state: SimulationWorldState, a: WorldAgent, dx: number, dy: number): { ux: number; uy: number; stop: boolean } | null {
  if (a.spatial.avoidCaveUntil <= state.tick) return null;
  const edge = metersToNorm(state.scale, 150);
  for (const q of state.space.deepHoles) {
    const ox = a.x - q.x;
    const oy = a.y - q.y;
    const d = Math.hypot(ox, oy);
    if (d >= q.r && !(d < q.r + edge && Math.hypot(ox + dx, oy + dy) < q.r)) continue;
    state.space.stats.caveIns.avoidedSteps++;
    if (d >= q.r) return { ux: 0, uy: 0, stop: true };
    return d > 1e-6 ? { ux: ox / d, uy: oy / d, stop: false } : { ux: 1, uy: 0, stop: false };
  }
  return null;
}

/** 深い穴に近づかないと決めた人が、避ける所か（掘る先を選ぶ時に外す） */
export function shunsSpot(state: SimulationWorldState, a: WorldAgent, x: number, y: number): boolean {
  if (a.spatial.avoidCaveUntil <= state.tick) return false;
  for (const q of state.space.deepHoles) {
    if (Math.hypot(x - q.x, y - q.y) >= q.r) continue;
    state.space.stats.caveIns.avoidedDigs++;
    return true;
  }
  return false;
}

/** いちばん近い深い穴（支えを入れる先） */
export function nearestDeepHole(state: SimulationWorldState, a: WorldAgent): PlacePacket | null {
  let best: PlacePacket | null = null;
  let bd = metersToNorm(state.scale, NEAR_M);
  for (const p of state.space.places) {
    if ((p.kind !== 'pit' && p.kind !== 'cave') || p.depth < DEEP) continue;
    const d = Math.hypot(p.x - a.x, p.y - a.y) - p.radius;
    if (d <= bd) {
      best = p;
      bd = d;
    }
  }
  return best;
}

/** 閉じ込められた人の対策：次に考え直すまで、その振る舞いを続ける */
export function chooseEscape(state: SimulationWorldState, a: WorldAgent, mode: 'dig' | 'call' | 'rest', window: number): boolean {
  const t = a.spatial.trapped;
  if (!t) return false;
  t.mode = mode;
  t.modeUntil = state.tick + window;
  if (mode === 'call') callHelp(state, a, t.placeId);
  return true;
}
