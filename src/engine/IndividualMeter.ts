/**
 * 個体モデルの塊の置き換え（2026-12-20 その12）の測定の欄。外から数えるだけで、判断・移動・性質へは戻さない。
 * 欄は FamilyMeter.bumpFamily（result.family.counts）に接頭辞「個体:」で置く。
 */
import type { SimulationWorldState } from '../models/WorldState';
import { bumpFamily } from './FamilyMeter';

export const IDQ = '個体:';
export const bumpIndividual = (state: SimulationWorldState, k: string, n = 1): void => bumpFamily(state, IDQ + k, n);
