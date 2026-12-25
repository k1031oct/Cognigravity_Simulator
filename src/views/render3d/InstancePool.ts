/**
 * 描画の束（engine/render3d/RenderPlan）を InstancedMesh に置く。
 * - 遠近の描き分け：個体ごとに画面での大きさ（画素）を見て、近ければ細かい形・遠ければ粗い形に振り分け、点にも満たないものは描かない
 * - 遠景の拡大：見下ろしている時は人と動物を足元を中心に大きく描く（森の木は少しだけ。草と場所は実寸）
 * - 動く個体（人・人里の脅威）の行列だけを、補間した姿勢で書き直す
 */

import * as THREE from 'three';
import { primClass, type PrimBatch, type PrimClass, type PrimInstance, type RenderPlan } from '../../engine/render3d/PlanTypes';
import { geometryFor, geometryReady } from './Geometries';
import type { Lod } from './MeshBuilder';
import { shadowMaterial, surfaceMaterial, usesCards, type SharedUniforms } from './Surfaces';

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

/** 間近の形・ふつうの形で描く、画面での大きさ（画素）の下限 */
const NEAR_PX: Record<PrimClass, number> = { post: 1e9, creature: 230, person: 260, place: 150, tree: 520, goods: 200 };
const MID_PX: Record<PrimClass, number> = { post: 1e9, creature: 40, person: 44, place: 30, tree: 95, goods: 40 };
/** これより小さければ描かない（画素） */
const MIN_PX: Record<PrimClass, number> = { post: 1.2, creature: 1, person: 0.4, place: 0.5, tree: 1, goods: 1.2 };

/** 形の実際の大きさ（m）。人と置かれた物は実寸で組んである（倍率 1 前後） */
const sizeOf = (cls: PrimClass, prim: string, n: PrimInstance): number =>
  cls === 'person' ? 1.8 * n.sy : cls === 'goods' ? (prim.includes('crystal') ? 40 : 3) * n.sy : Math.max(n.sx, n.sy, n.sz);

interface Level {
  mesh: THREE.InstancedMesh;
  look: THREE.InstancedBufferAttribute;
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
/** 1回の選び直しで、新しい形を組むのに使う時間の目安（ms）。超えたら残りは次の回まで粗い形で描く */
const BUILD_MS = 12;

export class InstancePool {
  private readonly entries = new Map<string, Entry>();
  private live: Entry[] = [];
  /** 動く個体の形（補間とプレイヤー視点で書き直す所） */
  dyn: { mesh: THREE.InstancedMesh; i: number; n: PrimInstance; k: number }[] = [];

  /** まだ細かい形にできていない個体がある（次のコマで続きを組む） */
  pending = false;
  /** 直前の選び直しで形を組んだ（そのコマの遅さを描画の重さと数えない） */
  built = false;
  /** 待たずに全部組む（撮影用） */
  eager = false;

  constructor(private readonly scene: THREE.Scene, private readonly shared: SharedUniforms) {}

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
    const mesh = new THREE.InstancedMesh(geo, e.material, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.customDepthMaterial = e.shadow;
    mesh.castShadow = lod > 0 || e.cls === 'place' || e.cls === 'post';
    this.scene.add(mesh);
    const level = { mesh, look, cap };
    e.levels[lod] = level;
    return level;
  }

  /** 今のカメラで、描く個体と形の細かさを選び直して置く */
  layout(v: LayoutView): void {
    this.dyn = [];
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
        lists[px >= nearPx ? 2 : px >= midPx ? 1 : 0].push(n);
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
    const { mesh, look } = this.level(e, lod, list.length);
    const arr = look.array as Uint8Array;
    list.forEach((n, i) => {
      if (n.ref) this.dyn.push({ mesh, i, n, k });
      compose(mesh.instanceMatrix.array as Float32Array, i, n, k, null, own !== null && n.ref === own);
      const t = n.tint ?? 0xffffff;
      arr[i * 4] = t >> 16;
      arr[i * 4 + 1] = (t >> 8) & 255;
      arr[i * 4 + 2] = t & 255;
      arr[i * 4 + 3] = n.moving ? 255 : 0;
    });
    mesh.count = list.length;
    mesh.instanceMatrix.needsUpdate = true;
    look.needsUpdate = true;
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
      for (const l of e.levels) l?.mesh.geometry.dispose();
      e.shadow.dispose();
      e.material.dispose();
    }
    this.entries.clear();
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
