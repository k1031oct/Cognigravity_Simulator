/**
 * 個体ごとの動き（docs/3d-motion-2026-12-26.md）
 *
 * 人・人里の脅威：場面の位置（前後の Tick の間を補間したもの）を追い、向きをなめらかに変え、実際に進んだ距離から歩みの位相と歩幅を決める。
 * 台帳の動物：個体の位置は世界の状態に無い（場面がシードで散らしたもの）ので、置き場所のまわりを歩く・泳ぐ・止まって草を食む動きを、
 * 時刻とシードから求める。世界が止まっている間は時計を止める。
 * どれも描画だけの値で、世界の状態には戻さない。
 */

import { hash01, type PrimInstance, type Wander } from '../../engine/render3d/PlanTypes';

/** 個体の今の置き方と、頂点シェーダーへ渡す値（Motion の iAnim・iPose） */
export interface Posed {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  /** 種（0〜63）＋歩みの位相（0〜1）・歩幅（形の m）・走りの度合い（泳ぐものは勢い）・泳ぎ（四つ足は草を食む度合い） */
  anim: [number, number, number, number];
  /** 掘る・摘む（負は手仕事）・顔の向き・前かがみ */
  pose: [number, number, number, number];
  talk: number;
  /** 人の姿勢：前傾・しゃがみ（負は倒れている度合い）・腕上げ・肘・振れ（PlanTypes の Stance） */
  stance: [number, number, number, number, number];
  /** 倒れた体を置く、前へのずれと持ち上げ（形の m） */
  fore: number;
  lift: number;
}

/** 場面の姿勢（絶対の位置と向き。向きが決まらなければ null） */
export interface Target {
  x: number;
  y: number;
  z: number;
  yaw: number | null;
}

export interface World {
  /** 描く地面の高さ（m） */
  ground: (x: number, z: number) => number;
  /** その場所の海面（m） */
  seaAt: (x: number, z: number) => number;
  targetOf: (ref: string) => Target | null;
  /** 画面の1秒で世界が何 Tick（秒）進むか */
  rate: number;
}

interface Live extends Posed {
  frame: number;
  seen: number;
  tx: number;
  ty: number;
  tz: number;
  /** 位置が飛んだ時の差（少しずつ消す） */
  ex: number;
  ey: number;
  ez: number;
  vx: number;
  vz: number;
  turn: number;
  seed: number;
  ph: number;
  /** 倒れている度合い（1 仰向け・−1 うつ伏せ） */
  lie: number;
}

interface Trail {
  k: number;
  from: [number, number];
  to: [number, number];
  /** 前の道のりの向き・この道のりの向き */
  yaw0: number;
  yaw1: number;
  dist: number;
  /** 泳ぐ輪の大きさ（m。水が足りなければ小さい） */
  ring: number;
}

const wrap = (a: number): number => {
  const d = (a + Math.PI) % (Math.PI * 2);
  return (d < 0 ? d + Math.PI * 2 : d) - Math.PI;
};
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const fract = (v: number): number => v - Math.floor(v);

/** 立ち止まってからの向き変え・道のりの加速にかける時間（秒） */
const TURN_S = 1.4;
const EASE_S = 0.8;
/** これより長く世界の Tick が進まなければ、止まっているとみなす（秒） */
const PAUSED_S = 2.5;
/** 歩み・走りの足の速さの上限（1秒の周の数）。早送りで足が目に見えない速さにならないように */
const CADENCE = [1.7, 2.4] as const;

export class Actors {
  private readonly live = new Map<string, Live>();
  private readonly trails = new WeakMap<Wander, Trail>();
  private readonly wanderers = new WeakMap<Wander, Posed & { frame: number }>();
  private frame = 0;
  private dt = 0;
  /** 台帳の動物の時計（秒）と、世界が動いている度合い（0〜1） */
  private clock = 0;
  private awake = 0;
  private world: World | null = null;
  /** 拡大（人と脅威）。足の速さを、見た目の大きさに合わせてゆるめる */
  private boost = 1;

  /** コマの初めに呼ぶ。sinceTick は最後に世界が進んでからの秒 */
  begin(dt: number, sinceTick: number, boost: number, world: World): void {
    this.dt = clamp(dt, 0, 0.1);
    this.world = world;
    this.boost = boost;
    this.awake = clamp(this.awake + (sinceTick < PAUSED_S ? 1 : -1) * this.dt * 1.6, 0, 1);
    this.clock += this.dt * this.awake;
    this.frame++;
    if (this.frame % 600 === 0) for (const [k, a] of this.live) if (this.frame - a.seen > 600) this.live.delete(k);
  }

