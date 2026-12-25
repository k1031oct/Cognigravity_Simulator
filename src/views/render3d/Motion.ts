/**
 * 体の動き（docs/3d-motion-2026-12-26.md）
 *
 * 形は1枚の皮のまま、頂点シェーダーで関節を曲げる。動かす値（歩みの位相・歩幅・しぐさの強さ）は Actors が個体ごとに決めて渡す。
 * - 足は「足先の道すじ」を先に決め、股・膝の角度をそこから解く（2本の骨の逆運動学）。着いている足が地面を滑らない
 * - 人：歩く・走る・泳ぐ・立ち泳ぎ・待機（呼吸・体重の移し替え・見回し）・掘る・摘む・手仕事・話す・荷の前かがみ
 *   立ち止まっている時の姿勢（しゃがむ・腕を上げる・倒れる。PlanTypes の Stance）も重ねる
 * - 四つ足：歩く・駆ける・草を食む・見回す・尾を振る。カニ：横歩き。魚・鮫・ウツボ・海竜：体のうねり。カメ：ひれでかく
 * 座標は形の元の m（+x 前・+y 上・+z 右）。同じ式を影にも使う。
 */

import type { Species } from '../../models/types';
import { creatureModelOf } from '../../data/creatureModels';
import { primClass, type Prim } from '../../engine/render3d/PlanTypes';
import { quadRig } from './CreatureQuadrupeds';
import { personRig } from './PersonGeometry';

/** plant は風に揺れるだけ（草木・場所・物） */
export type MotionKind = 'person' | 'quad' | 'crab' | 'swim' | 'turtle' | 'plant';

const SWIMMERS = new Set(['mirror_sardine', 'glow_minnow', 'migratory_shoal', 'scissor_shark', 'salt_eel', 'abyss_wyrm']);
const SERPENTS = new Set(['salt_eel', 'abyss_wyrm']);

export function motionKind(prim: Prim): MotionKind {
  const cls = primClass(prim);
  // 人の形になる前の原型は、体の動きを持たない（漂うだけ）
  if (cls === 'person') return prim.endsWith('.proto') ? 'plant' : 'person';
  if (cls !== 'creature') return 'plant';
  const id = prim.slice(2).split('.')[0];
  if (quadRig(id)) return 'quad';
  if (id === 'twobreath_crab') return 'crab';
  if (id === 'shellback_turtle') return 'turtle';
  return SWIMMERS.has(id) ? 'swim' : 'plant';
}

/** 個体ごとの動きの値（iAnim・iPose）を使う動きか */
export const usesPose = (k: MotionKind): boolean => k !== 'plant';

const rigCache = new Map<string, Float32Array>();
/** 骨組みの寸法（uRig に渡す vec4 × 6） */
export function rigOf(prim: Prim): Float32Array {
  const id = prim.slice(2).split('.')[0];
  const key = prim.slice(0, 2) + id;
  let r = rigCache.get(key);
  if (r) return r;
  r = new Float32Array(24);
  const kind = motionKind(prim);
  if (kind === 'person') r.set(personRig(id as Species));
  else if (kind === 'quad') r.set(quadRig(id)!);
  else if (usesPose(kind)) {
    const s = creatureModelOf(id)!.size;
    r.set([s.length, s.height, s.width, SERPENTS.has(id) ? 1 : 0]);
  }
  rigCache.set(key, r);
  return r;
}

/** uClimate はその場の風（SharedUniforms）。頂点で読む */
export const MOTION_HEAD = `attribute vec2 aRig; attribute vec4 iLook; uniform float uTime, uSize; uniform sampler2D uClimate;`;

