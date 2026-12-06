/**
 * 創発する10種の共同体パターン（v3_5.md 5.2）
 *
 * COMMUNITY_REVIEW_INTERVAL ごとに、思考偏差の近い（S ≥ 0.65）4人以上の集まりを貪欲法で切り出し、
 * 平均 W と構成（富・濁り・血筋・自律度・職業）から10類型のどれかに判定する。
 * 構成員には類型ごとの拠点バフが MacroTick ごとに掛かる。
 */

import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import {
  COMMUNITY_MIN_AFFINITY,
  COMMUNITY_MIN_MEMBERS,
  COMMUNITY_REVIEW_INTERVAL,
  getCommunityDefinition,
} from '../data/conflictsAndCommunities';
import type { CommunityTypeId } from '../data/conflictsAndCommunities';
import type { BranchId } from '../models/types';
import { calcAffinity, clamp } from '../utils/math';

const mean = (xs: number[]): number => xs.reduce((s, v) => s + v, 0) / Math.max(1, xs.length);

/**
 * 時代の分岐が後押しする共同体（ロアとの整合）。
 * 例：大潮律の理想郷の時代には『大潮律・鏡面無菌区画』、無名巡礼の時代には山麓の『無言の霧隠れ修道院』が生まれる。
 * 富・武装・貧困による類型はこれより優先する。
 */
const ERA_COMMUNITY: Partial<Record<BranchId, CommunityTypeId>> = {
  silent_merchant: 'tidal_guild',
  nomad_bridge: 'hybrid_nomads',
  spiral_admiral: 'mercenary_guard',
  salt_theocracy: 'sea_zealots',
  nameless_hermit: 'mist_monastery',
  silent_saint: 'temple_mediation',
  immortal_swordsman: 'mercenary_guard',
  utopia_architect: 'mirror_sterile',
  bloodline_tyrant: 'noble_bloodline',
  shell_people: 'abyssal_coral_city',
  wind_people: 'mist_monastery',
};

/** 平均 W と構成（と時代の分岐）から共同体の類型を判定する */
export function classifyCommunity(
  members: WorldAgent[],
  activeBranches: ReadonlySet<BranchId> = new Set()
): CommunityTypeId {
  const m = [0, 1, 2, 3].map((i) => mean(members.map((a) => a.w[i])));
  const norm = Math.hypot(m[0], m[1], m[2], m[3]);
  const wealth = mean(members.map((a) => a.wealth));
  const noise = mean(members.map((a) => a.noise));
  const heritage = mean(members.map((a) => a.heritage));
  const autonomy = mean(members.map((a) => a.humanAutonomy));
  const share = (...jobs: string[]): number =>
    members.filter((a) => a.job !== null && jobs.includes(a.job)).length / members.length;

  if (norm < 0.18 && noise < 20) return 'mirror_sterile';
  if (wealth >= 80) return 'noble_bloodline';
  if (share('mercenary', 'weaponsmith') >= 0.35 || m[0] > 0.55) return 'mercenary_guard';
  if (wealth < 15 && noise >= 45) return 'slum_miners';
  // いちばん新しい時代の分岐だけが後押しする（activeBranchIds は発火順に並ぶ）。
  // 後押しのない時代では、前の時代の共同体を引きずらず W と構成で判定する
  const latest = [...activeBranches].pop();
  const eraType = latest ? ERA_COMMUNITY[latest] : undefined;
  if (eraType) return eraType;
  if (heritage > 0.35) return 'abyssal_coral_city';
  if (autonomy < 0.72) return 'hybrid_nomads';
  if (m[1] > 0.45) return 'sea_zealots';
  if (m[1] < -0.4) return 'mist_monastery';
  if (m[2] > 0.4 || share('merchant', 'miner', 'banker', 'minter') >= 0.4) return 'tidal_guild';
  return 'temple_mediation';
}

/** 思考偏差の近い4人以上の集まりを貪欲法で切り出し、類型を判定する */
export function detectCommunities(state: SimulationWorldState, humans: WorldAgent[]): void {
  const unassigned = new Set(humans);
  const found: SimulationWorldState['communities'] = [];
  for (const seed of humans) {
    if (!unassigned.has(seed)) continue;
    const members = [...unassigned].filter(
      (a) => a === seed || calcAffinity(seed.w, a.w) >= COMMUNITY_MIN_AFFINITY
    );
    if (members.length < COMMUNITY_MIN_MEMBERS) continue;
    for (const a of members) unassigned.delete(a);
    found.push({ type: classifyCommunity(members, state.activeBranchIds), memberIds: members.map((a) => a.id) });
  }

  const before = new Set(state.communities.map((c) => c.type));
  state.communities = found;
  const fresh = found.filter((c) => !before.has(c.type));
  if (fresh.length > 0 && state.tick - state.lastCommunityLogTick >= COMMUNITY_REVIEW_INTERVAL * 3) {
    state.lastCommunityLogTick = state.tick;
    const c = fresh[0];
    const def = getCommunityDefinition(c.type);
    appendWorldLog(
      state,
      `🏘️【共同体の創発】${c.memberIds.length}人が『${def.label}』を結成しました（${def.buffLabel}）。`,
      'text-teal-200'
    );
  }
}

/** 共同体の構成員に拠点バフを掛ける（MacroTick ごと） */
export function applyCommunityBuffs(state: SimulationWorldState): void {
  if (state.communities.length === 0) return;
  const byId = new Map(state.agents.map((a) => [a.id, a]));
  for (const c of state.communities) {
    for (const id of c.memberIds) {
      const a = byId.get(id);
      if (!a) continue;
      applyBuff(c.type, a);
    }
  }
}

function applyBuff(type: CommunityTypeId, a: WorldAgent): void {
  switch (type) {
    case 'tidal_guild':
      a.wealth += 0.4;
      break;
    case 'temple_mediation':
      a.noise = Math.max(0, a.noise - 1);
      a.rebellion = Math.max(0, a.rebellion - 0.5);
      break;
    case 'sea_zealots':
      a.w[1] = clamp(a.w[1] + 0.002, -1, 1);
      a.saltLevel = Math.min(100, a.saltLevel + 0.2);
      break;
    case 'mist_monastery':
      a.noise = Math.max(0, a.noise - 2);
      break;
    case 'mercenary_guard':
      a.rebellion = Math.max(0, a.rebellion - 1);
      a.energy = Math.min(100, a.energy + 0.3);
      break;
    case 'slum_miners':
      a.wealth += 0.2;
      a.rebellion += 0.3;
      break;
    case 'abyssal_coral_city':
      a.saltLevel = Math.max(0, a.saltLevel - 0.5);
      break;
    case 'hybrid_nomads':
      a.energy = Math.min(100, a.energy + 0.5);
      break;
    case 'noble_bloodline':
      a.wealth += 0.3;
      break;
    case 'mirror_sterile':
      a.noise = Math.max(0, a.noise - 3);
      for (let i = 0; i < 4; i++) a.w[i] *= 0.995;
      break;
  }
}