  /** 個体の今の姿勢（同じコマでは一度だけ計算する）。動かない物は null */
  pose(n: PrimInstance): Posed | null {
    if (!this.world) return null;
    if (n.ref) return this.follow(n, n.ref);
    return n.wander ? this.wander(n, n.wander) : null;
  }

  /* ─────────── 人・人里の脅威 ─────────── */

  private follow(n: PrimInstance, ref: string): Posed | null {
    const w = this.world!;
    let a = this.live.get(ref);
    if (a && a.frame === this.frame) return a;
    const t = w.targetOf(ref);
    if (!t) return a ?? null;
    const dt = this.dt;
    if (!a) {
      const seed = Math.floor(hash01(0x51ed, hashText(ref)) * 64);
      const yaw = t.yaw ?? n.yaw;
      a = { frame: 0, seen: 0, x: t.x, y: t.y, z: t.z, yaw, pitch: 0, anim: [seed, 0, 0, 0], pose: [0, 0, 0, 0], talk: 0, stance: [0, 0, 0, 0, 0], fore: 0, lift: 0, tx: t.x, ty: t.y, tz: t.z, ex: 0, ey: 0, ez: 0, vx: 0, vz: 0, turn: 0, seed, ph: hash01(seed, 7), lie: n.stance?.still.lie ?? 0 };
      this.live.set(ref, a);
    }
    a.frame = this.frame;
    a.seen = this.frame;
    const body = n.body!;
    const act = n.act;
    const dx = t.x - a.tx;
    const dz = t.z - a.tz;
    const step = Math.hypot(dx, dz);
    const speed0 = Math.hypot(a.vx, a.vz);
    if (dt > 0) {
      if (step > 1.5 + 3 * speed0 * dt) {
        // 途切れ（止めた・速さを変えた）：近ければ、今の見た目の所からなめらかにつなぐ
        const near = Math.hypot(t.x - a.x, t.z - a.z) < 25;
        [a.ex, a.ey, a.ez] = near ? [a.x - t.x, a.y - t.y, a.z - t.z] : [0, 0, 0];
      } else {
        const k = 1 - Math.exp(-dt / 0.18);
        a.vx += (dx / dt - a.vx) * k;
        a.vz += (dz / dt - a.vz) * k;
      }
      const q = Math.exp(-dt / 0.2);
      a.ex *= q;
      a.ey *= q;
      a.ez *= q;
    }
    a.tx = t.x;
    a.ty = t.y;
    a.tz = t.z;
    a.x = t.x + a.ex;
    a.y = t.y + a.ey;
    a.z = t.z + a.ez;

    const speed = Math.hypot(a.vx, a.vz);
    // 世界の中での速さ（m/秒）。早送りでも、歩いている人は歩く姿のまま
    const real = speed / Math.max(1, w.rate);
    const going = speed > 0.06;
    const ease = (from: number, to: number, tau: number): number => from + (to - from) * (1 - Math.exp(-dt / tau));

    // 向き：進む向き、止まっていれば場面の向き。体を回す速さには限りがある
    let goal = speed > 0.12 ? Math.atan2(a.vz, a.vx) + (body.kind === 'crab' ? Math.PI / 2 : 0) : t.yaw ?? a.yaw;
    let off = wrap(goal - a.yaw);
    if (speed <= 0.12 && Math.abs(off) < 0.3) [goal, off] = [a.yaw, 0];
    const limit = body.kind === 'person' ? 4.2 : clamp(3.2 / Math.sqrt(body.leg * body.scale), 0.5, 4);
    a.turn = ease(a.turn, clamp(off * 5, -limit, limit), 0.09);
    const yawStep = a.turn * dt;
    a.yaw += Math.abs(yawStep) > Math.abs(off) && yawStep * off > 0 ? off : yawStep;

    // 歩幅と足の運び：進んだ距離で位相を進める。拡大して見る時は、体の大きさに合わせてゆるめる
    const swim = act?.swim ?? (body.kind === 'swim' || body.kind === 'turtle');
    const runs = smooth(2.1, 3.4, real / Math.sqrt((body.leg * body.scale) / 0.86));
    const run = (a.anim[2] = ease(a.anim[2], body.kind === 'swim' || body.kind === 'turtle' ? clamp(0.35 + real * 0.4, 0.35, 1) : going && !swim ? runs : 0, 0.3));
    const natural = body.leg * (0.55 + 0.75 * Math.sqrt(Math.min(real / body.scale, 2) / body.leg)) * (1 + 0.9 * run);
    const spin = Math.abs(a.turn) > 0.35 && !going;
    let stride = going ? Math.max(0.35 * body.leg, natural * smooth(0.02, 0.5, speed)) : spin ? 0.2 * body.leg : 0;
    if (act && (act.dig || act.gather || act.craft)) stride *= going ? 1 : 0;
    const cap = (CADENCE[0] + (CADENCE[1] - CADENCE[0]) * run) / Math.sqrt(Math.max(0.4, body.leg / 0.86));
    const cycle = swim ? body.leg * 1.7 : Math.max(0.3 * body.leg, natural);
    let cadence = Math.min(cap, speed / (cycle * body.scale * clamp(this.boost, 1, 2)));
    if (going && !swim) cadence = Math.max(cadence, 0.35 * smooth(0.06, 0.3, speed));
    if (spin) cadence = Math.max(cadence, 0.9);
    if (body.kind === 'swim' || body.kind === 'turtle') cadence = Math.max(cadence, 0.35);
    a.ph = fract(a.ph + cadence * dt);
    const side = body.kind === 'crab' ? -1 : 1;
    a.anim[0] = a.seed + a.ph * 0.9999;
    a.anim[1] = ease(a.anim[1], stride * side, 0.16);
    a.anim[3] = ease(a.anim[3], body.kind === 'person' && swim ? 1 : 0, 0.45);

    // 行い：場面から分かる時だけ
    const free = going || spin ? 0 : 1;
    a.pose[0] = ease(a.pose[0], act?.dig ? free : 0, 0.35);
    a.pose[1] = ease(a.pose[1], act?.gather ? free : act?.craft ? -free : 0, 0.35);
    a.pose[3] = ease(a.pose[3], act?.burden ?? 0, 0.6);
    a.talk = ease(a.talk, act?.talk ? free : 0, 0.4);
    const look = act?.lookAt !== undefined && free ? clamp(wrap(act.lookAt - a.yaw), -1.05, 1.05) : clamp(a.turn * 0.22, -0.6, 0.6);
    a.pose[2] = ease(a.pose[2], look, 0.25);

    this.slope(a, body.kind === 'quad' ? n.sx * 0.28 : 0, dt);
    if (n.stance) this.settle(a, n, going, dt);
    return a;
  }

