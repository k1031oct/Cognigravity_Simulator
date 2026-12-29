/**
 * 歩くことと空間（DATA_FLOW.md 7章）
 *
 * - 動く重さ：帯域の流体（水際は潮の深さ）・登り・霧・向かい風で進みにくく、下りと踏み固められた地面（Ground）では進みやすい。重い所を歩けば疲れる
 * - 道に迷う：濃い霧の中を遠くまで歩くと方角を見失っていく。よく歩いた升・踏み跡・目印・霧に慣れた山の民では見失わない。
 *   見失いきると、しばらくずれた向きへ歩き、目印に出会うか時が経つまで戻れない
 *   行き先が見えている間も見失わない（Sight）
 * - 道を選ぶ：迷った覚え・行き先が見えなかった覚えのある升・人から聞いた危ない升（WayTelling）が霧に包まれていれば、霧の薄いほうへ回り道する
 */

import type { SimulationWorldState } from '../../models/WorldState';
import type { WorldAgent } from '../../models/WorldAgent';
import { COARSE_PER_X, COARSE_PER_Y, coarseIndex, groundIndex, spaceHash } from '../../models/SpaceTypes';
import { THICK_MIST } from '../../data/spaceMedia';
import { metersToNorm } from '../../data/worldScale';
import { noteChance, spatialFailure } from './SpatialEvents';
import { heardDanger } from './WayTelling';
import { avoidOmens } from './CaveOmens';
import { avoidDens } from './ThreatDens';
import { avoidCaves, rescueWay } from './CaveIns';
import { seesAim } from './Sight';
import { gradeAlong, gradeDrag, mediumDrag, noteStep } from './Terrain';
import { loadDrag, noteLoadedStep } from './Load';
import { bumpThreatSpace } from '../ThreatSpaceMeter';
import { inSeaBands } from '../../models/Geography';
import { BARRIER } from '../../data/fieldRules';
import { CLIMB_WEIGHT } from '../../data/terrain';

const noteHeardDanger = (state: SimulationWorldState): void => bumpThreatSpace(state, '危ない升:人から聞いた升を危ないと見た（延べ）');

/** 遠出とみなす、行き先までの距離（m） */
const FAR_M = 300;
/** いちばん濃い霧の中で、知らない升を歩く1ティックに見失う方角（1で迷う） */
const STRAY_RATE = 0.35;
const STRAY_RECOVERY = 0.15;
/** 迷っている長さ（ティック）と、その揺れ幅 */
const ASTRAY_TICKS = 8;
const ASTRAY_SPREAD = 8;
/** 霧の中で目印が見分けられる距離（m） */
const LANDMARK_M = 220;
const FATIGUE = 0.12;
const KNOWN_MAX = 60;

export interface SpatialStep {
  ux: number;
  uy: number;
  /** 進む力の倍率（0 なら留まる） */
  mul: number;
  /** 足元の倍率を除いた歩みの割合（0 なら留まる。迷っている間は 0.7）。拍の間はこれと向きを保つ（AgentMotion） */
  rel: number;
  /** 行き先に着いていても動く（崩れそうな穴から出る） */
  leave?: boolean;
}

/** いまの足元の重さ（1 がふつう） */
export function dragOf(state: SimulationWorldState, a: WorldAgent): number {
  const road = state.space.field.trodden[groundIndex(a.x, a.y)];
  return 1 + (mediumDrag(state, a) - 1) * (1 - 0.6 * road);
}

function nearLandmark(state: SimulationWorldState, a: WorldAgent): boolean {
  const r = metersToNorm(state.scale, LANDMARK_M);
  for (const l of state.space.landmarks) if (Math.abs(l.x - a.x) <= r && Math.abs(l.y - a.y) <= r && Math.hypot(l.x - a.x, l.y - a.y) <= r) return true;
  return false;
}

