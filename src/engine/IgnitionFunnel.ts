/**
 * 着火漏斗の測定（測定器のみ。シミュレーションの判断へ戻さない。乱数を使わない）
 *
 * 潮間帯の原型 → 人型 → 意識 → 海の民のそばに佇む → 伴侶蓄積 → 伴侶 → 拠点 → 懐胎 → 混血出生、
 * および越境・残留の組と、人間同士の 距離内 → 無伴侶 → 異性 → 年齢 → 冷却 → 体の余裕 → 蓄積 → 伴侶 → 拠点 → 懐胎 → 出生 を、
 * 段ごとに延べティックと異なる組で数える。件数は EmergenceMeter.causal（ign: / hum:）へ、組ごとの記録はここに持つ。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { noteCausal } from './EmergenceMeter';
import { RIDGE_BANDS, SEA_BANDS } from './NativeMetabolism';
import { nearestInBands } from '../models/Geography';

/** 組ごとの記録：最初に段へ入ったティック・延べティック・最も深く進んだ段・伴侶形成の蓄積の最大 */
export interface PairFunnel {
  first: number;
  ticks: number;
  deepest: number;
  maxBond: number;
}

export interface IgnitionRecord {
  /** 段ごとの異なる組（キー：段名 → 組のキー） */
  stagePairs: Map<string, Set<string>>;
  /** 組ごとの記録（種別:組のキー） */
  pairs: Map<string, PairFunnel>;
  /** 意識を得た山の民の、佇む間に最も近づいた海の民との距離（id → 最小距離、m） */
  lingerMin: Map<number, number>;
}

const records = new WeakMap<SimulationWorldState, IgnitionRecord>();

export function ignitionOf(state: SimulationWorldState): IgnitionRecord {
  let r = records.get(state);
  if (!r) {
    r = { stagePairs: new Map(), pairs: new Map(), lingerMin: new Map() };
    records.set(state, r);
  }
  return r;
}

const pairKey = (a: WorldAgent, b: WorldAgent): string => (a.id < b.id ? `${a.id}-${b.id}` : `${b.id}-${a.id}`);

/** 組がある段に入った（延べティックと異なる組を数える） */
export function notePairStage(state: SimulationWorldState, prefix: string, stage: string, depth: number, a: WorldAgent, b: WorldAgent): void {
  const r = ignitionOf(state);
  const key = pairKey(a, b);
  const name = `${prefix}:${stage}`;
  noteCausal(state, `${name}:延べTick`);
  let s = r.stagePairs.get(name);
  if (!s) r.stagePairs.set(name, (s = new Set()));
  s.add(key);
  const pk = `${prefix}:${key}`;
  let p = r.pairs.get(pk);
  if (!p) r.pairs.set(pk, (p = { first: state.tick, ticks: 0, deepest: 0, maxBond: 0 }));
  if (depth === 0) p.ticks++;
  if (depth > p.deepest) p.deepest = depth;
}

/** 組の伴侶形成の蓄積（相手ごとの記録の今の値） */
export function notePairBond(state: SimulationWorldState, prefix: string, a: WorldAgent, b: WorldAgent, v: number): void {
  const p = ignitionOf(state).pairs.get(`${prefix}:${pairKey(a, b)}`);
  if (p && v > p.maxBond) p.maxBond = v;
}

/** 段ごとの異なる組の数（測定用） */
export function stagePairCounts(state: SimulationWorldState): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, s] of ignitionOf(state).stagePairs) out[k] = s.size;
  return out;
}

/** 組の蓄積の最大の分布（測定用。prefix ごと） */
export function bondMaxDistribution(state: SimulationWorldState, prefix: string, edges: number[]): number[] {
  const bins = new Array(edges.length + 1).fill(0);
  for (const [k, p] of ignitionOf(state).pairs) {
    if (!k.startsWith(`${prefix}:`) || p.maxBond <= 0) continue;
    let i = 0;
    while (i < edges.length && p.maxBond >= edges[i]) i++;
    bins[i]++;
  }
  return bins;
}

