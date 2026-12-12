/**
 * 空間の状態の型（docs/spatial-social-coupling-spec-2026-12-12.md。DATA_FLOW.md 7章）
 *
 * 世界の側に置くのは、粗い層の場・場所（中区画）・道しるべ・落ちている荷・社会の区画だけ。
 * 空間から受けた出来事の記憶と、危ない機会での失敗の割合は個体が持つ（AgentSpatial）。
 */

import type { FoodItemId } from '../data/foodItems';
import { createSightState, type SeenThing, type SightState } from './SightTypes';

/** 粗い層の升（横16×縦24。約380×250m） */
export const COARSE_COLS = 16;
export const COARSE_ROWS = 24;
export const COARSE_CELLS = COARSE_COLS * COARSE_ROWS;

export function coarseIndex(x: number, y: number): number {
  const c = Math.max(0, Math.min(COARSE_COLS - 1, Math.floor(x * COARSE_COLS)));
  const r = Math.max(0, Math.min(COARSE_ROWS - 1, Math.floor(y * COARSE_ROWS)));
  return r * COARSE_COLS + c;
}

/** 踏み固めを覚える地面の升（粗い層の3倍の細かさ。約127×85m） */
export const GROUND_COLS = COARSE_COLS * 3;
export const GROUND_ROWS = COARSE_ROWS * 3;

export function groundIndex(x: number, y: number): number {
  const c = Math.max(0, Math.min(GROUND_COLS - 1, Math.floor(x * GROUND_COLS)));
  const r = Math.max(0, Math.min(GROUND_ROWS - 1, Math.floor(y * GROUND_ROWS)));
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
  /** 窪み（0 尾根〜1 窪地。霧が溜まり風が弱い）。地形はシードで決まり、掘られると深まる */
  hollow: number[];
  /** 地面の升ごとの、踏み固められた度合い（0〜1。通るたびに上がり、通らなければ戻る。Ground） */
  trodden: number[];
  /** 踏み固まった道になっている升（1）。外から数えるための印 */
  hard: number[];
  /** 升にある潮珀の量（掘れば減り、持ち帰れば増える。まだ何にも効かない） */
  amber: number[];
}

export type PlaceKind = 'building' | 'settlement' | 'pit' | 'cave' | 'ruin';
export type PlaceEventKind = 'dug' | 'built' | 'founded' | 'inscribed' | 'dropped' | 'collapsed' | 'abandoned' | 'omen' | 'shored';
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
  /** 住み着いたもの（後の段階：洞窟・遺構の巣） */
  nest: null;
}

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
}

export type SpatialEventKind = 'astray' | 'unheard' | 'spill' | 'omen' | 'unseen' | 'misseen';
export const SPATIAL_EVENT_KINDS: readonly SpatialEventKind[] = ['astray', 'unheard', 'spill', 'omen', 'unseen', 'misseen'];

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
}

/** 外から数える累計（検証・観察用） */
export interface SpaceStats {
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
  places: PlacePacket[];
  waymarks: Waymark[];
  drops: DroppedGoods[];
  /** 霧の中でも見分けられる目印（道しるべ・建物・集落・残る記録。20ティックごとに集め直す） */
  landmarks: { x: number; y: number }[];
  /** いま予兆の出ている穴の、崩れる範囲 */
  warned: { placeId: number; round: number; x: number; y: number; r: number }[];
  social: SocialPacket[];
  /** 近隣の区画 → 危ないと知られた升（個体の判断に使う） */
  hazardsByHome: Record<number, number[]>;
  nextPlaceId: number;
  /** 見る対象の一覧と、見えた・見えなかったの累計（Sight） */
  sight: SightState;
  stats: SpaceStats;
}

const zeros = (): number[] => new Array<number>(COARSE_CELLS).fill(0);
const byEvent = (): Record<SpatialEventKind, number> => ({ astray: 0, unheard: 0, spill: 0, omen: 0, unseen: 0, misseen: 0 });
const byOmen = (): Record<OmenKind, number> => ({ crack: 0, rockfall: 0, rumble: 0 });

