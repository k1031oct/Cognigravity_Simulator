/**
 * 目的の一致から生まれる共同体（性質定義 7-1〜7-3）
 *
 * 共同体はクラスタ検出で見つけるものではない。前提は、2人が近くにいて（本人がいま相手を知覚していて）考え方（W）が近いこと。
 * そのうえで目的（「不満の解消」か「求める未来」、種類の粒度）が一致したとき、共同体の芽が生まれる。
 * 三人目からは、芽の目的と一致し、構成員と考え方が近ければ加わる。
 * 芽は「誘う」ことでも生まれる・育つ：帰属を重んじる構成員（w3 が高い）は、近くの考え方の近い人を誘い、
 * 誘われた人がまだ目的を持たなければ、その目的を自分のものにする（誘いは必須ではない）。
 *
 * 類型のラベル（潮汐商業ギルドなど）は、共有目的の種類と構成員の職・富・血筋から後で読むもので、
 * 構成員の状態を書き換えない（類型バフはない）。集団の中にいる実感は、実際に近くの仲間と関わった結果として起きる：
 *  - 不満の解消を目的とする共同体では、近くの仲間と過ごすほど不満が和らぎ、余裕のある仲間が乏しい仲間に塩貨を分ける
 */

import { isSocialBeing } from '../models/SpeciesSociety';
import { MURK_FAILURE_NOISE } from './NativeProblems';
import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { getCommunityDefinition } from '../data/conflictsAndCommunities';
import type { CommunityTypeId } from '../data/conflictsAndCommunities';
import { infoDistance } from '../data/informationChannels';
import { presentForces, pushOverPull, type WForce } from './WForces';
import { nearbyAgents } from './InformationPropagation';
import { bumpFamily } from './FamilyMeter';
import { perceivesPerson, personFix } from './InterpreterSense';
import { meterScope } from './MeterScope';
import {
  noteCommunityInvite, noteCommunityJoin, noteCommunityLeave, noteJoinCandidate, noteLeaveCompare, noteLeaveReview, type LeaveBasis,
} from './CommunityMeter';
import { easeGrievance } from './Grievance';
import { reportDeed } from './Renown';

/** 共同体の目的（種類の粒度）。relieve_* は不満の解消、future_* は求める未来 */
export type PurposeKind =
  | 'relieve_hunger'
  | 'relieve_poverty'
  | 'relieve_poison'
  | 'relieve_threat'
  | 'relieve_oppression'
  | 'future_strength'
  | 'future_sea'
  | 'future_mist'
  | 'future_trade'
  | 'future_home'
  | 'future_stillness';

export const PURPOSE_LABELS: Record<PurposeKind, string> = {
  relieve_hunger: '飢えから抜け出す',
  relieve_poverty: '貧しさから抜け出す',
  relieve_poison: '濁りと霧の毒から身を守る',
  relieve_threat: '脅威から身を守る',
  relieve_oppression: '理不尽を正す',
  future_strength: '力で切り拓く未来',
  future_sea: '海を拝む未来',
  future_mist: '霧の静けさに還る未来',
  future_trade: '商いで栄える未来',
  future_home: '土地に根を張る未来',
  future_stillness: '偏りのない静かな未来',
};

export interface Community {
  id: number;
  purpose: PurposeKind;
  /** 後で読んだ類型のラベル（因果には関わらない） */
  type: CommunityTypeId;
  memberIds: number[];
  foundedTick: number;
  /** 誘いで加わった人数 */
  invited: number;
}

/** 芽を見直す間隔（人ごとに id でずらす） */
const BUD_REVIEW_TICKS = 20;
/** これだけ不満があると、目的は不満の解消になる */
const GRIEVANCE_PURPOSE = 15;
/** 誘う人の帰属（w3）の下限と、誘いに応じる考え方の近さ */
const INVITER_W3 = 0.3;
/** 構成員の上限 */
const MAX_MEMBERS = 24;
/** 近くの仲間1人あたり、見直しごとに和らぐ不満 */
const EASE_PER_COMPANION = 0.6;
/** 分け合う：余裕のある仲間の塩貨の下限と、1回に分ける額 */
const SHARE_RICH = 30;
const SHARE_AMOUNT = 2;
const LOG_INTERVAL = 300;

