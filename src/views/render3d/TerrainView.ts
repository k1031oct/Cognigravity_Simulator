/**
 * 地形の描画（docs/3d-graphics-2026-12-25.md）
 *
 * - 近景（始まりの土地の窓）：地面の升の高さを双一次でつないだ細かい面。色は地形の要素・植生の被覆・踏み固められた道から決める
 * - 遠景（世界全体）：粗い格子の山並みと海岸。窓の所は抜いてある
 * - 岩肌（急な斜面）・波打ち際の濡れ・干潟の水たまり・川と湖の照り返しは、面の傾きと海面の高さから描画の側で出す
 *   （窓の中の海面は、その場所の潮。升ごとの絵 uSeaMap から引く）
 * - 海草床の緑・灰の灰白・溶岩の暗い殻と赤い割れ目は頂点の aMark（遠景にも灰と溶岩）。0°C 以下の升は霜で白く、嵐の升は暗い
 */

import * as THREE from 'three';
import { ELEMENTS, type ElementId } from '../../data/landforms';
import { groundZ } from '../../engine/render3d/PlacePlan';
import type { Scene3D } from '../../engine/render3d/Scene3D';
import { GLSL_FOG, GLSL_NOISE, type SharedUniforms } from './Surfaces';

/** 要素ごとの地面の色と、草の付きやすさ・水面の度合い */
const LOOK: Record<ElementId, { color: string; green: number; water: number }> = {
  outer_sea: { color: '#4d5557', green: 0, water: 0 },
  inner_sea: { color: '#5b625e', green: 0, water: 0 },
  tidal_flat: { color: '#80786a', green: 0, water: 0 },
  rock_shoal: { color: '#5d5d59', green: 0, water: 0 },
  mountain: { color: '#807f79', green: 0.45, water: 0 },
  forest: { color: '#6b6550', green: 1, water: 0 },
  jungle: { color: '#5a573f', green: 1, water: 0 },
  plain: { color: '#8d8571', green: 0.9, water: 0 },
  marsh: { color: '#646049', green: 0.9, water: 0.12 },
  grassland: { color: '#8f8871', green: 1, water: 0 },
  cliff: { color: '#716c65', green: 0.15, water: 0 },
  river: { color: '#4a5a5e', green: 0, water: 1 },
  lake: { color: '#435459', green: 0, water: 1 },
};
const GREEN: Partial<Record<ElementId, string>> = { forest: '#525b45', jungle: '#435040', plain: '#777a5f', marsh: '#5a5f4b', grassland: '#7f8064', mountain: '#6c705d' };
const linear = (hex: string): [number, number, number] => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
const BASE = ELEMENTS.map((e) => linear(LOOK[e].color));
const GREENS = ELEMENTS.map((e) => linear(GREEN[e] ?? LOOK[e].color));
const PATH = linear('#9c8d73');

/** 色を組み直す最短の間隔（ms）：被覆や道はゆっくり変わる */
const REPAINT_MS = 5000;
/** 縁を下へ折り返す深さ（m。近景と遠景の継ぎ目のすき間を隠す） */
const SKIRT_M = 90;

