/**
 * 3D の場面の組み立て（docs/3d-preparation-spec-2026-12-13.md）
 *
 * いまの世界の状態から、3D 描画が読む場面（地形の高さ場・海面と潮・空の月と日・霧の体積・生物・場所）を組み立てる。
 * 世界の状態は変えない（読むだけ）。乱数は使わず、置き場所・向きはシードと id のハッシュで決める（決定論）。
 * 月・潮・濃霧は HUD の数字ではなく、空の月の位置と明るさ・海面の高さと岸の線・霧の濃さと色として描画に渡す。
 * 社会の側にはこの場面を渡さない（社会へは space/Perception が知覚できる変化として渡す）。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import { computeEnvClocks } from '../../models/WorldState';
import type { EnvClocks, Species } from '../../models/types';
import { COARSE_COLS, COARSE_PER_X, COARSE_PER_Y, GROUND_COLS, GROUND_PER_X, GROUND_PER_Y, GROUND_ROWS, coarseIndex, groundIndex, spaceHash } from '../../models/SpaceTypes';
import { type BandId } from '../../data/biomes';
import { activeGeography, bandAt, elementAt, GEO_COLS, GEO_PER_X, GEO_PER_Y, GEO_ROWS, homeland, pointInBands, type Geography } from '../../models/Geography';
import { ECO_SPECIES } from '../../data/ecologyAndIndustries';
import { harvestDefOfEco } from '../../data/harvestDefinitions';
import { seaLevelOf } from '../../data/terrain';
import { CREATURE_MODELS, creatureModelOf, type CreatureModel } from '../../data/creatureModels';
import {
  DWELLING_MODELS, FACILITY_MODELS, FLOOR_ABOVE_HIGH_TIDE_M, GROUND_SURFACES, RUIN_MODEL, SETTLEMENT_MODEL, STILT_MIN_M, CAVE_MODELS,
  damageStageOf, naturalCaveModelOf, type PlaceModel,
} from '../../data/placeModels';
import { HARVEST_DEFINITIONS } from '../../data/harvestDefinitions';
import { clamp } from '../../utils/math';
import { groundSampler } from './Ground';
import { THREAT_DEFINITIONS } from '../../data/threats';
import { JELLY_SIZE } from './CreaturePlan';
import { WORLD_SPAN } from '../../data/worldScale';
import type { JobId } from '../../data/ecologyAndIndustries';
import { CHANNEL_DEFINITIONS } from '../../data/informationChannels';
import type { WorldAgent } from '../../models/WorldAgent';
import { loadKg } from '../space/Load';
import type { PersonAct } from './PlanTypes';
import { seaAt } from '../space/Terrain';
import { coverAt } from '../space/Vegetation';
import { CAVE_DEPTH } from '../space/PlacePackets';
import { goodsOf } from './SceneObjects';
import { fieldsOf, volcanoAround, type SceneFields } from './SceneFields';
import { marksOf, type SceneMarks } from './SceneMarks';
import { activityOf, ageLookOf, bodyOf, carryOf, gearOf, threatFacing, type Activity, type PersonBody, type PersonCarry, type PersonGear } from './PersonState';

/*
 * 3D の場面は始まりの土地（1単位四方）の窓だけを作る（世界全体の地面の升は描くには多すぎる）。
 * 場面の中の位置は、窓の北西の角（Scene3D.origin）からの座標（0〜1）。窓の外の物は置かない。
 * atmosphereOf を単独で呼ぶ時（2D の地図）は世界全体。
 */
interface View {
  /** 北西の角と広さ（世界の座標） */
  x: number;
  y: number;
  span: number;
}
const worldView = (): View => ({ x: 0, y: 0, span: WORLD_SPAN });
const homeView = (): View => ({ ...homeland(), span: 1 });
const inView = (v: View, p: { x: number; y: number }): boolean => p.x >= v.x && p.y >= v.y && p.x <= v.x + v.span && p.y <= v.y + v.span;
/** 升の並び（全体 cols 列）から窓の分だけを抜き出す */
function crop<T>(all: ArrayLike<T>, cols: number, perX: number, perY: number, v: View): T[] {
  const c0 = Math.round(v.x * perX);
  const r0 = Math.round(v.y * perY);
  const w = v.span * perX;
  const h = v.span * perY;
  const out = new Array<T>(w * h);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) out[r * w + c] = all[(r0 + r) * cols + c0 + c];
  return out;
}

/* ─────────────────────── 場面の型 ─────────────────────── */

export type TreeKind = 'broadleaf' | 'tall';
export interface TreeInstance {
  kind: TreeKind;
  x: number;
  y: number;
  z: number;
  /** 樹高（m） */
  heightM: number;
}

/** 木の置き方（表現の値。1本が木立ひとつを表す）：地面の升1つ（約127×85 m）に、被覆 1 の時に置く数と、樹高の幅（m） */
const TREES: Record<TreeKind, { perCell: number; heightM: readonly [number, number] }> = {
  broadleaf: { perCell: 4, heightM: [9, 16] },
  tall: { perCell: 7, heightM: [22, 34] },
};

/** 窓の中の木：森林には広葉樹、密林には高木を、その升の植生の被覆に比例した数だけ（置き場所はシードのハッシュ） */
function treesOf(state: SimulationWorldState, v: View): TreeInstance[] {
  const out: TreeInstance[] = [];
  for (let r = 0; r < v.span * GROUND_PER_Y; r++)
    for (let c = 0; c < v.span * GROUND_PER_X; c++) {
      const cell = groundIndex(v.x + (c + 0.5) / GROUND_PER_X, v.y + (r + 0.5) / GROUND_PER_Y);
      const cover = Math.min(1, coverAt(state, cell));
      for (let k = 0; k < TREES.tall.perCell; k++) {
        const x = v.x + (c + spaceHash(state.worldSeed ^ 0x7ee1, cell * 8 + k)) / GROUND_PER_X;
        const y = v.y + (r + spaceHash(state.worldSeed ^ 0x7ee2, cell * 8 + k)) / GROUND_PER_Y;
        const element = elementAt(x, y);
        const kind: TreeKind | null = element === 'forest' ? 'broadleaf' : element === 'jungle' ? 'tall' : null;
        if (!kind || k >= Math.round(TREES[kind].perCell * cover)) continue;
        const [lo, hi] = TREES[kind].heightM;
        out.push({ kind, x: x - v.x, y: y - v.y, z: heightAt(state, x, y), heightM: lo + (hi - lo) * spaceHash(state.worldSeed ^ 0x7ee3, cell * 8 + k) });
      }
    }
  return out;
}

