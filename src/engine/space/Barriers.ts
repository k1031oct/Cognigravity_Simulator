/**
 * 通れない地形（2026-12-25 正本指示 第1部の6(3)・7）
 *
 * 局所の段差（12 m。隣の升までの隔たりが長い向きでは同じ勾配）と岩壁・溶岩には入れない。判定は経路のなぞり：
 * その Tick の移動が横切る升の辺を順に見て、通れる所まで進み、塞がれた向きの残りは捨て、障害物に沿う向きの残りだけ滑る。
 * 進んだ分だけが速度として残る。どの辺が塞がれているかは地理から一度だけ作る（models/geo/PlaceMaps）。乱数は使わない。
 *
 * まっすぐ押し続けるだけの滑りは、崖のくぼみに入ると止まる（scripts/fields/walkProbe の測定）。塞がれた人は、障害物を片手で伝って歩く（follow）：
 * 伝う間に使うのは、いま立つ升から四方の隣へ出られるか（触れて分かること）と、本人の行き先までの隔たりだけ。行き先そのものは変えない。
 * 塞がれた所より行き先に近づき、行き先の向きが開いていれば、伝うのをやめてまっすぐ歩く。
 *
 * 輪に気づく（2026-12-26 正本指示）：伝って歩いた升と向きを本人が覚えていて、同じ升を同じ向きに再び歩き出せば、同じ輪を回っていると気づく
 * （片手で伝う歩みは升と向きだけで次が決まるので、同じ升・同じ向きは同じ輪の繰り返し）。気づいたら、回った輪の中で行き先にいちばん近かった升まで伝い、
 * そこで伝うのをやめてまっすぐ歩く。その先でまた塞がれたら、輪になった手とは逆の手で伝う。手を替えて同じ道を戻る間は、新しく歩いた升が増えないので、
 * まだ歩いていない側へ出てから升の数の上限（FOLLOW_MAX）を数える。使うのは本人の歩いた跡と行き先までの隔たりだけ
 *
 * 一度やめた升は次に選ばない（2026-12-26 正本指示）：輪に気づいて伝うのをやめた升を、その移動の間は本人が覚えていて、次に輪になった時はそれを除いた中で
 * 行き先にいちばん近い升を選ぶ。輪の升をすべてやめた後なら、選ぶ升がないので、行き先へ近づいて抜けられるか手を替えるまで伝い続ける。
 * 移動が終わる（行き先に着く・行き先が RETARGET より遠くへ変わる）と忘れる（endMoveMemory）
 * 行き先に近づいたのでやめた升も、同じ覚えに入れる（2026-12-26 正本指示）：その移動の間にまた伝ってそこへ来ても、そこではやめずに伝い続ける。
 * まっすぐ歩いてまた塞がれ、前と同じ升で近づいたと思ってやめる、大きな周回を繰り返さない
 *
 * 着けないと知る（2026-12-26 正本指示）：輪の升をすべてやめた後にまた同じ輪を回れば、その行き先へ抜ける所は輪に残っていない（spent）。
 * それを本人の記憶へ渡し（AgentMotion → engine/NoWay）、行き先の判断が選び直す
 */

import { activeGeography, geoIndex } from '../../models/Geography';
import { GEO_COLS, GEO_PER_X, GEO_PER_Y, GEO_ROWS } from '../../models/geo/GeoGrid';
import { placeMapsOf, SHUT_E, SHUT_N, SHUT_S, SHUT_W } from '../../models/geo/PlaceMaps';
import type { Point2D } from '../../models/types';

/** 創世・再出現・原型を置いてよい升か（岩壁・溶岩と、出口のなかった囲いの升には置かない。2026-12-26 正本指示） */
export const canStartAt = (cell: number): boolean => placeMapsOf(activeGeography()).noStart[cell] === 0;

/** 塞がれた辺の手前で止まる、辺からの隔たり（升の割合。約3 cm） */
const GAP = 1e-3;

export interface Walked extends Point2D {
  /** 塞がれた辺に当たったか */
  hit: boolean;
}