  /** 人の姿勢へなめらかに移る。倒れる時は体の中ほどを居場所に置き、地面の傾きに沿わせる */
  private settle(a: Live, n: PrimInstance, going: boolean, dt: number): void {
    const to = going ? n.stance!.go : n.stance!.still;
    const q = 1 - Math.exp(-dt / 0.35);
    a.lie += (to.lie - a.lie) * (1 - Math.exp(-dt / 0.5));
    const down = Math.abs(a.lie) < 0.01 ? 0 : Math.abs(a.lie);
    const v = [to.lean, to.crouch, to.arm, to.elbow, to.swing];
    for (let i = 0; i < 5; i++) if (i !== 1 || down === 0) a.stance[i] += (v[i] - a.stance[i]) * q;
    a.pitch = 0;
    a.fore = a.lift = 0;
    if (down === 0) return;
    a.stance[1] = -down;
    const tall = n.body!.leg * 2;
    const half = 0.5 * tall * n.body!.scale;
    const { ground } = this.world!;
    const [c, s] = [Math.cos(a.yaw) * half, Math.sin(a.yaw) * half];
    const tilt = clamp(Math.atan2(ground(a.x + c, a.z + s) - ground(a.x - c, a.z - s), half * 2), -0.7, 0.7);
    a.pitch = a.lie * (Math.PI / 2) + tilt * down;
    a.fore = a.lie * 0.5 * tall;
    // 頭と足が地面に沿うよう、足元の側の高さも合わせる
    a.lift = 0.16 * down + (Math.tan(tilt) * a.fore);
  }

  /** 四つ足は斜面に沿って体を傾ける */
  private slope(a: Posed, half: number, dt: number): void {
    if (half <= 0) return;
    const { ground } = this.world!;
    const c = Math.cos(a.yaw) * half;
    const s = Math.sin(a.yaw) * half;
    const p = clamp(Math.atan2(ground(a.x + c, a.z + s) - ground(a.x - c, a.z - s), half * 2), -0.6, 0.6);
    a.pitch += (p - a.pitch) * (dt > 0 ? 1 - Math.exp(-dt / 0.2) : 1);
  }