/** 本人の今の目的（なければ null）。不満が溜まっていれば不満の解消、そうでなければ W の突出した向きが求める未来 */
export function purposeOf(state: SimulationWorldState, a: WorldAgent): PurposeKind | null {
  if (a.grievance >= GRIEVANCE_PURPOSE || a.satiety < 30) {
    // 飢えを和らげる集まりは人間の倉庫の食料をめぐるもの（海・山の民の飢えは自分の食料源で解く）
    if (a.satiety < 35 && isSocialBeing(a)) return 'relieve_hunger';
    if (a.saltLevel >= 25 || a.etherealness >= 40) return 'relieve_poison';
    // 海の民の濁りの溜まりは、海の民にとっての毒の苦しみ（NativeProblems）
    if (a.species === 'abyssal' && a.noise >= MURK_FAILURE_NOISE) return 'relieve_poison';
    if (state.tick - a.lastThreatHitTick <= 120) return 'relieve_threat';
    if (a.wealth < 8) return 'relieve_poverty';
    return 'relieve_oppression';
  }
  const w = a.w;
  const mags = w.map((v) => Math.abs(v));
  const top = mags.indexOf(Math.max(...mags));
  if (mags[top] < 0.25) return 'future_stillness';
  if (top === 0) return w[0] > 0 ? 'future_strength' : 'future_stillness';
  if (top === 1) return w[1] > 0 ? 'future_sea' : 'future_mist';
  if (top === 2) return w[2] > 0 ? 'future_trade' : 'relieve_oppression';
  return w[3] > 0 ? 'future_home' : 'future_strength';
}

const mean = (xs: number[]): number => xs.reduce((s, v) => s + v, 0) / Math.max(1, xs.length);

/** 共有目的の種類と構成から、後でラベルを読む */
export function classifyCommunity(purpose: PurposeKind, members: WorldAgent[]): CommunityTypeId {
  const wealth = mean(members.map((a) => a.wealth));
  const heritage = mean(members.map((a) => a.heritage));
  const autonomy = mean(members.map((a) => a.humanAutonomy));
  const share = (...jobs: string[]): number => members.filter((a) => a.job !== null && jobs.includes(a.job)).length / members.length;
  switch (purpose) {
    case 'relieve_hunger':
    case 'relieve_poverty':
      return 'slum_miners';
    case 'relieve_poison':
      return heritage > 0 ? 'abyssal_coral_city' : 'mist_monastery';
    case 'relieve_threat':
    case 'future_strength':
      return 'mercenary_guard';
    case 'relieve_oppression':
      return 'temple_mediation';
    case 'future_sea':
      return 'sea_zealots';
    case 'future_mist':
      return 'mist_monastery';
    case 'future_trade':
      return wealth >= 65 ? 'noble_bloodline' : 'tidal_guild';
    case 'future_home':
      if (wealth >= 65) return 'noble_bloodline';
      if (autonomy < 0.72) return 'hybrid_nomads';
      return share('aquaculturist', 'fisher_hunter') >= 0.45 ? 'abyssal_coral_city' : 'hybrid_nomads';
    case 'future_stillness':
      return 'mirror_sterile';
  }
}


/**
 * 本人の接触の記憶（会話・記録で受け取った時に残した引力・斥力）のうち、仲間について持つものの平均。
 * 仲間の今の W は読まない（記憶に残る受け取った時の値だけ）。記憶がなければ null
 */
function rememberedForces(a: WorldAgent, members: readonly WorldAgent[]): WForce | null {
  let pull = 0;
  let push = 0;
  let wsum = 0;
  for (const c of a.contacts) {
    if (c.fromId === a.id || c.pull === undefined || c.push === undefined || !members.some((m) => m.id === c.fromId)) continue;
    const w = Math.max(0.05, c.strength);
    pull += c.pull * w;
    push += c.push * w;
    wsum += w;
  }
  return wsum > 0 ? { pull: pull / wsum, push: push / wsum } : null;
}

/** 本人がいま知覚している、既存の距離（near）の内の人（候補。全員の配列は走査しない。空間の区切りの候補を id 順に） */
function perceivedAround(state: SimulationWorldState, a: WorldAgent, pool: ReadonlySet<WorldAgent>, near: number): WorldAgent[] {
  const out: WorldAgent[] = [];
  for (const o of nearbyAgents(state, a.x, a.y, near)) {
    if (o === a || !pool.has(o) || Math.abs(o.x - a.x) > near || Math.abs(o.y - a.y) > near || Math.hypot(o.x - a.x, o.y - a.y) > near) continue;
    const seen = perceivesPerson(state, a, o);
    noteJoinCandidate(state, seen);
    if (seen) out.push(o);
  }
  return out.sort((p, q) => p.id - q.id);
}