const COMMON = /* glsl */ `
attribute vec4 iAnim; attribute vec4 iPose; uniform vec4 uRig[6];
vec2 cgRot(vec2 v, float a) { float c = cos(a); float s = sin(a); return vec2(v.x * c - v.y * s, v.x * s + v.y * c); }
/* 横の軸で回す（正で前が上がる）・縦の軸で回す（正で +z の側へ向く）・前後の軸で回す */
void cgPitch(inout vec3 p, inout vec3 n, vec2 o, float a) { p.xy = o + cgRot(p.xy - o, a); n.xy = cgRot(n.xy, a); }
void cgYaw(inout vec3 p, inout vec3 n, vec2 o, float a) { p.xz = o + cgRot(p.xz - o, a); n.xz = cgRot(n.xz, a); }
void cgRoll(inout vec3 p, inout vec3 n, vec2 o, float a) { p.yz = o + cgRot(p.yz - o, a); n.yz = cgRot(n.yz, a); }
float cgRnd(float k, float s) { return fract(sin(k * 12.9898 + s * 78.233) * 43758.5453); }
/* ある向きをしばらく保ち、ふっと次へ移る（−1〜1） */
float cgHold(float t, float s) { float k = floor(t); return mix(cgRnd(k, s), cgRnd(k + 1., s), smoothstep(.72, 1., t - k)) * 2. - 1.; }
/* 足先の道すじ：着いている間は後ろへまっすぐ、離れたら弧を描いて前へ。x 前後・y 高さ・z 足首の返り */
vec3 cgFoot(float ph, float stride, float duty, float lift, float roll) {
  float t = fract(ph);
  float amp = clamp(abs(stride) * 3. / max(lift * 12., .3), 0., 1.);
  float span = stride * duty;
  if (t < duty) {
    float u = t / duty;
    return vec3(span * (.5 - u), roll * smoothstep(.6, 1., u) * amp, (.28 * (1. - smoothstep(0., .18, u)) - .62 * smoothstep(.58, 1., u)) * amp);
  }
  float u = (t - duty) / (1. - duty);
  return vec3(span * (smoothstep(0., 1., u) - .5), (roll * (1. - smoothstep(0., .7, u)) + lift * sin(3.1416 * pow(u, .8))) * amp, mix(-.62, .28, smoothstep(0., .85, u)) * amp);
}
/* 2本の骨の逆運動学：付け根 t・関節 m・先 f（元の姿）から、先を g に置く時の上と下の骨の回り。bend は関節の出る側 */
vec2 cgIk(vec2 t, vec2 m, vec2 f, vec2 t2, vec2 g, float bend) {
  vec2 u = m - t; vec2 v = f - m; vec2 w = g - t2;
  float a = length(u); float b = length(v);
  float d = clamp(length(w), abs(a - b) + .01 * a, (a + b) * .9995);
  float k = atan(w.x, -w.y) + bend * acos(clamp((a * a + d * d - b * b) / (2. * a * d), -1., 1.));
  vec2 e = vec2(sin(k), -cos(k)) * a;
  vec2 q = w * (d / max(length(w), 1e-4)) - e;
  return vec2(k - atan(u.x, -u.y), atan(q.x, -q.y) - atan(v.x, -v.y));
}
`;

/** 人。uRig：0 股・膝・足首の高さ・脚の開き／1 肩の高さ・肘の高さ・首の高さ・肩幅／2 種族（海の民 1）・胸の高さ・背の高さ・膝の x。
 * iStance：前傾・しゃがみ（負は倒れている度合い）・腕上げ（負は右手だけ）・肘（×64 の整数部）と振れ（小数部） */
