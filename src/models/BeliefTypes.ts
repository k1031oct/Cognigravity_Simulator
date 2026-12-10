/**
 * 信念の型（BeliefSystem、性質定義 6）
 *
 * 熱量は組織ではなく個人の値（WorldAgent.zeal）。信念型は組織の類型ではなく、創始者の W の突出した軸から決まる。
 * 特異点は組織の一局面：組織の長の不満と W の偏差（属する国以下の単位の平均から）が臨界を超えたときに立ち、
 * より熱量の高い構成員へ長を継いだとき（継承）に終わる。継げないまま不満が臨界を超えると崩壊する。
 */

/** 創始者の W の突出した軸で決まる信念型 */
export type CreedArchetype = 'purist' | 'accelerationist' | 'codifier' | 'buyer';

/** 信念型ミッションの種類（信念を軸に、実現したい未来に向けた課題） */
export type BeliefMissionKind =
  /** 近くの考え方の近い人に信念を説く（全ての信念型） */
  | 'preach'
  /** 掟を石に刻む（法典化型） */
  | 'codify'
  /** 塩貨で人を味方につける（全買収型） */
  | 'buy'
  /** 新しい記録を焼き、道具を打ち壊す（純化型） */
  | 'purge'
  /** 脅威に立ち向かい、境の先を切り拓く（加速型） */
  | 'vanguard';

export interface BeliefMission {
  kind: BeliefMissionKind;
  orgId: number;
  since: number;
  deadline: number;
  /** 説く相手・買う相手 */
  targetId: number | null;
  /** 始めたときの値（加速型：発見の最高値） */
  startValue: number;
}

export interface BeliefSingularity {
  id: number;
  archetype: CreedArchetype;
  /** 突出した W の成分（0: w1 / 1: w2 / 2: w3 / 3: w4） */
  axis: 0 | 1 | 2 | 3;
  leaderId: number;
  leaderName: string;
  /** 「原初回帰の覇王・セカロ」など */
  title: string;
  orgId: number;
  orgName: string;
  /** 本拠の領域（領域の外なら null） */
  seatId: number | null;
  seatName: string;
  /** 特異点になった時の、単位の平均からの偏差（単位の広がりの何倍か） */
  deviation: number;
  /** 直近の見直しでの本人の不満（崩壊は、特異点になってから溜まった不満 accumulated で測る） */
  riseGrievance: number;
  accumulated?: number;
  startTick: number;
  cycle: number;
  /** この局面のあいだに構成員が果たした・果たせなかった信念型ミッション */
  missionsDone: number;
  missionsFailed: number;
  converts: number;
  /** 構成員がよその領域の住人へ信念を説いた回数（領域ごと。外交の関係を動かす出来事） */
  incursions: Record<number, number>;
  endedTick: number | null;
  /** 終わり方（継承・崩壊・担い手の死・組織の消滅） */
  outcome: string | null;
  /** 継承した次の長（継承で終わったとき） */
  heirName: string | null;
  /** 長の種族（種族を越えた継承を数える。3種族の社会形成） */
  leaderSpecies?: 'human' | 'abyssal' | 'highlander';
}

export interface BeliefStats {
  nextId: number;
  risen: number;
  /** 継承で終わった */
  inherited: number;
  /** 崩壊で終わった */
  collapsed: number;
  /** 担い手の死・組織の消滅で終わった */
  faded: number;
  missionsDone: number;
  missionsFailed: number;
  converts: number;
  bribes: number;
  recordsBurned: number;
  steles: number;
  /** 戦のあいだに熱量が冷めて組織を離れた人 */
  cooledInWar: number;
  /** 生きるために組織を離れた人 */
  leftToSurvive: number;
}

export function createBeliefStats(): BeliefStats {
  return {
    nextId: 1,
    risen: 0,
    inherited: 0,
    collapsed: 0,
    faded: 0,
    missionsDone: 0,
    missionsFailed: 0,
    converts: 0,
    bribes: 0,
    recordsBurned: 0,
    steles: 0,
    cooledInWar: 0,
    leftToSurvive: 0,
  };
}

export const CREED_LABELS: Record<CreedArchetype, { kind: string; title: string; w: string; color: string }> = {
  purist: { kind: '原初回帰・純化型', title: '原初回帰の覇王', w: '時間への執着（w4）', color: '#f59e0b' },
  accelerationist: { kind: '加速主義・選別型', title: '来るべき理想郷の先導者', w: '切り拓く力（w1）', color: '#ef4444' },
  codifier: { kind: '絶対教義・法典化型', title: '絶対教義の法典主', w: '言語・規律（w2）', color: '#a78bfa' },
  buyer: { kind: '等価交換・全買収型', title: '全買収の契約王', w: '貨幣・社会力（w3）', color: '#facc15' },
};

/** W の突出した軸から信念型を読む（6-6） */
export function creedFromW(w: readonly number[]): { creed: CreedArchetype; axis: 0 | 1 | 2 | 3 } {
  const mags = w.map((v) => Math.abs(v));
  const axis = mags.indexOf(Math.max(...mags)) as 0 | 1 | 2 | 3;
  const creed: CreedArchetype = axis === 0 ? 'accelerationist' : axis === 1 ? 'codifier' : axis === 2 ? 'buyer' : 'purist';
  return { creed, axis };
}

/** 軸から信念型を読む（0: w1 → 加速型 / 1: w2 → 法典化型 / 2: w3 → 全買収型 / 3: w4 → 純化型） */
export function creedOfAxis(axis: 0 | 1 | 2 | 3): CreedArchetype {
  return axis === 0 ? 'accelerationist' : axis === 1 ? 'codifier' : axis === 2 ? 'buyer' : 'purist';
}
