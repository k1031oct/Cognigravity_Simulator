/**
 * 中区画：建物・集落・穴/洞窟・遺構（DATA_FLOW.md 7章）
 *
 * 場所は「状態」（広さ・深さ・壁・崩れ具合・中の気候）と「履歴」（誰が掘った・建てた・刻んだ、何が眠っているか）を持つ。
 * 中の気候は粗い層の値を境界条件として、壁が薄いほど速く外へ寄る。寄り方は指数で解くので、人のいない場所は
 * まとめて更新しても、外の値が同じなら結果は変わらない（細かさは人がいるかどうかで決まる）。
 * 掘る・建てる・刻むの入口もここに置く（社会の行動がその場で空間を書き換える）。乱数は使わない。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import type { WorldAgent } from '../../models/WorldAgent';
import type { Building } from '../../models/SocialTypes';
import { coarseIndex, COARSE_COLS, COARSE_PER_X, COARSE_PER_Y, COARSE_ROWS, type PlaceEventKind, type PlaceKind, type PlacePacket } from '../../models/SpaceTypes';
import { metersToNorm } from '../../data/worldScale';
import { clamp } from '../../utils/math';
import { deepenCell, windSpeedAt } from './CoarseField';
import { waterDepth } from './Terrain';
import { clearOmen, knowsOmen } from './CaveOmens';
import { caveIn, clearRubble } from './CaveIns';
import { caveFatigue } from './Fatigue';

/** 人のいない場所をまとめて更新する間隔 */
const IDLE_INTERVAL = 12;
/** 建物・領域と場所の付き合わせの間隔 */
const SYNC_INTERVAL = 20;
const HISTORY_MAX = 16;
const RESTS_MAX = 6;
/** 場所の数の上限（あふれたら、浅く履歴の少ない穴から埋もれる） */
const PLACES_MAX = 260;
/** 同じ穴とみなす距離（m）と、洞窟と呼べる深さ */
const PIT_MERGE_M = 120;
export const CAVE_DEPTH = 4;
/** 穴が砂と潮で埋まる速さ（1ティック。洞窟は埋まりにくい） */
const PIT_FILL = 0.0012;
/** 崩れた時に、土砂のかぶさった人が失う体力 */
const BURIED_ENERGY = 12;
/** 掘る仕事1で除けられる、入口を塞いだ土砂 */
const RUBBLE_PER_WORK = 0.2;
const BUILDING_M = 28;

export function notePlace(p: PlacePacket, tick: number, kind: PlaceEventKind, who: number | null, what: string): void {
  p.history.unshift({ tick, kind, who, what });
  if (p.history.length > HISTORY_MAX) p.history.length = HISTORY_MAX;
}

function addRest(p: PlacePacket, what: string): void {
  if (p.rests.includes(what)) return;
  p.rests.push(what);
  if (p.rests.length > RESTS_MAX) p.rests.shift();
}

function newPlace(state: SimulationWorldState, kind: PlaceKind, x: number, y: number, radius: number, wall: number, refId: number): PlacePacket {
  const f = state.space.field;
  const i = coarseIndex(x, y);
  const p: PlacePacket = {
    id: state.space.nextPlaceId++, kind, x, y, radius, depth: 0, wall, integrity: 1,
    mist: f.mist[i], wind: windSpeedAt(f, i), heat: f.heat[i], updatedTick: state.tick,
    refId, history: [], workers: {}, rests: [], omen: 0, omenRound: 0, noticed: 0, shoredUntil: -1, blocked: 0, nest: null, shunUntil: -1,
    origin: 'dug', band: null, visits: 0, visitors: [],
  };
  state.space.places.push(p);
  // 自然洞窟は上限に数えない（世界の側の地形なので埋もれない）
  if (state.space.places.length > PLACES_MAX + naturalCount(state)) dropFaintest(state);
  return p;
}

const naturalCount = (state: SimulationWorldState): number => state.space.places.reduce((n, p) => n + (p.origin === 'natural' ? 1 : 0), 0);

