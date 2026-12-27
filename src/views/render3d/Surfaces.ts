/**
 * 質感（docs/3d-graphics-2026-12-25.md）
 *
 * three の MeshStandardMaterial に、表面の細かい凹凸と色むら（DetailTextures を置いた所の3方向から貼る）・葉や毛の札の抜き（FoliageTexture）・
 * 輪郭の光・葉の透け・風と歩みの揺れ・体積の霧を足す。
 * 霧：粗い升の濃さと地面の高さを1枚の絵にし、カメラから面までの間を数歩に分けて足し合わせる（窪地・海面に溜まり、上ほど薄い）。
 * 値はすべて表現の値で、世界の状態には触らない。
 */

import * as THREE from 'three';
import type { RenderMaterial, SurfaceKind } from '../../data/partMaterials';
import { creatureModelOf } from '../../data/creatureModels';
import { primClass, type Prim } from '../../engine/render3d/PlanTypes';
import { detailTextures, layerIndex, type Layer } from './DetailTextures';
import { foliageTexture } from './FoliageTexture';
import { CARD_UV } from './MeshBuilder';
import { MOTION_HEAD, motionCode, motionFunctions, motionKind, rigOf } from './Motion';

/** 描画器ごとに1組：すべての質感で共有する値（毎フレーム書き換える） */
export interface SharedUniforms {
  [name: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
  /** 風の強さ（0〜1）と海面の高さ（m） */
  uWind: THREE.IUniform<number>;
  uSea: THREE.IUniform<number>;
  /** 夜の度合い（灯り・自ら光る物の強さ） */
  uNight: THREE.IUniform<number>;
  uSunDir: THREE.IUniform<THREE.Vector3>;
  uSunCol: THREE.IUniform<THREE.Color>;
  /** 空の地平と天頂の色 */
  uHorizon: THREE.IUniform<THREE.Color>;
  uZenith: THREE.IUniform<THREE.Color>;
  /** 霧：濃さ（r）と地面の高さ（g）の絵・場面の広さ（m）・溜まる高さ・色・見下ろす時の濃さの上限・遠くの霞み */
  uFogMap: THREE.IUniform<THREE.Texture | null>;
  uSize: THREE.IUniform<number>;
  uFogTop: THREE.IUniform<number>;
  uFogCol: THREE.IUniform<THREE.Color>;
  uFogCap: THREE.IUniform<number>;
  uFogOn: THREE.IUniform<number>;
  uHaze: THREE.IUniform<number>;
  /** 窓の粗い升ごとの風 x・y、嵐（0/1）、気温（°C） */
  uClimate: THREE.IUniform<THREE.Texture | null>;
  /** 地面の升ごとの海面の高さ（m）と海草床の被覆 */
  uSeaMap: THREE.IUniform<THREE.Texture | null>;
  /** 霧の濃淡が風に流された量 */
  uDrift: THREE.IUniform<THREE.Vector2>;
  /** 目が水の中か（0/1）・目の所の海面の高さ（m）・水の色（上の明るい色と下の深い色） */
  uUnder: THREE.IUniform<number>;
  uEyeSea: THREE.IUniform<number>;
  uWaterUp: THREE.IUniform<THREE.Color>;
  uWaterDown: THREE.IUniform<THREE.Color>;
  /** 表面の質感の絵（層の配列）と、葉・毛の札の絵 */
  uDetail: THREE.IUniform<THREE.DataArrayTexture>;
  uLeaf: THREE.IUniform<THREE.DataTexture>;
}

export const createShared = (): SharedUniforms => ({
  uTime: { value: 0 },
  uWind: { value: 0.3 },
  uSea: { value: 0 },
  uNight: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0.4, 0.6, 0.3).normalize() },
  uSunCol: { value: new THREE.Color('#fff1dc') },
  uHorizon: { value: new THREE.Color('#b8c4cc') },
  uZenith: { value: new THREE.Color('#7f98ac') },
  uFogMap: { value: null },
  uSize: { value: 6100 },
  uFogTop: { value: 60 },
  uFogCol: { value: new THREE.Color('#cfd6dd') },
  uFogCap: { value: 1 },
  uFogOn: { value: 1 },
  uHaze: { value: 1 / 24000 },
  uClimate: { value: null },
  uSeaMap: { value: null },
  uDrift: { value: new THREE.Vector2() },
  uUnder: { value: 0 },
  uEyeSea: { value: 0 },
  uWaterUp: { value: new THREE.Color() },
  uWaterDown: { value: new THREE.Color() },
  uDetail: { value: detailTextures() },
  uLeaf: { value: foliageTexture() },
});

