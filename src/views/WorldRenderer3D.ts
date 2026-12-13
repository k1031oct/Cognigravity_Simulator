/**
 * 3D 描画（docs/3d-implementation-spec-2026-12-13.md）
 *
 * 3D化準備の場面（engine/render3d/Scene3D）と描画の組み立て（engine/render3d/RenderPlan）を three.js で描く。
 * - 地形：地面の升の高さ場を、帯域ごとの地表マテリアルの色で塗った面にする
 * - 海と潮：海面の高さそのものを面の高さにする（満ちれば岸の線が上がり、引けば干潟が出る）。波は風で高くなる
 * - 月：空の月を、月齢の欠け方と高さ・方位で置き、地上へ届く月の光を青白い光にする
 * - 濃霧：粗い層の升ごとの霧の濃さを、窪地に溜まる霧の塊（体積）と、見ている所の霧の距離で表す。色は昼の白・月夜の青白・闇夜の灰
 * - 生物 21 種・洞窟・遺跡・建物・住まい・人：形 × マテリアルの束（InstancedMesh）
 * HUD の数字は出さない。世界の状態は読むだけで変えない（描画の時間でシミュレーションは変わらない）。
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { SimulationWorldState } from '../models/WorldState';
import type { EnvClocks } from '../models/types';
import { buildScene3D, type Scene3D } from '../engine/render3d/Scene3D';
import { buildRenderPlan, type Prim, type RenderPlan, type PrimBatch } from '../engine/render3d/RenderPlan';
import { RENDER_MATERIALS, type RenderMaterial } from '../data/partMaterials';
import { paintMoon } from './MoonGlyph';
import { ALL_FILTER_KEYS, type DisplayFilter } from '../state/DisplayFilter';
import { densestBuilt, FACILITY_MODELS, frameDistance, groundAt, isBuiltModel, isHomeModel } from './Viewpoints3D';

/** 表示フィルターで場面を絞る（描くものを選ぶだけ。世界の状態と元の場面は変えない） */
function filterScene(scene: Scene3D, f: DisplayFilter): Scene3D {
  return {
    ...scene,
    creatures: f.has('threat') ? scene.creatures : scene.creatures.filter((c) => c.source === 'ledger'),
    places: f.has('structure') ? scene.places : scene.places.filter((p) => !isBuiltModel(p.model)),
    people: scene.people.filter((p) => f.has(p.species)),
  };
}

/** 場面を組み直す最短の間隔（ms）。シミュレーションが速く進んでも描画の重さを抑える */
const REBUILD_MS = 250;
/** 月を置く距離（m）と大きさ */
const MOON_DIST = 14000;
const MOON_SIZE = 900;

const geometryOf = (prim: Prim): THREE.BufferGeometry => {
  switch (prim) {
    case 'sphere':
      return new THREE.SphereGeometry(0.5, 12, 8);
    case 'box':
      return new THREE.BoxGeometry(1, 1, 1);
    case 'cone':
      return new THREE.ConeGeometry(0.5, 1, 8);
    case 'cylinder':
      return new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
    case 'disc':
      return new THREE.CylinderGeometry(0.5, 0.5, 1, 16);
  }
};

function materialOf(r: RenderMaterial): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color: new THREE.Color(r.color),
    roughness: r.roughness,
    metalness: r.metalness,
    emissive: new THREE.Color(r.emissive),
    emissiveIntensity: r.emissiveStrength,
  });
  if (r.translucency > 0.5) {
    m.transparent = true;
    m.opacity = 1 - 0.45 * r.translucency;
  }
  return m;
}

const mixColor = (a: string, b: string, t: number): THREE.Color => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));

