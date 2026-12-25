/**
 * 関係記憶と注意の測定（測定器のみ。シミュレーションの判断へ戻さない。乱数を使わない）
 *
 * 実際に接触した相手の記憶（bondWith）が、本人の注意・接近・再接触へ戻ったかを、生の件数で読めるようにする。
 *  - 蓄積の更新：方向別（山の民→海の民・海の民→山の民・人間→人間）の回数と増分、同じ Tick に蓄積した候補の数、押し出し
 *  - 接触の一続き（連続して蓄積した Tick）：組（本人→相手）ごとの延べ Tick・再接触・再接触の前に注意がその相手だったか
 *  - 接触の終わり：その Tick に観測できる状態で分けた終了理由（推測で断定しない。当てはまらなければ「不明」）
 *  - 注意が行動を変えた件数：接近の相手の分類・越境中の行き先・帰還や生理で注意を抑えた件数・見えていない相手の現在位置を使った件数
 * 件数は EmergenceMeter.causal（attn: / rel:）へ、組ごとの記録はここに持つ。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { noteCausal } from './EmergenceMeter';
import { canBond } from './PopulationCarryingCapacity';
import type { Attention } from './Attention';

const SP: Record<string, string> = { human: '人間', highlander: '山の民', abyssal: '海の民' };
const sp = (a: WorldAgent): string => SP[a.species] ?? a.species;

/** 佇む長さ（AgentBehavior.CONSCIOUS_LINGER と同じ値。測定の分類にだけ使う） */
const LINGER_TICKS = 70;

interface Ep {
  s: number;
  e: number;
  /** 終わった時点で、本人の注意がその相手だったか */
  attEnd: boolean;
  /** 終了理由（まだ続いていれば null） */
  why: string | null;
  /** この後にまた同じ相手へ蓄積したか（再接触） */
  recontact: boolean;
}

interface Rec {
  a: number;
  b: number;
  dir: string;
  eps: Ep[];
  ticks: number;
  last: number;
  maxV: number;
  open: boolean;
  /** 最後に蓄積した時の海の民の cycleState・山の民の genesis（終了理由の分類用） */
  abCycle: string;
}

interface Book {
  recs: Map<string, Rec>;
  open: Set<Rec>;
  /** 本人ごとに、今のティックに蓄積した相手の数 */
  cand: Map<number, { tick: number; n: number; sp: string }>;
  candDist: Map<string, number[]>;
  dirs: Map<string, { upd: number; gain: number; pushed: number }>;
  gaps: number[];
  lastAtt: Map<number, { id: number; tick: number }>;
}
const books = new WeakMap<SimulationWorldState, Book>();
function bookOf(state: SimulationWorldState): Book {
  let b = books.get(state);
  if (!b) books.set(state, (b = { recs: new Map(), open: new Set(), cand: new Map(), candDist: new Map(), dirs: new Map(), gaps: [], lastAtt: new Map() }));
  return b;
}

/** 注意対象がいた Tick（本人の種族・注意の種類・見えているか） */
export function noteAttention(state: SimulationWorldState, a: WorldAgent, att: Attention): void {
  noteCausal(state, `attn:注意対象がいたTick:${sp(a)}:${att.kind === 'master' ? '主' : '蓄積中の相手'}:${att.visible ? '見えている' : att.has ? '見えていない（最後に見た場所あり）' : '見えていない（見た記録なし）'}`);
  bookOf(state).lastAtt.set(a.id, { id: att.id, tick: state.tick });
}

const bumpDist = (m: Map<string, number[]>, k: string, i: number): void => {
  let v = m.get(k);
  if (!v) m.set(k, (v = [0, 0, 0, 0]));
  v[Math.min(3, i - 1)]++;
};

/** 蓄積の更新1回（本人 a が相手 o へ gain を足し、今の値が v）。MateBonds.addBondProgress から */
export function noteBondUpdate(state: SimulationWorldState, a: WorldAgent, o: WorldAgent, gain: number, v: number, pushedOut: boolean): void {
  const B = bookOf(state);
  const dir = `${sp(a)}→${sp(o)}`;
  const d = B.dirs.get(dir) ?? { upd: 0, gain: 0, pushed: 0 };
  d.upd++;
  d.gain += gain;
  if (pushedOut) d.pushed++;
  B.dirs.set(dir, d);
  // 同じ Tick に蓄積した候補の数（本人ごと）
  const c = B.cand.get(a.id);
  if (c && c.tick === state.tick) c.n++;
  else {
    if (c) bumpDist(B.candDist, c.sp, c.n);
    B.cand.set(a.id, { tick: state.tick, n: 1, sp: sp(a) });
  }
  // 接触の一続き
  const key = `${a.id}>${o.id}`;
  let r = B.recs.get(key);
  if (!r) B.recs.set(key, (r = { a: a.id, b: o.id, dir, eps: [], ticks: 0, last: -9, maxV: 0, open: false, abCycle: '' }));
  if (r.last === state.tick) return;
  if (!(r.open && r.last === state.tick - 1)) {
    // 新しい一続き。前の一続きがあれば再接触
    const prev = r.eps[r.eps.length - 1];
    if (prev) {
      prev.recontact = true;
      B.gaps.push(state.tick - r.last - 1);
      noteCausal(state, `rel:再接触:${dir}`);
      const att = B.lastAtt.get(a.id);
      noteCausal(state, `rel:再接触:${dir}:直前の注意が${att && att.id === o.id && att.tick >= state.tick - 1 ? 'その相手だった' : 'その相手ではなかった'}`);
    }
    r.eps.push({ s: state.tick, e: state.tick, attEnd: false, why: null, recontact: false });
    r.open = true;
    B.open.add(r);
    noteCausal(state, `rel:接触の一続きの始まり:${dir}`);
  }
  r.eps[r.eps.length - 1].e = state.tick;
  r.last = state.tick;
  r.ticks++;
  r.maxV = Math.max(r.maxV, v);
  const ab = a.species === 'abyssal' ? a : o.species === 'abyssal' ? o : null;
  const hl = a.species === 'highlander' ? a : o.species === 'highlander' ? o : null;
  r.abCycle = `${ab ? ab.cycleState : '-'}|${hl ? hl.genesis : '-'}`;
}

