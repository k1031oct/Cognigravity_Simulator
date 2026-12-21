/**
 * 施設の結晶化（docs/necessities-commerce-spec-2026-12-11.md 14章）
 *
 * 施設は最初から種類と場所が固定された制度ではない。乱数は使わない。
 *  - 施設がない間も営みは起きる：作る人は自分の住まいで作り、夕べの食事と語りは集まり場（住んでいる領域の中心、
 *    領域がなければ住まいの近所の空き地）で起き、治す人は苦しむ人のもとへ行き、商いは売り手のいる所で成る
 *  - 営みは起きた場所の区画（250m）ごと・種類ごとに数えられ、区画自身の1生活日ごとに薄れる。同じ区画で繰り返しが溜まり、
 *    近ごろそこで営んだ人が3人以上になると、その場所（営みの重心）が施設として名前を持つ
 *  - 施設があれば、近く（住まいから1.5km）の人はその営みのためにそこへ向かう。使われなくなれば薄れて消える
 *  - 名前は「素材・由来＋機能＋形」（ItemNaming）。領域の中なら、領域の名を冠した固有名に育つ
 */

import { observeLabel } from './EmergenceMeter';
import { isSocialBeing } from '../models/SpeciesSociety';
import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { ActivityCell, Venue, VenueKind } from '../models/VenueTypes';
import { VENUE_KINDS } from '../models/VenueTypes';
import { genericName, venueDescriptor } from '../models/ItemNaming';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { metersToNorm } from '../data/worldScale';
import { addOrgRecord } from './OrganizationSystem';
import { fadeCellsOwn, fadeVenuesOwn } from './VenueOwnTime';
import { bumpFamily } from './FamilyMeter';
import { remembersVenueSeen, sightReach } from './space/Sight';
import type { Territory } from '../models/TerritoryTypes';

/** 営みを数える区画（m） */
const CELL_M = 250;
/** 繰り返しが1日ごとに薄れる割合 */
const DECAY = 0.85;
/** 結晶化：区画の繰り返しの量（1日あたりの営みのおよそ /0.15 倍）と、近ごろ営んだ人の数 */
const CRYSTAL_N: Record<VenueKind, number> = { workshop: 12, tavern: 20, clinic: 10, market: 20, shrine: 10, bellpost: 10 };
const CRYSTAL_USERS = 3;
/** 近ごろ営んだ人とみなす長さ */
const USER_MEMORY = FOOD_DAY_TICKS * 5;
/** 同じ種類の施設どうしの間（m）・施設の利用に数える距離（m）・人が通う距離（住まいから、m） */
const SPACING_M = 800;
const VENUE_REACH_M = 300;
export const VISIT_M = 1500;
/** 使われないまま薄れて消えるまで */
const FADE_TICKS = FOOD_DAY_TICKS * 10;
/** 着いたとみなす距離（m） */
export const AT_VENUE_M = 60;

const m = (state: SimulationWorldState, meters: number): number => metersToNorm(state.scale, meters);

/* ─────────────────────────── 集まる場所 ─────────────────────────── */

/** 集まり場の見積もりは、同じティック・同じ住まいの区画なら同じ（毎ティック作り直す） */
let placeCacheTick = -1;
const placeCache = new Map<number, { x: number; y: number }>();

/**
 * 施設のない時の集まり場：住んでいる生きた領域の中心（集落の集まり場）。領域に住んでいなければ、住まいから2km 以内の
 * いちばん近い生きた領域の中心、それもなければ住まいから1km 以内の人間の住まいの重心（近所の空き地）。
 * 誰も知らない固定の場所ではなく、人の住まいと集まりから決まる
 */
export function gatherPlace(state: SimulationWorldState, a: WorldAgent): { x: number; y: number } {
  if (a.territoryId !== null) {
    const t = state.territories.find((x) => x.id === a.territoryId && x.ruinTick === null);
    if (t) return { x: t.x, y: t.y };
  }
  if (placeCacheTick !== state.tick) {
    placeCacheTick = state.tick;
    placeCache.clear();
  }
  const c = m(state, 100);
  const key = Math.floor(a.homeY / c) * 100000 + Math.floor(a.homeX / c);
  const hit = placeCache.get(key);
  if (hit) return hit;
  let place: { x: number; y: number } | null = null;
  const reach = m(state, 2000);
  let bd = Infinity;
  for (const t of state.territories) {
    if (t.ruinTick !== null) continue;
    const d = Math.hypot(t.x - a.homeX, t.y - a.homeY);
    if (d <= reach && d < bd) {
      bd = d;
      place = { x: t.x, y: t.y };
    }
  }
  if (!place) {
    const near = m(state, 1000);
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (const o of state.agents) {
      if (!isSocialBeing(o) || Math.abs(o.homeX - a.homeX) > near || Math.abs(o.homeY - a.homeY) > near) continue;
      if (Math.hypot(o.homeX - a.homeX, o.homeY - a.homeY) > near) continue;
      sx += o.homeX;
      sy += o.homeY;
      n++;
    }
    place = n > 0 ? { x: (Math.round(sx / n / c) + 0.5) * c, y: (Math.round(sy / n / c) + 0.5) * c } : { x: a.homeX, y: a.homeY };
  }
  placeCache.set(key, place);
  return place;
}