/** (x, y) から (nx, ny) へまっすぐ動こうとした時に、実際に着く所 */
export function walkTo(x: number, y: number, nx: number, ny: number): Walked {
  if (geoIndex(x, y) === geoIndex(nx, ny)) return { x: nx, y: ny, hit: false };
  const shut = placeMapsOf(activeGeography()).shut;
  let fx = x * GEO_PER_X;
  let fy = y * GEO_PER_Y;
  let dx = nx * GEO_PER_X - fx;
  let dy = ny * GEO_PER_Y - fy;
  let c = Math.max(0, Math.min(GEO_COLS - 1, Math.floor(fx)));
  let r = Math.max(0, Math.min(GEO_ROWS - 1, Math.floor(fy)));
  let hit = false;
  while (dx !== 0 || dy !== 0) {
    // 次に横切る縦の辺・横の辺までの、残りの道のりに対する割合
    const tx = dx > 0 ? (c + 1 - fx) / dx : dx < 0 ? (c - fx) / dx : Infinity;
    const ty = dy > 0 ? (r + 1 - fy) / dy : dy < 0 ? (r - fy) / dy : Infinity;
    const t = Math.max(0, Math.min(tx, ty));
    if (t >= 1) {
      fx += dx;
      fy += dy;
      break;
    }
    const s = shut[r * GEO_COLS + c];
    fx += dx * t;
    fy += dy * t;
    dx *= 1 - t;
    dy *= 1 - t;
    if (tx <= ty) {
      const next = c + (dx > 0 ? 1 : -1);
      if (next < 0 || next >= GEO_COLS || (s & (dx > 0 ? SHUT_E : SHUT_W)) !== 0) {
        fx = dx > 0 ? c + 1 - GAP : c + GAP;
        dx = 0;
        hit = true;
      } else {
        c = next;
        fx = dx > 0 ? c : c + 1;
      }
    } else {
      const next = r + (dy > 0 ? 1 : -1);
      if (next < 0 || next >= GEO_ROWS || (s & (dy > 0 ? SHUT_S : SHUT_N)) !== 0) {
        fy = dy > 0 ? r + 1 - GAP : r + GAP;
        dy = 0;
        hit = true;
      } else {
        r = next;
        fy = dy > 0 ? r : r + 1;
      }
    }
    // 西・北へ出た時は、辺の上でなく隣の升の内に置く（次の升の番号とずれない）
    if (dx < 0 && fx >= c + 1) fx = c + 1 - 1e-9;
    if (dy < 0 && fy >= r + 1) fy = r + 1 - 1e-9;
  }
  return { x: fx / GEO_PER_X, y: fy / GEO_PER_Y, hit };
}

/* ─────────────── 障害物を伝う ─────────────── */

/** この移動の間に伝うのをやめた升（輪に気づいた・行き先に近づいた）の、本人の覚え（tx, ty は最初にやめた時の行き先） */
export interface LoopExits {
  cells: number[];
  tx: number;
  ty: number;
}

export const noLoopExits = (): LoopExits => ({ cells: [], tx: 0, ty: 0 });

/** 障害物を伝っている間の本人の覚え */
export interface Detour {
  /** 伝う手（1 右手・−1 左手） */
  hand: 1 | -1;
  /** 進む向き（0 東・1 南・2 西・3 北）と、いま立つ升・次に向かう隣の升 */
  dir: number;
  cell: number;
  next: number;
  /** 塞がれた時の、行き先までの隔たり（座標の単位の升の数） */
  hitD: number;
  /** 伝った升の数（この伝い歩きで初めて歩く升だけを数える） */
  steps: number;
  /** 行き先 */
  tx: number;
  ty: number;
  /** いまの手で伝って歩いた跡（升×4＋向き。歩いた順。FOLLOW_MAX で手を替えると新しくなる） */
  trail: number[];
  /** この伝い歩きで歩いた升 */
  known: number[];
  /** 輪に気づいた後、伝うのをやめる升（気づいていなければ −1）と、そこでやめたか */
  exit: number;
  looped: boolean;
  /** 回った輪の升のすべてで、もう伝うのをやめてみていた（その行き先へ抜ける所が輪に残っていない＝着けないと知った。engine/NoWay） */
  spent: boolean;
  /** この移動の間に伝うのをやめた升（本人の覚えそのもの。WorldAgent.loopExits） */
  left: LoopExits;
}

const BITS = [SHUT_E, SHUT_S, SHUT_W, SHUT_N];
const DC = [1, 0, -1, 0];
const DR = [0, 1, 0, -1];
/** 片手で伝う升の数の上限（升の一辺 21〜32 m なので約5 km）。超えたら手を替える */
const FOLLOW_MAX = 200;
/** 行き先がこれより遠くへ変わったら、塞がれた時の隔たりを測り直す（座標の単位。約300 m） */
export const RETARGET = 0.05;

const openFrom = (shut: Uint8Array, cell: number, dir: number): boolean => {
  const c = (cell % GEO_COLS) + DC[dir];
  const r = Math.floor(cell / GEO_COLS) + DR[dir];
  return c >= 0 && r >= 0 && c < GEO_COLS && r < GEO_ROWS && (shut[cell] & BITS[dir]) === 0;
};

const centreOf = (cell: number): Point2D => ({ x: ((cell % GEO_COLS) + 0.5) / GEO_PER_X, y: (Math.floor(cell / GEO_COLS) + 0.5) / GEO_PER_Y });

/** 伝う手の側から順に見て、出られる隣へ向きを決める */
function turn(shut: Uint8Array, d: Detour): void {
  for (const k of [d.hand, 0, -d.hand, 2]) {
    const dir = (d.dir + k + 4) % 4;
    if (!openFrom(shut, d.cell, dir)) continue;
    d.dir = dir;
    d.next = d.cell + DR[dir] * GEO_COLS + DC[dir];
    return;
  }
  d.next = d.cell;
}

