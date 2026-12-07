/**
 * 創発する10種の共同体パターン（v3_5.md 5.2）
 *
 * COMMUNITY_REVIEW_INTERVAL ごとに、空間距離（r ≤ COMMUNITY_MAX_RADIUS）と思考偏差の近さ（S ≥ 0.65）を
 * 同時に満たす4〜14人の地区・職能クラスタを貪欲法で複数切り出し、各クラスタの平均 W と構成
 * （富・濁り・場所・血筋・自律度・職業）および時代の分岐から10類型のどれかに判定する。
 * これにより1つの都市内に複数の異なる共同体（商業ギルドと下層スラム、貴族領と傭兵団など）が並立しうる。
 */

import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import {
  COMMUNITY_MAX_MEMBERS,
  COMMUNITY_MAX_RADIUS,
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
 * 時代の分岐が主流派クラスタを後押しする共同体（ロアとの整合）。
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

/** 平均 W・地区座標・職能構成・資産（と主流クラスタへの時代分岐後押し）から共同体の類型を判定する */
export function classifyCommunity(
  members: WorldAgent[],
  activeBranches: ReadonlySet<BranchId> = new Set(),
  isPrimaryCluster = true
): CommunityTypeId {
  const m = [0, 1, 2, 3].map((i) => mean(members.map((a) => a.w[i])));
  const norm = Math.hypot(m[0], m[1], m[2], m[3]);
  const wealth = mean(members.map((a) => a.wealth));
  const noise = mean(members.map((a) => a.noise));
  const avgY = mean(members.map((a) => a.y));
  const avgSalt = mean(members.map((a) => a.saltLevel));
  const heritage = mean(members.map((a) => a.heritage));
  const autonomy = mean(members.map((a) => a.humanAutonomy));
  const share = (...jobs: string[]): number =>
    members.filter((a) => a.job !== null && jobs.includes(a.job)).length / members.length;

  // 1. 際立った階層・精神状態による類型（全クラスタ共通）
  if (norm < 0.18 && noise < 20) return 'mirror_sterile';
  if (wealth >= 65) return 'noble_bloodline';
  if (
    wealth < 15 &&
    (noise >= 26 || (avgY > 0.55 && share('miner', 'fisher_hunter') >= 0.35))
  ) {
    return 'slum_miners';
  }
  if (share('mercenary', 'weaponsmith') >= 0.3 || m[0] > 0.55) return 'mercenary_guard';

  // 2. 主流クラスタ（第1集団）は直近の時代分岐の色を優先的に映す
  const latest = [...activeBranches].pop();
  const eraType = latest ? ERA_COMMUNITY[latest] : undefined;
  if (isPrimaryCluster && eraType) return eraType;

  // 3. 第2クラスタ以降（または時代後押しのない期）は地区・職能・血筋・偏差から多様な共同体を結成する
  if (avgSalt >= 14 || m[1] > 0.38) return 'sea_zealots';
  if (m[1] < -0.22 || (avgY < 0.41 && share('bell_warden', 'farmer', 'herder', 'apothecary') >= 0.45)) {
    return 'mist_monastery';
  }
  if (heritage > 0.26 || (avgY > 0.58 && share('aquaculturist', 'fisher_hunter') >= 0.45)) {
    return 'abyssal_coral_city';
  }
  if (autonomy < 0.72) return 'hybrid_nomads';
  if (m[2] > 0.25 || share('merchant', 'miner', 'banker', 'minter', 'artisan', 'food_preserver') >= 0.35) {
    return 'tidal_guild';
  }
  return eraType ?? 'temple_mediation';
}

/** 空間的に近く（r ≤ 0.24）思考偏差も近い（S ≥ 0.65）4〜14人の集まりを複数クラスタ切り出す */
export function detectCommunities(state: SimulationWorldState, humans: WorldAgent[]): void {
  // 地区の棲み分け（山麓〜中層〜水没区）が綺麗に分かれるよう y 座標順に走査する
  const ordered = [...humans].sort((a, b) => a.y - b.y || a.x - b.x);
  const unassigned = new Set(ordered);
  const found: SimulationWorldState['communities'] = [];

  for (const seed of ordered) {
    if (!unassigned.has(seed)) continue;
    const candidates = [...unassigned]
      .filter((a) => {
        if (a === seed) return true;
        const dist = Math.hypot(a.x - seed.x, a.y - seed.y);
        return dist <= COMMUNITY_MAX_RADIUS && calcAffinity(seed.w, a.w) >= COMMUNITY_MIN_AFFINITY;
      })
      .sort((a, b) => Math.hypot(a.x - seed.x, a.y - seed.y) - Math.hypot(b.x - seed.x, b.y - seed.y))
      .slice(0, COMMUNITY_MAX_MEMBERS);

    if (candidates.length < COMMUNITY_MIN_MEMBERS) continue;
    for (const a of candidates) unassigned.delete(a);
    const isPrimary = found.length === 0;
    found.push({
      type: classifyCommunity(candidates, state.activeBranchIds, isPrimary),
      memberIds: candidates.map((a) => a.id),
    });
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
