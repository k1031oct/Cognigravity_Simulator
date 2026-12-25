/**
 * 個体パーキング（デバッグ用の早送り。SimulationEngine.stepParked だけが使う。通常の step(1) はここを通らない）
 *
 * 次の拍の手前までを、長さ refresh Tick の区切りに分けて進める。区切りの初めに「この区切りの間に間合いが届きうる相手」を個体ごとに並べ、
 * 個体を次の3通りに扱う：
 *  - 眠る：1回見て力がなく止まっていれば、相手の誰かが動いて間合い・伴侶・注意の力が働く所へ来るまで飛ばす
 *  - 一歩でまとめる：届きうる相手がなく（相手の側の並びにもいない）、反応の目標も脅威もなく、押す力の止まる境をまたがない個体は、
 *    区切りの分を「一定の力と減衰」の式で1回に進める
 *  - 毎 Tick：それ以外。配列の順・通常の移動（AgentMotion.moveAgent）で、相手は上の並びだけを見る
 * 時刻は Tick の順、同じ Tick の中は配列の順（通常の実行と同じ）。脅威は毎 Tick 進める。乱数は使わない。
 *
 * 既定（PARKED_DEFAULTS）は近似なし（exact）：眠り・一歩・重さの使い回し・身体のまとめをすべて切り、並びで相手を絞るだけで、移動は刻み1と同じ計算になる。
 * 近似ありは PARKED_APPROX を明示して渡した時だけ：足元の重さ（bodyPace）は区切りに1回読む。身体の連続の率は区切りの終わりにまとめて進める。
 * 一歩でまとめる個体の座標は区切りの終わりに動く。並びは（どちらも）区切りの間の速さの見込みで作る
 */
import type { SimulationWorldState } from '../models/WorldState';
import { computeEnvClocks } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import {
  advanceBody,
  errandFirst,
  forceScale,
  minSpaceOf,
  moveAgent,
  PARTNER_HOLD_PULL,
  PARTNER_HOLD_STOP,
  REST_FORCE,
  REST_SPEED,
  TARGET_PUSH_STOP,
} from '../models/AgentMotion';
import { BEAT_SECONDS, BODY_DAMPING, BODY_PUSH, MOTION_SCALE } from '../data/timeScale';
import { clampWorld } from '../data/worldScale';
import { bodySpeed } from './ReactionMove';
import { bodyPace } from './space/SpatialMovement';
import { guessedForce } from './WForces';
import { guessOf } from './WInference';
import { withAgentEconomy } from './LocalEconomy';
import { moveThreats, THREAT_DEFINITIONS } from './ThreatSystem';
import { CONTACT } from './ThreatReaction';
import { beginDetour, walkTo } from './space/Barriers';

export interface ParkedOptions {
  /** 相手の並びを作り直す間隔（Tick） */
  refresh: number;
  sleep: boolean;
  stride: boolean;
  reusePace: boolean;
  bodyEveryTick: boolean;
}

/** 既定：近似なし（exact。ユーザー決定 2026-12-25） */
export const PARKED_DEFAULTS: ParkedOptions = { refresh: 16, sleep: false, stride: false, reusePace: false, bodyEveryTick: true };
/** 近似あり：stepParked に明示して渡した時だけ使う */
export const PARKED_APPROX: ParkedOptions = { refresh: 16, sleep: true, stride: true, reusePace: true, bodyEveryTick: false };

/** 外から数えるだけ（個体×Tick） */
export interface ParkedStats {
  moved: number;
  slept: number;
  strode: number;
}

/** 次の拍の Tick の手前までに進める Tick 数（次の Tick が拍なら 0） */
export function ticksBeforeBeat(state: SimulationWorldState): number {
  const toBeat = Math.ceil(state.calendarSec / BEAT_SECONDS) * BEAT_SECONDS - state.calendarSec;
  return Math.floor(toBeat / state.dayPace);
}