/** 住まいから通える、その種類の施設（いちばん近いもの） */
export function venueFor(state: SimulationWorldState, a: WorldAgent, kind: VenueKind): Venue | null {
  const r = m(state, VISIT_M);
  let best: Venue | null = null;
  let bd = Infinity;
  for (const v of state.venues.venues) {
    if (v.kind !== kind) continue;
    const d = Math.hypot(v.x - a.homeX, v.y - a.homeY);
    if (d <= r && (d < bd || (d === bd && best && v.id < best.id))) {
      best = v;
      bd = d;
    }
  }
  return best;
}

/** (x, y) の近く（施設の利用に数える距離）にある、その種類の施設 */
export function venueAt(state: SimulationWorldState, kind: VenueKind, x: number, y: number): Venue | null {
  const r = m(state, VENUE_REACH_M);
  for (const v of state.venues.venues) if (v.kind === kind && Math.hypot(v.x - x, v.y - y) <= r) return v;
  return null;
}

export const isAt = (state: SimulationWorldState, a: WorldAgent, p: { x: number; y: number }): boolean => Math.hypot(a.x - p.x, a.y - p.y) <= m(state, AT_VENUE_M);

/* ─────────────────────────── 営みの記録 ─────────────────────────── */

/** (x, y) で kind の営みが一度起きた（a が営んだ）。施設の近くなら施設の利用、そうでなければ区画の繰り返しに数える */
export function noteActivity(state: SimulationWorldState, kind: VenueKind, a: WorldAgent, x: number, y: number): void {
  const vs = state.venues;
  const v = venueAt(state, kind, x, y);
  if (v) {
    v.uses++;
    v.lastUsedTick = state.tick;
    vs.stats.venueActs[kind]++;
    return;
  }
  vs.stats.organicActs[kind]++;
  const c = m(state, CELL_M);
  const key = Math.floor(y / c) * 1000 + Math.floor(x / c);
  let cell = vs.cells.find((k) => k.kind === kind && k.key === key);
  if (!cell) {
    cell = { kind, key, n: 0, sx: 0, sy: 0, users: [], last: state.tick, fadedTick: state.tick };
    vs.cells.push(cell);
  }
  cell.n++;
  cell.sx += x;
  cell.sy += y;
  cell.last = state.tick;
  const u = cell.users.find((e) => e.id === a.id);
  if (u) u.tick = state.tick;
  else cell.users.push({ id: a.id, tick: state.tick });
  crystallizeBy(state, cell, a);
}

/**
 * 結晶化（2026-12-20 社会・組織の塊）：区画で営んだ人たちの積み重ね（繰り返しの量 CRYSTAL_N と近ごろ営んだ人 CRYSTAL_USERS。値は以前のまま）が
 * 満ちた区画で、いま営んだ本人 a が、その場所の近く（SPACING_M）に同じ種類の施設を知らなければ（見えたものの記憶にない・いま見えていない）、
 * そこが施設として呼ばれるようになる。名は本人の住む領域の名を冠する（その場所が本人の領域の内なら）。
 * 以前は世界の tick%40==23 に全区画を量の順に並べ、世界にある同じ種類の施設との間隔（本人が知っているかを問わない）を見て、
 * その場所を含む領域の名で名付けていた
 */
function crystallizeBy(state: SimulationWorldState, cell: ActivityCell, a: WorldAgent): void {
  if (cell.n < CRYSTAL_N[cell.kind] || cell.users.length < CRYSTAL_USERS) return;
  const vs = state.venues;
  const x = cell.sx / cell.n;
  const y = cell.sy / cell.n;
  const spacing = m(state, SPACING_M);
  let known = false;
  let unknownNear = false;
  for (const v of vs.venues) {
    if (v.kind !== cell.kind || Math.hypot(v.x - x, v.y - y) > spacing * 2) continue;
    const held = remembersVenueSeen(state, a, v.id);
    const see = Math.hypot(v.x - a.x, v.y - a.y) <= sightReach(state, a, v.kind === 'market' ? 'market' : 'facility', v.x, v.y);
    const at = see ? v : held;
    if (at && Math.hypot(at.x - x, at.y - y) <= spacing) {
      known = true;
      break;
    }
    if (Math.hypot(v.x - x, v.y - y) <= spacing) unknownNear = true;
  }
  if (known) {
    noteCrystal(state, '見送った（営んだ本人が近くの同じ種類の施設を知っている）');
    return;
  }
  if (unknownNear) noteCrystal(state, '参考:近くに同じ種類の施設があるが営んだ本人は知らない（基準なら見送っていた）');
  const t = a.territoryId !== null ? state.territories.find((tt) => tt.id === a.territoryId && tt.ruinTick === null) : undefined;
  const inOwn = t !== undefined && Math.hypot(t.x - x, t.y - y) <= t.radius;
  noteCrystal(state, `結晶化した（区画で営んだ人たちの積み重ねと、営んだ本人の知覚・記憶から。名:${inOwn ? '本人の領域の名' : '一般名'}）`);
  crystallize(state, cell, x, y, inOwn ? t : undefined);
  vs.cells = vs.cells.filter((k) => k !== cell);
  syncFacilityFlags(state);
}