/** 色むらのもと（3次元の値の揺らぎ） */
export const GLSL_NOISE = /* glsl */ `
float cgHash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float cgNoise(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(cgHash(i), cgHash(i + vec3(1,0,0)), f.x), mix(cgHash(i + vec3(0,1,0)), cgHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(cgHash(i + vec3(0,0,1)), cgHash(i + vec3(1,0,1)), f.x), mix(cgHash(i + vec3(0,1,1)), cgHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
/* 画素より細かい揺らぎは平均に戻す（遠くのちらつきを防ぐ） */
float cgNoiseAA(vec3 p) { vec3 w = fwidth(p); return mix(cgNoise(p), .5, smoothstep(.35, 1.1, max(w.x, max(w.y, w.z)))); }
`;

/** 体積の霧と水の濁り。cgFog(目, 面の位置, 色) が霧（目が水の中なら水）を通した色を返す */
export const GLSL_FOG = /* glsl */ `
uniform sampler2D uFogMap;
uniform float uSize, uFogTop, uFogCap, uFogOn, uHaze, uTime, uSea;
uniform vec3 uFogCol, uSunDir, uSunCol, uHorizon;
uniform vec2 uDrift;
uniform float uUnder, uEyeSea;
uniform vec3 uWaterUp, uWaterDown;
float cgMist(vec3 p) {
  vec2 s = texture2D(uFogMap, p.xz / uSize).rg;
  float vis = 2000. * (1. - s.r) * (1. - s.r) + 15.;
  float h = max(0., p.y - max(s.g, uSea)) / (uFogTop * .75);
  return 2.77 / vis * smoothstep(0., .1, s.r) * exp(-h * h);
}
vec3 cgAirFog(vec3 eye, vec3 p, vec3 col) {
  vec3 ray = p - eye;
  float d = length(ray);
  vec3 dir = ray / max(d, 1e-4);
  float tau = 0.;
  if (uFogOn > .5) {
    const float N = 7.;
    for (float i = 0.; i < N; i++) {
      float a = i / N; float b = (i + 1.) / N;
      vec3 q = eye + ray * (a * a + b * b) * .5;
      /* 風の向きへ流れる濃淡 */
      float drift = .72 + .56 * cgNoise(vec3(q.x * .011 - uDrift.x, q.y * .02, q.z * .011 - uDrift.y));
      tau += cgMist(q) * drift * (b * b - a * a) * d;
    }
    tau = uFogCap * (1. - exp(-tau / uFogCap));
  }
  /* 日・月の方を向くと、霧が光を含んで明るい */
  float toSun = max(dot(dir, uSunDir), 0.);
  vec3 lit = uFogCol + uSunCol * (.10 * pow(toSun, 3.) + .22 * pow(toSun, 24.));
  vec3 far = uHorizon + uSunCol * .12 * pow(toSun, 6.);
  col = mix(far, col, exp(-d * uHaze));
  return mix(lit, col, exp(-tau));
}
vec3 cgFog(vec3 eye, vec3 p, vec3 col) {
  if (uUnder < .5) return cgAirFog(eye, p, col);
  vec3 ray = p - eye;
  float d = length(ray);
  vec3 dir = ray / max(d, 1e-4);
  /* len は視線が水の中を進む長さ。海面より上の点は、抜けた所から先にだけ空気の霧をかける */
  float len = d;
  if (p.y > uEyeSea) {
    len = d * clamp((uEyeSea - eye.y) / max(p.y - eye.y, 1e-4), 0., 1.);
    col = cgAirFog(eye + dir * len, p, col);
  }
  /* 海面より下の底や物は明るさを持ち上げる（暗い水の中で数 m 先が見えるように。見た目の候補値） */
  col *= 1. + 1.6 * smoothstep(.1, .6, uEyeSea - p.y);
  /* 水の散乱の色：上を向くと明るく、下を向くと暗い。目が深いほど少し暗い。係数は見た目の候補値 */
  vec3 water = mix(uWaterDown, uWaterUp, smoothstep(-.6, .7, dir.y)) * (.5 + .5 * exp(-max(uEyeSea - eye.y, 0.) / 14.));
  /* 波長ごとの減衰（1 m あたり。赤が最も速い。見た目の候補値） */
  return mix(water, col, exp(-len * vec3(.28, .10, .09)));
}
`;

