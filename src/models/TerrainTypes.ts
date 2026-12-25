/**
 * 地形の状態の型（docs/terrain-height-spec-2026-12-12.md。DATA_FLOW.md 7章）
 *
 * 高さと見晴らしはシードで決まり、変わらない。動くのは潮による海面の高さだけ。
 */

import type { Species } from './types';
import { VANTAGE_FULL_M, VANTAGE_GAIN, VANTAGE_MIN, VANTAGE_RING_M } from '../data/terrain';
import { WORLD_SCALE, WORLD_SPAN } from '../data/worldScale';
import { GEO_COLS, GEO_ROWS, activeGeography } from './Geography';
import { clamp } from '../utils/math';

/** 外から数える累計：足し合わせるだけの表（キーはその場で増える） */
export type Tally = Record<string, number>;

export interface TerrainStats {
  /** 歩み：`種族:up|flat|down` ごとの数・進みやすさ（1 がふつう）の合計・疲れの合計 */
  steps: Tally;
  stepMul: Tally;
  stepFatigue: Tally;
  /** 実際に登った・下った高さ（m。種族ごと） */
  climbed: Tally;
  descended: Tally;
  /** 水の深さ：`種族:dry|wade|swim|deep:low|high`（潮の低い時・高い時）ごとの居たティックと、足元の重さの合計 */
  water: Tally;
  waterDrag: Tally;
  /** 見晴らし：`種族:high|mid|low` ごとの見回し・気づいたもの・地面に遮られたもの・晴れた日に目の届く距離（m）の合計 */
  looks: Tally;
  noticed: Tally;
  blocked: Tally;
  reach: Tally;
  /** 行き先が地面の陰で見えなかった（種族ごと） */
  aimsBlocked: Tally;
  /** 道中：回数・平らとした時の費え・登り下りを入れた費え */
  trips: number;
  tripFlat: number;
  tripCost: number;
  /** 水に浸かった人間・満ち潮に浸かった記録・穴（のべティック） */
  humanImmersed: number;
  recordsFlooded: number;
  pitsFlooded: number;
}

export interface TerrainState {
  /** 地面の升の中心の高さ（m。平均の海面が 0、海の底は負） */
  height: number[];
  /** 地面の升ごとの見晴らし（目の届く距離の倍率。1 がふつう、尾根で大きく窪地で小さい） */
  vantage: number[];
  /** いまの外洋の海面の高さ（m）と、四分の一周期ずれた成分（m。場所の潮の遅れを作る。space/Terrain.seaAt） */
  seaLevel: number;
  seaQuad: number;
  /** 前の拍の値（潮が満ちているか引いているかを場所ごとに見る） */
  seaLevelWas: number;
  seaQuadWas: number;
  stats: TerrainStats;
}

export const createTerrainStats = (): TerrainStats => ({
  steps: {}, stepMul: {}, stepFatigue: {}, climbed: {}, descended: {}, water: {}, waterDrag: {},
  looks: {}, noticed: {}, blocked: {}, reach: {}, aimsBlocked: {},
  trips: 0, tripFlat: 0, tripCost: 0, humanImmersed: 0, recordsFlooded: 0, pitsFlooded: 0,
});

export const tally = (t: Tally, key: string, v = 1): void => {
  t[key] = (t[key] ?? 0) + v;
};

export const TERRAIN_SPECIES: readonly Species[] = ['human', 'highlander', 'abyssal'];

/** 升の中心の値を、まわりの4升からならして読む（cols × rows の升が世界全体を覆う） */
export function bilinear(v: readonly number[], cols: number, rows: number, x: number, y: number): number {
  const fx = clamp(x * (cols / WORLD_SPAN) - 0.5, 0, cols - 1);
  const fy = clamp(y * (rows / WORLD_SPAN) - 0.5, 0, rows - 1);
  const c = Math.min(cols - 2, Math.floor(fx));
  const r = Math.min(rows - 2, Math.floor(fy));
  const kx = fx - c;
  const ky = fy - r;
  const i = r * cols + c;
  return (v[i] * (1 - kx) + v[i + 1] * kx) * (1 - ky) + (v[i + cols] * (1 - kx) + v[i + cols + 1] * kx) * ky;
}

/**
 * 地形を作る：地面の升の高さは、その中の地理の升（models/Geography）の標高の平均。
 * 尾根・沢・谷の起伏は地理の側が成り立ちから作っているので、ここで別の起伏は重ねない（2026-12-24 地理の再構築）。
 * regional は見晴らしの比べる相手（数 km の広がりでならした標高。粗い層の升）。呼ぶ前に useGeography で世界の地理にしておく
 */
export function createTerrain(regional: readonly number[], regionalCols: number, regionalRows: number, cols: number, rows: number): TerrainState {
  const height = blockMean(cols, rows);
  // 見晴らしは、数 km の広がりの高さからの出っ張りだけで比べる（山のふもとの平野を、山と比べて窪地と取り違えない）
  const perX = cols / WORLD_SPAN;
  const perY = rows / WORLD_SPAN;
  const bump = height.map((h, i) => (h > 0 ? h - bilinear(regional, regionalCols, regionalRows, ((i % cols) + 0.5) / perX, (Math.floor(i / cols) + 0.5) / perY) : 0));
  const ring = VANTAGE_RING_M / WORLD_SCALE.sizeM;
  const dirs = Array.from({ length: 8 }, (_, k) => [Math.cos((k * Math.PI) / 4) * ring, Math.sin((k * Math.PI) / 4) * ring]);
  const vantage = bump.map((b, i) => {
    const x = ((i % cols) + 0.5) / perX;
    const y = (Math.floor(i / cols) + 0.5) / perY;
    let around = 0;
    for (const [dx, dy] of dirs) around += bilinear(bump, cols, rows, x + dx, y + dy);
    return clamp(1 + (VANTAGE_GAIN * (b - around / 8)) / VANTAGE_FULL_M, VANTAGE_MIN, 1 + VANTAGE_GAIN);
  });
  return { height, vantage, seaLevel: 0, seaQuad: 0, seaLevelWas: 0, seaQuadWas: 0, stats: createTerrainStats() };
}

/** 世界を cols × rows に区切った升ごとの、標高の平均（m） */
export function blockMean(cols: number, rows: number): number[] {
  const { elevation } = activeGeography();
  const sx = GEO_COLS / cols;
  const sy = GEO_ROWS / rows;
  const out = new Array<number>(cols * rows).fill(0);
  for (let i = 0; i < elevation.length; i++) out[Math.floor(Math.floor(i / GEO_COLS) / sy) * cols + Math.floor((i % GEO_COLS) / sx)] += elevation[i] / (sx * sy);
  return out;
}
