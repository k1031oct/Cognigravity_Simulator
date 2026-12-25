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
 *
 * 観察再生とプレイヤー視点（docs/player-viewpoint-inspection-spec-2026-12-13.md）
 * - 観察再生（約 1 Tick／秒）では間引かずに Tick ごとに組み直し、前 Tick と現 Tick の同じ人・同じ脅威を id で対応付けて、
 *   位置・高さ・向きを描画のフレームで補間する（30FPS が上限）。誕生・消失・800m を超える移動は補間しない。
 *   重い台帳の群れは 12 Tick ごと（とフィルター・シードの変更時）だけ組み直し、場所・巣・人・脅威は Tick ごとに組む。
 * - プレイヤー視点：対象の足元から 1.6m の目の高さ・画角 65 度・実寸（遠景の拡大なし）。ドラッグで見回し、対象の身体だけ描かない。
 * 補間とカメラは描画だけで、世界の状態にも社会の判断にも渡さない。
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { SimulationWorldState } from '../models/WorldState';
import type { EnvClocks } from '../models/types';
import { buildScene3D, type CreatureInstance, type Scene3D } from '../engine/render3d/Scene3D';
import { buildRenderPlan, mergeRenderPlans, type Prim, type PrimInstance, type RenderPlan, type PrimBatch } from '../engine/render3d/RenderPlan';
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
/** 観察再生の 1 Tick（ms。SimulatorViewModel の OBS_TICK_MS と同じ）と、描画の上限（30FPS） */
const OBS_TICK_MS = 1000;
const OBS_FRAME_MS = 1000 / 30;
/** これより大きく動いた個体は補間せず、現 Tick の位置へ切り替える（m） */
const INTERP_MAX_M = 800;
/** 台帳の群れを組み直す間隔（Tick） */
const LEDGER_TICKS = 12;
/** プレイヤー視点：目の高さ（m）と画角（度）。通常の画角 */
export const POV_EYE_M = 1.6;
export const POV_FOV = 65;
const NORMAL_FOV = 50;

/** 動く個体の姿勢（世界の m：x 東西・y 高さ・z 山→海。向きは場面と同じ yaw） */
interface Pose {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/** 短い方の角度で a → b を補間する */
const lerpAngle = (a: number, b: number, t: number): number => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};
const median = (xs: number[]): number => {
  if (xs.length === 0) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};