export class WorldRenderer3D {
  readonly canvas: HTMLCanvasElement;
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly geometries = new Map<Prim, THREE.BufferGeometry>();
  private readonly meshes = new Map<string, { mesh: THREE.InstancedMesh; batch: PrimBatch }>();
  private terrain: THREE.Mesh | null = null;
  private terrainSum = NaN;
  private readonly sea: THREE.Mesh;
  private readonly seaBase: Float32Array;
  private readonly sun = new THREE.DirectionalLight('#fff4e0', 1);
  private readonly moonLight = new THREE.DirectionalLight('#a9bcff', 0);
  private readonly hemi = new THREE.HemisphereLight('#bcd4ff', '#3a3326', 0.4);
  private readonly moon: THREE.Sprite;
  private readonly moonCanvas = document.createElement('canvas');
  private readonly moonTexture: THREE.CanvasTexture;
  private fogBoxes: THREE.InstancedMesh[] = [];
  private data: { scene: Scene3D; plan: RenderPlan } | null = null;
  private sizeM = 6100;
  private visible = false;
  private framing = false;
  private lastBuild = 0;
  private pending: { world: SimulationWorldState; env: EnvClocks } | null = null;
  private pendingTimer: number | null = null;
  private boost = 1;
  private waveM = 0.3;
  private filter: DisplayFilter = new Set(ALL_FILTER_KEYS);
  private worldSeed = 0;
  /** 絞る前の場面（フィルターを変えた時に組み直す・視点の計算に使う） */
  private rawScene: Scene3D | null = null;
  /** ステータスなどで覆われている間は描かない */
  private suspended = false;

