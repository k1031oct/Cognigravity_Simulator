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
import { smoothGround } from '../../engine/render3d/Ground';
import { groundZ } from '../../engine/render3d/PlacePlan';
import type { Scene3D } from '../../engine/render3d/Scene3D';
import { layerIndex } from './DetailTextures';
import { wobble } from './MeshBuilder';
import { GLSL_DETAIL, GLSL_FOG, GLSL_NOISE, type SharedUniforms } from './Surfaces';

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
const GREEN: Partial<Record<ElementId, string>> = { forest: '#56553f', jungle: '#474c39', plain: '#777a5f', marsh: '#5a5f4b', grassland: '#7f8064', mountain: '#6c705d' };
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
/** 遠景の点の間をいくつに分けるか */
const FAR_FINE = 3;

/** GLSL に書く層の番号 */
const layer = (l: Parameters<typeof layerIndex>[0]): string => `${layerIndex(l)}.`;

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
${GLSL_NOISE}${GLSL_FOG}${GLSL_DETAIL}
float cgWetness; float cgPool; vec3 cgGrad; float cgLava; float cgCrack;
/* 地面に寝かせて貼る：細かい目と、向きと大きさを変えた広い目を重ねて繰り返しを消す */
vec4 cgLay(vec2 p, float layer, float tile) {
  float far = smoothstep(60., 420., length(vWPos - cameraPosition));
  /* 広いむらごとに絵の貼る位置をずらし、となりのむらと混ぜる */
  float k = cgNoise(vec3(p.x, 1., p.y) * (.55 / tile)) * 9.;
  float i = floor(k);
  vec2 o0 = sin(vec2(3., 7.) * i) * 1.7;
  vec2 o1 = sin(vec2(3., 7.) * (i + 1.)) * 1.7;
  vec2 dx = dFdx(p) / tile; vec2 dy = dFdy(p) / tile;
  vec4 a0 = textureGrad(uDetail, vec3(p / tile + o0, layer), dx, dy);
  vec4 a1 = textureGrad(uDetail, vec3(p / tile + o1, layer), dx, dy);
  vec4 a = mix(mix(a0, a1, smoothstep(.2, .8, fract(k) + (a1.z - a0.z) * .3)), vec4(.5), far);
  vec4 b = mix(texture(uDetail, vec3(vec2(p.y * .8 - p.x * .6, p.x * .8 + p.y * .6) / (tile * 5.3), layer), 1.5), vec4(.5), .45 + .55 * far);
  return vec4((a.xy * 2. - 1.) + (b.xy * 2. - 1.) * .8, a.z * .7 + b.z * .3, a.w * .5 + b.w * .5);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 up = normalize(vUp);
float nBig = cgNoiseAA(vWPos * vec3(.012, .03, .012));
float nMid = cgNoiseAA(vWPos * vec3(.09, .16, .09) + 3.);
float nLow = cgNoiseAA(vWPos * vec3(.7, 1.3, .7) + 9.);
vec4 dSoil = cgLay(vWPos.xz, ${layer('soil')}, 3.1);
vec4 dTurf = cgLay(vWPos.xz + 7., ${layer('turf')}, 2.3);
CgDetail dRock = cgTri(vWPos, up, ${layer('rock')}, 6.5);
CgDetail dRock2 = cgTri(vWPos + 3., up, ${layer('rock')}, 31.);
/* 草の付いた所は草と落ち葉、踏まれた所・裸の所は土と小石。境目は高さの絵で入り組ませる */
vec4 dPeb = cgLay(vWPos.xz, ${layer('gravel')}, 1.7);
float stony = smoothstep(.5, .72, nMid * .55 + nLow * .45 + dPeb.z * .1);
dSoil = mix(dSoil, dPeb, stony * .85);
float bare = clamp(vLand.z * 1.5 + (.62 - vLand.y) * 1.1 + (nMid - .5) * 1.1 + (nBig - .5) * .6, 0., 1.);
float soil = smoothstep(.35, .65, bare + (dSoil.z - dTurf.z) * .5);
vec4 dGround = mix(dTurf, dSoil, soil);
vec3 gCol = diffuseColor.rgb;
gCol = mix(gCol * vec3(.9, .97, .86), gCol * vec3(.84, .8, .76), soil);
gCol = mix(vec3(dot(gCol, vec3(.3, .6, .1))), gCol, .82);
gCol *= .42 + 1.05 * dGround.z + .35 * (dGround.w - .5);
/* 急な斜面は岩肌：割れた面と、横に走る層。間の棚に土と草がのる */
float steep = 1. - up.y;
float rock = smoothstep(.13, .3, steep + (dRock2.h - .5) * .2 + (nMid - .5) * .1) * (1. - vLand.x);
float strata = cgNoiseAA(vec3(vWPos.x * .02, vWPos.y * .34 + nMid * 2., vWPos.z * .02));
vec3 rockCol = mix(vec3(.085, .086, .086), vec3(.25, .238, .218), strata * .45 + dRock.h * .35 + dRock2.h * .3);
rockCol = mix(rockCol, gCol * .8, .5 * smoothstep(.6, .9, up.y + (dRock.h - .5) * .3));
diffuseColor.rgb = mix(gCol, rockCol, rock);
cgGrad = mix(vec3(dGround.x, 0., dGround.y) * .5, dRock.g * .8 + dRock2.g * .8, rock);
diffuseColor.rgb *= .8 + .24 * nBig + .2 * nMid;
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.86, .98, 1.1), nBig * .45);
float cgHigh = mix(dGround.z, dRock.h, rock);
vec2 cgUv = vWPos.xz / uSize;
bool cgIn = cgUv.x > 0. && cgUv.y > 0. && cgUv.x < 1. && cgUv.y < 1.;
float cgSea = cgIn ? texture2D(uSeaMap, cgUv).r : uSea;
vec4 air = cgIn ? texture2D(uClimate, cgUv) : vec4(0., 0., 0., 20.);
/* 灰：積もった厚さほど灰白。凹みから先に埋まり、地面の細かな起伏を消す */
float ashy = smoothstep(.02, .5, vMark.y * (.7 + .6 * nMid) + (.5 - cgHigh) * .25 * step(.001, vMark.y)) * (1. - .55 * rock);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .32, .305) * (.7 + .4 * dSoil.z + .2 * nLow), ashy * .9);
cgGrad *= 1. - .55 * ashy;
/* 霜：気温 0°C 以下の升（水の凍る物理の線。社会の線ではない）。水の上に出た地面の、出っ張りから白くなる */
float frost = smoothstep(.2, -.2, air.a + (nMid - .5) * .3) * step(cgSea + .05, vWPos.y);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .68, .76), frost * clamp(.25 + .35 * nBig + (cgHigh - .45) * 1.3, 0., .85) * (1. - .5 * rock));
diffuseColor.rgb *= 1. - .35 * air.b;
/* 海面から満ち潮の高さまでは濡れて暗い。平らな所には水が残る */
float above = vWPos.y - cgSea;
float shore = 1. - smoothstep(.2, 3.4, above + (nMid - .5) * 1.6);
cgPool = smoothstep(.56, .64, nMid * .65 + nLow * .16 + nBig * .13 + .09 - .1 * cgHigh) * smoothstep(.06, .015, steep) * shore * step(-.05, above);
cgWetness = clamp(shore * .8, 0., 1.);
/* 波打ち際は砂紋と小石 */
vec4 dSand = cgLay(vWPos.xz, ${layer('sand')}, 2.6);
float peb = stony;
vec4 dShore = mix(dSand, dPeb, peb);
float beach = shore * (1. - rock) * (1. - vLand.y * .6);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .18, .148) * (.55 + .8 * dShore.z), beach * .8);
cgGrad = mix(cgGrad, vec3(dShore.x, 0., dShore.y) * .45, beach);
/* 海草床：海の底の緑。砂の間に株がまだらに付く。被覆が多いほど濃い */
float weed = smoothstep(.05, .75, vMark.x * (.55 + .9 * nMid) + (dTurf.z - .5) * .4 * step(.001, vMark.x));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .105, .04) * (.35 + 1.1 * dTurf.z), weed * .88);
float river = smoothstep(.2, .4, vLand.x + (nMid - .5) * .12);
cgPool = max(cgPool, river);
diffuseColor.rgb *= 1. - .48 * cgWetness;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.018, .028, .032), cgPool * .85);
/* 溶岩：割れて縮んだ暗い殻と、赤い割れ目（割れ目が画素より細かい遠くでは、平均の明るさにする） */
cgLava = smoothstep(.06, .24, vMark.z + (nLow - .5) * .08 * step(.001, vMark.z));
vec3 lp = vWPos * vec3(.085, .03, .085) + (dRock2.h - .5) * .35;
float seam = abs(cgNoise(lp) - .5) + abs(cgNoise(lp * 2.7 + 5.) - .5) * .25;
cgCrack = mix(smoothstep(.085, .015, seam), .16, smoothstep(.25, .9, max(fwidth(lp.x), fwidth(lp.z))));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .024, .022) * (.35 + 1.3 * dRock.h), cgLava);
cgGrad = mix(cgGrad, dRock.g * 1.1 + dRock2.g * .7, cgLava);
cgWetness *= 1. - cgLava; cgPool *= 1. - cgLava;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(mix(1. - .1 * cgHigh, .42, cgWetness), .12, cgPool);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  /* 遠くから見下ろす時は起伏を強めに見せる */
  float farK = 1. + .9 * smoothstep(900., 5000., length(vWPos - cameraPosition));
  vec3 nW = normalize(vUp * vec3(farK, 1., farK));
  vec3 bumped = normalize(nW - (cgGrad - nW * dot(cgGrad, nW)));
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

