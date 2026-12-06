/**
 * 生態系の更新と都市への物資供給（v3_5.md 第2節・第3節）
 *
 * MacroTick（ECOLOGY_MACRO_TICK ティック）ごとに
 *   1. 野生の動植物の自然繁殖・再定着
 *   2. 倉庫在庫の腐敗
 *   3. 人間による採取（一次産業）と塩蔵加工（二次産業）
 * を行う。
 *
 * 現段階の採取・加工は職業別の簡易モデル（各人間の役割から採取の手数を決める）。
 * 18職業の動的転職とサプライチェーン（v3_5.md 第3節）はこのファイルを拡張して実装する。
 */

import type { SimulationWorldState } from '../models/WorldState';
import {
  decayWarehouse,
  growEcosystem,
  harvestProduct,
} from '../models/EcosystemGrid';
import { ECOLOGY_MACRO_TICK, FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';

const MACRO_PER_DAY = FOOD_DAY_TICKS / ECOLOGY_MACRO_TICK;

/** 採取に専念する人間1人が1日に集められる生食料（群れが十分に濃い時） */
export const HARVEST_PER_GATHERER_DAY = 1.9;

/** 人間1人あたり1日に塩蔵できる生食料（各家庭の塩漬け・干物づくり） */
export const PRESERVE_PER_CAPITA_DAY = 0.7;

/** 役割ごとの採取への専念度（0〜1）。それ以外の役割は 0.3 */
const GATHER_SHARE_BY_ROLE: Record<string, number> = {
  '商人・採掘': 1.0,
  '量産職人': 0.5,
  '神殿・酒場': 0.3,
  '鈴守り': 0.3,
  '塩剥ぎ師': 0.3,
};

/** 毎ティック呼ぶ。MacroTick の境目でのみ生態系と供給を進める */
export function processEcologyAndSupply(
  state: SimulationWorldState,
  tideLevel: number,
  mistLevel: number
): void {
  if (state.tick % ECOLOGY_MACRO_TICK !== 0) return;

  growEcosystem(state.ecosystem, tideLevel, mistLevel);
  decayWarehouse(state.warehouse);

  // 不死の結晶兵は食べず働かないため、採取・塩蔵に加わらない
  const humans = state.agents.filter((a) => a.species === 'human' && !a.isLegend && !a.isImmortal);
  if (humans.length === 0) return;

  let gatherers = 0;
  for (const h of humans) gatherers += GATHER_SHARE_BY_ROLE[h.role] ?? 0.3;

  const wh = state.warehouse;
  wh.rawFood += harvestProduct(
    state.ecosystem,
    'rawFood',
    (gatherers * HARVEST_PER_GATHERER_DAY) / MACRO_PER_DAY
  );

  const preserved = Math.min(wh.rawFood, (humans.length * PRESERVE_PER_CAPITA_DAY) / MACRO_PER_DAY);
  wh.rawFood -= preserved;
  wh.preservedFood += preserved;
}
