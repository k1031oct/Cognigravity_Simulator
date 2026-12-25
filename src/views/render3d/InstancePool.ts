/**
 * 描画の束（engine/render3d/RenderPlan）を InstancedMesh に置く。
 * - 遠近の描き分け：個体ごとに画面での大きさ（画素）を見て、近ければ細かい形・遠ければ粗い形に振り分け、点にも満たないものは描かない
 * - 遠景の拡大：見下ろしている時は人と動物を足元を中心に大きく描く（森の木は少しだけ。草と場所は実寸）
 * - 動く個体（人・人里の脅威・近くの動物）の行列と動きの値だけを、毎コマ今の姿勢（Actors）で書き直す
 */

import * as THREE from 'three';
import { primClass, type PrimBatch, type PrimClass, type PrimInstance, type RenderPlan } from '../../engine/render3d/PlanTypes';
import { geometryFor, geometryReady } from './Geometries';
import type { Lod } from './MeshBuilder';
import type { Actors, Posed } from './Actors';
import { motionKind, usesPose } from './Motion';
import { shadowMaterial, surfaceMaterial, usesCards, type SharedUniforms } from './Surfaces';

export interface LayoutView {
  camera: THREE.Vector3;
  /** 1m が距離 1m の所で何画素か */
  pxPerRad: number;
  /** 人・動物・森の木の拡大 */
  person: number;
  animal: number;
  tree: number;
  /** プレイヤー視点の対象（身体を描かない） */
  own: string | null;
}

/** 間近の形・ふつうの形で描く、画面での大きさ（画素）の下限 */
const NEAR_PX: Record<PrimClass, number> = { post: 1e9, creature: 230, person: 260, place: 150, tree: 520, goods: 200 };
const MID_PX: Record<PrimClass, number> = { post: 1e9, creature: 40, person: 44, place: 30, tree: 95, goods: 40 };
/** これより小さければ描かない（画素） */
const MIN_PX: Record<PrimClass, number> = { post: 1.2, creature: 1, person: 0.4, place: 0.5, tree: 1, goods: 1.2 };

/** 置かれた物のうち、とくに大きい・小さい形の広がり（m） */
const GOODS_M: Record<string, number> = { great_crystal: 40, crystal_base: 24, crystal_shards: 28, flag_poles: 10, flags: 10, stall_frame: 10, stall_cloth: 10, stall_goods: 9, frame: 6 };
/** 形の実際の大きさ（m）。人と置かれた物は実寸で組んである（倍率 1 前後） */
const sizeOf = (cls: PrimClass, prim: string, n: PrimInstance): number =>
  cls === 'person' ? 1.8 * n.sy : cls === 'goods' ? (GOODS_M[prim.slice(2).split('.')[0]] ?? 3) * n.sy : Math.max(n.sx, n.sy, n.sz);

interface Level {
  mesh: THREE.InstancedMesh;
  look: THREE.InstancedBufferAttribute;
  /** 動きの値（Motion の iAnim・iPose）。草木・場所・物には無い */
  anim: THREE.InstancedBufferAttribute | null;
  pose: THREE.InstancedBufferAttribute | null;
  /** 人だけ：姿勢と身体の状態（Motion の iStance・Surfaces の iCond） */
  stance: THREE.InstancedBufferAttribute | null;
  cond: THREE.InstancedBufferAttribute | null;
  cap: number;
}
interface Entry {
  batch: PrimBatch;
  cls: PrimClass;
  material: THREE.MeshStandardMaterial;
  shadow: THREE.MeshDepthMaterial;
  /** 遠く・ふつう・間近 */
  levels: [Level | null, Level | null, Level | null];
}
const LODS: readonly Lod[] = [0, 1, 2];
/** 台帳の動物を毎コマ動かす、画面での大きさ（画素）の下限。これより小さければ置き場所のまま */
const ALIVE_PX = 7;
/** 1回の選び直しで、新しい形を組むのに使う時間の目安（ms）。超えたら残りは次の回まで粗い形で描く */
const BUILD_MS = 12;

export class InstancePool {
  private readonly entries = new Map<string, Entry>();
  private live: Entry[] = [];
  /** 動く個体の形（毎コマ書き直す所） */
  dyn: { level: Level; i: number; n: PrimInstance; k: number }[] = [];

  private readonly alive = new Set<PrimInstance>();

  /** まだ細かい形にできていない個体がある（次のコマで続きを組む） */
  pending = false;
  /** 直前の選び直しで形を組んだ（そのコマの遅さを描画の重さと数えない） */
  built = false;
  /** 待たずに全部組む（撮影用） */
  eager = false;

  constructor(private readonly scene: THREE.Scene, private readonly shared: SharedUniforms, private readonly actors: Actors) {}