function groundMaterial(shared: SharedUniforms): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => 'cg-ground';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aLand, aMark; varying vec3 vLand; varying vec3 vMark; varying vec3 vWPos; varying vec3 vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLand = aLand; vMark = aMark; vWPos = position; vUp = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vLand; varying vec3 vMark; varying vec3 vWPos; varying vec3 vUp; uniform vec3 uZenith; uniform float uNight;
uniform sampler2D uSeaMap, uClimate;
${GLSL_NOISE}${GLSL_FOG}
float cgWetness; float cgPool; float cgSea; float cgLava; float cgCrack;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 up = normalize(vUp);
float nBig = cgNoiseAA(vWPos * vec3(.012, .03, .012));
float nMid = cgNoiseAA(vWPos * vec3(.09, .16, .09) + 3.);
float nLow = cgNoiseAA(vWPos * vec3(.7, 1.3, .7) + 9.);
float nTiny = cgNoiseAA(vWPos * vec3(4.5, 7., 4.5));
/* 急な斜面は岩肌：横に走る層 */
float steep = 1. - up.y;
float rock = smoothstep(.16, .34, steep + (nMid - .5) * .16 + (nLow - .5) * .05) * (1. - vLand.x);
float strata = cgNoiseAA(vec3(vWPos.x * .02, vWPos.y * .34 + nMid * 2., vWPos.z * .02));
vec3 rockCol = mix(vec3(.105, .105, .102), vec3(.27, .255, .232), strata * .7 + nLow * .3);
diffuseColor.rgb = mix(diffuseColor.rgb, rockCol, rock);
/* 筆の跡 */
diffuseColor.rgb *= .52 + .34 * nBig + .3 * nMid + .26 * nLow + .16 * nTiny;
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.84, .98, 1.16), nBig * .5);
vec2 cgUv = vWPos.xz / uSize;
bool cgIn = cgUv.x > 0. && cgUv.y > 0. && cgUv.x < 1. && cgUv.y < 1.;
cgSea = cgIn ? texture2D(uSeaMap, cgUv).r : uSea;
vec4 air = cgIn ? texture2D(uClimate, cgUv) : vec4(0., 0., 0., 20.);
/* 海草床：海の底の緑。被覆が多いほど濃い */
float weed = smoothstep(0., .8, vMark.x * (.55 + .9 * nMid));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.022, .1, .035) * (.6 + .8 * nLow), weed * .85);
/* 灰：積もった厚さほど灰白 */
float ashy = smoothstep(0., .5, vMark.y * (.7 + .6 * nMid));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .35, .33) * (.75 + .5 * nLow), ashy * .88);
/* 霜：気温 0°C 以下の升（水の凍る物理の線。社会の線ではない）。水の上に出た地面だけ */
float frost = smoothstep(.2, -.2, air.a + (nMid - .5) * .3) * step(cgSea + .05, vWPos.y);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .68, .76), frost * (.45 + .35 * nBig) * (1. - .6 * rock));
diffuseColor.rgb *= 1. - .35 * air.b;
/* 海面から満ち潮の高さまでは濡れて暗い。平らな所には水が残る */
float above = vWPos.y - cgSea;
float shore = 1. - smoothstep(.2, 3.4, above + (nMid - .5) * 1.6);
cgPool = smoothstep(.56, .66, nMid * .65 + nLow * .22 + nBig * .13 + .03) * smoothstep(.06, .015, steep) * shore * step(-.05, above);
cgWetness = clamp(shore * .8, 0., 1.);
float river = smoothstep(.2, .4, vLand.x + (nMid - .5) * .12);
cgPool = max(cgPool, river);
diffuseColor.rgb *= 1. - .48 * cgWetness;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.018, .028, .032), cgPool * .85);
/* 溶岩：暗い殻と、赤い割れ目（割れ目が画素より細かい遠くでは、平均の明るさにする） */
cgLava = smoothstep(.02, .22, vMark.z + (nLow - .5) * .04 * step(.001, vMark.z));
vec3 lp = vWPos * vec3(.085, .03, .085);
float seam = abs(cgNoise(lp) - .5) + abs(cgNoise(lp * 2.7 + 5.) - .5) * .25;
cgCrack = mix(smoothstep(.11, .02, seam), .22, smoothstep(.25, .9, max(fwidth(lp.x), fwidth(lp.z))));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.022, .015, .013) * (.6 + .8 * nMid), cgLava);
cgWetness *= 1. - cgLava; cgPool *= 1. - cgLava;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(mix(.96, .42, cgWetness), .12, cgPool);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  /* 細かな凹凸（水の所は平ら） */
  float e = nMid * 2.2 + nLow * .34 + nTiny * .035;
  vec3 dpx = dFdx(vWPos); vec3 dpy = dFdy(vWPos);
  /* 遠くから見下ろす時は起伏を強めに見せる */
  float farK = 1. + .9 * smoothstep(900., 5000., length(vWPos - cameraPosition));
  vec3 nW = normalize(vUp * vec3(farK, 1., farK));
  vec3 r1 = cross(dpy, nW); vec3 r2 = cross(nW, dpx);
  float det = dot(dpx, r1);
  vec3 grad = sign(det) * (dFdx(e) * r1 + dFdy(e) * r2);
  vec3 bumped = normalize(abs(det) * nW - grad * .7 + nW * 1e-5);
  nW = normalize(mix(bumped, vec3(0., 1., 0.), cgPool));
  normal = normalize((viewMatrix * vec4(nW, 0.)).xyz);
}`)
      .replace('#include <opaque_fragment>', `
{
  vec3 v = normalize(vWPos - cameraPosition);
  float fres = .04 + .96 * pow(1. - max(-v.y, 0.), 4.);
  outgoingLight = mix(outgoingLight, mix(uZenith, uHorizon, .6), fres * (cgPool * .85 + cgWetness * .1));
  /* 割れ目の光は夜ほど目立つ */
  outgoingLight += vec3(1., .19, .025) * cgLava * cgCrack * (.55 + 2.4 * uNight);
  outgoingLight = cgFog(cameraPosition, vWPos, outgoingLight);
}
#include <opaque_fragment>`);
  };
  return m;
}

