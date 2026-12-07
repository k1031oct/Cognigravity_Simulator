/**
 * 人間同士の4大抗争と10種の共同体パターンのマスター定義（v3_5.md 第5節）
 *
 * 仕様書の w1..w4 はコード上の w[0..3]。
 */

/** 人間間抗争の4トリガー（v3_5.md 5.1） */
export type ConflictType = 'mining_skirmish' | 'faction_strife' | 'salt_riot' | 'tidepool_duel';

export const CONFLICT_LABELS: Record<ConflictType, string> = {
  mining_skirmish: '採掘権小競り合い',
  faction_strife: '拝海派と仰山派の内紛',
  salt_riot: '塩一揆',
  tidepool_duel: '潮だまりの決闘',
};

export const CONFLICT_TYPES: readonly ConflictType[] = [
  'mining_skirmish',
  'faction_strife',
  'salt_riot',
  'tidepool_duel',
];

/** 抗争判定の間隔（ティック） */
export const CONFLICT_CHECK_INTERVAL = 20;

/**
 * 抗争の火種（判定1回あたりの溜まり方の係数）。火種は原因の強さに比例して溜まり、1 に達して
 * きっかけ（相手・場所・潮）がそろった時に抗争が起き、0 に戻る。固定の再発間隔や確率は持たない。
 *  - 採掘権：採掘者の数 ÷ 鉱脈の数（奪い合いの激しさ、最大2）
 *  - 派閥：拝海派と仰山派の割れ具合（4·海·山/n²、0〜1）に基礎分を足したもの
 *  - 塩一揆：貧困層の人数 ÷ 4
 *  - 決闘：恨みを抱えた者の人数 ÷ 2（最大3）
 */
export const CONFLICT_FUSE_RATE: Record<ConflictType, number> = {
  mining_skirmish: 0.25,
  faction_strife: 0.5,
  salt_riot: 0.1,
  tidepool_duel: 0.2,
};
/** 沈黙の聖女の講和の時代は、火種の溜まり方がこの割合に鈍る */
export const PEACE_FUSE_FACTOR = 0.3;
/** 恨みの長さの基準（ティック）。同調性の低い者ほど長く恨みを抱える（×(1.5 − 同調性)） */
export const GRUDGE_BASE_TICKS = 190;

/** 創発する10種の共同体パターン（v3_5.md 5.2） */
export type CommunityTypeId =
  | 'tidal_guild'
  | 'temple_mediation'
  | 'sea_zealots'
  | 'mist_monastery'
  | 'mercenary_guard'
  | 'slum_miners'
  | 'abyssal_coral_city'
  | 'hybrid_nomads'
  | 'noble_bloodline'
  | 'mirror_sterile';

export interface CommunityDefinition {
  id: CommunityTypeId;
  label: string;
  /** 拠点バフの説明（ログ・HUD 用） */
  buffLabel: string;
}

export const COMMUNITIES: readonly CommunityDefinition[] = [
  { id: 'tidal_guild', label: '潮汐商業ギルド', buffLabel: '取引で富が増える' },
  { id: 'temple_mediation', label: '調停教・神殿自治領', buffLabel: '濁りと反逆心が和らぐ' },
  { id: 'sea_zealots', label: '拝海・結晶狂信結社', buffLabel: '拝海の信仰が深まり、結晶化も進む' },
  { id: 'mist_monastery', label: '無言の霧隠れ修道院', buffLabel: '思考の濁りが晴れる' },
  { id: 'mercenary_guard', label: '武装傭兵・潮守り団', buffLabel: '治安が保たれ、生命力が増す' },
  { id: 'slum_miners', label: '下層スラム・自由採掘団', buffLabel: '日銭を稼ぐが、反逆心が溜まる' },
  { id: 'abyssal_coral_city', label: '深淵環流・珊瑚都市', buffLabel: '半塩化が和らぐ' },
  { id: 'hybrid_nomads', label: '境界混血の遊牧氏族', buffLabel: '移動生活で生命力が増す' },
  { id: 'noble_bloodline', label: '閉鎖血統の貴族領', buffLabel: '富が富を呼ぶ' },
  { id: 'mirror_sterile', label: '大潮律・鏡面無菌区画', buffLabel: '偏差が消え、濁りが無くなる' },
];

const COMMUNITY_BY_ID = new Map<CommunityTypeId, CommunityDefinition>(
  COMMUNITIES.map((c) => [c.id, c])
);

export function getCommunityDefinition(id: CommunityTypeId): CommunityDefinition {
  const def = COMMUNITY_BY_ID.get(id);
  if (!def) throw new Error(`未定義の共同体: ${id}`);
  return def;
}

/** 共同体を判定し直す間隔（ティック） */
export const COMMUNITY_REVIEW_INTERVAL = 100;

/** 共同体として数える最小人数・最大地区人数・空間半径・構成員どうしの近似率 S の下限（v3_5.md 5.2） */
export const COMMUNITY_MIN_MEMBERS = 4;
export const COMMUNITY_MAX_MEMBERS = 14;
export const COMMUNITY_MAX_RADIUS = 0.24;
export const COMMUNITY_MIN_AFFINITY = 0.65;