/** 件数だけの段（個体の段：原型・人型・意識など） */
export function noteIgnition(state: SimulationWorldState, key: string, n = 1): void {
  noteCausal(state, `ign:${key}`, n);
}

/** 意識を得た山の民が佇む間の、海の民への最も近い距離（m） */
export function noteLingerDistance(state: SimulationWorldState, a: WorldAgent, meters: number): void {
  const r = ignitionOf(state);
  const old = r.lingerMin.get(a.id);
  if (old === undefined || meters < old) r.lingerMin.set(a.id, meters);
}

/* ───────────── 結ばれた異種の組の行き先・意識の主の死（測定のみ。判断には戻さない） ───────────── */

/** 亡くなった個体の状態（死因は測定器の分け方：濁り・霧化・寿命・傷・飢え・体力が尽きた） */
export interface DeathInfo {
  species: string;
  cause: string;
  cycleState: string;
  satiety: number;
  energy: number;
  ageRatio: number;
  noise: number;
  foraging: boolean;
  tick: number;
}

export interface BondedPair {
  hl: number;
  ab: number;
  start: number;
  /** 成立時に双方が子を持てる年齢だったか */
  fertileAtStart: boolean;
  conceived: number;
  born: number;
  /** 結末（未決なら null）：出生・片方の死など */
  end: string | null;
  death: DeathInfo | null;
  /** 片方が亡くなった時に懐胎していたか */
  gestatingAtDeath: boolean;
}

/** 影響圏内の接触の持続（組ごと。測定のみ） */
interface ContactRec {
  /** 種族の組（id の小さい側→大きい側の種族を並べ替えたもの）、または「意識直後の異種」 */
  cat: string;
  total: number;
  run: number;
  maxRun: number;
  last: number;
}

interface PairBook {
  contacts: Map<string, ContactRec>;
  pairs: Map<string, BondedPair>;
  /** 意識の主（海の民 id → 主になったティックと山の民 id） */
  masters: Map<number, { tick: number; hl: number }>;
  masterDeaths: (DeathInfo & { sinceMaster: number; hlLingering: boolean; bonded: boolean })[];
  foragers: Set<number>;
  /** 時点ごとの身体の記録（食料値・体力・自分の食料帯までの距離 m）。測定のみ */
  snaps: Map<string, { sat: number[]; en: number[]; dist: number[] }>;
}
const books = new WeakMap<SimulationWorldState, PairBook>();
export function pairBookOf(state: SimulationWorldState): PairBook {
  let b = books.get(state);
  if (!b) books.set(state, (b = { contacts: new Map(), pairs: new Map(), masters: new Map(), masterDeaths: [], foragers: new Set(), snaps: new Map() }));
  return b;
}

/** 測定器の死因の分け方（海・山の民の終わりの条件と同じ順） */
export function deathInfoOf(state: SimulationWorldState, a: WorldAgent): DeathInfo {
  let cause = 'その他';
  if (a.species === 'abyssal' && a.noise >= 98) cause = '濁り（沈殿）';
  else if (a.etherealness >= 100) cause = '霧化';
  else if (a.age >= a.maxAge) cause = '寿命';
  else if (a.energy <= 0 && state.tick - Math.max(a.lastWoundTick, a.lastThreatHitTick) <= 20) cause = '傷';
  else if (a.energy <= 0 && a.satiety < 15) cause = '飢え（食料値15未満で体力が尽きた）';
  else if (a.energy <= 0) cause = '体力が尽きた（食料値15以上）';
  return { species: a.species, cause, cycleState: a.cycleState, satiety: a.satiety, energy: a.energy, ageRatio: a.age / Math.max(1, a.maxAge), noise: a.noise, foraging: a.forage !== null, tick: state.tick };
}

