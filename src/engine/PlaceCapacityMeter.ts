/**
 * 砂絵・潮珀結節の場所ごとの容量（2026-12-20）の測定の欄。外から数えるだけで、判断・行動へは戻さない。
 * 欄は FamilyMeter.bumpFamily（result.family.counts）に接頭辞「場所の容量:」で置く。場所は粗い場の区画の番号（coarseIndex）。
 */
import type { SimulationWorldState } from '../models/WorldState';
import { bumpFamily } from './FamilyMeter';

export const PQ = '場所の容量:';

/** 砂絵：描けた／その場所の容量で描けなかった（経路ごと・場所ごと） */
export function noteSand(state: SimulationWorldState, path: string, place: number, drew: boolean): void {
  bumpFamily(state, `${PQ}砂絵:${drew ? '描けた' : 'その場所の容量で描けなかった'}:${path}:${place}`);
}

/** 潮珀：吐けた／その場所の容量で吐けなかった（場所ごと） */
export function noteShedAt(state: SimulationWorldState, place: number, shed: boolean): void {
  bumpFamily(state, `${PQ}潮珀:${shed ? '吐けた' : 'その場所の容量で吐けなかった'}:${place}`);
}

/** 深海結晶からの結節：浮かんだ／浮かぶ場所の容量で浮かばなかった（場所ごと） */
export function noteRise(state: SimulationWorldState, place: number, rose: boolean): void {
  bumpFamily(state, `${PQ}結節:${rose ? '深海結晶から浮かんだ' : '浮かぶ場所の容量で浮かばなかった'}:${place}`);
}