/** 要素の並びだけで決まる色のもと（点ごと）：被覆 0 の色・被覆 1 で足す色の差・水の度合い */
interface GroundBase {
  element: readonly number[];
  bare: Float64Array;
  lush: Float64Array;
  water: Float32Array;
}
function baseOf(t: Scene3D['terrain']): GroundBase {
  const cols = t.elementCols;
  const rows = t.elementRows;
  const n = (cols + 1) * (rows + 1);
  const bare = new Float64Array(n * 3);
  const lush = new Float64Array(n * 3);
  const water = new Float32Array(n);
  const elementAt = (r: number, c: number): number => t.element[Math.max(0, Math.min(rows - 1, r)) * cols + Math.max(0, Math.min(cols - 1, c))];
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c <= cols; c++) {
      const i = r * (cols + 1) + c;
      // 角を囲む4升で水の度合い、少しずらした広い範囲で地面の色をならす（升の角が見えないよう、境目を入り組ませる）
      let wet = 0;
      for (const [dr, dc] of [[-1, -1], [-1, 0], [0, -1], [0, 0]]) wet += LOOK[ELEMENTS[elementAt(r + dr, c + dc)]].water / 4;
      water[i] = wet;
      const wx = (wobble(c * 0.33, r * 0.33, 3, 71) - 0.5) * 5;
      const wy = (wobble(c * 0.33, r * 0.33, 9, 72) - 0.5) * 5;
      let sum = 0;
      for (let dr = -2; dr < 2; dr++)
        for (let dc = -2; dc < 2; dc++) {
          const e = elementAt(Math.round(r + wy) + dr, Math.round(c + wx) + dc);
          const look = LOOK[ELEMENTS[e]];
          // 川と湖の底の色は、岸の外までは広げない
          const k = (dr === -2 || dr === 1 ? 1 : 3) * (dc === -2 || dc === 1 ? 1 : 3) * (look.water > 0.5 ? 0.15 : 1);
          for (let q = 0; q < 3; q++) {
            bare[i * 3 + q] += BASE[e][q] * k;
            lush[i * 3 + q] += (GREENS[e][q] - BASE[e][q]) * look.green * k;
          }
          sum += k;
        }
      for (let q = 0; q < 3; q++) {
        bare[i * 3 + q] /= sum;
        lush[i * 3 + q] /= sum;
      }
    }
  return { element: t.element, bare, lush, water };
}

