/**
 * 地形の状態の型（docs/terrain-height-spec-2026-12-12.md。DATA_FLOW.md 7章）
 *
 * 高さと見晴らしはシードで決まり、変わらない。動くのは潮による海面の高さだけ。
 */

import type { Species } from './types';
import { VANTAGE_FULL_M, VANTAGE_GAIN, VANTAGE_MIN, VANTAGE_RING_M, profileHeight } from '../data/terrain';
import { WORLD_SCALE } from '../data/worldScale';
import { terrainLevelAt } from './Geography';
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
  /** いまの海面の高さ（m） */
  seaLevel: number;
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

/** 升の中心の値を、まわりの4升からならして読む */
export function bilinear(v: readonly number[], cols: number, rows: number, x: number, y: number): number {
  const fx = clamp(x * cols - 0.5, 0, cols - 1);
  const fy = clamp(y * rows - 0.5, 0, rows - 1);
  const c = Math.min(cols - 2, Math.floor(fx));
  const r = Math.min(rows - 2, Math.floor(fy));
  const kx = fx - c;
  const ky = fy - r;
  const i = r * cols + c;
  return (v[i] * (1 - kx) + v[i + 1] * kx) * (1 - ky) + (v[i + cols] * (1 - kx) + v[i + cols + 1] * kx) * ky;
}

/**
 * 地形を作る：場所の地形の段（models/Geography。北ほど高い基本勾配＋大域のうねり＋川の谷。シードで決まる）の高さに、
 * シードで決まる尾根と窪地（粗い層の hollow）の起伏を重ねる。呼ぶ前に useGeography で世界の地理にしておく
 */
export function createTerrain(hollow: readonly number[], hollowCols: number, hollowRows: number, cols: number, rows: number): TerrainState {
  const height: number[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const x = (c + 0.5) / cols;
      const y = (r + 0.5) / rows;
      height.push(profileHeight(terrainLevelAt(x, y), bilinear(hollow, hollowCols, hollowRows, x, y)));
    }
  // 見晴らしは起伏だけで比べる（山のふもとの平野を、山と比べて窪地と取り違えない）
  const bump = height.map((h, i) => (h > 0 ? h - profileHeight(terrainLevelAt(((i % cols) + 0.5) / cols, (Math.floor(i / cols) + 0.5) / rows), 0.5) : 0));
  const ring = VANTAGE_RING_M / WORLD_SCALE.sizeM;
  const vantage = bump.map((b, i) => {
    const x = ((i % cols) + 0.5) / cols;
    const y = (Math.floor(i / cols) + 0.5) / rows;
    let around = 0;
    for (let k = 0; k < 8; k++) around += bilinear(bump, cols, rows, x + Math.cos((k * Math.PI) / 4) * ring, y + Math.sin((k * Math.PI) / 4) * ring);
    return clamp(1 + (VANTAGE_GAIN * (b - around / 8)) / VANTAGE_FULL_M, VANTAGE_MIN, 1 + VANTAGE_GAIN);
  });
  return { height, vantage, seaLevel: 0, stats: createTerrainStats() };
}
