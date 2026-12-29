/**
 * 空間の状態の型（docs/spatial-social-coupling-spec-2026-12-12.md。DATA_FLOW.md 7章）
 *
 * 世界の側に置くのは、粗い層の場・場所（中区画）・道しるべ・落ちている荷・社会の区画だけ。
 * 空間から受けた出来事の記憶と、危ない機会での失敗の割合は個体が持つ（AgentSpatial）。
 */

import type { FoodItemId } from '../data/foodItems';
import type { BandId } from '../data/biomes';
import { createSightState, type SeenThing, type SightState } from './SightTypes';
import { createOcclusionState, type OcclusionState } from './OcclusionTypes';
import { blockMean, createTerrain, type TerrainState } from './TerrainTypes';
import type { WarehouseInventory } from './EcosystemGrid';
import { useGeography } from './Geography';
import { placeMapsOf } from './geo/PlaceMaps';
import { VOLCANO } from '../data/fieldRules';

/** 粗い層の升（横16×縦24。約380×250m） */
import { createLoadStats, type LoadStats } from './LoadTypes';
import { createFatigueStats, type FatigueStats } from './FatigueTypes';
import { createDenStats, type DenNest, type DenStats } from './DenTypes';
import { WORLD_SPAN } from '../data/worldScale';

/** 座標1単位あたりの升の数（位置↔升はこちら）。COLS・ROWS は世界全体の升の数（配列の並びはこちら） */
export const COARSE_PER_X = 16;
export const COARSE_PER_Y = 24;
export const COARSE_COLS = COARSE_PER_X * WORLD_SPAN;
export const COARSE_ROWS = COARSE_PER_Y * WORLD_SPAN;
export const COARSE_CELLS = COARSE_COLS * COARSE_ROWS;

export function coarseIndex(x: number, y: number): number {
  const c = Math.max(0, Math.min(COARSE_COLS - 1, Math.floor(x * COARSE_PER_X)));
  const r = Math.max(0, Math.min(COARSE_ROWS - 1, Math.floor(y * COARSE_PER_Y)));
  return r * COARSE_COLS + c;
}

/** 踏み固めを覚える地面の升（粗い層の3倍の細かさ。約127×85m） */
export const GROUND_PER_X = COARSE_PER_X * 3;
export const GROUND_PER_Y = COARSE_PER_Y * 3;
export const GROUND_COLS = GROUND_PER_X * WORLD_SPAN;
export const GROUND_ROWS = GROUND_PER_Y * WORLD_SPAN;

export function groundIndex(x: number, y: number): number {
  const c = Math.max(0, Math.min(GROUND_COLS - 1, Math.floor(x * GROUND_PER_X)));
  const r = Math.max(0, Math.min(GROUND_ROWS - 1, Math.floor(y * GROUND_PER_Y)));
  return r * GROUND_COLS + c;
}

export interface CoarseField {
  /** 霧の濃さ（0〜1） */
  mist: number[];
  /** 風・流れの向きつきの速さ（x 右・y 海へ） */
  windX: number[];
  windY: number[];
  /** 熱（−1 冷え切った〜1 温まった。昼夜の揺れを流体ごとの遅れで追う） */
  heat: number[];
  /** 湿り気（0〜1。水上・湿った密林で生まれ、風で運ばれる。霧の立つ所を決める） */
  damp: number[];
  /** 窪み（0 尾根〜1 窪地。霧が溜まり風が弱い）。地形はシードで決まり、掘られると深まる */
  hollow: number[];
  /** 地面の升ごとの、踏み固められた度合い（0〜1。通るたびに上がり、通らなければ戻る。Ground） */
  trodden: number[];
  /** 踏み固まった道になっている升（1）。外から数えるための印 */
  hard: number[];
  /** 升にある潮珀の量（掘れば減り、持ち帰れば増える。まだ何にも効かない） */
  amber: number[];
}