/** 通った升を覚える（升に入った時に1回） */
export function learnGround(a: WorldAgent, cell: number): void {
  const k = a.spatial.known;
  const n = k.get(cell) ?? 0;
  k.delete(cell);
  k.set(cell, Math.min(20, n + 1));
  if (k.size > KNOWN_MAX) k.delete(k.keys().next().value as number);
}

function dangerous(state: SimulationWorldState, a: WorldAgent, cell: number): boolean {
  for (const m of a.spatial.memories) if ((m.kind === 'astray' || m.kind === 'unseen') && m.cell === cell) return true;
  // 近隣で危ないと知られた升は、本人が人から聞いた分だけ（WayTelling）。住まいの近隣の全員の記憶の数え上げ（hazardsByHome）は読まない
  if (!heardDanger(state, a, cell)) return false;
  noteHeardDanger(state);
  return true;
}

/**
 * 向き (ux, uy) へ歩く時の、足元・勾配・荷・向かい風・霧による歩みの倍率（1 がふつう）。歩けば、進んだ暦の長さ dtBeats（拍）だけ疲れる（距離が 0.015 を超えれば）。
 * 目標へ歩く時（spatialStep）と、脅威への反応で歩く時（ReactionMove）が同じ身体の因果を通る
 */
export function bodyPace(state: SimulationWorldState, a: WorldAgent, ux: number, uy: number, dist: number, dtBeats: number, meter: boolean): number {
  const s = a.spatial;
  const grade = gradeAlong(state, a, ux, uy);
  // 背負った荷が重いほど歩みが遅く、疲れる（space/Load。重さそのものは社会の側へ渡さない）
  const load = loadDrag(state, a);
  const drag = dragOf(state, a) * gradeDrag(a, grade) * load;
  const head = Math.max(0, -(ux * s.windX + uy * s.windY));
  const mul = (1 / drag) * (1 - 0.2 * Math.max(0, s.mist - THICK_MIST)) * (1 - 0.15 * Math.min(1, head));
  if (dist > 0.015) {
    // 急な下りは、踏みこたえる分だけ余計に疲れる（登りの重さと同じ種族ごとの値を、急な線を超えた勾配に掛ける）
    const brace = CLIMB_WEIGHT[a.species] * Math.max(0, -grade - BARRIER.steepDown);
    const fatigue = FATIGUE * (Math.max(0, 1 / mul - 1) + brace);
    a.energy -= fatigue * dtBeats;
    // 測定は拍ごとの標本（その場の歩みが1拍続いた時の疲れ）
    if (meter) noteStep(state, a, grade, mul, fatigue);
    if (meter && load > 1) noteLoadedStep(state, load, fatigue, FATIGUE * Math.max(0, 1 / (mul * load) - 1));
  }
  return mul;
}

