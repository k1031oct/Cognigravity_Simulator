/**
 * 霧水の場所ごとの在庫（2026-12-20 ユーザー判断：世界で一つの kirimizuStock を場所ごとの在庫へ置き換える）
 *
 * 「物理現象は空間から、社会は人物から」：
 *  - 在庫の単位は、霧そのものが載っている粗い場の区画（SpaceTypes.coarseIndex。16×24）。placeClimate が読む霧と同じ区画
 *  - 凝結・蒸発は、その区画の霧（placeClimate）から、その区画の在庫へ／その区画の在庫から
 *  - 山の民が霧水を恵むのは、本人のいる区画の在庫へ
 *  - 消費は、本人が着いた神殿の立つ区画の在庫だけを読み・減らす
 * 世界のどこからでも読める・減らせる在庫は持たない。値は従来の世界の在庫の値の写し（初期値50、凝結の上限160、
 * 山の民の恵みの上限180、MIST_CONDENSATION、KIRIMIZU_EVAPORATION）。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { EnvClocks } from '../models/types';
import { COARSE_COLS, COARSE_PER_X, COARSE_PER_Y, coarseIndex } from '../models/SpaceTypes';
import { KIRIMIZU_CONDENSE_CAP, KIRIMIZU_CONDENSE_MIST, KIRIMIZU_EVAPORATION, KIRIMIZU_GIFT_CAP, MIST_CONDENSATION } from '../data/worldConstants';
import { placeClimate } from './space/Climate';
import { homeland } from '../models/Geography';
import { noteCondensed, noteEvaporated, noteOutside } from './KirimizuMeter';

export { createKirimizuPlaces } from '../models/WorldState';

/** その座標の場所（在庫の単位） */
export const kirimizuPlaceOf = (x: number, y: number): number => coarseIndex(x, y);

/**
 * 消費・恵みで書き換えた区画と、書き換える前の値の控え（前後を比べる測定用。全区画を写すと重いため）。
 * 在庫を足し引きするのはこのファイルの関数だけにする（凝結・蒸発の時に控えを捨てる）
 */
const writes = new WeakMap<number[], [number, number][]>();
function writesOf(s: number[]): [number, number][] {
  let w = writes.get(s);
  if (!w) writes.set(s, (w = []));
  return w;
}
const noteWrite = (s: number[], place: number): void => {
  writesOf(s).push([place, s[place]]);
};

export interface PlacesMark {
  log: [number, number][];
  from: number;
}
/** いまの在庫の印（前後を比べるためだけ） */
export const markPlaces = (state: SimulationWorldState): PlacesMark => {
  const log = writesOf(state.kirimizuPlaces);
  return { log, from: log.length };
};
/** 印の後に書き換わった区画と、印の時の値 */
export function changedSince(mark: PlacesMark): Map<number, number> {
  const out = new Map<number, number>();
  for (let k = mark.from; k < mark.log.length; k++) if (!out.has(mark.log[k][0])) out.set(mark.log[k][0], mark.log[k][1]);
  return out;
}

/** その場所の在庫を読む（その場所に着いた本人だけが呼ぶ） */
export const kirimizuAt = (state: SimulationWorldState, place: number): number => state.kirimizuPlaces[place];

/** その場所の在庫を1つ減らす（その場所に着いた本人の消費） */
export function takeKirimizuAt(state: SimulationWorldState, place: number): void {
  noteWrite(state.kirimizuPlaces, place);
  state.kirimizuPlaces[place]--;
}

/** 山の民が本人のいる場所の在庫へ霧水を恵む（量は従来の 0.1 × 霧の写し。上限180） */
export function giveKirimizuAt(state: SimulationWorldState, place: number, amount: number): number {
  const before = state.kirimizuPlaces[place];
  noteWrite(state.kirimizuPlaces, place);
  state.kirimizuPlaces[place] = Math.min(KIRIMIZU_GIFT_CAP, before + amount);
  return state.kirimizuPlaces[place] - before;
}

/** 区画の中心の座標 */
const cellCenter = (i: number): { x: number; y: number } => ({
  x: ((i % COARSE_COLS) + 0.5) / COARSE_PER_X,
  y: (Math.floor(i / COARSE_COLS) + 0.5) / COARSE_PER_Y,
});

/** 場所ごとの凝結と蒸発：その場所の霧から、その場所の在庫へ（従来の世界の式を場所ごとに写した） */
export function condenseAndEvaporateByPlace(state: SimulationWorldState, env: Pick<EnvClocks, 'mistLevel' | 'windLevel'>): void {
  const s = state.kirimizuPlaces;
  writesOf(s).length = 0;
  const h = homeland();
  let outCondensed = 0;
  let outEvaporated = 0;
  for (let i = 0; i < s.length; i++) {
    const c = cellCenter(i);
    const inside = c.x >= h.x && c.x < h.x + 1 && c.y >= h.y && c.y < h.y + 1;
    const mist = placeClimate(state, c.x, c.y, env).mist;
    if (mist > KIRIMIZU_CONDENSE_MIST && s[i] < KIRIMIZU_CONDENSE_CAP) {
      const add = MIST_CONDENSATION * mist;
      s[i] += add;
      if (inside) noteCondensed(state, i, add);
      else outCondensed += add;
    }
    const lost = s[i] * KIRIMIZU_EVAPORATION * (1 - mist);
    s[i] -= lost;
    if (inside) {
      if (lost !== 0) noteEvaporated(state, i, lost);
    } else outEvaporated += lost;
  }
  // 始まりの土地の外は、区画ごとの欄を作らず量の合計だけを数える（区画が約3.8万あるため）
  noteOutside(state, outCondensed, outEvaporated);
}

/** 表示・履歴専用：全ての場所の在庫の合計（判断・行動へは戻さない） */
export const kirimizuDisplayTotal = (state: SimulationWorldState): number => state.kirimizuPlaces.reduce((a, b) => a + b, 0);