  /* ─────────── 台帳の動物 ─────────── */

  private wander(n: PrimInstance, w: Wander): Posed {
    let a = this.wanderers.get(w);
    if (a && a.frame === this.frame) return a;
    if (!a) {
      a = { frame: 0, x: n.x, y: n.y, z: n.z, yaw: n.yaw, pitch: n.pitch, anim: [Math.floor(hash01(w.seed, 1) * 64), 0, 0, 0], pose: [0, 0, 0, 0], talk: 0, stance: [0, 0, 0, 0, 0], fore: 0, lift: 0 };
      this.wanderers.set(w, a);
      this.trails.set(w, { k: NaN, from: [n.x, n.z], to: [n.x, n.z], yaw0: n.yaw, yaw1: n.yaw, dist: 0, ring: this.ringOf(n, w) });
    }
    a.frame = this.frame;
    if (w.kind === 'swim' || w.kind === 'turtle') this.cruise(n, w, a);
    else this.stroll(n, w, a);
    return a;
  }

  /** 泳ぐ輪の大きさ：まわりの水の深さが足りなければ小さくする */
  private ringOf(n: PrimInstance, w: Wander): number {
    if (w.kind !== 'swim' && w.kind !== 'turtle') return 0;
    const { ground, seaAt } = this.world!;
    const sea = seaAt(n.x, n.z);
    for (let r = w.range; r > w.range * 0.1; r *= 0.5) {
      let ok = true;
      for (let i = 0; ok && i < 8; i++) {
        const g = ground(n.x + Math.cos(i * 0.785) * r, n.z + Math.sin(i * 0.785) * r);
        ok = w.kind === 'turtle' ? g < sea - n.sy * 2 && Math.abs(g - n.y) < 2 : g < n.y - 0.2;
      }
      if (ok) return r;
    }
    return 0;
  }

  /** 群れごとに同じ輪をめぐる。個体は少しずつ遅れて続く */
  private cruise(n: PrimInstance, w: Wander, a: Posed): void {
    const ring = this.trails.get(w)!.ring;
    const seed = Math.floor(a.anim[0]);
    if (ring === 0) {
      a.anim = [seed + fract(this.clock * 0.5 + hash01(w.seed, 2)) * 0.9999, 0, 0.35, 0];
      return;
    }
    const dir = hash01(w.group, 3) > 0.5 ? 1 : -1;
    const turn = hash01(w.group, 4) * Math.PI * 2;
    const at = dir * ((this.clock * w.speed) / (ring * 0.86)) + turn - dir * 0.5 * hash01(w.seed, 5);
    // 輪は少しゆがませる
    const px = Math.cos(at) + 0.16 * Math.cos(at * 2 + turn);
    const pz = 0.74 * Math.sin(at);
    const vx = dir * (-Math.sin(at) - 0.32 * Math.sin(at * 2 + turn));
    const vz = dir * 0.74 * Math.cos(at);
    const t = this.clock * 0.5 + hash01(w.seed, 6) * 6.28;
    a.x = n.x + px * ring + 0.12 * n.sx * Math.sin(t * 1.3);
    a.z = n.z + pz * ring + 0.12 * n.sx * Math.cos(t);
    const deep = w.kind === 'turtle' ? this.world!.ground(a.x, a.z) + n.sy * (0.9 + 0.5 * Math.sin(t * 0.6)) : n.y + 0.1 * n.sx * Math.sin(t * 0.7);
    a.y = Math.min(this.world!.seaAt(a.x, a.z) - n.sy, deep);
    a.yaw = Math.atan2(vz, vx);
    a.anim = [seed + fract((this.clock * w.speed) / w.stride + hash01(w.seed, 2)) * 0.9999, 0, 0.8, 0];
  }

  /** 群れの k 番目の居場所。歩いて行けない所（水の中・急な斜面）なら元の置き場所 */
  private spot(n: PrimInstance, w: Wander, k: number): [number, number] {
    const { ground, seaAt } = this.world!;
    const sea = seaAt(n.x, n.z);
    const r = w.range * (0.3 + 0.7 * hash01(w.group, k * 4 + 11));
    const t = hash01(w.group, k * 4 + 12) * Math.PI * 2;
    const own = w.range * 0.35;
    const x = n.x + Math.cos(t) * r + (hash01(w.seed, k * 4 + 13) - 0.5) * own;
    const z = n.z + Math.sin(t) * r + (hash01(w.seed, k * 4 + 14) - 0.5) * own;
    const wet = w.kind === 'crab';
    for (const q of [0.35, 0.7, 1]) {
      const g = ground(n.x + (x - n.x) * q, n.z + (z - n.z) * q);
      if ((!wet && g < sea + 0.15) || Math.abs(g - n.y) > 0.45 * r * q + 0.4) return [n.x, n.z];
    }
    return [x, z];
  }