  apply(plan: RenderPlan): void {
    this.live = [];
    const seen = new Set<string>();
    for (const b of plan.batches) {
      seen.add(b.key);
      let e = this.entries.get(b.key);
      if (!e) this.entries.set(b.key, (e = { batch: b, cls: primClass(b.prim), material: surfaceMaterial(b.prim, b.material, this.shared), shadow: shadowMaterial(b.prim, usesCards(b.material), this.shared), levels: [null, null, null] }));
      e.batch = b;
      this.live.push(e);
    }
    for (const [k, e] of this.entries)
      if (!seen.has(k)) for (const l of e.levels) if (l) l.mesh.count = 0;
  }

  /** 要る数が入る入れ物（足りなければ作り直す） */
  private level(e: Entry, lod: Lod, need: number): Level {
    const cur = e.levels[lod];
    if (cur && cur.cap >= need) return cur;
    if (cur) {
      this.scene.remove(cur.mesh);
      cur.mesh.geometry.dispose();
      cur.mesh.dispose();
    }
    const cap = Math.max(8, 1 << Math.ceil(Math.log2(need)));
    const src = geometryFor(e.batch.prim, lod);
    // 頂点は束どうしで共有し、個体ごとの色と動きだけを束に持つ
    const geo = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color', 'aRig', 'uv']) geo.setAttribute(name, src.getAttribute(name));
    geo.setIndex(src.getIndex());
    const look = new THREE.InstancedBufferAttribute(new Uint8Array(cap * 4), 4, true);
    look.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iLook', look);
    const extra = (name: string): THREE.InstancedBufferAttribute => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name, a);
      return a;
    };
    const posed = usesPose(motionKind(e.batch.prim));
    const anim = posed ? extra('iAnim') : null;
    const pose = posed ? extra('iPose') : null;
    const person = motionKind(e.batch.prim) === 'person';
    const stance = person ? extra('iStance') : null;
    const cond = person ? extra('iCond') : null;
    const mesh = new THREE.InstancedMesh(geo, e.material, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.customDepthMaterial = e.shadow;
    mesh.castShadow = lod > 0 || e.cls === 'place' || e.cls === 'post';
    this.scene.add(mesh);
    const level: Level = { mesh, look, anim, pose, stance, cond, cap };
    e.levels[lod] = level;
    return level;
  }

  /** 今のカメラで、描く個体と形の細かさを選び直して置く */
  layout(v: LayoutView): void {
    this.dyn = [];
    this.alive.clear();
    const { x: cx, y: cy, z: cz } = v.camera;
    const lists: [PrimInstance[], PrimInstance[], PrimInstance[]] = [[], [], []];
    let spent = 0;
    this.pending = false;
    for (const e of this.live) {
      for (const l of lists) l.length = 0;
      const k = e.batch.boost === 'none' ? 1 : v[e.batch.boost];
      const nearPx = NEAR_PX[e.cls];
      const midPx = MID_PX[e.cls];
      const minPx = MIN_PX[e.cls];
      for (const n of e.batch.instances) {
        const d = Math.max(0.5, Math.hypot(n.ax - cx, n.ay - cy, n.az - cz));
        const px = (sizeOf(e.cls, e.batch.prim, n) * k * v.pxPerRad) / d;
        if (px < (n.minPx ?? minPx)) continue;
        const lod = px >= nearPx ? 2 : px >= midPx ? 1 : 0;
        lists[lod].push(n);
        if (n.ref || (n.wander && px >= ALIVE_PX)) this.alive.add(n);
      }
      for (const lod of [2, 1] as const) {
        if (lists[lod].length === 0 || geometryReady(e.batch.prim, lod)) continue;
        if (this.eager || spent < BUILD_MS) {
          const t0 = performance.now();
          geometryFor(e.batch.prim, lod);
          spent += performance.now() - t0;
        } else {
          this.pending = true;
          for (const n of lists[lod]) lists[lod - 1].push(n);
          lists[lod].length = 0;
        }
      }
      for (const lod of LODS) this.fill(e, lod, lists[lod], k, v.own);
    }
    this.built = spent > 4;
  }

  private fill(e: Entry, lod: Lod, list: PrimInstance[], k: number, own: string | null): void {
    if (list.length === 0) {
      const l = e.levels[lod];
      if (l) l.mesh.count = 0;
      return;
    }
    const level = this.level(e, lod, list.length);
    const { mesh, look, anim, pose, stance, cond } = level;
    const arr = look.array as Uint8Array;
    list.forEach((n, i) => {
      const at = this.alive.has(n) ? this.actors.pose(n) : null;
      if (at) this.dyn.push({ level, i, n, k });
      compose(mesh.instanceMatrix.array as Float32Array, i, n, k, at, own !== null && n.ref === own);
      if (anim && pose) writePose(anim.array as Float32Array, pose.array as Float32Array, i, at, n);
      if (stance) writeStance(stance.array as Float32Array, i, at);
      if (cond) (cond.array as Float32Array).set(n.cond ?? NO_COND, i * 4);
      const t = n.tint ?? 0xffffff;
      arr[i * 4] = t >> 16;
      arr[i * 4 + 1] = (t >> 8) & 255;
      arr[i * 4 + 2] = t & 255;
      arr[i * 4 + 3] = at ? Math.round(at.talk * 255) : 0;
    });
    mesh.count = list.length;
    mesh.instanceMatrix.needsUpdate = true;
    look.needsUpdate = true;
    if (anim) anim.needsUpdate = true;
    if (pose) pose.needsUpdate = true;
    if (stance) stance.needsUpdate = true;
    if (cond) cond.needsUpdate = true;
  }

  /** 動く個体の形だけを、今の姿勢で書き直す */
  writeDynamic(own: string | null): void {
    const touched = new Set<Level>();
    for (const { level, i, n, k } of this.dyn) {
      const at = this.actors.pose(n);
      if (!at) continue;
      compose(level.mesh.instanceMatrix.array as Float32Array, i, n, k, at, own !== null && n.ref === own);
      if (level.anim && level.pose) writePose(level.anim.array as Float32Array, level.pose.array as Float32Array, i, at, n);
      if (level.stance) writeStance(level.stance.array as Float32Array, i, at);
      (level.look.array as Uint8Array)[i * 4 + 3] = Math.round(at.talk * 255);
      touched.add(level);
    }
    for (const l of touched) {
      l.mesh.instanceMatrix.needsUpdate = true;
      l.look.needsUpdate = true;
      if (l.anim) l.anim.needsUpdate = true;
      if (l.pose) l.pose.needsUpdate = true;
      if (l.stance) l.stance.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const e of this.entries.values()) {
      for (const l of e.levels) l?.mesh.geometry.dispose();
      e.shadow.dispose();
      e.material.dispose();
    }
    this.entries.clear();
  }
}

