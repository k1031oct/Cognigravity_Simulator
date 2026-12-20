/**
 * 見回り（傭兵・衛兵の昼の行き先）。第1段階の追加修正（2026-12-20 その7）。
 *
 * 以前は「集まり場（gatherPlace：住む生きた領域の中心、なければ近くの領域の中心か住まいの重心）の x に
 * sin(tick×0.02+id)×400m を足した点」という式で、行き先・順序・範囲が一律に決まっていた（HumanBehavior の patrol）。
 * 今は、見回る本人の見えたものの記憶（AgentSpatial.seen。Sight の見回しで入る）にある、人の住む・集まる場所
 * （集落・市・施設・住まい・人の集まり）のうち、自分の受け持ち（住まいから通える距離 Venues.VISIT_M。既存の値）にあるものから、
 * 本人がいちばん長く確かめていない所へ向かう。確かめた時は、本人が見た時（記憶の tick）か、本人がそこへ着いた時（patrolled）の新しいほう。
 * 同じなら今の位置から近い方、それも同じなら鍵の小さい方。覚えている受け持ちの場所がなければ住まいへ戻り、そこで見回して覚える。
 * 行き先の位置は本人の記憶の位置そのもので、その場所の今の状態（今もあるか・今どこか）は読まない。
 * 脅威に向かう・逃げるのは、これまでどおり ThreatReaction（見えている脅威と記憶に残る脅威の場所）が先に決める。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { SeenKind, SeenThing } from '../models/SightTypes';
import { metersToNorm } from '../data/worldScale';
import { remembers } from './space/Sight';
import { isAt, VISIT_M } from './Venues';
import { bumpFamily } from './FamilyMeter';

/** 見回る場所の種類：人の住む・集まる所（人そのもの・道・洞窟・遺構は見回りの行き先にしない） */
const PATROL_KINDS: ReadonlySet<SeenKind> = new Set<SeenKind>(['settlement', 'market', 'facility', 'home', 'crowd']);

export interface PatrolAim {
  x: number;
  y: number;
  /** 本人が覚えている場所（なければ住まい） */
  thing: SeenThing | null;
}

/** 本人がその場所を最後に確かめた時：見た時と着いた時の新しいほう */
const checkedAt = (a: WorldAgent, t: SeenThing): number => Math.max(t.tick, a.spatial.patrolled.get(t.key) ?? -Infinity);

/** 受け持ち（住まいから通える距離）にある、本人が覚えている人の住む・集まる場所か */
function inCharge(state: SimulationWorldState, a: WorldAgent, t: SeenThing, r: number): boolean {
  return PATROL_KINDS.has(t.kind) && remembers(state, t) && Math.hypot(t.x - a.homeX, t.y - a.homeY) <= r;
}

/** 次に見回る所：受け持ちの覚えている場所のうち、いちばん長く確かめていない所。なければ住まい */
export function patrolAim(state: SimulationWorldState, a: WorldAgent): PatrolAim {
  const r = metersToNorm(state.scale, VISIT_M);
  let best: SeenThing | null = null;
  let bc = Infinity;
  let bd = Infinity;
  for (const t of a.spatial.seen.values()) {
    if (!inCharge(state, a, t, r)) continue;
    const c = checkedAt(a, t);
    const d = Math.hypot(t.x - a.x, t.y - a.y);
    if (c > bc || (c === bc && (d > bd || (d === bd && best && t.key > best.key)))) continue;
    best = t;
    bc = c;
    bd = d;
  }
  return best ? { x: best.x, y: best.y, thing: best } : { x: a.homeX, y: a.homeY, thing: null };
}

/** 着いたら、その場所を確かめた時として本人が覚える（忘れた場所の覚えは捨てる）。着いたかを返す */
export function patrolArrive(state: SimulationWorldState, a: WorldAgent, aim: PatrolAim): boolean {
  if (!aim.thing || !isAt(state, a, aim)) return false;
  const own = a.spatial.patrolled;
  for (const k of own.keys()) if (!remembers(state, a.spatial.seen.get(k))) own.delete(k);
  own.set(aim.thing.key, state.tick);
  return true;
}

const P = '見回り:';

/**
 * 測定のみ（判断へは戻さない）。行き先を決めた延べ Tick（場所の種類ごと）・着いて確かめた件数・監査。
 * 行き先の今の実物は、Sight の見る対象の一覧（scene）を鍵で引いて比べる（測定のみ。集まりは一覧にないので比べない）
 */
export function notePatrol(state: SimulationWorldState, a: WorldAgent, aim: PatrolAim, arrived: boolean): void {
  const w = aim.thing ? '本人が覚えている場所' : '住まい（受け持ちに覚えている場所なし）';
  bumpFamily(state, `${P}行き先を決めた:${w}（延べTick）`);
  if (!aim.thing) return;
  const t = aim.thing;
  bumpFamily(state, `${P}行き先の種類（本人の覚え）:${t.kind}（延べTick）`);
  bumpFamily(state, `${P}行き先を決めた理由:${(a.spatial.patrolled.get(t.key) ?? -Infinity) > t.tick ? '着いて確かめてからいちばん長い' : '見てからいちばん長い'}（延べTick）`);
  if (arrived) bumpFamily(state, `${P}着いて確かめた（件）`);
  const r = metersToNorm(state.scale, VISIT_M);
  if (!remembers(state, a.spatial.seen.get(t.key))) bumpFamily(state, `${P}監査:覚えていない場所を行き先にした`);
  if (Math.hypot(t.x - a.homeX, t.y - a.homeY) > r) bumpFamily(state, `${P}監査:受け持ち（住まいから通える距離）の外を行き先にした`);
  if (aim.x !== t.x || aim.y !== t.y) bumpFamily(state, `${P}監査:行き先が本人の記憶の位置と違う`);
  if (t.kind === 'crowd') {
    bumpFamily(state, `${P}（測定のみ）行き先の今の実物:集まり（比べない）（延べTick）`);
    return;
  }
  const now = state.space.sight.scene.find((s) => s.key === t.key);
  const how = !now ? '今は一覧に無い' : now.x !== t.x || now.y !== t.y ? '位置が記憶と違う' : t.wrong ? '見誤った種類のまま' : '記憶どおり';
  bumpFamily(state, `${P}（測定のみ）行き先の今の実物:${how}（延べTick）`);
}