/**
 * 毎ティック呼ぶ。人それぞれ自分の見直しの日に：
 *  - 共同体にいる人は、目的が変わって（接触の記憶・そばで知覚した仲間からの）斥力が引力を上回ったり、
 *    本人が知っている仲間の居場所（いま知覚している仲間の位置・最後に見た場所）がどれも遠く（near×4 の外）、または一人も知らなければ抜ける
 *  - いない人は、いま知覚している、近くの考え方の近い人と目的が一致すれば、その人の共同体に加わるか、二人で芽を立てる
 *  - 帰属を重んじる構成員は、いま知覚している近くの考え方の近い人を誘う
 * 構成員の現在位置の平均・知覚していない人の位置は使わない。共同体の台帳（state.communities）は世界の側の記録のまま
 */
export function processCommunities(state: SimulationWorldState, humans: WorldAgent[]): void {
  const phase = state.tick % BUD_REVIEW_TICKS;
  const byId = new Map(state.agents.map((a) => [a.id, a]));
  const pool = new Set(humans);
  const near = infoDistance(state.scale, 'deedSee') * 0.6;
  const communityOf = new Map<number, Community>();
  for (const c of state.communities) for (const id of c.memberIds) communityOf.set(id, c);
  const membersOf = (c: Community): WorldAgent[] => c.memberIds.map((id) => byId.get(id)).filter((x): x is WorldAgent => x !== undefined && isSocialBeing(x));
  const perceivedNear = (a: WorldAgent, ms: readonly WorldAgent[]): WorldAgent[] =>
    ms.filter((m) => m !== a && Math.hypot(m.x - a.x, m.y - a.y) <= near && perceivesPerson(state, a, m));

  for (const a of humans) {
    if (a.id % BUD_REVIEW_TICKS !== phase) continue;
    const mine = communityOf.get(a.id);
    const purpose = purposeOf(state, a);
    if (mine) {
      const ms = membersOf(mine);
      // 目的が変わり、実際に接した仲間の記憶（なければ、そばでいま知覚している仲間）からの斥力が引力を上回れば離れる（集団平均 W・仲間の今の W は使わない）
      const remembered = rememberedForces(a, ms);
      const f = remembered ?? presentForces(a, perceivedNear(a, ms));
      const drifted = purpose !== mine.purpose && f !== null && f.push > f.pull;
      // 仲間の居場所は本人が知っている分だけ：いま知覚している位置か、最後に見た場所
      let nPerceived = 0;
      let nHeld = 0;
      let nUnknown = 0;
      let nearestKnown = Infinity;
      for (const m of ms) {
        if (m === a) continue;
        const fix = personFix(state, a, m.id, m);
        if (!fix) {
          nUnknown++;
          continue;
        }
        if (fix.how === 'perceived') nPerceived++;
        else nHeld++;
        nearestKnown = Math.min(nearestKnown, Math.hypot(fix.x - a.x, fix.y - a.y));
      }
      noteLeaveReview(state, nPerceived, nHeld, nUnknown);
      const lost = nearestKnown > near * 4;
      if (meterScope.compare) {
        // 比較のためだけ：旧の判定（構成員の現在位置の平均）。判断には使わない
        const cx = mean(ms.map((m) => m.x));
        const cy = mean(ms.map((m) => m.y));
        noteLeaveCompare(state, drifted || Math.hypot(a.x - cx, a.y - cy) > near * 4, drifted || lost);
      }
      if (drifted || lost) {
        const basis: LeaveBasis = drifted
          ? remembered
            ? '目的が変わり斥力が上回った（接触の記憶）'
            : '目的が変わり斥力が上回った（そばで知覚した仲間）'
          : nPerceived + nHeld === 0
            ? '仲間の居場所を一人も知らない（知覚も最後に見た場所もない）'
            : '知っている仲間の居場所がすべて遠い（知覚・最後に見た場所）';
        noteCommunityLeave(state, basis);
        mine.memberIds = mine.memberIds.filter((id) => id !== a.id);
        communityOf.delete(a.id);
        continue;
      }
      liveTogether(state, a, mine, ms, near);
      if (a.w[2] >= INVITER_W3 && ms.length < MAX_MEMBERS) invite(state, a, mine, perceivedAround(state, a, pool, near), communityOf);
      continue;
    }
    if (!purpose) continue;
    for (const o of perceivedAround(state, a, pool, near)) {
      if (pushOverPull(a.w, o.w)) continue;
      const theirs = communityOf.get(o.id);
      if (theirs) {
        if (theirs.purpose !== purpose || theirs.memberIds.length >= MAX_MEMBERS) continue;
        const tm = membersOf(theirs);
        const tf = rememberedForces(a, tm) ?? presentForces(a, perceivedNear(a, tm));
        if (tf && tf.push > tf.pull) continue;
        theirs.memberIds.push(a.id);
        communityOf.set(a.id, theirs);
        noteCommunityJoin(state, a, o, false);
        break;
      }
      if (purposeOf(state, o) !== purpose) continue;
      const bud: Community = { id: state.nextSocialId++, purpose, type: classifyCommunity(purpose, [a, o]), memberIds: [a.id, o.id], foundedTick: state.tick, invited: 0 };
      state.communities.push(bud);
      communityOf.set(a.id, bud);
      communityOf.set(o.id, bud);
      noteCommunityJoin(state, a, o, true);
      break;
    }
  }

  // 芽が残っている間に、後からラベルを読み直す（2人を切った芽は消える）
  const before = new Set(state.communities.map((c) => c.type));
  state.communities = state.communities.filter((c) => {
    const ms = membersOf(c);
    c.memberIds = ms.map((m) => m.id).sort((x, y) => x - y);
    if (ms.length < 2) return false;
    if (state.tick % BUD_REVIEW_TICKS === 0) c.type = classifyCommunity(c.purpose, ms);
    return true;
  });
  logNewKind(state, before);
}