export interface CreatureInstance {
  creature: string;
  /** 位置（正規化座標）と高さ（m。平均の海面 0） */
  x: number;
  y: number;
  z: number;
  /** 向き（ラジアン。0 = x の正、π/2 = 海の方） */
  yaw: number;
  /** 大きさの倍率（成体 1） */
  scale: number;
  /** 群れ・群生の数（1つの置き場所にまとめて描く） */
  count: number;
  /** 動き（移動の形）と、いま動いているか */
  moving: boolean;
  /** 濡れ（0〜1。水の中は 1、陸は霧の濃さ） */
  wet: number;
  /** その場所の海面の高さ（m。space/Terrain.seaAt） */
  seaM: number;
  /** 出どころ：台帳（群れ・群生）・人里に出た脅威・巣にいる個体 */
  source: 'ledger' | 'threat' | 'den';
  /** 人里に出た脅威の id（描画の Tick 間補間で前後の Tick の同じ個体を対応付ける。読み取り専用） */
  id?: number;
  /** 脅威の状態：傷ついて退いている・帰り始めた・山の民の言葉で巣へ帰された */
  wounded?: boolean;
  retreating?: boolean;
  guided?: boolean;
  /** 抱えた食料（0〜1。満腹の量に対する割合）。食料を抱える二息ガニだけ */
  load?: number;
}

export interface PlaceInstance {
  model: string;
  label: string;
  x: number;
  y: number;
  /** 据えた高さ（m。高床は床の高さ） */
  z: number;
  yaw: number;
  /** 大きさ（m） */
  widthM: number;
  depthM: number;
  heightM: number;
  /** 崩れの段（PlaceModel.damageStages の番号）と、塞がり（洞窟） */
  damage: number;
  blocked: number;
  /** 濡れ（満ち潮で浸かる・霧） */
  wet: number;
  /** 巣が住み着いているか（巣の気配の描画：骨・足跡） */
  nested: boolean;
  /** 崩落の予兆の段（1 ひび・2 落石・3 地鳴り。穴と洞窟だけ。0 はなし） */
  omen?: number;
  /** 補強が効いている */
  shored?: boolean;
}

export interface PersonInstance {
  species: Species;
  /** 位置（正規化座標）と高さ（m）。水の中の海の民は海面の少し下を泳ぐ */
  x: number;
  y: number;
  z: number;
  /** 場所（洞窟・建物）の中にいるか */
  indoors: boolean;
  /** 個体の id（描画の Tick 間補間・プレイヤー視点の追従に使う。読み取り専用で社会へは渡さない） */
  id: number;
  /** 向き（ラジアン。0 = x の正、π/2 = 海の方）：進んでいる方向、止まっていれば目的の方向、なければ null */
  heading: number | null;
  /** 行い（描画の動作に使う。世界の状態から分かるものだけ） */
  act: PersonAct;
  /** 進んでいるか */
  moving: boolean;
  /** いましていること（PersonState.activityOf） */
  activity: Activity;
  /** その場所の海面の高さ（m） */
  seaM: number;
  /** 年頃の背丈の倍率（大人 1）と老い（0〜1） */
  size: number;
  elder: number;
  /** 閉じ込められている時の、かぶさった土砂（0〜1）と選んだ振る舞い */
  trapped: { pinned: number; mode: 'dig' | 'call' | 'rest' | null } | null;
  body: PersonBody;
  carry: PersonCarry;
  gear: PersonGear;
  pregnant: boolean;
  genesis: 'prototype' | 'humanoid' | 'conscious' | 'climbed';
}

/** 地面に置かれた物（世界の状態に在る物だけ。組み立ては SceneObjects の goodsOf） */
export interface GoodsInstance {
  /**
   * store 食料の蓄え・drop 落ちた荷・carcass 仕留められた獣の体・project 建築中の現場・relic 置かれた物・cornerstone 塩化礎石・crystal 大結晶・
   * shiohaku 潮珀の結節・reef 珊瑚の結節・sand_art 砂絵・record_paper 紙と木札の記録・record_crystal 潮珀結晶と塩像と石碑の記録・waymark 道しるべ・
   * caravan 隊商・board 掲示板・base_timber 建築地の材・estate 残された物・concept 概念の実体・stall 市の天幕・festival 祭り
   */
  kind:
    | 'store' | 'drop' | 'carcass' | 'project' | 'relic' | 'cornerstone' | 'crystal' | 'shiohaku' | 'reef' | 'sand_art' | 'record_paper' | 'record_crystal'
    | 'waymark' | 'caravan' | 'board' | 'base_timber' | 'estate' | 'concept' | 'stall' | 'festival';
  x: number;
  y: number;
  z: number;
  /** 大きさの倍率 */
  scale: number;
  /** 量・進み・薄れ（0〜1。意味は kind ごと） */
  level?: number;
  /** 種類・段（形や材を選ぶ文字列。意味は kind ごと） */
  variant?: string;
  /** 向き（ラジアン。0 = x の正）。なければ位置のハッシュ */
  yaw?: number;
}