/** 場所に置かれた食料（space/FoodStores） */
export interface FoodStore {
  id: number;
  x: number;
  y: number;
  goods: WarehouseInventory;
  since: number;
  /** 置かれた・取られた回数 */
  puts: number;
  takes: number;
}
type StoreCounts = Record<'human' | 'abyssal' | 'highlander', number>;
export interface FoodStoresState {
  list: FoodStore[];
  nextId: number;
  /** 外から数える累計：できた・空になった蓄え、荷を持った回数、置いた・取った回数と量（種族ごと）、傷んだ量、採り始めてから置くまでの拍の合計 */
  stats: { made: number; emptied: number; hauls: StoreCounts; puts: StoreCounts; put: StoreCounts; takes: StoreCounts; taken: StoreCounts; rotted: number; haulBeats: number };
}
function createFoodStores(): FoodStoresState {
  const n = (): StoreCounts => ({ human: 0, abyssal: 0, highlander: 0 });
  return { list: [], nextId: 1, stats: { made: 0, emptied: 0, hauls: n(), puts: n(), put: n(), takes: n(), taken: n(), rotted: 0, haulBeats: 0 } };
}

/** 植生の被覆（space/Vegetation）。touched は升を最後に踏んだ拍で、そこからの再生は読む時に足す */
export interface VegetationState {
  cover: Float32Array;
  touched: Int32Array;
  /** 外から数える累計：踏まれた回数・減った被覆・食べて戻った体力と、その食事の数（種族ごと） */
  treads: number;
  trodden: number;
  restored: Record<'human' | 'abyssal' | 'highlander', number>;
  meals: Record<'human' | 'abyssal' | 'highlander', number>;
}

/** 世界の始まりの被覆：土壌の上限まで育っている。灰が厚く積もった所（VOLCANO.ashThickM 以上）だけ失われている */
function createVegetation(seed: number): VegetationState {
  const map = placeMapsOf(useGeography(seed)).soil;
  const cover = map.cap.slice();
  for (let i = 0; i < cover.length; i++) if (map.ash[i] >= VOLCANO.ashThickM) cover[i] = 0;
  return { cover, touched: new Int32Array(cover.length), treads: 0, trodden: 0, restored: { human: 0, abyssal: 0, highlander: 0 }, meals: { human: 0, abyssal: 0, highlander: 0 } };
}

export type PlaceKind = 'building' | 'settlement' | 'pit' | 'cave' | 'ruin';
export type PlaceEventKind = 'dug' | 'cleared' | 'escaped' | 'built' | 'founded' | 'inscribed' | 'dropped' | 'collapsed' | 'abandoned' | 'omen' | 'shored' | 'worn' | 'mended' | 'formed' | 'found' | 'nested' | 'trace' | 'raided' | 'den_cleared' | 'den_left';
/** 洞窟の生まれ：掘ってできた（dug）・世界生成の時からある（natural。NaturalCaves） */
export type CaveOrigin = 'dug' | 'natural';
export const CAVE_ORIGINS: readonly CaveOrigin[] = ['dug', 'natural'];
/** 崩落の予兆：ひび → 落石 → 地鳴りの音（CaveOmens） */
export type OmenKind = 'crack' | 'rockfall' | 'rumble';
export const OMEN_KINDS: readonly OmenKind[] = ['crack', 'rockfall', 'rumble'];

export interface PlaceEvent {
  tick: number;
  kind: PlaceEventKind;
  /** した人（分からなければ null） */
  who: number | null;
  what: string;
}

