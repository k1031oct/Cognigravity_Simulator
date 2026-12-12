/**
 * 取引の内訳の累計の型（docs/fix-plan-2-2026-12-12.md 1章）。外から数えるだけで、世界の内側の判断には使わない
 */

/** 相手をどう選んだか：近くで（見えている人を安い人より先に・見えている人・見えていない人）、買い出しの先で（自分の覚え・聞き伝え・見えた所）、運んで来た人から、隊商 */
export const DEAL_WAYS = ['seenFirst', 'seen', 'unseen', 'fetchOwn', 'fetchHeard', 'fetchSeen', 'carried', 'bulk'] as const;
export type DealWay = (typeof DEAL_WAYS)[number];

export interface WayTally {
  deals: number;
  coin: number;
  /** 二人の住まいの距離の合計（m） */
  meters: number;
  /** 領域を越えた取引・どちらかが領域に住んでいない取引・初めての相手との取引 */
  cross: number;
  noLand: number;
  fresh: number;
}

/** 二人の住まいの距離の区切り（m） */
export const DEAL_DISTANCES: readonly number[] = [300, 600, 1200, 2000, 4000];

/** 交渉の引き金：覚え（または領域の相手）ごとに、条件を満たした数 */
export interface TriggerTally {
  /** 調べた数 */
  seen: number;
  /** それぞれの条件を満たした数（ほかの条件とは別に数える） */
  ok: number;
  obstructed: number;
  recent: number;
  stress: number;
  loss: number;
  /** すべて満たした数・そのうち既に協定がある・交渉したばかり・塩貨や交渉する人がない・交渉に出た */
  all: number;
  hasPact: number;
  cooling: number;
  noOne: number;
  went: number;
  /** 売り買いの条件だけ（成った数）が足りず、ほかはすべて満たしていた数 */
  onlyOkShort: number;
}

export interface TradeTrace {
  ways: Record<DealWay, WayTally>;
  distance: number[];
  /** その人の k 人目の相手ができた回数（k 番目の値＝k 人以上と取引した人の数） */
  partners: number[];
  /** 交渉の見直しで覚えを見なかった人：領域に住んでいない・塩貨がない */
  homeless: number;
  broke: number;
  person: TriggerTally;
  territory: TriggerTally;
}

const way = (): WayTally => ({ deals: 0, coin: 0, meters: 0, cross: 0, noLand: 0, fresh: 0 });
const trigger = (): TriggerTally => ({ seen: 0, ok: 0, obstructed: 0, recent: 0, stress: 0, loss: 0, all: 0, hasPact: 0, cooling: 0, noOne: 0, went: 0, onlyOkShort: 0 });
export const PARTNERS_MAX = 40;

export function createTradeTrace(): TradeTrace {
  return {
    ways: Object.fromEntries(DEAL_WAYS.map((w) => [w, way()])) as Record<DealWay, WayTally>,
    distance: new Array<number>(DEAL_DISTANCES.length + 1).fill(0),
    partners: new Array<number>(PARTNERS_MAX + 1).fill(0),
    homeless: 0,
    broke: 0,
    person: trigger(),
    territory: trigger(),
  };
}
