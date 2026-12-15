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

export interface FamilyMeterState {
  births: BirthRecord[];
  conceptions: ConceptionRecord[];
  pairs: PairTrack[];
  children: TrackedChild[];
  counts: Record<string, number>;
  /** 実行全体の人間の最多（state.maxHumanPop は文明紀の始まりで1へ戻る。世界の振る舞いに使わない測定だけの値） */
  humanPeak: number;
  humanPeakTick: number;
}

export const createFamilyMeterState = (): FamilyMeterState => ({
  births: [], conceptions: [], pairs: [], children: [], counts: {}, humanPeak: 0, humanPeakTick: -1,
});