const noteCrystal = (state: SimulationWorldState, k: string): void => bumpFamily(state, `社会組織:結晶化:${k}`);

/** 祈り：住まいから通える集まり場（祈りの場があればそこ）で祈る。遠ければその場で祈り、数えない */
export function notePrayer(state: SimulationWorldState, a: WorldAgent): void {
  const shrine = venueFor(state, a, 'shrine');
  const p = shrine ?? gatherPlace(state, a);
  if (Math.hypot(p.x - a.homeX, p.y - a.homeY) > m(state, VISIT_M)) return;
  vsPrayers(state);
  noteActivity(state, 'shrine', a, p.x, p.y);
}
const vsPrayers = (state: SimulationWorldState): void => {
  state.venues.stats.prayers = (state.venues.stats.prayers ?? 0) + 1;
};

/**
 * 見守り：脅威を見て警告した人・持ち場に立つ民兵・霧の中で見張る鐘守りの見守りは、その人のいる所で起きる。
 * 住まいの集まり場の近く（300m）なら集まり場の見張りとして数える（同じ場所で重なれば、そこが詰所になる）
 */
export function noteWatch(state: SimulationWorldState, a: WorldAgent): void {
  if (!isSocialBeing(a)) return;
  const p = gatherPlace(state, a);
  const near = Math.hypot(p.x - a.x, p.y - a.y) <= m(state, VENUE_REACH_M);
  state.venues.stats.watches = (state.venues.stats.watches ?? 0) + 1;
  noteActivity(state, 'bellpost', a, near ? p.x : a.x, near ? p.y : a.y);
}

/* ─────────────────────────── 見直し ─────────────────────────── */

/**
 * 区画の薄れ・営んだ人の除外・区画の消滅・施設の消滅は、区画・施設・覚え自身の経過で毎 Tick 進む（VenueOwnTime。2026-12-20 その4）。
 * 結晶化は、区画で営んだ本人の営みの時に起きる（crystallizeBy。2026-12-20 社会・組織の塊）
 */
export function processVenues(state: SimulationWorldState): void {
  const vs = state.venues;
  fadeCellsOwn(state, DECAY, USER_MEMORY, 0.5);
  let changed = false;
  // 結晶化は、区画で営んだ本人の営みの時に起きる（noteActivity → crystallizeBy）。世界の見直しでは起きない
  // 使われなくなった施設は薄れて消える（その施設が最後に使われてからの経過）
  for (const v of fadeVenuesOwn(state, FADE_TICKS)) {
    changed = true;
    vs.stats.faded[v.kind]++;
    vs.stats.fadedLog.push({ kind: v.kind, name: v.name, founded: v.foundedTick, faded: state.tick, uses: v.uses });
    if (vs.stats.fadedLog.length > 60) vs.stats.fadedLog.shift();
    addOrgRecord(state, 'society', v.name, `『${v.name}』は使われなくなり、ただの場所に戻りました（利用${v.uses}回）。`);
  }
  if (changed) syncFacilityFlags(state);
}

/** 施設があるかどうかの印（職の見込み・文化の名・描画が読む）は、結晶化した施設の有無から決まる */
export function syncFacilityFlags(state: SimulationWorldState): void {
  for (const k of VENUE_KINDS) state.facilityActive[k] = state.venues.venues.some((v) => v.kind === k);
}

/* ─────────────────────────── 名前 ─────────────────────────── */

function crystallize(state: SimulationWorldState, c: ActivityCell, x: number, y: number, t: Territory | undefined): void {
  const vs = state.venues;
  const d = venueDescriptor(c.kind, x, y);
  const generic = genericName(d);
  const name = t ? `${t.baseName}の${generic}` : generic;
  const v: Venue = { id: vs.nextId++, kind: c.kind, x, y, generic, name, foundedTick: state.tick, uses: 0, lastUsedTick: state.tick, built: false };
  vs.venues.push(v);
  vs.stats.crystallized[c.kind]++;
  if (c.kind === 'market' || c.kind === 'workshop') observeLabel(state, c.kind);
  const text = `同じ場所で営みが繰り返され（${c.users.length}人）、そこが『${name}』と呼ばれるようになりました。`;
  appendWorldLog(state, `🏠【施設の結晶化】${text}`, 'text-amber-200');
  addOrgRecord(state, 'society', name, text, 'text-amber-200');
}
