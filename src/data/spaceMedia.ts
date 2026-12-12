/**
 * 空間を満たす流体（docs/spatial-social-coupling-spec-2026-12-12.md。DATA_FLOW.md 7章）
 *
 * 6帯域（data/biomes.ts）ごとに違う流体を持つ。粗い層はこの値だけで計算の性格が変わる：
 * 山頂＝薄く速い冷気、谷＝重くたまる霧、平野＝ふつうの空気、潮間帯＝湿った泥の空気、珊瑚棚・深淵＝熱を保つ水。
 */

import type { BandId } from './biomes';
import type { Species } from '../models/types';

export interface MediumDefinition {
  label: string;
  /** 外の力に風・流れが追いつく速さ（1ティックあたり。薄い空気は速く、水は遅い） */
  mobility: number;
  /** 風・流れの強さの出やすさ */
  windGain: number;
  /** 霧律に対して霧がどれだけ立つか */
  mistGain: number;
  /** 霧の立つ・晴れる速さ（重い流体ほど遅く、霧が残る） */
  mistRate: number;
  /** 隣の升と混ざる速さ（霧・熱。熱の伝わりは heatRate） */
  mixing: number;
  /** 昼夜の熱の揺れの大きさと、追いつく速さ（水は揺れず、遅い） */
  heatSwing: number;
  heatRate: number;
  /** 動く重さ（種族ごと。1 がふつう。大きいほど進みにくい。水際では潮の深さに応じて 4 と 5・6 の間になる。engine/space/Terrain） */
  drag: Record<Species, number>;
}

export const SPACE_MEDIA: Record<BandId, MediumDefinition> = {
  1: { label: '薄い冷気', mobility: 0.5, windGain: 1.5, mistGain: 0.95, mistRate: 0.35, mixing: 0.1, heatSwing: 1, heatRate: 0.4, drag: { human: 1.12, abyssal: 1.15, highlander: 0.95 } },
  2: { label: '重い霧の空気', mobility: 0.15, windGain: 0.6, mistGain: 1.2, mistRate: 0.1, mixing: 0.04, heatSwing: 0.7, heatRate: 0.12, drag: { human: 1.12, abyssal: 1.15, highlander: 0.95 } },
  3: { label: '平野の空気', mobility: 0.3, windGain: 0.95, mistGain: 1.05, mistRate: 0.2, mixing: 0.08, heatSwing: 0.9, heatRate: 0.2, drag: { human: 1, abyssal: 1.08, highlander: 1 } },
  4: { label: '潮を含んだ空気', mobility: 0.25, windGain: 1.05, mistGain: 0.65, mistRate: 0.18, mixing: 0.08, heatSwing: 0.5, heatRate: 0.1, drag: { human: 1.06, abyssal: 1.12, highlander: 1.05 } },
  5: { label: '浅い海の水', mobility: 0.1, windGain: 0.7, mistGain: 0.3, mistRate: 0.15, mixing: 0.12, heatSwing: 0.2, heatRate: 0.04, drag: { human: 1.25, abyssal: 0.95, highlander: 1.2 } },
  6: { label: '深い海の水', mobility: 0.05, windGain: 0.4, mistGain: 0.2, mistRate: 0.1, mixing: 0.06, heatSwing: 0.05, heatRate: 0.02, drag: { human: 1.35, abyssal: 0.95, highlander: 1.3 } },
};

/** これより濃い霧では、見通しが利かない（霧の毒・曝露の濃霧と同じ線） */
export const THICK_MIST = 0.45;
/** これより強い風では、荷が煽られ声が流される */
export const ROUGH_WIND = 0.4;
