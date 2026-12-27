/**
 * 3D 描画（docs/3d-implementation-spec-2026-12-13.md）
 *
 * 3D化準備の場面（engine/render3d/Scene3D）と描画の組み立て（engine/render3d/RenderPlan）を three.js で描く。
 * - 地形：地面の升の高さ場を、地形の要素・植生・踏み固められた道の色で塗った面にする（views/render3d/TerrainView）。足元には草と石（GroundCover）
 * - 海と潮：海面の高さそのものを面の高さにする（満ちれば岸の線が上がり、引けば干潟が出る）。波は風で高くなる（SkySea）
 * - 月：空の月を、月齢の欠け方と高さ・方位で置き、地上へ届く月の光を青白い光にする
 * - 濃霧：粗い層の升ごとの霧の濃さを、窪地に溜まる体積の霧として、カメラから面までの間を足し合わせて表す（Surfaces）。色は昼の白・月夜の青白・闇夜の灰
 * - 生物 21 種・洞窟・遺跡・建物・住まい・人・置かれた物：形 × マテリアルの束（InstancePool。近くは細かい形、遠くは粗い形）
 * - 場と印：升ごとの風・嵐・霜・海面・海草床・灰と溶岩は地形と海と草木の質感に（SceneFields）、伴侶・境・道・依頼・人の印などは線で（MarkView）
 * HUD の数字は出さない。世界の状態は読むだけで変えない（描画の時間でシミュレーションは変わらない）。
 *
 * 観察再生とプレイヤー視点（docs/player-viewpoint-inspection-spec-2026-12-13.md）
 * - 体の動き（docs/3d-motion-2026-12-26.md）は毎コマ Actors が決め、形は頂点シェーダー（Motion）で曲げる。
 * - 観察再生（約 1 Tick／秒）では間引かずに Tick ごとに組み直し、前 Tick と現 Tick の同じ人・同じ脅威を id で対応付けて、
 *   位置・高さ・向きを描画のフレームで補間する。誕生・消失・800m を超える移動は補間しない。
 *   重い台帳の群れは 12 拍ごと（とフィルター・シードの変更時）だけ組み直し、場所・巣・人・脅威は Tick ごとに組む（×1 以上も同じ）。
 * - プレイヤー視点：対象の足元から 1.6m の目の高さ・画角 65 度・実寸（遠景の拡大なし）。ドラッグで見回し、対象の身体だけ描かない。
 * 補間とカメラは描画だけで、世界の状態にも社会の判断にも渡さない。
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { SimulationWorldState } from '../models/WorldState';
import type { EnvClocks } from '../models/types';
import { buildScene3D, type CreatureInstance, type Scene3D } from '../engine/render3d/Scene3D';
import { restYaw } from '../engine/render3d/PersonPlan';
import { groundZ } from '../engine/render3d/PlacePlan';
import { buildRenderPlan, mergeRenderPlans, type RenderPlan } from '../engine/render3d/RenderPlan';
import { ALL_FILTER_KEYS, type DisplayFilter, type FilterKey } from '../state/DisplayFilter';
import { densestBuilt, FACILITY_MODELS, frameDistance, groundAt, isBuiltModel, isHomeModel } from './Viewpoints3D';
import { GroundCover } from './render3d/GroundCover';
import { Actors, type Target } from './render3d/Actors';
import { InstancePool } from './render3d/InstancePool';
import { MarkView } from './render3d/MarkView';
import { SkySea } from './render3d/SkySea';
import { EYE_STAND_M } from './ManualHeight';
import { createShared } from './render3d/Surfaces';
import { TerrainView } from './render3d/TerrainView';

/** 置かれた物の種類と表示の項目（ここにない種類は「置かれた物」） */
const GOODS_KEYS: Readonly<Record<string, FilterKey>> = {
  store: 'structure', project: 'structure', board: 'structure', base_timber: 'structure', concept: 'structure',
  shiohaku: 'seabed', reef: 'seabed', crystal: 'seabed',
  sand_art: 'inscription', record_paper: 'inscription', record_crystal: 'inscription',
  waymark: 'road', caravan: 'caravan', stall: 'gathering', festival: 'gathering',
};

