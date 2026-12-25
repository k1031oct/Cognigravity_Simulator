/**
 * 海の民の集合知：深海の大結晶（docs/species-deviation-spec-2026-12-10.md 3章）
 *
 * 「大結晶と同期する」とは、海の民が大結晶のそば（着いたとみなす距離 Venues.AT_VENUE_M）にいること（2026-12-26 判断）。
 * そばにいる拍は、どの段で動いていても（注意・伴侶・反抗・越境・葬送を含む）同期が立ち、記憶振動で濁りが増える。
 * その同期の上で、自分の番に
 *  - 預ける：自分の身で確かめた成功（裏付けのある成功1回以上・信頼度0.5以上）のいちばん確かな仮説を結晶に刻む
 *  - 受け取る：自分の覚えている問題と同じ単位の、結晶に刻まれた知識を1つ受け取る（照合は結晶の共鳴が行うので、
 *    知性の低い個体でも受け取れる。個体の知性は低いまま、記録で補う）
 * 伝わるのは大結晶のそばにいる者の間だけで、無条件の全体共有にはしない。知識は結晶という物と個体の記録に宿り、
 * 「海の民の知識レベル」のような集計値は世界の内側に持たない。乱数は使わない。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Hypothesis } from '../models/LearningTypes';
import { crystalPlace, type CrystalRecord } from '../models/GreatCrystalTypes';
import { addMoment } from '../models/SpeciesEndowment';
import { addHypothesis, confidenceOf } from './LearningCycle';
import { learningOf } from './LearningVectors';
import { isAt } from './Venues';
import { noteCausal } from './EmergenceMeter';

/** 同期の番（id でずらす） */
const SYNC_INTERVAL = 20;
/** 同期の記憶振動で、そばにいる拍ごとに増える濁り（以前は BandStages の故郷の段で加えていた値） */
const SYNC_NOISE = 0.14;
/** 結晶に刻む条件 */
const DEPOSIT_MIN_CONFIRMED = 1;
const DEPOSIT_MIN_CONFIDENCE = 0.5;
/** 結晶に刻める知識の数（あふれたら、刻んだ数が少なく古いものから薄れる） */
const CRYSTAL_CAPACITY = 24;
/** 受け取った時の前評判（結晶の記録の信頼度に掛ける。共鳴は言葉より正確） */
const RECEIVE_FIDELITY = 0.9;

function recordScore(r: CrystalRecord): number {
  return confidenceOf(r.hypothesis) * Math.log2(1 + r.deposits);
}

function bestToDeposit(a: WorldAgent): Hypothesis | null {
  let best: Hypothesis | null = null;
  for (const h of a.learning?.hypotheses ?? []) {
    if (h.provider || h.userOk + h.directOk < DEPOSIT_MIN_CONFIRMED) continue;
    const c = confidenceOf(h);
    if (c < DEPOSIT_MIN_CONFIDENCE) continue;
    if (!best || c > confidenceOf(best) || (c === confidenceOf(best) && h.id < best.id)) best = h;
  }
  return best;
}

function deposit(state: SimulationWorldState, a: WorldAgent): void {
  const h = bestToDeposit(a);
  if (!h) return;
  const crystal = state.greatCrystal;
  const rec = crystal.records.find((r) => r.hypothesis.lineage === h.lineage);
  if (rec) {
    // 同じ考えを重ねて刻む：刻んだ数が増え、より確かな記録が上書きする
    rec.deposits++;
    rec.lastDepositTick = state.tick;
    if (confidenceOf(h) > confidenceOf(rec.hypothesis)) rec.hypothesis = { ...h, problem: h.problem.slice() };
  } else {
    crystal.records.push({ hypothesis: { ...h, problem: h.problem.slice() }, deposits: 1, lastDepositTick: state.tick });
    if (crystal.records.length > CRYSTAL_CAPACITY) {
      let worst = 0;
      for (let i = 1; i < crystal.records.length; i++) {
        const sa = recordScore(crystal.records[i]);
        const sb = recordScore(crystal.records[worst]);
        if (sa < sb || (sa === sb && crystal.records[i].lastDepositTick < crystal.records[worst].lastDepositTick)) worst = i;
      }
      crystal.records.splice(worst, 1);
    }
  }
  state.speciesTraits.crystalDeposits++;
}

function receive(state: SimulationWorldState, a: WorldAgent): void {
  const L = learningOf(a);
  if (L.problems.length === 0) return;
  const units = new Set(L.problems.filter((p) => !p.resolved).map((p) => p.unit));
  if (units.size === 0) return;
  let best: CrystalRecord | null = null;
  for (const r of state.greatCrystal.records) {
    if (!units.has(r.hypothesis.unit) || L.hypotheses.some((x) => x.lineage === r.hypothesis.lineage)) continue;
    if (!best || recordScore(r) > recordScore(best)) best = r;
  }
  if (!best) return;
  const src = best.hypothesis;
  addHypothesis(L, {
    ...src,
    id: state.learning.nextId++,
    problem: src.problem.slice(),
    trials: 0,
    userOk: 0,
    userNg: 0,
    directOk: 0,
    selfOnlyOk: 0,
    prior: Math.min(1, confidenceOf(src) * RECEIVE_FIDELITY),
    heardFrom: null,
    fromCrystal: true,
    formedTick: state.tick,
    lastUsedTick: state.tick,
  });
  state.speciesTraits.crystalReceipts++;
  addMoment(state.speciesTraits.crystalReceiverIntellect, a.effectiveIntellect);
}

/** 大結晶のそばにいる（着いたとみなす距離の内）。呼ぶのは海の民の同期だけ */
export function atGreatCrystal(state: SimulationWorldState, a: WorldAgent): boolean {
  return isAt(state, a, crystalPlace(state.greatCrystal));
}

/**
 * 毎ティック：大結晶のそばにいる海の民は全員、同期して濁りが増える（学習の有無・自分の番によらない）。
 * 知識の預け・受け取りは、学習が働く世界で、本人の番（id でずらす）にだけ行う
 */
export function processGreatCrystal(state: SimulationWorldState): void {
  const phase = state.tick % SYNC_INTERVAL;
  for (const a of state.agents) {
    if (a.species !== 'abyssal' || !atGreatCrystal(state, a)) continue;
    a.noise += SYNC_NOISE;
    noteCausal(state, 'crystal:同期した拍');
    noteCausal(state, `crystal:同期した拍:${a.cycleState}${a.isRebel ? ':反抗' : ''}${a.partnerId !== null ? ':伴侶あり' : ''}`);
    if (!state.learning.enabled || a.id % SYNC_INTERVAL !== phase) continue;
    deposit(state, a);
    receive(state, a);
  }
}
