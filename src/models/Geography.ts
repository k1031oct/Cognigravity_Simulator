/**
 * 地理（2026-12-22 ユーザー指示：バイオームの整列をやめ、自然な地理にする。2026-12-24 地理の再構築：約61 km四方）
 *
 * 地形は標高で持つ。標高は、隆起と川の浸食のつり合いで作った骨組み（models/geo/Macro）に、細かい起伏・川の谷・波の浸食・
 * 堆積・湖（models/geo）を順に重ねた決定論的な場で、世界の生成時にシードから作る（Tick ごとの乱数・実行時の乱数は使わない。同じシードでは同じ地図）。
 *  - 海：標高が平均の海水面（0m）を下回る場所。うねりで海岸線に湾が複数できる
 *  - 川：骨組みの浸食でできた水の道を、生成時に地図へ刻む（谷として標高を下げる）。
 *    水の流れは空間の側の現象で、人物の判断には混ぜない
 *  - 地形の段（terrainLevelAt）：標高を、北ほど高い基本勾配の上の位置（0 山頂〜1 外洋）に直した値。
 *    以前 y で書かれていた場所の条件（「霧の線より上」「海の食料帯より深い」など）は、この段で読む
 *  - バイオーム（帯域）と要素（内海・密林・岩壁など。data/landforms）：升ごとの性質（models/geo/PlaceTraits）から引く。
 *    正本は classifyBiome の1つだけで、bandAt・elementAt・landformAt はその結果を升から読む。y だけで決める経路は置かない。
 *    要素は地形の側の分類で、民の振る舞いには結び付けていない（民・生き物・流体が読むのは帯域）
 *  - 自然洞窟（caves）：石灰岩体の中の鍾乳洞、波の届く岩壁の付け根の海食洞、珊瑚の石灰岩体の中と深海の岩壁の海中洞窟
 *
 * 座標は 0〜WORLD_SPAN（1単位＝6,100 m）。升は1単位あたり GEO_PER_X × GEO_PER_Y（地面の升の4倍の細かさ。約32×21m）。
 */

import { BANDS, BAND_DEFINITIONS, type BandId } from '../data/biomes';
import { ELEMENTS, LANDFORMS, LANDFORM_RULES, TIDE_M, VALLEYS, type ElementId, type LandformId } from '../data/landforms';
import { WORLD_SCALE, WORLD_SPAN } from '../data/worldScale';
import { CELLS, GEO_COLS, GEO_ROWS, GEO_PER_X, GEO_PER_Y, NEIGHBORS, cellX, cellY, distanceFrom, geoIndex, levelOfHeight, markWhere, nearestFrom, neighbor, smoothRead, smoothstep } from './geo/GeoGrid';
import { buildMacro } from './geo/Macro';
import { macroRead, raiseTiedIsle, roughen, smoothSurface } from './geo/Detail';
import { rankHomelands, type HomelandSite } from './geo/Homeland';
import { buildTombolo, erodeCoast, seaOf, settleMud } from './geo/CoastProcess';
import { carveValleys, depositPlain, drawRivers, dropDams, fillLakes, leaveOxbows, type DammedLake, type RiverPath } from './geo/RiverProcess';
import { caveSites, coralBody, deepWalls, limestoneBody, measureTraits, type CaveKind, type CaveSite, type PlaceTraits, type TraitFields } from './geo/PlaceTraits';

export { GEO_COLS, GEO_ROWS, GEO_PER_X, GEO_PER_Y, geoIndex, levelOfHeight };
export type { RiverPath, CaveSite, CaveKind, PlaceTraits };

/** 水への近さでバイオームが変わる距離（m） */
const SHORE_REACH_M = 200;
const RIVER_REACH_M = 45;
/** 川べりが潮汐の坩堝（河口の汽水）になる段（これより下流の平野の川べり） */
const ESTUARY_LEVEL = 0.42;

