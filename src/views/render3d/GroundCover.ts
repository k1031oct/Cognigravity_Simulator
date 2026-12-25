/**
 * 足元の草と石（docs/3d-graphics-2026-12-25.md）
 *
 * 見ている所の周りだけに、地形の要素と植生の被覆に応じた草の株・石・貝殻・結晶のかけらを散らす（data/placeModels の「地表に散らす小物」）。
 * 表現だけで、世界の状態の物ではない。置き場所は世界の升のハッシュで決まるので、離れて戻っても同じ所に同じ草がある。
 */

import * as THREE from 'three';
import { RENDER_MATERIALS } from '../../data/partMaterials';
import { ELEMENTS, type ElementId } from '../../data/landforms';
import { groundZ } from '../../engine/render3d/PlacePlan';
import { hash01, type Prim } from '../../engine/render3d/PlanTypes';
import type { Scene3D } from '../../engine/render3d/Scene3D';
import { MeshBuilder } from './MeshBuilder';
import { surfaceMaterial, type SharedUniforms } from './Surfaces';

type Kind = 'grass' | 'stone' | 'shard';
/** 要素ごとの草の生えやすさ・背（m）・色と、石・かけらの出やすさ */
const RULE: Partial<Record<ElementId, { grass: number; tall: number; tint: number; stone: number; shard: number }>> = {
  plain: { grass: 0.8, tall: 0.55, tint: 0xc0ba98, stone: 0.02, shard: 0 },
  grassland: { grass: 0.95, tall: 0.7, tint: 0xc2bb98, stone: 0.02, shard: 0 },
  forest: { grass: 0.6, tall: 0.45, tint: 0x9aa283, stone: 0.05, shard: 0 },
  jungle: { grass: 0.8, tall: 0.8, tint: 0x889478, stone: 0.02, shard: 0 },
  marsh: { grass: 0.8, tall: 1, tint: 0xa3a585, stone: 0.01, shard: 0 },
  mountain: { grass: 0.25, tall: 0.35, tint: 0x9a9a7c, stone: 0.2, shard: 0.012 },
  cliff: { grass: 0.05, tall: 0.3, tint: 0x8f9073, stone: 0.3, shard: 0.004 },
  tidal_flat: { grass: 0, tall: 0, tint: 0, stone: 0.05, shard: 0.02 },
  rock_shoal: { grass: 0, tall: 0, tint: 0, stone: 0.35, shard: 0.02 },
};
/** 半径に並べる升の数（片側） */
const REACH = 40;
const CAP: Record<Kind, number> = { grass: 5600, stone: 1800, shard: 500 };

function shape(kind: Kind): THREE.BufferGeometry {
  const b = new MeshBuilder(true);
  if (kind === 'grass')
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4;
      const r = 0.04 + 0.26 * hash01(3, i);
      b.blade([Math.cos(a) * r, -0.05, Math.sin(a) * r], [Math.cos(a) * 0.38, 1, Math.sin(a) * 0.38], 0.65 + 0.45 * hash01(4, i), 0.036, [-Math.sin(a), 0, Math.cos(a)], 0.22, 3, 0.9);
    }
  else if (kind === 'stone') b.blob([0, 0.18, 0], [0.55, 0.36, 0.42], 0.35, 4, 0);
  else for (let i = 0; i < 3; i++) b.crystal([0.08 * i - 0.08, -0.05, 0.06 * (i % 2)], [0.35 * (i - 1), 1, 0.2 * (i % 2)], 0.3 + 0.2 * hash01(5, i), 0.05);
  return b.build();
}

export class GroundCover {
  private readonly mesh: Record<Kind, THREE.InstancedMesh>;
  private readonly look: Record<Kind, THREE.InstancedBufferAttribute>;
  private data: Scene3D | null = null;
  private sizeM = 1;
  private at: { x: number; z: number; step: number } | null = null;

  constructor(scene: THREE.Scene, shared: SharedUniforms) {
    const look = {} as Record<Kind, THREE.InstancedBufferAttribute>;
    const make = (kind: Kind): THREE.InstancedMesh => {
      const g = shape(kind);
      look[kind] = new THREE.InstancedBufferAttribute(new Uint8Array(CAP[kind] * 4), 4, true);
      g.setAttribute('iLook', look[kind]);
      const r = kind === 'grass' ? { ...RENDER_MATERIALS.leaf, color: '#ffffff' } : kind === 'stone' ? RENDER_MATERIALS.stone : { ...RENDER_MATERIALS.shell, color: '#d8d3c4' };
      const m = new THREE.InstancedMesh(g, surfaceMaterial(`t:cover.${kind}` as Prim, r, shared), CAP[kind]);
      m.frustumCulled = false;
      m.receiveShadow = true;
      m.castShadow = kind !== 'shard';
      m.count = 0;
      scene.add(m);
      return m;
    };
    this.mesh = { grass: make('grass'), stone: make('stone'), shard: make('shard') };
    this.look = look;
  }

