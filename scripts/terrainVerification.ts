/**
 * 地形の高さと海の深さの場面検証（docs/terrain-height-spec-2026-12-12.md。DATA_FLOW.md 7章）
 *
 * - 地形はシードで決まり、帯域の並びどおりに山から海溝へ下がる
 * - 登りは重く疲れ、下りは軽い。山の民は登りに強い。道中の費えも登りで増える
 * - 尾根では遠くまで、窪地では近くまで見える。間の丘は視界を遮るが、音は遮らない
 * - 潮が満ちれば潮間帯の低い所が水に浸かり、引けば出る。海の民は水の中で軽く、人間は重い
 */

import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import type { Species } from '../src/models/types';
import { SeededRandom } from '../src/utils/prng';
import { GROUND_COLS, GROUND_ROWS, coarseIndex, groundIndex } from '../src/models/SpaceTypes';
import { BANDS } from '../src/data/biomes';
import { bandMidPoint, homelandAtLevel, homelandX, useGeography } from '../src/models/Geography';
import { seaLevelOf } from '../src/data/terrain';
import { metersToNorm, WORLD_SPAN } from '../src/data/worldScale';
import { sightReach } from '../src/engine/space/Sight';
import { bodyPace, dragOf, spatialStep } from '../src/engine/space/SpatialMovement';
import { climbAlong, heightAt, hillyKm, isInWater } from '../src/engine/space/Terrain';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

function put(state: SimulationWorldState, species: Species, x: number, y: number): WorldAgent {
  const a = new WorldAgent(state.nextId++, species, x, y, state, new SeededRandom(3));
  a.spatial.sensed = true;
  a.spatial.cell = coarseIndex(x, y);
  state.agents.push(a);
  return a;
}

/** 始まりの土地（1単位四方）を東西に見る標本の数（以前の世界の1辺の地面の升の数） */
const SAMPLES = GROUND_COLS / WORLD_SPAN;

function shapeScenario(): void {
  const s = createInitialWorldState(1000);
  assert(JSON.stringify(s.space.terrain) === JSON.stringify(createInitialWorldState(1000).space.terrain), '同じシードの地形が一致しません');
  assert(JSON.stringify(s.space.terrain.height) !== JSON.stringify(createInitialWorldState(1148).space.terrain.height), '違うシードの地形が同じです');
  // 上で別のシードの世界を作ったので、読む地理をこの世界のものへ戻す
  useGeography(s.worldSeed);
  const means = BANDS.map((b) => {
    let sum = 0;
    for (let c = 0; c < SAMPLES; c++) {
      const p = bandMidPoint(homelandX((c + 0.5) / SAMPLES), b);
      sum += heightAt(s, p.x, p.y);
    }
    return sum / SAMPLES;
  });
  assert(means.every((h, i) => Number.isFinite(h) && (i === 0 || h < means[i - 1])), `帯域の並びどおりに低くなっていません（${means.map((h) => h.toFixed(1)).join('・')}）`);
  assert(means[3] > 0 && means[4] < seaLevelOf(0), '潮汐の坩堝が海の底、または珊瑚棚が陸になっています');
}

function slopeScenario(species: Species): { up: number; flat: number; down: number; upTired: number; downTired: number } {
  const state = createInitialWorldState(7);
  // x が増えるほど高い、勾配 0.3 の斜面
  state.space.terrain.height = state.space.terrain.height.map((_, i) => 20 + 0.3 * (((i % GROUND_COLS) + 0.5) / GROUND_COLS) * WORLD_SPAN * state.scale.sizeM);
  const walk = (dx: number, dy: number): { mul: number; tired: number } => {
    const a = put(state, species, 0.5, 0.4);
    const mul = spatialStep(state, a, dx, dy, 0.03).mul;
    // 歩みの疲れは、判断（spatialStep）ではなく動作の移動が進んだ暦の長さだけ積む。ここでは同じ歩みを1拍続けた分
    const before = a.energy;
    bodyPace(state, a, dx / 0.03, dy / 0.03, 0.03, 1, false);
    return { mul, tired: before - a.energy };
  };
  const up = walk(0.03, 0);
  const down = walk(-0.03, 0);
  const { up: climb } = climbAlong(state, 0.4, 0.4, 0.5, 0.4);
  assert(Math.abs(climb - 183) < 1, `道のりの登りの高さが合いません（${climb.toFixed(1)}m）`);
  assert(hillyKm(state, 0.61, 0.4, 0.4, 0.5, 0.4) > 0.61 && hillyKm(state, 0.61, 0.5, 0.4, 0.4, 0.4) < 0.61, '道中の費えが登りで増え下りで減っていません');
  return { up: up.mul, flat: walk(0, 0.03).mul, down: down.mul, upTired: up.tired, downTired: down.tired };
}

