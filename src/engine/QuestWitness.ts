/**
 * 依頼（討伐）の発出・引き受け・達成を、依頼した人・受けた人の知覚から決める（2026-12-20 社会・組織の塊）。
 *
 * - 発出：脅威を実際に知覚している大人（既存の脅威の知覚 ThreatPerception.threatSense：目・耳・霧・遮蔽）のうち、いちばん近い人が頼む。
 *   同じ脅威の依頼がすでにあるかは、その人が知っている依頼（自分が出した・受けた・掲示板の前にいる・依頼主が見えて声の届く内）だけで見る
 * - 引き受け：掲示板の依頼を知るのは、いま掲示板の前（声の届く距離 deedSee の内）にいる人。口伝えは、依頼主を知覚していて声の届く内の人
 * - 達成：引き受け手が、狙いの脅威が退くのを知覚したか、姿が消える直前（依頼の見回りが脅威を最後に見た tick）まで知覚していたか。
 *   世界が脅威の生死・退きを見て達成や失敗を決めることはしない（誰も知らない結末は、依頼の期限まで務めが続く）
 * 新しい閾値・確率・全体共有の値は置いていない（使う距離は既存の deedSee と、既存の視界・脅威の知覚の定義だけ）。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Quest } from '../models/SocietyTypes';
import type { Threat } from './ThreatSystem';
import { infoDistance } from '../data/informationChannels';
import { nearbyAgents } from './InformationPropagation';
import { threatSense, threatSightSearch } from './ThreatPerception';
import { perceivesPerson } from './InterpreterSense';
import { bumpFamily } from './FamilyMeter';

export const SQ = '社会組織:';
const bump = (state: SimulationWorldState, k: string, n = 1): void => bumpFamily(state, SQ + k, n);
export { bump as bumpSocialOrg };

/** a がいま脅威 th を知覚しているか（既存の脅威の知覚の定義） */
export function perceivesThreat(state: SimulationWorldState, a: WorldAgent, th: Threat): boolean {
  return threatSense(state, a, th, Math.hypot(a.x - th.x, a.y - th.y)).by !== null;
}

/**
 * 脅威 th を実際に知覚している候補（ok を満たす人）のうち、いちばん近い人（同じ近さなら id の小さい人）。
 * 候補の絞り込みは既存の空間の区切り（nearbyAgents）で、全員の配列は走査しない
 */
export function threatWitness(state: SimulationWorldState, th: Threat, ok: (a: WorldAgent) => boolean): WorldAgent | undefined {
  const search = threatSightSearch(state);
  const see = infoDistance(state.scale, 'threatSee');
  let best: WorldAgent | undefined;
  let bestD = Infinity;
  let hidden = 0;
  for (const a of nearbyAgents(state, th.x, th.y, search)) {
    if (!ok(a)) continue;
    const d = Math.hypot(a.x - th.x, a.y - th.y);
    if (d > search) continue;
    if (threatSense(state, a, th, d).by === null) {
      if (d < see) hidden++;
      continue;
    }
    if (d < bestD || (d === bestD && best && a.id < best.id)) {
      bestD = d;
      best = a;
    }
  }
  if (hidden > 0) bump(state, '討伐発出:距離は threatSee の内だが知覚していない人（延べ。基準では目撃者になり得た）', hidden);
  return best;
}

export type QuestKnow = 'own' | 'board' | 'poster' | null;

/** 依頼 q の依頼主（本人の依頼なら本人、組織の依頼なら出した長） */
export const questPoster = (q: Quest, byId: Map<number, WorldAgent>): WorldAgent | undefined =>
  q.payer.kind === 'person' ? byId.get(q.payer.agentId) : byId.get(q.payer.leaderId);

/**
 * a が依頼 q を知っているか、どうやって：自分が出した・受けた（own）／いま掲示板の前にいる（board：掲示板から声の届く距離 deedSee の内）／
 * 依頼主をいま知覚していて声の届く内（poster：口伝え。基準の hear と同じ距離）。どれでもなければ null
 */
export function knowsQuest(state: SimulationWorldState, a: WorldAgent, q: Quest, byId: Map<number, WorldAgent>): QuestKnow {
  const poster = questPoster(q, byId);
  if (poster === a || q.takerIds.includes(a.id)) return 'own';
  const hear = infoDistance(state.scale, 'deedSee');
  if (q.boardId !== null) {
    const b = state.noticeBoards.find((x) => x.id === q.boardId);
    if (b && Math.hypot(b.x - a.x, b.y - a.y) <= hear) return 'board';
  }
  if (poster && Math.hypot(poster.x - a.x, poster.y - a.y) <= hear && perceivesPerson(state, a, poster)) return 'poster';
  return null;
}

/**
 * 討伐の依頼の見回り（毎ティック、引き受け手がいる間）：狙いの脅威が世界にいれば、それを最後に見た tick を記し、
 * いま知覚している引き受け手の「最後に知覚した tick」を記す
 */
export function noteHuntSight(state: SimulationWorldState, q: Quest, takers: readonly WorldAgent[], th: Threat): void {
  q.targetLastTick = state.tick;
  for (const a of takers) {
    if (!perceivesThreat(state, a, th)) continue;
    (q.sawTarget ??= {})[a.id] = state.tick;
  }
}

/**
 * 結末を知った引き受け手：脅威が退いていて、いま知覚している人／脅威の姿が消えていて、消える直前まで知覚していた人。
 * 脅威がまだ退いていなければ空（結末はまだない）
 */
export function huntWitnesses(state: SimulationWorldState, q: Quest, takers: readonly WorldAgent[], th: Threat | undefined): WorldAgent[] {
  if (th && !th.retreating) return [];
  if (th) return takers.filter((a) => perceivesThreat(state, a, th));
  const last = q.targetLastTick;
  if (last === undefined) return [];
  return takers.filter((a) => q.sawTarget?.[a.id] === last);
}
