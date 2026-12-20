/**
 * 道を教わる・危ない所を聞く（2026-12-20 脅威・空間の塊。棚卸し 025bb89 の A-脅威・空間 6・21 の learnWay）
 *
 * - 尋ねる相手：教わる本人がいま知覚している人（既存の人の視界 InterpreterSense.perceivesPerson。霧・遮蔽で見えなければ尋ねられない）のうち、
 *   教わる距離（TEACH_M）の内でいちばん近い人。相手が何升を知っているか（相手の内側）を見て選ぶことはしない
 * - 尋ねられた人は、自分が歩いて知っている升と、近ごろ（HAZARD_MEMORY の内）自分が迷った升を話す。聞き手は言葉の通じ方だけ受け取る（以前と同じ）
 * - 聞いた升の数が、自分の知る升の数＋TEACH_MORE に足りなければ、教わるほどの道ではなかった（対策は成り立たない）。聞いた迷った所は覚える
 * - 危ない升：本人が迷った・見えなかった覚えのある升か、別々の HAZARD_WITNESSES 人以上から HAZARD_MEMORY の内に聞いた升。
 *   以前の「住まいの近隣・地域の全員の迷った記憶を世界が数え上げて配る」（SocialPackets の hazardsByHome）は道の選び方に使わない
 * 新しい閾値・確率・全体共有の値は置いていない（TEACH_M・TEACH_MORE・HAZARD_WITNESSES・HAZARD_MEMORY は既存の値）。
 */
import type { SimulationWorldState } from '../../models/WorldState';
import type { WorldAgent } from '../../models/WorldAgent';
import { metersToNorm } from '../../data/worldScale';
import { speaksNoWords, understanding } from '../../models/LanguageTypes';
import { bumpUpbringing } from '../Upbringing';
import { langOf } from '../../models/WorldAgent';
import { GROW_TEACH, growIntellect } from '../LearningVectors';
import { nearbyAgents } from '../InformationPropagation';
import { perceivesPerson } from '../InterpreterSense';
import { bumpThreatSpace } from '../ThreatSpaceMeter';
import { HAZARD_MEMORY, HAZARD_WITNESSES } from './SocialPackets';

/** 尋ねる相手：いま知覚している、教わる距離の内でいちばん近い人（同じ近さなら id の小さい人） */
function askable(state: SimulationWorldState, a: WorldAgent, teachM: number): WorldAgent | null {
  const r = metersToNorm(state.scale, teachM);
  let best: WorldAgent | null = null;
  let bd = Infinity;
  let unseen = false;
  for (const o of nearbyAgents(state, a.x, a.y, r)) {
    if (o === a) continue;
    const d = Math.hypot(o.x - a.x, o.y - a.y);
    if (d > r) continue;
    if (!perceivesPerson(state, a, o)) {
      unseen = true;
      continue;
    }
    if (d < bd || (d === bd && best && o.id < best.id)) {
      best = o;
      bd = d;
    }
  }
  if (!best && unseen) bumpThreatSpace(state, '道を教わる:尋ねられなかった（教わる距離の内に人がいたが知覚していない）');
  return best;
}

/** 話し手が近ごろ迷った升を、聞き手が覚える */
function hearHazards(state: SimulationWorldState, a: WorldAgent, teller: WorldAgent): number {
  let n = 0;
  for (const m of teller.spatial.memories) {
    if (m.kind !== 'astray' || state.tick - m.tick > HAZARD_MEMORY) continue;
    let from = a.spatial.heardHazards.get(m.cell);
    if (!from) {
      from = new Map();
      a.spatial.heardHazards.set(m.cell, from);
    }
    from.set(teller.id, state.tick);
    n++;
  }
  // 古くなった聞き覚えは薄れる（HAZARD_MEMORY を過ぎたもの）
  for (const [cell, from] of a.spatial.heardHazards) {
    for (const [id, t] of from) if (state.tick - t > HAZARD_MEMORY) from.delete(id);
    if (from.size === 0) a.spatial.heardHazards.delete(cell);
  }
  return n;
}

/** ふだんの会話で、話し手が近ごろ迷った升を聞き手が覚える（InformationPropagation.utter から。2026-12-20 その11）。聞いた件数 */
export function tellHazards(state: SimulationWorldState, listener: WorldAgent, speaker: WorldAgent): number {
  return hearHazards(state, listener, speaker);
}

/** 対策「道を教わる」。教わるほどの道があれば true */
export function askTheWay(state: SimulationWorldState, a: WorldAgent, teachM: number, teachMore: number): boolean {
  const guide = askable(state, a, teachM);
  if (!guide) return false;
  // 2026-12-20 判断2：尋ねた相手が習熟のある言葉を1つも持たない未定着の子なら、言葉で道を教えない
  if (speaksNoWords(guide)) {
    bumpUpbringing(state, '発話:習熟のある言葉がない未定着の子が道を尋ねられた（話さなかった）');
    return false;
  }
  const heard = hearHazards(state, a, guide);
  if (heard > 0) bumpThreatSpace(state, '危ない升:話して伝わった（迷った所を聞いた件数）', heard);
  // 聞いた升の数が足りなければ、教わるほどの道ではない（話し手が話した数を聞き手が自分の覚えと比べる）
  if (guide.spatial.known.size < a.spatial.known.size + teachMore) {
    bumpThreatSpace(state, '道を教わる:尋ねたが教わるほどの道ではなかった');
    return false;
  }
  const clear = understanding(a, langOf(guide));
  for (const [cell, n] of guide.spatial.known) {
    const got = Math.floor(n * clear);
    if (got > (a.spatial.known.get(cell) ?? 0)) a.spatial.known.set(cell, got);
  }
  growIntellect(guide, GROW_TEACH);
  state.space.stats.waysTaught++;
  bumpThreatSpace(state, '道を教わる:知覚している人に尋ねて教わった');
  return true;
}

/** 人から聞いた危ない升か（別々の HAZARD_WITNESSES 人以上から、HAZARD_MEMORY の内に聞いた） */
export function heardDanger(state: SimulationWorldState, a: WorldAgent, cell: number): boolean {
  const from = a.spatial.heardHazards.get(cell);
  if (!from || from.size < HAZARD_WITNESSES) return false;
  let n = 0;
  for (const t of from.values()) if (state.tick - t <= HAZARD_MEMORY) n++;
  return n >= HAZARD_WITNESSES;
}