export class TerrainView {
  private readonly material: THREE.MeshStandardMaterial;
  private near: THREE.Mesh | null = null;
  private far: THREE.Mesh | null = null;
  private farOf: unknown = null;
  private heightKey = NaN;
  private paintedAt = -Infinity;

  constructor(private readonly scene: THREE.Scene, shared: SharedUniforms) {
    this.material = groundMaterial(shared);
  }

  apply(s: Scene3D, sizeM: number): void {
    const t = s.terrain;
    if (this.farOf !== t.far) {
      this.farOf = t.far;
      this.buildFar(s, sizeM);
      this.heightKey = NaN;
    }
    let key = 0;
    for (let i = 0; i < t.height.length; i += 7) key += t.height[i] * (i + 1);
    const now = performance.now();
    if (key === this.heightKey && now - this.paintedAt < REPAINT_MS) return;
    this.heightKey = key;
    this.paintedAt = now;
    this.buildNear(s, sizeM);
  }

  private replace(mesh: THREE.Mesh | null, g: THREE.BufferGeometry): THREE.Mesh {
    if (mesh) {
      mesh.geometry.dispose();
      mesh.geometry = g;
      return mesh;
    }
    const m = new THREE.Mesh(g, this.material);
    m.receiveShadow = true;
    m.frustumCulled = false;
    this.scene.add(m);
    return m;
  }

  private buildNear(s: Scene3D, sizeM: number): void {
    const t = s.terrain;
    const cols = t.elementCols;
    const rows = t.elementRows;
    const w = cols + 1;
    const n = w * (rows + 1);
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const land = new Float32Array(n * 3);
    const mark = new Float32Array(n * 3);
    const f = s.fields;
    // 地面の升ごとの値（海草床・灰）は、升の中心どうしをならして読む
    const smooth = (a: readonly number[], u: number, v: number): number => groundZ({ ...t, cols: f.groundCols, rows: f.groundRows, height: a }, u, v);
    for (let r = 0; r <= rows; r++)
      for (let c = 0; c <= cols; c++) {
        const i = r * w + c;
        const u = c / cols;
        const v = r / rows;
        pos[i * 3] = u * sizeM;
        pos[i * 3 + 1] = groundZ(t, u, v);
        pos[i * 3 + 2] = v * sizeM;
        const g = Math.min(t.rows - 1, Math.floor(v * t.rows)) * t.cols + Math.min(t.cols - 1, Math.floor(u * t.cols));
        const cover = t.cover[g];
        // 角を囲む升の要素をならす
        let water = 0;
        let k = 0;
        for (const [dr, dc] of [[-1, -1], [-1, 0], [0, -1], [0, 0]]) {
          const rr = r + dr;
          const cc = c + dc;
          if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) continue;
          const e = t.element[rr * cols + cc];
          const look = LOOK[ELEMENTS[e]];
          const green = look.green * cover;
          for (let q = 0; q < 3; q++) col[i * 3 + q] += BASE[e][q] * (1 - green) + GREENS[e][q] * green;
          water += look.water;
          mark[i * 3 + 2] += f.lava[rr * cols + cc];
          k++;
        }
        const road = Math.min(0.75, t.trodden[g] * 0.9);
        for (let q = 0; q < 3; q++) col[i * 3 + q] = (col[i * 3 + q] / k) * (1 - road) + PATH[q] * road;
        land[i * 3] = water / k;
        land[i * 3 + 1] = cover;
        land[i * 3 + 2] = road;
        mark[i * 3] = smooth(f.seagrass, u, v);
        mark[i * 3 + 1] = smooth(f.ash, u, v);
        mark[i * 3 + 2] /= k;
      }
    this.near = this.replace(this.near, grid(pos, col, land, mark, w, rows + 1, () => true));
  }

  private buildFar(s: Scene3D, sizeM: number): void {
    const f = s.terrain.far;
    const ox = s.origin.x * sizeM;
    const oz = s.origin.y * sizeM;
    const n = f.cols * f.rows;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const land = new Float32Array(n * 3);
    const mark = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      mark[i * 3 + 1] = f.ash[i];
      mark[i * 3 + 2] = f.lava[i];
      const c = i % f.cols;
      const r = Math.floor(i / f.cols);
      pos[i * 3] = c * f.stepWM - ox;
      pos[i * 3 + 1] = f.height[i];
      pos[i * 3 + 2] = r * f.stepHM - oz;
      // 遠景の川は1点が広すぎるので、水の照り返しは付けない
      const e = ELEMENTS[f.element[i]] === 'river' ? ELEMENTS.indexOf('plain') : f.element[i];
      const green = LOOK[ELEMENTS[e]].green * 0.75;
      for (let q = 0; q < 3; q++) col[i * 3 + q] = BASE[e][q] * (1 - green) + GREENS[e][q] * green;
      land[i * 3] = LOOK[ELEMENTS[e]].water;
    }
    const inside = (x: number, z: number): boolean => x > 0 && z > 0 && x < sizeM && z < sizeM;
    this.far = this.replace(this.far, grid(pos, col, land, mark, f.cols, f.rows, (x, z) => !inside(x, z)));
  }

  dispose(): void {
    this.near?.geometry.dispose();
    this.far?.geometry.dispose();
    this.material.dispose();
  }
}