function dropFaintest(state: SimulationWorldState): void {
  const ps = state.space.places;
  const rank = (p: PlacePacket): number => (p.origin === 'natural' ? 1e6 : 0) + (p.kind === 'building' || p.kind === 'settlement' || state.space.trapped.some((t) => t.placeId === p.id) ? 1000 : 0) + p.depth * 4 + p.history.length + p.rests.length * 2;
  let worst = 0;
  for (let i = 1; i < ps.length; i++) if (rank(ps[i]) < rank(ps[worst])) worst = i;
  ps.splice(worst, 1);
}

function nearestPlace(state: SimulationWorldState, x: number, y: number, r: number, kinds: readonly PlaceKind[]): PlacePacket | null {
  let best: PlacePacket | null = null;
  let bd = r;
  for (const p of state.space.places) {
    if (!kinds.includes(p.kind)) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bd || (d === bd && best === null)) {
      best = p;
      bd = d;
    }
  }
  return best;
}

/* ─────────────── 社会 → 空間 ─────────────── */

/** 掘る：近くに穴があれば深まり、なければ新しい穴になる。深まれば洞窟になる */
export function digAt(state: SimulationWorldState, x: number, y: number, work: number, who: WorldAgent | null, what: string): PlacePacket {
  const st = state.space.stats;
  const p =
    nearestPlace(state, x, y, metersToNorm(state.scale, PIT_MERGE_M), ['pit', 'cave', 'ruin']) ??
    newPlace(state, 'pit', x, y, metersToNorm(state.scale, 12), 0.3, -1);
  // 崩れて塞がっていれば、まず土砂を除ける（残った手で深める）
  let dug = work;
  if (p.blocked > 0) {
    dug -= clearRubble(state, p, work * RUBBLE_PER_WORK) / RUBBLE_PER_WORK;
    notePlace(p, state.tick, 'cleared', who?.id ?? null, '崩れた土砂を除けた');
    if (dug <= 1e-9) return p;
  }
  p.depth += dug;
  st.dugWork += dug;
  if (p.origin === 'natural') st.caves.dugIntoNatural += dug;
  if (who) p.workers[who.id] = (p.workers[who.id] ?? 0) + dug;
  p.radius = metersToNorm(state.scale, Math.min(60, 12 + 5 * p.depth));
  if (p.kind !== 'ruin') p.wall = Math.min(0.9, 0.3 + 0.12 * p.depth);
  deepenCell(state.space.field, coarseIndex(x, y), dug);
  // 毎ティックの採掘で履歴が埋まらないよう、同じ人の続きの掘りは1つにまとめる
  const last = p.history[0];
  if (!last || last.kind !== 'dug' || last.who !== (who?.id ?? null)) notePlace(p, state.tick, 'dug', who?.id ?? null, what);
  else last.tick = state.tick;
  if (p.kind === 'pit' && p.depth >= CAVE_DEPTH) {
    p.kind = 'cave';
    st.cavesFormed++;
  }
  return p;
}

/**
 * (x, y) の r の内に、掘った跡（掘られた履歴のある穴・洞窟・遺構）が残っているか（2026-12-20 その11）。
 * 噂の鉱脈の場所に着いた人が、その場で見て「掘り尽くされた跡」と分かるかに使う（場所の物理。新しい値は置かない）
 */
export function dugTraceAt(state: SimulationWorldState, x: number, y: number, r: number): boolean {
  for (const p of state.space.places) {
    if (p.kind !== 'pit' && p.kind !== 'cave' && p.kind !== 'ruin') continue;
    if (Math.hypot(p.x - x, p.y - y) > r + p.radius) continue;
    if (p.history.some((e) => e.kind === 'dug')) return true;
  }
  return false;
}

/** 建てる：建物が建つと、その場に区画ができる */
export function raiseBuilding(state: SimulationWorldState, b: Building, label: string): void {
  const p = newPlace(state, 'building', b.x, b.y, metersToNorm(state.scale, BUILDING_M), 0.75, b.id);
  notePlace(p, state.tick, 'built', b.builderIds[0] ?? b.ownerId, label);
  state.space.stats.placesBuilt++;
}