export interface Geography extends TraitFields {
  seed: number;
  /** 大域の標高（m。基本勾配＋うねり＋隆起した尾根＋波と川の浸食・堆積。湖では水面。尾根と窪地の細かい起伏は地面の高さ TerrainTypes で足す） */
  elevation: Float32Array;
  /** 地形の段（0 山頂〜1 外洋。標高を基本勾配の上の位置に直した値） */
  level: Float32Array;
  /** 海（標高が平均の海水面を下回る）＝1 */
  sea: Uint8Array;
  /** 川の流れる升＝1 と、流量（流域 10 km² を 1 とする） */
  river: Uint8Array;
  flow: Float32Array;
  /** 湖の深さ（m。湖でなければ 0） */
  lakeDepth: Float32Array;
  /** 海・川までの距離（m） */
  seaDistM: Float32Array;
  riverDistM: Float32Array;
  /** 岩の硬さ（0〜1）・石灰岩体＝1・沖積地の度合い（0〜1） */
  rock: Float32Array;
  limestone: Uint8Array;
  /** 珊瑚の石灰岩体＝1・深海の岩壁＝1（洞窟のできる所。帯域・要素の判定は読まない） */
  coralRock: Uint8Array;
  deepWall: Uint8Array;
  alluvium: Float32Array;
  /** 升ごとのバイオーム・要素（ELEMENTS の番号）・大きな地形（LANDFORMS の番号）。3つとも classifyBiome の結果 */
  band: Uint8Array;
  element: Uint8Array;
  landform: Uint8Array;
  rivers: RiverPath[];
  /** 堰止湖・三日月湖・自然洞窟・隆起した尾根と島 */
  dammedLakes: DammedLake[];
  oxbows: number[][];
  caves: CaveSite[];
  uplift: { peninsulaTip: { x: number; y: number }; islands: { x: number; y: number; crestM: number }[]; tied: { x: number; y: number; crestM: number } | null };
  /** 大結晶の置き場（始まりの土地の中で標高が最小の升。locateDeepest） */
  crystal: DeepestPoint;
  /** 始まりの土地（1単位四方）の北西の角 */
  homeland: { x: number; y: number };
  /** 始まりの土地の候補（点の高い順。Homeland） */
  homelands: HomelandSite[];
  /** 世界全体で標高が最小の点（大結晶の置き場の候補として残す。置き場には使っていない） */
  worldDeepest: DeepestPoint;
}

/** 標高が最小の場所（大結晶の置き場） */
export interface DeepestPoint {
  /** 升の番号と、その升の中心 */
  cell: number;
  x: number;
  y: number;
  /** その升の標高（m。地図全体の最小値） */
  elevationM: number;
  /** 最小の標高を持つ升の数（基本勾配の深い端で標高が平らになるため、複数ありうる） */
  tiedCells: number;
  /** 選んだ升から、最小より高い升までの距離（m） */
  shallowerDistM: number;
}

/* ─────────────── バイオームと要素の正本 ─────────────── */

/** 段がどの帯域の段の範囲にあるか（水への近さを足す前） */
function bandOfLevel(level: number): BandId {
  for (const b of BANDS) if (level < BAND_DEFINITIONS[b].level[1]) return b;
  return 6;
}

export interface PlaceClass {
  band: BandId;
  element: ElementId;
  landform: LandformId;
}

/**
 * バイオームと要素の正本：場所の性質（標高・水への近さ・波の弱さ・湿り気・岩盤の露出など）から、帯域・要素・大きな地形を引く。
 * 場所の分類の決定はこの関数だけ（値は data/landforms の LANDFORM_RULES）。
 *
 * 帯域（band。民・生き物・流体が読む。決め方は 2026-12-22 の地理の作り替えのまま）：
 *  - 海の升は、段の深さで珊瑚棚（5）か深淵海溝（6）
 *  - 陸の升は段の範囲で決め、水に近い所を変える：
 *    海岸から SHORE_REACH_M 以内の平野（3）は潮汐の坩堝（4）、
 *    川べり（RIVER_REACH_M 以内）は、結晶峰（1）なら渓谷（2）、下流の平野（段 ESTUARY_LEVEL 以上の 3）なら汽水の潮汐の坩堝（4）
 * 要素（element）：上から順に、条件に合った最初のもの。
 * 大きな地形（landform）：海は囲まれ方、陸はつながり方と突き出し方。
 */
