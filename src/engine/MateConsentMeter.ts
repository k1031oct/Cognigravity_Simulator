/**
 * 伴侶成立の相互同意（2026-12-20。MateConsent）の測定の欄。外から数えるだけで、判断・移動・関係へは戻さない。
 * 例外は offerCount だけ：デバッグ用の早送り（AdaptiveStep）が、刻み幅を決めるために申し出の数を読む。
 * 欄は FamilyMeter.bumpFamily（result.family.counts）に接頭辞「相互同意:」で置く。
 * 申し出ごとの記録（申し出た側・相手・種類・ティック・成立したか）は state ごとの帳面に持ち、終了時に成立しなかった理由を分ける。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { bumpFamily } from './FamilyMeter';
import { liveBondOf } from './MateBonds';
import { perceivesPerson } from './InterpreterSense';
import { canBond } from './PopulationCarryingCapacity';

export const MC = '相互同意:';
const bump = (state: SimulationWorldState, k: string, n = 1): void => bumpFamily(state, MC + k, n);

interface OfferRec {
  kind: string;
  offerer: number;
  target: number;
  tick: number;
  threshold: number;
  done: '成立' | '同じ組へ再び申し出（前の申し出は記録が消えた後）' | null;
}
const books = new WeakMap<SimulationWorldState, OfferRec[]>();
const bookOf = (state: SimulationWorldState): OfferRec[] => {
  let b = books.get(state);
  if (!b) books.set(state, (b = []));
  return b;
};
/** これまでの申し出（noteOffered）の数 */
export const offerCount = (state: SimulationWorldState): number => bookOf(state).length;
/** 測定の帳面：相手が申し出の表れを知覚して自分の記録に残した組（申し出た側 id → 相手 id の集合）。判断とは別に、成立時に照合するだけ */
const seenBooks = new WeakMap<SimulationWorldState, Map<number, Set<number>>>();
const seenOf = (state: SimulationWorldState): Map<number, Set<number>> => {
  let b = seenBooks.get(state);
  if (!b) seenBooks.set(state, (b = new Map()));
  return b;
};

/**
 * 申し出の表れ（MateConsent.expressOffer。申し出る側の番で 'offered' になるたび。Tick×組）。
 * inDistance＝見える距離 deedSee の内、perceived＝相手がいま知覚していた、kept＝相手の記録に残った（相手に申し出る側の記録の枠がある）
 */
export function noteOfferExpressed(state: SimulationWorldState, kind: string, offerer: WorldAgent, target: WorldAgent, inDistance: boolean, perceived: boolean, kept: boolean): void {
  bump(state, `申し出の表れ（Tick×組）:${kind}`);
  if (!inDistance) bump(state, `申し出の表れ:見える距離の外（知覚されない。Tick×組）:${kind}`);
  else if (!perceived) bump(state, `申し出の表れ:距離の内だが相手が知覚していない（Tick×組）:${kind}`);
  else if (!kept) bump(state, `申し出の表れ:知覚されたが相手の記録に枠がない（覚えない。Tick×組）:${kind}`);
  if (!kept) return;
  bump(state, `申し出の表れ:知覚されて相手が覚えた（Tick×組）:${kind}`);
  const m = seenOf(state);
  let s = m.get(offerer.id);
  if (!s) m.set(offerer.id, (s = new Set()));
  if (!s.has(target.id)) {
    s.add(target.id);
    bump(state, `申し出の表れ:知覚されて相手が覚えた（異なる組）:${kind}`);
  }
}

/** 申し出：本人の蓄積が閾値に達して申し出た（MateConsent.mateIntent）。perceived＝その時本人が相手を知覚していたか */
export function noteOffered(state: SimulationWorldState, kind: string, offerer: WorldAgent, target: WorldAgent, perceived: boolean, threshold: number): void {
  bump(state, `申し出:${kind}`);
  if (!perceived) bump(state, `知覚していない相手への申し出:${kind}`);
  const b = bookOf(state);
  for (const r of b) if (!r.done && r.offerer === offerer.id && r.target === target.id) r.done = '同じ組へ再び申し出（前の申し出は記録が消えた後）';
  b.push({ kind, offerer: offerer.id, target: target.id, tick: state.tick, threshold, done: null });
}

/**
 * 同意：本人（同意する側）の蓄積が閾値に達し、本人が相手の申し出の表れを知覚して覚えていた（MateConsent.mateIntent）。
 * 以下の照合は測定のみ（外から相手の内部を見て数える。判断へは戻さない）
 */
