/**
 * 地形の高さと海の深さ（docs/terrain-height-spec-2026-12-12.md。DATA_FLOW.md 7章）
 *
 * 高さは空間の側の状態で、社会の側へは数字を渡さない。歩みの重さ・見晴らしと陰・水に浸かるかどうかとして届く。
 * 登り下りと見通しは「地面か海面の高いほう」で考える（水の中では坂は効かない）。乱数は使わない。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import type { WorldAgent } from '../../models/WorldAgent';
import { GROUND_COLS, GROUND_ROWS, groundIndex } from '../../models/SpaceTypes';
import { bilinear, tally } from '../../models/TerrainTypes';
import { type BandId } from '../../data/biomes';
import { activeGeography, bandAt } from '../../models/Geography';
import { placeMapsOf } from '../../models/geo/PlaceMaps';
import { moonPhaseAt, tideAmplitudeOf } from '../../models/SkyClock';
import { NEAP_TIDE_AMPLITUDE, SOCIAL_TIDE_TICKS } from '../../data/worldConstants';
import { BEAT_SECONDS } from '../../data/timeScale';
import { SPACE_MEDIA } from '../../data/spaceMedia';
import {
  CLIMB_AS_M, CLIMB_WEIGHT, DEEP_WATER_M, DESCENT_AS_M, DESCENT_MAX, DESCENT_RELIEF, GRADE_MARK, GRADE_MAX, IMMERSED_M, SWIM_M, seaLevelOf,
} from '../../data/terrain';
import { clamp } from '../../utils/math';

/** 足元の坂を測る長さ（m） */
const GRADE_SPAN_M = 60;
/** 道のり・見通しを調べる間隔（m。地面の升くらい） */
const SAMPLE_M = 100;
/** 見る人の目の高さ（m） */
export const EYE_M = 2;

/** 地面（海の底）の高さ（m） */
export const heightAt = (state: SimulationWorldState, x: number, y: number): number => bilinear(state.space.terrain.height, GROUND_COLS, GROUND_ROWS, x, y);

/** 歩く・見る時の面の高さ：地面か、その場所の海面の高いほう */
export const surfaceAt = (state: SimulationWorldState, x: number, y: number): number => Math.max(seaAt(state, x, y), heightAt(state, x, y));

/* ─────────────── 海の深さと潮 ─────────────── */

/**
 * その場所の海面の高さ（m）。外洋は月の潮（潮律）そのまま、内海と湾は盆地の形から決まる振幅比と遅れ（models/geo/PlaceMaps の潮）で動く：
 * 外洋の潮を余弦の成分 I（いまの潮律）と正弦の成分 Q（四分の一周期ずれた分）に分け、比·(I·cosφ ＋ Q·sinφ) とする（φ は遅れの位相）。
 * 比 1・遅れ 0 の所では外洋の海面と同じ値。tideLevel を渡さなければ、いまの潮律
 */
export function seaAt(state: SimulationWorldState, x: number, y: number, tideLevel?: number): number {
  const t = state.space.terrain;
  const outer = tideLevel === undefined ? t.seaLevel : seaLevelOf(tideLevel);
  return seaFrom(x, y, outer, t.seaQuad);
}

function seaFrom(x: number, y: number, outer: number, quad: number): number {
  const { ratio, lag } = placeMapsOf(activeGeography()).tide;
  const i = groundIndex(x, y);
  if (lag[i] === 0 && ratio[i] === 1) return outer;
  const phi = (lag[i] / SOCIAL_TIDE_TICKS) * Math.PI * 2;
  return ratio[i] * (outer * Math.cos(phi) + quad * Math.sin(phi));
}

/** その場所の海面が、前の拍より上がっているか（同じ場所の前の海面と比べる。本人が動いた分は入らない） */
export function seaRises(state: SimulationWorldState, x: number, y: number): boolean {
  const t = state.space.terrain;
  return seaFrom(x, y, t.seaLevel, t.seaQuad) >= seaFrom(x, y, t.seaLevelWas, t.seaQuadWas);
}

/** 外洋の潮の正弦の成分（m）。渡された潮律がいまの暦の潮律でない（場面だけを作った検証・刺激）時は 0 */
function quadratureOf(state: SimulationWorldState, tideLevel: number): number {
  const sec = state.calendarSec;
  const theta = (sec / (SOCIAL_TIDE_TICKS * BEAT_SECONDS)) * Math.PI * 2;
  const amp = tideAmplitudeOf(moonPhaseAt(sec), NEAP_TIDE_AMPLITUDE);
  if (Math.abs(0.5 - 0.5 * amp * Math.cos(theta) - tideLevel) > 1e-6) return 0;
  return seaLevelOf(0.5 - 0.5 * amp * Math.sin(theta));
}

/** 水の深さ（m。0 なら水の外）。tideLevel を渡さなければ、いまの海面 */
export function waterDepth(state: SimulationWorldState, x: number, y: number, tideLevel?: number): number {
  return Math.max(0, seaAt(state, x, y, tideLevel) - heightAt(state, x, y));
}

/** 体が水に浸かっているか */
export const isInWater = (state: SimulationWorldState, p: { x: number; y: number }, tideLevel: number): boolean => waterDepth(state, p.x, p.y, tideLevel) >= IMMERSED_M;

