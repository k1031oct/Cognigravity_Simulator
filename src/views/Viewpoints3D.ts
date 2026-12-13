/**
 * 3D の視点の求め方（画面の視点プリセットと、測定の撮影 scripts/inspection/shoot3d.ts が共有する）
 *
 * - 集落：その時点で建物（施設と住まい）が最も密集している所。各建物の周り CLUSTER_M に入る建物の数が最も多い所の、
 *   その建物たちの重心を中心にし、最も遠い建物までが画面に入る距離にする（施設と住まいの重心だけでは決めない）。
 * - 寄る：選んだ個体・プレイヤーの足元の地面へ寄る。
 * 場面（Scene3D）は読むだけで変えない。
 */

import type { Scene3D } from '../engine/render3d/Scene3D';

/** 集落：密集の中心を探す半径（m）と、画面に入れる範囲の下限（m） */
export const CLUSTER_M = 120;
export const MIN_FRAME_M = 60;
/** カメラの縦の画角（度。WorldRenderer3D と同じ） */
export const FOV = 50;

export const FACILITY_MODELS = new Set(['shrine', 'tavern', 'clinic', 'workshop', 'bellpost', 'market']);
export const isHomeModel = (m: string): boolean => m.startsWith('dwelling_');
export const isBuiltModel = (m: string): boolean => FACILITY_MODELS.has(m) || isHomeModel(m);

export interface DenseBuilt {
  cx: number;
  cy: number;
  cz: number;
  extentM: number;
}

/** 建物が最も密集している所（建物がなければ null） */
export function densestBuilt(scene: Scene3D, sizeM: number): DenseBuilt | null {
  const built = scene.places.filter((p) => isBuiltModel(p.model));
  if (built.length === 0) return null;
  const r = CLUSTER_M / sizeM;
  let best = built[0];
  let bestN = -1;
  for (const p of built) {
    let n = 0;
    for (const q of built) if (Math.hypot(p.x - q.x, p.y - q.y) <= r) n++;
    if (n > bestN) {
      bestN = n;
      best = p;
    }
  }
  const near = built.filter((q) => Math.hypot(best.x - q.x, best.y - q.y) <= r);
  const cx = near.reduce((a, p) => a + p.x, 0) / near.length;
  const cy = near.reduce((a, p) => a + p.y, 0) / near.length;
  const cz = near.reduce((a, p) => a + p.z, 0) / near.length;
  // 建物が画面に入る範囲：重心から最も遠い建物までの距離（建物の大きさを足す）
  const extentM = Math.max(MIN_FRAME_M, ...near.map((p) => Math.hypot(p.x - cx, p.y - cy) * sizeM + Math.max(p.widthM, p.depthM)));
  return { cx, cy, cz, extentM };
}

/** 範囲（半径 extentM）が縦の画角に収まるカメラの距離（少し余白） */
export const frameDistance = (extentM: number): number => (extentM * 1.25) / Math.tan(((FOV / 2) * Math.PI) / 180);

/** 正規化座標の地面の高さ（海の上なら海面） */
export function groundAt(scene: Scene3D, nx: number, ny: number): number {
  const t = scene.terrain;
  const c = Math.max(0, Math.min(t.cols - 1, Math.floor(nx * t.cols)));
  const r = Math.max(0, Math.min(t.rows - 1, Math.floor(ny * t.rows)));
  return Math.max(t.height[r * t.cols + c] ?? 0, scene.sea.level);
}