  setScene(s: Scene3D, sizeM: number): void {
    // 地形や被覆が変わっていても、次にカメラが動くまでは置き直さない（毎 Tick の組み直しを軽くする）
    if (!this.data || this.data.origin.x !== s.origin.x || this.data.origin.y !== s.origin.y || this.data.terrain.far !== s.terrain.far) this.at = null;
    this.data = s;
    this.sizeM = sizeM;
  }

  /** 見ている所 (x, z) の周り、見えの距離 dist に応じた広さに散らす */
  follow(x: number, z: number, dist: number): boolean {
    if (!this.data) return false;
    if (dist > 520) {
      const was = this.at !== null;
      for (const m of Object.values(this.mesh)) m.count = 0;
      this.at = null;
      return was;
    }
    const step = 0.95 * 1.6 ** Math.max(0, Math.round(Math.log(Math.max(1, dist / 45)) / Math.log(1.6)));
    if (this.at && this.at.step === step && Math.hypot(this.at.x - x, this.at.z - z) < step * REACH * 0.2) return false;
    this.at = { x, z, step };
    this.scatter(x, z, step);
    return true;
  }

  private scatter(fx: number, fz: number, step: number): void {
    const t = this.data!.terrain;
    // 草は、その場所の海面（内海・湾は外洋と違う）より上にだけ生える
    const sea = this.data!.fields.seaM;
    const n: Record<Kind, number> = { grass: 0, stone: 0, shard: 0 };
    const c0 = Math.round(fx / step);
    const r0 = Math.round(fz / step);
    const big = Math.min(2.4, Math.sqrt(step / 0.95));
    for (let r = r0 - REACH; r <= r0 + REACH; r++)
      for (let c = c0 - REACH; c <= c0 + REACH; c++) {
        const key = c * 7919 + r;
        const h = hash01(0x51a1, key);
        const x = (c + hash01(0x51a2, key) - 0.5) * step;
        const z = (r + hash01(0x51a3, key) - 0.5) * step;
        const u = x / this.sizeM;
        const v = z / this.sizeM;
        if (u <= 0 || v <= 0 || u >= 1 || v >= 1) continue;
        const edge = Math.hypot(x - fx, z - fz) / (step * REACH);
        if (edge >= 1) continue;
        const e = ELEMENTS[t.element[Math.floor(v * t.elementRows) * t.elementCols + Math.floor(u * t.elementCols)]];
        const rule = RULE[e];
        if (!rule) continue;
        const y = groundZ(t, u, v);
        const g = Math.floor(v * t.rows) * t.cols + Math.floor(u * t.cols);
        // 草はまとまって生える：粗い升の揺らぎで疎密をつける。踏まれた道には生えない
        const patch = hash01(0x51a4, Math.floor(x / 9) * 911 + Math.floor(z / 9));
        const grass = rule.grass * t.cover[g] * (1 - Math.min(1, t.trodden[g] * 1.3)) * (0.35 + 0.85 * patch);
        const kind: Kind | null = h < grass && y > sea[g] + 0.6 ? 'grass' : h > 1 - rule.stone ? 'stone' : h > 1 - rule.stone - rule.shard ? 'shard' : null;
        if (!kind || n[kind] >= CAP[kind]) continue;
        const fade = Math.min(1, (1 - edge) * 5);
        const h2 = hash01(0x51a5, key);
        const k = (kind === 'grass' ? rule.tall * (0.6 + 0.7 * h2) : kind === 'stone' ? 0.25 + 1.1 * h2 ** 4 : 0.5 + 0.5 * h2) * big * fade;
        const yaw = h2 * 37;
        const wide = kind === 'grass' ? k * 1.15 : k;
        const a = this.mesh[kind].instanceMatrix.array as Float32Array;
        const o = n[kind] * 16;
        a[o] = Math.cos(yaw) * wide;
        a[o + 1] = 0;
        a[o + 2] = Math.sin(yaw) * wide;
        a[o + 4] = 0;
        a[o + 5] = k;
        a[o + 6] = 0;
        a[o + 8] = -Math.sin(yaw) * wide;
        a[o + 9] = 0;
        a[o + 10] = Math.cos(yaw) * wide;
        a[o + 12] = x;
        a[o + 13] = y;
        a[o + 14] = z;
        a[o + 15] = 1;
        const l = this.look[kind].array as Uint8Array;
        const q = n[kind] * 4;
        const tint = kind === 'grass' ? rule.tint : 0xe6e2da;
        const br = 0.8 + 0.25 * hash01(0x51a6, key);
        l[q] = Math.min(255, (tint >> 16) * br);
        l[q + 1] = Math.min(255, ((tint >> 8) & 255) * br);
        l[q + 2] = Math.min(255, (tint & 255) * br);
        n[kind]++;
      }
    for (const kind of Object.keys(n) as Kind[]) {
      this.mesh[kind].count = n[kind];
      this.mesh[kind].instanceMatrix.needsUpdate = true;
      this.look[kind].needsUpdate = true;
    }
  }
}