/** 毎ティックの終わり：このティックに蓄積されなかった開いた一続きを閉じ、観測できる状態で終了理由を付ける */
export function sweepRelations(state: SimulationWorldState): void {
  const B = bookOf(state);
  if (B.open.size === 0) return;
  let byId: Map<number, WorldAgent> | null = null;
  const get = (id: number): WorldAgent | undefined => (byId ??= new Map(state.agents.map((x) => [x.id, x]))).get(id);
  for (const r of B.open) {
    if (r.last >= state.tick) continue;
    B.open.delete(r);
    r.open = false;
    const ep = r.eps[r.eps.length - 1];
    const att = B.lastAtt.get(r.a);
    ep.attEnd = !!att && att.id === r.b && att.tick >= r.last;
    ep.why = endReason(state, r, get(r.a), get(r.b));
    noteCausal(state, `rel:接触の一続きの終わり:${r.dir}:${ep.why}`);
  }
}

/** そのティックに観測できる状態から終了理由を分ける（順に見て、最初に当てはまったもの。当てはまらなければ不明） */
function endReason(state: SimulationWorldState, r: Rec, A: WorldAgent | undefined, B: WorldAgent | undefined): string {
  if (!A || !B) return '死（本人か相手が世界にいない）';
  if (A.partnerId !== null || B.partnerId !== null) return '資格喪失：伴侶ができた';
  if (A.cooldown > 0 || B.cooldown > 0) return '資格喪失：出産後の冷却';
  if (A.formerHuman || B.formerHuman) return '資格喪失：元人間';
  if (A.species === 'human' && B.species === 'human' && !canBond(A, B)) return '資格喪失：体の余裕（食料値）';
  const hl = A.species === 'highlander' ? A : B.species === 'highlander' ? B : null;
  const ab = A.species === 'abyssal' ? A : B.species === 'abyssal' ? B : null;
  if (hl && (hl.genesis !== 'conscious' || hl.genesisTimer >= LINGER_TICKS)) return '佇み終了・登り';
  if (ab) {
    if (ab.homeward) return ab.homeward.reason === '潮が引いた' ? '潮・帰還（潮が引いて帰ろうとしている）' : '生理・帰還（生理の線で帰ろうとしている）';
    if (ab.forage) return '生理・採食の往復';
    if (r.abCycle.split('|')[0] !== 'home' && ab.cycleState === 'home') return '潮・越境が終わり故郷の周期へ';
  }
  const k = 1600 / state.scale.sizeM;
  if (Math.hypot(A.x - B.x, A.y - B.y) > Math.min(0.085 * k, 0.075 * Math.sqrt(Math.max(0.1, A.scaleFactor)) * k)) return '範囲外へ移動したその他';
  return '不明（観測できる状態では理由が分からない）';
}

/** W 接近を抑えた（本人に注意対象の候補がいた時だけ数える） */
export function noteApproachHeld(state: SimulationWorldState, _a: WorldAgent, att: Attention | null, heldBy: string): void {
  if (att) noteCausal(state, `attn:帰還・生理で注意を抑えた:接近:${heldBy}`);
}

/** W 接近が実際に効いた時：相手の分類と、注意が一般の最強引力の相手を変えたか */
export function noteApproachUsed(state: SimulationWorldState, a: WorldAgent, att: Attention | null, other: WorldAgent, plain: WorldAgent | null): void {
  const isAtt = !!att && att.id === other.id;
  const cls = isAtt ? (att!.kind === 'master' ? '覚えた主' : '蓄積中の注意対象') : a.bondWith.some((e) => e.id === other.id) ? '蓄積中だが注意対象でない相手' : '無関係な相手';
  noteCausal(state, `attn:接近の相手:${sp(a)}:${cls}`);
  if (isAtt && plain && plain.id !== other.id) noteCausal(state, `attn:接近:注意が一般の最強引力の相手を変えたTick:${sp(a)}`);
}

