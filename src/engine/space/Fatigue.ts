/**
 * マテリアルの疲労（docs/material-fatigue-spec-2026-12-13.md）
 *
 * 疲労は空間の側の状態で、時間と環境（霧・潮・濁り・高低差）でも、使われる事でも溜まる。溜まりやすさと限界はマテリアルの固定値
 * （data/materials の fatigueOf。品物は素材の体積で重み付ける）。限界を超えると壊れる：
 *   住まい … 住めなくなる（持ち主の家族は住まいを失う）
 *   施設   … 建物が崩れる（施設そのものは営みが続く限り残り、また建てられる）
 *   洞窟・穴 … 崩れる（中の人は閉じ込められる。PlacePackets.wearPits・CaveIns）
 *   道具   … 使えなくなる
 * 社会の側へは数字を渡さない。限界に近づくにつれ ひび → きしみ → 予兆 の兆しが出て、その場にいた人（住まいなら家にいる家族、
 * 施設なら中にいる人、道具なら持ち主）が気づく。洞窟の兆しは崩落の予兆（CaveOmens）が受け持つ。
 * 兆しと壊れは学習の問題（decay）になり、「傷んだ所を直す」「大事に使う」が試される。洞窟を直すのは補強（shore_up）。
 * 乱数は使わない。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import type { WorldAgent } from '../../models/WorldAgent';
import type { Building } from '../../models/SocialTypes';
import type { Dwelling } from '../../models/NecessityTypes';
import { coarseIndex, type PlacePacket } from '../../models/SpaceTypes';
import type { FatigueStats, FatigueThing, SignStage } from '../../models/FatigueTypes';
import { CAVE_MATTER, NATURAL_CAVE_MATTER, DWELLING_MATTER, FACILITY_MATTER, FATIGUE_FACTORS, ITEM_MATTER, fatigueOf, type FatigueRates } from '../../data/materials';
import { GRADE_MAX } from '../../data/terrain';
import { getSpeciesDefinition, harvestProduct } from '../../models/EcosystemGrid';
import type { EcoProduct } from '../../data/ecologyAndIndustries';
import { bandAt } from '../../models/Geography';
import { reachableBands } from '../Harvesting';
import { isAt } from '../Venues';
import { noteCausal } from '../EmergenceMeter';
import { turbidityAt } from '../../models/DecomposerLayer';
import { isSocialBeing } from '../../models/SpeciesSociety';
import type { Species } from '../../models/types';
import type { CountermeasureId, FactorId } from '../../models/LearningTypes';
import { metersToNorm } from '../../data/worldScale';
import { clamp } from '../../utils/math';
import { skillLevel } from '../Skills';
import { heightAt, waterDepth } from './Terrain';
import { noteChance, spatialFailure } from './SpatialEvents';
import { notePlace } from './PlacePackets';

/** 住まい・施設・道具をまとめて進める間隔（洞窟は毎ティック。崩れ方は wearPits が受け持つ） */
const INTERVAL = 10;
/** 危ない機会（持ち物に兆しが出ているか）を数える間隔 */
const CHANCE_INTERVAL = 60;
/** 兆しの出る、限界に対する疲労の割合（ひび・きしみ・予兆） */
const SIGN_AT: readonly [number, number, number] = [0.5, 0.75, 0.9];
/** 住まいの中とみなす距離（Exposure と同じ） */
const DWELLING_REACH = 0.03;
/** 道具を使う働きの強さ（使う1ティックを、条件の強さいくつに数えるか。道具は手で叩き削るので強い） */
const TOOL_USE = 18;
/** 「大事に使う」人の、使って溜まる疲労の割合 */
const SPARE = 0.5;
/** 直す：要る体力・使う体力・材の手間・戻る疲労の割合（大工の腕で増える）・施設を探す距離（m） */
const MEND_MIN_ENERGY = 25;
const MEND_ENERGY = 8;
const MEND_EFFORT: Record<'dwelling' | 'facility' | 'tool', number> = { dwelling: 0.8, facility: 1.2, tool: 0.3 };
const MEND_SHARE = 0.4;
const MEND_SKILL = 0.3;
const MEND_REACH_M = 400;
/** 高低差：この幅（m）で地面の傾きを見る */
const RELIEF_SPAN_M = 30;