/** 塞がれた：行き先 (tx, ty) へ向かう途中の (x, y) で、障害物を伝い始める。loopHand は直前に輪になった手（なければ 0）で、その逆の手で伝う。left はこの移動の間に伝うのをやめた升の覚え */
export function beginDetour(x: number, y: number, tx: number, ty: number, loopHand: 1 | 0 | -1 = 0, left: LoopExits = noLoopExits()): Detour {
  const shut = placeMapsOf(activeGeography()).shut;
  const cell = geoIndex(x, y);
  const dx = tx - x;
  const dy = ty - y;
  const h = dx > 0 ? 0 : 2;
  const v = dy > 0 ? 1 : 3;
  // 塞いでいる向き：行き先への向きの成分のうち、出られない大きい方
  const [first, second] = Math.abs(dx) >= Math.abs(dy) ? [h, v] : [v, h];
  const wall = !openFrom(shut, cell, first) ? first : second;
  // もう一方の成分の向きへ曲がる手を選ぶ（右手で伝うなら、壁を右に見て左へ曲がる）
  const other = wall === first ? second : first;
  const hand: 1 | -1 = loopHand !== 0 ? (loopHand === 1 ? -1 : 1) : (wall + 3) % 4 === other ? 1 : -1;
  const d: Detour = { hand, dir: (wall - hand + 4) % 4, cell, next: cell, hitD: Math.hypot(dx, dy), steps: 0, tx, ty, trail: [], known: [cell], exit: -1, looped: false, spent: false, left };
  // 曲がった先から見て、壁の側（伝う手の側）は塞がっている
  turn(shut, d);
  d.trail.push(d.cell * 4 + d.dir);
  return d;
}

/** 歩いた跡に、いまの升と向きを足す。同じ升を同じ向きに歩いた覚えがあれば輪で、輪の中でまだやめていない升のうち行き先にいちばん近い升を、伝うのをやめる所に決める（残っていなければ決めない） */
function noticeLoop(d: Detour): void {
  const step = d.cell * 4 + d.dir;
  const from = d.trail.indexOf(step);
  if (from < 0) {
    d.trail.push(step);
    return;
  }
  let best = Infinity;
  d.exit = -1;
  for (let i = from; i < d.trail.length; i++) {
    const cell = Math.floor(d.trail[i] / 4);
    if (d.left.cells.includes(cell)) continue;
    const c = centreOf(cell);
    const dist = Math.hypot(d.tx - c.x, d.ty - c.y);
    if (dist < best) {
      best = dist;
      d.exit = cell;
    }
  }
  d.spent = d.exit < 0;
  // やめる升へ着く前にまた輪になったら（ほかの力でそれた時）、新しい跡で決め直す
  d.trail = [step];
}

/** いまの升で伝うのをやめたことを、本人が覚える */
function rememberExit(d: Detour): void {
  if (d.left.cells.length === 0) {
    d.left.tx = d.tx;
    d.left.ty = d.ty;
  }
  d.left.cells.push(d.cell);
}

/** 行き先が決め直された時：もう着いていたか、行き先が最初にやめた時から RETARGET より遠くへ変わっていれば別の移動なので、やめた升の覚えを忘れる */
export function endMoveMemory(left: LoopExits, arrived: boolean, tx: number, ty: number): void {
  if (left.cells.length > 0 && (arrived || Math.hypot(tx - left.tx, ty - left.ty) > RETARGET)) left.cells.length = 0;
}

/** 伝っている人の、次に押す向き先。伝い終えたら null（まっすぐ歩く） */
export function followStep(d: Detour, x: number, y: number, tx: number, ty: number): Point2D | null {
  const dist = Math.hypot(tx - x, ty - y);
  if (Math.hypot(tx - d.tx, ty - d.ty) > RETARGET) {
    d.hitD = Math.max(d.hitD, dist);
  }
  d.tx = tx;
  d.ty = ty;
  const cell = geoIndex(x, y);
  if (cell !== d.cell) {
    const shut = placeMapsOf(activeGeography()).shut;
    d.cell = cell;
    // 手を替えて戻る道は、もう歩いた升なので数えない。数えると、塞がれた所へ戻った時にまた手を替え、同じ道を行き来し続ける
    if (!d.known.includes(cell)) {
      d.known.push(cell);
      d.steps++;
    }
    // 塞がれた所より升1つ分近づき、行き先の向きが升2つ分開いていれば、まっすぐ歩く（この移動の間に一度やめた升では、やめない）
    if (dist < d.hitD - 1 / GEO_PER_X && !d.left.cells.includes(cell)) {
      const k = 2 / GEO_PER_X / Math.max(dist, 1e-9);
      if (!walkTo(x, y, x + (tx - x) * Math.min(1, k), y + (ty - y) * Math.min(1, k)).hit) {
        rememberExit(d);
        return null;
      }
    }
    if (d.steps >= FOLLOW_MAX) {
      d.steps = 0;
      d.hand = d.hand === 1 ? -1 : 1;
      d.dir = (d.dir + 2) % 4;
      d.trail = [];
      d.exit = -1;
    }
    turn(shut, d);
    noticeLoop(d);
    if (cell === d.exit) {
      d.looped = true;
      rememberExit(d);
      return null;
    }
  }
  return centreOf(d.next);
}