/** 地形の揺らぎ（シードから決まる。世界の乱数は使わない） */
export function spaceHash(a: number, b: number): number {
  let h = Math.imul((a | 0) ^ Math.imul(b | 0, 0x9e3779b1), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function createSpaceState(seed: number): SpaceState {
  const rough = Array.from({ length: COARSE_CELLS }, (_, i) => spaceHash(seed ^ 0x51ac, i));
  // 隣の升とならして、尾根と窪地が続く地形にする
  const hollow = rough.map((v, i) => {
    const c = i % COARSE_COLS;
    const r = Math.floor(i / COARSE_COLS);
    let sum = v * 2;
    let n = 2;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const cc = c + dc;
      const rr = r + dr;
      if (cc < 0 || rr < 0 || cc >= COARSE_COLS || rr >= COARSE_ROWS) continue;
      sum += rough[rr * COARSE_COLS + cc];
      n++;
    }
    return Math.max(0, Math.min(1, 0.5 + (sum / n - 0.5) * 1.8));
  });
  return {
    running: false,
    field: { mist: zeros(), windX: zeros(), windY: zeros(), heat: zeros(), hollow, trodden: new Array<number>(GROUND_COLS * GROUND_ROWS).fill(0), hard: new Array<number>(GROUND_COLS * GROUND_ROWS).fill(0), amber: zeros() },
    places: [],
    waymarks: [],
    drops: [],
    landmarks: [],
    warned: [],
    social: [],
    hazardsByHome: {},
    nextPlaceId: 1,
    sight: createSightState(),
    stats: {
      events: byEvent(), chances: byEvent(), toLearning: byEvent(),
      astrayTicks: 0, detours: 0, waits: 0, heldTongue: 0, waymarksSet: 0, waymarksLost: 0, waysTaught: 0, loadsBound: 0, notesLeft: 0,
      foodSpilled: 0, foodFound: 0, foodRotted: 0, dugWork: 0, cavesFormed: 0, collapses: 0, buried: 0,
      omens: byOmen(), omensNoticed: byOmen(), collapsesNoticed: 0, buriedNoticed: 0, omensAvoided: 0, shored: 0, digsStopped: 0,
      treads: 0, groundHardened: 0, groundSoftened: 0, placesBuilt: 0, inscriptions: 0,
      amberMined: 0, amberCarried: 0, samples: 0, mistSum: 0, windSum: 0, indoorSamples: 0,
    },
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
  lookTwiceUntil: number;
  /** 見て覚えているもの（器なので数に上限がある）・続けて見えなかった／見誤った数・見えた集まりに加わった最後のティック */
  seen: Map<number, SeenThing>;
  unseenRun: number;
  misseenRun: number;
  joinedTick: number;
  /** 気づいた予兆（場所 id → 何巡目×4＋段） */
  omens: Map<number, number>;
  /** 前のティックの位置（通った地面を踏み固める） */
  lastX: number;
  lastY: number;
  /** 歩いて覚えた升 → 通った回数 */
  known: Map<number, number>;
  /** 空間の出来事の記憶（器なので数に上限がある） */
  memories: { kind: SpatialEventKind; cell: number; x: number; y: number; tick: number }[];
  /** 掘り出して、まだ住まいへ持ち帰っていない潮珀 */
  amber: number;
}

export function createAgentSpatial(): AgentSpatial {
  return {
    sensed: false, mist: 0, wind: 0, windX: 0, windY: 0, heat: 0, cell: 0, placeId: null,
    stray: 0, astrayUntil: -1, astrayTurn: 0, inMistTrip: false, jostle: 0, unheardRun: 0,
    strayLevel: 0, unheardLevel: 0, spillLevel: 0, omenLevel: 0, unseenLevel: 0, misseenLevel: 0,
    waitClearUntil: -1, hushUntil: -1, bindUntil: -1, lightUntil: -1, speakCloseUntil: -1, noteUntil: -1, avoidOmenUntil: -1, stopDigUntil: -1, lookTwiceUntil: -1,
    seen: new Map(), unseenRun: 0, misseenRun: 0, joinedTick: -9999,
    omens: new Map(), lastX: 0, lastY: 0,
    known: new Map(), memories: [], amber: 0,
  };
}