/** 遠景の地形：世界全体の粗い高さと要素（窓の外の山並み・海岸を霧の向こうに描く） */
export interface FarTerrain {
  /** 格子の点の数（端の点を含む）と間隔（m）。先頭の点は世界の北西の角 */
  cols: number;
  rows: number;
  stepWM: number;
  stepHM: number;
  height: readonly number[];
  /** ELEMENTS の番号 */
  element: readonly number[];
  /** 点の受け持つ範囲の溶岩（0/1）と灰の濃さ（0〜1） */
  lava: readonly number[];
  ash: readonly number[];
}

export interface Sky {
  gameHour: number;
  /** 日と月の高さ（度。0 で地平、負は沈んでいる）と方位（ラジアン。山の側が 0、海の側が π） */
  sunAltitude: number;
  moonAltitude: number;
  moonAzimuth: number;
  /** 月齢（0 新月〜0.5 満月）と、光っている割合（0〜1） */
  moonPhase: number;
  moonIllumination: number;
  /** 地上に届く月の光（0〜1。霧で弱まる）・空の明るさ（0 夜〜1 昼） */
  moonlight: number;
  daylight: number;
}

export interface Sea {
  /** いまの海面の高さ（m）と、満ち・引き */
  level: number;
  trend: 'rising' | 'falling' | 'slack';
  /** 潮の振れ幅（0〜1。大潮で大きい。波打ち際の泡の幅に掛ける） */
  range: number;
  /** 地面の升の列ごとの岸の線（正規化 y。最初に地面が海面を下回る行の上端） */
  shoreline: number[];
  /** 波の高さ（m。風が強いほど高い） */
  waveM: number;
}

export interface Fog {
  /** 粗い層の升ごとの霧の濃さ（0〜1）。描画は升の中心で体積の霧の濃さにする */
  cols: number;
  rows: number;
  density: number[];
  /** 霧の色（夜は月の光で青白く、新月の闇では暗い） */
  color: string;
  /** 霧の溜まる高さ（m。窪地・谷に溜まる。地面からこの高さで薄れる） */
  layerTopM: number;
  /** 見通しの距離（m。いちばん濃い所） */
  minVisibilityM: number;
}

export interface Scene3D {
  tick: number;
  /** 場面の窓の北西の角（世界の座標）。場面の中の位置はここからの座標 */
  origin: { x: number; y: number };
  terrain: {
    cols: number;
    rows: number;
    cellWM: number;
    cellHM: number;
    /** 窓の北西の角の升（世界の升で数えて） */
    col0: number;
    row0: number;
    height: readonly number[];
    /** 地面の升ごと（行×列）の帯域と表面の材 */
    surfaces: { band: BandId; material: string }[];
    /** 地面の升ごとの植生の被覆と、踏み固められた度合い（0〜1） */
    cover: readonly number[];
    trodden: readonly number[];
    /** 地形の升（elementCols×elementRows）ごとの要素（ELEMENTS の番号） */
    elementCols: number;
    elementRows: number;
    element: readonly number[];
    far: FarTerrain;
  };
  sea: Sea;
  sky: Sky;
  fog: Fog;
  creatures: CreatureInstance[];
  places: PlaceInstance[];
  goods: GoodsInstance[];
  /** 木（表現だけ。世界の台帳の種ではない）：森林の広葉樹・密林の高木 */
  trees: TreeInstance[];
  /** 人（3種族） */
  people: PersonInstance[];
  /** 升ごとの場（風・気温・嵐・海面・海草床・灰・溶岩）と、線で描く印 */
  fields: SceneFields;
  marks: SceneMarks;
  /** 置けなかった（水が要るのに陸だった・陸が要るのに水だった）群れの数 */
  skipped: number;
}

/* ─────────────────────── 空：日と月 ─────────────────────── */

const DEG = 180 / Math.PI;
/** 月の南中（最も高い）時刻は月齢で遅れていく：新月は日と同じ正午、満月は真夜中 */
export function skyOf(env: EnvClocks, meanMist: number): Sky {
  const hour = env.gameHour;
  const altOf = (transit: number): number => 70 * Math.cos(((hour - transit) / 24) * Math.PI * 2) - 10;
  const sunAltitude = env.sunAltitude;
  const moonTransit = (12 + env.moonPhase * 24) % 24;
  const moonAltitude = altOf(moonTransit);
  // 日は山（東）から昇り海（西）へ沈むとする。月も同じ道を通る
  const moonAzimuth = (((hour - moonTransit) / 24 + 0.25) % 1) * Math.PI * 2;
  const moonIllumination = (1 - Math.cos(env.moonPhase * Math.PI * 2)) / 2;
  const daylight = clamp((sunAltitude + 6) / 20, 0, 1);
  const moonlight = clamp(moonIllumination * Math.max(0, Math.sin(moonAltitude / DEG)) * (1 - 0.8 * meanMist) * (1 - daylight), 0, 1);
  return { gameHour: hour, sunAltitude, moonAltitude, moonAzimuth, moonPhase: env.moonPhase, moonIllumination, moonlight, daylight };
}

/* ─────────────────────── 海と潮 ─────────────────────── */

function seaOf(state: SimulationWorldState, env: EnvClocks, prevTide: number, wind: number, v: View): Sea {
  const level = state.space.terrain.seaLevel;
  const before = seaLevelOf(prevTide);
  const d = level - before;
  const trend = Math.abs(d) < 0.02 ? 'slack' : d > 0 ? 'rising' : 'falling';
  const h = state.space.terrain.height;
  const shoreline: number[] = [];
  const c0 = Math.round(v.x * GROUND_PER_X);
  const r0 = Math.round(v.y * GROUND_PER_Y);
  for (let c = c0; c < c0 + v.span * GROUND_PER_X; c++) {
    let y = v.span;
    for (let r = r0; r < r0 + v.span * GROUND_PER_Y; r++) {
      if (h[r * GROUND_COLS + c] < level) {
        y = (r - r0) / GROUND_PER_Y;
        break;
      }
    }
    shoreline.push(y);
  }
  const range = clamp(Math.abs(Math.cos(env.moonPhase * Math.PI * 2)), 0, 1);
  return { level, trend, range, shoreline, waveM: 0.2 + 1.8 * wind };
}