/** 印を絞る。偉人とプレイヤーの印は項目と種族の両方に、反抗・残留・失語・選択の輪は種族に従う。波紋は常に出す */
function filterMarks(m: Scene3D['marks'], f: DisplayFilter): Scene3D['marks'] {
  const RING: Readonly<Record<string, FilterKey>> = { town: 'territory', settlement: 'territory', ruin: 'territory', creed: 'creed', venue: 'venue' };
  return {
    links: f.has('partner') ? m.links : [],
    rings: m.rings.filter((r) => r.kind === 'ripple' || f.has(RING[r.kind])),
    paths: f.has('road') ? m.paths : [],
    people: m.people.filter((p) => f.has(p.species) && ((p.kind !== 'legend' && p.kind !== 'player') || f.has(p.kind))),
    quests: f.has('quest') ? m.quests : [],
  };
}

/** 表示フィルターで場面を絞る（描くものを選ぶだけ。世界の状態と元の場面は変えない） */
function filterScene(scene: Scene3D, f: DisplayFilter): Scene3D {
  return {
    ...scene,
    creatures: f.has('threat') ? scene.creatures : scene.creatures.filter((c) => c.source === 'ledger'),
    places: f.has('structure') ? scene.places : scene.places.filter((p) => !isBuiltModel(p.model)),
    goods: scene.goods.filter((g) => f.has(GOODS_KEYS[g.kind] ?? 'object')),
    people: scene.people.filter((p) => f.has(p.species)),
    marks: filterMarks(scene.marks, f),
  };
}

/** 場面を組み直す最短の間隔（ms）。シミュレーションが速く進んでも描画の重さを抑える */
const REBUILD_MS = 250;
/** 観察再生の 1 Tick（ms。SimulatorViewModel の OBS_TICK_MS と同じ） */
const OBS_TICK_MS = 1000;
/** これより大きく動いた個体は補間せず、現 Tick の位置へ切り替える（m） */
const INTERP_MAX_M = 800;
/** 台帳の群れを組み直す間隔（拍） */
const LEDGER_TICKS = 12;
/** プレイヤー視点：目の高さ（m。立った時）と画角（度）。通常の画角 */
export const POV_EYE_M = EYE_STAND_M;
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
/** 遠くから見る時の拡大の上限：人と人里の脅威・台帳の動物・森の木 */
const BOOST_MAX = { person: 40, animal: 24, tree: 3.2 };
/** 描く個体と形の細かさを選び直す最短の間隔（ms）と、影を描き直す最短の間隔（ms） */
const LAYOUT_MS = 150;
const SHADOW_MS = 40;
/** 描画が重い時に落とす段：フレームの間隔がこれを超え続けたら、まず画素の細かさ、次に影を落とす */
const SLOW_FRAME_MS = 42;
const SLOW_FRAMES = 45;