/** 中区画：場所の状態と履歴 */
export interface PlacePacket {
  id: number;
  kind: PlaceKind;
  x: number;
  y: number;
  /** 広がり（正規化座標） */
  radius: number;
  /** 穴の深さ（掘った仕事の量。建物・集落は0） */
  depth: number;
  /** 外の霧・風・熱を遮る度合い（0〜1） */
  wall: number;
  /** 崩れ具合（1 無傷〜0 崩れた） */
  integrity: number;
  /** 中の気候 */
  mist: number;
  wind: number;
  heat: number;
  updatedTick: number;
  /** 元になったもの（建物・領域・遺構の id。穴は −1） */
  refId: number;
  /** 履歴（新しい順に上限まで） */
  history: PlaceEvent[];
  /** 掘った量の多い順に数えるための、人ごとの仕事 */
  workers: Record<number, number>;
  /** ここに眠るもの（落ちた荷・刻まれた記録の名） */
  rests: string[];
  /** 予兆の段（0 なし〜3 地鳴り）・何巡目の予兆か・気づいた個体の数・補強の効いている期限 */
  omen: number;
  omenRound: number;
  noticed: number;
  shoredUntil: number;
  /** 崩れた土砂が塞いでいる割合（0 通れる〜1 完全に埋まった。CaveIns） */
  blocked: number;
  /** 住み着いた脅威の巣（洞窟・遺構。なければ null。space/ThreatDens） */
  nest: DenNest | null;
  /** 巣を潰された後、獣が寄りつかない期限 */
  shunUntil: number;
  /** 生まれ（掘った穴・洞窟は dug、世界生成の自然洞窟は natural。建物・集落・遺構は dug のまま） */
  origin: CaveOrigin;
  /** 自然洞窟の帯域（data/biomes。掘った場所は null） */
  band: BandId | null;
  /** 入った件数（社会的な個体が外から入った回数） */
  visits: number;
  /** 入った人（新しい順に上限まで） */
  visitors: number[];
}

/** 自然洞窟と、洞窟に入った・崩れた件数（外から数えるだけ） */
export interface CaveStats {
  /** 世界生成で置いた自然洞窟（帯域ごと） */
  naturalByBand: Record<BandId, number>;
  /** 洞窟に入った件数（生まれごと）・初めて人の入った自然洞窟 */
  entries: Record<CaveOrigin, number>;
  entriesByBand: Record<BandId, number>;
  found: number;
  /** 崩れた件数（生まれごと。自然洞窟は帯域ごとにも） */
  collapses: Record<CaveOrigin, number>;
  collapsesByBand: Record<BandId, number>;
  /** 自然洞窟を掘り広げた仕事 */
  dugIntoNatural: number;
}

const byBand = (): Record<BandId, number> => ({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 });
export const createCaveStats = (): CaveStats => ({
  naturalByBand: byBand(), entries: { dug: 0, natural: 0 }, entriesByBand: byBand(), found: 0,
  collapses: { dug: 0, natural: 0 }, collapsesByBand: byBand(), dugIntoNatural: 0,
});

/** 道しるべ（迷った人が立てる。傷んで消える） */
export interface Waymark {
  x: number;
  y: number;
  authorId: number;
  tick: number;
  wear: number;
}

/** 道に落ちた荷 */
export interface DroppedGoods {
  x: number;
  y: number;
  food: Partial<Record<FoodItemId, number>>;
  amount: number;
  ownerId: number;
  tick: number;
  /** 仕留められた獣の体（肉）。その場に残り、そこにいて気づいた社会の者が拾う（2026-12-20 脅威・空間の塊） */
  carcass?: boolean;
  /** 測定のみ：最後に傷を負わせた人（判断には使わない） */
  hunterId?: number;
}

export type SpatialEventKind = 'astray' | 'unheard' | 'spill' | 'omen' | 'unseen' | 'misseen' | 'trapped' | 'cavein' | 'decay' | 'den' | 'beast_talk';
export const SPATIAL_EVENT_KINDS: readonly SpatialEventKind[] = ['astray', 'unheard', 'spill', 'omen', 'unseen', 'misseen', 'trapped', 'cavein', 'decay', 'den', 'beast_talk'];

/**
 * 知覚できる変化（space/Perception）：空間の状態は数字ではなく、段の変わり目として社会へ渡る
 */