/* ─────────────────────── 霧 ─────────────────────── */

function fogOf(sky: Sky, density: number[], v: View): Fog {
  const max = density.reduce((m, v) => Math.max(m, v), 0);
  // 昼は白、夜は月の光で青白く、新月の闇では暗い灰
  const night = 1 - sky.daylight;
  const lum = Math.round(clamp(235 * sky.daylight + night * (60 + 120 * sky.moonlight), 30, 240));
  const blue = Math.min(255, lum + Math.round(night * 25));
  const hex = (v: number): string => v.toString(16).padStart(2, '0');
  return {
    cols: v.span * COARSE_PER_X,
    rows: v.span * COARSE_PER_Y,
    density,
    color: `#${hex(lum)}${hex(lum)}${hex(blue)}`,
    layerTopM: 20 + 180 * max,
    // 濃霧で 10〜20m（声の届く距離）、晴れで 2km
    minVisibilityM: Math.round(2000 * (1 - max) ** 2 + 15),
  };
}

/* ─────────────────────── 置き場所と向き ─────────────────────── */

/** 窓の中の地面の高さ。前と同じ値なら同じ配列を返す（面の高さを引く道具や地形の面を、変わらない間は組み直さずに済む） */
let lastGround: number[] = [];
function groundOf(state: SimulationWorldState, v: View): number[] {
  const h = crop(state.space.terrain.height, GROUND_COLS, GROUND_PER_X, GROUND_PER_Y, v);
  if (h.length !== lastGround.length || h.some((y, i) => y !== lastGround[i])) lastGround = h;
  return lastGround;
}

/** 描画する地面の高さ（世界の判断が読む高さとは別。Ground.ts） */
const samplers = new WeakMap<object, { tick: number; at: (gx: number, gy: number) => number }>();
const heightAt = (state: SimulationWorldState, x: number, y: number): number => {
  const h = state.space.terrain.height;
  let s = samplers.get(h);
  // 地面は掘り・堆積でゆっくり変わるので、Tick ごとに引き直す
  if (!s || s.tick !== state.tick) samplers.set(h, (s = { tick: state.tick, at: groundSampler(h, GROUND_COLS, GROUND_ROWS) }));
  return s.at(x * GROUND_PER_X, y * GROUND_PER_Y);
};

function upslopeYaw(state: SimulationWorldState, x: number, y: number): number {
  const e = 0.004;
  const gx = heightAt(state, x + e, y) - heightAt(state, x - e, y);
  const gy = heightAt(state, x, y + e) - heightAt(state, x, y - e);
  return Math.atan2(gy, gx);
}

function yawOf(state: SimulationWorldState, rule: CreatureModel['facing'], x: number, y: number, h: number, heading: number | null): number {
  switch (rule) {
    case 'upslope':
      return upslopeYaw(state, x, y);
    case 'toward_sea':
      return Math.PI / 2;
    case 'into_current': {
      const i = coarseIndex(x, y);
      const f = state.space.field;
      return Math.atan2(-f.windY[i], -f.windX[i]);
    }
    case 'heading':
      return heading ?? h * Math.PI * 2;
    case 'hashed_yaw':
      return h * Math.PI * 2;
    default:
      return 0;
  }
}

/** 生き物の高さ（m）：付く面・層と、いまの海面で決める。置けなければ null */
function zOf(model: CreatureModel, ground: number, sea: number, h: number): number | null {
  const water = sea - ground;
  switch (model.layer) {
    case 'rock_surface':
    case 'ground':
      return water > 0.3 ? null : ground;
    case 'tidal_flat':
      return ground;
    case 'seabed':
      return water < 0.5 ? null : ground;
    case 'water_column':
    case 'deep_water': {
      if (water < 0.8) return null;
      const [lo, hi] = model.depthM ?? [-water, -0.5];
      return Math.max(ground + 0.5, sea + lo + (hi - lo) * h);
    }
  }
}

function wetOf(state: SimulationWorldState, x: number, y: number, z: number, sea: number): number {
  return z < sea ? 1 : state.space.field.mist[coarseIndex(x, y)];
}

/* ─────────────────────── 生き物 ─────────────────────── */

/** 台帳の群れの置き場所：地形とシードだけで決まるので、地形ごとに一度だけ探して使い回す（探すのが組み直しの時間の大半だった） */
const spotCache = new WeakMap<Geography, { seed: number; at: Map<number, { x: number; y: number }> }>();
function spotsOf(seed: number): Map<number, { x: number; y: number }> {
  const geo = activeGeography();
  let e = spotCache.get(geo);
  if (!e || e.seed !== seed) spotCache.set(geo, (e = { seed, at: new Map() }));
  return e.at;
}