export class WorldRenderer3D {
  readonly canvas: HTMLCanvasElement;
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly shared = createShared();
  private readonly actors = new Actors();
  private readonly pool: InstancePool;
  private readonly terrain: TerrainView;
  private readonly cover: GroundCover;
  private readonly sky: SkySea;
  private readonly marks: MarkView;
  private data: { scene: Scene3D; plan: RenderPlan } | null = null;
  private sizeM = 6100;
  private visible = false;
  private framing = false;
  private lastBuild = 0;
  private pending: { world: SimulationWorldState; env: EnvClocks } | null = null;
  private pendingTimer: number | null = null;
  private boost = 1;
  /** 見通しを決める霧の濃さ（見ている所。検査用の数字） */
  private fogDensity = 0;
  /** 前に形を選び直した時のカメラと時刻、影を描き直した時刻 */
  private readonly laidAt = new THREE.Vector3(NaN, NaN, NaN);
  private laidMs = 0;
  private shadowMs = 0;
  private shadowDirty = true;
  /** 重い時に落とした段（0 そのまま・1 画素の細かさ・2 影なし）と、遅いフレームの続いた数 */
  private quality = 0;
  private slow = 0;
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
  /** 前の場面から今の場面までにかける時間（ms）と、画面の1秒で進む Tick の数 */
  private span = OBS_TICK_MS;
  private rate = 1;
  private interpDirty = false;
  private lastWorld: SimulationWorldState | null = null;
  private readonly lastYaw = new Map<string, number>();
  /** 台帳の群れ（12 Tick ごとに組み直して使い回す）と、その描画計画 */
  private ledger: { key: string; creatures: CreatureInstance[]; skipped: number; plan: RenderPlan | null } | null = null;
  private lastFrameAt = 0;
  /* プレイヤー視点 */
  private pov: { id: number; lookYaw: number; lookPitch: number; baseYaw: number } | null = null;
  private lookDrag: { x: number; y: number; id: number } | null = null;
  /** 対象がいなくなってプレイヤー視点を終えた時に呼ぶ */
  onPovLost: (() => void) | null = null;
  /** 手動確認モード：直接動かしている人の今の位置（m。Tick の組み直しを待たずにカメラを置く） */
  private manualPose: { id: number; x: number; y: number; z: number; eyeM: number } | null = null;
  /* 性能の数字（描画のフレームの時刻・描画にかかった時間・組み直しの時間） */
  private readonly perf = { frameAt: [] as number[], renderMs: [] as number[], rebuild: [] as { ms: number; ledger: boolean }[] };

