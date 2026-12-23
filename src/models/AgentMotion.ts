/**
 * 動作の時計（1 Tick = 1秒）で進むもの：個体の移動と、身体の連続の率。
 *
 * 行き先・避ける向き・伴侶や注意の相手は、暦の拍（360秒）ごとの判断（WorldAgent.step）が決めて motion に置く。
 * ここは毎 Tick、その向かう先へ押す力・脅威への反応の力・人どうしの力を今の位置から組み立て、0.84 の減衰を掛けて座標を動かす。
 * 速度と力は動作の時計だけで決まり、「一日の早さ」では変わらない。身体の率（体力・塩・霧・塩貨の融け）は、進んだ暦の長さで進む。
 */

import type { SimulationWorldState } from './WorldState';
import type { WorldAgent } from './WorldAgent';
import type { EnvClocks, Point2D } from './types';
import { BODY_DAMPING, MOTION_SCALE } from '../data/timeScale';
import { bodySpeed, reactionPush, type ReactionPush } from '../engine/ReactionMove';
import { noteReactionMove } from '../engine/ReactionMoveMeter';
import { KidTrace } from '../engine/ChildMoveMeter';
import { notePartnerHold } from '../engine/CopresenceMeter';
import { bodyPace, type SpatialStep } from '../engine/space/SpatialMovement';
import { mistOf } from '../engine/space/Climate';
import { isInWater } from '../engine/space/Terrain';
import { markGuard } from '../engine/ConceptEmergence';
import { MIST_LINE_LEVEL } from '../engine/BellGuide';
import { guessedForce } from '../engine/WForces';
import { guessOf } from '../engine/WInference';
import { noteCausal } from '../engine/EmergenceMeter';
import { levelOf } from './Geography';
import { clamp } from '../utils/math';

/** 個体どうしの力の場の半径を決めた基準の広さ（m）。ワールドの広さとの比で縮める（懐胎・拠点の入口の「そば」も同じ k で縮める。WorldProcesses） */
export const FORCE_REFERENCE_SIDE_M = 1600;
/** 目的地へ押す力が止まる距離（正規化座標。ワールドの広さで縮めていない） */
export const TARGET_PUSH_STOP = 0.015;
/** 伴侶への接近維持の強さ（1 Tick）と止まる距離（基準の広さの正規化座標）。W の引力による接近の上限・尺度にも使う */
const PARTNER_HOLD_PULL = 0.0032 * MOTION_SCALE;
export const PARTNER_HOLD_STOP = 0.022;
/** 間合いの押し返しの強さ（1 Tick） */
const SPACING_PUSH = 0.003 * MOTION_SCALE;

/** 拍ごとの判断が置く、次の拍までの歩みの決めごと */
export interface AgentMotion {
  target: Point2D;
  /** 歩みの力の割合（0 なら留まる。迷っている間は 0.7） */
  rel: number;
  /** 着いていても動く（穴を避ける・救助へ向かう）時の、決まった向き */
  leave: Point2D | null;
  /** 目標への向きからのずれ（迷い・回り道） */
  cos: number;
  sin: number;
  /** いま知覚している伴侶 */
  partner: WorldAgent | null;
  /** W の引力で寄る相手 */
  approach: { o: WorldAgent; pull: number; stop: number } | null;
}

/** 空間の一歩（拍ごとの判断）を、目標への向きからのずれとして置く */
export function planMotion(agent: WorldAgent, target: Point2D, step: SpatialStep, partner: WorldAgent | null, approach: AgentMotion['approach']): void {
  const dx = target.x - agent.x;
  const dy = target.y - agent.y;
  const d = Math.hypot(dx, dy) || 0.001;
  const ux = dx / d;
  const uy = dy / d;
  agent.motion = {
    target,
    rel: step.rel,
    leave: step.leave ? { x: step.ux, y: step.uy } : null,
    cos: step.ux * ux + step.uy * uy,
    sin: step.uy * ux - step.ux * uy,
    partner,
    approach,
  };
}

/** 人と人の力が届く距離（間合い・影響圏） */
export const forceScale = (state: SimulationWorldState): number => FORCE_REFERENCE_SIDE_M / state.scale.sizeM;
export const minSpaceOf = (pull: number, push: number, repel: number, k: number): number => (0.020 + (1 - pull) * 0.016 + push * 0.032) * repel * k;

const alive = (state: SimulationWorldState, o: WorldAgent): boolean => o.energy > 0 && state.agents.includes(o);

/**
 * 動作 ticks Tick 分の移動（ticks = 1 が通常の刻み）。dtBeats は ticks Tick で進む暦の拍。
 * 間合い・W の引力・目標は決まった距離で切れる力なので、力を受けている間は 1 Tick ごとに力を読み直し（長く一定とみなすと、切れる距離を通り過ぎて群れが散る）、
 * 力がなくなれば残りを一度に進める。粗い刻みの間、ほかの個体の位置は止まって見える。
 * meter は拍の Tick だけ真：測定（力ごとの分解・反応の移動）は拍ごとの標本として数える
 */
