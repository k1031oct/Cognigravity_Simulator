/** 撮影のページ：アプリと同じ 3D 描画（WorldRenderer3D）で、渡された場面を描く（showcaseShot.cjs が使う） */
import { WorldRenderer3D } from '../../src/views/WorldRenderer3D';
import { groundAt } from '../../src/views/Viewpoints3D';
import type { Scene3D } from '../../src/engine/render3d/Scene3D';

/** 撮影のために触る、描画器の中の値 */
interface Inner {
  rawScene: Scene3D;
  worldSeed: number;
  sizeM: number;
  cur: unknown;
  cover: { mesh: Record<string, { visible: boolean }> };
  terrain: { paintedAt: number };
  shared: { uTime: { value: number } };
  posesOf(s: Scene3D): unknown;
  applyFiltered(): void;
  act(alpha: number, now: number, dt: number): void;
}
export interface Cam {
  x: number;
  y: number;
  dist: number;
  el: number;
  az?: number;
  /** 足元の草を隠す */
  bare?: boolean;
}

let r: WorldRenderer3D | null = null;
let shown: Scene3D | null = null;
(window as unknown as { shot: unknown }).shot = (scene: Scene3D, seed: number, sizeM: number, cam: Cam | null, time = 40): { url: string; stats: unknown } => {
  if (!r) {
    const box = document.createElement('div');
    box.style.cssText = 'position:relative;width:1400px;height:860px';
    document.body.appendChild(box);
    r = new WorldRenderer3D(box, { preserveDrawingBuffer: true });
    r.canvas.style.display = 'block';
    r.resize();
  }
  const v = r as unknown as Inner;
  if (shown !== scene) {
    shown = scene;
    v.rawScene = scene;
    v.worldSeed = seed;
    v.sizeM = sizeM;
    v.cur = { tick: scene.tick, poses: v.posesOf(scene) };
    // 地面の色は最短5秒ごとにしか塗り直さないので、場面を差し替えて撮る時は塗り直させる
    v.terrain.paintedAt = -Infinity;
    v.applyFiltered();
  }
  if (cam) r.lookAt(cam.x * sizeM, cam.y * sizeM, Math.max(groundAt(scene, cam.x, cam.y), scene.sea.level), cam.dist, cam.el, cam.az);
  else r.resetView();
  for (const m of Object.values(v.cover.mesh)) m.visible = !cam?.bare;
  // 姿勢が落ち着くまで進めてから撮る
  v.shared.uTime.value = time;
  for (let i = 0; i < 60; i++) v.act(1, performance.now(), 0.1);
  return { url: r.capture(), stats: r.stats() };
};
