/**
 * 3D の撮影（docs/3d-implementation-spec-2026-12-13.md・docs/3d-perception-and-inspection-fix-2026-12-13.md）
 *
 * アプリと同じ 3D 描画（views/WorldRenderer3D）で、場面を PNG にする。
 * writeReport.mjs が esbuild で 1 本の JS にまとめ、shoot.cjs（Electron の見えない窓）に読み込ませる。
 * window.draw3d(場面, 画素, 眺め) が画像の data URL と、描画計画の組み立て時間・1フレームの描画時間・カメラ・数を返す。世界には触らない。
 */
import { WorldRenderer3D } from '../../src/views/WorldRenderer3D';
import { buildRenderPlan } from '../../src/engine/render3d/RenderPlan';
import type { Scene3D } from '../../src/engine/render3d/Scene3D';

interface Shot {
  worldSeed: number;
  scene: Scene3D;
}

/** 時間を測るフレーム：ウォームアップの後に測る枚数 */
const WARMUP_FRAMES = 2;
const MEASURE_FRAMES = 8;
/** 集落：密集の中心を探す半径（m）と、画面に入れる範囲の下限（m） */
const CLUSTER_M = 120;
const MIN_FRAME_M = 60;
/** カメラの縦の画角（度。WorldRenderer3D と同じ） */
const FOV = 50;

const FACILITY_MODELS = new Set(['shrine', 'tavern', 'clinic', 'workshop', 'bellpost', 'market']);
const isHome = (m: string): boolean => m.startsWith('dwelling_');

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor((s.length - 1) / 2)] : 0;
};
const p95 = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.ceil(s.length * 0.95) - 1)] : 0;
};

/** 終了時点で建物（施設と住まい）が最も密集している所：各建物の周り CLUSTER_M に入る建物の数が最も多い所の、その建物たちの重心 */
function densestBuilt(scene: Scene3D, sizeM: number) {
  const built = scene.places.filter((p) => FACILITY_MODELS.has(p.model) || isHome(p.model));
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

function draw3d(data: Shot, px: number, view: 'world' | 'town' | 'moonlit' | 'fog') {
  const h = Math.round(px * 0.62);
  const box = document.createElement('div');
  box.style.cssText = `position:relative;width:${px}px;height:${h}px`;
  document.body.appendChild(box);
  const r = new WorldRenderer3D(box, { preserveDrawingBuffer: true });
  r.canvas.style.display = 'block';
  const t0 = performance.now();
  const plan = buildRenderPlan(data.scene, data.worldSeed);
  const planMs = performance.now() - t0;
  r.apply(data.scene, plan);
  const s = plan.sizeM;
  let town: { facilities: number; homes: number; people: number; rangeM: number } | null = null;
  let townMissing = false;
  if (view === 'town') {
    const c = densestBuilt(data.scene, s);
    if (c) {
      // 画面の縦の画角に範囲（直径）が収まる距離（少し余白）。斜め上 0.55 rad から見る
      const dist = (c.extentM * 1.25) / Math.tan(((FOV / 2) * Math.PI) / 180);
      r.lookAt(c.cx * s, c.cy * s, c.cz, dist, 0.55);
      const inRange = (x: number, y: number): boolean => Math.hypot(x - c.cx, y - c.cy) * s <= c.extentM;
      town = {
        facilities: data.scene.places.filter((p) => FACILITY_MODELS.has(p.model) && inRange(p.x, p.y)).length,
        homes: data.scene.places.filter((p) => isHome(p.model) && inRange(p.x, p.y)).length,
        people: data.scene.people.filter((p) => inRange(p.x, p.y)).length,
        rangeM: Math.round(c.extentM),
      };
    } else townMissing = true;
  }
  const frame = (): number => {
    const a = performance.now();
    r.renderOnce();
    r.finish();
    return performance.now() - a;
  };
  for (let i = 0; i < WARMUP_FRAMES; i++) frame();
  const times: number[] = [];
  for (let i = 0; i < MEASURE_FRAMES; i++) times.push(frame());
  const stats = r.stats();
  const url = r.canvas.toDataURL('image/png');
  box.remove();
  r.dispose();
  return {
    url,
    planMs,
    frameMedianMs: median(times),
    frameP95Ms: p95(times),
    frames: MEASURE_FRAMES,
    warmup: WARMUP_FRAMES,
    widthPx: px,
    heightPx: h,
    pixelRatio: stats.pixelRatio,
    shapes: plan.batches.reduce((a, b) => a + b.instances.length, 0),
    batches: plan.batches.length,
    drawCalls: stats.calls,
    triangles: stats.triangles,
    camera: stats.camera,
    town,
    townMissing,
    renderer: stats.gpu,
  };
}

/** 失敗した時に、理由を撮影の側へ返す（Electron は窓の中の例外の中身を返さないため） */
function draw3dSafe(data: Shot, px: number, view: 'world' | 'town' | 'moonlit' | 'fog') {
  try {
    return draw3d(data, px, view);
  } catch (e) {
    return { error: String(e instanceof Error && e.stack ? e.stack : e) };
  }
}

(window as unknown as { draw3d: typeof draw3dSafe }).draw3d = draw3dSafe;
