/**
 * 空・海・霧・光（docs/3d-graphics-2026-12-25.md）
 *
 * 場面（Scene3D）の日と月の高さ・海面の高さ・霧の濃さを、空の色・斜めの光と影・波と泡・体積の霧の絵に直す。
 * 場面の値を読むだけで、HUD の数字は出さない。
 * 升ごとの場（風・嵐・気温・海面・海草床）は2枚の絵にして、ほかの質感と共有する（Surfaces の uClimate・uSeaMap）。
 */

import * as THREE from 'three';
import { groundZ } from '../../engine/render3d/PlacePlan';
import type { Scene3D, Sky } from '../../engine/render3d/Scene3D';
import { hash01 } from '../../engine/render3d/PlanTypes';
import { paintMoon } from '../MoonGlyph';
import { GLSL_FOG, GLSL_NOISE, type SharedUniforms } from './Surfaces';

const SKY_R = 30000;
/** 月を置く距離（m）と大きさ */
const MOON_DIST = 24000;
const MOON_SIZE = 1500;
/** 影の絵の一辺（画素） */
const SHADOW_PX = 2048;
/** 海の深さの絵を、地面の升より何倍細かくするか */
const DEPTH_FINE = 4;
/** 嵐の雨・飛沫の筋の数（カメラの見ている所のまわりに散らし、嵐の升の上だけ出す） */
const STREAKS = 3200;
/** 水の色：海の浅い色と、深い色を浅い色へ WATER_LIFT だけ寄せた色に掛けて、少しだけ青緑へ寄せる（見た目の候補値） */
const WATER_UP = new THREE.Color().setRGB(0.6, 1.3, 1.45);
const WATER_DOWN = new THREE.Color().setRGB(0.6, 1.05, 1.2);
const WATER_LIFT = 0.3;

const lerpColor = (out: THREE.Color, a: string, b: string, t: number): THREE.Color => out.set(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));
const smooth = (a: number, b: number, v: number): number => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function halfTexture(w: number, h: number, linear = true): { tex: THREE.DataTexture; set: (i: number, r: number, g: number, b?: number, a?: number) => void } {
  const data = new Uint16Array(w * h * 4);
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.magFilter = tex.minFilter = linear ? THREE.LinearFilter : THREE.NearestFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return {
    tex,
    set: (i, r, g, b = 0, a = 0) => {
      data[i * 4] = THREE.DataUtils.toHalfFloat(r);
      data[i * 4 + 1] = THREE.DataUtils.toHalfFloat(g);
      data[i * 4 + 2] = THREE.DataUtils.toHalfFloat(b);
      data[i * 4 + 3] = THREE.DataUtils.toHalfFloat(a);
    },
  };
}

const SCREEN_OUT = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';

/**
 * 海の面の格子（場面の窓の辺を 1 とする座標）。窓の中は細かく、外は粗い。
 * 1枚の大きな四角のままだと、深度の誤差で海面より上の物まで隠れ、内海の海面の高さの差も出せない
 */