function ledgerCreatures(state: SimulationWorldState, out: CreatureInstance[]): number {
  let skipped = 0;
  const o = homeland();
  const seed = state.worldSeed;
  const spots = spotsOf(seed);
  ECO_SPECIES.forEach((def, si) => {
    const hd = harvestDefOfEco(def.id);
    const model = hd ? creatureModelOf(hd.id) : undefined;
    const sp = state.ecosystem.species.find((s) => s.speciesId === def.id);
    if (!model || !sp) return;
    const n = sp.patches.length;
    sp.patches.forEach((b, pi) => {
      const fill = clamp(b / def.carryingCapacity, 0, 1);
      const clusters = Math.round(model.clustersAtCapacity * fill);
      for (let c = 0; c < clusters; c++) {
        const key = si * 7919 + pi * 131 + c;
        const hx = spaceHash(seed ^ 0x3d01, key);
        const hy = spaceHash(seed ^ 0x3d02, key);
        const hz = spaceHash(seed ^ 0x3d03, key);
        // パッチの x の幅の中で、その種の帯域（地形から引く）の場所
        const spotKey = (si * 1024 + pi) * 4096 + c;
        let spot = spots.get(spotKey);
        if (!spot) spots.set(spotKey, (spot = pointInBands([def.band], 0.05 + 0.9 * hx, 0.05 + 0.9 * hy, pi / n, (pi + 1) / n)));
        const { x, y } = spot;
        const ground = heightAt(state, x, y);
        const sea = seaAt(state, x, y);
        const z = zOf(model, ground, sea, hz);
        if (z === null) {
          skipped++;
          continue;
        }
        const [gMin, gMax] = model.group;
        out.push({
          creature: model.id, x: x - o.x, y: y - o.y, z,
          yaw: yawOf(state, model.facing, x, y, hz, null),
          scale: model.juvenileScale + (1 - model.juvenileScale) * (0.6 + 0.4 * hx),
          count: Math.max(1, Math.round((gMin + (gMax - gMin) * hz) * (0.4 + 0.6 * fill))),
          moving: model.locomotion !== 'sessile' && model.locomotion !== 'sway' && model.locomotion !== 'tide_open',
          wet: wetOf(state, x, y, z, sea),
          seaM: sea,
          source: 'ledger',
        });
      }
    });
  });
  return skipped;
}

function threatCreatures(state: SimulationWorldState, out: CreatureInstance[]): void {
  const v = homeView();
  for (const t of state.threats) {
    if (!inView(v, t)) continue;
    const hd = HARVEST_DEFINITIONS.find((d) => d.threat === t.kind);
    // 二息ガニは採取定義に threat の対応がないので、同じ名のモデルを引く。記憶クラゲは生物21種の外：脅威だけの形（CreaturePlan の c:memory_jelly）で描く
    const model = creatureModelOf(hd ? hd.id : t.kind);
    if (!model && t.kind !== 'memory_jelly') continue;
    const ground = heightAt(state, t.x, t.y);
    const sea = seaAt(state, t.x, t.y);
    const h = spaceHash(state.worldSeed ^ 0x7e11, t.id);
    const z = model
      ? zOf(model, ground, sea, h) ?? (model.layer === 'ground' ? Math.max(ground, sea) : Math.min(sea - 0.5, Math.max(ground + 0.5, sea - 1)))
      : // 満ち潮に漂う：水があれば傘の先が水面に届く深さ、浜に寄れば地面の少し上
        sea - ground > JELLY_SIZE.H ? sea - JELLY_SIZE.H * 0.85 : ground + 0.15;
    // 向き：行き先があれば進む先（ref があればその今の位置。ThreatSystem.moveThreats と同じ引き方。読むだけ）
    const g = t.goal;
    const gx = g ? (g.ref ? (g.source === 'leader' ? g.ref.x + g.x : g.ref.x) : g.x) - t.x : 0;
    const gy = g ? (g.ref && g.source !== 'leader' ? g.ref.y : g.y) - t.y : 0;
    const toGoal = Math.hypot(gx, gy) > 1e-6 ? Math.atan2(gy, gx) : null;
    const heading = toGoal ?? Math.atan2(t.homeY - t.y, 0) + (t.retreating ? 0 : Math.PI);
    out.push({
      creature: model ? model.id : t.kind, x: t.x - v.x, y: t.y - v.y, z, yaw: toGoal ?? yawOf(state, model ? model.facing : 'heading', t.x, t.y, h, heading),
      scale: t.size ?? 1, count: 1, moving: true, wet: wetOf(state, t.x, t.y, z, sea), seaM: sea, source: 'threat', id: t.id,
      ...(t.wounded ? { wounded: true } : {}), ...(t.retreating ? { retreating: true } : {}), ...(t.guided ? { guided: true } : {}),
      // fed の意味は種で違う（二息ガニは抱えた食料、ほかは与えた傷）ので、荷はカニだけ
      ...(t.kind === 'twobreath_crab' && t.fed > 0 ? { load: clamp(t.fed / THREAT_DEFINITIONS.twobreath_crab.satiety, 0, 1) } : {}),
    });
  }
  const dens = new Map(state.space.places.map((p) => [p.id, p]));
  for (const w of state.wild.roster) {
    if (w.out || w.denId === null) continue;
    const p = dens.get(w.denId);
    const hd = HARVEST_DEFINITIONS.find((d) => d.threat === (w.apex ?? w.kind));
    const model = hd ? creatureModelOf(hd.id) : undefined;
    if (!p || !model) continue;
    const h = spaceHash(state.worldSeed ^ 0x7e12, w.id);
    const x = p.x + (h - 0.5) * p.radius;
    const y = p.y + (spaceHash(state.worldSeed ^ 0x7e13, w.id) - 0.5) * p.radius;
    if (!inView(v, { x, y })) continue;
    const z = heightAt(state, x, y);
    const sea = seaAt(state, x, y);
    out.push({ creature: model.id, x: x - v.x, y: y - v.y, z, yaw: h * Math.PI * 2, scale: w.size, count: 1, moving: false, wet: wetOf(state, x, y, z, sea), seaM: sea, source: 'den' });
  }
}

/* ─────────────────────── 場所 ─────────────────────── */

function placeYaw(state: SimulationWorldState, model: PlaceModel, x: number, y: number, h: number, center: { x: number; y: number } | null): number {
  switch (model.facing) {
    case 'toward_sea':
      return Math.PI / 2;
    case 'downslope':
      return upslopeYaw(state, x, y) + Math.PI;
    case 'leeward': {
      const i = coarseIndex(x, y);
      return Math.atan2(state.space.field.windY[i], state.space.field.windX[i]);
    }
    case 'toward_center':
      return center ? Math.atan2(center.y - y, center.x - x) : h * Math.PI * 2;
    default:
      return h * Math.PI * 2;
  }
}

function placeZ(model: PlaceModel, ground: number): number {
  if (model.anchor === 'stilts') return Math.max(ground + STILT_MIN_M, seaLevelOf(1) + FLOOR_ABOVE_HIGH_TIDE_M);
  return ground;
}

