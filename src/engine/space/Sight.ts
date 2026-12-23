/**
 * 見ること（docs/vision-coupling-spec-2026-12-12.md。DATA_FLOW.md 7章）
 *
 * 個体は数ティックに一度まわりを見回し、距離と霧の許す範囲のものに気づいて覚える（海の民は音と振動で）。
 * 尾根に立てば遠くまで、窪地では近くまでしか見えず、間の地面や建物に遮られたものは見えない（Terrain・Occlusion。音は遮られない）。
 * 霧の向こうにぼんやり見えたものは、見誤ることがある。数字は渡さず「何が・どこに見えたか」だけが記憶に残る。
 * 行き先や探しているものが霧で見えなかった・見誤ったことは、学習のサイクルの問題（unseen・misseen）になる。
 * 乱数は使わない（見誤りは id・対象・tick の決定論的ハッシュ）。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import type { WorldAgent } from '../../models/WorldAgent';
import { GROUND_COLS, GROUND_PER_X, GROUND_PER_Y, GROUND_ROWS, coarseIndex, groundIndex, spaceHash } from '../../models/SpaceTypes';
import type { SceneItem, SeenKind, SeenThing } from '../../models/SightTypes';
import { SEEN_SIZE, sensesOf, type Senses } from '../../data/senses';
import { THICK_MIST } from '../../data/spaceMedia';
import { metersToNorm } from '../../data/worldScale';
import { FOOD_DAY_TICKS } from '../../data/ecologyAndIndustries';
import { nearbyAgents } from '../InformationPropagation';
import { growIntellect } from '../LearningVectors';
import { HIGH_VANTAGE, LOW_VANTAGE } from '../../data/terrain';
import { tally } from '../../models/TerrainTypes';
import { noteChance, spatialFailure } from './SpatialEvents';
import { shadeOf } from './Occlusion';
import { vantageAt } from './Terrain';

/** 見回す間隔（id で位相をずらす）・覚えている長さ（場所・人） */
const LOOK_INTERVAL = 6;
const PLACE_MEMORY = FOOD_DAY_TICKS * 10;
const PERSON_MEMORY = FOOD_DAY_TICKS * 2;
/** 集まりとみなす人数（地面の1升の中） */
const CROWD_N = 5;
/** 目の届く距離のこの割合より遠くを霧越しに見ると、ぼんやりとしか見えない。ぼんやり見えたものを見誤る割合 */
const BLUR_FROM = 0.7;
const BLUR_MIST = 0.25;
const MISREAD_RATE = 0.3;
/** 荷や衣まで見分けられる距離（人に気づける距離の割合） */
const DETAIL = 0.7;
/** 続けてこれだけ見えない・見誤ると、出来事として気づく */
const UNSEEN_RUN = 3;
const MISSEEN_RUN = 2;
/** 行き先を探す機会を数える、いちばん近い距離（m） */
const AIM_MIN_M = 120;
/** これだけ通った升なら、霧でも行き先が分かる */
const FAMILIAR = 4;
/** 道しるべがこの距離（m）にある行き先は、霧の中でも晴れた日のこの割合の遠さまで分かる */
const MARK_M = 220;
const MARK_SHARE = 0.75;
/** 近寄って確かめる体力 */
const CONFIRM_ENERGY = 0.3;
/** 新しいものを見て知ることで伸びる知性（試行の成功 0.2 に比べてごく小さい） */
const GROW_SEEN = 0.001;

/** 見えたものの鍵：種類ごとの始まり＋もとの id（人は id そのもの） */
const VENUE_KEY = 1e8;
const PLACE_KEY = 2e8;
const HOME_KEY = 3e8;
const ROAD_KEY = 4e8;
const CROWD_KEY = 5e8;

/** 動かない見る対象を集め直す（目印と同じ間隔） */
export function refreshScene(state: SimulationWorldState): void {
  const out: SceneItem[] = [];
  for (const v of state.venues.venues) out.push({ key: VENUE_KEY + v.id, kind: v.kind === 'market' ? 'market' : 'facility', x: v.x, y: v.y });
  for (const p of state.space.places) {
    if (p.kind === 'building') continue;
    out.push({ key: PLACE_KEY + p.id, kind: p.kind === 'settlement' ? 'settlement' : p.kind === 'ruin' ? 'ruin' : 'cave', x: p.x, y: p.y });
  }
  for (const a of state.agents) if (a.dwelling) out.push({ key: HOME_KEY + a.id, kind: 'home', x: a.homeX, y: a.homeY });
  state.space.sight.scene = out;
}

