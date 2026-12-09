/**
 * 信念の特異点の型（BeliefSystem）
 *
 * 組織の長の信念（W の成分に、長が溜めた信念の上積みを足したもの）が臨界を超え、組織が単一の信念の増幅器になり、
 * 外との摩擦が極まったとき、長は世界を自分の信念で染めようとする特異点になる。
 */

/** どの W を突破したかで決まる、世界の染め方 */
export type CreedArchetype = 'purist' | 'accelerationist' | 'codifier' | 'buyer';

export interface BeliefSingularity {
  id: number;
  archetype: CreedArchetype;
  /** 突破した W の成分（1: w2 言語・枠組み / 2: w3 社会・貨幣 / 3: w4 時間執着） */
  axis: 1 | 2 | 3;
  /** 染めようとする W の値 */
  target: number;
  leaderId: number;
  leaderName: string;
  /** 「原初回帰の覇王・セカロ」など */
  title: string;
  /** 何人目の担い手か（長が代わっても信念が継がれれば続く） */
  bearers: number;
  orgId: number;
  orgName: string;
  /** 本拠の領域 */
  seatId: number;
  seatName: string;
  /** 信念に染まった領域（本拠を含む） */
  domainIds: number[];
  /** 打ち負かした回数（領域ごと。3回で染まる） */
  victories: Record<number, number>;
  startTick: number;
  cycle: number;
  /** 臨界を保つための歪み（1 で反転して崩れる） */
  strain: number;
  lastExpansionTick: number;
  converts: number;
  expelled: number;
  endedTick: number | null;
  /** 終わり方（反転・継がれず・時代の終わり） */
  outcome: string | null;
}

export interface BeliefStats {
  nextId: number;
  risen: number;
  converts: number;
  conquests: number;
  wars: number;
  reversals: number;
  inherited: number;
  faded: number;
  expelled: number;
  bribes: number;
  recordsBurned: number;
}

export function createBeliefStats(): BeliefStats {
  return {
    nextId: 1,
    risen: 0,
    converts: 0,
    conquests: 0,
    wars: 0,
    reversals: 0,
    inherited: 0,
    faded: 0,
    expelled: 0,
    bribes: 0,
    recordsBurned: 0,
  };
}

export const CREED_LABELS: Record<CreedArchetype, { kind: string; title: string; w: string; color: string }> = {
  purist: { kind: '原初回帰・純化型', title: '原初回帰の覇王', w: '過去への執着（w4）', color: '#f59e0b' },
  accelerationist: { kind: '加速主義・選別型', title: '来るべき理想郷の先導者', w: '未来への執着（w4）', color: '#ef4444' },
  codifier: { kind: '絶対教義・法典化型', title: '絶対教義の法典主', w: '言語・規律（w2）', color: '#a78bfa' },
  buyer: { kind: '等価交換・全買収型', title: '全買収の契約王', w: '貨幣・社会力（w3）', color: '#facc15' },
};
