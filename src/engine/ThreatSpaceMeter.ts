/**
 * 脅威・空間の塊の置き換え（2026-12-20 その10）の測定の欄。外から数えるだけで、判断・移動・出現へは戻さない。
 * 欄は FamilyMeter.bumpFamily（result.family.counts）に接頭辞「脅威空間:」で置く。
 */
import type { SimulationWorldState } from '../models/WorldState';
import { bumpFamily } from './FamilyMeter';

export const TSQ = '脅威空間:';
export const bumpThreatSpace = (state: SimulationWorldState, k: string, n = 1): void => bumpFamily(state, TSQ + k, n);