/** 並びを作る時に見込む速さ（座標／Tick）：身体の押しの定常の速さの 1.5 倍。今の速さがそれより大きければ今の速さの 1.5 倍 */
const WALK_SPEED = (BODY_PUSH * BODY_DAMPING) / (1 - BODY_DAMPING);
const SPEED_MARGIN = 1.5;

/**
 * 座標の更新は、一歩でまとめる個体はここだけ（毎 Tick の個体は moveAgent の末尾）。moveAgent と同じく、経路をなぞって通れる所まで進み（space/Barriers）、
 * 進んだ分だけを速度に残す。塞がれたら伝い歩きを始め、伝っている間は毎 Tick で進める（strideAgent）
 */
function commitMove(state: SimulationWorldState, a: WorldAgent, x: number, y: number, ticks: number): void {
  const from = { x: a.x, y: a.y };
  const to = walkTo(from.x, from.y, clampWorld(x, 0.04), clampWorld(y, 0.04));
  a.x = to.x;
  a.y = to.y;
  if (!to.hit) return;
  a.vx = (to.x - from.x) / ticks;
  a.vy = (to.y - from.y) / ticks;
  state.space.stats.blockedMoves++;
  const plan = a.motion;
  if (plan && plan.rel > 0 && !plan.leave && !a.spatial.trapped && Math.hypot(plan.target.x - to.x, plan.target.y - to.y) > TARGET_PUSH_STOP) {
    a.detour = beginDetour(to.x, to.y, plan.target.x, plan.target.y, a.loopHand, a.loopExits);
    state.space.stats.detoursBegun++;
  }
}

/** 足元の重さは、読んだ所から PACE_REREAD_M 歩くか向きが変わるまで使い回し、疲れは同じ率で毎 Tick 積む */
const PACE_REREAD_M = 30;
const PACE_REREAD_TURN = 0.95;
interface PaceMemo {
  x: number;
  y: number;
  ux: number;
  uy: number;
  mul: number;
  /** 1 Tick の疲れ */
  tire: number;
  read: boolean;
}

/** memo が使えなければ読み直し、ticks Tick 分の疲れを積んで歩みの倍率を返す（dtBeats は 1 Tick の拍） */
function paced(memo: PaceMemo, state: SimulationWorldState, a: WorldAgent, ux: number, uy: number, dist: number, dtBeats: number, ticks: number): number {
  const reread = PACE_REREAD_M / state.scale.sizeM;
  if (!memo.read || Math.abs(a.x - memo.x) > reread || Math.abs(a.y - memo.y) > reread || ux * memo.ux + uy * memo.uy < PACE_REREAD_TURN) {
    const before = a.energy;
    memo.mul = bodyPace(state, a, ux, uy, dist, dtBeats, false);
    memo.tire = before - a.energy;
    memo.x = a.x;
    memo.y = a.y;
    memo.ux = ux;
    memo.uy = uy;
    memo.read = true;
    a.energy -= memo.tire * (ticks - 1);
  } else a.energy -= memo.tire * ticks;
  return memo.mul;
}

interface Slot {
  a: WorldAgent;
  near: WorldAgent[];
  /** near と同じ順の、相手の添字と間合いの2乗 */
  nearAt: number[];
  nearSpace: number[];
  /** 誰かの並びに入っている */
  seen: boolean;
  speed: number;
  asleep: boolean;
  stride: boolean;
  memo: PaceMemo;
}