const PERSON = /* glsl */ `
attribute vec4 iStance;
void cgMove(inout vec3 p, inout vec3 n) {
  float hip = uRig[0].x; float zLeg = uRig[0].w; float neck = uRig[1].z; float sea = uRig[2].x;
  float seed = floor(iAnim.x) / 64.; float ph = fract(iAnim.x); float st = iAnim.y; float run = iAnim.z; float swim = iAnim.w;
  float dig = iPose.x; float gather = max(iPose.y, 0.); float craft = max(-iPose.y, 0.); float talk = iLook.a;
  float A = clamp(st / (.6 * hip), 0., 1.); float go = A * (1. - swim);
  float crouch = max(iStance.y, 0.);
  float still = (1. - A) * (1. - max(dig, max(gather, craft))) * (1. - max(crouch, max(-iStance.y, 0.)));
  float tm = uTime + seed * 97.; float big = hip / .86; float y0 = p.y;
  float cyc = 6.2832 * ph;
  /* 手に持つ物は手と、背に負う物は胸と、曲がらずに動く */
  bool arm = abs(aRig.x) > 1.2; bool held = abs(aRig.x) > 2.5; bool leg = !arm && abs(aRig.x) > .5; bool rigid = !leg && !arm && abs(aRig.x) > .1;
  /* 腰：着く時に低く、片足で立つ時に高い。走りは逆に、跳んでいる間が高い */
  float duty = mix(.62, .36, run);
  float bob = mix(-.036 - .016 * cos(2. * cyc), -.06 + .04 * cos(2. * cyc - 5.4), run) * go;
  float digT = fract(uTime * .42 + seed);
  float digUp = smoothstep(0., .5, digT) - smoothstep(.56, .72, digT);
  bob -= .2 * gather + dig * (.07 + .07 * (1. - digUp)) + .012 * still + .43 * crouch;
  vec2 P = vec2(-.12 * gather - .05 * dig - .16 * crouch, bob * big);
  float zs = (.02 * go * cos(cyc - 1.95) + .032 * still * (1. - swim) * cgHold(tm * .11, seed + 3.)) * big;
  /* 両脚を解く（布が脚について動くので、どの頂点でも両方要る） */
  vec2 H0 = vec2(0., hip); vec2 K0 = vec2(uRig[2].w, uRig[0].y); vec2 F0 = vec2(-.012, uRig[0].z);
  float spread = .13 * dig + .05 * gather + .1 * crouch;
  vec3 fl = cgFoot(ph, st * (1. - swim), duty, mix(.055, .2, run) * big, .06 * big);
  vec3 fr = cgFoot(ph + .5, st * (1. - swim), duty, mix(.055, .2, run) * big, .06 * big);
  vec2 aL = cgIk(H0, K0, F0, H0 + P, F0 + fl.xy + vec2(spread, 0.), 1.);
  vec2 aR = cgIk(H0, K0, F0, H0 + P, F0 + fr.xy - vec2(spread, 0.), 1.);
  if (swim > .001) {
    /* ばた足（海の民は両脚をそろえて打つ）・立ち泳ぎ */
    float f = cyc * 2.; float w = uTime * 2.6 + seed * 6.;
    vec2 kl = mix(vec2(.4 + .3 * sin(w), -.35 + .35 * cos(w)), vec2(.2 * sin(f), .2 * sin(f - 1.1) - .1), A);
    vec2 kr = mix(vec2(.4 - .3 * sin(w), -.35 - .35 * cos(w)), mix(vec2(-.2 * sin(f), -.2 * sin(f - 1.1) - .1), vec2(.2 * sin(f), .2 * sin(f - 1.1) - .1), sea), A);
    aL = mix(aL, kl, swim); aR = mix(aR, kr, swim);
  }
  if (leg) {
    bool left = aRig.x > 0.;
    vec2 a = left ? aL : aR; float pit = mix(left ? fl.z : fr.z, -.9 * A, swim);
    float k = uRig[0].y; float f = uRig[0].z;
    cgPitch(p, n, F0, (pit - a.y) * smoothstep(f + .045, f - .03, y0));
    cgPitch(p, n, K0, (a.y - a.x) * smoothstep(k + .07, k - .07, y0));
    cgPitch(p, n, H0, a.x);
  } else {
    float up = rigid ? 1. : smoothstep(hip - .04, uRig[2].y, y0);
    if (arm) {
      float side = -sign(aRig.x); vec2 S = vec2(0., uRig[1].x); vec2 E = vec2(-.025, uRig[1].y);
      float swing = -side * cos(cyc + .25);
      float sh = swing * mix(.36, .72, run) * go + .1 * run * go;
      float el = (.1 + .13 * go + .12 * go * swing + 1.25 * run * go);
      float ab = .02 * still * sin(tm * .9); float in_ = .12 * run * go;
      /* しぐさ：掘る・摘む・手仕事・話す */
      sh = mix(sh, mix(.5, 1.75, digUp), dig); el = mix(el, mix(.3, .95, digUp), dig); ab = mix(ab, -.3, dig); in_ = mix(in_, .3, dig);
      float g = sin(uTime * 2.3 + seed * 6. + side * 1.5);
      sh = mix(sh, 1.0 + .22 * g, gather); el = mix(el, .35 + .35 * max(0., -g), gather); ab = mix(ab, -.12, gather); in_ = mix(in_, .25, gather);
      float c = sin(uTime * 3.4 + seed * 6. + side * 1.2) * (.6 + .4 * cgHold(uTime * .4, seed));
      sh = mix(sh, .42 + .09 * c, craft); el = mix(el, 1.2 + .16 * c, craft); ab = mix(ab, -.1, craft); in_ = mix(in_, .42, craft);
      float wa = smoothstep(.02, .3, side > 0. ? abs(iStance.z) : iStance.z);
      float wave = fract(iStance.w) * sin(uTime * 5. + seed * 6. + side);
      sh = mix(sh, abs(iStance.z) + wave, wa); el = mix(el, floor(iStance.w) / 64. + .4 * wave, wa); in_ = mix(in_, .24, wa);
      float hand = (side * (seed - .5) > 0. ? 1. : .35) * talk;
      sh = mix(sh, .35 + .16 * cgHold(uTime * 1.3, seed + 5.), hand); el = mix(el, 1.05 + .4 * cgHold(uTime * 1.6, seed + 8.), hand);
      if (swim > .001) {
        /* 人と山の民は交互に腕を回し、海の民は腕を体に沿わせて進む。止まっている時は水を押さえる */
        float r = -cyc - side * 1.5708;
        float crawl = r + .35 * sin(r);
        float scull = uTime * 2.1 + seed * 6.;
        sh = mix(sh, mix(.55 + .12 * sin(scull), mix(crawl, -.12, sea), A), swim);
        el = mix(el, mix(.45 + .2 * cos(scull), mix(.15 + .5 * max(0., -sin(r)), .06, sea), A), swim);
        ab = mix(ab, mix(.75 + .2 * cos(scull), mix(.06, .03, sea), A), swim);
      }
      cgPitch(p, n, E, el * (held ? 1. : smoothstep(uRig[1].y + .06, uRig[1].y - .06, y0)));
      /* 開きと内への寄せは、腕を上げる前の姿で効かせる（上げても両手が離れない） */
      cgRoll(p, n, vec2(S.y, side * uRig[1].w), -side * ab);
      cgYaw(p, n, vec2(0., side * uRig[1].w), -side * in_);
      cgPitch(p, n, S, sh);
      up = 1.;
    } else if (!rigid && y0 < hip + .06) {
      /* 裾：近い側の脚に引かれ、前の布は前の脚に、後ろの布は後ろの脚に押される */
      float s = clamp(p.z / zLeg, -1., 1.) * .5 + .5; float fb = clamp(p.x / .16 + .5, 0., 1.);
      float own = mix(aR.x, aL.x, s);
      float back = mix(own, min(aL.x, aR.x), .5); float front = max(own, mix(own, max(aL.x, aR.x), .5)) * 1.12;
      float a = fb < .5 ? mix(back, own, fb * 2.) : mix(own, front, fb * 2. - 1.);
      float low = smoothstep(hip + .06, hip - .14, y0);
      p.z *= 1. + .14 * min(abs(own), 1.) * low;
      cgPitch(p, n, H0, a * low);
    }
    /* 胸の呼吸と頭の向き */
    float br = sin(tm * mix(1.35, 3.4, max(run * A, dig))) * (.5 + .5 * A + .4 * dig);
    float chest = smoothstep(uRig[2].y - .3, uRig[2].y, y0) * smoothstep(neck + .02, neck - .12, y0);
    if (!arm && !rigid) p.x *= 1. + .04 * br * chest;
    p.y += .005 * br * (arm || rigid ? 1. : smoothstep(uRig[2].y - .2, uRig[2].y + .1, y0));
    float hd = arm || rigid ? 0. : smoothstep(neck - .03, neck + .07, y0);
    if (hd > 0.) {
      float idle = still * (1. - .6 * talk) * (1. - smoothstep(.05, .3, abs(iPose.z)));
      float nod = .05 * cgHold(tm * .23, seed + 1.) * still + .07 * sin(uTime * 3.1 + seed * 5.) * talk - .22 * (gather + dig + craft) + .55 * swim * A;
      cgPitch(p, n, vec2(-.01, neck + .02), nod * hd);
      cgYaw(p, n, vec2(-.01, 0.), (iPose.z + .5 * cgHold(tm * .17, seed + 2.) * idle) * hd);
    }
    /* 上体：歩みに合わせて肩が腰と逆へひねれ、速さ・荷・仕事で前へ傾く */
    float lean = iStance.x + .035 * go + .15 * run * go + .24 * iPose.w * (1. - swim) + .62 * gather + dig * mix(.62, .12, digUp) + .16 * craft + .012 * still * cgHold(tm * .13, seed + 7.);
    cgYaw(p, n, vec2(0.), (.1 * cos(cyc) * go + .1 * dig * digUp) * up - .06 * cos(cyc) * go * (1. - up));
    cgPitch(p, n, H0, -lean * up);
    p.xy += P;
  }
  if (leg) p.xy += P;
  p.z += zs * (arm || rigid ? 1. : smoothstep(0., hip, y0));
  if (swim > .001) {
    float k = max(length(instanceMatrix[1].xyz), .5);
    /* 海の民は胸から足へ波を送る */
    p.x += sea * A * swim * .075 * sin(cyc * 2. + y0 * 3.4) * smoothstep(uRig[1].x, 0., y0);
    float a = mix(.1, 1.45 + .05 * sin(cyc), A) * swim;
    float roll = .28 * sin(cyc) * A * swim * (1. - sea);
    cgYaw(p, n, vec2(0.), roll);
    cgPitch(p, n, H0, -a);
    float low = mix(.5 / k + .1 - uRig[2].z * mix(.88, .95, sea) + mix(0., .6 / k, sea), .5 / k - hip, A);
    p.y += (low + .04 * sin(tm * 1.7)) * swim;
  }
}
`;

