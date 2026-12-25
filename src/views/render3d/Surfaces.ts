/**
 * 質感（docs/3d-graphics-2026-12-25.md）
 *
 * three の MeshStandardMaterial に、筆で塗ったような色むら・輪郭の光・葉の透け・風と歩みの揺れ・体積の霧を足す。
 * 霧：粗い升の濃さと地面の高さを1枚の絵にし、カメラから面までの間を数歩に分けて足し合わせる（窪地・海面に溜まり、上ほど薄い）。
 * 値はすべて表現の値で、世界の状態には触らない。
 */

import * as THREE from 'three';
import type { RenderMaterial, SurfaceKind } from '../../data/partMaterials';
import { primClass, type Prim } from '../../engine/render3d/PlanTypes';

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

/** 体積の霧。cgFog(目, 面の位置, 色) が霧を通した色を返す */
export const GLSL_FOG = /* glsl */ `
uniform sampler2D uFogMap;
uniform float uSize, uFogTop, uFogCap, uFogOn, uHaze, uTime, uSea;
uniform vec3 uFogCol, uSunDir, uSunCol, uHorizon;
float cgMist(vec3 p) {
  vec2 s = texture2D(uFogMap, p.xz / uSize).rg;
  float vis = 2000. * (1. - s.r) * (1. - s.r) + 15.;
  float h = max(0., p.y - max(s.g, uSea)) / (uFogTop * .75);
  return 2.77 / vis * smoothstep(0., .1, s.r) * exp(-h * h);
}
vec3 cgFog(vec3 eye, vec3 p, vec3 col) {
  vec3 ray = p - eye;
  float d = length(ray);
  vec3 dir = ray / max(d, 1e-4);
  float tau = 0.;
  if (uFogOn > .5) {
    const float N = 7.;
    for (float i = 0.; i < N; i++) {
      float a = i / N; float b = (i + 1.) / N;
      vec3 q = eye + ray * (a * a + b * b) * .5;
      /* 流れる濃淡 */
      float drift = .72 + .56 * cgNoise(vec3(q.x * .011 - uTime * .035, q.y * .02, q.z * .011 + uTime * .02));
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
`;

const BIT = { person: 1, creature: 2 } as const;
/** 泳ぐ生き物（体をくねらせる。葉や髪は風で揺れる） */
const SWIMMERS = new Set(['mirror_sardine', 'glow_minnow', 'migratory_shoal', 'scissor_shark', 'salt_eel', 'abyss_wyrm', 'shellback_turtle']);

/** 柄ごとの色むら：細かさ（1/m。前後・上下・左右）・強さ・照り返しの輪郭 */
const GRAIN: Record<SurfaceKind, { f: [number, number, number]; amp: number; rim: number; back: number }> = {
  plain: { f: [3, 3, 3], amp: 0.12, rim: 0.12, back: 0 },
  skin: { f: [5, 3, 5], amp: 0.14, rim: 0.25, back: 0 },
  cloth: { f: [14, 2.5, 14], amp: 0.3, rim: 0.22, back: 0.15 },
  fur: { f: [4, 13, 13], amp: 0.34, rim: 0.4, back: 0.1 },
  leaf: { f: [1.1, 1.1, 1.1], amp: 0.34, rim: 0.16, back: 0.5 },
  stone: { f: [0.9, 1.8, 0.9], amp: 0.42, rim: 0.1, back: 0 },
  wood: { f: [5, 1.4, 5], amp: 0.42, rim: 0.1, back: 0 },
  thatch: { f: [9, 2, 9], amp: 0.45, rim: 0.16, back: 0.08 },
  scale: { f: [9, 5, 9], amp: 0.26, rim: 0.32, back: 0 },
  crystal: { f: [2, 2, 2], amp: 0.2, rim: 0.7, back: 0.3 },
};

const fv = (v: number): string => v.toFixed(4);

