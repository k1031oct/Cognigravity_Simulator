/**
 * 3D の撮影（docs/3d-implementation-spec-2026-12-13.md）：アプリと同じ 3D 描画（views/WorldRenderer3D）で、終了時の場面を PNG にする
 *
 * writeReport.mjs が esbuild で 1 本の JS にまとめ、shoot.cjs（Electron の見えない窓）に読み込ませる。
 * window.draw3d(場面, 画素, 眺め) が画像の data URL を返す。世界には触らない。
 */
import { WorldRenderer3D } from '../../src/views/WorldRenderer3D';
import { buildRenderPlan } from '../../src/engine/render3d/RenderPlan';
import type { Scene3D } from '../../src/engine/render3d/Scene3D';

interface Shot {
  worldSeed: number;
  scene: Scene3D;
}

function draw3d(data: Shot, px: number, view: 'world' | 'town'): string {
  const box = document.createElement('div');
  box.style.cssText = `position:relative;width:${px}px;height:${Math.round(px * 0.62)}px`;
  document.body.appendChild(box);
  const r = new WorldRenderer3D(box, { preserveDrawingBuffer: true });
  r.canvas.style.display = 'block';
  const plan = buildRenderPlan(data.scene, data.worldSeed);
  r.apply(data.scene, plan);
  const s = plan.sizeM;
  if (view === 'town') {
    // 建物（施設・住まい）の重心を斜め上から見る
    const built = data.scene.places.filter((p) => !p.model.startsWith('cave') && p.model !== 'pit' && p.model !== 'ruin');
    const list = built.length ? built : data.scene.places;
    const cx = list.reduce((a, p) => a + p.x, 0) / Math.max(1, list.length);
    const cy = list.reduce((a, p) => a + p.y, 0) / Math.max(1, list.length);
    const cz = list.reduce((a, p) => a + p.z, 0) / Math.max(1, list.length);
    r.lookAt(cx * s, cy * s, cz, 420, 0.55);
  }
  r.renderOnce();
  const url = r.canvas.toDataURL('image/png');
  box.remove();
  return url;
}

(window as unknown as { draw3d: typeof draw3d }).draw3d = draw3d;