/** 実際に近くの仲間と過ごした結果として、不満が和らぎ、乏しい仲間に塩貨が分けられる */
function liveTogether(state: SimulationWorldState, a: WorldAgent, c: Community, ms: WorldAgent[], near: number): void {
  const companions = ms.filter((m) => m !== a && Math.hypot(m.x - a.x, m.y - a.y) <= near);
  if (companions.length === 0) return;
  if (c.purpose.startsWith('relieve_')) easeGrievance(a, EASE_PER_COMPANION * Math.min(4, companions.length));
  if ((c.purpose === 'relieve_hunger' || c.purpose === 'relieve_poverty') && a.wealth >= SHARE_RICH) {
    const poorest = companions.reduce((p, m) => (m.wealth < p.wealth ? m : p));
    if (poorest.wealth < 8) {
      a.wealth -= SHARE_AMOUNT;
      poorest.wealth += SHARE_AMOUNT;
      if (state.tick % 40 === 0) reportDeed(state, a, 'rescue', 1, `#${a.id}が仲間の#${poorest.id}に塩貨を分けた`, { alsoAbout: [{ kind: 'person', id: poorest.id }] });
    }
  }
}

/** 誘う：いま知覚している近くの考え方の近い人を誘う。目的を持たない人は誘われた目的を自分のものにし、目的が同じ人もそのまま加わる */
function invite(state: SimulationWorldState, a: WorldAgent, c: Community, perceived: readonly WorldAgent[], communityOf: Map<number, Community>): void {
  for (const o of perceived) {
    // 誘われる側から見た引力。斥力が上回れば応じない
    if (communityOf.has(o.id) || pushOverPull(o.w, a.w)) continue;
    // 誘われる側が誘う人をいま知覚していなければ、誘いは届かない（誘う人の知覚だけで相手を構成員にしない。2026-12-20 社会・組織の塊）
    if (!perceivesPerson(state, o, a)) {
      bumpFamily(state, '社会組織:誘い:届かなかった（誘われる側が誘う人を知覚していない）');
      continue;
    }
    bumpFamily(state, '社会組織:誘い:応じた（誘われる側が誘う人を知覚し、自分の目的・引力で）');
    const theirs = purposeOf(state, o);
    if (theirs !== null && theirs !== c.purpose && theirs !== 'future_stillness') continue;
    c.memberIds.push(o.id);
    c.invited++;
    communityOf.set(o.id, c);
    noteCommunityInvite(state, a, o);
    return;
  }
}

function logNewKind(state: SimulationWorldState, before: Set<CommunityTypeId>): void {
  if (state.tick - state.lastCommunityLogTick < LOG_INTERVAL) return;
  const fresh = state.communities.find((c) => !before.has(c.type) && c.memberIds.length >= 3);
  if (!fresh) return;
  state.lastCommunityLogTick = state.tick;
  appendWorldLog(
    state,
    `🏘️【共同体の芽】「${PURPOSE_LABELS[fresh.purpose]}」を目的に${fresh.memberIds.length}人が寄り合い、人々はそれを『${getCommunityDefinition(fresh.type).label}』と呼び始めました。`,
    'text-teal-200'
  );
}

/** 後方互換：構成員の W の中心から目的を読まずにラベルを読む（観測用） */
export function labelOf(purpose: PurposeKind, members: WorldAgent[]): string {
  return getCommunityDefinition(classifyCommunity(purpose, members)).label;
}

