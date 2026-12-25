/** 撮影のページ：アプリと同じ 3D 描画（WorldRenderer3D）で、渡された場面を1枚描く */
import { WorldRenderer3D } from '../../src/views/WorldRenderer3D';
import { buildRenderPlan } from '../../src/engine/render3d/RenderPlan';
import { groundAt } from '../../src/views/Viewpoints3D';
import type { Scene3D } from '../../src/engine/render3d/Scene3D';

let r: WorldRenderer3D | null = null;
(window as unknown as { shot: unknown }).shot = (scene: Scene3D, seed: number, cam: { x: number; y: number; dist: number; el: number; az?: number } | null) => {
  if (!r) {
    const box = document.createElement('div');
    box.style.cssText = 'position:relative;width:1200px;height:760px';
    document.body.appendChild(box);
    r = new WorldRenderer3D(box, { preserveDrawingBuffer: true });
    r.canvas.style.display = 'block';
  }
  const plan = buildRenderPlan(scene, seed);
  // 地面の色は最短5秒ごとにしか塗り直さないので、場面を差し替えて撮る時は塗り直させる
  (r as unknown as { terrain: { paintedAt: number } }).terrain.paintedAt = -Infinity;
  r.apply(scene, plan);
  if (cam) r.lookAt(cam.x * plan.sizeM, cam.y * plan.sizeM, Math.max(groundAt(scene, cam.x, cam.y), scene.sea.level), cam.dist, cam.el, cam.az);
  else r.resetView();
  r.renderOnce();
  r.renderOnce();
  return { url: r.canvas.toDataURL('image/png'), stats: r.stats() };
};
