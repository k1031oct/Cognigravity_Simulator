/**
 * 細かい層：注目する場所の周り（DATA_FLOW.md 7章）
 *
 * 4D Space Engine（別リポジトリ）を外から差し込み、粗い層・中区画の値を境界条件にして短い時間だけ動かす。
 * 平均は必ず粗い値へ合わせ直すので、見ている間に霧が増えたり減ったりしない。世界の状態は読むだけで、書き戻さない
 * （プレイヤーがそこにいるかどうかで社会の歴史は変わらない）。エンジンを差し込まなければ、この層は動かない。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import { coarseIndex, spaceHash } from '../../models/SpaceTypes';
import { windSpeedAt } from './CoarseField';

/** 4D Space Engine の SpaceEngineCore のうち、ここで使う形（構造だけで合わせ、依存は持たない） */
export interface FineEngine {
  grid: {
    count: number;
    isBoundary: ArrayLike<number>;
    px: Float32Array;
    py: Float32Array;
    pz: Float32Array;
    vibrationEnergy: Float32Array;
    mediumConcentration: Float32Array;
    mediumDensity: Float32Array;
    isSleeping: Uint8Array;
  };
  resetField(): void;
  step(entities: never[], materials: ReadonlyMap<string, never>, externalSources: readonly never[], rawDt: number): unknown;
}

export interface FineBoundary {
  mist: number;
  wind: number;
  windX: number;
  windY: number;
  heat: number;
}

export interface FineWindow {
  x: number;
  y: number;
  boundary: FineBoundary;
  /** 細かい升ごとの霧・熱（平均は boundary と同じ） */
  mist: Float32Array;
  heat: Float32Array;
  steps: number;
}

/** エンジンは 0.05 秒より長い刻みを受け付けない（長い時間を進めるのには使えない） */
const FINE_DT = 0.05;

/** 場所の境界条件（場所の中ならその気候、外なら粗い層） */
export function boundaryAt(state: SimulationWorldState, x: number, y: number): FineBoundary {
  const f = state.space.field;
  const i = coarseIndex(x, y);
  let best = null as (typeof state.space.places)[number] | null;
  for (const p of state.space.places) if (Math.hypot(p.x - x, p.y - y) <= p.radius && (!best || p.radius < best.radius)) best = p;
  const wind = best ? best.wind : windSpeedAt(f, i);
  return { mist: best ? best.mist : f.mist[i], wind, windX: f.windX[i], windY: f.windY[i], heat: best ? best.heat : f.heat[i] };
}

/** 内側の升の平均を mean に合わせる（形は保つ） */
export function conformMean(values: Float32Array, isBoundary: ArrayLike<number>, mean: number): void {
  let sum = 0;
  let n = 0;
  for (let i = 0; i < values.length; i++)
    if (!isBoundary[i]) {
      sum += values[i];
      n++;
    }
  if (n === 0) return;
  const now = sum / n;
  for (let i = 0; i < values.length; i++) values[i] = now > 1e-6 ? values[i] * (mean / now) : mean;
}

/** (x, y) の周りを steps 回だけ細かく計算する */
export function runFineWindow(state: SimulationWorldState, engine: FineEngine, x: number, y: number, steps: number): FineWindow {
  const b = boundaryAt(state, x, y);
  const g = engine.grid;
  engine.resetField();
  // 境界の値を入れる。霧は媒質の濃さ、風は運動量、熱は振動エネルギー（0〜1）
  const heat01 = (b.heat + 1) / 2;
  // 霧の濃淡の初めの形は、場所で決まる揺らぎ（最大±20%）。エンジンがそこから流れと混ざりを作る
  const key = coarseIndex(x, y) * 4099 + Math.round(x * 6100) * 31 + Math.round(y * 6100);
  // いちばん濃い所でも 1 を越えないよう、濃い霧ほど揺らぎを小さくする
  const spread = Math.min(0.2, 1 - b.mist);
  for (let i = 0; i < g.count; i++) {
    const v = b.mist * (1 - spread + 2 * spread * spaceHash(key, i));
    g.mediumConcentration[i] = v;
    g.mediumDensity[i] = v;
  }
  g.vibrationEnergy.fill(heat01);
  g.px.fill(b.windX);
  g.pz.fill(b.windY);
  g.isSleeping.fill(0);
  for (let i = 0; i < steps; i++) {
    engine.step([], new Map<string, never>(), [], FINE_DT);
    conformMean(g.mediumConcentration, g.isBoundary, b.mist);
    conformMean(g.vibrationEnergy, g.isBoundary, heat01);
  }
  return { x, y, boundary: b, mist: g.mediumConcentration.slice(), heat: g.vibrationEnergy.slice(), steps };
}