/** kind のものに気づける距離（正規化座標）：晴れた日 clear、いまの目 eye と耳 ear。vantage は立っている所の見晴らし */
function reachOf(state: SimulationWorldState, s: Senses, kind: SeenKind, mist: number, vantage: number): { clear: number; eye: number; ear: number } {
  const size = SEEN_SIZE[kind];
  const u = metersToNorm(state.scale, 1);
  const m = Math.max(0, Math.min(1, mist));
  const eye = s.eyeM * size.eye * vantage * u;
  const ear = s.earM * size.ear * u;
  return { clear: Math.max(eye, ear), eye: eye * (1 - s.eyeFade * m), ear: ear * (1 - s.earFade * m) };
}

/** 見る人と対象の間の霧（両端の平均） */
export function mistBetween(state: SimulationWorldState, a: WorldAgent, x: number, y: number): number {
  const here = a.spatial.mist;
  return state.space.running ? (here + state.space.field.mist[coarseIndex(x, y)]) / 2 : here;
}

/** (x, y) の kind のものに、いま気づける距離（目と耳の遠いほう。霧で縮み、間の地面や建物に遮られれば耳だけ） */
export function sightReach(state: SimulationWorldState, a: WorldAgent, kind: SeenKind, x: number, y: number): number {
  const r = reachOf(state, sensesOf(a), kind, mistBetween(state, a, x, y), vantageAt(state, a.x, a.y));
  return shadeOf(state, a, x, y, SEEN_SIZE[kind].tall) ? r.ear : Math.max(r.eye, r.ear);
}

/**
 * (x, y) に置かれた荷（落ちた荷・獣の体）に、いま気づける距離：目で人に気づける距離（霧で縮む）のうち、荷まで見分けられる割合（DETAIL）。間の地面や建物に遮られれば 0（耳では荷は分からない）。
 * 見回りで人の荷・衣を見分ける既存の定義（look の byEye かつ r.eye × DETAIL）をそのまま使う（2026-12-20 脅威・空間の塊）
 */
export function goodsReach(state: SimulationWorldState, a: WorldAgent, x: number, y: number): number {
  if (shadeOf(state, a, x, y, SEEN_SIZE.person.tall)) return 0;
  const r = reachOf(state, sensesOf(a), 'person', mistBetween(state, a, x, y), vantageAt(state, a.x, a.y));
  return r.eye * DETAIL;
}

/** kind のものに、霧と遮蔽がなければ気づける最も遠い距離（今の足場の見晴らし）。近くの候補を絞るためだけに使い、知覚の判定は sightReach */
export function clearReach(state: SimulationWorldState, a: WorldAgent, kind: SeenKind): number {
  return reachOf(state, sensesOf(a), kind, 0, vantageAt(state, a.x, a.y)).clear;
}

/** id の人の住まいを、本人が見えたものの記憶（住まい）としてまだ覚えているか */
export function remembersHomeOf(state: SimulationWorldState, a: WorldAgent, id: number): boolean {
  const t = a.spatial.seen.get(HOME_KEY + id);
  return remembers(state, t) && t.kind === 'home';
}

/** id の人の住まいとして本人が覚えている場所（見えたものの記憶。覚えていなければ null） */
export function rememberedHomeOf(state: SimulationWorldState, a: WorldAgent, id: number): SeenThing | null {
  const t = a.spatial.seen.get(HOME_KEY + id);
  return remembers(state, t) && t.kind === 'home' ? t : null;
}

/** id の施設を、本人が見えたものの記憶（施設）としてまだ覚えているか（見誤って市などと思っていれば偽） */
export function remembersVenue(state: SimulationWorldState, a: WorldAgent, venueId: number): SeenThing | null {
  const t = a.spatial.seen.get(VENUE_KEY + venueId);
  return remembers(state, t) && t.kind === 'facility' ? t : null;
}

/** id の施設（市を含む）を、本人が見えたものの記憶としてまだ覚えているか（施設か市として。見誤って別のものと思っていれば null） */
export function remembersVenueSeen(state: SimulationWorldState, a: WorldAgent, venueId: number): SeenThing | null {
  const t = a.spatial.seen.get(VENUE_KEY + venueId);
  return remembers(state, t) && (t.kind === 'facility' || t.kind === 'market') ? t : null;
}