/** 刻む・荷が落ちる：近くの場所の履歴と、そこに眠るものになる */
export function noteAtPlace(state: SimulationWorldState, x: number, y: number, kind: 'inscribed' | 'dropped', who: number | null, what: string): void {
  if (kind === 'inscribed') state.space.stats.inscriptions++;
  const p = nearestPlace(state, x, y, metersToNorm(state.scale, 80), ['pit', 'cave', 'ruin', 'building']) ?? nearestSettlement(state, x, y);
  if (!p) return;
  notePlace(p, state.tick, kind, who, what);
  if (p.kind !== 'settlement') addRest(p, what);
}

function nearestSettlement(state: SimulationWorldState, x: number, y: number): PlacePacket | null {
  const p = nearestPlace(state, x, y, 1, ['settlement']);
  return p && Math.hypot(p.x - x, p.y - y) <= p.radius ? p : null;
}

/* ─────────────── 毎ティック ─────────────── */

/** 建物・領域・遺構の移り変わりを場所に写す */
function syncPlaces(state: SimulationWorldState): void {
  const sp = state.space;
  const buildings = new Map(state.buildings.map((b) => [b.id, b]));
  const settled = new Set<number>();
  const territories = new Map(state.territories.map((t) => [t.id, t]));
  for (const p of sp.places) {
    if (p.kind === 'building') {
      const b = buildings.get(p.refId);
      if (b) p.integrity = clamp(1 - b.wear, 0, 1);
      else fallToRuin(state, p, 'collapsed', '使う人が絶えて崩れた建物');
    } else if (p.kind === 'settlement') {
      const t = territories.get(p.refId);
      settled.add(p.refId);
      if (!t || t.ruinTick !== null) {
        fallToRuin(state, p, 'abandoned', `人の絶えた${t ? `『${t.baseName}』` : '集落'}`);
        continue;
      }
      p.x = t.x;
      p.y = t.y;
      p.radius = t.radius;
      // 家が建て込むほど、集落は風と霧を和らげる
      p.wall = Math.min(0.45, 0.05 + t.memberIds.length / 250);
    }
  }
  for (const t of state.territories) {
    if (t.ruinTick !== null || settled.has(t.id)) continue;
    const p = newPlace(state, 'settlement', t.x, t.y, t.radius, 0.05, t.id);
    notePlace(p, state.tick, 'founded', null, `『${t.baseName}』に人が住み着いた`);
  }
}

function fallToRuin(state: SimulationWorldState, p: PlacePacket, kind: 'collapsed' | 'abandoned', what: string): void {
  p.kind = 'ruin';
  p.integrity = 0.4;
  p.wall = 0.35;
  p.radius = Math.min(p.radius, metersToNorm(state.scale, 60));
  notePlace(p, state.tick, kind, null, what);
}

export type PlaceIndex = Map<number, PlacePacket[]>;

/** 升 → そこに掛かる場所（狭い場所が先） */
function indexPlaces(places: readonly PlacePacket[]): PlaceIndex {
  const out: PlaceIndex = new Map();
  for (const p of places) {
    const c0 = Math.max(0, Math.floor((p.x - p.radius) * COARSE_PER_X));
    const c1 = Math.min(COARSE_COLS - 1, Math.floor((p.x + p.radius) * COARSE_PER_X));
    const r0 = Math.max(0, Math.floor((p.y - p.radius) * COARSE_PER_Y));
    const r1 = Math.min(COARSE_ROWS - 1, Math.floor((p.y + p.radius) * COARSE_PER_Y));
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        const list = out.get(r * COARSE_COLS + c);
        if (list) list.push(p);
        else out.set(r * COARSE_COLS + c, [p]);
      }
  }
  for (const list of out.values()) list.sort((a, b) => a.radius - b.radius || a.id - b.id);
  return out;
}

