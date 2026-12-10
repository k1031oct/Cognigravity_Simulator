/**
 * 6帯域のバイオーム（docs/ecosystem-biome-threats-spec-2026-12-10.md 2節）
 *
 * 帯域は硬い境界ではなく、標高・潮位・霧と濁りの濃さ・塩分の環境勾配が重なったところとして置く。
 * 世界の縦（y：0 が山頂、1 が外洋）に沿って勾配が変わり、各帯域はその勾配の重なりの中心を持つ。
 * 隣り合う帯域は境目の前後で重なり（エコトーン）、そこでは両方の種が出会う（bandWeights）。
 *
 * 従来の3領域（山・潮間帯=汽水・海）はそのまま帯域の組として残る：山 = 1+2、汽水 = 3+4、海 = 5+6。
 * 人・海と山の民の振る舞い（WorldAgent.getZone）は3領域のまま。
 */

import type { EcoZone } from './ecologyAndIndustries';

export type BandId = 1 | 2 | 3 | 4 | 5 | 6;
export const BANDS: readonly BandId[] = [1, 2, 3, 4, 5, 6];

export interface BandDefinition {
  id: BandId;
  label: string;
  /** 属する従来の領域 */
  zone: EcoZone;
  /** 帯域の y の範囲 [上端, 下端)（勾配の重なりの中心域） */
  y: [number, number];
  /** 人の手の届きやすさ（採取の配分に掛かる。山頂と外洋は遠い） */
  access: number;
}

export const BAND_DEFINITIONS: Record<BandId, BandDefinition> = {
  1: { id: 1, label: '結晶峰・古岩帯', zone: 'yama', y: [0, 0.14], access: 0.4 },
  2: { id: 2, label: '霧樹林・渓谷帯', zone: 'yama', y: [0.14, 0.28], access: 0.8 },
  3: { id: 3, label: '沖積平野・境界草原', zone: 'kisui', y: [0.28, 0.5], access: 1.2 },
  4: { id: 4, label: '潮汐の坩堝', zone: 'kisui', y: [0.5, 0.68], access: 1.1 },
  5: { id: 5, label: '珊瑚棚・発光藻場', zone: 'umi', y: [0.68, 0.84], access: 0.9 },
  6: { id: 6, label: '深淵海溝・外洋', zone: 'umi', y: [0.84, 1.01], access: 0.3 },
};

/** 隣の帯域と重なる幅（境目の前後） */
const ECOTONE_HALF_WIDTH = 0.03;

/** 位置の帯域（勾配の重なりの中心で決める） */
export function bandAt(y: number): BandId {
  for (const b of BANDS) if (y < BAND_DEFINITIONS[b].y[1]) return b;
  return 6;
}

export function bandZone(b: BandId): EcoZone {
  return BAND_DEFINITIONS[b].zone;
}

/**
 * 位置での帯域ごとの重み（合計1）。境目の前後 ECOTONE_HALF_WIDTH では隣の帯域と分け合う（エコトーン）
 */
export function bandWeights(y: number): Partial<Record<BandId, number>> {
  const b = bandAt(y);
  const [top, bottom] = BAND_DEFINITIONS[b].y;
  const out: Partial<Record<BandId, number>> = { [b]: 1 };
  if (b > 1 && y - top < ECOTONE_HALF_WIDTH) {
    const share = 0.5 * (1 - (y - top) / ECOTONE_HALF_WIDTH);
    out[(b - 1) as BandId] = share;
    out[b] = 1 - share;
  } else if (b < 6 && bottom - y < ECOTONE_HALF_WIDTH) {
    const share = 0.5 * (1 - (bottom - y) / ECOTONE_HALF_WIDTH);
    out[(b + 1) as BandId] = share;
    out[b] = 1 - share;
  }
  return out;
}

/** 帯域の中心の y */
export function bandCenterY(b: BandId): number {
  const [top, bottom] = BAND_DEFINITIONS[b].y;
  return (top + Math.min(1, bottom)) / 2;
}