export function spatialStep(state: SimulationWorldState, a: WorldAgent, dx: number, dy: number, dist: number): SpatialStep {
  const s = a.spatial;
  const st = state.space.stats;
  // 崩れた穴に閉じ込められていれば動けない（CaveIns）
  if (s.trapped) return { ux: dx / dist, uy: dy / dist, mul: 0, rel: 0 };
  let ux = dx / dist;
  let uy = dy / dist;
  const mul = bodyPace(state, a, ux, uy, dist, 0, true);
  const far = dist > metersToNorm(state.scale, FAR_M);

  // 迷っている間は、ずれた向きへ歩く
  if (s.astrayUntil > state.tick) {
    if (nearLandmark(state, a)) s.astrayUntil = state.tick;
    else {
      st.astrayTicks++;
      const c = Math.cos(s.astrayTurn);
      const n = Math.sin(s.astrayTurn);
      return { ux: ux * c - uy * n, uy: ux * n + uy * c, mul: mul * 0.7, rel: 0.7 };
    }
  }

  // 埋まった人を助けに向かう人は、穴を避けない
  const aid = rescueWay(state, a);
  if (aid) return aid.stop ? { ux, uy, mul: 0, rel: 0 } : { ux: aid.ux, uy: aid.uy, mul, rel: 1, leave: true };

  // 助けを求める声へ駆けつけている人は、自分の用事へは歩かない（声の方へは VoiceRush が反応の力で押す）
  if (s.answering) return { ux, uy, mul: 0, rel: 0 };

  // 予兆のある穴・深い穴を避けると決めた人
  const flee = avoidOmens(state, a, dx, dy) ?? avoidCaves(state, a, dx, dy) ?? avoidDens(state, a, dx, dy);
  if (flee) return flee.stop ? { ux, uy, mul: 0, rel: 0 } : { ux: flee.ux, uy: flee.uy, mul, rel: 1, leave: true };

  const aimSeen = seesAim(state, a, a.x + dx, a.y + dy, dist);

  // 霧は山の民の住みか、水の中の海の民は潮の響きで方角を知る
  const thick = s.mist > THICK_MIST && a.species !== 'highlander' && !(a.species === 'abyssal' && inSeaBands(a));
  if (!far || !thick) {
    s.stray = Math.max(0, s.stray - STRAY_RECOVERY);
    if (s.inMistTrip) {
      // 霧の中の遠出を、迷わずに終えた
      s.inMistTrip = false;
      noteChance(state, a, 'astray', false);
    }
    return { ux, uy, mul, rel: 1 };
  }

  if (s.waitClearUntil > state.tick) {
    // 霧が晴れるまで待つと決めた人は、遠出をしない（待ったことも、迷わずに済んだ機会に数える）
    st.waits++;
    if (!s.inMistTrip) s.inMistTrip = true;
    return { ux, uy, mul: 0, rel: 0 };
  }

  s.inMistTrip = true;
  // 道を選ぶ：行く先の升が危ないと知っていれば、左右の霧の薄いほうへ逸れる
  const ahead = coarseIndex(a.x + ux / COARSE_PER_X, a.y + uy / COARSE_PER_Y);
  const wary = dangerous(state, a, ahead) || dangerous(state, a, s.cell);
  if (wary && ahead !== s.cell) {
    const f = state.space.field;
    const side = (k: number): number => f.mist[coarseIndex(a.x + (ux * 0.5 - uy * k) / COARSE_PER_X, a.y + (uy * 0.5 + ux * k) / COARSE_PER_Y)];
    const l = side(1);
    const r = side(-1);
    if (Math.min(l, r) < f.mist[ahead] - 0.03) {
      const k = l < r ? 0.8 : -0.8;
      const vx = ux - uy * k;
      const vy = uy + ux * k;
      const n = Math.hypot(vx, vy);
      ux = vx / n;
      uy = vy / n;
      st.detours++;
    }
  }
  if (aimSeen) state.space.sight.stats.strayAverted++;
  if (aimSeen || nearLandmark(state, a)) {
    s.stray = Math.max(0, s.stray - STRAY_RECOVERY);
    return { ux, uy, mul, rel: 1 };
  }
  const depth = (s.mist - THICK_MIST) / (1 - THICK_MIST);
  const familiar = 1 / (1 + (s.known.get(s.cell) ?? 0) / 3);
  s.stray += STRAY_RATE * depth * familiar * (1 - 0.7 * state.space.field.trodden[groundIndex(a.x, a.y)]) * (wary ? 0.6 : 1);
  if (s.stray >= 1) {
    s.stray = 0;
    s.inMistTrip = false;
    const h = spaceHash(a.id, state.tick);
    s.astrayUntil = state.tick + ASTRAY_TICKS + Math.floor(h * ASTRAY_SPREAD);
    // 左右どちらかへ 60〜150 度ずれる
    s.astrayTurn = (spaceHash(state.tick, a.id) < 0.5 ? -1 : 1) * (Math.PI / 3 + h * (Math.PI / 2));
    noteChance(state, a, 'astray', true);
    spatialFailure(state, a, 'astray');
  }
  return { ux, uy, mul, rel: 1 };
}