const FACILITY = fatigueOf(FACILITY_MATTER);
const CAVE = fatigueOf(CAVE_MATTER);
const NATURAL_CAVE = Object.fromEntries(Object.entries(NATURAL_CAVE_MATTER).map(([b, m]) => [b, fatigueOf(m)])) as Record<string, ReturnType<typeof fatigueOf>>;
const TOOL = fatigueOf(ITEM_MATTER.tool);
const DWELLING: Record<Species, ReturnType<typeof fatigueOf>> = {
  human: fatigueOf(DWELLING_MATTER.human),
  abyssal: fatigueOf(DWELLING_MATTER.abyssal),
  highlander: fatigueOf(DWELLING_MATTER.highlander),
};
const DWELLING_PRODUCT = { human: 'materials', abyssal: 'coral', highlander: 'mistMoss' } as const;

export const signOf = (ratio: number): SignStage => (ratio >= SIGN_AT[2] ? 3 : ratio >= SIGN_AT[1] ? 2 : ratio >= SIGN_AT[0] ? 1 : 0);

type Env = Omit<FatigueRates, 'use'>;

/** その場所の条件の強さ（0〜1）。霧は場所の中の値を渡せる */
function envAt(state: SimulationWorldState, x: number, y: number, tide: number, mist?: number): Env {
  const f = state.space.field;
  const d = RELIEF_SPAN_M / state.scale.sizeM;
  const gx = heightAt(state, x + d, y) - heightAt(state, x - d, y);
  const gy = heightAt(state, x, y + d) - heightAt(state, x, y - d);
  const slope = Math.hypot(gx, gy) / (2 * RELIEF_SPAN_M);
  return {
    time: 1,
    mist: mist ?? f.mist[coarseIndex(x, y)],
    tide: waterDepth(state, x, y, tide) > 0 ? 1 : 0,
    murk: Math.min(1, 2 * turbidityAt(state.ecosystem.decomposer, x, y)),
    relief: clamp(slope / GRADE_MAX, 0, 1),
  };
}

/** 疲労を溜める。dt ティック分、use は使う強さ（ティックあたり）。溜まった量を返す */
function accrue(st: FatigueStats, def: { limit: number; rates: FatigueRates }, env: Env, use: number, dt: number): number {
  let total = 0;
  for (const k of FATIGUE_FACTORS) {
    const add = def.rates[k] * (k === 'use' ? use : env[k]) * dt;
    st.bySource[k] += add / def.limit;
    total += add;
  }
  return total;
}

/* ─────────────── 兆しと気づき ─────────────── */

/** 兆しの段が上がった：数え、気づいた人には出来事として渡す（きしみ以上は学習の問題になる） */
function signRose(state: SimulationWorldState, thing: FatigueThing, from: SignStage, to: SignStage, witnesses: readonly WorldAgent[]): boolean {
  const st = state.space.fatigue;
  for (let s: number = from; s < to; s++) st.signs[thing][s]++;
  if (witnesses.length === 0) return false;
  st.noticed[thing][to - 1]++;
  for (const a of witnesses) {
    if (!isSocialBeing(a)) continue;
    noteChance(state, a, 'decay', true);
    if (to >= 2) spatialFailure(state, a, 'decay');
  }
  return true;
}

/** 壊れた：持ち主・使う人には出来事として渡す */
function broke(state: SimulationWorldState, thing: FatigueThing, noticed: boolean, people: readonly WorldAgent[]): void {
  const st = state.space.fatigue;
  st.broken[thing]++;
  if (noticed) st.brokenNoticed[thing]++;
  for (const a of people) {
    if (!isSocialBeing(a)) continue;
    noteChance(state, a, 'decay', true);
    spatialFailure(state, a, 'decay');
  }
}

