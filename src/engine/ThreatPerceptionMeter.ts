/**
 * 測定のみ：社会の者の脅威反応が、何を根拠にしたか（見えている脅威／記憶に残る場所）を数える。判断・移動へは戻さない。
 * 実際の脅威の現在位置との比較は、ここで数えるためだけに読む（反応の判断には使わない）。
 * 値は state.familyMeter.counts の「知覚:」から始まる欄（FamilyMeter.bumpFamily）へ入る。対象は ThreatShiftMeter.threatGroup と同じ分け方。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { infoDistance } from '../data/informationChannels';
import { THREAT_DEFINITIONS } from '../data/threats';
import { bumpFamily } from './FamilyMeter';
import { threatGroup } from './ThreatShiftMeter';
import { recalledThreatMemory } from './InformationPropagation';
import type { RecalledThreat } from './ThreatPerception';
import type { Threat } from './ThreatSystem';

export type ThreatAction = '逃走' | '防衛' | '狩り';
export type ThreatBasis = '見えている' | '記録の場所';

/** 着いて見えなかったと数えた記憶（記憶ごとに初回だけ数える） */
const arrivedOnce = new WeakSet<object>();

const bin = (m: number, edges: readonly number[]): string => {
  for (const e of edges) if (m <= e) return `${e}m以下`;
  return `${edges[edges.length - 1]}m超`;
};
const keyOf = (a: WorldAgent, action: ThreatAction): string => `知覚:${threatGroup(a)}:${action}:`;
const maxOf = (state: SimulationWorldState, k: string, v: number): void => {
  const c = state.familyMeter.counts;
  c[k] = Math.max(c[k] ?? 0, v);
};

/** 見えている脅威に反応した（反応した Tick ごと） */
export function noteSeenReaction(state: SimulationWorldState, a: WorldAgent, action: ThreatAction, d: number, alsoRecalled: boolean): void {
  const P = keyOf(a, action);
  const m = d * state.scale.sizeM;
  bumpFamily(state, `${P}見えている`);
  bumpFamily(state, `${P}見えている:距離の分布:${bin(m, [20, 40, 60, 80])}`);
  bumpFamily(state, `${P}見えている:距離の計（m）`, m);
  maxOf(state, `${P}見えている:距離の最大（m）`, m);
  if (alsoRecalled) bumpFamily(state, `${P}見えている:同時に記憶の場所もあった（記憶は使わず見えている脅威へ）`);
}

/** 記憶に残る場所に基づいて反応した（見えている脅威がない Tick。d＝本人から記録の場所までの距離）。actual＝その記憶の脅威の今の実際の位置（比較のためだけに読む） */
export function noteRecalledReaction(state: SimulationWorldState, a: WorldAgent, action: ThreatAction, rec: RecalledThreat, d: number, target: { x: number; y: number }): void {
  const P = `${keyOf(a, action)}記録:`;
  const M = state.scale.sizeM;
  const dm = d * M;
  bumpFamily(state, `${keyOf(a, action)}記録の場所`);
  bumpFamily(state, `${P}距離の分布:${bin(dm, [80, 300, 1000, 2000])}`);
  bumpFamily(state, `${P}距離の計（m）`, dm);
  maxOf(state, `${P}距離の最大（m）`, dm);
  const pk = rec.m.packet;
  bumpFamily(state, `${P}どう知ったか:${rec.m.via}`);
  bumpFamily(state, `${P}話し手・作者:${rec.m.src !== undefined ? 'あり' : 'なし（目撃・分解者層）'}`);
  bumpFamily(state, `${P}記録の時刻（originTick）:あり`);
  bumpFamily(state, `${P}記録の経過Tick:${state.tick - pk.originTick <= 6 ? '6以下' : state.tick - pk.originTick <= 12 ? '12以下' : '24以下'}`);
  bumpFamily(state, `${P}記録の種類:${rec.kind === null ? '読めない' : '読めた'}`);
  // 反応先が記録の座標のままか（現在位置を使っていないことの確認。食い違えば数える）
  if (target.x !== pk.x || target.y !== pk.y) bumpFamily(state, `${P}反応先が記録の座標と一致しなかった`);
  // 実際の現在位置との比較（測定だけ）
  const live = state.threats.find((t) => t.id === pk.subject);
  const arrive = infoDistance(state.scale, 'arrive');
  if (!live) bumpFamily(state, `${P}今の脅威との比較:その脅威はもういない`);
  else {
    const off = Math.hypot(live.x - pk.x, live.y - pk.y);
    if (off <= arrive) bumpFamily(state, `${P}今の脅威との比較:記録の場所に今もいる（${Math.round(arrive * M)}m以内）`);
    else {
      bumpFamily(state, `${P}今の脅威との比較:場所が違った`);
      bumpFamily(state, `${P}今の脅威との比較:違った距離の計（m）`, off * M);
      maxOf(state, `${P}今の脅威との比較:違った距離の最大（m）`, off * M);
      bumpFamily(state, `${P}今の脅威との比較:違った距離の分布:${bin(off * M, [80, 300, 1000, 2000])}`);
    }
  }
}