/** 四つ足。uRig：0 前脚の付け根と手首／1 前足首と後ろ脚の付け根／2 飛節と後ろ足首／3 首の付け根と頭の付け根／4 長さ・高さ・幅・食む時の首の下げ／5 胴の高さ・尾の付け根・脚の上端・振りの強さ */
const QUAD = /* glsl */ `
void cgMove(inout vec3 p, inout vec3 n) {
  vec3 dim = uRig[4].xyz; float L = dim.x; float H = dim.y;
  p *= dim; n /= dim;
  float seed = floor(iAnim.x) / 64.; float ph = fract(iAnim.x); float st = iAnim.y; float run = iAnim.z; float graze = iAnim.w;
  float A = clamp(st / (.4 * H), 0., 1.); float cyc = 6.2832 * ph; float tm = uTime + seed * 97.;
  float x0 = p.x; float y0 = p.y; float still = 1. - A;
  float duty = mix(.64, .34, run);
  /* 胴：歩きは2度沈み、駆ける時は前後に大きく揺れて跳ぶ */
  float pitch = run * A * .1 * sin(cyc + .6) - .05 * graze;
  vec2 C = vec2(0., uRig[5].x);
  vec2 P = vec2(0., H * A * mix(-.012 - .008 * cos(2. * cyc), -.05 + .05 * sin(cyc - .9), run) - .008 * H * still - .02 * H * graze);
  float w = clamp(abs(aRig.x), 0., 1.);
  if (w > .02 && y0 < uRig[5].z) {
    bool front = x0 > -.05 * L; bool right = p.z > 0.;
    float o = front ? (right ? mix(.75, .62, run) : mix(.25, .5, run)) : (right ? mix(.5, .12, run) : 0.);
    vec2 T = front ? uRig[0].xy : uRig[1].zw; vec2 M = front ? uRig[0].zw : uRig[2].xy; vec2 F = front ? uRig[1].xy : uRig[2].zw;
    vec3 f = cgFoot(ph + o, st, duty, mix(.075, .17, run) * H, .03 * H);
    /* 胴の傾きの中から見た足先 */
    vec2 G = C + cgRot(F + f.xy - P - C, -pitch);
    vec2 a = cgIk(T, M, F, T, G, front ? 1. : -1.);
    float b = .04 * H;
    cgPitch(p, n, F, (f.z - a.y) * smoothstep(F.y + b * .6, F.y - b * .4, y0) * w);
    cgPitch(p, n, M, (a.y - a.x) * smoothstep(M.y + b, M.y - b, y0) * w);
    cgPitch(p, n, T, a.x * w * smoothstep(T.y + .02 * H, T.y - .2 * H, y0));
  } else {
    /* 首と頭 */
    vec2 N = uRig[3].xy; vec2 D = uRig[3].zw - N; float len = length(D);
    float s = dot(p.xy - N, D / len) / len;
    if (s > 0.) {
      float nk = smoothstep(0., .95, s); float hd = smoothstep(.75, 1.15, s);
      float bite = graze * (.05 * sin(uTime * 6.5 + seed * 6.) + .12 * cgHold(uTime * .5, seed + 4.));
      float sniff = still * (1. - graze) * .16 * cgHold(tm * .19, seed + 1.);
      cgYaw(p, n, vec2(uRig[3].z, 0.), (.35 * still * cgHold(tm * .31, seed + 5.) * (1. - graze)) * hd);
      cgPitch(p, n, uRig[3].zw, (graze * .25 + bite + .05 * A * sin(2. * cyc + 1.)) * hd);
      p.xy += D * graze * .22 * nk;
      cgPitch(p, n, N, (-uRig[4].w * graze + sniff + .055 * A * sin(2. * cyc) - .2 * run * A) * nk);
      cgYaw(p, n, vec2(N.x, 0.), (iPose.z + .42 * still * cgHold(tm * .14, seed + 2.) * (1. - .75 * graze) + .2 * graze * cgHold(tm * .2, seed + 6.)) * nk);
    }
    /* 尾：ゆっくり振り、時々はらう */
    float tl = smoothstep(uRig[5].y, uRig[5].y - .1 * L, x0);
    if (tl > 0.) {
      float flick = smoothstep(.55, .9, cgHold(tm * .6, seed + 9.));
      cgYaw(p, n, vec2(uRig[5].y, 0.), uRig[5].w * (.28 * sin(tm * 1.9) + .5 * flick * sin(uTime * 11.) + .15 * A * sin(cyc)) * tl);
      cgPitch(p, n, vec2(uRig[5].y, y0), -.45 * run * A * tl);
    }
    /* 呼吸 */
    float rib = smoothstep(.34 * L, .1 * L, abs(x0)) * smoothstep(uRig[5].z * .7, uRig[5].z, y0);
    p.z *= 1. + (.022 + .02 * run * A) * sin(tm * mix(1.5, 5., run * A)) * rib;
  }
  cgPitch(p, n, C, pitch);
  p.xy += P;
  p.z += .018 * H * (still * cgHold(tm * .1, seed + 3.) + .6 * A * (1. - run) * sin(cyc)) * smoothstep(0., uRig[5].z, y0);
  p /= dim; n *= dim;
}
`;

