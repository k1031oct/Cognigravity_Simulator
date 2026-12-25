/**
 * 描画の束（engine/render3d/RenderPlan）を InstancedMesh に置く。
 * - 遠近の描き分け：個体ごとに画面での大きさ（画素）を見て、近ければ細かい形・遠ければ粗い形に振り分け、点にも満たないものは描かない
 * - 遠景の拡大：見下ろしている時は人と動物を足元を中心に大きく描く（森の木は少しだけ。草と場所は実寸）
 * - 動く個体（人・人里の脅威）の行列だけを、補間した姿勢で書き直す
 */

import * as THREE from 'three';
import { primClass, type PrimBatch, type PrimClass, type PrimInstance, type RenderPlan } from '../../engine/render3d/PlanTypes';
import { geometryFor } from './Geometries';
import { poseDepthMaterial, speciesOf, surfaceMaterial, type SharedUniforms } from './Surfaces';
import type { Species } from '../../models/types';

/** 補間で足元を動かす量と向きの差 */
export interface Offset {
  dx: number;
  dy: number;
  dz: number;
  dyaw: number;
}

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

/** 姿勢・身体の状態を持たない形 */
const NONE = [0, 0, 0, 0] as const;

/** 細かい形で描く画面での大きさ（画素）の下限 */
const HI_PX: Record<PrimClass, number> = { post: 1e9, creature: 40, person: 40, place: 34, tree: 170, goods: 40 };
/** これより小さければ描かない（画素） */
const MIN_PX: Record<PrimClass, number> = { post: 1.2, creature: 1, person: 0.4, place: 0.5, tree: 1, goods: 1.2 };

/** 形の実際の大きさ（m）。人と置かれた物は実寸で組んである（倍率 1 前後） */
const sizeOf = (cls: PrimClass, prim: string, n: PrimInstance): number =>
  cls === 'person' ? 1.8 * n.sy : cls === 'goods' ? (prim.includes('crystal') ? 40 : 3) * n.sy : Math.max(n.sx, n.sy, n.sz);

interface Level {
  mesh: THREE.InstancedMesh;
  look: THREE.InstancedBufferAttribute;
  /** 人の束だけ：姿勢と身体の状態（PrimInstance.pose・body） */
  pose: THREE.InstancedBufferAttribute | null;
  body: THREE.InstancedBufferAttribute | null;
  cap: number;
}
interface Entry {
  batch: PrimBatch;
  cls: PrimClass;
  material: THREE.MeshStandardMaterial;
  hi: Level | null;
  lo: Level | null;
}

export class InstancePool {
  private readonly entries = new Map<string, Entry>();
  private live: Entry[] = [];
  /** 人の影の材質（種族ごと） */
  private readonly depth = new Map<Species, THREE.MeshDepthMaterial>();
  /** 動く個体の形（補間とプレイヤー視点で書き直す所） */
  dyn: { mesh: THREE.InstancedMesh; i: number; n: PrimInstance; k: number }[] = [];

  constructor(private readonly scene: THREE.Scene, private readonly shared: SharedUniforms) {}

  apply(plan: RenderPlan): void {
    this.live = [];
    const seen = new Set<string>();
    for (const b of plan.batches) {
      seen.add(b.key);
      let e = this.entries.get(b.key);
      if (!e) this.entries.set(b.key, (e = { batch: b, cls: primClass(b.prim), material: surfaceMaterial(b.prim, b.material, this.shared), hi: null, lo: null }));
      e.batch = b;
      this.live.push(e);
    }
    for (const [k, e] of this.entries)
      if (!seen.has(k)) for (const l of [e.hi, e.lo]) if (l) l.mesh.count = 0;
  }