/** 自分の食料帯（海の民は SEA_BANDS、山の民は稜線 RIDGE_BANDS。地形から引く帯域）の最も近い所までの直線の距離（m） */
export function bandDistanceM(state: SimulationWorldState, a: WorldAgent): number {
  const bands = a.species === 'abyssal' ? SEA_BANDS : a.species === 'highlander' ? RIDGE_BANDS : null;
  if (!bands) return 0;
  const p = nearestInBands(a.x, a.y, bands);
  return Math.hypot(p.x - a.x, p.y - a.y) * state.scale.sizeM;
}

/** 帰還・採食の区分（反抗者／通常・伴侶あり／なし。測定のみ） */
export function retClassOf(a: WorldAgent, partnered = a.partnerId !== null): string {
  return `${a.isRebel ? '反抗者' : '通常'}・${partnered ? '伴侶あり' : '伴侶なし'}`;
}

/** 時点の身体の記録（測定のみ） */
export function noteSnapshot(state: SimulationWorldState, label: string, a: WorldAgent): void {
  const m = pairBookOf(state).snaps;
  let s = m.get(label);
  if (!s) m.set(label, (s = { sat: [], en: [], dist: [] }));
  s.sat.push(a.satiety);
  s.en.push(a.energy);
  s.dist.push(bandDistanceM(state, a));
}

export function noteBonded(state: SimulationWorldState, hl: WorldAgent, ab: WorldAgent): void {
  noteSnapshot(state, '結ばれた時:海の民', ab);
  noteSnapshot(state, '結ばれた時:山の民', hl);
  pairBookOf(state).pairs.set(pairKey(hl, ab), { hl: hl.id, ab: ab.id, start: state.tick, fertileAtStart: hl.canConceiveWith(ab), conceived: -1, born: -1, end: null, death: null, gestatingAtDeath: false });
}

export function noteBondedEvent(state: SimulationWorldState, a: WorldAgent, b: WorldAgent, ev: 'conceived' | 'born'): void {
  const p = pairBookOf(state).pairs.get(pairKey(a, b));
  if (!p || p.end) return;
  if (ev === 'conceived' && p.conceived < 0) p.conceived = state.tick;
  if (ev === 'born') {
    p.born = state.tick;
    p.end = '出生';
  }
}

export function noteMaster(state: SimulationWorldState, abyssalId: number, hl: WorldAgent): void {
  const m = pairBookOf(state).masters;
  if (!m.has(abyssalId)) m.set(abyssalId, { tick: state.tick, hl: hl.id });
}

/** 海・山の民が亡くなる直前（FateAndMortalityProcessor から）：結ばれた組の結末と、意識の主の死を記録する */
export function noteFunnelDeath(state: SimulationWorldState, a: WorldAgent): void {
  const book = pairBookOf(state);
  if (a.forage) {
    noteCausal(state, 'forage:戻れなかった:採食の往復の途中で亡くなった');
    noteCausal(state, `ret:${retClassOf(a)}:途中の死:${a.forage.reached < 0 ? '食料帯に着く前' : a.forage.fed < 0 ? '着いて線まで戻る前' : '結ばれた場所へ戻る途中'}:${deathInfoOf(state, a).cause}`);
  }
  if (a.homeward) noteCausal(state, `ret:${retClassOf(a)}:途中の死:${a.homeward.reached < 0 ? '食料帯に着く前' : '着いて線まで戻る前'}:${deathInfoOf(state, a).cause}`);
  // 区分の定義の確認（測定のみ）：「ret:<区分>:途中の死」の区分は亡くなった時の区分。帰還を始めた時の区分と並べる
  if (a.homeward) noteCausal(state, `retdef:途中の死:開始時${a.homeward.startCls}→死亡時${retClassOf(a)}:${a.homeward.reached < 0 ? '食料帯に着く前' : '着いて線まで戻る前'}`);
  if (a.homeward) {
    const h = a.homeward;
    const cause = deathInfoOf(state, a).cause;
    if (h.reached < 0) {
      noteCausal(state, `home:届かなかった:帰る途中で亡くなった:${cause}`);
      noteSnapshot(state, '帰る途中で亡くなった時', a);
    } else noteCausal(state, `home:着いた後、食欲の線まで戻る前に亡くなった:${cause}${h.ate > 0 ? '（食べた）' : '（食べられなかった）'}`);
  }
  if (a.partnerId !== null) {
    for (const p of book.pairs.values()) {
      if (p.end || (p.hl !== a.id && p.ab !== a.id) || (p.hl !== a.partnerId && p.ab !== a.partnerId)) continue;
      p.end = `${a.species === 'highlander' ? '山の民' : '海の民'}が亡くなった`;
      p.death = deathInfoOf(state, a);
      const partner = state.agents.find((x) => x.id === a.partnerId);
      p.gestatingAtDeath = a.gestationTimer > 0 || (partner?.gestationTimer ?? 0) > 0;
    }
  }
  const m = book.masters.get(a.id);
  if (m) {
    const hl = state.agents.find((x) => x.id === m.hl);
    book.masterDeaths.push({ ...deathInfoOf(state, a), sinceMaster: state.tick - m.tick, hlLingering: !!hl && hl.genesis === 'conscious' && hl.partnerId === null, bonded: !!hl && hl.partnerId === a.id });
    book.masters.delete(a.id);
  }
}