function placesOf(state: SimulationWorldState): PlaceInstance[] {
  const out: PlaceInstance[] = [];
  const centers = state.space.places.filter((p) => p.kind === 'settlement').map((p) => ({ x: p.x, y: p.y }));
  const nearest = (x: number, y: number): { x: number; y: number } | null => {
    let best: { x: number; y: number } | null = null;
    let bd = Infinity;
    for (const c of centers) {
      const d = (c.x - x) ** 2 + (c.y - y) ** 2;
      if (d < bd && d > 1e-10) {
        bd = d;
        best = c;
      }
    }
    return best;
  };
  const v = homeView();
  const push = (model: PlaceModel, x: number, y: number, key: number, integrity: number, blocked: number, nested: boolean, radiusM?: number, grow = 1, extra: Pick<PlaceInstance, 'omen' | 'shored'> = {}): void => {
    if (!inView(v, { x, y })) return;
    const ground = heightAt(state, x, y);
    const z = placeZ(model, ground);
    const h = spaceHash(state.worldSeed ^ 0x9a01, key);
    const [w, d] = radiusM ? [Math.max(model.footprintM[0], radiusM * 2), Math.max(model.footprintM[1], radiusM * 2)] : model.footprintM;
    out.push({
      model: model.id, label: model.label, x: x - v.x, y: y - v.y, z, yaw: placeYaw(state, model, x, y, h, nearest(x, y)),
      widthM: w * grow, depthM: d * grow, heightM: model.heightM * grow, damage: damageStageOf(model, integrity), blocked,
      wet: wetOf(state, x, y, z, seaAt(state, x, y)), nested, ...extra,
    });
  };
  for (const p of state.space.places) {
    const r = p.radius * state.scale.sizeM;
    // 掘った穴と洞窟は、掘った深さ（depth）で大きさが変わる（洞窟になる深さ CAVE_DEPTH の2倍まで。崩れの塞がりと同じ上限）
    const dug = 0.6 + 0.4 * Math.min(2, Math.max(0, p.depth) / CAVE_DEPTH);
    const warn = { ...(p.omen > 0 ? { omen: p.omen } : {}), ...(p.shoredUntil > state.tick ? { shored: true } : {}) };
    if (p.kind === 'cave') {
      const natural = p.origin === 'natural' && p.band;
      push(natural ? naturalCaveModelOf(p.band!) : CAVE_MODELS.dug, p.x, p.y, p.id, p.integrity, p.blocked, p.nest !== null, undefined, natural ? 1 : dug, warn);
    } else if (p.kind === 'pit') push(CAVE_MODELS.pit, p.x, p.y, p.id, p.integrity, p.blocked, false, undefined, dug, warn);
    else if (p.kind === 'ruin') push(RUIN_MODEL, p.x, p.y, p.id, p.integrity, 0, p.nest !== null, r);
    else if (p.kind === 'settlement') push(SETTLEMENT_MODEL, p.x, p.y, p.id, p.integrity, 0, false, Math.min(r, 60));
    // 建物の場所は、下の施設（Building）として置く
  }
  for (const b of state.buildings) push(FACILITY_MODELS[b.kind], b.x, b.y, 100000 + b.id, 1 - b.wear, 0, false);
  const homes = new Set(state.agents.flatMap((a) => (a.dwelling ? [a.dwelling] : [])));
  let k = 0;
  for (const d of homes) push(DWELLING_MODELS[d.species], d.x, d.y, 200000 + k++, d.integrity, 0, false);
  return out;
}

/* ─────────────────────── 人 ─────────────────────── */

/** 人の足元の高さ（m）：陸は地面、水の中は海面の少し下（海の民はもっと深く。背丈の低い子ほど浅く）。手動確認モードの即時のカメラ位置でも使う */
export function personZAt(state: SimulationWorldState, x: number, y: number, species: Species, size = 1): number {
  const ground = heightAt(state, x, y);
  const sea = seaAt(state, x, y);
  if (ground >= sea) return ground;
  // 足の立つ浅さなら、海の底を歩いて渡る
  if (species === 'abyssal') return Math.max(ground, sea - 1.2 * size);
  return sea - ground < WADE_M * size ? ground : sea - 0.6 * size;
}

/** 人が歩いて渡れる水の深さ（m。背丈の倍率を掛ける） */
const WADE_M = 1;
/** これより遅ければ立ち止まっている（1 Tick あたりの m。描画の値：止まった後の速度の残りで歩いていると見ないように） */
const WALKING_M = 0.2;
/** 話している相手とみなす距離（m。ふつうの声の届く範囲） */
const TALK_M = CHANNEL_DEFINITIONS.voice.rangeM;
/** 体を使う仕事の動作。ほかの職（商い・見張りなど）は、決まった動作を持たせない */
const WORK_ACT: Partial<Record<JobId, 'dig' | 'gather' | 'craft'>> = {
  miner: 'dig', farmer: 'dig', forester: 'dig', builder: 'dig',
  fisher_hunter: 'gather', aquaculturist: 'gather', herder: 'gather',
  food_preserver: 'craft', minter: 'craft', artisan: 'craft', apothecary: 'craft', weaponsmith: 'craft', salt_scraper: 'craft',
};

/** 仕事場の外でも、していることが分かっていて、同じ動作で描けるもの */
const ACTIVITY_ACT: Partial<Record<Activity, 'dig' | 'gather' | 'craft'>> = { dig: 'dig', rescue: 'dig', gather: 'gather', craft: 'craft', heal: 'craft' };

