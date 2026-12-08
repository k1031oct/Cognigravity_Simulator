/**
 * 領域（集落・街・国）の定数と地名
 *
 * 人数の段階は広さによらない（集落・街の大きさは人の暮らしの単位で決まる）。
 * 距離は worldScale の scaledDistance で、legacy では正規化の値、Skyrim規模ではメートルになる。
 * legacy の世界は狭いので、集落の半径を世界の半分にとり、人間の住まいは1つの領域にまとまる。
 */

import { scaledDistance, type WorldScale } from './worldScale';

/** 領域を見直す間隔（tick）。共同体の見直し（100tick）と重ならないよう半周ずらす */
export const TERRITORY_REVIEW_INTERVAL = 50;
export const TERRITORY_REVIEW_OFFSET = 25;

/** 集落が生まれる人数（住まいが半径の中に集まった人間） */
export const SETTLEMENT_FOUND_POP = 6;
/** 街になる人数／街から集落に戻る人数 */
export const TOWN_POP = 60;
export const TOWN_DEMOTE_POP = 40;
/** これより少ない見直しが2回続くと廃墟になる */
export const RUIN_POP = 2;
/** 廃墟が地図から消えるまで（tick。約1文明紀） */
export const RUIN_LIFETIME = 3000;
/** 境界の半径は人数の平方根で広がる（最大で基本の3倍） */
export const MAX_RADIUS_FACTOR = 3;
/** 集まり場は住まいの重心へ見直しごとにこの割合だけ寄る */
export const CENTER_DRIFT = 0.25;
/** 国ができる条件：都の街のほかに、国の範囲にある領域の数 */
export const NATION_MIN_OTHER_TERRITORIES = 2;

/** [legacy の正規化の値, メートル] */
const TERRITORY_DISTANCES = {
  /** 集落の基本の半径 */
  settlementRadius: [0.5, 250],
  /** 都の街から国の範囲 */
  nationRange: [1.5, 2500],
} as const;

export function territoryDistance(scale: WorldScale, key: keyof typeof TERRITORY_DISTANCES): number {
  const [norm, meters] = TERRITORY_DISTANCES[key];
  return scaledDistance(scale, norm, meters);
}

/** 地名の音（乱数を使わず、領域 id とワールドのシードから決める） */
const NAME_HEADS = ['シオ', 'ナギ', 'カル', 'ユラ', 'ミナ', 'ソル', 'アマ', 'イリ', 'トワ', 'ハル', 'セキ', 'オボ', 'ルカ', 'ヒサ', 'マド', 'エナ'];
const NAME_TAILS = ['ナギ', 'ベ', 'トス', 'リエ', 'カタ', 'ウラ', 'ミネ', 'ハマ', 'ヅル', 'ノエ', 'サワ', 'リオ'];

export function territoryBaseName(worldSeed: number, territoryId: number): string {
  const h = Math.imul(worldSeed ^ 0x9e3779b9, 31) + Math.imul(territoryId, 2654435761);
  const u = h >>> 0;
  const head = NAME_HEADS[u % NAME_HEADS.length];
  const tail = NAME_TAILS[Math.floor(u / NAME_HEADS.length) % NAME_TAILS.length];
  return head === tail ? head + 'ラ' : head + tail;
}