  constructor(container: HTMLElement, opts: { preserveDrawingBuffer?: boolean } = {}) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: opts.preserveDrawingBuffer ?? false });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.canvas = this.renderer.domElement;
    this.canvas.style.position = 'absolute';
    this.canvas.style.inset = '0';
    this.canvas.style.display = 'none';
    container.insertBefore(this.canvas, container.firstChild);

    this.camera = new THREE.PerspectiveCamera(50, 1, 0.5, 40000);
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 16000;
    this.resetView();

    this.scene.add(this.hemi, this.sun, this.sun.target, this.moonLight, this.moonLight.target);
    this.scene.fog = new THREE.FogExp2('#cfd6dd', 0);

    const seaGeo = new THREE.PlaneGeometry(1, 1, 64, 64);
    seaGeo.rotateX(-Math.PI / 2);
    this.seaBase = Float32Array.from(seaGeo.attributes.position.array as Float32Array);
    this.sea = new THREE.Mesh(
      seaGeo,
      new THREE.MeshStandardMaterial({ color: RENDER_MATERIALS.water.color, roughness: 0.18, metalness: 0.1, transparent: true, opacity: 0.8 })
    );
    this.scene.add(this.sea);

    this.moonCanvas.width = this.moonCanvas.height = 128;
    this.moonTexture = new THREE.CanvasTexture(this.moonCanvas);
    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.moonTexture, transparent: true, fog: false, depthWrite: false }));
    this.moon.scale.set(MOON_SIZE, MOON_SIZE, 1);
    this.scene.add(this.moon);

    this.controls.addEventListener('change', () => this.onCameraMove());
  }

  /** 全体を斜めから見る位置に戻す */
  resetView(): void {
    const s = this.sizeM;
    this.controls.target.set(s / 2, 0, s * 0.55);
    this.camera.position.set(s / 2, s * 0.55, s * 1.35);
    this.controls.update();
  }

  show(): void {
    if (this.visible) return;
    this.visible = true;
    this.canvas.style.display = 'block';
    this.resize();
    this.loop();
  }

  hide(): void {
    this.visible = false;
    this.canvas.style.display = 'none';
  }

  isVisible(): boolean {
    return this.visible;
  }

  resize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** 世界の状態から場面を組み直す（間引いて呼ぶ） */
  update(world: SimulationWorldState, env: EnvClocks): void {
    if (!this.visible) return;
    const now = performance.now();
    if (now - this.lastBuild < REBUILD_MS) {
      this.pending = { world, env };
      if (this.pendingTimer === null) {
        this.pendingTimer = window.setTimeout(() => {
          this.pendingTimer = null;
          const p = this.pending;
          this.pending = null;
          if (p) this.update(p.world, p.env);
        }, REBUILD_MS);
      }
      return;
    }
    this.lastBuild = now;
    this.worldSeed = world.worldSeed;
    this.rawScene = buildScene3D(world, env);
    this.applyFiltered();
  }

  /** 表示フィルターを変える（すぐに描き直す） */
  setFilter(filter: DisplayFilter): void {
    this.filter = new Set(filter);
    if (this.rawScene) this.applyFiltered();
  }

  private applyFiltered(): void {
    if (!this.rawScene) return;
    const scene = filterScene(this.rawScene, this.filter);
    this.apply(scene, buildRenderPlan(scene, this.worldSeed));
  }

  /** 覆われている間は描画の輪を止める（世界は進み続ける） */
  setSuspended(on: boolean): void {
    if (this.suspended === on) return;
    this.suspended = on;
    if (!on) this.loop();
  }

  /** 視点のプリセット：集落（建物が最も密集した所）。範囲内の施設・住まい・人の数を返す。建物がなければ null */
  viewSettlement(): { facilities: number; homes: number; people: number; rangeM: number } | null {
    const scene = this.rawScene;
    if (!scene) return null;
    const s = this.sizeM;
    const c = densestBuilt(scene, s);
    if (!c) return null;
    this.lookAt(c.cx * s, c.cy * s, c.cz, frameDistance(c.extentM), 0.55);
    const inRange = (x: number, y: number): boolean => Math.hypot(x - c.cx, y - c.cy) * s <= c.extentM;
    return {
      facilities: scene.places.filter((p) => FACILITY_MODELS.has(p.model) && inRange(p.x, p.y)).length,
      homes: scene.places.filter((p) => isHomeModel(p.model) && inRange(p.x, p.y)).length,
      people: scene.people.filter((p) => inRange(p.x, p.y)).length,
      rangeM: Math.round(c.extentM),
    };
  }

  /** 視点のプリセット：正規化座標の位置へ寄る（選んだ個体・プレイヤー） */
  viewFocus(nx: number, ny: number): void {
    const z = this.rawScene ? groundAt(this.rawScene, nx, ny) : 0;
    this.lookAt(nx * this.sizeM, ny * this.sizeM, z, 90, 0.6);
  }

  /** 組み立て済みの場面を描く（測定の撮影でも使う） */
  apply(scene: Scene3D, plan: RenderPlan): void {
    const first = this.data === null;
    this.data = { scene, plan };
    if (plan.sizeM !== this.sizeM) {
      this.sizeM = plan.sizeM;
      if (first) this.resetView();
    }
    this.applyTerrain(scene);
    this.applySeaSky(scene);
    this.applyFog(scene);
    this.applyBatches(plan);
  }

  /** 1枚だけ描く（撮影用） */
  renderOnce(): void {
    this.resize();
    this.controls.update();
    this.animate(0);
    this.renderer.render(this.scene, this.camera);
  }

  /** GPU の仕事が終わるまで待つ（1フレームの描画時間を測る時。1画素を読み戻すと、描き終わるまで待つ） */
  finish(): void {
    const gl = this.renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.pixel);
  }
  private readonly pixel = new Uint8Array(4);

  /** 直前の1フレームの数（撮影の測定用）：描画呼び出し・三角形・ピクセル比・カメラ・GPU の名前 */
  stats(): { calls: number; triangles: number; pixelRatio: number; camera: { distanceM: number; heightM: number; targetHeightM: number }; gpu: string } {
    const gl = this.renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      calls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      pixelRatio: this.renderer.getPixelRatio(),
      camera: {
        distanceM: this.camera.position.distanceTo(this.controls.target),
        heightM: this.camera.position.y,
        targetHeightM: this.controls.target.y,
      },
      gpu: ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER)),
    };
  }

  /** 描画の資源を手放す（撮影で何枚も描く時に、WebGL の文脈を溜めない） */
  dispose(): void {
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  /** カメラを置く（撮影用：見る所と、そこからの距離・高さの角度） */
  lookAt(x: number, z: number, y: number, dist: number, elevation: number, azimuth = Math.PI / 2): void {
    this.controls.target.set(x, y, z);
    this.camera.position.set(x + Math.cos(azimuth) * Math.cos(elevation) * dist, y + Math.sin(elevation) * dist, z + Math.sin(azimuth) * Math.cos(elevation) * dist);
    this.controls.update();
    this.onCameraMove();
  }

  /* ─────────── 地形 ─────────── */

  private applyTerrain(scene: Scene3D): void {
    const t = scene.terrain;
    let sum = 0;
    for (let i = 0; i < t.height.length; i += 7) sum += t.height[i] * (i + 1);
    if (this.terrain && sum === this.terrainSum) return;
    this.terrainSum = sum;
    const pos = new Float32Array(t.cols * t.rows * 3);
    const col = new Float32Array(t.cols * t.rows * 3);
    const tmp = new THREE.Color();
    for (let r = 0; r < t.rows; r++) {
      const surf = RENDER_MATERIALS[t.surfaces[r].material as keyof typeof RENDER_MATERIALS] ?? RENDER_MATERIALS.stone;
      for (let c = 0; c < t.cols; c++) {
        const i = r * t.cols + c;
        const h = t.height[i];
        pos[i * 3] = (c + 0.5) * t.cellWM;
        pos[i * 3 + 1] = h;
        pos[i * 3 + 2] = (r + 0.5) * t.cellHM;
        // 高い所は明るく、深い所は暗く
        tmp.set(surf.color).multiplyScalar(0.75 + 0.35 * Math.max(-1, Math.min(1, h / 500)));
        col[i * 3] = tmp.r;
        col[i * 3 + 1] = tmp.g;
        col[i * 3 + 2] = tmp.b;
      }
    }
    const idx: number[] = [];
    for (let r = 0; r < t.rows - 1; r++) {
      for (let c = 0; c < t.cols - 1; c++) {
        const a = r * t.cols + c;
        idx.push(a, a + t.cols, a + 1, a + 1, a + t.cols, a + t.cols + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    if (this.terrain) {
      this.terrain.geometry.dispose();
      this.terrain.geometry = g;
    } else {
      this.terrain = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }));
      this.scene.add(this.terrain);
    }
  }

  /* ─────────── 海・空・月 ─────────── */

  private applySeaSky(scene: Scene3D): void {
    const { sea } = scene;
    // 「月と夜の暗さ」を隠すと、昼の明るさで描く（月は出さない）
    const nightOn = this.filter.has('night');
    const sky = nightOn ? scene.sky : { ...scene.sky, daylight: 1, moonlight: 0, sunAltitude: Math.max(30, scene.sky.sunAltitude) };
    const s = this.sizeM;
    this.sea.scale.set(s * 3, 1, s * 3);
    this.sea.position.set(s / 2, sea.level, s / 2);
    this.sea.visible = this.filter.has('tide');
    this.waveM = sea.waveM;
    const seaMat = this.sea.material as THREE.MeshStandardMaterial;
    seaMat.color = mixColor('#08151f', RENDER_MATERIALS.water.color, 0.25 + 0.75 * sky.daylight);

    // 空の明るさ：昼の青・夕暮れ・月夜・闇夜
    const night = mixColor('#03050a', '#111a2e', sky.moonlight * 2);
    const bg = night.lerp(new THREE.Color('#8fb6d8'), sky.daylight);
    this.scene.background = bg;

    const dir = (alt: number, az: number, d: number): THREE.Vector3 => {
      const a = (alt * Math.PI) / 180;
      // 方位 0 = 山の側（Z の負）、π = 海の側（Z の正）
      return new THREE.Vector3(s / 2 + Math.sin(az) * Math.cos(a) * d, Math.sin(a) * d, s / 2 - Math.cos(az) * Math.cos(a) * d);
    };
    // 日：山（東）から昇り海（西）へ沈む
    const sunAz = nightOn ? (((sky.gameHour - 12) / 24 + 0.25) % 1) * Math.PI * 2 : Math.PI / 2;
    this.sun.position.copy(dir(Math.max(2, sky.sunAltitude), sunAz, s));
    this.sun.target.position.set(s / 2, 0, s / 2);
    this.sun.intensity = 2.2 * sky.daylight;
    this.moonLight.position.copy(dir(Math.max(2, sky.moonAltitude), sky.moonAzimuth, s));
    this.moonLight.target.position.set(s / 2, 0, s / 2);
    this.moonLight.intensity = 1.1 * sky.moonlight;
    this.hemi.intensity = 0.12 + 0.55 * sky.daylight + 0.25 * sky.moonlight;

    // 月：欠け方は月齢で描き、沈んでいれば見せない。霧で霞む
    const ctx = this.moonCanvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 128, 128);
      paintMoon(ctx, 64, 64, 58, sky.moonPhase);
      this.moonTexture.needsUpdate = true;
    }
    this.moon.visible = nightOn && sky.moonAltitude > -2;
    this.moon.position.copy(dir(sky.moonAltitude, sky.moonAzimuth, MOON_DIST));
    const meanMist = scene.fog.density.reduce((a, v) => a + v, 0) / Math.max(1, scene.fog.density.length);
    (this.moon.material as THREE.SpriteMaterial).opacity = Math.max(0.15, (1 - 0.8 * meanMist) * (1 - 0.7 * sky.daylight));
  }

  /* ─────────── 霧 ─────────── */

  private applyFog(scene: Scene3D): void {
    const f = scene.fog;
    const fogColor = new THREE.Color(f.color);
    (this.scene.fog as THREE.FogExp2).color = fogColor;
    // 霧の塊：濃さを 4 段にまとめ、段ごとに透け具合の違う箱を升に置く（升の地面から溜まる高さまで）
    const levels = [0.2, 0.45, 0.7, 0.9];
    if (this.fogBoxes.length === 0) {
      const geo = new THREE.BoxGeometry(1, 1, 1);
      this.fogBoxes = levels.map((_, k) => {
        const m = new THREE.MeshBasicMaterial({ color: fogColor, transparent: true, opacity: 0.035 + 0.045 * k, depthWrite: false });
        const mesh = new THREE.InstancedMesh(geo, m, f.cols * f.rows);
        mesh.frustumCulled = false;
        this.scene.add(mesh);
        return mesh;
      });
    }
    const t = scene.terrain;
    const cw = this.sizeM / f.cols;
    const ch = this.sizeM / f.rows;
    const counts = levels.map(() => 0);
    const mtx = new THREE.Matrix4();
    for (let r = 0; r < f.rows; r++) {
      for (let c = 0; c < f.cols; c++) {
        const d = f.density[r * f.cols + c];
        let k = -1;
        for (let i = 0; i < levels.length; i++) if (d >= levels[i]) k = i;
        if (k < 0) continue;
        // 升の地面の高さ（地面の升 3×3 の平均）と、海の上なら海面
        const gc = Math.min(t.cols - 1, Math.floor((c + 0.5) * (t.cols / f.cols)));
        const gr = Math.min(t.rows - 1, Math.floor((r + 0.5) * (t.rows / f.rows)));
        const ground = Math.max(t.height[gr * t.cols + gc], scene.sea.level);
        const top = f.layerTopM * (0.4 + 0.6 * d);
        mtx.makeScale(cw, top, ch).setPosition((c + 0.5) * cw, ground + top / 2, (r + 0.5) * ch);
        this.fogBoxes[k].setMatrixAt(counts[k]++, mtx);
      }
    }
    const mistOn = this.filter.has('mist');
    this.fogBoxes.forEach((m, k) => {
      m.visible = mistOn;
      m.count = counts[k];
      m.instanceMatrix.needsUpdate = true;
      (m.material as THREE.MeshBasicMaterial).color = fogColor;
    });
    this.updateLocalFog();
  }

  /** 見ている所の霧の濃さで、そこから先の見通し（指数の霧）を決める */
  private updateLocalFog(): void {
    if (!this.data) return;
    const f = this.data.scene.fog;
    const tx = this.controls.target.x / this.sizeM;
    const tz = this.controls.target.z / this.sizeM;
    const c = Math.max(0, Math.min(f.cols - 1, Math.floor(tx * f.cols)));
    const r = Math.max(0, Math.min(f.rows - 1, Math.floor(tz * f.rows)));
    const m = f.density[r * f.cols + c] ?? 0;
    const vis = 2000 * (1 - m) ** 2 + 15;
    // 遠くから見下ろしている時は霧で全部が隠れないように、カメラの距離で頭打ちにする
    const dist = this.camera.position.distanceTo(this.controls.target);
    if (!this.filter.has('mist')) {
      (this.scene.fog as THREE.FogExp2).density = 0;
      return;
    }
    (this.scene.fog as THREE.FogExp2).density = Math.min(1.6 / vis, 0.9 / Math.max(50, dist)) * (m > 0.05 ? 1 : 0.2);
  }

  /* ─────────── 生き物・場所・人 ─────────── */

  private applyBatches(plan: RenderPlan): void {
    const seen = new Set<string>();
    for (const b of plan.batches) {
      seen.add(b.key);
      let entry = this.meshes.get(b.key);
      if (!entry || entry.mesh.instanceMatrix.count < b.instances.length) {
        if (entry) {
          this.scene.remove(entry.mesh);
          entry.mesh.dispose();
        }
        let geo = this.geometries.get(b.prim);
        if (!geo) this.geometries.set(b.prim, (geo = geometryOf(b.prim)));
        const cap = Math.max(16, 1 << Math.ceil(Math.log2(b.instances.length + 1)));
        const mesh = new THREE.InstancedMesh(geo, entry ? (entry.mesh.material as THREE.Material) : materialOf(b.material), cap);
        mesh.frustumCulled = false;
        this.scene.add(mesh);
        entry = { mesh, batch: b };
        this.meshes.set(b.key, entry);
      }
      entry.batch = b;
    }
    for (const [k, e] of this.meshes) if (!seen.has(k)) e.mesh.count = 0;
    this.writeMatrices();
  }

  /** 遠くから見る時は生き物と人を大きく描く（足元を中心に拡大。場所は拡大しない） */
  private boostOf(): number {
    const d = this.camera.position.distanceTo(this.controls.target);
    return Math.max(1, Math.min(40, 2 ** Math.round(Math.log2(Math.max(1, d / 120)))));
  }

  private writeMatrices(): void {
    const boost = (this.boost = this.boostOf());
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler(0, 0, 0, 'YZX');
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    for (const { mesh, batch } of this.meshes.values()) {
      if (!this.data?.plan.batches.includes(batch)) continue;
      const k = batch.owner === 'place' ? 1 : boost;
      batch.instances.forEach((n, i) => {
        // three の yaw は +Y まわりで +X → -Z に回るので、+X → +Z（海の方）へは符号を返す
        e.set(0, -n.yaw, n.pitch);
        q.setFromEuler(e);
        p.set(n.ax + (n.x - n.ax) * k, n.ay + (n.y - n.ay) * k, n.az + (n.z - n.az) * k);
        s.set(n.sx * k, n.sy * k, n.sz * k);
        m.compose(p, q, s);
        mesh.setMatrixAt(i, m);
      });
      mesh.count = batch.instances.length;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private onCameraMove(): void {
    if (this.boostOf() !== this.boost) this.writeMatrices();
    this.updateLocalFog();
  }

  /* ─────────── 描画の輪 ─────────── */

  private animate(time: number): void {
    // 波：風が強いほど高い（描画の時間だけで動き、世界には触らない）
    const pos = this.sea.geometry.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const amp = this.waveM / 2;
    for (let i = 0; i < arr.length; i += 3) {
      const x = this.seaBase[i];
      const z = this.seaBase[i + 2];
      arr[i + 1] = amp * (Math.sin(x * 40 + time * 0.0011) + Math.sin(z * 55 + time * 0.0007)) * 0.5;
    }
    pos.needsUpdate = true;
  }

  private loop = (): void => {
    if (!this.visible || this.framing || this.suspended) return;
    this.framing = true;
    requestAnimationFrame((t) => {
      this.framing = false;
      if (!this.visible || this.suspended) return;
      this.controls.update();
      this.animate(t);
      this.renderer.render(this.scene, this.camera);
      this.loop();
    });
  };
}