/** 場所の中の気候を外の値へ寄せる（経過した分をまとめて解く） */
function relax(state: SimulationWorldState, p: PlacePacket): void {
  const f = state.space.field;
  const i = coarseIndex(p.x, p.y);
  const dt = state.tick - p.updatedTick;
  if (dt <= 0) return;
  const shut = p.wall * p.integrity;
  // 遮られた場所は、霧が入りにくく風が弱く、熱は外の揺れが届かない
  const k = 1 - Math.exp(-dt * (1.05 - shut));
  const under = p.kind === 'cave' || p.kind === 'pit' ? 1 - 0.5 * shut : 1 - shut;
  p.mist += (f.mist[i] * under - p.mist) * k;
  p.wind += (windSpeedAt(f, i) * (1 - shut) - p.wind) * k;
  p.heat += (f.heat[i] * (1 - shut) - p.heat) * k;
  p.updatedTick = state.tick;
}

/** 穴は埋まり、岩の疲労（潮・霧・濁り・高低差・経年・使う事）が溜まって崩れる。崩れれば、中にいた人は閉じ込められる（CaveIns） */
function wearPits(state: SimulationWorldState, tide: number, inside: Map<number, WorldAgent[]>): void {
  const sp = state.space;
  let gone = false;
  for (const p of sp.places) {
    if (p.kind !== 'pit' && p.kind !== 'cave') continue;
    if (p.kind === 'pit') p.depth -= PIT_FILL;
    if (waterDepth(state, p.x, p.y, tide) > 0) sp.terrain.stats.pitsFlooded++;
    // 岩の疲労：潮（深い穴ほど奥まで洗う）・霧・濁り・高低差・経年と、中にいる人で溜まる（space/Fatigue）
    p.integrity -= caveFatigue(state, p, tide, inside.get(p.id) ?? [], p.depth / CAVE_DEPTH);
    if (p.integrity <= 0) {
      sp.stats.collapses++;
      sp.stats.caves.collapses[p.origin]++;
      if (p.band !== null) sp.stats.caves.collapsesByBand[p.band]++;
      sp.fatigue.broken.cave++;
      if (p.noticed > 0) {
        sp.stats.collapsesNoticed++;
        sp.fatigue.brokenNoticed.cave++;
      }
      const caught = caveIn(state, p, inside.get(p.id) ?? []);
      p.integrity = 1;
      // 自然洞窟は崩れても洞窟のまま（土砂で浅くなるだけで、穴として埋まり消えはしない）
      p.kind = p.origin === 'natural' || p.depth >= CAVE_DEPTH ? 'cave' : 'pit';
      p.wall = Math.min(0.9, 0.3 + 0.12 * p.depth);
      const why = waterDepth(state, p.x, p.y, tide) > 0 ? '潮に洗われて' : '岩が疲れて';
      notePlace(p, state.tick, 'collapsed', null, p.blocked < 0.9 ? `${why}、一部が崩れた` : `${why}崩れた`);
      for (const a of caught) {
        a.energy -= BURIED_ENERGY;
        a.lastWoundTick = state.tick;
        sp.stats.buried++;
        if (knowsOmen(a, p)) sp.stats.buriedNoticed++;
      }
      clearOmen(p);
    }
    if (p.depth <= 0) gone = true;
  }
  if (gone) sp.places = sp.places.filter((p) => (p.kind !== 'pit' && p.kind !== 'cave') || p.origin === 'natural' || p.depth > 0);
}

/** 毎ティック：場所を更新し、升からの引き表を返す */
export function updatePlaces(state: SimulationWorldState, tide: number): PlaceIndex {
  const sp = state.space;
  if (state.tick % SYNC_INTERVAL === 0) syncPlaces(state);
  const inside = new Map<number, WorldAgent[]>();
  for (const a of state.agents) {
    if (a.spatial.placeId === null) continue;
    const list = inside.get(a.spatial.placeId);
    if (list) list.push(a);
    else inside.set(a.spatial.placeId, [a]);
  }
  wearPits(state, tide, inside);
  for (const p of sp.places) if (inside.has(p.id) || (state.tick + p.id) % IDLE_INTERVAL === 0) relax(state, p);
  return indexPlaces(sp.places);
}

/** (x, y) を含む、いちばん狭い場所 */
export function placeAt(index: PlaceIndex, x: number, y: number): PlacePacket | null {
  for (const p of index.get(coarseIndex(x, y)) ?? []) if (Math.hypot(p.x - x, p.y - y) <= p.radius) return p;
  return null;
}