/** 人の行い：いまの拍に働いた・採った・話した・荷を負っていることだけを読む */
function actsOf(state: SimulationWorldState, shown: readonly WorldAgent[], swims: (a: WorldAgent) => boolean, activity: ReadonlyMap<number, Activity>): Map<number, PersonAct> {
  const byId = new Map(shown.map((a) => [a.id, a]));
  const out = new Map<number, PersonAct>();
  for (const a of shown) {
    const act: PersonAct = { swim: swims(a), burden: Math.min(1, Math.max(loadKg(state, a) / 30, a.energy < 25 ? 0.5 : 0)) };
    const doing = activity.get(a.id)!;
    const work = state.tick - a.atWorkTick <= 1 && a.job !== null && doing !== 'build' ? WORK_ACT[a.workedJob ?? a.job] : undefined;
    if (work) act[work] = true;
    else if (a.provision && a.provision.worked > 0 && (a.provision.arrived ?? -1) >= 0) act.gather = true;
    else if (a.spatial.trapped?.mode === 'dig') act.dig = true;
    else {
      const same = ACTIVITY_ACT[doing];
      if (same) act[same] = true;
    }
    out.set(a.id, act);
  }
  // 話した相手がまだ声の届く所にいれば、互いの方へ顔を向け、話し手は身振りをする
  for (const a of shown) {
    for (const c of a.contacts) {
      if (c.via !== 'talk' || state.tick - c.refreshed > 1) continue;
      const o = byId.get(c.fromId);
      if (!o || Math.hypot(o.x - a.x, o.y - a.y) * state.scale.sizeM > TALK_M) continue;
      const [me, them] = [out.get(a.id)!, out.get(o.id)!];
      me.lookAt ??= Math.atan2(o.y - a.y, o.x - a.x);
      them.lookAt ??= Math.atan2(a.y - o.y, a.x - o.x);
      them.talk = true;
      break;
    }
  }
  return out;
}

function peopleOf(state: SimulationWorldState): PersonInstance[] {
  const v = homeView();
  const shown = state.agents.filter((a) => inView(v, a));
  const activity = new Map(shown.map((a) => [a.id, activityOf(state, a)]));
  const looks = new Map(shown.map((a) => [a.id, ageLookOf(a)]));
  const acts = actsOf(state, shown, (a) => seaAt(state, a.x, a.y) - heightAt(state, a.x, a.y) > (a.species === 'abyssal' ? 1.2 : WADE_M) * looks.get(a.id)!.size, activity);
  return shown.map((a) => {
    const look = looks.get(a.id)!;
    const z = personZAt(state, a.x, a.y, a.species, look.size);
    const goal = a.trip ? (a.trip.phase === 'back' ? { x: a.trip.fromX, y: a.trip.fromY } : { x: a.trip.toX, y: a.trip.toY }) : a.foodSource ?? a.demandAt;
    const threat = threatFacing(state, a);
    const towards = (p: { x: number; y: number }, sign = 1): number | null =>
      Math.hypot(p.x - a.x, p.y - a.y) > 1e-6 ? Math.atan2((p.y - a.y) * sign, (p.x - a.x) * sign) : null;
    const moving = Math.hypot(a.vx, a.vy) * state.scale.sizeM > WALKING_M;
    // 止まっている時、脅威へ向かう・逃げる人は脅威の側・反対の側を向く
    const heading = !moving && threat ? towards(threat, threat.flee ? -1 : 1) : Math.hypot(a.vx, a.vy) > 1e-7 ? Math.atan2(a.vy, a.vx) : goal ? towards(goal) : null;
    const t = a.spatial.trapped;
    return {
      species: a.species, x: a.x - v.x, y: a.y - v.y, z, indoors: a.spatial.placeId !== null, id: a.id, heading, moving, act: acts.get(a.id)!,
      activity: activity.get(a.id)!, seaM: seaAt(state, a.x, a.y), ...look,
      trapped: t ? { pinned: t.pinned, mode: t.mode } : null,
      body: bodyOf(state, a), carry: carryOf(state, a), gear: gearOf(a), pregnant: a.gestationTimer > 0, genesis: a.genesis,
    };
  });
}

/* ─────────────────────── 地形の色と遠景 ─────────────────────── */

/** 遠景の格子：地面の升いくつごとに1点か（窓の端に点が来る値：始まりの土地の角は 1/8 単位刻みで、地面の升では横 6・縦 9 の倍数） */
const FAR_STEP = 3;
interface LandLook {
  element: number[];
  far: FarTerrain;
}
const landCache = new WeakMap<Geography, LandLook>();
/** 要素の並びと遠景の地形。遠景は霧の向こうの山並みなので、地形ごとに一度だけ作って使い回す（地面の升の細かな変化は追わない） */
function landLookOf(state: SimulationWorldState, v: View): LandLook {
  const geo = activeGeography();
  let look = landCache.get(geo);
  if (!look) {
    const cols = GROUND_COLS / FAR_STEP + 1;
    const rows = GROUND_ROWS / FAR_STEP + 1;
    const height: number[] = [];
    const element: number[] = [];
    const lava: number[] = [];
    const ash: number[] = [];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const x = (c / (cols - 1)) * WORLD_SPAN;
        const y = (r / (rows - 1)) * WORLD_SPAN;
        height.push(Math.round(heightAt(state, x, y) * 10) / 10);
        const gc = Math.min(GEO_COLS - 1, Math.floor(x * GEO_PER_X));
        const gr = Math.min(GEO_ROWS - 1, Math.floor(y * GEO_PER_Y));
        element.push(geo.element[gr * GEO_COLS + gc]);
        const v = volcanoAround(x, y, FAR_STEP / 2);
        lava.push(v.lava);
        ash.push(v.ash);
      }
    const span = WORLD_SPAN * state.scale.sizeM;
    look = {
      element: crop(geo.element, GEO_COLS, GEO_PER_X, GEO_PER_Y, v),
      far: { cols, rows, stepWM: span / (cols - 1), stepHM: span / (rows - 1), height, element, lava, ash },
    };
    landCache.set(geo, look);
  }
  return look;
}