export class TerrainView {
  private readonly material: THREE.MeshStandardMaterial;
  private near: THREE.Mesh | null = null;
  private far: THREE.Mesh | null = null;
  private farOf: unknown = null;
  private heightKey = NaN;
  private paintedAt = -Infinity;
  private base: GroundBase | null = null;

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
    const same = key === this.heightKey;
    if (same && now - this.paintedAt < REPAINT_MS) return;
    this.heightKey = key;
    this.paintedAt = now;
    if (same && this.near && this.base?.element === t.element) this.repaint(s);
    else this.buildNear(s, sizeM);
  }

  /** 地面の形が同じ間は、被覆と道の色だけを書き直す（面・法線はそのまま） */
  private repaint(s: Scene3D): void {
    const t = s.terrain;
    const g = this.near!.geometry;
    const color = g.getAttribute('color') as THREE.BufferAttribute;
    const aLand = g.getAttribute('aLand') as THREE.BufferAttribute;
    const col = color.array as Float32Array;
    const land = aLand.array as Float32Array;
    const aMark = g.getAttribute('aMark') as THREE.BufferAttribute;
    const mark = aMark.array as Float32Array;
    this.paint(s, col, land, mark);
    // 縁の折り返しは、元の点と同じ色
    const from = g.userData.skirt as Uint32Array;
    const n = (t.elementCols + 1) * (t.elementRows + 1);
    from.forEach((f, e) => {
      for (let q = 0; q < 3; q++) {
        col[(n + e) * 3 + q] = col[f * 3 + q];
        land[(n + e) * 3 + q] = land[f * 3 + q];
        mark[(n + e) * 3 + q] = mark[f * 3 + q];
      }
    });
    color.needsUpdate = true;
    aLand.needsUpdate = true;
    aMark.needsUpdate = true;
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
    for (let r = 0; r <= rows; r++)
      for (let c = 0; c <= cols; c++) {
        const i = r * w + c;
        const u = c / cols;
        const v = r / rows;
        pos[i * 3] = u * sizeM;
        pos[i * 3 + 1] = groundZ(t, u, v);
        pos[i * 3 + 2] = v * sizeM;
      }
    if (this.base?.element !== t.element) this.base = baseOf(t);
    const col = new Float32Array(n * 3);
    const land = new Float32Array(n * 3);
    const mark = new Float32Array(n * 3);
    this.paint(s, col, land, mark);
    this.near = this.replace(this.near, grid(pos, col, land, mark, w, rows + 1, () => true));
  }

  /** 点ごとの色（要素の色と植生の色を被覆で混ぜ、道の色を重ねる）と、水・被覆・道の度合い、海草床・灰・溶岩の印 */
  private paint(s: Scene3D, col: Float32Array, land: Float32Array, mark: Float32Array): void {
    const t = s.terrain;
    const f = s.fields;
    const cols = t.elementCols;
    const rows = t.elementRows;
    const { bare, lush, water } = this.base!;
    // 升の中心の値を、間をつないで読む（被覆・道）
    const soft = (a: readonly number[], u: number, v: number): number => {
      const x = Math.max(0, Math.min(t.cols - 1.001, u * t.cols - 0.5));
      const y = Math.max(0, Math.min(t.rows - 1.001, v * t.rows - 0.5));
      const i = Math.floor(y) * t.cols + Math.floor(x);
      const p = x % 1;
      const q = y % 1;
      return (a[i] * (1 - p) + a[i + 1] * p) * (1 - q) + (a[i + t.cols] * (1 - p) + a[i + t.cols + 1] * p) * q;
    };
    for (let r = 0; r <= rows; r++)
      for (let c = 0; c <= cols; c++) {
        const i = r * (cols + 1) + c;
        const u = c / cols;
        const v = r / rows;
        const cover = soft(t.cover, u, v);
        const road = Math.min(0.75, soft(t.trodden, u, v) * 0.9);
        for (let q = 0; q < 3; q++) col[i * 3 + q] = (bare[i * 3 + q] + lush[i * 3 + q] * cover) * (1 - road) + PATH[q] * road;
        land[i * 3] = water[i];
        land[i * 3 + 1] = cover;
        land[i * 3 + 2] = road;
        mark[i * 3] = soft(f.seagrass, u, v);
        mark[i * 3 + 1] = soft(f.ash, u, v);
        // 溶岩は角を囲む4升の平均
        let lava = 0;
        for (const [dr, dc] of [[-1, -1], [-1, 0], [0, -1], [0, 0]]) lava += f.lava[Math.max(0, Math.min(rows - 1, r + dr)) * cols + Math.max(0, Math.min(cols - 1, c + dc))] / 4;
        mark[i * 3 + 2] = lava;
      }
  }

  /** 遠景は一度だけ作る。粗い点の間をなめらかにつないで細かくし、色もならす */
  private buildFar(s: Scene3D, sizeM: number): void {
    const f = s.terrain.far;
    const ox = s.origin.x * sizeM;
    const oz = s.origin.y * sizeM;
    const cols = (f.cols - 1) * FAR_FINE + 1;
    const rows = (f.rows - 1) * FAR_FINE + 1;
    const n = cols * rows;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const land = new Float32Array(n * 3);
    const mark = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const c = (i % cols) / FAR_FINE;
      const r = Math.floor(i / cols) / FAR_FINE;
      pos[i * 3] = c * f.stepWM - ox;
      pos[i * 3 + 1] = smoothGround(f.height, f.cols, f.rows, c + 0.5, r + 0.5);
      pos[i * 3 + 2] = r * f.stepHM - oz;
      const c0 = Math.min(f.cols - 2, Math.floor(c));
      const r0 = Math.min(f.rows - 2, Math.floor(r));
      for (const [dr, dc] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
        const k = (dr ? r - r0 : 1 - (r - r0)) * (dc ? c - c0 : 1 - (c - c0));
        const at = f.element[(r0 + dr) * f.cols + c0 + dc];
        // 遠景の川は1点が広すぎるので、水の照り返しは付けない
        const e = ELEMENTS[at] === 'river' ? ELEMENTS.indexOf('plain') : at;
        const green = LOOK[ELEMENTS[e]].green * 0.75;
        for (let q = 0; q < 3; q++) col[i * 3 + q] += (BASE[e][q] * (1 - green) + GREENS[e][q] * green) * k;
        land[i * 3] += LOOK[ELEMENTS[e]].water * k;
        land[i * 3 + 1] += green * k;
        const g = (r0 + dr) * f.cols + c0 + dc;
        mark[i * 3 + 1] += f.ash[g] * k;
        mark[i * 3 + 2] += f.lava[g] * k;
      }
    }
    const inside = (x: number, z: number): boolean => x > 0 && z > 0 && x < sizeM && z < sizeM;
    this.far = this.replace(this.far, grid(pos, col, land, mark, cols, rows, (x, z) => !inside(x, z)));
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
  g.userData.skirt = Uint32Array.from(edges.flat());
  return g;
}