const spareOf = (state: SimulationWorldState, a: WorldAgent): number => (a.spatial.spareUntil > state.tick ? SPARE : 1);

/* ─────────────── 毎ティック ─────────────── */

/** 洞窟・穴の1ティック（wearPits から）：溜まった疲労を、崩れ具合（integrity）の減りとして返す */
export function caveFatigue(state: SimulationWorldState, p: PlacePacket, tide: number, inside: readonly WorldAgent[], depthShare: number): number {
  const env = envAt(state, p.x, p.y, tide, p.mist);
  // 潮は深い穴ほど奥まで洗う
  env.tide *= depthShare;
  let use = 0;
  for (const a of inside) use += spareOf(state, a);
  // 自然洞窟は帯域ごとの壁（山と潮間帯は岩、海は珊瑚）。掘った洞窟は掘り抜いた岩
  const def = p.origin === 'natural' && p.band !== null ? NATURAL_CAVE[p.band] : CAVE;
  return accrue(state.space.fatigue, def, env, use, 1) / def.limit;
}

/** 毎ティック（社会の行動の後）：住まい・施設・道具の疲労を進め、兆しを出し、壊す */
export function processFatigue(state: SimulationWorldState, tide: number, collapseBuilding: (b: Building) => void): void {
  if (state.tick % INTERVAL !== 7) return;
  const homes = new Map<Dwelling, WorldAgent[]>();
  const insidePlace = new Map<number, WorldAgent[]>();
  for (const a of state.agents) {
    if (a.dwelling) {
      const list = homes.get(a.dwelling);
      if (list) list.push(a);
      else homes.set(a.dwelling, [a]);
    }
    if (a.spatial.placeId !== null) {
      const list = insidePlace.get(a.spatial.placeId);
      if (list) list.push(a);
      else insidePlace.set(a.spatial.placeId, [a]);
    }
  }
  wearDwellings(state, tide, homes);
  wearFacilities(state, tide, insidePlace, collapseBuilding);
  wearTools(state, tide);
  if (state.tick % CHANCE_INTERVAL === 7) countChances(state);
}

function wearDwellings(state: SimulationWorldState, tide: number, homes: Map<Dwelling, WorldAgent[]>): void {
  const st = state.space.fatigue;
  for (const [d, family] of homes) {
    const def = DWELLING[d.species];
    const atHome = family.filter((a) => Math.hypot(a.x - d.x, a.y - d.y) <= DWELLING_REACH);
    let use = 0;
    for (const a of atHome) use += spareOf(state, a);
    d.fatigue += accrue(st, def, envAt(state, d.x, d.y, tide), use, INTERVAL);
    const ratio = d.fatigue / def.limit;
    d.integrity = clamp(1 - ratio, 0, 1);
    const sign = signOf(ratio);
    if (sign > d.sign) {
      if (signRose(state, 'dwelling', d.sign, sign, atHome)) d.noticedSign = sign;
    } else if (sign > d.noticedSign && atHome.length > 0) {
      // 兆しの出た後に帰ってきた家族が気づく
      if (signRose(state, 'dwelling', sign, sign, atHome)) d.noticedSign = sign;
    }
    d.sign = sign;
    if (ratio < 1) continue;
    d.integrity = 0;
    state.necessities.dwellingsCollapsed[d.species]++;
    broke(state, 'dwelling', d.noticedSign > 0, family);
    for (const a of family) a.dwelling = null;
  }
}