export function classifyBiome(p: PlaceTraits): PlaceClass {
  const R = LANDFORM_RULES;
  const b = bandOfLevel(p.level);
  // 外海のうねりが届かず、まとまった広さのある水に面している（海の升ならその水そのもの）
  const calm = p.swell <= R.calmSwell && p.calmAreaKm2 >= R.calmAreaKm2;
  if (p.sea) {
    const shallow = p.elevationM >= -TIDE_M;
    let element: ElementId = calm ? 'inner_sea' : 'outer_sea';
    if (shallow && !calm && p.bareRock >= R.bareRock) element = 'rock_shoal';
    else if (shallow && p.swell <= R.bayMudSwell) element = 'tidal_flat';
    return { band: b >= 6 ? 6 : 5, element, landform: calm ? 'enclosed_water' : 'open_water' };
  }
  let band: BandId = b >= 5 ? 5 : b;
  if (band === 3 && p.seaDistM <= SHORE_REACH_M) band = 4;
  if (p.riverDistM <= RIVER_REACH_M) {
    if (band === 1) band = 2;
    else if (band === 3 && p.level >= ESTUARY_LEVEL) band = 4;
  }
  const landform: LandformId = p.landUnit === 1 ? 'island' : p.landUnit === 2 ? 'tied_island' : p.seaAround >= R.peninsulaSeaAround ? 'peninsula' : 'mainland';
  let element: ElementId;
  const lowland = p.elevationM < R.lowlandM;
  if (p.lakeDepthM > 0) element = 'lake';
  else if (p.river) element = 'river';
  else if (p.slope >= R.cliffGrade && p.bareRock >= R.bareRock) element = 'cliff';
  // 干潟の陸側の縁（満潮に浸かる高さ）と、自然堤防の外の低い沖積地
  else if (calm && p.elevationM <= TIDE_M && p.seaDistM <= SHORE_REACH_M) element = 'marsh';
  else if (lowland && calm && p.wetness >= R.jungleWetness) element = 'jungle';
  else if (p.alluvium >= 0.5 && p.handM <= R.marshHandM) element = 'marsh';
  else if (p.alluvium >= 0.5) element = 'plain';
  else if (b === 1) element = 'mountain';
  else if (b === 2) element = 'forest';
  else element = 'grassland';
  return { band, element, landform };
}

/* ─────────────── 生成 ─────────────── */

/** 升の性質を、正本が読む形に集める */
export function traitsAt(g: Omit<Geography, 'band' | 'element' | 'landform' | 'caves' | 'crystal' | 'homeland' | 'homelands' | 'worldDeepest'>, i: number): PlaceTraits {
  return {
    level: g.level[i], elevationM: g.elevation[i], sea: g.sea[i] === 1, river: g.river[i] === 1, lakeDepthM: g.lakeDepth[i],
    seaDistM: g.seaDistM[i], riverDistM: g.riverDistM[i], swell: g.swell[i], calmAreaKm2: g.calmAreaKm2[i], slope: g.slope[i], bareRock: g.bareRock[i],
    alluvium: g.alluvium[i], handM: g.handM[i], wetness: g.wetness[i], seaAround: g.seaAround[i], landUnit: g.landUnit[i] as 0 | 1 | 2,
  };
}

/** 岩の硬さ（0〜1）：標高 60〜150 m から上の古い地層と、隆起の速い所（海岸に山が迫る所・半島・島）は固い */
const ROCK_UPLIFT: readonly [number, number] = [22, 50];