/** まだ覚えているか */
export const remembers = (state: { tick: number }, t: SeenThing | undefined): t is SeenThing =>
  t !== undefined && state.tick - t.tick < (t.kind === 'person' || t.kind === 'crowd' ? PERSON_MEMORY : PLACE_MEMORY);

/* ─────────────── 機会と失敗 ─────────────── */

function failed(state: SimulationWorldState, a: WorldAgent, kind: 'unseen' | 'misseen', run: number): void {
  const key = kind === 'unseen' ? 'unseenRun' : 'misseenRun';
  noteChance(state, a, kind, true);
  if (++a.spatial[key] < run) return;
  a.spatial[key] = 0;
  spatialFailure(state, a, kind);
}

function passed(state: SimulationWorldState, a: WorldAgent, kind: 'unseen' | 'misseen'): void {
  noteChance(state, a, kind, false);
  a.spatial[kind === 'unseen' ? 'unseenRun' : 'misseenRun'] = 0;
}

/** ぼんやり見えたものを当てに動いた結果：見誤っていたか */
export function settleSighting(state: SimulationWorldState, a: WorldAgent, wrong: boolean): void {
  if (wrong) failed(state, a, 'misseen', 1);
  else passed(state, a, 'misseen');
}

/* ─────────────── 覚える ─────────────── */

interface Glimpse extends SceneItem {
  /** 目立ち方（届く距離 ÷ いまの距離） */
  salience: number;
  bySound: boolean;
  blurred: boolean;
  load: boolean;
  clothed: boolean;
}

/** 霧越しにぼんやり見えたものを、何と見誤るか */
function misreadAs(kind: SeenKind): { kind: SeenKind; load: boolean } {
  if (kind === 'person') return { kind: 'person', load: true };
  if (kind === 'crowd' || kind === 'facility' || kind === 'home' || kind === 'settlement') return { kind: 'market', load: false };
  return { kind: kind === 'cave' ? 'ruin' : kind === 'ruin' ? 'home' : 'facility', load: false };
}

/** 霧越しにぼんやり見えたもの：確かめるか、思い込むか */
function readBlurred(state: SimulationWorldState, a: WorldAgent, g: Glimpse, thing: SeenThing, old: SeenThing | null): SeenThing {
  const st = state.space.sight.stats;
  // もう知っているものは、知っているとおりに見える
  if (old) return { ...old, x: g.x, y: g.y, tick: state.tick };
  if (a.spatial.lookTwiceUntil > state.tick) {
    a.energy -= CONFIRM_ENERGY;
    st.confirmed++;
    passed(state, a, 'misseen');
    return thing;
  }
  st.unsure++;
  const carrying = g.kind === 'person' && g.load;
  if (carrying || spaceHash(a.id ^ Math.imul(g.key, 31), state.tick) >= MISREAD_RATE) return { ...thing, unsure: true };
  st.misread++;
  return { ...thing, ...misreadAs(g.kind), unsure: true, wrong: true };
}

function remember(state: SimulationWorldState, a: WorldAgent, g: Glimpse, memory: number): void {
  const st = state.space.sight.stats;
  const seen = a.spatial.seen;
  const had = seen.get(g.key);
  const old = remembers(state, had) ? had : null;
  let thing: SeenThing = { key: g.key, kind: g.kind, x: g.x, y: g.y, tick: state.tick, load: g.load, clothed: g.clothed, unsure: false, wrong: false, bySound: g.bySound };
  if (g.blurred) thing = readBlurred(state, a, g, thing, old);
  else if (old?.unsure) {
    // 近づいて見たら、思ったとおりだった・違っていた
    if (old.wrong) {
      st.corrected++;
      failed(state, a, 'misseen', MISSEEN_RUN);
    } else passed(state, a, 'misseen');
  }
  if (!old) {
    st.seen[thing.kind]++;
    if (thing.load) st.loads++;
    if (thing.clothed) st.clothes++;
    growIntellect(a, GROW_SEEN);
  }
  seen.delete(g.key);
  seen.set(g.key, thing);
  if (seen.size > memory) seen.delete(seen.keys().next().value as number);
}

/* ─────────────── 見回す ─────────────── */