export function noteConsented(state: SimulationWorldState, kind: string, offerer: WorldAgent, consenter: WorldAgent, perceived: boolean, threshold: number): void {
  bump(state, `同意で成立:${kind}`);
  if (!perceived) bump(state, `知覚していない相手への同意:${kind}`);
  if (!seenOf(state).get(offerer.id)?.has(consenter.id)) bump(state, `知覚した申し出の表れなしに成立（測定の帳面と照合）:${kind}`);
  if (!consenter.bondWith.find((x) => x.id === offerer.id && x.offerSeen !== undefined)) bump(state, `成立時に本人の記録に覚えた申し出がない:${kind}`);
  // 測定のみ：成立の時点の申し出た側の内部（判断には使っていない）
  const oe = offerer.bondWith.find((x) => x.id === consenter.id);
  if (!oe || oe.offer === undefined) bump(state, `成立時（測定）:申し出た側の記録に申し出がない:${kind}`);
  if (liveBondOf(state, offerer, consenter.id) < threshold) bump(state, `成立時（測定）:申し出た側の今の蓄積が閾値未満:${kind}`);
  if (offerer.partnerId !== null) bump(state, `成立時（測定）:申し出た側に伴侶がいる:${kind}`);
  const r = bookOf(state).find((x) => !x.done && x.offerer === offerer.id && x.target === consenter.id);
  if (r) {
    r.done = '成立';
    bump(state, `申し出から同意までのTick:${kind}`, state.tick - r.tick);
  } else bump(state, `同意したが帳面に申し出がない:${kind}`);
}

/** 本人が相手の申し出の表れを覚えているが、本人の番で本人の蓄積がまだ閾値に届かなかった（Tick×組） */
export function noteBelowThreshold(state: SimulationWorldState, kind: string): void {
  bump(state, `申し出を受けている側の番:蓄積が閾値未満（Tick×組）:${kind}`);
}

/**
 * 本人が相手の申し出の表れを覚えている組で、本人の番に既存の組の条件のどれで止まったか（Tick×組。測定のみ）。
 * 呼ぶ側（AgentInteraction）が条件を評価した結果を渡す
 */
export function notePendingGate(state: SimulationWorldState, kind: string, gate: string): void {
  bump(state, `申し出を受けている側の番:${gate}（Tick×組）:${kind}`);
}

/** 終了時：申し出ごとに、成立したか・しなかった理由を分ける（測定のみ） */
export function mateConsentSummary(state: SimulationWorldState): { offers: number; byKind: Record<string, Record<string, number>> } {
  const byId = new Map<number, WorldAgent>();
  for (const a of state.agents) byId.set(a.id, a);
  const byKind: Record<string, Record<string, number>> = {};
  const b = bookOf(state);
  for (const r of b) {
    const k = (byKind[r.kind] ||= {});
    const add = (why: string): void => void (k[why] = (k[why] || 0) + 1);
    if (r.done) {
      add(r.done);
      continue;
    }
    const o = byId.get(r.offerer);
    const t = byId.get(r.target);
    if (!o && !t) add('申し出た側と相手の双方が死亡（世界から外れた）');
    else if (!o) add('申し出た側が死亡（世界から外れた）');
    else if (!t) add('相手が死亡（世界から外れた）');
    else if (o.partnerId !== null && o.partnerId === t.id) add('同じ二人が成立（帳面の申し出とは別の申し出で）');
    else if (o.partnerId !== null) add('申し出た側が別の相手と成立');
    else if (t.partnerId !== null) add('相手が別の相手と成立');
    else if (!o.bondWith.some((x) => x.id === t.id)) add('申し出の記録が押し出された（4人の枠）');
    else if (liveBondOf(state, o, t.id) < r.threshold) add('申し出が薄れた（申し出た側の今の蓄積が閾値未満）');
    else if (liveBondOf(state, t, o.id) < r.threshold) add('相手の蓄積不足（終了時）');
    else if (!t.bondWith.some((x) => x.id === o.id && x.offerSeen !== undefined)) add('相手が申し出の表れを覚えていない（終了時）');
    else if (!perceivesPerson(state, t, o)) add('相手が知覚していない（終了時）');
    else if (t.species === 'human' && o.species === 'human' && (!canBond(t, o) || !t.canConceiveWith(o))) add('体の条件（終了時。canBond・canConceiveWith）');
    else if (t.cooldown > 0 || o.cooldown > 0) add('冷却中（終了時）');
    else add('未分離（終了時に蓄積・知覚・体の条件・冷却はそろっているが未成立）');
  }
  return { offers: b.length, byKind };
}

/** 異種の成立時：申し出た側が相手の場所をどこから覚えたか（perceived＝いま知覚／held＝最後に見た場所／none＝覚えを書き換えない） */
export function noteOffererFix(state: SimulationWorldState, how: 'perceived' | 'held' | 'none'): void {
  bump(state, `成立時に申し出た側が伴侶の場所を覚えた元:${how}`);
}