  /** 要る数が入る入れ物（足りなければ作り直す） */
  private level(e: Entry, hi: boolean, need: number): Level {
    const cur = hi ? e.hi : e.lo;
    if (cur && cur.cap >= need) return cur;
    if (cur) {
      this.scene.remove(cur.mesh);
      cur.mesh.geometry.dispose();
      cur.mesh.dispose();
    }
    const cap = Math.max(8, 1 << Math.ceil(Math.log2(need)));
    const src = geometryFor(e.batch.prim, hi);
    // 頂点は束どうしで共有し、個体ごとの色と動きだけを束に持つ
    const geo = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color', 'aRig']) geo.setAttribute(name, src.getAttribute(name));
    const look = new THREE.InstancedBufferAttribute(new Uint8Array(cap * 4), 4, true);
    look.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iLook', look);
    const person = e.cls === 'person';
    const vec4s = (name: string): THREE.InstancedBufferAttribute => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name, a);
      return a;
    };
    const pose = person ? vec4s('iPose') : null;
    const body = person ? vec4s('iBody') : null;
    const mesh = new THREE.InstancedMesh(geo, e.material, cap);
    if (person) {
      const sp = speciesOf(e.batch.prim);
      let d = this.depth.get(sp);
      if (!d) this.depth.set(sp, (d = poseDepthMaterial(sp, this.shared)));
      mesh.customDepthMaterial = d;
    }
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.castShadow = hi || e.cls === 'tree' || e.cls === 'place' || e.cls === 'post';
    this.scene.add(mesh);
    const level = { mesh, look, pose, body, cap };
    if (hi) e.hi = level;
    else e.lo = level;
    return level;
  }

  /** 今のカメラで、描く個体と形の細かさを選び直して置く */
  layout(v: LayoutView): void {
    this.dyn = [];
    const { x: cx, y: cy, z: cz } = v.camera;
    const near: PrimInstance[] = [];
    const far: PrimInstance[] = [];
    for (const e of this.live) {
      near.length = 0;
      far.length = 0;
      const k = e.batch.boost === 'none' ? 1 : v[e.batch.boost];
      const hiPx = HI_PX[e.cls];
      const minPx = MIN_PX[e.cls];
      for (const n of e.batch.instances) {
        const d = Math.max(0.5, Math.hypot(n.ax - cx, n.ay - cy, n.az - cz));
        const px = (sizeOf(e.cls, e.batch.prim, n) * k * v.pxPerRad) / d;
        if (px < minPx) continue;
        (px >= hiPx ? near : far).push(n);
      }
      this.fill(e, true, near, k, v.own);
      this.fill(e, false, far, k, v.own);
    }
  }

  private fill(e: Entry, hi: boolean, list: PrimInstance[], k: number, own: string | null): void {
    if (list.length === 0) {
      const l = hi ? e.hi : e.lo;
      if (l) l.mesh.count = 0;
      return;
    }
    const { mesh, look, pose, body } = this.level(e, hi, list.length);
    const arr = look.array as Uint8Array;
    list.forEach((n, i) => {
      if (n.ref) this.dyn.push({ mesh, i, n, k });
      compose(mesh.instanceMatrix.array as Float32Array, i, n, k, null, own !== null && n.ref === own);
      const t = n.tint ?? 0xffffff;
      arr[i * 4] = t >> 16;
      arr[i * 4 + 1] = (t >> 8) & 255;
      arr[i * 4 + 2] = t & 255;
      arr[i * 4 + 3] = n.moving ? 255 : 0;
      if (pose) (pose.array as Float32Array).set(n.pose ?? NONE, i * 4);
      if (body) (body.array as Float32Array).set(n.body ?? NONE, i * 4);
    });
    mesh.count = list.length;
    mesh.instanceMatrix.needsUpdate = true;
    look.needsUpdate = true;
    if (pose) pose.needsUpdate = true;
    if (body) body.needsUpdate = true;
  }

  /** 動く個体の形だけを、補間した姿勢で書き直す */
  writeDynamic(offsetOf: (ref: string) => Offset | null, own: string | null): void {
    const touched = new Set<THREE.InstancedMesh>();
    const offs = new Map<string, Offset | null>();
    for (const d of this.dyn) {
      const ref = d.n.ref!;
      let off = offs.get(ref);
      if (off === undefined) offs.set(ref, (off = offsetOf(ref)));
      compose(d.mesh.instanceMatrix.array as Float32Array, d.i, d.n, d.k, off, own !== null && ref === own);
      touched.add(d.mesh);
    }
    for (const m of touched) m.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    for (const e of this.entries.values()) {
      for (const l of [e.hi, e.lo]) l?.mesh.geometry.dispose();
      e.material.dispose();
    }
    this.entries.clear();
    for (const d of this.depth.values()) d.dispose();
    this.depth.clear();
  }
}

/**
 * 1つの形の置き方を行列に書く。k は遠景の拡大、off は補間で足元を動かす量と向きの差（足元を中心に回す）。
 * hidden はプレイヤー視点の対象自身の身体（大きさ 0 で描かない）
 */
function compose(out: Float32Array, i: number, n: PrimInstance, k: number, off: Offset | null, hidden: boolean): void {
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
  // 場面の yaw は +X → +Z（海の方）に回る
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const cp = Math.cos(n.pitch);
  const sp = Math.sin(n.pitch);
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
  out[o + 13] = ay + (n.y - n.ay) * k;
  out[o + 14] = az + rz;
  out[o + 15] = 1;
}