export function noteForager(state: SimulationWorldState, a: WorldAgent): void {
  pairBookOf(state).foragers.add(a.id);
  noteSnapshot(state, '採食開始', a);
}

function bumpContact(book: PairBook, key: string, cat: string, tick: number): void {
  let r = book.contacts.get(key);
  if (!r) book.contacts.set(key, (r = { cat, total: 0, run: 0, maxRun: 0, last: -2 }));
  if (r.last === tick) return;
  r.run = r.last === tick - 1 ? r.run + 1 : 1;
  r.maxRun = Math.max(r.maxRun, r.run);
  r.total++;
  r.last = tick;
}

/** 影響圏内にいた組を1ティック数える（id の小さい側の影響圏で。測定のみ） */
export function noteContact(state: SimulationWorldState, a: WorldAgent, b: WorldAgent): void {
  const book = pairBookOf(state);
  const key = `${a.id}:${b.id}`;
  bumpContact(book, key, [a.species, b.species].sort().join('×'), state.tick);
  const hl = a.species === 'highlander' ? a : b.species === 'highlander' ? b : null;
  const ab = a.species === 'abyssal' ? a : b.species === 'abyssal' ? b : null;
  if (hl && ab && hl.genesis === 'conscious') bumpContact(book, `ign:${key}`, '意識直後の異種', state.tick);
}

/** 接触の持続の要約：区分ごとの延べTick・異なる組・組ごとの延べTickと最長の連続の分布と最大 */
export function contactSummary(state: SimulationWorldState, edges: number[]): Record<string, { ticks: number; pairs: number; totalBins: number[]; runBins: number[]; maxTotal: number; maxRun: number }> {
  const out: Record<string, { ticks: number; pairs: number; totalBins: number[]; runBins: number[]; maxTotal: number; maxRun: number }> = {};
  const bin = (v: number): number => { let i = 0; while (i < edges.length && v >= edges[i]) i++; return i; };
  for (const r of pairBookOf(state).contacts.values()) {
    const o = (out[r.cat] ??= { ticks: 0, pairs: 0, totalBins: new Array(edges.length + 1).fill(0), runBins: new Array(edges.length + 1).fill(0), maxTotal: 0, maxRun: 0 });
    o.ticks += r.total;
    o.pairs++;
    o.totalBins[bin(r.total)]++;
    o.runBins[bin(r.maxRun)]++;
    o.maxTotal = Math.max(o.maxTotal, r.total);
    o.maxRun = Math.max(o.maxRun, r.maxRun);
  }
  return out;
}