/**
 * 地理をつくる。成り立ちの順：
 * 隆起と川の浸食のつり合いで大きな山・谷・流域と海底（Macro） → 細かい起伏 → 川の道筋と谷・峡谷 → 波が岩の岸を削る
 * → 下流に沖積地 → 谷を塞ぐ土砂と、窪地にたまる水（湖） → 三日月湖 → 静かな海に泥・島の陰に砂州 → 升ごとの性質 → 分類（classifyBiome） → 洞窟
 * → 始まりの土地（Homeland）と大結晶の置き場
 */
export function generateGeography(seed: number): Geography {
  const macro = buildMacro(seed);
  const elevation = smoothSurface(seed, macro);
  const rockAt = (x: number, y: number): number =>
    Math.max(0.9 * smoothstep(60, 150, macroRead(macro.z, x, y)), smoothstep(ROCK_UPLIFT[0], ROCK_UPLIFT[1], macroRead(macro.uplift, x, y)));
  const map = drawRivers(seed, macro, rockAt);
  const { river, flow, rivers } = map;
  const near = nearestFrom(river);
  roughen(seed, elevation, macro, near.dist);
  const rock = new Float32Array(CELLS);
  for (let i = 0; i < CELLS; i++) rock[i] = rockAt(cellX(i), cellY(i));
  carveValleys(elevation, map, near);
  const tied = raiseTiedIsle(seed, elevation, rock, macro.peninsulaTip);
  const uplift = { peninsulaTip: macro.peninsulaTip, islands: macro.islands, tied };
  erodeCoast(elevation, rock);

  const alluvium = depositPlain(seed, elevation, rock, map, near);
  const lakeDepth = new Float32Array(CELLS);
  const dams = dropDams(seed, elevation, map);
  const pools = fillLakes(elevation, lakeDepth, dams);
  const dammedLakes: DammedLake[] = [];
  const poolCells = new Map<number, number[]>();
  for (let i = 0; i < CELLS; i++) {
    if (lakeDepth[i] <= 0) continue;
    river[i] = 0;
    alluvium[i] = 0;
    const list = poolCells.get(pools.label[i]);
    if (list) list.push(i);
    else poolCells.set(pools.label[i], [i]);
  }
  for (const d of dams) {
    for (const i of d.dam) rock[i] = Math.min(rock[i], 0.2);
    const touch = new Set<number>();
    for (const i of d.dam) for (const [dc, dr] of NEIGHBORS) {
      const j = neighbor(i, dc, dr);
      if (j >= 0 && lakeDepth[j] > 0) touch.add(pools.label[j]);
    }
    for (const l of touch) {
      const cells = poolCells.get(l) ?? [];
      if (cells.length > 0) dammedLakes.push({ cells, dam: d.dam, damM: d.damM, surfaceM: elevation[cells[0]] });
    }
  }
  const oxbows = leaveOxbows(seed, elevation, alluvium, map, near.dist, lakeDepth);

  settleMud(elevation);
  const sand = buildTombolo(elevation, tied);
  for (let i = 0; i < CELLS; i++) if (sand[i]) rock[i] = 0;

  const sea = seaOf(elevation);
  const level = elevation.map(levelOfHeight);
  // 海に入った後の川の升は川として数えない（川は陸の上の流れ）
  for (let i = 0; i < CELLS; i++) if (sea[i]) river[i] = 0;
  const seaDistM = distanceFrom(sea);
  // 湖は川の続きなので、川べりの距離に数える
  const flowing = river.slice();
  for (let i = 0; i < CELLS; i++) if (lakeDepth[i] > 0) flowing[i] = 1;
  const riverDistM = distanceFrom(flowing);
  const traits = measureTraits({ elevation, sea, river, flow, rock, sand });
  const limestone = limestoneBody(seed, elevation);
  // 川の口：海へ注ぐ川が最初に海に入る升
  const mouths = rivers.filter((r) => r.toSea).map((r) => ({ cell: r.cells.find((i) => sea[i]) ?? r.cells[r.cells.length - 1], flow: r.areaKm2 / VALLEYS.flowKm2 }));
  const coralRock = coralBody({ elevation, sea, rock, swell: traits.swell, mouths });
  const deepWall = deepWalls({ elevation, sea, slope: traits.slope });
  const base = { seed, elevation, level, sea, river, flow, lakeDepth, seaDistM, riverDistM, rock, limestone, coralRock, deepWall, alluvium, ...traits, rivers, dammedLakes, oxbows, uplift };

  const CLIFF = ELEMENTS.indexOf('cliff');
  const band = new Uint8Array(CELLS);
  const element = new Uint8Array(CELLS);
  const landform = new Uint8Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    const k = classifyBiome(traitsAt(base, i));
    band[i] = k.band;
    element[i] = ELEMENTS.indexOf(k.element);
    landform[i] = LANDFORMS.indexOf(k.landform);
  }
  const cliff = markWhere((i) => element[i] === CLIFF);
  const caves = caveSites(seed, { elevation, sea, river, lakeDepth, limestone, cliff, coralRock, deepWall, slope: traits.slope, seaDistM, riverDistM, swell: traits.swell });
  const homelands = rankHomelands({ level, elevation, sea, river, lakeDepth, band, caves });
  const home = homelands[0];
  return { ...base, band, element, landform, caves, homeland: { x: home.x, y: home.y }, homelands, crystal: locateDeepest(elevation, home), worldDeepest: locateDeepest(elevation, null) };
}

