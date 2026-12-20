/**
 * 言動から W を推し量る仕組み（2026-12-20。WInference）の測定の欄。外から数えるだけで、判断へは戻さない。
 * 欄は FamilyMeter.bumpFamily（result.family.counts）に接頭辞「W推量:」で置く。
 * 推量と本物の W の差（wInferenceSummary）は終了時に読むだけ（測定のみ。判断へ戻さない）。
 */
import type { SimulationWorldState } from '../models/WorldState';
import { bumpFamily } from './FamilyMeter';

export const WI = 'W推量:';
export const noteWI = (state: SimulationWorldState, k: string, n = 1): void => bumpFamily(state, WI + k, n);

/** 差（4軸の絶対差の平均）の区切り */
const BINS = [0.05, 0.1, 0.2, 0.4, 0.8];
const binLabel = (d: number): string => {
  let lo = 0;
  for (const b of BINS) {
    if (d < b) return `${lo}-${b}`;
    lo = b;
  }
  return `${lo}-`;
};

export interface WInferenceSummary {
  /** 推量を持つ接触の記憶（相手が生きている分） */
  guesses: number;
  /** 推量を持つ接触の記憶のうち相手が世界にいない（亡くなった・記録の書き手） */
  guessesOfAbsent: number;
  /** 推量なしの接触の記憶 */
  noGuess: number;
  /** 差の分布（4軸の絶対差の平均） */
  bins: Record<string, number>;
  /** 軸ごとの絶対差の平均 */
  axisMean: [number, number, number, number];
  /** 推量と本物の W がすべての軸で一致（差 1e-9 未満） */
  exact: number;
  /** 比べるため、本人自身の W と相手の本物の W の差（同じ組で。推量が本人の W から始まることとの比較用） */
  selfBins: Record<string, number>;
}

/** 終了時（または標本の時点）の推量と本物の W の差（測定のみ） */
export function wInferenceSummary(state: SimulationWorldState): WInferenceSummary {
  const byId = new Map(state.agents.map((a) => [a.id, a]));
  const out: WInferenceSummary = { guesses: 0, guessesOfAbsent: 0, noGuess: 0, bins: {}, axisMean: [0, 0, 0, 0], exact: 0, selfBins: {} };
  for (const a of state.agents) {
    for (const c of a.contacts) {
      if (!c.guessW) {
        out.noGuess++;
        continue;
      }
      const o = byId.get(c.fromId);
      if (!o) {
        out.guessesOfAbsent++;
        continue;
      }
      out.guesses++;
      let d = 0;
      let ds = 0;
      for (let i = 0; i < 4; i++) {
        const e = Math.abs(c.guessW[i] - o.w[i]);
        out.axisMean[i] += e;
        d += e;
        ds += Math.abs(a.w[i] - o.w[i]);
      }
      if (d < 1e-9) out.exact++;
      const lb = binLabel(d / 4);
      out.bins[lb] = (out.bins[lb] ?? 0) + 1;
      const ls = binLabel(ds / 4);
      out.selfBins[ls] = (out.selfBins[ls] ?? 0) + 1;
    }
  }
  if (out.guesses > 0) for (let i = 0; i < 4; i++) out.axisMean[i] /= out.guesses;
  return out;
}