function wearFacilities(state: SimulationWorldState, tide: number, insidePlace: Map<number, WorldAgent[]>, collapseBuilding: (b: Building) => void): void {
  const st = state.space.fatigue;
  const placeOf = new Map<number, PlacePacket>();
  for (const p of state.space.places) if (p.kind === 'building') placeOf.set(p.refId, p);
  for (const b of [...state.buildings]) {
    const p = placeOf.get(b.id);
    const inside = p ? (insidePlace.get(p.id) ?? []) : [];
    let use = 0;
    for (const a of inside) use += spareOf(state, a);
    b.fatigue += accrue(st, FACILITY, envAt(state, b.x, b.y, tide), use, INTERVAL);
    const ratio = b.fatigue / FACILITY.limit;
    b.wear = clamp(ratio, 0, 1);
    const sign = signOf(ratio);
    if (sign > b.noticedSign && inside.length > 0) {
      if (signRose(state, 'facility', sign > b.sign ? b.sign : sign, sign, inside)) b.noticedSign = sign;
      if (p) notePlace(p, state.tick, 'worn', null, SIGN_TEXT[sign - 1]);
    } else if (sign > b.sign) signRose(state, 'facility', b.sign, sign, []);
    b.sign = sign;
    if (ratio < 1) continue;
    const owner = state.agents.find((a) => a.id === b.ownerId);
    broke(state, 'facility', b.noticedSign > 0, owner ? [owner, ...inside.filter((a) => a !== owner)] : inside);
    collapseBuilding(b);
  }
}

const SIGN_TEXT = ['壁にひびが入った', '柱がきしみ始めた', '傾いて、崩れそうな音がする'] as const;

function wearTools(state: SimulationWorldState, tide: number): void {
  const st = state.space.fatigue;
  for (const a of state.agents) {
    if (!a.hasTool) continue;
    // 働いている人ほど道具を使う。持ち方の荒さ（toolWearFactor と同じ w の傾き）でも違う
    const working = a.job !== null && a.workCapacity > 0;
    const rough = clamp(1.4 - 0.5 * a.w[0] - 0.5 * a.w[3], 0.4, 1.8);
    const use = working ? TOOL_USE * rough * spareOf(state, a) : 0;
    const env: Env = { time: 1, mist: a.spatial.mist, tide: waterDepth(state, a.x, a.y, tide) > 0 ? 1 : 0, murk: 0, relief: 0 };
    a.toolFatigue += accrue(st, TOOL, env, use, INTERVAL);
    const ratio = a.toolFatigue / TOOL.limit;
    const sign = signOf(ratio);
    if (sign > a.toolSign) signRose(state, 'tool', a.toolSign, sign, [a]);
    a.toolSign = sign;
    if (ratio < 1) continue;
    a.hasTool = false;
    a.toolFatigue = 0;
    a.toolSign = 0;
    broke(state, 'tool', true, [a]);
  }
}

/** 危ない機会：持ち物（道具・住まい）に気づいている兆しがあるか */
function countChances(state: SimulationWorldState): void {
  for (const a of state.agents) {
    if (!isSocialBeing(a) || (!a.hasTool && !a.dwelling)) continue;
    const bad = (a.hasTool && a.toolSign > 0) || (a.dwelling !== null && a.dwelling.noticedSign > 0);
    noteChance(state, a, 'decay', bad);
  }
}

/* ─────────────── 対策 ─────────────── */

type MendTarget = { thing: 'tool' } | { thing: 'dwelling'; d: Dwelling } | { thing: 'facility'; b: Building };

/** 在場の判定で候補にならなかった住まい・施設と、候補の延べ（測定のためだけ。判断には戻さない） */
interface MendPresence {
  dwellingHere: number;
  dwellingAway: number;
  facilityHere: number;
  facilityAway: number;
  away: MendTarget[];
}

