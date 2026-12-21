/**
 * 6帯域のバイオーム（docs/ecosystem-biome-threats-spec-2026-12-10.md 2節）
 *
 * 帯域は硬い境界ではなく、標高・潮位・霧と濁りの濃さ・塩分の環境勾配が重なったところとして置く。
 * 2026-12-22 から、帯域は y ではなく地形から引く：場所の地形の段（標高。0 山頂〜1 外洋）と水（海・川）への近さで決まる
 * （正本は models/Geography の classifyBiome。場所の帯域は Geography.bandAt(x, y)）。ここには帯域ごとの段の範囲と性質だけを置く。
 * 隣り合う帯域は境目の前後で重なり（エコトーン）、そこでは両方の種が出会う（Geography.bandWeights）。
 *
 * 従来の3領域（山・潮間帯=汽水・海）はそのまま帯域の組として残る：山 = 1+2、汽水 = 3+4、海 = 5+6。
 * 人・海と山の民の振る舞い（WorldAgent.getZone）は3領域のまま（領域は場所の帯域から引く）。
 */

import type { EcoZone } from './ecologyAndIndustries';

export type BandId = 1 | 2 | 3 | 4 | 5 | 6;
export const BANDS: readonly BandId[] = [1, 2, 3, 4, 5, 6];

export interface BandDefinition {
  id: BandId;
  label: string;
  /** 属する従来の領域 */
  zone: EcoZone;
  /** 帯域の地形の段の範囲 [上端, 下端)（標高の勾配の重なりの中心域。以前の y の範囲と同じ値） */
  level: [number, number];
  /** 人の手の届きやすさ（採取の配分に掛かる。山頂と外洋は遠い） */
  access: number;
}

export const BAND_DEFINITIONS: Record<BandId, BandDefinition> = {
  1: { id: 1, label: '結晶峰・古岩帯', zone: 'yama', level: [0, 0.14], access: 0.4 },
  2: { id: 2, label: '霧樹林・渓谷帯', zone: 'yama', level: [0.14, 0.28], access: 0.8 },
  3: { id: 3, label: '沖積平野・境界草原', zone: 'kisui', level: [0.28, 0.5], access: 1.2 },
  4: { id: 4, label: '潮汐の坩堝', zone: 'kisui', level: [0.5, 0.68], access: 1.1 },
  5: { id: 5, label: '珊瑚棚・発光藻場', zone: 'umi', level: [0.68, 0.84], access: 0.9 },
  6: { id: 6, label: '深淵海溝・外洋', zone: 'umi', level: [0.84, 1.01], access: 0.3 },
};

export function bandZone(b: BandId): EcoZone {
  return BAND_DEFINITIONS[b].zone;
}