/**
 * 表面の質感を置いた所の3方向から貼る。cgTri(位置, 法線, 層, 1枚の大きさ m) が xyz＝法線から引く傾き、w＝高さと色むら（整数部に色むら）
 */
export const GLSL_DETAIL = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2DArray uDetail;
struct CgDetail { vec3 g; float h; float v; };
CgDetail cgTri(vec3 p, vec3 n, float layer, float tile) {
  vec3 w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z;
  vec3 q = p / tile;
  vec4 a = texture(uDetail, vec3(q.z, q.y, layer));
  vec4 b = texture(uDetail, vec3(q.x, q.z, layer));
  vec4 c = texture(uDetail, vec3(q.x, q.y, layer));
  CgDetail r;
  vec2 sa = a.xy * 2. - 1.; vec2 sb = b.xy * 2. - 1.; vec2 sc = c.xy * 2. - 1.;
  r.g = vec3(0., sa.y, sa.x) * w.x + vec3(sb.x, 0., sb.y) * w.y + vec3(sc.x, sc.y, 0.) * w.z;
  r.h = a.z * w.x + b.z * w.y + c.z * w.z;
  r.v = a.w * w.x + b.w * w.y + c.w * w.z;
  return r;
}
`;

/**
 * 柄ごとの質感：貼る絵・1枚の大きさ（m）・凹凸の強さ・高さによる濃淡・広い色むら・輪郭の光・透け。
 * along は、絵を部材の向きに沿わせる（木目・茅・樹皮。頂点の uv が m で入っている）
 */
interface Grain {
  layer: Layer;
  tile: number;
  bump: number;
  amp: number;
  wide: number;
  rim: number;
  back: number;
  along?: boolean;
  /** 葉・毛の札（抜き）を使う */
  card?: boolean;
}
const GRAIN: Record<SurfaceKind, Grain> = {
  plain: { layer: 'skin', tile: 0.5, bump: 0.35, amp: 0.2, wide: 0.2, rim: 0.12, back: 0 },
  skin: { layer: 'skin', tile: 0.28, bump: 0.3, amp: 0.16, wide: 0.22, rim: 0.2, back: 0 },
  cloth: { layer: 'cloth', tile: 0.17, bump: 0.4, amp: 0.26, wide: 0.42, rim: 0.2, back: 0.1 },
  fur: { layer: 'fur', tile: 0.4, bump: 0.7, amp: 0.55, wide: 0.3, rim: 0.3, back: 0.12, card: true },
  leaf: { layer: 'turf', tile: 1.2, bump: 0.5, amp: 0.45, wide: 0.3, rim: 0.08, back: 0.14, card: true },
  stone: { layer: 'rock', tile: 1.7, bump: 0.9, amp: 0.62, wide: 0.4, rim: 0.06, back: 0 },
  wood: { layer: 'wood', tile: 0.85, bump: 0.75, amp: 0.6, wide: 0.35, rim: 0.06, back: 0, along: true },
  thatch: { layer: 'thatch', tile: 0.9, bump: 1.0, amp: 0.8, wide: 0.4, rim: 0.12, back: 0.05, along: true },
  scale: { layer: 'scale', tile: 0.7, bump: 0.8, amp: 0.5, wide: 0.35, rim: 0.25, back: 0 },
  crystal: { layer: 'rock', tile: 0.9, bump: 0.12, amp: 0.2, wide: 0.2, rim: 0.7, back: 0.3 },
};

const fv = (v: number): string => v.toFixed(4);

/** 札の抜き。縮んだ絵でも縁がきれいに出るよう、1画素の幅で切る */
const CARD_ALPHA = `float cgCut = texture2D(uLeaf, vCard - vec2(${fv(CARD_UV)}, 0.)).a; cgCut = (cgCut - .5) / max(fwidth(cgCut), .02) + .5;`;

/** 形と質感の束の材質。形の頂点の aRig（歩みの位相・揺れやすさ）と、個体ごとの iLook（色・動いているか）を使う */
export function surfaceMaterial(prim: Prim, r: RenderMaterial, shared: SharedUniforms): THREE.MeshStandardMaterial {
  const g = GRAIN[r.surface];
  const cls = primClass(prim);
  const id = prim.slice(2).split('.')[0];
  const kind = motionKind(prim);
  const m = new THREE.MeshStandardMaterial({
    color: new THREE.Color(r.color),
    roughness: Math.max(0.22, r.roughness),
    metalness: r.metalness * 0.35,
    emissive: new THREE.Color(r.emissive),
    emissiveIntensity: r.emissiveStrength,
    vertexColors: true,
    side: THREE.DoubleSide,
    alphaToCoverage: g.card === true,
  });
  // 樹皮：幹は板目でなく縦に裂けた皮
  const bark = r.surface === 'wood' && (cls === 'tree' || id === 'blackwood_tree');
  const layer: Layer = bark ? 'bark' : g.layer;
  // 小さい生き物は、体の大きさに合わせて絵を縮める
  const size = cls === 'creature' ? creatureModelOf(id)?.size : undefined;
  const fit = size ? Math.min(1.6, Math.max(0.02, Math.max(size.length, size.height) / 2.2)) : 1;
  const uTile = { value: (bark ? 1.5 : g.tile) * fit };
  const uLayer = { value: layerIndex(layer) };
  const glow = r.nightOnly ? 'uNight' : '(.35 + .65 * uNight)';
  const uRig = { value: rigOf(prim) };
  // 身体の状態を持つ形（人）
  const body = kind === 'person';
  m.customProgramCacheKey = () => `cg|${r.surface}|${cls}|${kind}|${r.nightOnly ? 1 : 0}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uTile, uLayer, uRig });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