const pct = (xs: number[], q: number): number => {
  if (xs.length === 0) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * q))];
};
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

  /* 観察再生：前 Tick と現 Tick の姿勢（id で対応付け）と、現 Tick を受け取った時刻 */
  private observe = false;
  private cur: { tick: number; poses: Map<string, Pose> } | null = null;
  private prev: Map<string, Pose> | null = null;
  private tickAt = 0;
  private interpDirty = false;
  private lastWorld: SimulationWorldState | null = null;
  private readonly lastYaw = new Map<string, number>();
  /** 台帳の群れ（12 Tick ごとに組み直して使い回す）と、その描画計画 */
  private ledger: { key: string; creatures: CreatureInstance[]; skipped: number; plan: RenderPlan | null } | null = null;
  /** 動く個体の形（補間とプレイヤー視点で書き直す所） */
  private dyn: { mesh: THREE.InstancedMesh; i: number; n: PrimInstance }[] = [];
  private lastAlpha = NaN;
  private lastFrameAt = 0;
  /* プレイヤー視点 */
  private pov: { id: number; lookYaw: number; lookPitch: number; baseYaw: number } | null = null;
  private lookDrag: { x: number; y: number; id: number } | null = null;
  /** 対象がいなくなってプレイヤー視点を終えた時に呼ぶ */
  onPovLost: (() => void) | null = null;
  /** 手動確認モード：直接動かしている人の今の位置（m。Tick の組み直しを待たずにカメラを置く） */
  private manualPose: { id: number; x: number; y: number; z: number } | null = null;
  /* 性能の数字（描画のフレームの時刻・描画にかかった時間・組み直しの時間） */
  private readonly perf = { frameAt: [] as number[], renderMs: [] as number[], rebuild: [] as { ms: number; ledger: boolean }[] };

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

    // プレイヤー視点の見回し（ドラッグ）。OrbitControls はその間止めている
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.pov) return;
      this.lookDrag = { x: e.clientX, y: e.clientY, id: e.pointerId };
      this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.pov || !this.lookDrag || this.lookDrag.id !== e.pointerId) return;
      this.lookBy(e.clientX - this.lookDrag.x, e.clientY - this.lookDrag.y);
      this.lookDrag.x = e.clientX;
      this.lookDrag.y = e.clientY;
    });
    const endDrag = (e: PointerEvent): void => {
      if (this.lookDrag?.id === e.pointerId) this.lookDrag = null;
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
  }

  /* ─────────── 観察再生と補間 ─────────── */

  /** 観察再生（約 1 Tick／秒）の間は、間引かずに Tick ごとに組み直して補間する */
  setObserve(on: boolean): void {
    if (this.observe === on) return;
    this.observe = on;
    this.resetInterp();
  }

  isObserving(): boolean {
    return this.observe;
  }

  /** 古い Tick との補間を捨て、現状態から始める（一時停止・再開・速度変更・創世・一括実行・プレイヤー投入の直後） */
  resetInterp(): void {
    this.prev = null;
    this.interpDirty = true;
    this.lastAlpha = NaN;
    if (this.dyn.length > 0) this.writeDynamic(1);
  }

  /** 場面から動く個体の姿勢を取り出す（絞る前の場面から。フィルターで隠した種族の人も追える） */
  private posesOf(scene: Scene3D): Map<string, Pose> {
    const s = this.sizeM;
    const out = new Map<string, Pose>();
    for (const p of scene.people) {
      const key = `p:${p.id}`;
      const yaw = p.heading ?? this.lastYaw.get(key) ?? 0;
      this.lastYaw.set(key, yaw);
      out.set(key, { x: p.x * s, y: p.z, z: p.y * s, yaw });
    }
    for (const c of scene.creatures) {
      if (c.source !== 'threat' || c.id === undefined) continue;
      out.set(`t:${c.id}`, { x: c.x * s, y: c.z, z: c.y * s, yaw: c.yaw });
    }
    return out;
  }

  /** 補間した姿勢（前 Tick がない・生まれた・800m を超えて動いた個体は現 Tick のまま） */
  private poseAt(key: string, alpha: number): Pose | null {
    const c = this.cur?.poses.get(key);
    if (!c) return null;
    const p = this.prev?.get(key);
    if (!p || alpha >= 1 || Math.hypot(c.x - p.x, c.z - p.z) > INTERP_MAX_M) return c;
    return {
      x: p.x + (c.x - p.x) * alpha,
      y: p.y + (c.y - p.y) * alpha,
      z: p.z + (c.z - p.z) * alpha,
      yaw: lerpAngle(p.yaw, c.yaw, alpha),
    };
  }

  private alphaNow(now = performance.now()): number {
    if (!this.observe || !this.prev) return 1;
    return Math.max(0, Math.min(1, (now - this.tickAt) / OBS_TICK_MS));
  }

  /** 観察再生：Tick ごとに組み直す（台帳の群れだけは 12 Tick ごと） */
  private updateObserved(world: SimulationWorldState, env: EnvClocks): void {
    const sameWorld = this.lastWorld === world;
    if (sameWorld && this.cur?.tick === world.motionTick && !this.interpDirty) return;
    const t0 = performance.now();
    const key = `${world.worldSeed}|${Math.floor(world.tick / LEDGER_TICKS)}`;
    let ledgerBuilt = false;
    if (!sameWorld || !this.ledger || this.ledger.key !== key) {
      this.rawScene = buildScene3D(world, env);
      const creatures = this.rawScene.creatures.filter((c) => c.source === 'ledger');
      this.ledger = { key, creatures, skipped: this.rawScene.skipped, plan: null };
      ledgerBuilt = true;
    } else {
      this.rawScene = buildScene3D(world, env, { ledger: this.ledger });
    }
    this.worldSeed = world.worldSeed;
    const poses = this.posesOf(this.rawScene);
    const follows = sameWorld && !this.interpDirty && this.cur !== null && this.cur.tick === world.motionTick - 1;
    this.prev = follows ? this.cur!.poses : null;
    this.cur = { tick: world.motionTick, poses };
    this.tickAt = performance.now();
    this.interpDirty = false;
    this.lastWorld = world;
    this.applyFiltered();
    this.pushPerf(this.perf.rebuild, { ms: performance.now() - t0, ledger: ledgerBuilt });
  }

  private pushPerf<T>(arr: T[], v: T): void {
    arr.push(v);
    if (arr.length > 600) arr.shift();
  }

  /** 性能の数字（観察再生の描画 FPS・フレームの間隔・描画にかかった時間・通常 Tick と台帳込みの組み直し時間） */
  perfStats(): { frames: number; fps: number; frameIntervalMsMedian: number; frameIntervalMsP95: number; renderMsMedian: number; rebuildMsMedian: number; rebuildLedgerMsMedian: number; rebuilds: number; ledgerRebuilds: number } {
    const at = this.perf.frameAt;
    const gaps = at.slice(1).map((t, i) => t - at[i]);
    const span = at.length > 1 ? at[at.length - 1] - at[0] : 0;
    const normal = this.perf.rebuild.filter((r) => !r.ledger).map((r) => r.ms);
    const led = this.perf.rebuild.filter((r) => r.ledger).map((r) => r.ms);
    return {
      frames: at.length,
      fps: span > 0 ? ((at.length - 1) * 1000) / span : 0,
      frameIntervalMsMedian: median(gaps),
      frameIntervalMsP95: pct(gaps, 0.95),
      renderMsMedian: median(this.perf.renderMs),
      rebuildMsMedian: median(normal),
      rebuildLedgerMsMedian: median(led),
      rebuilds: normal.length,
      ledgerRebuilds: led.length,
    };
  }

  resetPerf(): void {
    this.perf.frameAt.length = 0;
    this.perf.renderMs.length = 0;
    this.perf.rebuild.length = 0;
  }

  /* ─────────── プレイヤー視点 ─────────── */

  /** 対象の人（id）の目からの視点に入る。対象が場面にいなければ false */
  enterPov(id: number): boolean {
    if (!this.cur?.poses.has(`p:${id}`)) return false;
    const was = this.pov;
    this.pov = { id, lookYaw: 0, lookPitch: 0, baseYaw: this.cur.poses.get(`p:${id}`)!.yaw };
    if (!was) {
      this.controls.enabled = false;
      this.camera.fov = POV_FOV;
      this.camera.near = 0.1;
      this.camera.updateProjectionMatrix();
    }
    this.writeMatrices();
    this.updatePov(this.alphaNow());
    return true;
  }

  /** 通常の視点へ戻す（画角と遠景の拡大を戻し、OrbitControls を有効へ） */
  exitPov(): void {
    if (!this.pov) return;
    this.pov = null;
    this.lookDrag = null;
    this.controls.enabled = true;
    this.camera.fov = NORMAL_FOV;
    this.camera.near = 0.5;
    this.camera.updateProjectionMatrix();
    this.writeMatrices();
  }

  povId(): number | null {
    return this.pov?.id ?? null;
  }

  /** 正面（基本の向き）へ戻す */
  povFront(): void {
    if (!this.pov) return;
    this.pov.lookYaw = 0;
    this.pov.lookPitch = 0;
  }

  /** 見回す（画面のドラッグの量） */
  lookBy(dx: number, dy: number): void {
    if (!this.pov) return;
    this.pov.lookYaw += dx * 0.005;
    this.pov.lookPitch = Math.max(-1.3, Math.min(1.3, this.pov.lookPitch - dy * 0.005));
  }

  /** 対象の姿勢へカメラを合わせる（観察再生では補間した位置と向き）。対象がいなければ全体へ戻す */
  private updatePov(alpha: number): void {
    if (!this.pov) return;
    let pose = this.poseAt(`p:${this.pov.id}`, alpha);
    if (!pose) {
      this.exitPov();
      this.resetView();
      this.onPovLost?.();
      return;
    }
    const mp = this.manualPose;
    // 手動操作の対象は入力した位置そのもの（補間しない）。向きは見回しで決める（進行方向で回さない）
    if (mp && mp.id === this.pov.id) pose = { x: mp.x, y: mp.z, z: mp.y, yaw: this.pov.baseYaw };
    this.pov.baseYaw = pose.yaw;
    const yaw = pose.yaw + this.pov.lookYaw;
    const pitch = this.pov.lookPitch;
    this.camera.position.set(pose.x, pose.y + POV_EYE_M, pose.z);
    this.camera.lookAt(pose.x + Math.cos(yaw) * Math.cos(pitch), pose.y + POV_EYE_M + Math.sin(pitch), pose.z + Math.sin(yaw) * Math.cos(pitch));
    this.updateLocalFog();
  }

  /** 検査用：プレイヤー視点の数字（目の高さ・画角・拡大・対象の身体を描いている形の数・見回し） */
  povInfo(): { id: number; fov: number; eyeHeightM: number; boost: number; ownBodyDrawn: number; ownBodyPrims: number; lookYaw: number; lookPitch: number; baseYaw: number; camera: { x: number; y: number; z: number }; fogDensity: number; visibilityM: number } | null {
    if (!this.pov) return null;
    const key = `p:${this.pov.id}`;
    const mp = this.manualPose;
    const pose = mp && mp.id === this.pov.id ? { x: mp.x, y: mp.z, z: mp.y, yaw: 0 } : this.poseAt(key, this.alphaNow());
    const own = this.dyn.filter((d) => d.n.ref === key);
    const m = new THREE.Matrix4();
    const sc = new THREE.Vector3();
    let drawn = 0;
    for (const d of own) {
      if (d.i >= d.mesh.count) continue;
      d.mesh.getMatrixAt(d.i, m);
      sc.setFromMatrixScale(m);
      if (sc.x * sc.y * sc.z > 1e-9) drawn++;
    }
    const fogD = (this.scene.fog as THREE.FogExp2).density;
    return {
      id: this.pov.id,
      fov: this.camera.fov,
      eyeHeightM: pose ? this.camera.position.y - pose.y : NaN,
      boost: this.boost,
      ownBodyDrawn: drawn,
      ownBodyPrims: own.length,
      lookYaw: this.pov.lookYaw,
      lookPitch: this.pov.lookPitch,
      baseYaw: this.pov.baseYaw,
      camera: { x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z },
      fogDensity: fogD,
      // 指数の霧で見えの 5% まで落ちる距離
      visibilityM: fogD > 0 ? Math.sqrt(-Math.log(0.05)) / fogD : Infinity,
    };
  }

  /** 手動確認モード：対象の位置（正規化座標 x・y と足元の高さ z m）を置く。null で解除 */
  setManualPose(p: { id: number; x: number; y: number; z: number } | null): void {
    // p は世界の座標。場面は窓の角からの座標
    const o = this.rawScene?.origin ?? { x: 0, y: 0 };
    this.manualPose = p ? { id: p.id, x: (p.x - o.x) * this.sizeM, y: (p.y - o.y) * this.sizeM, z: p.z } : null;
  }

  /** 海面の高さ（m。場面がまだなければ 0） */
  seaLevel(): number {
    return this.rawScene?.sea.level ?? 0;
  }

  /** プレイヤー視点のカメラの水平の向き（ラジアン。x の正が 0、y の正＝海の方が π/2） */
  povYaw(): number | null {
    return this.pov ? this.pov.baseYaw + this.pov.lookYaw : null;
  }

  /**
   * スクリーンショット：今の状態をこの場で描いてから、キャンバスの実画素を PNG の data URL で返す。
   * 描いた直後の同じ処理の中で読むので、preserveDrawingBuffer を常に有効にしなくても空白にならない
   */
  capture(): string {
    if (this.pov) this.updatePov(this.alphaNow());
    else this.controls.update();
    this.renderer.render(this.scene, this.camera);
    return this.canvas.toDataURL('image/png');
  }

  /** 検査用：補間の割合 alpha での対象の位置（前 Tick・現 Tick・補間した所と、そこに置くカメラの位置） */
  povProbe(alpha: number): { prev: Pose | null; cur: Pose | null; at: Pose | null; eye: { x: number; y: number; z: number } | null; tick: number | null } | null {
    if (!this.pov) return null;
    const key = `p:${this.pov.id}`;
    const at = this.poseAt(key, alpha);
    return {
      tick: this.cur?.tick ?? null,
      prev: this.prev?.get(key) ?? null,
      cur: this.cur?.poses.get(key) ?? null,
      at,
      eye: at ? { x: at.x, y: at.y + POV_EYE_M, z: at.z } : null,
    };
  }

  /** 検査用：対象から半径 radiusM の施設・住まい・人（対象自身を除く）・生き物の数 */
  povNearby(radiusM: number): { facilities: number; homes: number; people: number; creatures: number } | null {
    const scene = this.rawScene;
    if (!this.pov || !scene) return null;
    const found = scene.people.find((p) => p.id === this.pov!.id);
    if (!found) return null;
    const s = this.sizeM;
    const mp = this.manualPose;
    const me = mp && mp.id === found.id ? { ...found, x: mp.x / s, y: mp.y / s } : found;
    const near = (x: number, y: number): boolean => Math.hypot(x - me.x, y - me.y) * s <= radiusM;
    return {
      facilities: scene.places.filter((p) => FACILITY_MODELS.has(p.model) && near(p.x, p.y)).length,
      homes: scene.places.filter((p) => isHomeModel(p.model) && near(p.x, p.y)).length,
      people: scene.people.filter((p) => p.id !== me.id && near(p.x, p.y)).length,
      creatures: scene.creatures.filter((c) => near(c.x, c.y)).reduce((a, c) => a + c.count, 0),
    };
  }

  /** 全体を斜めから見る位置に戻す */
  resetView(): void {
    this.exitPov();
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
    if (this.observe) {
      this.updateObserved(world, env);
      return;
    }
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
    // ×1 以上は補間しない（現 Tick の姿勢だけ。プレイヤー視点の追従に使う）
    this.cur = { tick: world.motionTick, poses: this.posesOf(this.rawScene) };
    this.prev = null;
    this.lastWorld = world;
    this.ledger = null;
    this.applyFiltered();
  }

  /** 表示フィルターを変える（すぐに描き直す） */
  setFilter(filter: DisplayFilter): void {
    this.filter = new Set(filter);
    if (this.ledger) this.ledger.plan = null;
    if (this.rawScene) this.applyFiltered();
  }

  private applyFiltered(): void {
    if (!this.rawScene) return;
    const scene = filterScene(this.rawScene, this.filter);
    const led = this.observe ? this.ledger : null;
    if (!led) {
      this.apply(scene, buildRenderPlan(scene, this.worldSeed));
      return;
    }
    // 台帳の群れ（場面の生き物の並びの先頭）は使い回し、残りだけ組んで合わせる
    const n = led.creatures.length;
    if (!led.plan) led.plan = buildRenderPlan({ ...scene, creatures: scene.creatures.slice(0, n), places: [], people: [] }, this.worldSeed);
    const rest = buildRenderPlan({ ...scene, creatures: scene.creatures.slice(n), trees: [] }, this.worldSeed, { creatureIndexOffset: n });
    this.apply(scene, mergeRenderPlans(led.plan, rest));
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
  viewFocus(wx: number, wy: number): void {
    const o = this.rawScene?.origin ?? { x: 0, y: 0 };
    const nx = wx - o.x;
    const ny = wy - o.y;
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
    this.exitPov();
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
      for (let c = 0; c < t.cols; c++) {
        const i = r * t.cols + c;
        const surf = RENDER_MATERIALS[t.surfaces[i].material as keyof typeof RENDER_MATERIALS] ?? RENDER_MATERIALS.stone;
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
    // プレイヤー視点ではカメラの位置の霧で決める（注視点ではなく）
    const at = this.pov ? this.camera.position : this.controls.target;
    const tx = at.x / this.sizeM;
    const tz = at.z / this.sizeM;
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
    // 一人称では遠景の頭打ちを使わない
    const cap = this.pov ? Infinity : 0.9 / Math.max(50, dist);
    (this.scene.fog as THREE.FogExp2).density = Math.min(1.6 / vis, cap) * (m > 0.05 ? 1 : 0.2);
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
    // プレイヤー視点は実寸
    if (this.pov) return 1;
    const d = this.camera.position.distanceTo(this.controls.target);
    return Math.max(1, Math.min(40, 2 ** Math.round(Math.log2(Math.max(1, d / 120)))));
  }

  private readonly tm = new THREE.Matrix4();
  private readonly tq = new THREE.Quaternion();
  private readonly te = new THREE.Euler(0, 0, 0, 'YZX');
  private readonly tp = new THREE.Vector3();
  private readonly ts = new THREE.Vector3();

  /**
   * 1つの形の置き方を書く。k は遠景の拡大、off は補間で足元を動かす量と向きの差（足元を中心に回す）。
   * hidden はプレイヤー視点の対象自身の身体（大きさ 0 で描かない）
   */
  private compose(mesh: THREE.InstancedMesh, i: number, n: PrimInstance, k: number, off: { dx: number; dy: number; dz: number; dyaw: number } | null, hidden: boolean): void {
    let rx = (n.x - n.ax) * k;
    let rz = (n.z - n.az) * k;
    let yaw = n.yaw;
    let ax = n.ax;
    let ay = n.ay;
    let az = n.az;
    if (off) {
      const c = Math.cos(off.dyaw);
      const s = Math.sin(off.dyaw);
      [rx, rz] = [rx * c - rz * s, rx * s + rz * c];
      yaw += off.dyaw;
      ax += off.dx;
      ay += off.dy;
      az += off.dz;
    }
    // three の yaw は +Y まわりで +X → -Z に回るので、+X → +Z（海の方）へは符号を返す
    this.te.set(0, -yaw, n.pitch);
    this.tq.setFromEuler(this.te);
    this.tp.set(ax + rx, ay + (n.y - n.ay) * k, az + rz);
    if (hidden) this.ts.set(0, 0, 0);
    else this.ts.set(n.sx * k, n.sy * k, n.sz * k);
    this.tm.compose(this.tp, this.tq, this.ts);
    mesh.setMatrixAt(i, this.tm);
  }

  private writeMatrices(): void {
    const boost = (this.boost = this.boostOf());
    const own = this.pov ? `p:${this.pov.id}` : null;
    this.dyn = [];
    for (const { mesh, batch } of this.meshes.values()) {
      if (!this.data?.plan.batches.includes(batch)) continue;
      const k = batch.owner === 'place' ? 1 : boost;
      batch.instances.forEach((n, i) => {
        if (n.ref) this.dyn.push({ mesh, i, n });
        this.compose(mesh, i, n, k, null, own !== null && n.ref === own);
      });
      mesh.count = batch.instances.length;
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.lastAlpha = NaN;
  }

  /** 動く個体の形だけを、補間した姿勢で書き直す（alpha = 1 で現 Tick） */
  private writeDynamic(alpha: number): void {
    const boost = this.boost;
    const own = this.pov ? `p:${this.pov.id}` : null;
    const touched = new Set<THREE.InstancedMesh>();
    const offs = new Map<string, { dx: number; dy: number; dz: number; dyaw: number } | null>();
    for (const d of this.dyn) {
      const ref = d.n.ref!;
      let off = offs.get(ref);
      if (off === undefined) {
        off = null;
        const c = this.cur?.poses.get(ref);
        const at = alpha < 1 ? this.poseAt(ref, alpha) : null;
        if (c && at && at !== c) off = { dx: at.x - c.x, dy: at.y - c.y, dz: at.z - c.z, dyaw: at.yaw - c.yaw };
        offs.set(ref, off);
      }
      this.compose(d.mesh, d.i, d.n, boost, off, own !== null && ref === own);
      touched.add(d.mesh);
    }
    for (const m of touched) m.instanceMatrix.needsUpdate = true;
    this.lastAlpha = alpha;
  }

  private onCameraMove(): void {
    if (this.pov) return;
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
      const now = performance.now();
      // 観察再生中は描画とカメラの更新を 30FPS までにする
      if (this.observe && now - this.lastFrameAt < OBS_FRAME_MS - 1) {
        this.loop();
        return;
      }
      this.lastFrameAt = now;
      const alpha = this.alphaNow(now);
      if (this.prev && !(alpha === 1 && this.lastAlpha === 1)) this.writeDynamic(alpha);
      if (this.pov) this.updatePov(alpha);
      else this.controls.update();
      this.animate(t);
      const r0 = performance.now();
      this.renderer.render(this.scene, this.camera);
      if (this.observe) {
        this.pushPerf(this.perf.frameAt, now);
        this.pushPerf(this.perf.renderMs, performance.now() - r0);
      }
      this.loop();
    });
  };
}
