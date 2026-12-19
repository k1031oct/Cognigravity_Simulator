/**
 * 種族と母語ごとの感覚（docs/vision-coupling-spec-2026-12-12.md 4章。DATA_FLOW.md 7章）
 *
 * 海の民は目に頼らず音と振動で知り、霧にほとんど曇らない。山の民は遠くまで見え、一目で多くを受け取るが、霧に弱い。
 * 人間はその間で、特に強さはない。寄り言語の話者は母語の側へやや寄る。
 */

import type { Species } from '../models/types';
import type { LangId } from '../models/LanguageTypes';
import type { SeenKind } from '../models/SightTypes';

export interface Senses {
  /** 晴れた日に目が届く距離（m。ふつうの大きさのもの） */
  eyeM: number;
  /** いちばん濃い霧で縮む割合 */
  eyeFade: number;
  /** 音・振動で分かる距離（m）と、霧で縮む割合 */
  earM: number;
  earFade: number;
  /** 一度の見回しで受け取れるものの数・覚えておける数 */
  attention: number;
  memory: number;
}

const SPECIES_SENSES: Record<Species, Senses> = {
  human: { eyeM: 600, eyeFade: 0.75, earM: 60, earFade: 0.1, attention: 4, memory: 16 },
  highlander: { eyeM: 900, eyeFade: 0.9, earM: 60, earFade: 0.1, attention: 8, memory: 28 },
  abyssal: { eyeM: 200, eyeFade: 0.75, earM: 500, earFade: 0.08, attention: 4, memory: 16 },
};
/** 山寄り・海寄りの言葉を母語にする人間 */
const MOUNTAIN_TONGUE: Senses = { eyeM: 680, eyeFade: 0.78, earM: 60, earFade: 0.1, attention: 5, memory: 18 };
const SEA_TONGUE: Senses = { eyeM: 540, eyeFade: 0.75, earM: 260, earFade: 0.1, attention: 4, memory: 16 };

/** 既存の感覚の定義のうち、いちばん遠い耳（m）。候補を探す半径にだけ使う（判断の距離ではない） */
export const MAX_EAR_M = Math.max(...Object.values(SPECIES_SENSES).map((v) => v.earM), MOUNTAIN_TONGUE.earM, SEA_TONGUE.earM);

export function sensesOf(a: { species: Species; tongue: LangId }): Senses {
  if (a.species !== 'human') return SPECIES_SENSES[a.species];
  return a.tongue === 1 ? MOUNTAIN_TONGUE : a.tongue === 3 ? SEA_TONGUE : SPECIES_SENSES.human;
}

/** ものの見つけやすさ（目の届く距離の倍率）・立てる音の届きやすさ（0 は音がしない）・地面からの高さ（m。間の地面に隠れるかどうか） */
export const SEEN_SIZE: Record<SeenKind, { eye: number; ear: number; tall: number }> = {
  settlement: { eye: 2, ear: 1.5, tall: 12 },
  market: { eye: 1.3, ear: 1.5, tall: 6 },
  facility: { eye: 1.3, ear: 1, tall: 6 },
  crowd: { eye: 1.2, ear: 1.5, tall: 3 },
  cave: { eye: 1, ear: 0.6, tall: 1 },
  ruin: { eye: 1, ear: 0, tall: 4 },
  home: { eye: 0.8, ear: 0, tall: 4 },
  person: { eye: 0.7, ear: 0.8, tall: 2 },
  road: { eye: 0.4, ear: 0, tall: 0 },
};