/** 流体の重さ：水の外では陸の空気、浸かるほど浅い海の水、深ければ深い海の水（海の民は泳げる深さで軽く、潮が引けば重い） */
export function mediumDrag(state: SimulationWorldState, a: WorldAgent): number {
  const land = SPACE_MEDIA[Math.min(4, bandAt(a.x, a.y)) as BandId].drag[a.species];
  const depth = waterDepth(state, a.x, a.y);
  if (depth <= 0) return land;
  const shallow = SPACE_MEDIA[5].drag[a.species];
  const water = shallow + (SPACE_MEDIA[6].drag[a.species] - shallow) * Math.min(1, depth / DEEP_WATER_M);
  return land + (water - land) * Math.min(1, depth / SWIM_M);
}

/* ─────────────── 登りと下り ─────────────── */

/** 進む向き (ux, uy) の勾配（登りが正） */
export function gradeAlong(state: SimulationWorldState, a: { x: number; y: number }, ux: number, uy: number): number {
  const d = GRADE_SPAN_M / state.scale.sizeM;
  return clamp((surfaceAt(state, a.x + ux * d, a.y + uy * d) - surfaceAt(state, a.x, a.y)) / GRADE_SPAN_M, -GRADE_MAX, GRADE_MAX);
}

/** 勾配による歩みの重さ（1 が平ら。登りは重く、下りは軽い） */
export const gradeDrag = (a: WorldAgent, grade: number): number => (grade > 0 ? 1 + CLIMB_WEIGHT[a.species] * grade : 1 - Math.min(DESCENT_MAX, -DESCENT_RELIEF * grade));

/** 道のりの登りと下りの合計（m） */
export function climbAlong(state: SimulationWorldState, ax: number, ay: number, bx: number, by: number): { up: number; down: number } {
  const steps = Math.max(1, Math.ceil((Math.hypot(bx - ax, by - ay) * state.scale.sizeM) / SAMPLE_M));
  let up = 0;
  let down = 0;
  let last = surfaceAt(state, ax, ay);
  for (let i = 1; i <= steps; i++) {
    const h = surfaceAt(state, ax + ((bx - ax) * i) / steps, ay + ((by - ay) * i) / steps);
    if (h > last) up += h - last;
    else down += last - h;
    last = h;
  }
  return { up, down };
}

/** 道中の費えを、登り下りのぶん平らな道の長さ（km）に直して足す（下りで軽くなるのは平らな時の半分まで） */
export function hillyKm(state: SimulationWorldState, flatKm: number, ax: number, ay: number, bx: number, by: number): number {
  const { up, down } = climbAlong(state, ax, ay, bx, by);
  return Math.max(flatKm * 0.5, flatKm + (up * CLIMB_AS_M - down * DESCENT_AS_M) / 1000);
}

/* ─────────────── 見晴らしと陰 ─────────────── */

export const vantageAt = (state: SimulationWorldState, x: number, y: number): number => state.space.terrain.vantage[groundIndex(x, y)];

/** a から、高さ tall（m）のものが (x, y) にあるのを、間の地面が遮っているか */
export function groundBlocks(state: SimulationWorldState, a: { x: number; y: number }, x: number, y: number, tall: number): boolean {
  const steps = Math.ceil((Math.hypot(x - a.x, y - a.y) * state.scale.sizeM) / SAMPLE_M);
  if (steps < 2) return false;
  const from = surfaceAt(state, a.x, a.y) + EYE_M;
  const to = surfaceAt(state, x, y) + tall;
  for (let i = 1; i < steps; i++) {
    const k = i / steps;
    if (surfaceAt(state, a.x + (x - a.x) * k, a.y + (y - a.y) * k) > from + (to - from) * k) return true;
  }
  return false;
}

/* ─────────────── 外から数える ─────────────── */

export function noteStep(state: SimulationWorldState, a: WorldAgent, grade: number, mul: number, fatigue: number): void {
  const st = state.space.terrain.stats;
  const key = `${a.species}:${grade > GRADE_MARK ? 'up' : grade < -GRADE_MARK ? 'down' : 'flat'}`;
  tally(st.steps, key);
  tally(st.stepMul, key, mul);
  tally(st.stepFatigue, key, fatigue);
}

/** 毎ティック（個体の行動の前）：海面を潮に合わせ、前のティックからの登り下りと、いまの水の深さを数える */
export function stepTerrain(state: SimulationWorldState, tideLevel: number): void {
  const t = state.space.terrain;
  t.seaLevelWas = t.seaLevel;
  t.seaQuadWas = t.seaQuad;
  t.seaLevel = seaLevelOf(tideLevel);
  t.seaQuad = quadratureOf(state, tideLevel);
  const st = t.stats;
  const tide = tideLevel < 0.5 ? 'low' : 'high';
  for (const a of state.agents) {
    const s = a.spatial;
    if (s.sensed) {
      const dh = surfaceAt(state, a.x, a.y) - surfaceAt(state, s.lastX, s.lastY);
      tally(dh > 0 ? st.climbed : st.descended, a.species, Math.abs(dh));
    }
    const d = waterDepth(state, a.x, a.y);
    const key = `${a.species}:${d <= 0 ? 'dry' : d < SWIM_M ? 'wade' : d < DEEP_WATER_M ? 'swim' : 'deep'}:${tide}`;
    tally(st.water, key);
    tally(st.waterDrag, key, mediumDrag(state, a));
    if (a.species === 'human' && d >= IMMERSED_M) st.humanImmersed++;
  }
}