/**
 * 標高が最小の点（大結晶の置き場。2026-12-22 ユーザー判断）。地形だけから決まる（乱数は使わない）。
 * 基本勾配の深い端（段 1 で標高 −600 m）では最小の標高の升が平らに並ぶので、その中から
 * 「最小より高い升から最も遠い升」（最も深い窪みの奥）を選ぶ。それも並べば升の番号の小さい方
 */
export function locateDeepest(elevation: Float32Array, home: { x: number; y: number } | null): DeepestPoint {
  // 始まりの土地の内だけを見る（null なら世界全体）
  const c0 = home ? Math.round(home.x * GEO_PER_X) : 0;
  const r0 = home ? Math.round(home.y * GEO_PER_Y) : 0;
  const c1 = home ? c0 + GEO_PER_X : GEO_COLS;
  const r1 = home ? r0 + GEO_PER_Y : GEO_ROWS;
  const within: number[] = [];
  let min = Infinity;
  for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) if (elevation[r * GEO_COLS + c] < min) min = elevation[r * GEO_COLS + c];
  const shallower = new Uint8Array(CELLS);
  let tiedCells = 0;
  for (let r = r0; r < r1; r++)
    for (let c = c0; c < c1; c++) {
      const i = r * GEO_COLS + c;
      if (elevation[i] === min) {
        tiedCells++;
        within.push(i);
      }
    }
  for (let i = 0; i < CELLS; i++) if (elevation[i] > min) shallower[i] = 1;
  const d = distanceFrom(shallower);
  let best = -1;
  for (const i of within) if (best < 0 || d[i] > d[best]) best = i;
  return {
    cell: best,
    x: ((best % GEO_COLS) + 0.5) / GEO_PER_X,
    y: (Math.floor(best / GEO_COLS) + 0.5) / GEO_PER_Y,
    elevationM: min,
    tiedCells,
    shallowerDistM: d[best],
  };
}

/* ─────────────── いまの世界の地理 ─────────────── */

const cache = new Map<number, Geography>();
let active: Geography | null = null;

/** シードの地理（同じシードでは同じ地図。作った物は覚えておく） */
export function geographyFor(seed: number): Geography {
  let g = cache.get(seed);
  if (!g) {
    g = generateGeography(seed);
    cache.set(seed, g);
    if (cache.size > 2) cache.delete(cache.keys().next().value as number);
  }
  return g;
}

