/**
 * 組織・統治・外交の定数と名前
 *
 * 共同体（CommunityPatterns が100tickごとに見つける人の集まり）から、続いていく組織が生まれる。
 * 組織は名前・構成員・長・金庫を持ち、類型ごとの目的で動く。街（と大きな集落）には統治が生まれ、
 * 税を集めて救済と守りに使い、ほかの街・国と交易・同盟・戦争の関係を結ぶ。
 */

import type { CommunityTypeId } from './conflictsAndCommunities';

/** 組織を見直す間隔（共同体の見直しと同じ tick に、そのあとで行う） */
export const ORGANIZATION_REVIEW_INTERVAL = 100;
/** 見つかった共同体が既存の組織の続きとみなされる、構成員の重なりの最小人数 */
export const ORG_MATCH_OVERLAP = 2;
/** 組織が解散する人数（これ未満の見直しが2回続く） */
export const ORG_MIN_MEMBERS = 3;
/** 組織の人数の上限（これを超えて見つかった共同体の者は加わらない） */
export const ORG_MAX_MEMBERS = 40;
/** 別の類型の共同体に入った構成員は、その類型の資質がこれだけ上回れば移っていく */
export const ORG_SWITCH_MARGIN = 0.1;
/** 跡継ぎ争いになる、上位2人の資質の差（割合） */
export const SUCCESSION_CONTEST_GAP = 0.03;
/** 分派して新しい組織を作るのに要る、敗れた候補の支持者の人数 */
export const SCHISM_MIN_FOLLOWERS = 3;

/** 会費（見直しごとに構成員の富の割合）と、困窮した構成員への助け */
export const GUILD_DUES = 0.03;
export const ORG_DUES = 0.01;
export const MUTUAL_AID_BELOW = 5;
export const MUTUAL_AID_AMOUNT = 4;

/** 信仰の組織が近くの人を引き入れる近似率と、1回の見直しで引き入れる最大人数 */
export const CONVERT_AFFINITY = 0.6;
export const CONVERT_PER_REVIEW = 2;

/** 統治が生まれる人数（集落でもこれ以上なら長老会ができる） */
export const GOVERNMENT_MIN_POP = 20;
/** 税率（見直しごとに住人の富の割合） */
export const TAX_RATE = { council: 0.03, lord: 0.06 } as const;
/** 救済：食料難の局面で、統治の金庫から富の少ない住人へ配る割合（金庫の） */
export const RELIEF_SHARE = 0.4;
/** 傭兵団との守りの契約（見直しごとの報酬、金庫にある分まで）と、契約した団員が守り手として数えられる重み */
export const GUARD_FEE = 6;
export const CONTRACT_GUARD_WEIGHT = 1;

/** 外交：関係の値（−1 敵対 〜 +1 友好）の閾値 */
export const TRADE_THRESHOLD = 0.25;
export const ALLIANCE_THRESHOLD = 0.5;
export const WAR_THRESHOLD = -0.5;
/** 同じ国の領域どうしの内乱 */
export const CIVIL_WAR_THRESHOLD = -0.5;
export const PEACE_THRESHOLD = -0.15;
/** 交易：余っている側から足りない側へ、見直しごとに動かす食料（ユニット、余りの割合） */
export const TRADE_FOOD_SHARE = 0.15;
/** 戦争：見直しごとの小競り合いで傷つく人数と、勝った側が奪う食料の割合 */
export const RAID_FIGHTERS = 3;
export const RAID_LOOT_SHARE = 0.1;

/** 組織の長の呼び名 */
export const LEADER_TITLES: Record<CommunityTypeId, string> = {
  tidal_guild: 'ギルド長',
  temple_mediation: '神官長',
  sea_zealots: '教主',
  mist_monastery: '修道院長',
  mercenary_guard: '団長',
  slum_miners: '頭目',
  abyssal_coral_city: '環流長',
  hybrid_nomads: '族長',
  noble_bloodline: '当主',
  mirror_sterile: '管理官',
};

/** 人の名前の音（乱数を使わず、ワールドのシードと個体 id から決める） */
const GIVEN_HEADS = ['ア', 'イ', 'ウ', 'エ', 'オ', 'カ', 'キ', 'サ', 'シ', 'セ', 'タ', 'ト', 'ナ', 'ニ', 'ハ', 'ミ', 'ヨ', 'リ', 'ル', 'レ'];
const GIVEN_MIDS = ['ズ', 'ナ', 'リ', 'ル', 'マ', 'サ', 'ト', 'ヤ', 'ミ', 'ラ', 'カ', 'ノ'];
const GIVEN_TAILS = ['', 'ン', 'ル', 'ナ', 'ト', 'ア', 'ス', 'ヤ', 'ロ', 'ネ'];

export function personName(worldSeed: number, agentId: number): string {
  const u = (Math.imul(worldSeed ^ 0x85ebca6b, 0x27d4eb2d) + Math.imul(agentId, 0x9e3779b1)) >>> 0;
  const a = GIVEN_HEADS[u % GIVEN_HEADS.length];
  const b = GIVEN_MIDS[Math.floor(u / GIVEN_HEADS.length) % GIVEN_MIDS.length];
  const c = GIVEN_TAILS[Math.floor(u / (GIVEN_HEADS.length * GIVEN_MIDS.length)) % GIVEN_TAILS.length];
  return a + b + c;
}

/** 組織・統治・外交の記録の分類 */
export type OrgRecordCategory = 'organization' | 'leader' | 'governance' | 'diplomacy' | 'society' | 'belief';

export const ORG_RECORD_LABELS: Record<OrgRecordCategory, string> = {
  organization: '組織',
  leader: '長と跡継ぎ',
  governance: '統治',
  diplomacy: '外交',
  society: '暮らし（依頼・隊商・市・祭り・裁き）',
  belief: '信念の特異点',
};

/** 記録は最大この件数まで保ち、あふれたら古い順に消える */
export const MAX_ORG_RECORDS = 1500;
