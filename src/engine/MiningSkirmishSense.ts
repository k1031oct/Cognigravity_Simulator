/**
 * 鉱山の小競り合い（ConflictAndCommunityEngine.tryMiningSkirmish）の、奪い合いの激しさの見え方（2026-12-20 ユーザー判断5。項目5の残りA）。
 *
 * 以前は「鉱夫の数 ÷ 世界の結節の総数」（世界全体の鉱夫数と state.shiohakuNodes.length）で激しさを決めていた。
 * ここでは社会側の判断として、行為者本人が知覚できる量だけで決める：
 *  - その場所の鉱脈：行為者の目に入る鉱脈の数（既存の VeinSight.veinsInSight。見える距離 deedSee の3倍まで）
 *  - その場の鉱夫：行為者がいま知覚している他の鉱夫の数（既存の InterpreterSense.perceivesPerson）＋本人
 * 激しさ＝min(2, その場の鉱夫 ÷ 目に入る鉱脈)。式の形・上限 2・火種の足し 0.2 は従来のまま（量だけを局所へ置き換えた）。
 * 目に入る鉱脈がない・知覚している他の鉱夫がいない行為者は、奪い合いの場にいない（火種を溜めない）。
 * 新しい閾値・半径・確率はない。世界の鉱夫の数・世界の結節の総数・populationFactor は読まない。
 * 鉱夫かどうか（奪い合いに加わる者か）は従来の条件のまま（本人の職・本人の強欲・本人の鉱脈の噂の覚え）。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { perceivesPerson } from './InterpreterSense';
import { veinsInSight } from './VeinSight';
import { bumpFamily } from './FamilyMeter';

/** 測定の欄の接頭辞（FamilyMeter.bumpFamily。判断へは戻さない） */
export const MS = '鉱山の小競り合い:';
export const noteSkirmish = (state: SimulationWorldState, k: string, n = 1): void => bumpFamily(state, MS + k, n);

/** 行為者 a から見た奪い合いの場 */
export interface SkirmishSight {
  actor: WorldAgent;
  /** a がいま知覚している他の鉱夫（強欲の強い順。同じなら id の小さい順） */
  rivals: WorldAgent[];
  /** a の目に入る鉱脈の数 */
  veinsSeen: number;
  /** min(2, (1＋rivals) ÷ veinsSeen) */
  competition: number;
}

const greedier = (x: WorldAgent, y: WorldAgent): number => y.w[2] - x.w[2] || x.id - y.id;

/** 行為者 a の知覚から見た奪い合いの場。目に入る鉱脈か知覚した他の鉱夫がなければ null */
export function skirmishSightOf(state: SimulationWorldState, a: WorldAgent, miners: readonly WorldAgent[]): SkirmishSight | null {
  const veinsSeen = veinsInSight(state, a).length;
  if (veinsSeen === 0) return null;
  const rivals = miners.filter((o) => o !== a && perceivesPerson(state, a, o)).sort(greedier);
  if (rivals.length === 0) return null;
  return { actor: a, rivals, veinsSeen, competition: Math.min(2, (1 + rivals.length) / veinsSeen) };
}

/**
 * 奪い合いに踏み出す行為者：鉱夫のうち強欲の強い順（従来の pickPair と同じ順）に見て、
 * 本人の知覚で奪い合いの場にいる最初の者。いなければ null
 */
export function skirmishActor(state: SimulationWorldState, miners: readonly WorldAgent[]): SkirmishSight | null {
  for (const a of [...miners].sort(greedier)) {
    const s = skirmishSightOf(state, a, miners);
    if (s) return s;
  }
  return null;
}