/** いま進めている世界の地理にする（世界の生成時と、各ティックの始め） */
export function useGeography(seed: number): Geography {
  if (!active || active.seed !== seed) active = geographyFor(seed);
  return active;
}

export function activeGeography(): Geography {
  if (!active) throw new Error('Geography: 世界の地理がまだ作られていない（useGeography を先に呼ぶ）');
  return active;
}

/** 大結晶の置き場（いまの世界の標高が最小の点） */
export function deepestPoint(): DeepestPoint {
  return activeGeography().crystal;
}

/** 場所の帯域（バイオームの正本 classifyBiome の結果を升から読む） */
export function bandAt(x: number, y: number): BandId {
  return activeGeography().band[geoIndex(x, y)] as BandId;
}

/** 場所の要素・大きな地形（正本 classifyBiome の結果を升から読む。民の振る舞いには結び付けていない） */
export const elementAt = (x: number, y: number): ElementId => ELEMENTS[activeGeography().element[geoIndex(x, y)]];
export const landformAt = (x: number, y: number): LandformId => LANDFORMS[activeGeography().landform[geoIndex(x, y)]];

/** 場所の地形の段（0 山頂〜1 外洋。標高から） */
export function terrainLevelAt(x: number, y: number): number {
  return smoothRead(activeGeography().level, x, y);
}

/** 場所の大域の標高（m） */
export function elevationAt(x: number, y: number): number {
  return smoothRead(activeGeography().elevation, x, y);
}

export const isSeaAt = (x: number, y: number): boolean => activeGeography().sea[geoIndex(x, y)] === 1;
export const isRiverAt = (x: number, y: number): boolean => activeGeography().river[geoIndex(x, y)] === 1;
export const seaDistanceAt = (x: number, y: number): number => activeGeography().seaDistM[geoIndex(x, y)];
export const riverDistanceAt = (x: number, y: number): number => activeGeography().riverDistM[geoIndex(x, y)];

/** 帯域の重なりを見る幅（m。境目の前後では隣の帯域と分け合う＝エコトーン） */
const ECOTONE_M = 180;

/** 場所での帯域ごとの重み（合計1）。正本の帯域を、まわり（ECOTONE_M）の升と分け合う */
export function bandWeights(x: number, y: number): Partial<Record<BandId, number>> {
  const dx = ECOTONE_M / WORLD_SCALE.sizeM;
  const pts: [number, number, number][] = [[x, y, 4], [x + dx, y, 1], [x - dx, y, 1], [x, y + dx, 1], [x, y - dx, 1]];
  const out: Partial<Record<BandId, number>> = {};
  for (const [px, py, w] of pts) {
    const b = bandAt(Math.min(WORLD_SPAN, Math.max(0, px)), Math.min(WORLD_SPAN, Math.max(0, py)));
    out[b] = (out[b] ?? 0) + w / 8;
  }
  return out;
}

/* ─────────────── 始まりの土地（故郷） ─────────────── */

/** 始まりの土地の北西の角（座標の単位）。広さは1単位四方（以前の世界1つ分、約37km²）。創世と湧きの場所はすべてこの内 */
export const homeland = (): { x: number; y: number } => activeGeography().homeland;
/** 始まりの土地の中での横の位置 u（0〜1。以前の世界の x）→ 世界の x */
export const homelandX = (u: number): number => homeland().x + u;

/** 始まりの土地の中か */
export const inHomeland = (p: { x: number; y: number }): boolean => {
  const h = homeland();
  return p.x >= h.x && p.x < h.x + 1 && p.y >= h.y && p.y < h.y + 1;
};

/** 列 c の行 [r0, r1) を北から見て、段が初めて level に届く所の行（小数）。届かなければ −1 */
function firstRowAtLevel(c: number, level: number, r0: number, r1: number): number {
  const g = activeGeography();
  let prev = g.level[r0 * GEO_COLS + c];
  if (level <= prev) return r0;
  for (let r = r0 + 1; r < r1; r++) {
    const v = g.level[r * GEO_COLS + c];
    if (v >= level) return r - 0.5 + (v > prev ? (level - prev) / (v - prev) : 0);
    prev = v;
  }
  return -1;
}