/** まわりの踏み固まった道（足元のまわり2升） */
function roadsAround(state: SimulationWorldState, a: WorldAgent): SceneItem[] {
  const hard = state.space.field.hard;
  const at = groundIndex(a.x, a.y);
  const c0 = at % GROUND_COLS;
  const r0 = Math.floor(at / GROUND_COLS);
  const out: SceneItem[] = [];
  for (let r = Math.max(0, r0 - 2); r <= Math.min(GROUND_ROWS - 1, r0 + 2); r++) {
    for (let c = Math.max(0, c0 - 2); c <= Math.min(GROUND_COLS - 1, c0 + 2); c++) {
      const i = r * GROUND_COLS + c;
      if (hard[i]) out.push({ key: ROAD_KEY + i, kind: 'road', x: (c + 0.5) / GROUND_PER_X, y: (r + 0.5) / GROUND_PER_Y });
    }
  }
  return out;
}

/** 食べ物の売り手を探している人か（近くで買えなかったばかり） */
const seekingSeller = (state: SimulationWorldState, a: WorldAgent): boolean => a.species === 'human' && state.tick - a.noSellerTick < FOOD_DAY_TICKS;

function look(state: SimulationWorldState, a: WorldAgent): void {
  const st = state.space.sight.stats;
  const senses = sensesOf(a);
  const ts = state.space.terrain.stats;
  const oc = state.space.occlusion.stats;
  const vantage = vantageAt(state, a.x, a.y);
  const spot = `${a.species}:${vantage > HIGH_VANTAGE ? 'high' : vantage < LOW_VANTAGE ? 'low' : 'mid'}`;
  const found: Glimpse[] = [];
  let obscured = 0;
  let sellerSeen = false;
  let sellerHidden = false;
  /** 気づけたものは found に入る */
  const notice = (it: SceneItem, load = false, clothed = false): void => {
    const size = SEEN_SIZE[it.kind];
    const far = metersToNorm(state.scale, Math.max(senses.eyeM * size.eye * vantage, senses.earM * size.ear));
    if (Math.abs(it.x - a.x) > far || Math.abs(it.y - a.y) > far) return;
    const d = Math.hypot(it.x - a.x, it.y - a.y);
    if (d > far) return;
    const mist = mistBetween(state, a, it.x, it.y);
    const r = reachOf(state, senses, it.kind, mist, vantage);
    const seller = it.kind === 'market' || load;
    if (d > r.eye && d > r.ear) {
      st.hidden[it.kind]++;
      obscured++;
      sellerHidden ||= seller;
      return;
    }
    const inEye = d <= r.eye;
    const shade = inEye ? shadeOf(state, a, it.x, it.y, size.tall) : null;
    if (inEye) tally(oc.inReach, a.species);
    if (shade) {
      tally(oc.blocked, `${a.species}:${shade}`);
      if (shade === 'ground') tally(ts.blocked, spot);
      if (d > r.ear) {
        tally(oc.lost, `${a.species}:${shade}`);
        return;
      }
    }
    const byEye = inEye && !shade;
    sellerSeen ||= seller;
    const detail = byEye && d <= r.eye * DETAIL;
    found.push({
      ...it,
      salience: Math.max(r.eye, r.ear) / Math.max(d, 1e-4),
      bySound: !byEye,
      blurred: byEye && d > r.ear && d > r.eye * BLUR_FROM && mist > BLUR_MIST,
      load: load && detail,
      clothed: clothed && detail,
    });
  };
  for (const it of state.space.sight.scene) if (it.key !== HOME_KEY + a.id) notice(it);
  for (const it of roadsAround(state, a)) notice(it);
  // 人：姿・荷・衣。地面の同じ升に何人もいれば、一人ひとりが見分けられない遠さからでも集まりとして見える
  const groups = new Map<number, { n: number; x: number; y: number }>();
  const reach = metersToNorm(state.scale, Math.max(senses.eyeM * SEEN_SIZE.crowd.eye * vantage, senses.earM * SEEN_SIZE.crowd.ear));
  for (const o of nearbyAgents(state, a.x, a.y, reach)) {
    // 集まりに数えるのも見える範囲の中の人だけ（空間の区切りの有無で候補の顔ぶれが変わらないよう、今の位置で距離を判定する）
    if (o === a || Math.hypot(o.x - a.x, o.y - a.y) > reach) continue;
    const selling = o.trip !== null && o.trip.kind !== 'fetch' && o.trip.phase !== 'back' && o.trip.carried > 0;
    notice({ key: o.id, kind: 'person', x: o.x, y: o.y }, selling, o.clothing > 0);
    const cell = groundIndex(o.x, o.y);
    const g = groups.get(cell) ?? { n: 0, x: 0, y: 0 };
    g.n++;
    g.x += o.x;
    g.y += o.y;
    groups.set(cell, g);
  }
  for (const [cell, g] of groups) if (g.n >= CROWD_N) notice({ key: CROWD_KEY + cell, kind: 'crowd', x: g.x / g.n, y: g.y / g.n });

  if (seekingSeller(state, a)) {
    if (sellerSeen) passed(state, a, 'unseen');
    else if (sellerHidden) failed(state, a, 'unseen', UNSEEN_RUN);
  }
  found.sort((p, q) => q.salience - p.salience || p.key - q.key);
  const n = Math.min(found.length, senses.attention);
  let heard = 0;
  for (let i = 0; i < n; i++) {
    if (found[i].bySound) heard++;
    remember(state, a, found[i], senses.memory);
  }
  tally(ts.looks, spot);
  tally(ts.noticed, spot, n);
  tally(ts.reach, spot, senses.eyeM * vantage);
  st.looks[a.species]++;
  st.noticed[a.species] += n;
  st.heard[a.species] += heard;
  st.obscured[a.species] += obscured;
  if (a.spatial.mist > THICK_MIST) {
    st.mistLooks[a.species]++;
    st.mistNoticed[a.species] += n;
  }
  if (a.species === 'human' && a.tongueSettled && (a.tongue === 1 || a.tongue === 2 || a.tongue === 3)) {
    st.tongueLooks[a.tongue]++;
    st.tongueNoticed[a.tongue] += n;
    st.tongueHeard[a.tongue] += heard;
  }
}