/** 格子の面。keep が偽を返す升（真ん中の位置で見る）は抜き、面の縁は下へ折り返す */
function grid(pos: Float32Array, col: Float32Array, land: Float32Array, mark: Float32Array, w: number, h: number, keep: (x: number, z: number) => boolean): THREE.BufferGeometry {
  const cells = new Uint8Array((w - 1) * (h - 1));
  for (let r = 0; r < h - 1; r++)
    for (let c = 0; c < w - 1; c++) {
      const a = (r * w + c) * 3;
      const b = ((r + 1) * w + c + 1) * 3;
      cells[r * (w - 1) + c] = keep((pos[a] + pos[b]) / 2, (pos[a + 2] + pos[b + 2]) / 2) ? 1 : 0;
    }
  const on = (r: number, c: number): boolean => r >= 0 && c >= 0 && r < h - 1 && c < w - 1 && cells[r * (w - 1) + c] === 1;
  const idx: number[] = [];
  const edges: [number, number][] = [];
  for (let r = 0; r < h - 1; r++)
    for (let c = 0; c < w - 1; c++) {
      if (!on(r, c)) continue;
      const a = r * w + c;
      const b = a + 1;
      const d = a + w;
      idx.push(a, d, b, b, d, d + 1);
      if (!on(r - 1, c)) edges.push([a, b]);
      if (!on(r + 1, c)) edges.push([d + 1, d]);
      if (!on(r, c - 1)) edges.push([d, a]);
      if (!on(r, c + 1)) edges.push([b, d + 1]);
    }
  // 法線は折り返しを足す前の面だけで求める
  const base = new THREE.BufferGeometry();
  base.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  base.setIndex(idx);
  base.computeVertexNormals();
  const nor = base.getAttribute('normal').array as Float32Array;
  const n = pos.length / 3;
  const grow = (a: Float32Array, size: number): Float32Array => {
    const out = new Float32Array(a.length + edges.length * 2 * size);
    out.set(a);
    return out;
  };
  const p2 = grow(pos, 3);
  const n2 = grow(nor, 3);
  const c2 = grow(col, 3);
  const l2 = grow(land, 3);
  const m2 = grow(mark, 3);
  edges.forEach(([a, b], e) => {
    [a, b].forEach((from, j) => {
      const to = n + e * 2 + j;
      for (let q = 0; q < 3; q++) {
        p2[to * 3 + q] = pos[from * 3 + q] - (q === 1 ? SKIRT_M : 0);
        n2[to * 3 + q] = nor[from * 3 + q];
        c2[to * 3 + q] = col[from * 3 + q];
        l2[to * 3 + q] = land[from * 3 + q];
        m2[to * 3 + q] = mark[from * 3 + q];
      }
    });
    const lo = n + e * 2;
    idx.push(a, b, lo, b, lo + 1, lo);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p2, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(n2, 3));
  g.setAttribute('color', new THREE.BufferAttribute(c2, 3));
  g.setAttribute('aLand', new THREE.BufferAttribute(l2, 3));
  g.setAttribute('aMark', new THREE.BufferAttribute(m2, 3));
  g.setIndex(idx);
  return g;
}
