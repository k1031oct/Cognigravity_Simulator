/**
 * 始まりの土地（故郷）の置き場所の候補と点（2026-12-24 地理の再構築）。広さは1単位四方（約37 km²）。
 *
 * 民の生活が成り立つ条件だけで比べる。4つの点（どれも 0〜1）の合計が最も高い所を使う（重みは付けない）：
 *  - reach：山の民の故郷の段 0.15 と海の民の故郷の段 0.88 が、同じ列（南北の線）でどれだけ近いか。列ごとの 1単位÷2つの間の長さ（1 まで）の平均。
 *    離れているほど故郷・食べる所・越境の先が土地の外へ出る。民の行き先は「本人の今いる所から四方で最も近い、その段の地形」だが、この点は列（南北の線）で測ったまま
 *  - food：食べ物の帯（6つの帯域）の面積の偏りのなさ（どの帯域も同じ広さなら 1）
 *  - water：川か湖から 1 km 以内の陸の割合
 *  - shelter：洞窟の種類（鍾乳洞・海食洞・珊瑚・海溝）のうち、この土地にあるものの割合
 */

import { WORLD_SPAN } from '../../data/worldScale';
import { GEO_COLS, GEO_PER_X, GEO_PER_Y, distanceFrom, markWhere } from './GeoGrid';
import type { CaveSite } from './PlaceTraits';

export interface HomelandSite {
  x: number;
  y: number;
  score: number;
  reach: number;
  food: number;
  water: number;
  shelter: number;
}

/** 候補の間（1単位の8分の1＝約760 m） */
const STEP = 1 / 8;
/** 世界の縁から離す（縁の内の「外側の地形」へも広がれるように1単位） */
const MARGIN = 1;
const HIGH_LEVEL = 0.15;
const DEEP_LEVEL = 0.88;
const WATER_M = 1000;
/** 報告に残す候補の数 */
const KEEP = 8;

export function rankHomelands(g: {
  level: Float32Array; elevation: Float32Array; sea: Uint8Array; river: Uint8Array; lakeDepth: Float32Array; band: Uint8Array; caves: readonly CaveSite[];
}): HomelandSite[] {
  // 8分の1単位の升ごとに先に数えておく
  const n = WORLD_SPAN / STEP;
  const cw = GEO_PER_X * STEP;
  const ch = GEO_PER_Y * STEP;
  const bands = new Float64Array(n * n * 7);
  const wet = new Float64Array(n * n);
  const land = new Float64Array(n * n);
  const near = waterNear(g);
  for (let i = 0; i < g.band.length; i++) {
    const q = Math.floor(Math.floor(i / GEO_COLS) / ch) * n + Math.floor((i % GEO_COLS) / cw);
    bands[q * 7 + g.band[i]]++;
    if (g.sea[i]) continue;
    land[q]++;
    wet[q] += near[i];
  }
  const kinds = new Uint8Array(n * n);
  const BIT = { karst: 1, sea: 2, coral: 4, trench: 8 };
  for (const c of g.caves) kinds[Math.floor(c.y / STEP) * n + Math.floor(c.x / STEP)] |= BIT[c.kind];
  const rows = g.level.length / GEO_COLS;
  // 列 c で、土地の中ほどから見て最も近い海岸の側：深みの段へ初めて届く行と、その北で高い段にある最も近い行との間
  const spanShare = (c: number, r0: number): number => {
    const mid = r0 + GEO_PER_Y / 2;
    let deep = -1;
    for (let r = Math.floor(mid); r < rows; r++)
      if (g.level[r * GEO_COLS + c] >= DEEP_LEVEL) {
        deep = r;
        break;
      }
    if (deep < 0) return 0;
    for (let r = deep; r >= 0; r--) if (g.level[r * GEO_COLS + c] <= HIGH_LEVEL) return Math.min(1, GEO_PER_Y / (deep - r));
    return 0;
  };
  const out: HomelandSite[] = [];
  const w = 1 / STEP;
  for (let r = MARGIN * w; r <= (WORLD_SPAN - MARGIN - 1) * w; r++)
    for (let c = MARGIN * w; c <= (WORLD_SPAN - MARGIN - 1) * w; c++) {
      const area = new Float64Array(7);
      let wetN = 0;
      let landN = 0;
      let kind = 0;
      for (let y = 0; y < w; y++)
        for (let x = 0; x < w; x++) {
          const q = (r + y) * n + c + x;
          for (let b = 1; b <= 6; b++) area[b] += bands[q * 7 + b];
          wetN += wet[q];
          landN += land[q];
          kind |= kinds[q];
        }
      const total = GEO_PER_X * GEO_PER_Y;
      if (landN === 0 || landN === total) continue;
      let food = 0;
      for (let b = 1; b <= 6; b++) food += Math.min(area[b] / total, 1 / 6);
      const water = wetN / landN;
      const shelter = ((kind & 1) + ((kind >> 1) & 1) + ((kind >> 2) & 1) + ((kind >> 3) & 1)) / 4;
      let reach = 0;
      for (let x = 2; x < GEO_PER_X; x += 4) reach += (4 / GEO_PER_X) * spanShare(c * cw + x, r * ch);
      out.push({ x: c * STEP, y: r * STEP, score: reach + food + water + shelter, reach, food, water, shelter });
    }
  out.sort((a, b) => b.score - a.score || a.y - b.y || a.x - b.x);
  // 重なりの大きい隣の候補は、点の高い方だけを残す
  const kept: HomelandSite[] = [];
  for (const s of out) {
    if (kept.length >= KEEP) break;
    if (!kept.some((k) => Math.abs(k.x - s.x) < 0.5 && Math.abs(k.y - s.y) < 0.5)) kept.push(s);
  }
  return kept;
}

/** 川か湖から WATER_M 以内の升＝1 */
function waterNear(g: { river: Uint8Array; lakeDepth: Float32Array }): Uint8Array {
  const d = distanceFrom(markWhere((i) => g.river[i] === 1 || g.lakeDepth[i] > 0));
  return markWhere((i) => d[i] <= WATER_M);
}