/** 区切りの初め：個体ごとに、この区切りの間に間合いが届きうる相手を配列の順で並べる */
function neighbours(state: SimulationWorldState, ticks: number, memos: Map<WorldAgent, PaceMemo>, spaces: Float64Array): Slot[] {
  const k = forceScale(state);
  const n = state.agents.length;
  let fastest = 0;
  let widest = 0;
  const slots: Slot[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = state.agents[i];
    const speed = SPEED_MARGIN * Math.max(Math.hypot(a.vx, a.vy), WALK_SPEED * (a.speedFactor || 1));
    fastest = Math.max(fastest, speed);
    widest = Math.max(widest, minSpaceOf(0, 1, a.getRepulsion(), k));
    let memo = memos.get(a);
    if (!memo) memos.set(a, (memo = { x: 0, y: 0, ux: 0, uy: 0, mul: 1, tire: 0, read: false }));
    slots[i] = { a, near: [], nearAt: [], nearSpace: [], seen: false, speed, asleep: false, stride: false, memo };
  }
  // x の順に掃いて、近いかもしれない組を拾う
  const span = widest + 2 * fastest * ticks;
  const xs = new Float64Array(n);
  for (let i = 0; i < n; i++) xs[i] = slots[i].a.x;
  const byX = slots.map((_, i) => i).sort((i, j) => xs[i] - xs[j] || i - j);
  const raw: number[][] = new Array(n);
  for (let i = 0; i < n; i++) raw[i] = [];
  for (let p = 0; p < n; p++) {
    const i = byX[p];
    const a = slots[i].a;
    for (let q = p + 1; q < n; q++) {
      const j = byX[q];
      const b = slots[j].a;
      if (b.x - a.x >= span) break;
      if (Math.abs(b.y - a.y) >= span) continue;
      raw[i].push(j);
      raw[j].push(i);
    }
  }
  // 組は対称なので、添字の小さい順に配り直すと、どの個体の並びも配列の順になる
  const found: number[][] = new Array(n);
  for (let i = 0; i < n; i++) found[i] = [];
  for (let i = 0; i < n; i++) for (const j of raw[i]) found[j].push(i);
  for (let i = 0; i < n; i++) {
    const s = slots[i];
    const a = s.a;
    const repel = a.getRepulsion();
    for (const j of found[i]) {
      const o = slots[j].a;
      // 伴侶との間には間合いの押し返しがない（moveAgent）
      if (o === a.motion?.partner || o.id === a.partnerId) continue;
      // 間合いは W と相手の推量だけで決まり、拍の間は変わらない
      let space = spaces[i * n + j];
      if (space === 0) {
        const force = guessedForce(a.w, guessOf(a, o.id));
        space = spaces[i * n + j] = minSpaceOf(force.pull, force.push, repel, k);
      }
      const reach = space + (s.speed + slots[j].speed) * ticks;
      const dx = o.x - a.x;
      const dy = o.y - a.y;
      if (dx * dx + dy * dy >= reach * reach) continue;
      s.near.push(o);
      s.nearAt.push(j);
      s.nearSpace.push(space * space);
      slots[j].seen = true;
    }
  }
  return slots;
}

/** この区切りの間に脅威の接触が届きうるか */
function threatened(state: SimulationWorldState, s: Slot, ticks: number): boolean {
  for (const t of state.threats) {
    const g = t.goal;
    const speed = THREAT_DEFINITIONS[t.kind].speed * MOTION_SCALE * (g?.mult ?? 1);
    if (Math.hypot(t.x - s.a.x, t.y - s.a.y) <= CONTACT + (speed + s.speed) * ticks) return true;
  }
  return false;
}

/** 引く相手1人分を out へ足す。区切りの間に「引く・引かない」が切り替わりうるなら偽 */
function addPull(state: SimulationWorldState, s: Slot, ticks: number, o: WorldAgent, stop: number, pull: number, out: { x: number; y: number }): boolean {
  if (!(o.energy > 0) || !state.agents.includes(o)) return true;
  const dx = o.x - s.a.x;
  const dy = o.y - s.a.y;
  const d = Math.hypot(dx, dy) || 0.001;
  if (Math.abs(d - stop) <= 2 * s.speed * ticks) return false;
  if (d > stop) {
    out.x += (dx / d) * pull;
    out.y += (dy / d) * pull;
  }
  return true;
}