/** 始まりの土地の中で、x の列を北から見て地形の段 level に届く所の y（創世・湧きの場所。届かなければ始まりの土地の南の縁） */
export function homelandYAtLevel(x: number, level: number): number {
  const c = colAt(x);
  const r0 = Math.round(homeland().y * GEO_PER_Y);
  const r1 = r0 + GEO_PER_Y;
  const r = firstRowAtLevel(c, level, r0, r1);
  if (r === r0) return (r0 + 0.5) / GEO_PER_Y;
  return r < 0 ? (r1 - 0.5) / GEO_PER_Y : r / GEO_PER_Y;
}

const colAt = (x: number): number => Math.max(0, Math.min(GEO_COLS - 1, Math.floor(x * GEO_PER_X)));

/**
 * 地形の段 level の場所の y：x の列で、nearY に最も近い、段が level をまたぐ所。
 * 以前 y の値で書かれていた行き先・生まれる高さを、同じ段の地形へ移すのに使う
 */
export function yAtLevel(x: number, level: number, nearY: number): number {
  const v = activeGeography().level;
  const c = colAt(x);
  const at = (r: number): number => v[r * GEO_COLS + c];
  const from = Math.max(0, Math.min(GEO_ROWS - 1, Math.floor(nearY * GEO_PER_Y)));
  if (at(from) === level) return nearY;
  // r−1 と r の間でまたぐ所（どちら向きでも）
  const cross = (r: number): number | null => {
    const a = at(r - 1);
    const b = at(r);
    return a !== b && (a - level) * (b - level) <= 0 ? (r - 0.5 + (level - a) / (b - a)) / GEO_PER_Y : null;
  };
  let near = from;
  for (let d = 0; d < GEO_ROWS; d++) {
    const north = from - d;
    const south = from + 1 + d;
    let best: number | null = null;
    for (const r of [north, south]) {
      if (r < 1 || r >= GEO_ROWS) continue;
      const y = cross(r);
      if (y !== null && (best === null || Math.abs(y - nearY) < Math.abs(best - nearY))) best = y;
      if (Math.abs(at(r) - level) < Math.abs(at(near) - level)) near = r;
    }
    if (best !== null) return best;
    if (north < 1 && south >= GEO_ROWS) break;
  }
  // この列に段がなければ、いちばん近い段の所
  return (near + 0.5) / GEO_PER_Y;
}

/** 段の範囲 [lo, hi] の内へ、本人の今いる x の列で y を寄せる（以前の clamp(y, lo, hi) を地形の段で） */
export function clampToLevels(x: number, y: number, lo: number, hi: number): number {
  const L = terrainLevelAt(x, y);
  if (L >= lo && L <= hi) return y;
  // 同じ列で、ならした段が範囲に入るいちばん近い行（範囲の内に必ず入る所を返す）
  const r0 = Math.max(0, Math.min(GEO_ROWS - 1, Math.floor(y * GEO_PER_Y)));
  for (let d = 0; d < GEO_ROWS; d++) {
    for (const r of [r0 - d, r0 + d]) {
      if (r < 0 || r >= GEO_ROWS) continue;
      const yy = (r + 0.5) / GEO_PER_Y;
      const v = terrainLevelAt(x, yy);
      if (v >= lo && v <= hi) return yy;
    }
  }
  return yAtLevel(x, L < lo ? lo : hi, y);
}

/** 帯域の升の数（面積の比を外から読む） */
export function bandAreas(g: Geography): Record<BandId, number> {
  const out = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 } as Record<BandId, number>;
  for (let i = 0; i < CELLS; i++) out[g.band[i] as BandId]++;
  return out;
}