/**
 * 気づいている兆しのうち、いちばん進んだもの（同じなら道具 → 住まい → 施設）。
 * 道具は本人の持ち物なので従来どおり候補。住まいは本人が住まいの中とみなす距離（DWELLING_REACH。wearDwellings・Exposure と同じ）の内にいる時だけ、
 * 施設は既存の400m（MEND_REACH_M）で探した上で、本人が着いたとみなす距離（Venues.AT_VENUE_M＝60m。Venues.isAt）の内にいる時だけ候補にする。
 * 在場していない住まい・施設は候補にならない（兆しの段の比べにも入らない）。新しい半径・閾値は置いていない。
 */
function mendTarget(state: SimulationWorldState, a: WorldAgent, pres?: MendPresence): MendTarget | null {
  let best: MendTarget | null = null;
  let stage = 0;
  if (a.hasTool && a.toolSign > stage) {
    best = { thing: 'tool' };
    stage = a.toolSign;
  }
  if (a.dwelling && a.dwelling.noticedSign > 0) {
    const d = a.dwelling;
    if (Math.hypot(a.x - d.x, a.y - d.y) <= DWELLING_REACH) {
      if (pres) pres.dwellingHere++;
      if (d.noticedSign > stage) {
        best = { thing: 'dwelling', d };
        stage = d.noticedSign;
      }
    } else if (pres) {
      pres.dwellingAway++;
      pres.away.push({ thing: 'dwelling', d });
    }
  }
  const reach = metersToNorm(state.scale, MEND_REACH_M);
  for (const b of state.buildings) {
    if (b.noticedSign <= 0 || Math.hypot(b.x - a.x, b.y - a.y) > reach) continue;
    if (!isAt(state, a, b)) {
      if (pres) {
        pres.facilityAway++;
        pres.away.push({ thing: 'facility', b });
      }
      continue;
    }
    if (pres) pres.facilityHere++;
    if (b.noticedSign <= stage) continue;
    best = { thing: 'facility', b };
    stage = b.noticedSign;
  }
  return best;
}

/** 修繕の材の種の生態系の量（測定のためだけ。判断には戻さない） */
function mendProductBiomass(state: SimulationWorldState, product: EcoProduct): number {
  return state.ecosystem.species.reduce((t, sp) => (getSpeciesDefinition(sp.speciesId).product === product ? t + sp.patches.reduce((v, p) => v + p, 0) : t), 0);
}

/** 直す対象と回数の状態（測定のためだけ。範囲外で対象が動いていないかの確認に使う。判断には戻さない） */
function mendSnapshot(state: SimulationWorldState, a: WorldAgent, t: MendTarget): string {
  const st = state.space.fatigue;
  const base = `${st.mended.tool}/${st.mended.dwelling}/${st.mended.facility}/${st.mendNoMaterial}/${a.energy}`;
  if (t.thing === 'tool') return `${base}|${a.toolFatigue}/${a.toolSign}/${a.hasTool}`;
  if (t.thing === 'dwelling') return `${base}|${t.d.fatigue}/${t.d.integrity}/${t.d.sign}/${t.d.noticedSign}`;
  return `${base}|${t.b.fatigue}/${t.b.wear}/${t.b.sign}/${t.b.noticedSign}/${state.space.places.length}`;
}

/**
 * 対策：傷んだ所を直す（材と体力を使い、疲労を戻す。大工の腕で多く戻る）。直す物がない・材がなければ false。
 * 材は、直す本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・道しるべ・SelfProvision・goHarvest と同じ既存の判定。
 * 新しい半径・閾値・移動や旅・記憶・在庫は置いていない）の材だけから採る。手の届く帯域にその材の帯がなければ、
 * 生態系・直す物・体力・mendNoMaterial のどれも動かさず、成立しなかった（false）。
 * 手の届く範囲だったが量0の時の扱い（mendNoMaterial を増やして false）は従来のまま。
 * 直す候補：道具は持ち物として従来どおり。住まいは DWELLING_REACH の内、施設は既存の400mで探した上で Venues.AT_VENUE_M（60m）の内に本人が実際にいる時だけ（mendTarget）。
 * 在場していない住まい・施設は候補にならず、生態系・疲労・丈夫さ／wear・兆し・履歴・体力・mended・mendNoMaterial のどれも動かさない。
 * 生態系のパッチは帯域の中の個々のx位置を持たない（未接続）。
 * 測定は mendMat:<道具|住まい|施設>: のキーで数える（判断には戻さない）
 */