/** 毎ティック（足元の気候を入れた後）：番の来た個体がまわりを見回す */
export function processSight(state: SimulationWorldState): void {
  for (const a of state.agents) if ((a.id + state.tick) % LOOK_INTERVAL === 0) look(state, a);
}

/**
 * 歩いていく先が見えているか。番の来たティックには、晴れていれば見えるはずの行き先が見えたかどうかを機会として数える。
 * よく通った升と、そばに道しるべのある行き先は、霧の中でも分かる。間の地面や建物に隠れた行き先は、霧のせいで見えない機会には数えない
 */
export function seesAim(state: SimulationWorldState, a: WorldAgent, x: number, y: number, dist: number): boolean {
  const r = reachOf(state, sensesOf(a), 'facility', mistBetween(state, a, x, y), vantageAt(state, a.x, a.y));
  if (dist > r.clear) return false;
  const oc = state.space.occlusion.stats;
  const counting = (a.id + state.tick) % LOOK_INTERVAL === 0;
  if (counting) tally(oc.aims, a.species);
  let sees = dist <= r.ear || (a.spatial.known.get(coarseIndex(x, y)) ?? 0) >= FAMILIAR;
  const shade = sees ? null : shadeOf(state, a, x, y, SEEN_SIZE.facility.tall);
  if (shade) {
    if (counting) {
      tally(oc.aimsShaded, `${a.species}:${shade}`);
      if (shade === 'ground') tally(state.space.terrain.stats.aimsBlocked, a.species);
    }
    return false;
  }
  sees ||= dist <= r.eye;
  if (!sees && dist <= r.clear * MARK_SHARE) {
    const near = metersToNorm(state.scale, MARK_M);
    sees = state.space.waymarks.some((w) => Math.hypot(w.x - x, w.y - y) <= near);
  }
  if (!counting || dist < metersToNorm(state.scale, AIM_MIN_M)) return sees;
  // 霧が晴れるのを待つと決めた人は、濃い霧の中では探さない
  if (a.spatial.waitClearUntil > state.tick && a.spatial.mist > THICK_MIST) return sees;
  const st = state.space.sight.stats;
  st.aims[a.species]++;
  if (sees) passed(state, a, 'unseen');
  else {
    st.aimsLost[a.species]++;
    failed(state, a, 'unseen', UNSEEN_RUN);
  }
  return sees;
}