export function moveAgent(agent: WorldAgent, state: SimulationWorldState, ticks: number, dtBeats: number, meter: boolean): void {
  for (let left = ticks; left > 0; ) {
    const done = moveOnce(agent, state, left, dtBeats / ticks, meter && left === ticks);
    if (done === 0) return;
    left -= done;
  }
}

/** 1 Tick 進める。力を受けていなければ、減衰だけの残り left Tick をまとめて進める。進めた Tick 数を返す（歩みの決めごとがなければ 0） */
function moveOnce(agent: WorldAgent, state: SimulationWorldState, left: number, dtBeats: number, meter: boolean): number {
  const plan = agent.motion;
  if (!plan) return 0;
  const kt = meter && agent.species === 'human' && agent.tooYoungToWork ? new KidTrace(agent) : null;
  const vx0 = agent.vx;
  const vy0 = agent.vy;

  // 目標へ押す力
  const dx = plan.target.x - agent.x;
  const dy = plan.target.y - agent.y;
  const dist = Math.hypot(dx, dy) || 0.001;
  if (plan.rel > 0 && !agent.spatial.trapped && (dist > TARGET_PUSH_STOP || plan.leave)) {
    const ux = plan.leave ? plan.leave.x : (dx * plan.cos - dy * plan.sin) / dist;
    const uy = plan.leave ? plan.leave.y : (dy * plan.cos + dx * plan.sin) / dist;
    const push = bodySpeed(agent) * plan.rel * bodyPace(state, agent, ux, uy, dist, dtBeats, false);
    agent.vx += ux * push;
    agent.vy += uy * push;
  }
  kt?.mark('目標へ押す力（避ける・救助の向きを含む）');

  // 脅威への反応（逃げる・向かう・通訳のそばへ寄る）
  const react: ReactionPush | null = reactionPush(state, agent, dtBeats);
  if (react) {
    agent.vx += react.dx;
    agent.vy += react.dy;
  }
  kt?.mark('脅威への反応の力');

  // 間合い：引力が弱いほど・斥力が強いほど広い
  const k = forceScale(state);
  const repel = agent.getRepulsion();
  const reach = minSpaceOf(0, 1, repel, k);
  const near = state.agentGrid ? state.agentGrid.candidates(agent.x, agent.y, reach) : state.agents;
  for (let i = 0; i < near.length; i++) {
    const o = near[i];
    if (o === agent || o === plan.partner || o.id === agent.partnerId) continue;
    const ox = o.x - agent.x;
    const oy = o.y - agent.y;
    if (Math.abs(ox) >= reach || Math.abs(oy) >= reach) continue;
    const od = Math.hypot(ox, oy) || 0.001;
    if (od >= reach) continue;
    const force = guessedForce(agent.w, guessOf(agent, o.id));
    const minSpace = minSpaceOf(force.pull, force.push, repel, k);
    if (od >= minSpace) continue;
    const push = ((minSpace - od) / minSpace) * SPACING_PUSH * repel;
    agent.vx -= (ox / od) * push;
    agent.vy -= (oy / od) * push;
    if (meter && force.push > 0) noteCausal(state, `wbias:斥力の間合いが効いたTick:${agent.species}→${o.species}`);
  }
  // 伴侶との接近維持（いま知覚している伴侶だけ）
  const partner = plan.partner;
  if (partner && agent.partnerId === partner.id && alive(state, partner)) {
    const ox = partner.x - agent.x;
    const oy = partner.y - agent.y;
    const od = Math.hypot(ox, oy) || 0.001;
    const pulls = od > PARTNER_HOLD_STOP * k;
    if (pulls) {
      agent.vx += (ox / od) * PARTNER_HOLD_PULL;
      agent.vy += (oy / od) * PARTNER_HOLD_PULL;
    }
    if (meter) notePartnerHold(state, agent, true, pulls);
  }
  kt?.mark('間合いの押し返し');
  // W の引力による局所的な接近
  const ap = plan.approach;
  if (ap && alive(state, ap.o)) {
    const ox = ap.o.x - agent.x;
    const oy = ap.o.y - agent.y;
    const od = Math.hypot(ox, oy) || 0.001;
    if (od > ap.stop) {
      agent.vx += (ox / od) * PARTNER_HOLD_PULL * ap.pull;
      agent.vy += (oy / od) * PARTNER_HOLD_PULL * ap.pull;
      if (kt) kt.approachTo = ap.o;
    }
  }
  kt?.mark('Wの接近');

  // 速度減衰と座標クランプ
  const from = { x: agent.x, y: agent.y };
  let sx: number;
  let sy: number;
  const ticks = agent.vx === vx0 && agent.vy === vy0 ? left : 1;
  if (ticks === 1) {
    agent.vx *= BODY_DAMPING;
    agent.vy *= BODY_DAMPING;
    sx = agent.vx;
    sy = agent.vy;
  } else {
    // 力のない ticks 回分の v ← v·d と x ← x + v を閉じた形でまとめる
    const g = BODY_DAMPING ** ticks;
    const c = (BODY_DAMPING * (1 - g)) / (1 - BODY_DAMPING);
    agent.vx = vx0 * g;
    agent.vy = vy0 * g;
    sx = vx0 * c;
    sy = vy0 * c;
  }
  const raw = { x: agent.x + sx, y: agent.y + sy };
  agent.x = clamp(raw.x, 0.04, 0.96);
  agent.y = clamp(raw.y, 0.04, 0.96);
  if (meter && react) noteReactionMove(state, agent, from, raw, react);
  kt?.finish(state, agent.intent.startsWith('年齢でまだ働けない'), !!plan.leave);
  return ticks;
}