/** 形と質感の束の材質。形の頂点の aRig（歩みの位相・揺れやすさ）と、個体ごとの iLook（色・動いているか）を使う */
export function surfaceMaterial(prim: Prim, r: RenderMaterial, shared: SharedUniforms): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color: new THREE.Color(r.color),
    roughness: Math.max(0.22, r.roughness),
    metalness: r.metalness * 0.35,
    emissive: new THREE.Color(r.emissive),
    emissiveIntensity: r.emissiveStrength,
    vertexColors: true,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const g = GRAIN[r.surface];
  const cls = primClass(prim);
  const id = prim.slice(2).split('.')[0];
  const swims = cls === 'creature' && SWIMMERS.has(id);
  // 歩み：振り幅・脚の付け根の高さ・速さ（人は m、生き物は体の高さを 1 とする）
  const gait = cls === 'person' ? [0.3, 0.95, 7] : [0.13, 0.6, 6];
  // 揺れ：草木は体の大きさに対する割合、人の髪と裾は m
  const sway = cls === 'person' ? 0.35 : cls === 'tree' ? 0.12 : 0.14;
  const glow = r.nightOnly ? 'uNight' : '(.35 + .65 * uNight)';
  const kind = cls === 'person' ? BIT.person : swims ? BIT.creature : 0;
  m.customProgramCacheKey = () => `cg|${r.surface}|${cls}|${kind}|${r.nightOnly ? 1 : 0}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec2 aRig; attribute vec4 iLook;
uniform float uTime, uWind;
varying vec3 vWPos; varying vec3 vObj;`)
      .replace('#include <color_vertex>', `#include <color_vertex>
vColor.rgb = mix(vec3(1.), vColor.rgb, .85) * pow(iLook.rgb, vec3(2.2));`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 cgScale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
vObj = position * ${cls === 'person' ? 'vec3(1.)' : 'cgScale'};
float cgPh = fract(dot(instanceMatrix[3].xz, vec2(.137, .271))) * 6.2832;
float cgStep = sin(uTime * ${fv(gait[2])} + cgPh) * aRig.x * iLook.a;
float cgLeg = clamp(1. - position.y / ${fv(gait[1])}, 0., 1.);
transformed.x += cgStep * cgLeg * ${fv(gait[0])};
transformed.y += max(0., cos(uTime * ${fv(gait[2])} + cgPh) * aRig.x) * iLook.a * cgLeg * ${fv(gait[0] * 0.3)};
${swims
    ? 'transformed.z += sin(uTime * 4. + cgPh - position.x * 7.) * aRig.y * .9 * iLook.a;'
    : `vec2 cgGust = vec2(sin(uTime * 1.3 + cgPh + instanceMatrix[3].x * .02), cos(uTime * 1.1 + cgPh * 1.7)) * .5 + vec2(sin(uTime * .37 + instanceMatrix[3].z * .01) * .8 + .5, .2);
transformed.xz += cgGust * aRig.y * ${fv(sway)} * (.35 + 1.4 * uWind);`}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
vWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWPos; varying vec3 vObj; uniform float uNight;
${GLSL_NOISE}${GLSL_FOG}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float cgA = cgNoiseAA(vObj * vec3(${g.f.map(fv).join(',')}));
float cgB = cgNoiseAA(vObj * vec3(${g.f.map((v) => fv(v * 0.27)).join(',')}) + 7.);
diffuseColor.rgb *= 1. + ${fv(g.amp)} * (cgA * .7 + cgB * 1.1 - .8);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.92, .99, 1.07), cgB * .45);
diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .6, .1))), diffuseColor.rgb, .74);`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance *= ${glow} * (.7 + .6 * cgB);`)
      .replace('#include <opaque_fragment>', `
vec3 cgView = normalize(vWPos - cameraPosition);
float cgEdge = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.);
float cgBack = max(dot(cgView, uSunDir), 0.);
outgoingLight += uHorizon * cgEdge * ${fv(g.rim * 0.5)} * (diffuseColor.rgb + .12);
outgoingLight += uSunCol * diffuseColor.rgb * (cgEdge * ${fv(g.rim * 1.2)} + ${fv(g.back * 0.5)}) * cgBack * cgBack;
outgoingLight = cgFog(cameraPosition, vWPos, outgoingLight);
#include <opaque_fragment>`);
  };
  return m;
}
