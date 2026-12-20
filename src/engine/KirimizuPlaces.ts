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
import { COARSE_COLS, COARSE_ROWS, coarseIndex } from '../models/SpaceTypes';
import { KIRIMIZU_CONDENSE_CAP, KIRIMIZU_CONDENSE_MIST, KIRIMIZU_EVAPORATION, KIRIMIZU_GIFT_CAP, MIST_CONDENSATION } from '../data/worldConstants';
import { placeClimate } from './space/Climate';
import { noteCondensed, noteEvaporated } from './KirimizuMeter';

export { createKirimizuPlaces } from '../models/WorldState';

/** その座標の場所（在庫の単位） */
export const kirimizuPlaceOf = (x: number, y: number): number => coarseIndex(x, y);

/** その場所の在庫を読む（その場所に着いた本人だけが呼ぶ） */
export const kirimizuAt = (state: SimulationWorldState, place: number): number => state.kirimizuPlaces[place];

/** その場所の在庫を1つ減らす（その場所に着いた本人の消費） */
export function takeKirimizuAt(state: SimulationWorldState, place: number): void {
  state.kirimizuPlaces[place]--;
}

/** 山の民が本人のいる場所の在庫へ霧水を恵む（量は従来の 0.1 × 霧の写し。上限180） */
export function giveKirimizuAt(state: SimulationWorldState, place: number, amount: number): number {
  const before = state.kirimizuPlaces[place];
  state.kirimizuPlaces[place] = Math.min(KIRIMIZU_GIFT_CAP, before + amount);
  return state.kirimizuPlaces[place] - before;
}

/** 区画の中心の座標 */
const cellCenter = (i: number): { x: number; y: number } => ({
  x: ((i % COARSE_COLS) + 0.5) / COARSE_COLS,
  y: (Math.floor(i / COARSE_COLS) + 0.5) / COARSE_ROWS,
});

/** 場所ごとの凝結と蒸発：その場所の霧から、その場所の在庫へ（従来の世界の式を場所ごとに写した） */
export function condenseAndEvaporateByPlace(state: SimulationWorldState, env: Pick<EnvClocks, 'mistLevel' | 'windLevel'>): void {
  const s = state.kirimizuPlaces;
  for (let i = 0; i < s.length; i++) {
    const c = cellCenter(i);
    const mist = placeClimate(state, c.x, c.y, env).mist;
    if (mist > KIRIMIZU_CONDENSE_MIST && s[i] < KIRIMIZU_CONDENSE_CAP) {
      const add = MIST_CONDENSATION * mist;
      s[i] += add;
      noteCondensed(state, i, add);
    }
    const lost = s[i] * KIRIMIZU_EVAPORATION * (1 - mist);
    s[i] -= lost;
    if (lost !== 0) noteEvaporated(state, i, lost);
  }
}

/** 表示・履歴専用：全ての場所の在庫の合計（判断・行動へは戻さない） */
export const kirimizuDisplayTotal = (state: SimulationWorldState): number => state.kirimizuPlaces.reduce((a, b) => a + b, 0);