/** 始まりの土地の中で、x の列の帯域 band の升の y の中ほど（飛び地があって中ほどが別の帯域なら、最も近い band の升。なければ段の範囲の中ほどの y） */
export function bandMidY(x: number, band: BandId): number {
  const g = activeGeography();
  const c = Math.max(0, Math.min(GEO_COLS - 1, Math.floor(x * GEO_PER_X)));
  let sum = 0;
  let n = 0;
  const r0 = Math.round(homeland().y * GEO_PER_Y);
  for (let r = r0; r < r0 + GEO_PER_Y; r++)
    if (g.band[r * GEO_COLS + c] === band) {
      sum += r + 0.5;
      n++;
    }
  if (n > 0) return nearestYInBands(x, sum / n / GEO_PER_Y, [band]);
  const [lo, hi] = BAND_DEFINITIONS[band].level;
  return homelandYAtLevel(x, (lo + Math.min(1, hi)) / 2);
}

/** 始まりの土地の中の横の位置 [x0, x1]（0〜1）で、帯域 bands のどれかの場所を、乱数 u・v（0〜1）から決める（決まらなければ段の範囲の中ほど） */
export function pointInBands(bands: readonly BandId[], u: number, v: number, x0 = 0.04, x1 = 0.96): { x: number; y: number } {
  const g = activeGeography();
  const x = homelandX(x0 + (x1 - x0) * u);
  const c = Math.max(0, Math.min(GEO_COLS - 1, Math.floor(x * GEO_PER_X)));
  const rows: number[] = [];
  const r0 = Math.round(homeland().y * GEO_PER_Y);
  for (let r = r0; r < r0 + GEO_PER_Y; r++) if (bands.includes(g.band[r * GEO_COLS + c] as BandId)) rows.push(r);
  if (rows.length === 0) return { x, y: bandMidY(x, bands[0]) };
  const r = rows[Math.min(rows.length - 1, Math.floor(v * rows.length))];
  return { x, y: (r + 0.5) / GEO_PER_Y };
}

/** 本人の今いる x の列で、帯域 bands のどれかの升のうち y に最も近い所の y（なければ y のまま） */
export function nearestYInBands(x: number, y: number, bands: readonly BandId[]): number {
  const g = activeGeography();
  const c = Math.max(0, Math.min(GEO_COLS - 1, Math.floor(x * GEO_PER_X)));
  const r0 = Math.max(0, Math.min(GEO_ROWS - 1, Math.floor(y * GEO_PER_Y)));
  for (let d = 0; d < GEO_ROWS; d++) {
    for (const r of d === 0 ? [r0] : [r0 - d, r0 + d]) {
      if (r < 0 || r >= GEO_ROWS) continue;
      if (bands.includes(g.band[r * GEO_COLS + c] as BandId)) return d === 0 ? y : (r + 0.5) / GEO_PER_Y;
    }
  }
  return y;
}

/** 場所から手の届く帯域（境目の前後なら隣の帯域も。bandWeights と同じ幅） */
export function bandsNear(x: number, y: number): BandId[] {
  return Object.keys(bandWeights(x, y)).map((k) => Number(k) as BandId);
}

/** 場所 p の地形の段 */
export const levelOf = (p: { x: number; y: number }): number => terrainLevelAt(p.x, p.y);

/** 帯域の段の範囲の中ほど */
export function bandMidLevel(band: BandId): number {
  const [lo, hi] = BAND_DEFINITIONS[band].level;
  return (lo + Math.min(1, hi)) / 2;
}

/** 海の帯域（珊瑚棚・深淵海溝。以前の y > 0.68）にあるか */
export const inSeaBands = (p: { x: number; y: number }): boolean => bandAt(p.x, p.y) >= 5;
/** 山の帯域（結晶峰・霧樹林。以前の y < 0.28）にあるか */
export const inMountainBands = (p: { x: number; y: number }): boolean => bandAt(p.x, p.y) <= 2;
