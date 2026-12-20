/**
 * 情報・学習・概念・言語の塊の置き換え（2026-12-20 その11）の測定の欄。外から数えるだけで、判断・移動・知識へは戻さない。
 * 欄は FamilyMeter.bumpFamily（result.family.counts）に接頭辞「情報学習:」で置く。
 */
import type { SimulationWorldState } from '../models/WorldState';
import { bumpFamily } from './FamilyMeter';

export const ILQ = '情報学習:';
export const bumpInfoLearn = (state: SimulationWorldState, k: string, n = 1): void => bumpFamily(state, ILQ + k, n);