/** カニ：横へ歩く（歩幅の符号が向き）。はさみを時々上げる */
const CRAB = /* glsl */ `
void cgMove(inout vec3 p, inout vec3 n) {
  vec3 dim = uRig[0].xyz; p *= dim; n /= dim;
  float seed = floor(iAnim.x) / 64.; float ph = fract(iAnim.x); float st = iAnim.y; float tm = uTime + seed * 97.;
  float A = clamp(abs(st) / (.2 * dim.z), 0., 1.);
  if (abs(aRig.x) > .5) {
    vec3 f = cgFoot(ph + (aRig.x > 0. ? 0. : .5), st, .6, .22 * dim.y, 0.);
    float w = smoothstep(.22, .6, abs(p.z) / dim.z);
    p.z += f.x * w; p.y += f.y * w;
  } else {
    p.y += dim.y * (.03 * A * sin(12.5664 * ph) + .02 * sin(tm * 1.3));
    if (p.x > .22 * dim.x) {
      float up = max(0., cgHold(tm * .3 + sign(p.z) * 3., seed + step(0., p.z)));
      cgPitch(p, n, vec2(.2 * dim.x, .5 * dim.y), (.55 * up + .06 * sin(tm * 2.)) * smoothstep(.2, .4, p.x / dim.x) * step(.1, abs(p.z) / dim.z));
    }
  }
  p /= dim; n *= dim;
}
`;