/** 記憶の場所に着いて、見えている脅威がなかった（延べ Tick と、記憶ごとの初回） */
export function noteArrivedNothing(state: SimulationWorldState, a: WorldAgent, action: ThreatAction, rec: RecalledThreat): void {
  const P = `${keyOf(a, action)}記録:`;
  bumpFamily(state, `${P}着いて見えなかった（延べTick）`);
  if (!arrivedOnce.has(rec.m)) {
    arrivedOnce.add(rec.m);
    bumpFamily(state, `${P}着いて見えなかった（記憶ごと・初回）`);
  }
}

/**
 * 反応しなかった（見えている脅威も使える記録の場所もない）Tick のうち、これまでの全知の判定（実際の最寄りの脅威までの距離）なら反応していたもの。
 * 比較のためだけに実際の脅威を読む。why＝記録はあったが行動の条件の外／記憶がなかった・使えなかった
 */
export function noteNoPlace(state: SimulationWorldState, a: WorldAgent, action: ThreatAction, why: '記録なし・使えない' | '記録はあるが行動条件の外'): void {
  bumpFamily(state, `${keyOf(a, action)}記録に使える場所がなく反応しなかった`);
  bumpFamily(state, `${keyOf(a, action)}記録に使える場所がなく反応しなかった:${why}`);
  if (a.spatial.avoidBeastUntil > state.tick) bumpFamily(state, `${keyOf(a, action)}記録に使える場所がなく反応しなかった:獣を避けると決めていたが場所の記録なし`);
}

/** 逃げる一歩の範囲の扱い：世界の境界で切れたか・帯の端を越えたか・通常移動の境界（0.04〜0.96）の外へ出たか */
export function noteFleeEdge(
  state: SimulationWorldState, a: WorldAgent, from: { x: number; y: number }, raw: { x: number; y: number }
): void {
  const P = `知覚:${threatGroup(a)}:逃走:`;
  if (raw.x !== a.x || raw.y !== a.y) bumpFamily(state, `${P}世界の物理境界で切れたTick`);
  if (a.species === 'human') {
    const inBand = (y: number): boolean => y >= 0.3 && y <= 0.7;
    if (inBand(from.y) && !inBand(a.y)) bumpFamily(state, `${P}帯の中から帯の外へ越えたTick`);
    if (!inBand(from.y) && !inBand(a.y)) bumpFamily(state, `${P}帯の外から帯の外へ逃げたTick`);
    if (!inBand(from.y) && inBand(a.y)) bumpFamily(state, `${P}帯の外から帯の中へ入ったTick`);
  }
  if (a.x < 0.04 || a.x > 0.96 || a.y < 0.04 || a.y > 0.96) bumpFamily(state, `${P}通常移動の境界（0.04〜0.96）の外へ出たTick`);
}

/**
 * 測定のみ：これまでの判定（実際の最寄りの脅威までの距離だけで決めていた）なら、この人はこの Tick に反応していたか。
 * 見えている脅威も記録の場所もなく反応しなかった人について、反応するはずだったものの行動を返す。判断には使わない。
 */
export function omniscientAction(
  state: SimulationWorldState, a: WorldAgent, hunts: boolean, defender: boolean,
  radii: { flee: number; fleeWarned: number; defend: number; hunt: number }
): ThreatAction | null {
  const chaser = hunts || defender;
  let nd = hunts ? radii.hunt : radii.defend;
  let nearest: Threat | null = null;
  for (const t of state.threats) {
    if (t.retreating && !(chaser && t.wounded)) continue;
    const d = Math.hypot(a.x - t.x, a.y - t.y);
    if (d < nd) {
      nd = d;
      nearest = t;
    }
  }
  if (!nearest) return null;
  const hunting = hunts && !defender;
  if (defender || a.spatial.raidUntil > state.tick) return '防衛';
  if (hunting && THREAT_DEFINITIONS[nearest.kind].meat > 0) return '狩り';
  const m = recalledThreatMemory(state, a);
  const warned = !!m && Math.hypot(m.packet.x - a.x, m.packet.y - a.y) < infoDistance(state.scale, 'threatWarn');
  return nd < (warned || a.spatial.avoidBeastUntil > state.tick ? radii.fleeWarned : radii.flee) ? '逃走' : null;
}