const SEA_CELLS = 72;
const SEA_REACH = [0.05, 0.15, 0.4, 0.8, 1.5, 2.5, 4, 6.5, 11];
function seaGeometry(): THREE.BufferGeometry {
  const line = [...SEA_REACH.map((v) => -v).reverse(), ...Array.from({ length: SEA_CELLS + 1 }, (_, i) => i / SEA_CELLS), ...SEA_REACH.map((v) => 1 + v)];
  const n = line.length;
  const pos = new Float32Array(n * n * 3);
  const idx: number[] = [];
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      pos[(r * n + c) * 3] = line[c];
      pos[(r * n + c) * 3 + 2] = line[r];
      if (r + 1 < n && c + 1 < n) idx.push(r * n + c, (r + 1) * n + c, r * n + c + 1, r * n + c + 1, (r + 1) * n + c, (r + 1) * n + c + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

export class SkySea {
  private readonly dome: THREE.Mesh;
  private readonly sea: THREE.Mesh;
  private readonly moon: THREE.Sprite;
  private readonly moonCanvas = document.createElement('canvas');
  private readonly moonTexture: THREE.CanvasTexture;
  /** 影を落とす主な光（昼は日、夜は月）と、空と地面の回り込む光 */
  private readonly key = new THREE.DirectionalLight('#fff1dc', 1);
  private readonly hemi = new THREE.HemisphereLight('#b9c8d6', '#5d564a', 1);
  private readonly keyDir = new THREE.Vector3(0, 1, 0);
  private fogTex: ReturnType<typeof halfTexture> | null = null;
  private depthKey = NaN;
  private nearTex: ReturnType<typeof halfTexture> | null = null;
  private farTex: ReturnType<typeof halfTexture> | null = null;
  private farOf: unknown = null;
  private climateTex: ReturnType<typeof halfTexture> | null = null;
  private seaTex: ReturnType<typeof halfTexture> | null = null;
  private readonly rain: THREE.LineSegments;
  private readonly own = {
    uStars: { value: 0 },
    uCloud: { value: 0.4 },
    uDay: { value: 1 },
    uWave: { value: 0.3 },
    uNear: { value: null as THREE.Texture | null },
    uFar: { value: null as THREE.Texture | null },
    uFarBox: { value: new THREE.Vector4() },
    uDeep: { value: new THREE.Color('#0d2530') },
    uShallow: { value: new THREE.Color('#4a6f72') },
    /** 雨の筋を散らす範囲：中心 x・z と半幅（m） */
    uRain: { value: new THREE.Vector3(0, 0, 100) },
  };

  /** 潮の表示・目が水の中か・水の上なら雨の筋と月を出すか */
  private tide = true;
  private under = false;
  private rainOn = false;
  private moonOn = false;

  constructor(private readonly scene: THREE.Scene, private readonly shared: SharedUniforms) {
    const uniforms = { ...shared, ...this.own };
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(SKY_R, 32, 24),
      new THREE.ShaderMaterial({
        uniforms, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
        vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); }',
        fragmentShader: `varying vec3 vDir; uniform vec3 uZenith; uniform float uStars, uCloud;
${GLSL_NOISE}${GLSL_FOG}
void main() {
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.);
  vec3 col = mix(uHorizon, uZenith, pow(smoothstep(0., .75, up), .55));
  float s = max(dot(d, uSunDir), 0.);
  col += uSunCol * (.10 * pow(s, 5.) + .30 * pow(s, 60.) + 5. * smoothstep(.99955, .9998, s) * (1. - uStars));
  /* 薄くたなびく雲（筆の跡のように横へ伸びる） */
  vec2 p = d.xz / (up + .16);
  float c = cgNoise(vec3(p * vec2(1.1, 2.3) + uTime * .004, 1.)) * .55 + cgNoise(vec3(p * vec2(2.7, 6.1) + uTime * .007, 5.)) * .3 + cgNoise(vec3(p * vec2(6., 15.), 9.)) * .15;
  c = smoothstep(.62 - uCloud * .32, .95 - uCloud * .2, c) * smoothstep(.02, .22, up);
  col = mix(col, uHorizon * 1.12 + uSunCol * .16 * pow(s, 3.), c * .75);
  /* 星 */
  vec3 q = floor(d * 300.);
  float st = step(.9982, cgHash(q)) * smoothstep(.55, .1, length(fract(d * 300.) - .5));
  col += st * uStars * (1. - c) * smoothstep(.05, .3, up) * vec3(.75, .82, 1.);
  gl_FragColor = vec4(cgFog(cameraPosition, cameraPosition + d * 5000., col), 1.);
  ${SCREEN_OUT}
}`,
      })
    );
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;

    const plane = seaGeometry();
    this.sea = new THREE.Mesh(
      plane,
      new THREE.ShaderMaterial({
        uniforms, transparent: true, depthWrite: false, forceSinglePass: true,
        vertexShader: `varying vec3 vWPos; uniform float uSize, uSea; uniform sampler2D uSeaMap;
void main() {
  /* 窓の中はその場所の海面へ動かす（窓の外と縁は外洋の高さ） */
  bool in1 = position.x >= 0. && position.z >= 0. && position.x <= 1. && position.z <= 1.;
  vWPos = vec3(position.x * uSize, in1 ? texture2D(uSeaMap, position.xz).r : uSea, position.z * uSize);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWPos, 1.);
}`,
        fragmentShader: `varying vec3 vWPos; uniform vec3 uZenith, uDeep, uShallow; uniform float uWave, uDay;
uniform sampler2D uNear, uFar, uSeaMap, uClimate; uniform vec4 uFarBox;
${GLSL_NOISE}${GLSL_FOG}
float swell(vec2 p) {
  float t = uTime;
  return cgNoiseAA(vec3(p * vec2(.028, .05) + vec2(t * .05, -t * .16), t * .05)) * 3.2
    + cgNoiseAA(vec3(p * vec2(.13, .22) + vec2(-t * .1, -t * .3), t * .12)) * .8
    + cgNoiseAA(vec3(p * vec2(.7, 1.1) + vec2(t * .3, -t * .5), t * .3)) * .16;
}
void main() {
  vec2 uv = vWPos.xz / uSize;
  bool in1 = uv.x > 0. && uv.y > 0. && uv.x < 1. && uv.y < 1.;
  float ground = in1 ? texture2D(uNear, uv).r : texture2D(uFar, vWPos.xz * uFarBox.zw + uFarBox.xy).r;
  /* 窓の中はその場所の海面（内海・湾は遅れて小さく動く）、外は外洋の海面 */
  vec2 place = in1 ? texture2D(uSeaMap, uv).rg : vec2(uSea, 0.);
  float depth = place.x - ground;
  float storm = in1 ? texture2D(uClimate, uv).b : 0.;
  vec3 v = vWPos - cameraPosition; float dist = length(v); v /= dist;
  float amp = (.18 + uWave * .5 + storm * .9) / (1. + dist * .0006);
  vec2 e = vec2(max(.15, dist * .0018), 0.);
  float h0 = swell(vWPos.xz);
  vec3 n = normalize(vec3((h0 - swell(vWPos.xz + e.xy)) / e.x * amp, 1., (h0 - swell(vWPos.xz + e.yx)) / e.x * amp));
  float fres = .03 + .97 * pow(1. - max(dot(-v, n), 0.), 5.);
  vec3 body = mix(uShallow, uDeep, 1. - exp(-max(depth, 0.) * .16));
  /* 海草床は水越しにも緑に透ける（窓の外には海草の値がないので、縁へ向けて消して段を出さない） */
  vec2 rim = min(uv, 1. - uv);
  float grassIn = smoothstep(0., .08, min(rim.x, rim.y));
  body = mix(body, vec3(.018, .085, .03) * (.25 + .75 * uDay), min(1., place.y) * .5 * grassIn * exp(-max(depth, 0.) * .05));
  body *= 1. - .4 * storm;
  vec3 refl = reflect(v, n);
  vec3 sky = mix(uHorizon, uZenith, smoothstep(0., .6, max(refl.y, 0.)));
  vec3 col = mix(body, sky, fres * .85);
  float sp = max(dot(refl, uSunDir), 0.);
  col += uSunCol * (pow(sp, 220.) * 3. + pow(sp, 24.) * .12) * (1. - .8 * smoothstep(800., 5000., dist));
  /* 波打ち際の泡：寄せては返す帯と、浅い所のまだらな泡 */
  float n1 = cgNoiseAA(vec3(vWPos.xz * .32, uTime * .15));
  float n2 = cgNoiseAA(vec3(vWPos.xz * 1.7, uTime * .3));
  float wash = depth + (n1 - .5) * .9 + sin(uTime * .55 + n1 * 5.) * .16;
  float foam = smoothstep(.5, .08, wash) * smoothstep(.25, .6, n2 + .2);
  foam = max(foam, smoothstep(.09, .02, abs(wash - .85)) * smoothstep(.45, .7, n1) * .6);
  float crest = smoothstep(.74, .9, cgNoiseAA(vec3(vWPos.xz * vec2(.05, .11) + vec2(uTime * .06, -uTime * .2), 2.))) * n2 * smoothstep(.6, 2., uWave);
  foam = clamp(max(foam, crest * .7), 0., 1.) * smoothstep(3500., 500., dist);
  /* 嵐の升は波頭が砕ける（見下ろしても見える大きさの白い筋） */
  float gale = smoothstep(.62, .8, cgNoiseAA(vec3(vWPos.xz * vec2(.03, .11) + vec2(uTime * .15, -uTime * .9), 4.)));
  foam = max(foam, storm * gale * (.5 + .5 * n1) * .55 * step(.05, depth));
  col = mix(col, (uHorizon * .8 + uSunCol * .16) * 1.05, foam * .75);
  float a = mix(1. - exp(-max(depth, 0.) * .55), 1., fres);
  a = max(clamp(a, .0, .97), foam * .8) * smoothstep(-.12, .04, depth);
  if (uUnder > .5) {
    /* 下から見た海面：真上の丸い窓は空が透けて明るく、外は水の色を映す。波で縁と明るさが揺れる（見た目の候補値） */
    float win = smoothstep(.6, .8, dot(v, n));
    col = mix(uWaterUp, mix(uHorizon, uZenith, .4) + uSunCol * .1, win) * clamp(1. + (n.x - n.z) * 1.2, .6, 1.4);
    a = .97 * smoothstep(-.12, .04, depth);
  }
  gl_FragColor = vec4(cgFog(cameraPosition, vWPos, col), a);
  ${SCREEN_OUT}
}`,
      })
    );
    this.sea.frustumCulled = false;
    this.sea.renderOrder = 5;

    // 嵐の筋：1本は2頂点。position に筋ごとの散らし（0〜1）、aEnd に端の区別
    const seed = new Float32Array(STREAKS * 6);
    const end = new Float32Array(STREAKS * 2);
    for (let i = 0; i < STREAKS; i++) {
      for (let k = 0; k < 2; k++) for (let q = 0; q < 3; q++) seed[i * 6 + k * 3 + q] = hash01(0x57a1 + q, i);
      end[i * 2 + 1] = 1;
    }
    const streaks = new THREE.BufferGeometry();
    streaks.setAttribute('position', new THREE.BufferAttribute(seed, 3));
    streaks.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    this.rain = new THREE.LineSegments(
      streaks,
      new THREE.ShaderMaterial({
        uniforms, transparent: true, depthWrite: false,
        vertexShader: `attribute float aEnd; uniform vec3 uRain; uniform float uTime, uSize, uSea; uniform sampler2D uClimate, uNear;
varying float vA;
void main() {
  float H = uRain.z;
  vec2 xz = uRain.xy + mod(position.xz * 2. * H - uRain.xy, 2. * H) - H;
  vec2 uv = xz / uSize;
  vec4 air = texture2D(uClimate, uv);
  bool on = air.b > .5 && uv.x > 0. && uv.y > 0. && uv.x < 1. && uv.y < 1.;
  float tall = clamp(H * .3, 18., 320.);
  float fall = fract(position.y - uTime * .8);
  vec3 dir = normalize(vec3(air.r * 1.8, -1., air.g * 1.8));
  vec3 p = vec3(xz.x, max(texture2D(uNear, uv).r, uSea) + fall * tall, xz.y);
  p.xz -= air.rg * 1.8 * fall * tall;
  p -= dir * aEnd * tall * .22;
  vA = (1. - aEnd * .7) * min(1., (1. - fall) * 4.);
  gl_Position = on ? projectionMatrix * viewMatrix * vec4(p, 1.) : vec4(2., 2., 2., 1.);
}`,
        fragmentShader: `varying float vA; uniform float uDay;
void main() {
  gl_FragColor = vec4(mix(vec3(.16, .2, .28), vec3(.82, .86, .9), uDay), vA * .6);
  ${SCREEN_OUT}
}`,
      })
    );
    this.rain.frustumCulled = false;
    this.rain.renderOrder = 6;
    this.rain.visible = false;

    this.moonCanvas.width = this.moonCanvas.height = 256;
    this.moonTexture = new THREE.CanvasTexture(this.moonCanvas);
    this.moonTexture.colorSpace = THREE.SRGBColorSpace;
    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.moonTexture, transparent: true, fog: false, depthWrite: false }));
    this.moon.scale.set(MOON_SIZE, MOON_SIZE, 1);

    this.key.castShadow = true;
    this.key.shadow.mapSize.set(SHADOW_PX, SHADOW_PX);
    this.key.shadow.radius = 2.5;
    scene.add(this.dome, this.sea, this.rain, this.moon, this.hemi, this.key, this.key.target);
  }

  /** 月の光が夜の主な光か（0 新月〜1）を含めて、空・光・海の色を決める */
  apply(s: Scene3D, sizeM: number, on: { night: boolean; tide: boolean; mist: boolean }): void {
    const u = this.shared;
    // 「月と夜の暗さ」を隠すと、昼の明るさで描く（月は出さない）
    const sky: Sky = on.night ? s.sky : { ...s.sky, daylight: 1, moonlight: 0, sunAltitude: Math.max(34, s.sky.sunAltitude) };
    const day = sky.daylight;
    const mist = s.fog.density.reduce((a, v) => a + v, 0) / Math.max(1, s.fog.density.length);
    const low = 1 - smooth(4, 34, sky.sunAltitude);
    // 窓のうち嵐の升の割合：嵐が広いほど空と光を暗くする
    const storm = s.fields.storm.reduce((a, v) => a + v, 0) / Math.max(1, s.fields.storm.length);
    const moonlit = sky.moonlight;

    // 日：山（東）から昇り海（西）へ沈む。月も同じ道
    const sunAz = on.night ? (((sky.gameHour - 12) / 24 + 0.25) % 1) * Math.PI * 2 : Math.PI * 0.35;
    const useSun = day > 0.12 || !on.night;
    if (useSun) dirOf(this.keyDir, Math.max(11, sky.sunAltitude), sunAz);
    else dirOf(this.keyDir, Math.max(12, sky.moonAltitude), sky.moonAzimuth);
    u.uSunDir.value.copy(this.keyDir);
    if (useSun) {
      lerpColor(this.key.color, '#fff0dc', '#ffc08c', low);
      this.key.intensity = (2.9 - 0.3 * low) * smooth(-3, 9, sky.sunAltitude) * (1 - 0.45 * mist);
    } else {
      this.key.color.set('#a3b8ea');
      this.key.intensity = 1.5 * Math.min(1, moonlit * 1.8);
    }
    this.key.intensity *= 1 - 0.5 * storm;
    u.uSunCol.value.copy(this.key.color).multiplyScalar(this.key.intensity * 0.42);

    // 空：昼は灰みの青、日が低いと地平が温かく、夜は月の光で青白く
    const nightHorizon = lerpColor(new THREE.Color(), '#0c1118', '#3a4a66', moonlit * 1.6);
    const nightZenith = lerpColor(new THREE.Color(), '#04060b', '#141f36', moonlit * 1.6);
    lerpColor(u.uHorizon.value, '#c3ccd1', '#cdb9a6', low * 0.8).lerp(new THREE.Color('#c9cfd2'), mist * 0.6);
    lerpColor(u.uZenith.value, '#6f8da6', '#65708a', low).lerp(new THREE.Color('#a9b3ba'), mist * 0.6);
    u.uHorizon.value.lerp(nightHorizon, 1 - day);
    u.uZenith.value.lerp(nightZenith, 1 - day);
    const gloom = new THREE.Color('#4b545e').multiplyScalar(0.15 + 0.85 * day);
    u.uHorizon.value.lerp(gloom, 0.65 * storm);
    u.uZenith.value.lerp(gloom, 0.75 * storm);
    u.uNight.value = 1 - 0.92 * smooth(0.1, 0.75, day);

    // 回り込む光：昼は灰白、日の低い時は青く、夜は月の光の分だけ暗い青
    const dusk = lerpColor(new THREE.Color(), '#c4ccd2', '#97a6c4', low);
    lerpColor(this.hemi.color, '#141b2b', '#4a5f8c', moonlit * 1.6).lerp(dusk, smooth(0, 0.35, day));
    lerpColor(this.hemi.groundColor, '#14161c', '#6d6a68', smooth(0, 0.5, day));
    this.hemi.intensity = (1.6 + 1.25 * smooth(0, 0.35, day) + 0.3 * moonlit) * (1 - 0.25 * storm);

    this.own.uStars.value = (1 - day) * (1 - 0.7 * mist);
    this.own.uCloud.value = 0.45 + 0.5 * Math.max(mist, storm);
    this.own.uDay.value = day;
    this.own.uWave.value = s.sea.waveM;
    lerpColor(this.own.uDeep.value, '#040a10', '#12303a', 0.12 + 0.88 * day);
    lerpColor(this.own.uShallow.value, '#0b161c', '#4c6c6b', 0.12 + 0.88 * day);
    u.uWind.value = Math.max(0, Math.min(1, (s.sea.waveM - 0.2) / 1.8));
    u.uSea.value = on.tide ? s.sea.level : -1e4;
    u.uSize.value = sizeM;
    this.tide = on.tide;
    this.sea.visible = on.tide;
    this.rainOn = storm > 0;
    this.applyFields(s, on.tide);

    // 月：欠け方は月齢で描き、沈んでいれば見せない。霧で霞む
    const ctx = this.moonCanvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 256, 256);
      paintMoon(ctx, 128, 128, 116, sky.moonPhase);
      this.moonTexture.needsUpdate = true;
    }
    this.moonOn = on.night && sky.moonAltitude > -2;
    this.showDry();
    const mat = this.moon.material as THREE.SpriteMaterial;
    mat.opacity = Math.max(0.12, (1 - 0.8 * mist) * (1 - 0.75 * day));
    dirOf(this.moonDir, sky.moonAltitude, sky.moonAzimuth);

    this.applyFog(s, on.mist);
    this.applyDepth(s, sizeM);
  }
  private readonly moonDir = new THREE.Vector3(0, 1, 0);

  /** 升ごとの場を絵にする。潮を隠す時は海面をなくす（地面の濡れも出ない） */
  private applyFields(s: Scene3D, tide: boolean): void {
    const f = s.fields;
    if (!this.climateTex) this.climateTex = halfTexture(f.cols, f.rows);
    for (let i = 0; i < f.windX.length; i++) this.climateTex.set(i, f.windX[i], f.windY[i], f.storm[i], f.temperatureC[i]);
    this.climateTex.tex.needsUpdate = true;
    if (!this.seaTex) this.seaTex = halfTexture(f.groundCols, f.groundRows);
    for (let i = 0; i < f.seaM.length; i++) this.seaTex.set(i, tide ? f.seaM[i] : -1e4, f.seagrass[i]);
    this.seaTex.tex.needsUpdate = true;
    this.shared.uClimate.value = this.climateTex.tex;
    this.shared.uSeaMap.value = this.seaTex.tex;
  }

  private applyFog(s: Scene3D, on: boolean): void {
    const f = s.fog;
    const t = s.terrain;
    if (!this.fogTex) this.fogTex = halfTexture(f.cols, f.rows);
    const kc = t.cols / f.cols;
    const kr = t.rows / f.rows;
    for (let r = 0; r < f.rows; r++)
      for (let c = 0; c < f.cols; c++) {
        // 升の地面の高さは低い方へ寄せる（霧は窪地に溜まる）
        let sum = 0;
        let min = Infinity;
        for (let i = 0; i < kr; i++)
          for (let j = 0; j < kc; j++) {
            const h = t.height[(r * kr + i) * t.cols + c * kc + j];
            sum += h;
            min = Math.min(min, h);
          }
        this.fogTex.set(r * f.cols + c, f.density[r * f.cols + c], (sum / (kc * kr) + min) / 2);
      }
    this.fogTex.tex.needsUpdate = true;
    const u = this.shared;
    u.uFogMap.value = this.fogTex.tex;
    u.uFogTop.value = f.layerTopM;
    u.uFogOn.value = on ? 1 : 0;
    u.uHaze.value = on ? 1 / 32000 : 1 / 60000;
    // 霧の色は場面の色に、空の地平の色を少し混ぜる
    u.uFogCol.value.set(f.color).multiplyScalar(0.8).lerp(u.uHorizon.value, 0.4);
  }

  /** 海の深さを引くための地面の高さの絵（窓の中と、世界全体の粗いもの） */
  private applyDepth(s: Scene3D, sizeM: number): void {
    const t = s.terrain;
    // 地形の面と同じなめらかな高さを、升を細かくして写す
    let key = 0;
    for (let i = 0; i < t.height.length; i += 7) key += t.height[i] * (i + 1);
    if (!this.nearTex || key !== this.depthKey) {
      this.depthKey = key;
      const w = t.cols * DEPTH_FINE;
      const h = t.rows * DEPTH_FINE;
      this.nearTex ??= halfTexture(w, h);
      for (let i = 0; i < w * h; i++) this.nearTex.set(i, groundZ(t, ((i % w) + 0.5) / w, (Math.floor(i / w) + 0.5) / h), 0);
    }
    this.nearTex.tex.needsUpdate = true;
    this.own.uNear.value = this.nearTex.tex;
    const f = t.far;
    if (this.farOf === f) return;
    this.farOf = f;
    this.farTex = halfTexture(f.cols, f.rows);
    for (let i = 0; i < f.height.length; i++) this.farTex.set(i, f.height[i], 0);
    this.farTex.tex.needsUpdate = true;
    this.own.uFar.value = this.farTex.tex;
    const kx = 1 / (f.stepWM * f.cols);
    const kz = 1 / (f.stepHM * f.rows);
    this.own.uFarBox.value.set(s.origin.x * sizeM * kx + 0.5 / f.cols, s.origin.y * sizeM * kz + 0.5 / f.rows, kx, kz);
  }

  /** カメラに合わせて、影の範囲と月の位置を置く。影を描き直す必要があれば true */
  follow(camera: THREE.Vector3, focus: THREE.Vector3, dist: number): boolean {
    this.moon.position.copy(camera).addScaledVector(this.moonDir, MOON_DIST);
    this.own.uRain.value.set(focus.x, focus.z, Math.max(40, Math.min(3500, dist * 0.55)));
    const half = Math.max(45, Math.min(2200, dist * 0.8));
    const cam = this.key.shadow.camera;
    const resized = Math.abs(cam.right - half) > half * 0.15;
    if (resized) {
      cam.left = cam.bottom = -half;
      cam.right = cam.top = half;
      cam.near = 1;
      cam.far = half * 6 + 1500;
      cam.updateProjectionMatrix();
      // 奥行きのずらしは実寸で決める（割合の固定値だと奥行きに比例して伸び、影が足元から離れて浮いて見える）
      this.key.shadow.bias = -Math.max(0.06, (half * 2 / SHADOW_PX) * 0.5) / cam.far;
      this.key.shadow.normalBias = (half * 2 / SHADOW_PX) * 1.2;
    }
    // 影の縁がちらつかないよう、範囲の中心を粗い升に揃える
    const step = Math.max(4, cam.right / 8);
    const x = Math.round(focus.x / step) * step;
    const y = Math.round(focus.y / step) * step;
    const z = Math.round(focus.z / step) * step;
    const back = cam.far * 0.5;
    const p = this.key.position;
    const [px, py, pz] = [x + this.keyDir.x * back, y + this.keyDir.y * back, z + this.keyDir.z * back];
    const moved = p.x !== px || p.y !== py || p.z !== pz;
    p.set(px, py, pz);
    this.key.target.position.set(x, y, z);
    return moved || resized;
  }

  /**
   * sea は目が水の下にある時の、その所の海面の高さ（m。水の上なら null）。
   * 水の下では海面を裏からも描き（水の上では表だけ）、水の色を付ける（潮を隠している時は付けない）
   */
  setUnderwater(sea: number | null): void {
    const m = this.sea.material as THREE.ShaderMaterial;
    m.side = sea !== null ? THREE.DoubleSide : THREE.FrontSide;
    this.under = sea !== null && this.tide;
    const u = this.shared;
    u.uUnder.value = this.under ? 1 : 0;
    if (this.under) {
      u.uEyeSea.value = sea!;
      u.uWaterUp.value.copy(this.own.uShallow.value).multiply(WATER_UP);
      u.uWaterDown.value.copy(this.own.uDeep.value).lerp(this.own.uShallow.value, WATER_LIFT).multiply(WATER_DOWN);
    }
    this.showDry();
  }

  /** 霧をかけていない雨の筋と月は、水の中では隠す */
  private showDry(): void {
    this.rain.visible = this.rainOn && !this.under;
    this.moon.visible = this.moonOn && !this.under;
  }

  /** 影を落とすか（重い機械では切る） */
  setShadow(on: boolean): void {
    this.key.castShadow = on;
  }

  dispose(): void {
    for (const m of [this.dome, this.sea, this.rain]) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    this.moonTexture.dispose();
    this.fogTex?.tex.dispose();
    this.nearTex?.tex.dispose();
    this.farTex?.tex.dispose();
    this.climateTex?.tex.dispose();
    this.seaTex?.tex.dispose();
    this.scene.remove(this.dome, this.sea, this.rain, this.moon);
  }
}

/** 高さ（度）と方位（0 = 山の側（Z の負）、π = 海の側（Z の正））の向き */
function dirOf(out: THREE.Vector3, alt: number, az: number): THREE.Vector3 {
  const a = (alt * Math.PI) / 180;
  return out.set(Math.sin(az) * Math.cos(a), Math.sin(a), -Math.cos(az) * Math.cos(a));
}