  constructor(container: HTMLElement, opts: { preserveDrawingBuffer?: boolean } = {}) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: opts.preserveDrawingBuffer ?? false });
    this.renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.canvas = this.renderer.domElement;
    this.canvas.style.position = 'absolute';
    this.canvas.style.inset = '0';
    this.canvas.style.display = 'none';
    container.insertBefore(this.canvas, container.firstChild);

    this.camera = new THREE.PerspectiveCamera(NORMAL_FOV, 1, 0.5, 45000);
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minDistance = 1.6;
    this.controls.maxDistance = 16000;
    this.resetView();

    this.pool = new InstancePool(this.scene, this.shared, this.actors);
    this.terrain = new TerrainView(this.scene, this.shared);
    this.cover = new GroundCover(this.scene, this.shared);
    this.sky = new SkySea(this.scene, this.shared);
    this.marks = new MarkView(this.scene);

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
  }

  /** 場面から動く個体の姿勢を取り出す（絞る前の場面から。フィルターで隠した種族の人も追える） */
  private posesOf(scene: Scene3D): Map<string, Pose> {
    const s = this.sizeM;
    const out = new Map<string, Pose>();
    for (const p of scene.people) {
      const key = `p:${p.id}`;
      const yaw = p.heading ?? this.lastYaw.get(key) ?? restYaw(p.id);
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
    if (!this.prev) return 1;
    return Math.max(0, Math.min(1, (now - this.tickAt) / this.span));
  }

  /** 観察再生：Tick ごとに組み直す（台帳の群れだけは 12 Tick ごと） */
  private updateObserved(world: SimulationWorldState, env: EnvClocks): void {
    const sameWorld = this.lastWorld === world;
    if (sameWorld && this.cur?.tick === world.motionTick && !this.interpDirty) return;
    const t0 = performance.now();
    const ledgerBuilt = this.buildRaw(world, env);
    const poses = this.posesOf(this.rawScene!);
    const follows = sameWorld && !this.interpDirty && this.cur !== null && this.cur.tick === world.motionTick - 1;
    this.prev = follows ? this.cur!.poses : null;
    this.cur = { tick: world.motionTick, poses };
    this.tickAt = performance.now();
    this.span = OBS_TICK_MS;
    this.rate = 1;
    this.interpDirty = false;
    this.lastWorld = world;
    this.applyFiltered();
    this.pushPerf(this.perf.rebuild, { ms: performance.now() - t0, ledger: ledgerBuilt });
  }

  /** 場面を組む。台帳の群れは、同じ世界の間は LEDGER_TICKS 拍ごとにだけ組み直して使い回す（組み直したら true） */
  private buildRaw(world: SimulationWorldState, env: EnvClocks): boolean {
    this.worldSeed = world.worldSeed;
    const key = `${world.worldSeed}|${Math.floor(world.tick / LEDGER_TICKS)}`;
    if (this.lastWorld === world && this.ledger?.key === key) {
      this.rawScene = buildScene3D(world, env, { ledger: this.ledger });
      return false;
    }
    this.rawScene = buildScene3D(world, env);
    this.ledger = { key, creatures: this.rawScene.creatures.filter((c) => c.source === 'ledger'), skipped: this.rawScene.skipped, plan: null };
    return true;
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
      this.camera.near = 0.15;
      this.camera.updateProjectionMatrix();
    }
    this.updatePov(this.alphaNow());
    this.layout();
    return true;
  }

  /** 通常の視点へ戻す（画角と遠景の拡大を戻し、OrbitControls を有効へ） */
  exitPov(): void {
    if (!this.pov) return;
    this.pov = null;
    this.lookDrag = null;
    this.controls.enabled = true;
    this.camera.fov = NORMAL_FOV;
    this.camera.updateProjectionMatrix();
    this.layout();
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
    let eye = POV_EYE_M;
    if (mp && mp.id === this.pov.id) {
      pose = { x: mp.x, y: mp.z, z: mp.y, yaw: this.pov.baseYaw };
      eye = mp.eyeM;
    }
    this.pov.baseYaw = pose.yaw;
    const yaw = pose.yaw + this.pov.lookYaw;
    const pitch = this.pov.lookPitch;
    this.camera.position.set(pose.x, pose.y + eye, pose.z);
    this.camera.lookAt(pose.x + Math.cos(yaw) * Math.cos(pitch), pose.y + eye + Math.sin(pitch), pose.z + Math.sin(yaw) * Math.cos(pitch));
    this.updateLocalFog();
  }

  /** 検査用：プレイヤー視点の数字（目の高さ・画角・拡大・対象の身体を描いている形の数・見回し） */
  povInfo(): { id: number; fov: number; eyeHeightM: number; boost: number; ownBodyDrawn: number; ownBodyPrims: number; lookYaw: number; lookPitch: number; baseYaw: number; camera: { x: number; y: number; z: number }; fogDensity: number; visibilityM: number } | null {
    if (!this.pov) return null;
    const key = `p:${this.pov.id}`;
    const mp = this.manualPose;
    const pose = mp && mp.id === this.pov.id ? { x: mp.x, y: mp.z, z: mp.y, yaw: 0 } : this.poseAt(key, this.alphaNow());
    const own = this.pool.dyn.filter((d) => d.n.ref === key);
    const m = new THREE.Matrix4();
    const sc = new THREE.Vector3();
    let drawn = 0;
    for (const d of own) {
      if (d.i >= d.level.mesh.count) continue;
      d.level.mesh.getMatrixAt(d.i, m);
      sc.setFromMatrixScale(m);
      if (sc.x * sc.y * sc.z > 1e-9) drawn++;
    }
    const fogD = this.fogDensity;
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

  /** 手動確認モード：対象の位置（正規化座標 x・y と足元の高さ z m）と目の高さ（足元から m）を置く。null で解除 */
  setManualPose(p: { id: number; x: number; y: number; z: number; eyeM: number } | null): void {
    // p は世界の座標。場面は窓の角からの座標
    const o = this.rawScene?.origin ?? { x: 0, y: 0 };
    this.manualPose = p ? { id: p.id, x: (p.x - o.x) * this.sizeM, y: (p.y - o.y) * this.sizeM, z: p.z, eyeM: p.eyeM } : null;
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
    this.beforeRender(performance.now(), true);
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
    this.marks.resize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /**
   * 3D を開く前に、場面・形・質感のプログラムを見えないまま用意しておく（最初の切り替えの待ちを短くする）。
   * 段の間で画面へ処理を返し、途中で開かれたら残りはふつうの描画に任せる。世界は読むだけ
   */
  async prepare(world: () => { world: SimulationWorldState; env: EnvClocks }, idle: () => Promise<void>): Promise<void> {
    if (this.data || this.visible) return;
    this.resize();
    await idle();
    const first = world();
    // いちばん時間のかかる台帳の群れの置き場所を先に探しておく（Scene3D が覚えている）
    buildScene3D(first.world, first.env);
    await idle();
    if (this.data || this.visible) return;
    const now = world();
    this.buildRaw(now.world, now.env);
    this.lastWorld = now.world;
    this.applyFiltered();
    await this.renderer.compileAsync(this.scene, this.camera);
    await idle();
    if (this.visible) return;
    // 絵と形を GPU へ送り、影のプログラムも作る
    this.renderOnce();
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
    const ledgerBuilt = this.buildRaw(world, env);
    // ×1 以上：次の組み直しまでの間をかけて、前の場面の所から今の場面の所へ動かす（位置は最大で組み直し1回分だけ遅れる）
    const poses = this.posesOf(this.rawScene!);
    const ticks = this.cur ? world.motionTick - this.cur.tick : 0;
    const gap = now - this.tickAt;
    const follows = this.lastWorld === world && !this.interpDirty && this.cur !== null && ticks > 0 && gap < REBUILD_MS * 4;
    if (follows || ticks !== 0 || this.lastWorld !== world || this.interpDirty) {
      this.prev = follows ? this.cur!.poses : null;
      this.span = Math.max(REBUILD_MS, Math.min(REBUILD_MS * 2, gap * 1.08));
      if (follows) this.rate = Math.max(1, (ticks * 1000) / gap);
      this.cur = { tick: world.motionTick, poses };
      this.tickAt = now;
      this.interpDirty = false;
    } else this.cur = { tick: world.motionTick, poses };
    this.lastWorld = world;
    this.applyFiltered();
    this.pushPerf(this.perf.rebuild, { ms: performance.now() - now, ledger: ledgerBuilt });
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
    const led = this.ledger;
    if (!led) {
      this.apply(scene, buildRenderPlan(scene, this.worldSeed));
      return;
    }
    // 台帳の群れ（場面の生き物の並びの先頭）は使い回し、残りだけ組んで合わせる
    const n = led.creatures.length;
    if (!led.plan) led.plan = buildRenderPlan({ ...scene, creatures: scene.creatures.slice(0, n), places: [], goods: [], people: [] }, this.worldSeed);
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
    this.terrain.apply(scene, this.sizeM);
    this.cover.setScene(scene, this.sizeM);
    this.sky.apply(scene, this.sizeM, { night: this.filter.has('night'), tide: this.filter.has('tide'), mist: this.filter.has('mist') });
    this.marks.setScene(scene, this.sizeM);
    this.pool.apply(plan);
    this.updateLocalFog();
    this.layout();
  }

  /** 1枚だけ描く（撮影用） */
  renderOnce(): void {
    this.resize();
    if (this.pov) this.updatePov(this.alphaNow());
    else this.controls.update();
    this.shared.uTime.value = 0;
    this.act(this.alphaNow(), performance.now(), 0);
    this.beforeRender(performance.now(), true);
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
    this.pool.dispose();
    this.terrain.dispose();
    this.marks.dispose();
    this.sky.dispose();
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

  /* ─────────── 霧 ─────────── */

  /** 見ている所の霧の濃さで見通しを決め、見下ろす時は霧で全部が隠れないように、カメラの距離で霧の厚みを頭打ちにする */
  private updateLocalFog(): void {
    if (!this.data) return;
    const f = this.data.scene.fog;
    // プレイヤー視点ではカメラの位置の霧で決める（注視点ではなく）
    const at = this.pov ? this.camera.position : this.controls.target;
    const c = Math.max(0, Math.min(f.cols - 1, Math.floor((at.x / this.sizeM) * f.cols)));
    const r = Math.max(0, Math.min(f.rows - 1, Math.floor((at.z / this.sizeM) * f.rows)));
    const m = f.density[r * f.cols + c] ?? 0;
    const vis = 2000 * (1 - m) ** 2 + 15;
    const dist = this.camera.position.distanceTo(this.controls.target);
    // 一人称では遠景の頭打ちを使わない
    this.shared.uFogCap.value = this.pov ? 30 : Math.max(0.42, Math.min(3, 300 / Math.max(50, dist)));
    const cap = this.pov ? Infinity : 0.9 / Math.max(50, dist);
    this.fogDensity = this.filter.has('mist') ? Math.min(1.6 / vis, cap) * (m > 0.05 ? 1 : 0.2) : 0;
  }

  /* ─────────── 生き物・場所・人 ─────────── */

  /** 遠くから見る時は生き物と人を大きく描く（足元を中心に拡大。森の木は少しだけ、草と場所は拡大しない） */
  private boostOf(): number {
    // プレイヤー視点は実寸
    if (this.pov) return 1;
    const d = this.camera.position.distanceTo(this.controls.target);
    return Math.max(1, Math.min(BOOST_MAX.person, 2 ** (Math.round(2 * Math.log2(Math.max(1, d / 140))) / 2)));
  }

  /** 今のカメラで、描く個体と形の細かさを選び直して置く */
  private layout(): void {
    const boost = (this.boost = this.boostOf());
    const h = this.renderer.domElement.height || 1;
    this.pool.layout({
      camera: this.camera.position,
      pxPerRad: h / 2 / Math.tan((this.camera.fov * Math.PI) / 360),
      person: boost,
      animal: Math.min(BOOST_MAX.animal, boost),
      tree: Math.min(BOOST_MAX.tree, Math.max(1, boost / 4)),
      own: this.ownRef(),
    });
    this.laidAt.copy(this.camera.position);
    this.laidMs = performance.now();
    this.shadowDirty = true;
  }

  private ownRef(): string | null {
    return this.pov ? `p:${this.pov.id}` : null;
  }

  /** 動く個体を1コマ分動かして書き直す。alpha は前の場面から今の場面までの割合、dt は前のコマからの秒 */
  private act(alpha: number, now: number, dt: number): void {
    const scene = this.data?.scene;
    if (!scene) return;
    const { sizeM } = this;
    const targetOf = (ref: string): Target | null => {
      const p = this.poseAt(ref, alpha);
      return p && { x: p.x, y: p.y, z: p.z, yaw: this.cur?.poses.get(ref)?.yaw ?? null };
    };
    const first = this.actedAt === 0;
    this.actedAt = now;
    this.actors.begin(dt, this.prev ? (now - this.tickAt) / 1000 : Infinity, this.boost, {
      ground: (x, z) => groundZ(scene.terrain, x / sizeM, z / sizeM),
      seaAt: (x, z) => this.localSea(scene, x, z),
      targetOf,
      rate: this.rate,
    });
    // 最初のコマは、姿勢が決まる前に置いた形を置き直す
    if (first) this.layout();
    this.pool.writeDynamic(this.ownRef());
    if (this.pool.dyn.length > 0) this.shadowDirty = true;
    // 人に付く印は、前の場面から今の場面へ動いている間だけ組み直す
    if (alpha < 1 || this.markedAlpha < 1) this.marks.movePeople();
    this.markedAlpha = alpha;
  }
  private markedAlpha = 1;
  private actedAt = 0;

  /** 場面のその場所の海面の高さ（m。x・z は場面の m。窓の外は外洋） */
  private localSea(scene: Scene3D, x: number, z: number): number {
    const f = scene.fields;
    const [u, v] = [x / this.sizeM, z / this.sizeM];
    if (u < 0 || v < 0 || u >= 1 || v >= 1) return scene.sea.level;
    return f.seaM[Math.floor(v * f.groundRows) * f.groundCols + Math.floor(u * f.groundCols)];
  }

  private onCameraMove(): void {
    if (this.pov) return;
    this.updateLocalFog();
  }

  /* ─────────── 描画の輪 ─────────── */

  /** 霧の濃淡を、窓の平均の風の向きへ流す（描画の時間で積むだけ） */
  private drift(dt: number): void {
    const f = this.data?.scene.fields;
    if (!f) return;
    const k = (Math.min(dt, 0.1) * 0.08) / f.windX.length;
    this.shared.uDrift.value.x += f.windX.reduce((a, v) => a + v, 0) * k;
    this.shared.uDrift.value.y += f.windY.reduce((a, v) => a + v, 0) * k;
  }

  /** 描く前に、カメラに合わせて手前の限界・形の細かさ・足元の草・影の範囲を合わせる。now なら間引かない */
  private beforeRender(t: number, now = false): void {
    const dist = this.pov ? 30 : this.camera.position.distanceTo(this.controls.target);
    if (!this.pov) {
      // 見回している時に、カメラが地面にもぐらないようにする
      const t = this.data?.scene.terrain;
      const { x, y, z } = this.camera.position;
      const size = this.sizeM;
      if (t && x > 0 && z > 0 && x < size && z < size) this.camera.position.y = Math.max(y, groundZ(t, x / size, z / size) + 1);
      const near = Math.max(0.3, Math.min(40, dist * 0.02));
      if (Math.abs(near - this.camera.near) > near * 0.1) {
        this.camera.near = near;
        this.camera.updateProjectionMatrix();
      }
    }
    this.camera.updateMatrixWorld();
    // プレイヤー視点の目が海面より下の時だけ、海面を裏からも描き、水の色を付ける
    const eye = this.camera.position;
    const sea = this.pov && this.data ? this.localSea(this.data.scene, eye.x, eye.z) : null;
    this.sky.setUnderwater(sea !== null && eye.y < sea ? sea : null);
    const moved = !(this.laidAt.distanceTo(this.camera.position) < Math.max(3, dist * 0.08)) || this.boostOf() !== this.boost;
    // 印（線）はプレイヤー視点では隠し、世界の物だけにする
    const alpha = this.prev ? this.alphaNow(t) : 1;
    this.marks.frame(!this.pov, dist, this.boost, (id) => this.poseAt(`p:${id}`, alpha));
    this.pool.eager = now;
    // 細かい形がまだ組み上がっていなければ、続きを次のコマで組む
    if ((moved && (now || t - this.laidMs > LAYOUT_MS)) || this.pool.pending) this.layout();
    const focus = this.pov ? this.camera.position : this.controls.target;
    if (this.cover.follow(focus.x, focus.z, dist)) this.shadowDirty = true;
    if (this.sky.follow(this.camera.position, focus, this.pov ? 75 : dist)) this.shadowDirty = true;
    if (this.shadowDirty && (now || t - this.shadowMs > SHADOW_MS)) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowDirty = false;
      this.shadowMs = t;
    }
  }

  /** 遅いフレームが続いたら、画素の細かさ→影の順に落とす（一度落としたら、開いている間は戻さない） */
  private watchLoad(gapMs: number): void {
    this.slow = gapMs > SLOW_FRAME_MS && gapMs < 1000 ? this.slow + 1 : Math.max(0, this.slow - 2);
    if (this.slow < SLOW_FRAMES || this.quality >= 2) return;
    this.slow = 0;
    this.quality++;
    if (this.quality === 1 && this.renderer.getPixelRatio() > 1) {
      this.renderer.setPixelRatio(1);
      this.resize();
    } else {
      this.quality = 2;
      this.sky.setShadow(false);
    }
  }

  private loop = (): void => {
    if (!this.visible || this.framing || this.suspended) return;
    this.framing = true;
    requestAnimationFrame((t) => {
      this.framing = false;
      if (!this.visible || this.suspended) return;
      const now = performance.now();
      if (!this.pool.built) this.watchLoad(now - this.lastFrameAt);
      this.pool.built = false;
      const dt = (now - this.lastFrameAt) / 1000;
      this.drift(dt);
      this.lastFrameAt = now;
      const alpha = this.alphaNow(now);
      this.act(alpha, now, dt);
      if (this.pov) this.updatePov(alpha);
      else this.controls.update();
      // 波・風・歩みの時間（描画の時間だけで動き、世界には触らない）
      this.shared.uTime.value = (t / 1000) % 3600;
      this.beforeRender(now);
      const r0 = performance.now();
      this.renderer.render(this.scene, this.camera);
      this.pushPerf(this.perf.frameAt, now);
      this.pushPerf(this.perf.renderMs, performance.now() - r0);
      this.loop();
    });
  };
}