/** 泳ぐ体：頭から尾へ波が送られ、尾ほど大きく振れる。iAnim.z は泳ぎの勢い */
const SWIM = /* glsl */ `
void cgMove(inout vec3 p, inout vec3 n) {
  vec3 dim = uRig[0].xyz; float serp = uRig[0].w; p *= dim; n /= dim;
  float seed = floor(iAnim.x) / 64.; float cyc = 6.2832 * fract(iAnim.x);
  float u = clamp(.5 - p.x / dim.x, 0., 1.1); float k = mix(5.2, 9.5, serp);
  float env = mix(.018 + .085 * u * u, .012 + .055 * u, serp) * dim.x * iAnim.z;
  float a = cyc - k * u;
  p.z += env * sin(a);
  /* 波の傾きに合わせて面も向ける */
  n.xz = cgRot(n.xz, clamp(env * k / dim.x * cos(a), -.8, .8));
  p.y += .01 * dim.x * sin(uTime * .8 + seed * 6.);
  p /= dim; n *= dim;
}
`;

/** カメ：前のひれで水をかき、後ろのひれで舵をとる */
const TURTLE = /* glsl */ `
void cgMove(inout vec3 p, inout vec3 n) {
  vec3 dim = uRig[0].xyz; p *= dim; n /= dim;
  float seed = floor(iAnim.x) / 64.; float cyc = 6.2832 * fract(iAnim.x); float v = .15 + .85 * iAnim.z;
  if (aRig.y > .001) {
    float s = sign(p.z); float fr = step(0., p.x + .05 * dim.x); float r = abs(p.z) / dim.z;
    float w = smoothstep(.2, .5, r);
    cgRoll(p, n, vec2(.37 * dim.y, s * .25 * dim.z), s * (mix(.18, .62, fr) * sin(cyc - r * 1.4)) * w * v);
    cgYaw(p, n, vec2(mix(-.33, .25, fr) * dim.x, s * .25 * dim.z), s * mix(.25, .34, fr) * cos(cyc) * w * v);
  } else if (p.x > .3 * dim.x) {
    cgYaw(p, n, vec2(.3 * dim.x, 0.), .3 * cgHold(uTime * .16 + seed * 9., seed) * smoothstep(.3, .5, p.x / dim.x));
  }
  p.y += .05 * dim.y * sin(cyc + 2.) * iAnim.z;
  p /= dim; n *= dim;
}
`;