/** 伴侶・注意の相手の引く力。切り替わりうるなら null */
function holdForce(state: SimulationWorldState, s: Slot, ticks: number): { x: number; y: number } | null {
  const a = s.a;
  const plan = a.motion!;
  const out = { x: 0, y: 0 };
  const partner = plan.partner;
  if (partner && !errandFirst(a) && a.partnerId === partner.id && !addPull(state, s, ticks, partner, PARTNER_HOLD_STOP * forceScale(state), PARTNER_HOLD_PULL, out)) return null;
  const ap = plan.approach;
  if (ap && !addPull(state, s, ticks, ap.o, ap.stop, PARTNER_HOLD_PULL * ap.pull, out)) return null;
  return out;
}

/** 一歩でまとめられる個体なら、ticks の分を進めて真を返す（力は区切りの初めのまま一定。速度は v ← (v + 力)×減衰） */
function strideAgent(state: SimulationWorldState, s: Slot, ticks: number, dtBeats: number, opt: ParkedOptions): boolean {
  const a = s.a;
  const plan = a.motion;
  // 荷を運んでいる人は、歩いている間に着いたかを毎 Tick 見る（PlaceStoring.storeOnArrival）
  if (!plan || a.detour || a.storeHaul?.to || s.near.length > 0 || s.seen || state.reactionGoals.has(a.id) || threatened(state, s, ticks)) return false;
  const hold = holdForce(state, s, ticks);
  if (!hold) return false;
  const dx = plan.target.x - a.x;
  const dy = plan.target.y - a.y;
  const dist = Math.hypot(dx, dy) || 0.001;
  let fx = hold.x;
  let fy = hold.y;
  if (plan.rel > 0 && !a.spatial.trapped) {
    // 目標へ押す力の止まる境をまたぎうる区切りは、毎 Tick で進める
    if (!plan.leave && Math.abs(dist - TARGET_PUSH_STOP) <= s.speed * ticks) return false;
    if (dist > TARGET_PUSH_STOP || plan.leave) {
      const ux = plan.leave ? plan.leave.x : (dx * plan.cos - dy * plan.sin) / dist;
      const uy = plan.leave ? plan.leave.y : (dy * plan.cos + dx * plan.sin) / dist;
      const mul = opt.reusePace ? paced(s.memo, state, a, ux, uy, dist, dtBeats, ticks) : bodyPace(state, a, ux, uy, dist, dtBeats * ticks, false);
      const push = bodySpeed(a) * plan.rel * mul;
      fx += ux * push;
      fy += uy * push;
    }
  }
  const restX = (fx * BODY_DAMPING) / (1 - BODY_DAMPING);
  const restY = (fy * BODY_DAMPING) / (1 - BODY_DAMPING);
  const left = Math.pow(BODY_DAMPING, ticks);
  const sum = (BODY_DAMPING * (1 - left)) / (1 - BODY_DAMPING);
  const x = a.x + restX * ticks + (a.vx - restX) * sum;
  const y = a.y + restY * ticks + (a.vy - restY) * sum;
  a.vx = restX + (a.vx - restX) * left;
  a.vy = restY + (a.vy - restY) * left;
  commitMove(state, a, x, y, ticks);
  return true;
}

/** 引く相手が起きていて、止まる距離より離れているか */
function pulledAway(slots: Slot[], index: Map<WorldAgent, number>, a: WorldAgent, o: WorldAgent, stop: number): boolean {
  const at = index.get(o);
  return at !== undefined && !slots[at].asleep && Math.hypot(o.x - a.x, o.y - a.y) > stop;
}

/** 眠っている個体に、この Tick で力が働きうるか（起きている相手が間合いの内にいる・引く相手が離れた） */
function woken(state: SimulationWorldState, slots: Slot[], index: Map<WorldAgent, number>, s: Slot): boolean {
  const a = s.a;
  for (let n = 0; n < s.near.length; n++) {
    const o = slots[s.nearAt[n]];
    if (o.asleep) continue;
    const dx = o.a.x - a.x;
    const dy = o.a.y - a.y;
    if (dx * dx + dy * dy < s.nearSpace[n]) return true;
  }
  const plan = a.motion;
  if (!plan) return false;
  if (plan.partner && !errandFirst(a) && a.partnerId === plan.partner.id && pulledAway(slots, index, a, plan.partner, PARTNER_HOLD_STOP * forceScale(state))) return true;
  return plan.approach !== null && pulledAway(slots, index, a, plan.approach.o, plan.approach.stop);
}

