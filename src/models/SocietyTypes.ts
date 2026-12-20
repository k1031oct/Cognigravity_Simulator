/**
 * 社会を回す仕組みの型（SocietySystem）
 *
 * 依頼（クエスト掲示板）・隊商と街道・市（バザール）・祭り・民兵。
 * 人は一度に1つの「務め」（SocialTask）を引き受け、その間はその場所へ向かう（HumanBehavior）。
 */

import type { FoodItemId } from '../data/foodItems';

export type QuestKind = 'hunt' | 'gather' | 'escort';
export type QuestStatus = 'open' | 'taken' | 'done' | 'failed';

export interface Quest {
  id: number;
  kind: QuestKind;
  /** 依頼主（人の名、または組織の名） */
  poster: string;
  /**
   * 報酬を払う懐：依頼を出した本人（出したときに報酬を預ける）、または長が出した組織の金庫（性質定義 8-1）。
   * 統治が自動で依頼を出すことはない
   */
  payer: { kind: 'person'; agentId: number; escrow: number } | { kind: 'org'; orgId: number; leaderId: number };
  /** 掲示された掲示板（なければ口伝え：依頼主の近くにいる人だけが知る） */
  boardId: number | null;
  territoryId: number;
  /** 狩る脅威 / 護衛する隊商 */
  targetId: number | null;
  /** 人を雇った採取の依頼なら雇い主（蓄財の欲：DesireWealth） */
  employerId?: number;
  x: number;
  y: number;
  reward: number;
  /** 引き受けた人数の上限 */
  slots: number;
  takerIds: number[];
  postedTick: number;
  expiresTick: number;
  status: QuestStatus;
  text: string;
  /**
   * 討伐の依頼で、引き受け手が狙いの脅威を最後に知覚した tick（引き受け手の id ごと。QuestWitness）。
   * 達成は、引き受け手が退くのを知覚したか、姿が消える直前まで知覚していたかで決まる（世界が脅威の生死を見て決めない）
   */
  sawTarget?: Record<number, number>;
  /** 討伐の依頼で、狙いの脅威が世界にいた最後の tick（依頼の見回りが見た時。引き受け手の知覚と並べるためだけに使う） */
  targetLastTick?: number;
  /** 討伐の依頼で、結末（退き・姿が消えた）を知る引き受け手がいないと初めて分かった tick（測定の重複を避けるためだけ） */
  targetGoneTick?: number;
}

export interface Caravan {
  id: number;
  /** 出発した領域と行き先の領域 */
  fromId: number;
  toId: number;
  fromName: string;
  toName: string;
  x: number;
  y: number;
  /** 積荷の食料（品目ごと） */
  cargo: Partial<Record<FoodItemId, number>>;
  /** 隊を率いる商人と、護衛 */
  leaderId: number | null;
  escortIds: number[];
  departedTick: number;
  /** 襲われた回数・奪われた食料 */
  attacks: number;
  lost: number;
  /** 奪われた食料のうち、隊の者（率いる者・護衛）が襲った獣を知覚していた間の分（記録に残る損害。QuestWitness） */
  lostSeen?: number;
}

/** 街と街を結ぶ道（隊商が2回通ると街道になる） */
export interface Road {
  aId: number;
  bId: number;
  /** 両端の地名と位置（領域が廃墟になって地図から消えても、道は古道として残る） */
  aName: string;
  bName: string;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  trips: number;
  /** 通った文明紀 */
  cycle: number;
}

export type SocialTaskKind = 'quest' | 'caravan' | 'bazaar' | 'festival' | 'militia' | 'build' | 'desire' | 'fetch' | 'carry' | 'market' | 'player' | 'supply';

export interface SocialTask {
  kind: SocialTaskKind;
  /** 依頼・隊商・市や祭りの領域・民兵の領域 */
  refId: number;
  x: number;
  y: number;
  /** このティックを過ぎたら務めは終わる */
  until: number;
  intent: string;
}

/** いま開かれている市・祭り */
export interface Gathering {
  kind: 'bazaar' | 'festival';
  territoryId: number;
  name: string;
  startTick: number;
  endTick: number;
  attendeeIds: number[];
  /** 市で交わされた品物の数・祭りで使われた塩貨 */
  volume: number;
  /** 開いた人（市は商人・仲介屋、祭りは組織の長・共同体の構成員） */
  organizerId: number;
  /** 開いた側の名（人・組織・共同体） */
  host: string;
}

export interface SocietyStats {
  nextQuestId: number;
  nextCaravanId: number;
  questsPosted: number;
  questsDone: number;
  questsFailed: number;
  rewardsPaid: number;
  threatsHunted: number;
  materialsGathered: number;
  caravansSent: number;
  caravansArrived: number;
  caravansRaided: number;
  foodCarried: number;
  foodLostOnRoad: number;
  roadsBuilt: number;
  bazaars: number;
  bazaarTrades: number;
  festivals: number;
  festivalSpend: number;
  trials: number;
  finesCollected: number;
  apprenticeships: number;
  licenseFees: number;
  /** 免許を持たずに働いた（見つかった）回数 */
  unlicensed: number;
  militiaDrafted: number;
}

export function createSocietyStats(): SocietyStats {
  return {
    nextQuestId: 1,
    nextCaravanId: 1,
    questsPosted: 0,
    questsDone: 0,
    questsFailed: 0,
    rewardsPaid: 0,
    threatsHunted: 0,
    materialsGathered: 0,
    caravansSent: 0,
    caravansArrived: 0,
    caravansRaided: 0,
    foodCarried: 0,
    foodLostOnRoad: 0,
    roadsBuilt: 0,
    bazaars: 0,
    bazaarTrades: 0,
    festivals: 0,
    festivalSpend: 0,
    trials: 0,
    finesCollected: 0,
    apprenticeships: 0,
    licenseFees: 0,
    unlicensed: 0,
    militiaDrafted: 0,
  };
}