export function mendThing(state: SimulationWorldState, a: WorldAgent): boolean {
  const pres: MendPresence = { dwellingHere: 0, dwellingAway: 0, facilityHere: 0, facilityAway: 0, away: [] };
  const t0 = mendTarget(state, a, pres);
  for (const [k, here, away] of [['住まい', pres.dwellingHere, pres.dwellingAway], ['施設', pres.facilityHere, pres.facilityAway]] as const) {
    const mk = `mendAt:${k}:`;
    if (here > 0) noteCausal(state, `${mk}気づいている兆しがあって在場していた候補の延べ（種族）:${a.species}`, here);
    if (away > 0) noteCausal(state, `${mk}在場していなかったため候補にならなかった延べ（種族）:${a.species}`, away);
  }
  if (pres.away.length === 0) return mendPresent(state, a, t0);
  // 在場していない住まい・施設の状態と、直す物がない時の全体（生態系・体力・回数）が動いていないかの確認（測定のためだけ。判断には戻さない）
  const awaySnap = (): string => pres.away.map((x) => (x.thing === 'dwelling' ? `${x.d.fatigue}/${x.d.integrity}/${x.d.sign}/${x.d.noticedSign}` : x.thing === 'facility' ? `${x.b.fatigue}/${x.b.wear}/${x.b.sign}/${x.b.noticedSign}` : '')).join('|');
  const allSnap = (): string => {
    const f = state.space.fatigue;
    const eco = state.ecosystem.species.reduce((n, sp) => n + sp.patches.reduce((v, q) => v + q, 0), 0);
    return `${a.energy}/${f.mended.tool}/${f.mended.dwelling}/${f.mended.facility}/${f.mendNoMaterial}/${eco}`;
  };
  const s0 = awaySnap();
  const all0 = allSnap();
  const r = mendPresent(state, a, t0);
  if (awaySnap() !== s0 || (t0 === null && allSnap() !== all0)) {
    noteCausal(state, `mendAt:在場していないのに動いた:生態系・対象・体力・回数（住まい${pres.dwellingAway > 0 ? '有' : '無'}・施設${pres.facilityAway > 0 ? '有' : '無'}）`);
  }
  return r;
}