function sightScenario(): { ridge: number; plain: number; hollow: number; behind: number; heard: number } {
  const state = createInitialWorldState(7);
  const t = state.space.terrain;
  state.space.running = true;
  const d = metersToNorm(state.scale, 400);
  const reach = (vantage: number, species: Species = 'human'): number => {
    t.vantage.fill(vantage);
    return sightReach(state, put(state, species, 0.4, 0.45), 'facility', 0.4 + d, 0.45);
  };
  t.height.fill(10);
  const [ridge, plain, hollow] = [reach(1.5), reach(1), reach(0.6)];
  // 間に丘を置く
  for (let r = 0; r < GROUND_ROWS; r++) t.height[r * GROUND_COLS + (groundIndex(0.4 + d / 2, 0) % GROUND_COLS)] = 60;
  return { ridge, plain, hollow, behind: reach(1), heard: reach(1, 'abyssal') };
}

function tideScenario(): void {
  const state = createInitialWorldState(7);
  // 場所は始まりの土地の、以前 y で書いていた地形の段の所
  const at = (level: number): { x: number; y: number } => homelandAtLevel(homelandX(0.5), level);
  // 潮間帯の高さは地形ごとに違うので、段0.69（以前の置き場）から外へ順に、満潮で浸かり干潮で出る所を探す。なければ下で失敗する
  const near = Array.from({ length: 41 }, (_, i) => at(0.69 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.005));
  const p = near.find((q) => isInWater(state, q, 1) && !isInWater(state, q, 0)) ?? near[0];
  const drag = (species: Species, tide: number): number => {
    state.space.terrain.seaLevel = seaLevelOf(tide);
    return dragOf(state, put(state, species, p.x, p.y));
  };
  assert(isInWater(state, p, 1) && !isInWater(state, p, 0), '満潮で浸かり干潮で出る所がありません');
  assert(isInWater(state, at(0.9), 0) && !isInWater(state, at(0.45), 1), '深い海が干上がる、または平野が海に沈んでいます');
  assert(drag('abyssal', 1) < drag('abyssal', 0), '海の民が、潮の満ちた所で軽く動けていません');
  assert(drag('human', 1) > drag('human', 0), '人間が、潮の満ちた所で重くなっていません');
}

export function runTerrainVerification(): void {
  shapeScenario();
  const human = slopeScenario('human');
  const mountain = slopeScenario('highlander');
  const all = JSON.stringify({ human, mountain });
  assert(human.up < human.flat && human.down > human.flat && human.upTired > human.downTired, `登りが重く下りが軽くなっていません（${all}）`);
  assert(mountain.up / mountain.flat > human.up / human.flat, `山の民が登りに強くなっていません（${all}）`);
  const s = sightScenario();
  assert(s.ridge > s.plain && s.plain > s.hollow, `高い所で遠く、低い所で近くまで見える形になっていません（${JSON.stringify(s)}）`);
  assert(s.behind < s.plain * 0.5 && s.heard > s.behind, `丘が視界を遮らない、または音まで遮っています（${JSON.stringify(s)}）`);
  tideScenario();
  console.log('[OK] 地形の高さと海の深さの場面検証完了（帯域どおりの高さ・登りと下り・見晴らしと丘の陰・潮の満ち引きと水の重さ）');
}