export const PERCEIVED_SIGNS = ['mist_thickens', 'mist_clears', 'wind_rises', 'wind_falls', 'cold_comes', 'warmth_returns', 'tide_rising', 'tide_falling', 'moon_bright', 'moon_dark'] as const;
export type PerceivedSign = (typeof PERCEIVED_SIGNS)[number];
export const PERCEIVED_SIGN_LABEL: Record<PerceivedSign, string> = {
  mist_thickens: '霧が濃くなった', mist_clears: '霧が晴れてきた', wind_rises: '風が強まった', wind_falls: '風が凪いだ',
  cold_comes: '冷えてきた', warmth_returns: '温んできた', tide_rising: '潮が満ちてきた', tide_falling: '潮が引いてきた',
  moon_bright: '月の明るい夜', moon_dark: '月のない闇夜',
};
/** 気づいた変化の累計（外から数えるだけ） */
export interface PerceptionStats {
  noticed: Record<PerceivedSign, number>;
  bySpecies: Record<'human' | 'abyssal' | 'highlander', number>;
}
export const createPerceptionStats = (): PerceptionStats => ({
  noticed: Object.fromEntries(PERCEIVED_SIGNS.map((k) => [k, 0])) as Record<PerceivedSign, number>,
  bySpecies: { human: 0, abyssal: 0, highlander: 0 },
});

/** 社会の区画（家族 → 近隣 → 地域） */
export interface SocialPacket {
  key: string;
  level: 'family' | 'neighborhood' | 'region';
  parentKey: string | null;
  x: number;
  y: number;
  /** 対応する空間の範囲（粗い層の升） */
  cells: number[];
  members: number;
  /** 下から集まったもの */
  memories: number;
  relations: number;
  records: number;
  trades: number;
  /** 上から返る暮らしの条件：危ないと知られた升・施設・道しるべ・協定 */
  hazards: number[];
  facilities: number;
  waymarks: number;
  pacts: number;
  /** 下から集まった、区画の人が前の集計から気づいた変化の件数（数字の値は渡さない。space/Perception） */
  signs: Partial<Record<PerceivedSign, number>>;
}

/** 崩れた穴の中に閉じ込められている状態（CaveIns） */
export interface Trapped {
  placeId: number;
  x: number;
  y: number;
  since: number;
  /** 体にかぶさった土砂（0 動ける〜1。かぶさっていなければ、閉じ込められただけ） */
  pinned: number;
  /** 学習の対策で選んだ振る舞いと、その期限（選んでいなければ、ただもがく） */
  mode: 'dig' | 'call' | 'rest' | null;
  modeUntil: number;
  /** 外から掘ってくれた人がいたか */
  helped: boolean;
}

/** 閉じ込めの累計（外から数えるだけ） */
export interface CaveInStats {
  /** 崩れ方：部分的に塞いだ・ほぼ完全に塞いだ */
  partial: number;
  complete: number;
  /** 中にいて体に土砂がかぶさった人・かぶさらずに閉じ込められた人 */
  pinned: number;
  shutIn: number;
  /** 抜け出した人（自分だけで・外から掘ってもらって）、抜け出すまでの合計ティック、場所ごと消えて自由になった人 */
  escapedAlone: number;
  escapedHelped: number;
  escapeTicks: number;
  released: number;
  /** 閉じ込められたまま亡くなった人 */
  died: number;
  trappedTicks: number;
  /** 埋まる場面・閉じ込められたままの死を見た人（のべ）と、見た人がまわりにいなかった場面 */
  sawBurial: number;
  sawDeath: number;
  unseenScenes: number;
  /** 見た人のうち学習のサイクルに渡った数・抜け出した本人が学習に渡った数 */
  witnessLearned: number;
  survivorLearned: number;
  /** 見た・遭った人のその後：深い穴の近くにいた機会と、そのうち崩れる範囲に入っていた機会 */
  afterNear: number;
  afterInside: number;
  /** 深い穴を避けた歩み・避けると決めて掘る先を変えた回数 */
  avoidedSteps: number;
  avoidedDigs: number;
  /** 助けに向かった人・外から取り除いた土砂 */
  rescuers: number;
  rubbleByOthers: number;
  rubbleBySelf: number;
}