/** 窓の中の地面の升ごとの植生の被覆 */
function coverOf(state: SimulationWorldState, v: View): number[] {
  const out: number[] = [];
  for (let r = 0; r < v.span * GROUND_PER_Y; r++)
    for (let c = 0; c < v.span * GROUND_PER_X; c++)
      out.push(Math.round(Math.min(1, coverAt(state, groundIndex(v.x + (c + 0.5) / GROUND_PER_X, v.y + (r + 0.5) / GROUND_PER_Y))) * 100) / 100);
  return out;
}

/* ─────────────────────── 組み立て ─────────────────────── */

/** 空・海・霧だけ（2D の画面でも、月・潮・濃霧を HUD ではなく描画で表すのに使う） */
export function atmosphereOf(state: SimulationWorldState, env: EnvClocks, v: View = worldView()): { sky: Sky; sea: Sea; fog: Fog } {
  const f = state.space.field;
  const window = (a: readonly number[]): number[] => crop(a, COARSE_COLS, COARSE_PER_X, COARSE_PER_Y, v);
  const mist = window(f.mist);
  const windX = window(f.windX);
  const windY = window(f.windY);
  const meanMist = mist.reduce((s, m) => s + m, 0) / mist.length;
  let wind = 0;
  for (let i = 0; i < windX.length; i++) wind += Math.hypot(windX[i], windY[i]);
  wind = clamp(wind / windX.length, 0, 1);
  const prev = state.tick > 0 ? computeEnvClocks({ ...state, tick: state.tick - 1 }, false).tideLevel : env.tideLevel;
  const sky = skyOf(env, meanMist);
  return { sky, sea: seaOf(state, env, prev, wind, v), fog: fogOf(sky, mist, v) };
}

/** 台帳の群れ・群生だけ（重いので、観察再生では 12 Tick ごとに組み直して使い回す） */
export function ledgerCreaturesOf(state: SimulationWorldState): { creatures: CreatureInstance[]; skipped: number } {
  const creatures: CreatureInstance[] = [];
  const skipped = ledgerCreatures(state, creatures);
  return { creatures, skipped };
}

export function buildScene3D(
  state: SimulationWorldState,
  env: EnvClocks = computeEnvClocks(state, false),
  opts: { ledger?: { creatures: CreatureInstance[]; skipped: number } } = {}
): Scene3D {
  const view = homeView();
  const { sky, sea, fog } = atmosphereOf(state, env, view);
  const ledger = opts.ledger ?? ledgerCreaturesOf(state);
  const creatures: CreatureInstance[] = [...ledger.creatures];
  const skipped = ledger.skipped;
  threatCreatures(state, creatures);
  const look = landLookOf(state, view);
  return {
    tick: state.tick,
    origin: { x: view.x, y: view.y },
    terrain: {
      cols: GROUND_PER_X, rows: GROUND_PER_Y, cellWM: state.scale.sizeM / GROUND_PER_X, cellHM: state.scale.sizeM / GROUND_PER_Y,
      col0: Math.round(view.x * GROUND_PER_X), row0: Math.round(view.y * GROUND_PER_Y),
      height: groundOf(state, view),
      surfaces: Array.from({ length: GROUND_PER_Y * GROUND_PER_X }, (_, i) => {
        const band = bandAt(view.x + ((i % GROUND_PER_X) + 0.5) / GROUND_PER_X, view.y + (Math.floor(i / GROUND_PER_X) + 0.5) / GROUND_PER_Y);
        return { band, material: GROUND_SURFACES[band].material };
      }),
      cover: coverOf(state, view),
      trodden: crop(state.space.field.trodden, GROUND_COLS, GROUND_PER_X, GROUND_PER_Y, view),
      elementCols: view.span * GEO_PER_X, elementRows: view.span * GEO_PER_Y, element: look.element, far: look.far,
    },
    fields: fieldsOf(state, view), marks: marksOf(state, view),
    sea, sky, fog, creatures, trees: treesOf(state, view), places: placesOf(state), goods: goodsOf(state, (x, y) => heightAt(state, x, y)), people: peopleOf(state), skipped,
  };
}

/** 外から数えるための要約（測定。数字だけ） */
export function summarizeScene(s: Scene3D): Record<string, number | string> {
  const byCreature: Record<string, number> = {};
  for (const c of s.creatures) byCreature[c.creature] = (byCreature[c.creature] ?? 0) + c.count;
  const bySource = { ledger: 0, threat: 0, den: 0 };
  for (const c of s.creatures) bySource[c.source]++;
  const byPlace: Record<string, number> = {};
  for (const p of s.places) byPlace[p.model] = (byPlace[p.model] ?? 0) + 1;
  const damaged = s.places.filter((p) => p.damage > 0).length;
  const shore = s.sea.shoreline.reduce((a, b) => a + b, 0) / s.sea.shoreline.length;
  return {
    trees: s.trees.length,
    creatureGroups: s.creatures.length,
    creatureIndividuals: s.creatures.reduce((a, c) => a + c.count, 0),
    ledger: bySource.ledger, threat: bySource.threat, den: bySource.den,
    skipped: s.skipped,
    speciesShown: CREATURE_MODELS.filter((m) => byCreature[m.id]).length,
    places: s.places.length,
    damagedPlaces: damaged,
    seaLevel: s.sea.level.toFixed(2),
    trend: s.sea.trend,
    shoreY: shore.toFixed(3),
    moonPhase: s.sky.moonPhase.toFixed(3),
    moonAltitude: s.sky.moonAltitude.toFixed(1),
    moonlight: s.sky.moonlight.toFixed(3),
    daylight: s.sky.daylight.toFixed(3),
    fogColor: s.fog.color,
    minVisibilityM: s.fog.minVisibilityM,
    ...Object.fromEntries(CREATURE_MODELS.map((m) => [`n:${m.id}`, byCreature[m.id] ?? 0])),
    ...Object.fromEntries(Object.entries(byPlace).map(([k, v]) => [`p:${k}`, v])),
  };
}