${MOTION_HEAD}
${motionFunctions(kind)}
varying vec3 vWPos; varying vec3 vObj; varying vec3 vNObj; varying vec3 vAxX; varying vec3 vAxY; varying vec2 vCard;${body ? ' attribute vec4 iCond; varying vec4 vCond;' : ''}`)
      .replace('#include <color_vertex>', `#include <color_vertex>
vColor.rgb = vColor.rgb * pow(iLook.rgb, vec3(2.2));`)
      // 向きも一緒に曲げるので、法線を決める前に形を動かしておく
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
vec3 cgScale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
vec3 transformed = position; vec3 cgN = objectNormal;
${motionCode(prim)}
objectNormal = cgN;`)
      .replace('#include <begin_vertex>', `
vObj = position * ${cls === 'person' ? 'vec3(1.)' : 'cgScale'};
vNObj = normalize(normal / cgScale);
vAxX = normalize(mat3(viewMatrix) * instanceMatrix[0].xyz); vAxY = normalize(mat3(viewMatrix) * instanceMatrix[1].xyz);
vCard = uv;${body ? ' vCond = iCond;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
vWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWPos; varying vec3 vObj; varying vec3 vNObj; varying vec3 vAxX; varying vec3 vAxY; varying vec2 vCard;
uniform float uNight, uTile, uLayer; uniform sampler2D uLeaf;${body ? ' varying vec4 vCond;' : ''}
${GLSL_NOISE}${GLSL_FOG}${GLSL_DETAIL}
bool cgIsCard; CgDetail cgD; vec3 cgSlope; float cgThin;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
cgIsCard = ${g.card ? 'vCard.x > 30.' : 'false'}; cgThin = 0.;
if (cgIsCard) {
  ${CARD_ALPHA}
  if (cgCut < .08) discard;
  diffuseColor.a = clamp(cgCut, 0., 1.);
  vec4 cgT = texture2D(uLeaf, vCard - vec2(${fv(CARD_UV)}, 0.));
  cgThin = cgT.g;
  diffuseColor.rgb *= .42 + .86 * cgT.r;
  cgD.g = vec3(0.); cgD.h = .5; cgD.v = .5; cgSlope = vec3(0.);
} else {
${g.along
    ? `  vec4 cgW = vec4(0.);
  if (vCard.x > -8.) {
    /* 部材の向きに沿わせる：uv の増える向きを面の上で求める */
    vec2 cgUv = vCard / uTile;
    cgW = texture(uDetail, vec3(cgUv, uLayer));
    vec3 px = dFdx(-vViewPosition); vec3 py = dFdy(-vViewPosition);
    vec2 ux = dFdx(vCard); vec2 uy = dFdy(vCard);
    float det = ux.x * uy.y - ux.y * uy.x;
    vec3 tu = (px * uy.y - py * ux.y) * sign(det); vec3 tv = (py * ux.x - px * uy.x) * sign(det);
    vec2 sl = cgW.xy * 2. - 1.;
    cgSlope = normalize(tu + 1e-7) * sl.x + normalize(tv + 1e-7) * sl.y;
    cgD.h = cgW.z; cgD.v = cgW.w;
  } else {
    cgD = cgTri(vObj, normalize(vNObj), uLayer, uTile);
    cgSlope = mat3(vAxX, vAxY, cross(vAxX, vAxY)) * cgD.g;
  }`
    : `  cgD = cgTri(vObj, normalize(vNObj), uLayer, uTile);
  cgSlope = mat3(vAxX, vAxY, cross(vAxX, vAxY)) * cgD.g;`}
  float cgBig = cgNoiseAA(vObj * ${fv(cls === 'place' ? 0.55 : 1.6)});
  diffuseColor.rgb *= 1. + ${fv(g.amp)} * (cgD.h - .55) * 1.6 + ${fv(g.wide)} * ((cgD.v - .5) * .6 + (cgBig - .5) * .8);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.93, .99, 1.05), cgBig * .4);
}
diffuseColor.rgb = max(mix(vec3(dot(diffuseColor.rgb, vec3(.3, .6, .1))), diffuseColor.rgb, .72), 0.);${body ? `
/* 身体の状態（x 霧化・y 塩化・z 弱り・w 傷）。霧化は網の目に抜けて薄れる（透明の並べ替えをしない） */
if (vCond.x > 0. && cgHash(vec3(floor(gl_FragCoord.xy), 3.)) < vCond.x * .7) discard;
if (vCond.y + vCond.z + vCond.w > 0.) {
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .6, .1))) * .55, vCond.z * .8);
  float cgSp = cgNoiseAA(vObj * 5. + 4.) * .6 + cgNoiseAA(vObj * 14.) * .25 + cgD.h * .15;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24, .015, .01), vCond.w * (.04 + .76 * smoothstep(.6, .7, cgSp)));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .84, .87), min(1., vCond.y * (.35 + 1.1 * smoothstep(.36, .62, cgNoiseAA(vObj * 7.) * .45 + cgNoiseAA(vObj * 19. + 3.) * .3 + cgD.h * .25))));
}` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor * (1.12 - .3 * cgD.h), .05, 1.);`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
if (cgIsCard) { normal = normalize(vNormal); nonPerturbedNormal = normal; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
normal = normalize(normal - (cgSlope - normal * dot(cgSlope, normal)) * ${fv(g.bump)});`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance *= ${glow} * (.6 + .8 * cgD.v);`)
      .replace('#include <opaque_fragment>', `
vec3 cgView = normalize(vWPos - cameraPosition);
float cgEdge = pow(1. - abs(dot(normal, normalize(vViewPosition))), 4.);
float cgBack = max(dot(cgView, uSunDir), 0.);
outgoingLight += uHorizon * cgEdge * ${fv(g.rim * 0.5)} * (diffuseColor.rgb + .06);
outgoingLight += uSunCol * diffuseColor.rgb * (cgEdge * ${fv(g.rim * 1.2)} + ${fv(g.back * 0.6)} * (.4 + cgThin)) * cgBack * cgBack;
${body ? 'outgoingLight += vec3(.35, .55, .95) * vCond.x * (.08 + cgEdge * 1.4);' : ''}
outgoingLight = cgFog(cameraPosition, vWPos, outgoingLight);
#include <opaque_fragment>`);
  };
  return m;
}

/** 影の形：歩みと揺れ、札の抜きを影にも通す */
export function shadowMaterial(prim: Prim, card: boolean, shared: SharedUniforms): THREE.MeshDepthMaterial {
  const cls = primClass(prim);
  const kind = motionKind(prim);
  const uRig = { value: rigOf(prim) };
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => `cgs|${cls}|${kind}|${card ? 1 : 0}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uRig });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${MOTION_HEAD}\n${motionFunctions(kind)}\nvarying vec2 vCard;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvec3 cgN = vec3(0., 1., 0.);\n${motionCode(prim)}\nvCard = uv;`);
    if (card)
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uLeaf; varying vec2 vCard;')
        .replace('#include <map_fragment>', `#include <map_fragment>\nif (vCard.x > 30. && texture2D(uLeaf, vCard - vec2(${fv(CARD_UV)}, 0.)).a < .5) discard;`);
  };
  return m;
}
export const usesCards = (r: RenderMaterial): boolean => GRAIN[r.surface].card === true;