/** 基本代謝（1拍あたり） */
const BASE_ENERGY_USE = 0.1;
const REBELLION_FADE = 0.015;
/** 塩貨が体温で融ける率（1拍あたり。素手の人間・手袋・海と山の民で変わる） */
const MELT_RATE = 0.0012;
/** 水に浸かった人間の塩化・濁り・越境（1拍あたり）。係数 1 の身体は 100 / 0.85 ＝ 117.6拍（約11.8時間）の浸漬で満ちる */
const SOAK_SALT = 0.85;
const SOAK_NOISE = 0.4;
const SOAK_TRANSGRESSION = 0.5;
/** 濃霧の毒が体に溜まる速さ（1拍・霧の濃さ1あたり）と、霧の外で抜ける速さ */
const MIST_POISON_RATE = 0.9;
const MIST_POISON_RECOVERY = 0.15;
export const DENSE_MIST_POISON = 0.45;
/** 防護具をつけた人に溜まる毒の割合 */
export const PROTECTIVE_GEAR_FACTOR = 0.3;
/** 濁りが毒として体に残り始める濃さと、その速さ（1拍） */
const TURBID_POISON_NOISE = 60;
const TURBID_POISON_RATE = 0.05;

/** 身体の連続の率を、進んだ暦の長さ（拍）だけ進める */
export function advanceBody(agent: WorldAgent, state: SimulationWorldState, env: EnvClocks, dtBeats: number): void {
  agent.energy -= BASE_ENERGY_USE * dtBeats;
  agent.rebellion = Math.max(0, (agent.rebellion || 0) - REBELLION_FADE * dtBeats);
  if (agent.wealth > 0) {
    // 指数過程：1拍で (1 − rate) 倍になる率を、1 − exp(−dt/τ) の形で進める
    const rate = MELT_RATE * (agent.species === 'human' ? (agent.hasGloves ? 0.25 : 0.65) : 1.5);
    const before = agent.wealth;
    agent.wealth = Math.max(0, before - before * (1 - Math.exp(Math.log(1 - rate) * dtBeats)));
    if (agent.wealth < 0.05) agent.wealth = 0;
    agent.dayExemptLoss += before - agent.wealth;
  }
  if (agent.species !== 'human') return;
  const guard = (agent.hasGear ? PROTECTIVE_GEAR_FACTOR : 1) * markGuard(agent, state.tick);
  if (isInWater(state, agent, env.tideLevel)) {
    agent.saltLevel += SOAK_SALT * guard * agent.body.saltIntake * dtBeats;
    agent.noise += SOAK_NOISE * dtBeats;
    agent.gainTransgression(SOAK_TRANSGRESSION * dtBeats, state);
  }
  // 濁り（思考の濁り noise）も霧と同じ毒：濃く溜まった濁りは体に塩となって残る（塩化は毒の進行）
  if (agent.noise > TURBID_POISON_NOISE)
    agent.saltLevel += TURBID_POISON_RATE * ((agent.noise - TURBID_POISON_NOISE) / (100 - TURBID_POISON_NOISE)) * guard * agent.body.saltIntake * dtBeats;
  // 濃霧は毒：吸うほど体が霧に満たされていく（満ちると、山寄りの血なら風の民へ、そうでなければ霧に溶けて死ぬ）
  const mistHere = mistOf(agent, env);
  if (levelOf(agent) < MIST_LINE_LEVEL && mistHere > DENSE_MIST_POISON)
    agent.etherealness = Math.min(100, agent.etherealness + MIST_POISON_RATE * mistHere * guard * agent.body.mistIntake * dtBeats);
  else if (agent.etherealness > 0) agent.etherealness = Math.max(0, agent.etherealness - MIST_POISON_RECOVERY * dtBeats);
}