function mendPresent(state: SimulationWorldState, a: WorldAgent, t: MendTarget | null): boolean {
  const st = state.space.fatigue;
  if (!t || a.energy < MEND_MIN_ENERGY) return false;
  const product: EcoProduct = t.thing === 'dwelling' ? DWELLING_PRODUCT[t.d.species] : 'materials';
  const mk = `mendMat:${t.thing === 'tool' ? '道具' : t.thing === 'dwelling' ? '住まい' : '施設'}:`;
  const reach = reachableBands(a);
  const inReach = state.ecosystem.species.some((sp) => {
    const d = getSpeciesDefinition(sp.speciesId);
    return d.product === product && reach.includes(d.band);
  });
  const eco0 = mendProductBiomass(state, product);
  const snap0 = mendSnapshot(state, a, t);
  noteCausal(state, `${mk}試みた延べ（種族）:${a.species}`);
  noteCausal(state, `${mk}試みた延べ（本人の帯域）:${bandAt(a.x, a.y)}`);
  noteCausal(state, `${mk}試みた延べ（材別）:${product}`);
  noteCausal(state, `${mk}手の届く帯域に材の帯が${inReach ? '含まれていた' : '含まれていなかった'}`);
  noteCausal(state, `${mk}${inReach ? '手の届く帯域に材の帯が含まれていた' : '手の届く帯域に材の帯が含まれていなかった'}（種族）:${a.species}`);
  if (!inReach) {
    noteCausal(state, `${mk}手の届く範囲になく採らなかった`);
    // 範囲外では何も動かさない。動いていれば数える（構造上0。測定のためだけで判断には戻さない）
    if (mendProductBiomass(state, product) < eco0 - 1e-9 || mendSnapshot(state, a, t) !== snap0) {
      noteCausal(state, `${mk}範囲外で起きた:生態系減少・対象の変化・体力消費・mendNoMaterial`);
    }
    return false;
  }
  const got = harvestProduct(state.ecosystem, product, MEND_EFFORT[t.thing], undefined, reach);
  if (got <= 0) {
    st.mendNoMaterial++;
    noteCausal(state, `${mk}手の届く範囲だったが量0だった`);
    return false;
  }
  noteCausal(state, `${mk}採れた件数（種族）:${a.species}`);
  noteCausal(state, `${mk}採れた件数（本人の帯域）:${bandAt(a.x, a.y)}`);
  noteCausal(state, `${mk}採れた件数（材別）:${product}`);
  noteCausal(state, `${mk}採れた量（計）`, got);
  a.energy -= MEND_ENERGY;
  const share = MEND_SHARE + MEND_SKILL * skillLevel(a, 'builder');
  if (t.thing === 'tool') {
    a.toolFatigue = Math.max(0, a.toolFatigue - share * TOOL.limit);
    a.toolSign = signOf(a.toolFatigue / TOOL.limit);
  } else if (t.thing === 'dwelling') {
    const def = DWELLING[t.d.species];
    t.d.fatigue = Math.max(0, t.d.fatigue - share * def.limit);
    t.d.integrity = clamp(1 - t.d.fatigue / def.limit, 0, 1);
    t.d.sign = signOf(t.d.fatigue / def.limit);
    t.d.noticedSign = Math.min(t.d.noticedSign, t.d.sign) as SignStage;
  } else {
    const b = t.b;
    b.fatigue = Math.max(0, b.fatigue - share * FACILITY.limit);
    b.wear = clamp(b.fatigue / FACILITY.limit, 0, 1);
    b.sign = signOf(b.wear);
    b.noticedSign = Math.min(b.noticedSign, b.sign) as SignStage;
    const p = state.space.places.find((x) => x.kind === 'building' && x.refId === b.id);
    if (p) notePlace(p, state.tick, 'mended', a.id, '傷んだ所を直した');
  }
  st.mended[t.thing]++;
  noteCausal(state, `${mk}成立した件数（種族）:${a.species}`);
  noteCausal(state, `${mk}成立した件数（本人の帯域）:${bandAt(a.x, a.y)}`);
  noteCausal(state, `${mk}成立した件数（材別）:${product}`);
  return true;
}

/** 対策：大事に使う（使って溜まる疲労が減る） */
export function spareUse(state: SimulationWorldState, a: WorldAgent, until: number): boolean {
  a.spatial.spareUntil = until;
  state.space.fatigue.spared++;
  return true;
}

/** 学習の候補：傷んだまま使っている → 直す／手荒く使っている → 大事に使う */
export function decayCandidates(state: SimulationWorldState, a: WorldAgent, list: { factor: FactorId; counter: CountermeasureId; score: number }[]): void {
  const handy = a.job === 'builder' || a.job === 'artisan' ? 0.2 : 0;
  list.push({ factor: 'worn_out', counter: 'mend', score: 0.5 + handy });
  // 物を長く大事にする人（w4）ほど、使い方のせいだと考える
  const rough = clamp(1.4 - 0.5 * a.w[0] - 0.5 * a.w[3], 0.4, 1.8);
  list.push({ factor: 'rough_use', counter: 'spare_use', score: a.spatial.spareUntil > state.tick ? 0.1 : 0.25 + 0.25 * (rough - 0.4) });
}