  private trail(n: PrimInstance, w: Wander, k: number): Trail {
    const t = this.trails.get(w)!;
    if (t.k === k) return t;
    const before = this.spot(n, w, k - 1);
    t.from = this.spot(n, w, k);
    t.to = this.spot(n, w, k + 1);
    const yawOf = (a: [number, number], b: [number, number]): number | null => (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.4 ? null : Math.atan2(b[1] - a[1], b[0] - a[0]));
    t.yaw0 = yawOf(before, t.from) ?? n.yaw;
    t.yaw1 = yawOf(t.from, t.to) ?? n.yaw;
    t.dist = Math.hypot(t.to[0] - t.from[0], t.to[1] - t.from[1]);
    t.k = k;
    return t;
  }

  /** 歩いては止まって草を食み、見回す */
  private stroll(n: PrimInstance, w: Wander, a: Posed): void {
    const period = 24 + 16 * hash01(w.group, 1);
    // 群れはだいたい同じ頃に動き出す
    const beat = this.clock / period + hash01(w.group, 2) + 0.16 * hash01(w.seed, 2) + 1;
    const k = Math.floor(beat);
    const s = (beat - k) * period;
    const t = this.trail(n, w, k);
    const room = period - TURN_S - EASE_S - 5;
    const hurry = t.dist > w.range * 0.8 && hash01(w.group, k * 4 + 15) < w.run;
    const v = Math.max(w.speed * (hurry ? 3.6 : 1), t.dist / room);
    const crab = w.kind === 'crab';
    const go = t.dist < 0.05 ? 0 : s - TURN_S;
    const all = t.dist / v + EASE_S;
    // なめらかに歩き出し、なめらかに止まる
    let done = 0;
    let speed = 0;
    if (go > 0 && t.dist >= 0.05) {
      if (go >= all) done = t.dist;
      else if (go < EASE_S) [done, speed] = [(0.5 * v * go * go) / EASE_S, (v * go) / EASE_S];
      else if (go < all - EASE_S) [done, speed] = [v * (go - 0.5 * EASE_S), v];
      else [done, speed] = [t.dist - (0.5 * v * (all - go) ** 2) / EASE_S, (v * (all - go)) / EASE_S];
      done = clamp(done, 0, t.dist);
    }
    const q = t.dist > 0 ? done / t.dist : 0;
    a.x = t.from[0] + (t.to[0] - t.from[0]) * q;
    a.z = t.from[1] + (t.to[1] - t.from[1]) * q;
    a.y = this.world!.ground(a.x, a.z);
    const turn = wrap(t.yaw1 - t.yaw0);
    const turned = smooth(0, TURN_S, s);
    a.yaw = t.yaw0 + turn * turned + (crab ? Math.PI / 2 : 0);
    const turning = Math.abs(turn) > 0.2 ? 4 * turned * (1 - turned) : 0;
    const run = hurry ? smooth(w.speed * 1.4, w.speed * 2.6, speed) : 0;
    // 歩幅は速さに見合う長さ。位相は進んだ距離から求めるので足は滑らない
    const stride = w.stride * (hurry ? 2 : 1);
    const amp = Math.max(stride * smooth(0, w.speed * 0.6, speed), 0.35 * w.stride * turning) * this.awake;
    const ph = fract(done / stride + (turned * Math.abs(turn) * 0.5) + hash01(w.seed, k + 40));
    const rest = go > all ? smooth(all + 0.4, all + 1.6, go) * smooth(period, period - 1.2, s) : 0;
    const b = this.clock / 6 + hash01(w.seed, 9) * 9;
    const want = (i: number): number => (hash01(w.seed, i + 60) < w.graze ? 1 : 0);
    const eat = want(Math.floor(b)) + (want(Math.floor(b) + 1) - want(Math.floor(b))) * smooth(0.8, 1, fract(b));
    const scale = n.sy / w.height;
    a.anim = [Math.floor(a.anim[0]) + ph * 0.9999, ((crab ? -1 : 1) * amp) / scale, run, crab ? 0 : rest * eat];
    if (!crab) {
      a.pitch = 0;
      this.slope(a, n.sx * 0.28, 0);
    }
  }
}

function hashText(s: string): number {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  return h;
}