const NO_COND = [0, 0, 0, 0] as const;
/** 人の姿勢を4つの値に詰めて書く（肘は 1/64 rad の整数部、振れは小数部） */
function writeStance(out: Float32Array, i: number, at: Posed | null): void {
  const o = i * 4;
  if (!at) {
    out.fill(0, o, o + 4);
    return;
  }
  const [lean, crouch, arm, elbow, swing] = at.stance;
  out[o] = lean;
  out[o + 1] = crouch;
  out[o + 2] = arm;
  out[o + 3] = Math.floor(Math.max(0, elbow) * 64) + Math.min(0.99, Math.max(0, swing));
}

/** 動きの値を書く。動かさない個体（遠くの動物）は、位置の種だけを変えて立たせておく */
function writePose(anim: Float32Array, pose: Float32Array, i: number, at: Posed | null, n: PrimInstance): void {
  const o = i * 4;
  if (at) {
    for (let q = 0; q < 4; q++) {
      anim[o + q] = at.anim[q];
      pose[o + q] = at.pose[q];
    }
    return;
  }
  anim[o] = (n.wander?.seed ?? 0) % 64;
  anim[o + 1] = 0;
  anim[o + 2] = n.wander?.kind === 'swim' ? 0.5 : 0;
  anim[o + 3] = 0;
  pose.fill(0, o, o + 4);
}

/**
 * 1つの形の置き方を行列に書く。k は遠景の拡大、at は今の姿勢（なければ置き場所のまま）。
 * hidden はプレイヤー視点の対象自身の身体（大きさ 0 で描かない）
 */
function compose(out: Float32Array, i: number, n: PrimInstance, k: number, at: Posed | null, hidden: boolean): void {
  // 動く個体の形は足元が中心（n.x = n.ax）なので、位置をそのまま置き換えられる
  const yaw = at ? at.yaw : n.yaw;
  const rx = at ? Math.cos(yaw) * at.fore * n.sx * k : (n.x - n.ax) * k;
  const rz = at ? Math.sin(yaw) * at.fore * n.sx * k : (n.z - n.az) * k;
  const pitch = at ? at.pitch + n.pitch : n.pitch;
  const ax = at ? at.x : n.ax;
  const ay = at ? at.y : n.ay;
  const az = at ? at.z : n.az;
  // 場面の yaw は +X → +Z（海の方）に回る
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const sx = hidden ? 0 : n.sx * k;
  const sy = hidden ? 0 : n.sy * k;
  const sz = hidden ? 0 : n.sz * k;
  const o = i * 16;
  out[o] = c * cp * sx;
  out[o + 1] = sp * sx;
  out[o + 2] = s * cp * sx;
  out[o + 3] = 0;
  out[o + 4] = -c * sp * sy;
  out[o + 5] = cp * sy;
  out[o + 6] = -s * sp * sy;
  out[o + 7] = 0;
  out[o + 8] = -s * sz;
  out[o + 9] = 0;
  out[o + 10] = c * sz;
  out[o + 11] = 0;
  out[o + 12] = ax + rx;
  out[o + 13] = at ? ay + at.lift * n.sy * k : ay + (n.y - n.ay) * k;
  out[o + 14] = az + rz;
  out[o + 15] = 1;
}
