/**
 * 家族の測定（出生位置・出生時の食料・出生後の親の関係と周期・懐胎の距離。FamilyMeter）。外から数えるだけで、判断には戻さない。
 */

export interface BirthRecord {
  tick: number;
  kind: 'hybrid' | 'pure';
  motherSpecies: string;
  motherId: number;
  fatherId: number;
  /** 出産時の母と子の距離（正規化座標。0 であること）・母と拠点の距離（拠点がなければ null）・父と母の距離 */
  dMotherChild: number;
  dMotherBase: number | null;
  dFatherMother: number;
  hasBase: boolean;
  /** 出産時の母と拠点の実際の距離が AT_BASE 以内 */
  atBase: boolean;
  motherY: number;
  /** 新生児の初期の食料値・母の食料値（出生処理の前後）・両親の蓄えの食料の合計（出生処理の前後） */
  childSatiety: number;
  motherSatBefore: number;
  motherSatAfter: number;
  foodBefore: number;
  foodAfter: number;
  /** 出生処理の前後の両親の伴侶関係・周期の状態 */
  partnersKept: boolean;
  motherCycleBefore: string;
  motherCycleAfter: string;
  fatherCycleBefore: string;
  fatherCycleAfter: string;
}

export interface ConceptionRecord {
  tick: number;
  kind: 'hybrid' | 'pure';
  dist: number;
  dMotherBase: number | null;
}

/** 出産した組の追跡（同じ組が続くか・次の懐胎・出生） */
export interface PairTrack {
  a: number;
  b: number;
  kind: 'hybrid' | 'pure';
  firstBirthTick: number;
  lastBirthTick: number;
  births: number;
  /** 出産の後に次の懐胎が成立した回数と、出産から次の懐胎までのTick */
  conceptionsAfter: number;
  gaps: number[];
  /** 出産後の母の cooldown で新しい懐胎が延びたTick（そばにいて子を持てる年齢だったTickだけ） */
  cooldownDeferred: number;
  /** 出産後に組が続いたTick・どちらかが stranded だったTick */
  keptTicks: number;
  strandedTicks: number;
  endTick: number;
  endReason: string;
}

export interface TrackedChild {
  id: number;
  born: number;
  prevSat: number;
  prevOwnFood: number;
  prevParentFood: number;
}

/** 夜に拠点へ戻ろうとした親の一続きの往路（家族の拠点が連続して通常の目標に選ばれたTick） */
export interface ReturnTrip {
  species: string;
  start: number;
  last: number;
  /** 往路の最初の距離（m）・今の Tick の判断時の距離（m） */
  d0: number;
  dDecide: number;
  /** 往路が途切れた理由（このTickに目標に選ばれなかった時に判断の中で入れる）。空なら選ばれたまま */
  broke: string;
  ticks: number;
  baseX: number;
  baseY: number;
}

export interface ReturnTripEnd {
  id: number;
  species: string;
  start: number;
  ticks: number;
  d0: number;
  dEnd: number;
  arrived: boolean;
  why: string;
}

/** 拠点の外で生まれた子が、その後拠点（AT_BASE 以内）に着いたか */
export interface OutsideChild {
  id: number;
  born: number;
  d0: number;
  reached: number;
  end: string;
}

/** 独り立ち前の子が職に就いた記録（既存の見直しの経路で。働ける力が0より大きくなった後） */
export interface KidJob {
  id: number;
  tick: number;
  ageRatio: number;
  workCapacity: number;
  job: string;
}

/** 独り立ち前の子の関係記憶の観測（本人の既存の記憶 contacts／bondWith を読むだけ。全個体対の表は持たない） */
export interface KidRelation {
  id: number;
  born: number;
  mother: number;
  father: number;
  /** 年齢由来で働けなかった間に記憶に入った相手（id→最初に見えたTick・分類） */
  young: Record<number, { tick: number; cls: string }>;
  ableTick: number;
  indepTick: number;
  /** 働けるようになった時・独り立ちした時に記憶に残っていた young の相手の数（分類別） */
  keptAble: Record<string, number>;
  keptIndep: Record<string, number>;
  /** 働けるようになった後・独り立ちした後に、young の相手の記憶が新しく更新された（再接触）の相手（id→分類） */
  reAble: Record<number, string>;
  reIndep: Record<number, string>;
  /** 働けるようになった後に新しく記憶に入った young 以外の相手（id→分類） */
  late: Record<number, string>;
  end: string;
}

export interface FamilyMeterState {
  births: BirthRecord[];
  conceptions: ConceptionRecord[];
  pairs: PairTrack[];
  children: TrackedChild[];
  counts: Record<string, number>;
  /** 実行全体の人間の最多（state.maxHumanPop は文明紀の始まりで1へ戻る。世界の振る舞いに使わない測定だけの値） */
  humanPeak: number;
  humanPeakTick: number;
  /** 夜の帰還：対象になった親（id→種族）・開いている往路・終わった往路 */
  returnPeople: Record<number, string>;
  trips: Record<number, ReturnTrip>;
  tripEnds: ReturnTripEnd[];
  /** 拠点の外で生まれた子の追跡 */
  outsideKids: OutsideChild[];
  /** 幼い子（独り立ち前・拠点あり）の拠点からの距離の標本（m。毎50Tick）と、見えた最大 */
  kidDistSamples: number[];
  /** 独り立ち前の子が職に就いた記録・働けない子の仕事の進み（workedTicks の前回値） */
  kidJobs: KidJob[];
  kidWorked: Record<number, number>;
  /** 幼い子の前Tickの位置（実際に動いた距離の測定） */
  kidPos: Record<number, [number, number]>;
  /** 測定のみ：働けない子が、そのTickに大人・身体の経路の目標を「今いる場所」に置き換えた時の経路名（trackKids が読んで消す） */
  kidRoute: Record<number, string>;
  /** 測定のみ：通常移動の直前・直後の位置（通常移動の外で座標が動いた量を出す） */
  kidMove: Record<number, [number, number, number, number]>;
  kidRel: KidRelation[];
}

export const createFamilyMeterState = (): FamilyMeterState => ({
  births: [], conceptions: [], pairs: [], children: [], counts: {}, humanPeak: 0, humanPeakTick: -1, returnPeople: {}, trips: {}, tripEnds: [], outsideKids: [], kidDistSamples: [], kidJobs: [], kidWorked: {}, kidPos: {}, kidRoute: {}, kidMove: {}, kidRel: [],
});