export const createCaveInStats = (): CaveInStats => ({
  partial: 0, complete: 0, pinned: 0, shutIn: 0, escapedAlone: 0, escapedHelped: 0, escapeTicks: 0, released: 0, died: 0, trappedTicks: 0,
  sawBurial: 0, sawDeath: 0, unseenScenes: 0, witnessLearned: 0, survivorLearned: 0, afterNear: 0, afterInside: 0,
  avoidedSteps: 0, avoidedDigs: 0, rescuers: 0, rubbleByOthers: 0, rubbleBySelf: 0,
});

/** 外から数える累計（検証・観察用） */
export interface SpaceStats {
  caveIns: CaveInStats;
  caves: CaveStats;
  events: Record<SpatialEventKind, number>;
  /** 危ない機会（霧の中の遠出・霧や風の中の声・荷を持った道中）と、しくじらずに済んだ数 */
  chances: Record<SpatialEventKind, number>;
  /** 出来事が学習のサイクルに渡った数 */
  toLearning: Record<SpatialEventKind, number>;
  astrayTicks: number;
  detours: number;
  waits: number;
  heldTongue: number;
  waymarksSet: number;
  waymarksLost: number;
  waysTaught: number;
  loadsBound: number;
  notesLeft: number;
  foodSpilled: number;
  foodFound: number;
  foodRotted: number;
  dugWork: number;
  cavesFormed: number;
  collapses: number;
  buried: number;
  /** 予兆：出た数・気づかれた数（種類ごと）、気づかれていた崩落、気づいていて埋まった人、避けた歩み、補強、掘るのをやめた決心 */
  omens: Record<OmenKind, number>;
  omensNoticed: Record<OmenKind, number>;
  collapsesNoticed: number;
  buriedNoticed: number;
  omensAvoided: number;
  shored: number;
  digsStopped: number;
  /** 地面：升を踏んだ数・踏み固まった道になった升・元の柔らかさに戻った升 */
  treads: number;
  groundHardened: number;
  groundSoftened: number;
  /** 通れない地形に当たった移動（延べ Tick）・障害物を伝い始めた回数 */
  blockedMoves: number;
  detoursBegun: number;
  /** 伝い歩きで同じ輪を回っていると気づいて抜けた回数・歩いている間に着いて荷を置いた回数（測定のみ） */
  loopsLeft: number;
  putsOnWay: number;
  placesBuilt: number;
  inscriptions: number;
  amberMined: number;
  amberCarried: number;
  /** 気候の標本（人間の足元。平均を出す） */
  samples: number;
  mistSum: number;
  windSum: number;
  indoorSamples: number;
}

export interface SpaceState {
  /** 場が進み始めたか（まだなら、世界の時計の値で代える） */
  running: boolean;
  field: CoarseField;
  /** 地形の高さ・見晴らし・海面（Terrain） */
  terrain: TerrainState;
  /** 植生の被覆（space/Vegetation） */
  vegetation: VegetationState;
  /** 場所に置かれた食料（space/FoodStores） */
  stores: FoodStoresState;
  places: PlacePacket[];
  waymarks: Waymark[];
  drops: DroppedGoods[];
  /** 霧の中でも見分けられる目印（道しるべ・建物・集落・残る記録。20ティックごとに集め直す） */
  landmarks: { x: number; y: number }[];
  /** いま予兆の出ている穴の、崩れる範囲 */
  warned: { placeId: number; round: number; x: number; y: number; r: number }[];
  /** 深い穴（閉じ込められることのある深さ）の、崩れる範囲 */
  deepHoles: { x: number; y: number; r: number }[];
  social: SocialPacket[];
  /** いま閉じ込められている人（その場で亡くなったことを、まわりの人が見る） */
  trapped: { id: number; placeId: number; x: number; y: number }[];
  /** 近隣の区画 → 危ないと知られた升（個体の判断に使う） */
  hazardsByHome: Record<number, number[]>;
  nextPlaceId: number;
  /** 見る対象の一覧と、見えた・見えなかったの累計（Sight） */
  sight: SightState;
  /** 視線を遮る建物と、遮られた数の累計（Occlusion） */
  occlusion: OcclusionState;
  stats: SpaceStats;
  /** 荷の重さの累計（space/Load。外から数えるだけ） */
  load: LoadStats;
  /** マテリアルの疲労の累計（space/Fatigue。外から数えるだけ） */
  fatigue: FatigueStats;
  /** 脅威の巣の累計（space/ThreatDens。外から数えるだけ） */
  dens: DenStats;
  /** 知覚できる変化の累計（space/Perception。外から数えるだけ） */
  perception: PerceptionStats;
}