/** 山の民の佇み・主の追い：見えている注意対象へ向けたティック */
export function noteLingerAttention(state: SimulationWorldState, kind: string): void {
  noteCausal(state, `attn:滞留:${kind}`);
}

/** 海の民の越境中（place を渡せば故郷の周期）の行き先（本人の今いる所から帯へ＝関係記憶なし（2026-12-20 その12 までは id と tick の固定式）／見えている注意対象／最後に見た場所） */
export function noteExcursionDestination(state: SimulationWorldState, a: WorldAgent, src: '本人の今いる所から帯へ' | '見えている注意対象' | '最後に見た場所', att: Attention | null, place = '越境先'): void {
  noteCausal(state, `attn:${place}:${src}`);
  if (!att) return;
  const e = a.bondWith.find((x) => x.id === att.id);
  if (e) {
    const v = e.v * Math.exp(-(state.tick - e.t) / 1000);
    noteCausal(state, `attn:${place}の基準になった蓄積の今の値:${v < 0.01 ? '<0.01' : v < 0.1 ? '0.01〜0.1' : v < 1 ? '0.1〜1' : v < 5 ? '1〜5' : '5以上'}`);
  }
  if (src !== '最後に見た場所') return;
  // 見えていない相手の現在位置を使っていないことの確認（測定のみ：判断には使わない）。使った場所が bondWith の最後に見た場所と違えば違反
  const used = a.bondWith.find((x) => x.id === att.id);
  if (used && (used.x !== att.x || used.y !== att.y)) noteCausal(state, 'attn:見えていない相手の現在位置を行動に使った');
  const truth = state.agents.find((x) => x.id === att.id);
  noteCausal(state, `attn:見えていない時の確認:最後に見た場所と相手の実際の現在位置は${!truth ? '比べられない（相手が世界にいない）' : Math.hypot(truth.x - att.x, truth.y - att.y) > 1e-9 ? '違った（区別できた）' : '同じだった（区別できない）'}`);
}

/** 帰還・生理で注意を抑えた（海の民の越境中・故郷の周期に注意対象の候補がいたが、帰還が先だった） */
export function noteExcursionHeld(state: SimulationWorldState, a: WorldAgent, why: string, place = '越境先'): void {
  if (a.bondWith.length > 0) noteCausal(state, `attn:帰還・生理で注意を抑えた:${place}:${why}`);
}

export interface RelationSummary {
  edges: number[];
  dirs: Record<string, { upd: number; gain: number; pushed: number; pairs: number; pairTicksBins: number[]; pairTicksMax: number; episodes: number; pairsRecontact: number; recontacts: number; maxVBins: number[] }>;
  gapEdges: number[];
  gapBins: number[];
  ends: Record<string, { n: number; attended: number; recontacted: number }>;
  candDist: Record<string, number[]>;
  open: number;
}

/** 実行全体の要約（測定用） */
export function relationSummary(state: SimulationWorldState): RelationSummary {
  const B = bookOf(state);
  const edges = [2, 6, 21, 101, 501];
  const vEdges = [1, 5, 10, 15, 20];
  const bin = (v: number, es: number[]): number => {
    let i = 0;
    while (i < es.length && v >= es[i]) i++;
    return i;
  };
  const dirs: RelationSummary['dirs'] = {};
  for (const [k, d] of B.dirs) dirs[k] = { ...d, pairs: 0, pairTicksBins: new Array(edges.length + 1).fill(0), pairTicksMax: 0, episodes: 0, pairsRecontact: 0, recontacts: 0, maxVBins: new Array(vEdges.length + 1).fill(0) };
  const ends: RelationSummary['ends'] = {};
  for (const r of B.recs.values()) {
    const o = dirs[r.dir];
    o.pairs++;
    o.pairTicksBins[bin(r.ticks, edges)]++;
    o.pairTicksMax = Math.max(o.pairTicksMax, r.ticks);
    o.episodes += r.eps.length;
    if (r.eps.length >= 2) o.pairsRecontact++;
    o.recontacts += Math.max(0, r.eps.length - 1);
    o.maxVBins[bin(r.maxV, vEdges)]++;
    for (const ep of r.eps) {
      if (!ep.why) continue;
      const e = (ends[`${r.dir}／${ep.why}`] ??= { n: 0, attended: 0, recontacted: 0 });
      e.n++;
      if (ep.attEnd) e.attended++;
      if (ep.recontact) e.recontacted++;
    }
  }
  // まだ今のティックに数え終わっていない本人ごとの候補数を足す
  const cd = new Map([...B.candDist].map(([k, v]) => [k, v.slice()] as [string, number[]]));
  for (const c of B.cand.values()) bumpDist(cd, c.sp, c.n);
  const gapEdges = [2, 6, 21, 101, 501];
  const gapBins = new Array(gapEdges.length + 1).fill(0);
  for (const g of B.gaps) gapBins[bin(g, gapEdges)]++;
  return { edges, dirs, gapEdges, gapBins, ends, candDist: Object.fromEntries(cd), open: B.open.size };
}