function body(state: SimulationWorldState, a: WorldAgent, dtBeats: number): void {
  const env = computeEnvClocks(state);
  if (state.hasLocalEconomies && (a.species === 'human' || a.job !== null)) withAgentEconomy(state, a, () => advanceBody(a, state, env, dtBeats));
  else advanceBody(a, state, env, dtBeats);
}

/** 拍のない ticks Tick 分を進める（個体・脅威の移動と、身体の連続の率） */
export function moveParked(state: SimulationWorldState, ticks: number, options?: Partial<ParkedOptions>, stats?: ParkedStats): void {
  const opt = { ...PARKED_DEFAULTS, ...options };
  const dtBeats = state.dayPace / BEAT_SECONDS;
  const memos = new Map<WorldAgent, PaceMemo>();
  // 個体の顔ぶれは拍の間は変わらない（誕生・死は拍の Tick）
  const spaces = new Float64Array(state.agents.length * state.agents.length);
  /** moveAgent へ渡す、いま間合いの内にいる相手（使い回す） */
  const touching: WorldAgent[] = [];
  let memo: PaceMemo;
  const reused: typeof bodyPace = (st, a, ux, uy, dist, dt) => paced(memo, st, a, ux, uy, dist, dt, 1);
  const pace = opt.reusePace ? reused : bodyPace;

  for (let done = 0; done < ticks; ) {
    const length = Math.min(opt.refresh, ticks - done);
    const slots = neighbours(state, length, memos, spaces);
    const index = new Map(slots.map((s, i) => [s.a, i]));
    const walking: Slot[] = [];
    for (const s of slots) {
      // 一歩でまとめるかは区切りの初めに決め、座標はそこで進める（誰もこの個体を見ないので、順はほかに影響しない）
      s.stride = opt.stride && strideAgent(state, s, length, dtBeats, opt);
      if (!s.stride) walking.push(s);
      else if (stats) stats.strode += length;
    }
    for (let j = 0; j < length; j++) {
      state.motionTick++;
      state.calendarSec += state.dayPace;
      for (const s of walking) {
        const a = s.a;
        if (s.asleep) {
          if (!woken(state, slots, index, s)) {
            if (stats) stats.slept++;
            if (opt.bodyEveryTick) body(state, a, dtBeats);
            continue;
          }
          s.asleep = false;
        }
        const vx = a.vx;
        const vy = a.vy;
        memo = s.memo;
        touching.length = 0;
        for (let n = 0; n < s.near.length; n++) {
          const o = s.near[n];
          const dx = o.x - a.x;
          const dy = o.y - a.y;
          // 境の丸めで落とさないよう、わずかに広く拾う（間合いの判定そのものは moveAgent）
          if (dx * dx + dy * dy < s.nearSpace[n] * 1.000001) touching.push(o);
        }
        moveAgent(a, state, dtBeats, false, touching, pace);
        if (stats) stats.moved++;
        if (opt.sleep && Math.hypot(a.vx, a.vy) < REST_SPEED && Math.hypot(a.vx / BODY_DAMPING - vx, a.vy / BODY_DAMPING - vy) < REST_FORCE) s.asleep = true;
        if (opt.bodyEveryTick) body(state, a, dtBeats);
      }
      if (state.threats.length > 0) moveThreats(state, 1, false);
    }
    if (!opt.bodyEveryTick) for (const s of slots) body(state, s.a, dtBeats * length);
    else for (const s of slots) if (s.stride) body(state, s.a, dtBeats * length);
    done += length;
  }
}