const BODY: Partial<Record<MotionKind, string>> = { person: PERSON, quad: QUAD, crab: CRAB, swim: SWIM, turtle: TURTLE };

/** 頂点シェーダーの頭に足す関数 */
export const motionFunctions = (k: MotionKind): string => (usesPose(k) ? COMMON + BODY[k] : '');

const f4 = (v: number): string => v.toFixed(4);

/** 風の揺れ：草木は体の大きさに対する割合、人の髪と裾は m。人と動物は歩いても位相が変わらないよう、置き場所でなく個体の種で決める */
function gust(k: MotionKind, cls: string): string {
  const amp = k === 'person' ? 0.26 : cls === 'tree' ? 0.05 : 0.14;
  const seed = usesPose(k) ? 'floor(iAnim.x) * .7' : 'fract(dot(instanceMatrix[3].xz, vec2(.137, .271))) * 6.2832';
  const along = usesPose(k) ? '0.' : 'dot(instanceMatrix[3].xz, cgDir) * .02';
  // その場所の風の向き（世界の xz）と強さで揺らし、個体の向きに戻す
  return `float cgPh = ${seed};
vec2 cgW = texture2D(uClimate, instanceMatrix[3].xz / uSize).rg; float cgF = min(1., length(cgW));
vec2 cgDir = cgF > 1e-3 ? cgW / length(cgW) : vec2(1., 0.);
vec2 cgGust = cgDir * (.5 + .7 * sin(uTime * (.37 + .5 * cgF) + cgPh * .3 - ${along})) + vec2(sin(uTime * 1.3 + cgPh - ${along} + position.y * 3.), cos(uTime * 1.1 + cgPh * 1.7 + position.x * 4.)) * .5;
cgGust = vec2(dot(normalize(instanceMatrix[0].xyz + 1e-7).xz, cgGust), dot(normalize(instanceMatrix[2].xyz + 1e-7).xz, cgGust));
transformed.xz += cgGust * aRig.y * ${f4(amp)} * (.35 + .9 * cgF);
${k === 'person' ? 'transformed.x -= aRig.y * (.1 + .2 * iAnim.z) * clamp(iAnim.y, 0., 1.) * (1. - iAnim.w);' : ''}`;
}

/** transformed（と、あれば cgN）を動かす。normal がなければ（影）向きは捨てる */
export function motionCode(prim: Prim): string {
  const k = motionKind(prim);
  const wind = k === 'plant' || k === 'person' || k === 'quad' ? gust(k, primClass(prim)) : '';
  return usesPose(k) ? `${wind}\ncgMove(transformed, cgN);` : wind;
}
