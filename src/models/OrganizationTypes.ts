/**
 * 組織・統治・外交の型（OrganizationSystem）
 *
 * 組織：共同体から生まれ、名前・構成員・長・金庫を持って続いていく集団。
 * 統治：街（と大きな集落）を治める長老会か領主。税を集め、救済と守りに使う。
 * 外交：国（または国に属さない統治のある領域）どうしの関係（交易・同盟・戦争）。
 * 記録：これらの出来事の記録（観測者が「記録庫」で確かめる）。
 */

import type { CommunityTypeId } from '../data/conflictsAndCommunities';
import type { OrgRecordCategory } from '../data/organizations';
import type { CreedArchetype } from './BeliefTypes';

export interface Organization {
  id: number;
  /** 「マドトスの潮汐商業ギルド」など */
  name: string;
  kind: CommunityTypeId;
  /** 本拠のある領域（領域の外で生まれたら null） */
  territoryId: number | null;
  seatX: number;
  seatY: number;
  foundedTick: number;
  foundedCycle: number;
  /** 構成員の id（昇順） */
  memberIds: number[];
  leaderId: number | null;
  leaderName: string;
  /** 長が代わった回数（初代を含む） */
  generations: number;
  /** 金庫（塩貨。会費・守りの報酬が入り、助け・賃金で出る） */
  treasury: number;
  /** 人数が足りない見直しが続いた回数 */
  lowReviews: number;
  /** 守りの契約を結んでいる領域（傭兵団だけ） */
  contractTerritoryId: number | null;
  /** 分派して生まれた組織なら、元の組織 */
  parentId: number | null;
  peakMembers: number;
  /** 前の文明紀の組織の系譜を継いでいれば、その文明紀（CivilizationSystem） */
  lineageCycle?: number;
  /** 信念型（初代の長の W の突出した軸から決まる。組織の類型とは別に立つ） */
  creed?: CreedArchetype;
  creedAxis?: 0 | 1 | 2 | 3;
}

export type GovernmentForm = 'council' | 'lord';

export interface Government {
  form: GovernmentForm;
  /** 長老会の長、または領主 */
  leaderId: number | null;
  leaderName: string;
  /** 領主を出している家（閉鎖血統の貴族領の組織） */
  houseOrgId: number | null;
  /** 長老会の顔ぶれ（領主制では空） */
  councilIds: number[];
  treasury: number;
  foundedTick: number;
  /** 守りを任せている傭兵団 */
  guardOrgId: number | null;
  taxCollected: number;
  reliefPaid: number;
}

export type RelationStatus = 'neutral' | 'trade' | 'alliance' | 'war';

export interface PolityRelation {
  /** 国なら n{id}、国に属さない領域なら t{id}（a < b） */
  a: string;
  b: string;
  /** −1 敵対 〜 +1 友好 */
  value: number;
  status: RelationStatus;
  since: number;
  raids: number;
  traded: number;
  /** 前の見直しまでに数えた運んだ食料 */
  tradedSeen?: number;
}

export interface OrgRecord {
  tick: number;
  cycle: number;
  category: OrgRecordCategory;
  /** 記録の主（組織名・領域名・国名） */
  subject: string;
  text: string;
}

export interface OrganizationStats {
  nextOrgId: number;
  founded: number;
  dissolved: number;
  joined: number;
  left: number;
  successions: number;
  contests: number;
  schisms: number;
  converts: number;
  governments: number;
  lordships: number;
  taxCollected: number;
  reliefPaid: number;
  contracts: number;
  treaties: number;
  alliances: number;
  wars: number;
  peaces: number;
  raids: number;
  foodTraded: number;
  peakOrganizations: number;
}

export function createOrganizationStats(): OrganizationStats {
  return {
    nextOrgId: 1,
    founded: 0,
    dissolved: 0,
    joined: 0,
    left: 0,
    successions: 0,
    contests: 0,
    schisms: 0,
    converts: 0,
    governments: 0,
    lordships: 0,
    taxCollected: 0,
    reliefPaid: 0,
    contracts: 0,
    treaties: 0,
    alliances: 0,
    wars: 0,
    peaces: 0,
    raids: 0,
    foodTraded: 0,
    peakOrganizations: 0,
  };
}