const zeros = (): number[] => new Array<number>(COARSE_CELLS).fill(0);
const byEvent = (): Record<SpatialEventKind, number> => ({ astray: 0, unheard: 0, spill: 0, omen: 0, unseen: 0, misseen: 0, trapped: 0, cavein: 0, decay: 0, den: 0, beast_talk: 0 });
const byOmen = (): Record<OmenKind, number> => ({ crack: 0, rockfall: 0, rumble: 0 });

/** 地形の揺らぎ（シードから決まる。世界の乱数は使わない） */
export function spaceHash(a: number, b: number): number {
  let h = Math.imul((a | 0) ^ Math.imul(b | 0, 0x9e3779b1), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** この起伏（m）より小さい所は平らとみなす */
const FLAT_RELIEF_M = 5;

export function createSpaceState(seed: number): SpaceState {
  // 世界の地理（標高・海・川・バイオーム）をシードから作り、いまの世界の地理にする（models/Geography）
  useGeography(seed);
  // 窪み（0 尾根〜1 窪地）は、地理の標高から：まわり（隣の升まで、約1 km）の平均より低い所ほど窪地
  const mean = blockMean(COARSE_COLS, COARSE_ROWS);
  const regional: number[] = [];
  const hollow = mean.map((z, i) => {
    const c = i % COARSE_COLS;
    const r = Math.floor(i / COARSE_COLS);
    let sum = 0;
    let sq = 0;
    let n = 0;
    for (let rr = Math.max(0, r - 1); rr <= Math.min(COARSE_ROWS - 1, r + 1); rr++)
      for (let cc = Math.max(0, c - 1); cc <= Math.min(COARSE_COLS - 1, c + 1); cc++) {
        const v = mean[rr * COARSE_COLS + cc];
        sum += v;
        sq += v * v;
        n++;
      }
    const around = sum / n;
    regional.push(around);
    // まわりの高さのばらつきの2倍で、尾根・窪地の端になる（平らな所は中ほど）
    const spread = Math.sqrt(Math.max(0, sq / n - around * around));
    return Math.max(0, Math.min(1, 0.5 - (0.5 * (z - around)) / (2 * spread + FLAT_RELIEF_M)));
  });
  return {
    running: false,
    field: { mist: zeros(), windX: zeros(), windY: zeros(), heat: zeros(), damp: zeros(), hollow, trodden: new Array<number>(GROUND_COLS * GROUND_ROWS).fill(0), hard: new Array<number>(GROUND_COLS * GROUND_ROWS).fill(0), amber: zeros() },
    terrain: createTerrain(regional, COARSE_COLS, COARSE_ROWS, GROUND_COLS, GROUND_ROWS),
    vegetation: createVegetation(seed),
    stores: createFoodStores(),
    places: [],
    waymarks: [],
    drops: [],
    landmarks: [],
    warned: [],
    deepHoles: [],
    social: [],
    trapped: [],
    hazardsByHome: {},
    nextPlaceId: 1,
    sight: createSightState(),
    occlusion: createOcclusionState(),
    stats: {
      caveIns: createCaveInStats(),
      caves: createCaveStats(),
      events: byEvent(), chances: byEvent(), toLearning: byEvent(),
      astrayTicks: 0, detours: 0, waits: 0, heldTongue: 0, waymarksSet: 0, waymarksLost: 0, waysTaught: 0, loadsBound: 0, notesLeft: 0,
      foodSpilled: 0, foodFound: 0, foodRotted: 0, dugWork: 0, cavesFormed: 0, collapses: 0, buried: 0,
      omens: byOmen(), omensNoticed: byOmen(), collapsesNoticed: 0, buriedNoticed: 0, omensAvoided: 0, shored: 0, digsStopped: 0,
      treads: 0, groundHardened: 0, groundSoftened: 0, blockedMoves: 0, detoursBegun: 0, loopsLeft: 0, putsOnWay: 0, placesBuilt: 0, inscriptions: 0,
      amberMined: 0, amberCarried: 0, samples: 0, mistSum: 0, windSum: 0, indoorSamples: 0,
    },
    load: createLoadStats(),
    fatigue: createFatigueStats(),
    dens: createDenStats(),
    perception: createPerceptionStats(),
  };
}

/** 個体が空間から受けているもの */
export interface AgentSpatial {
  /** 足元の気候が入っているか（生まれたばかりならまだ） */
  sensed: boolean;
  /** 足元の気候（毎ティック senseSpace が入れる） */
  mist: number;
  wind: number;
  windX: number;
  windY: number;
  heat: number;
  cell: number;
  placeId: number | null;
  /** 洞窟・掘った穴の中にいるか（植生がなく、空の見えない所） */
  underground: boolean;
  /** 脅威を最後に知覚した拍（奇襲かどうかを分ける。なければ −1） */
  threatSeen: number;
  /** 方角の見失い（1で迷う）と、迷っている期限・ずれた向き */
  stray: number;
  astrayUntil: number;
  astrayTurn: number;
  /** 霧の中の遠出の途中か（無事に終われば「迷わなかった」機会になる） */
  inMistTrip: boolean;
  /** 荷の煽られ（1で落とす） */
  jostle: number;
  /** 続けて届かなかった声の数 */
  unheardRun: number;
  /** 危ない機会のうち失敗した割合をならした値（学習の前後比較に使う） */
  strayLevel: number;
  unheardLevel: number;
  spillLevel: number;
  omenLevel: number;
  unseenLevel: number;
  misseenLevel: number;
  trappedLevel: number;
  caveinLevel: number;
  /** 持ち物・住まいの傷みの兆しに出くわした割合（space/Fatigue） */
  decayLevel: number;
  /** 知っている巣の縄張りで襲われた割合（space/ThreatDens） */
  denLevel: number;
  /** 脅威との意思疎通をしくじった割合・覚えた獣の言葉（0〜1。BeastTalk） */
  talkLevel: number;
  beastTongue: number;
  /** 対策「通じない相手を避ける」の期限・頼っている通訳とその期限・最後に意思疎通を試みたティック */
  avoidBeastUntil: number;
  interpreterId: number | null;
  interpreterUntil: number;
  talkTick: number;
  /** 対策の効いている期限 */
  waitClearUntil: number;
  /** 霧や風が収まるまで話すのも控える期限（見えなかったために待つ人は、出かけないだけで話はする） */
  hushUntil: number;
  bindUntil: number;
  lightUntil: number;
  speakCloseUntil: number;
  noteUntil: number;
  avoidOmenUntil: number;
  stopDigUntil: number;
  avoidCaveUntil: number;
  lookTwiceUntil: number;
  /** 対策「大事に使う」の期限（使って溜まる疲労が減る） */
  spareUntil: number;
  /** 対策「巣の縄張りを避ける」・「巣を潰しに行く」の期限 */
  avoidDenUntil: number;
  raidUntil: number;
  /** 気づいた巣（場所 id → 住み着いたティック） */
  dens: Map<number, number>;
  /** 見て覚えているもの（器なので数に上限がある）・続けて見えなかった／見誤った数・見えた集まりに加わった最後のティック */
  seen: Map<number, SeenThing>;
  /** 見回りで着いて確かめた場所（見えたものの鍵 → ティック。Patrol。覚えている場所の分だけ） */
  patrolled: Map<number, number>;
  unseenRun: number;
  misseenRun: number;
  joinedTick: number;
  /** 崩れた穴の中に閉じ込められている（いなければ null）・助けに掘りに行く穴 */
  trapped: Trapped | null;
  rescue: { placeId: number; until: number } | null;
  /** 助けを求める声の聞こえた場所へ駆けつけている（engine/VoiceRush。向かっていない人はキー自体を持たない） */
  answering?: { callerId: number; x: number; y: number; until: number };
  /** 人が埋まるのを見た・自分が埋まった最後のティック（なければ −1） */
  caveinTick: number;
  /** 気づいた予兆（場所 id → 何巡目×4＋段） */
  omens: Map<number, number>;
  /** 前のティックの位置（通った地面を踏み固める） */
  lastX: number;
  lastY: number;
  /** 歩いて覚えた升 → 通った回数 */
  known: Map<number, number>;
  /** 空間の出来事の記憶（器なので数に上限がある） */
  memories: { kind: SpatialEventKind; cell: number; x: number; y: number; tick: number }[];
  /** 人から聞いた「迷った所」（升 → 話した人の id → 聞いたティック。space/WayTelling。2026-12-20 脅威・空間の塊） */
  heardHazards: Map<number, Map<number, number>>;
  /** 掘り出して、まだ住まいへ持ち帰っていない潮珀と、掘った所 */
  amber: number;
  amberX: number;
  amberY: number;
  /** 重い荷を運んだ先の覚え（同じ先への重い道のりの数。space/Load） */
  heavy: { x: number; y: number; n: number } | null;
  /** 知覚している段（霧・風・熱・植生〔今いる升 green と近くの升 greenNear〕、−1 はまだ）・潮の向き（1 満ち／−1 引き／0 水辺にいない）・最後に見た海面・月（1 明るい／−1 闇／0） */
  perceived: { mist: number; wind: number; heat: number; tide: number; seaSeen: number; moon: number; green: number; greenNear: number };
  /** 気づいた変化（新しい順に上限まで。space/Perception） */
  signs: { kind: PerceivedSign; tick: number }[];
}

export function createAgentSpatial(): AgentSpatial {
  return {
    sensed: false, mist: 0, wind: 0, windX: 0, windY: 0, heat: 0, cell: 0, placeId: null, underground: false, threatSeen: -9999,
    stray: 0, astrayUntil: -1, astrayTurn: 0, inMistTrip: false, jostle: 0, unheardRun: 0,
    strayLevel: 0, unheardLevel: 0, spillLevel: 0, omenLevel: 0, unseenLevel: 0, misseenLevel: 0, trappedLevel: 0, caveinLevel: 0, decayLevel: 0, denLevel: 0, talkLevel: 0, beastTongue: 0, avoidBeastUntil: -1, interpreterId: null, interpreterUntil: -1, talkTick: -9999,
    waitClearUntil: -1, hushUntil: -1, bindUntil: -1, lightUntil: -1, speakCloseUntil: -1, noteUntil: -1, avoidOmenUntil: -1, stopDigUntil: -1, avoidCaveUntil: -1, lookTwiceUntil: -1, spareUntil: -1, avoidDenUntil: -1, raidUntil: -1, dens: new Map(),
    seen: new Map(), patrolled: new Map(), unseenRun: 0, misseenRun: 0, joinedTick: -9999,
    trapped: null, rescue: null, caveinTick: -1,
    omens: new Map(), lastX: 0, lastY: 0,
    known: new Map(), memories: [], heardHazards: new Map(), amber: 0, amberX: 0, amberY: 0, heavy: null,
    perceived: { mist: -1, wind: -1, heat: -1, tide: 0, seaSeen: 0, moon: 0, green: -1, greenNear: -1 }, signs: [],
  };
}
