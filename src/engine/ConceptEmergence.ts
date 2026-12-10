/**
 * 概念の創発（第2段階。docs/learning-cycle-spec-2026-12-10.md 10〜11章）— 第1段階の検証後に実装する
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';

/** 薬草の蓄え場から薬草を取る（治療者の近くに蓄え場があれば） */
export function drawConceptHerbs(_state: SimulationWorldState, _healer: WorldAgent, _amount: number): boolean {
  return false;
}

export function processConcepts(_state: SimulationWorldState, _byId: Map<number, WorldAgent>): void {}
