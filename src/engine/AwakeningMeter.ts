/**
 * 意識成立までの接触と、意識の主（記憶対象）の取りこぼしの切り分け（測定専用。判断・移動・主の選定へ戻さない。乱数を使わない）
 *
 * 人型の山の民は、潮珀の結節か海の民に触れている間（既存の意識接触距離 AWARENESS_TOUCH 以内）に意識が満ちる。
 * 意識が満ちたティックに最も近かった結節か海の民が記憶対象（主か場所）になる。その決め方は変えない。
 * ここでは、意識が満ちるまでに触れていた内訳（結節のみ／海の民のみ／両方／どちらでもない）と、
 * 意識が満ちたティックの状況（同時接触・最寄りまでの距離と差・対象結節の由来と吐き手）を数える。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { ShiohakuNode } from '../models/types';
import { noteCausal } from './EmergenceMeter';

interface Touch {
  node: number;
  ab: number;
  both: number;
  neither: number;
  /** 触れた結節ごと・海の民ごとの延べ Tick（最も長く触れた相手を測るため） */
  nodeBy: Map<ShiohakuNode, number>;
  abBy: Map<number, number>;
}

export interface Awakened {
  tick: number;
  /** 記憶対象：master＝海の民／node＝潮珀の結節／none */
  kind: 'master' | 'node' | 'none';
  /** 意識が満ちたティックに、結節にも海の民にも意識接触距離以内で触れていたか */
  simultaneous: boolean;
  /** 最寄りの結節・最寄りの海の民までの距離（m。いなければ null） */
  dNodeM: number | null;
  dAbM: number | null;
  /** 触れていた延べ Tick（結節のみ／海の民のみ／両方／どちらでもない） */
  touch: { node: number; ab: number; both: number; neither: number };
  /** 記憶対象が結節の時：その結節の由来・吐き手がいるか・吐き手が生きているか・今の吐き手との距離（m） */
  origin: string | null;
  shedder: 'なし' | '生きている' | '亡くなった';
  shedderDistM: number | null;
  /** 最も長く触れた相手（結節か海の民）が記憶対象と同じか */
  longestIsTarget: boolean | null;
  /** 最も長く触れた相手の種類 */
  longestKind: 'node' | 'abyssal' | 'なし';
}

interface Book {
  per: Map<number, Touch>;
  rows: Awakened[];
}
const books = new WeakMap<SimulationWorldState, Book>();
function bookOf(state: SimulationWorldState): Book {
  let b = books.get(state);
  if (!b) books.set(state, (b = { per: new Map(), rows: [] }));
  return b;
}

export interface NearTouch {
  /** 最寄りの結節と距離（正規化座標。いなければ null／Infinity） */
  node: ShiohakuNode | null;
  dNode: number;
  ab: WorldAgent | null;
  dAb: number;
}

/** 人型の山の民の1ティック：結節・海の民のそれぞれに意識接触距離以内で触れていたか（touch は意識接触距離、正規化座標） */
export function noteHumanoidTick(state: SimulationWorldState, h: WorldAgent, n: NearTouch, touch: number): void {
  const B = bookOf(state);
  let t = B.per.get(h.id);
  if (!t) B.per.set(h.id, (t = { node: 0, ab: 0, both: 0, neither: 0, nodeBy: new Map(), abBy: new Map() }));
  const tn = n.dNode <= touch;
  const ta = n.dAb <= touch;
  const k = tn && ta ? 'both' : tn ? 'node' : ta ? 'ab' : 'neither';
  t[k]++;
  noteCausal(state, `awk:接触Tick:${k === 'both' ? '結節と海の民の両方' : k === 'node' ? '結節のみ' : k === 'ab' ? '海の民のみ' : 'どちらにも触れていない'}`);
  if (tn && n.node) t.nodeBy.set(n.node, (t.nodeBy.get(n.node) ?? 0) + 1);
  if (ta && n.ab) t.abBy.set(n.ab.id, (t.abBy.get(n.ab.id) ?? 0) + 1);
}

/** 意識が満ちたティックの記録（記憶対象の決め方は変えない。target は AgentBehavior が選んだ結節か海の民） */
export function noteAwakened(state: SimulationWorldState, h: WorldAgent, n: NearTouch, touch: number, target: ShiohakuNode | WorldAgent | null): void {
  const B = bookOf(state);
  const t = B.per.get(h.id) ?? { node: 0, ab: 0, both: 0, neither: 0, nodeBy: new Map(), abBy: new Map() };
  const m = state.scale.sizeM;
  const isAb = !!target && 'species' in target;
  const node = target && !isAb ? (target as ShiohakuNode) : null;
  // 最も長く触れた相手
  let longest: ShiohakuNode | number | null = null;
  let longestN = 0;
  let longestKind: Awakened['longestKind'] = 'なし';
  for (const [nd, c] of t.nodeBy) if (c > longestN) ((longest = nd), (longestN = c), (longestKind = 'node'));
  for (const [id, c] of t.abBy) if (c > longestN) ((longest = id), (longestN = c), (longestKind = 'abyssal'));
  let shedder: Awakened['shedder'] = 'なし';
  let shedderDistM: number | null = null;
  if (node && node.shedBy !== undefined) {
    const s = state.agents.find((x) => x.id === node.shedBy);
    shedder = s ? '生きている' : '亡くなった';
    if (s) shedderDistM = Math.hypot(s.x - h.x, s.y - h.y) * m;
  }
  const row: Awakened = {
    tick: state.tick,
    kind: !target ? 'none' : isAb ? 'master' : 'node',
    simultaneous: n.dNode <= touch && n.dAb <= touch,
    dNodeM: Number.isFinite(n.dNode) ? n.dNode * m : null,
    dAbM: Number.isFinite(n.dAb) ? n.dAb * m : null,
    touch: { node: t.node, ab: t.ab, both: t.both, neither: t.neither },
    origin: node ? (node.origin ?? '不明') : null,
    shedder,
    shedderDistM,
    longestIsTarget: longestKind === 'なし' || !target ? null : isAb ? longestKind === 'abyssal' && longest === (target as WorldAgent).id : longestKind === 'node' && longest === node,
    longestKind,
  };
  B.rows.push(row);
  B.per.delete(h.id);
  noteCausal(state, `awk:意識が満ちた:記憶対象:${row.kind === 'master' ? '主（海の民）' : row.kind === 'node' ? '場所（結節）' : 'なし'}`);
  if (row.simultaneous) noteCausal(state, `awk:意識が満ちた:結節と海の民に同時に触れていた:記憶対象は${row.kind === 'master' ? '海の民' : row.kind === 'node' ? '結節' : 'なし'}`);
  if (row.origin) noteCausal(state, `awk:意識が満ちた:対象結節の由来:${row.origin}`);
  if (node) noteCausal(state, `awk:意識が満ちた:対象結節の吐き手:${shedder}`);
}

const q = (xs: number[], p: number): number | null => (xs.length ? xs[Math.min(xs.length - 1, Math.floor(xs.length * p))] : null);
const dist = (xs: (number | null)[]): { n: number; p10: number | null; p50: number | null; p90: number | null; max: number | null } => {
  const v = xs.filter((x): x is number => x !== null).sort((a, b) => a - b);
  return { n: v.length, p10: q(v, 0.1), p50: q(v, 0.5), p90: q(v, 0.9), max: v.length ? v[v.length - 1] : null };
};

/** 実行全体の要約（測定用） */
export function awakeningSummary(state: SimulationWorldState): {
  rows: number;
  kinds: Record<string, number>;
  simultaneous: number;
  simultaneousKinds: Record<string, number>;
  simDiffM: ReturnType<typeof dist>;
  /** 同時接触かどうかによらず、最寄りの結節と最寄りの海の民までの距離の差（結節−海の民。負なら結節のほうが近い）m */
  diffSignedM: ReturnType<typeof dist>;
  diffAbsM: ReturnType<typeof dist>;
  dNodeM: ReturnType<typeof dist>;
  dAbM: ReturnType<typeof dist>;
  origins: Record<string, number>;
  shedders: Record<string, number>;
  shedderDistM: ReturnType<typeof dist>;
  touchTotals: { node: number; ab: number; both: number; neither: number };
  touchBy: Record<string, { n: number; node: ReturnType<typeof dist>; ab: ReturnType<typeof dist>; neither: ReturnType<typeof dist> }>;
  longest: Record<string, number>;
  nodesNow: Record<string, number>;
  nodesNowShed: Record<string, number>;
} {
  const B = bookOf(state);
  const tally = (xs: string[]): Record<string, number> => xs.reduce<Record<string, number>>((r, k) => ((r[k] = (r[k] ?? 0) + 1), r), {});
  const rows = B.rows;
  const sim = rows.filter((r) => r.simultaneous);
  const sum = (k: 'node' | 'ab' | 'both' | 'neither'): number => rows.reduce((x, r) => x + r.touch[k], 0);
  const byKind = (k: string) => rows.filter((r) => r.kind === k);
  const touchBy = Object.fromEntries(
    ['master', 'node', 'none'].map((k) => {
      const rs = byKind(k);
      return [k, { n: rs.length, node: dist(rs.map((r) => r.touch.node)), ab: dist(rs.map((r) => r.touch.ab)), neither: dist(rs.map((r) => r.touch.neither)) }];
    })
  );
  return {
    rows: rows.length,
    kinds: tally(rows.map((r) => r.kind)),
    simultaneous: sim.length,
    simultaneousKinds: tally(sim.map((r) => r.kind)),
    diffSignedM: dist(rows.map((r) => (r.dNodeM !== null && r.dAbM !== null ? r.dNodeM - r.dAbM : null))),
    diffAbsM: dist(rows.map((r) => (r.dNodeM !== null && r.dAbM !== null ? Math.abs(r.dNodeM - r.dAbM) : null))),
    simDiffM: dist(sim.map((r) => (r.dNodeM !== null && r.dAbM !== null ? Math.abs(r.dNodeM - r.dAbM) : null))),
    dNodeM: dist(rows.map((r) => r.dNodeM)),
    dAbM: dist(rows.map((r) => r.dAbM)),
    origins: tally(rows.filter((r) => r.origin).map((r) => r.origin!)),
    shedders: tally(rows.filter((r) => r.kind === 'node').map((r) => r.shedder)),
    shedderDistM: dist(rows.map((r) => r.shedderDistM)),
    touchTotals: { node: sum('node'), ab: sum('ab'), both: sum('both'), neither: sum('neither') },
    touchBy,
    longest: tally(rows.map((r) => `${r.kind === 'master' ? '主' : r.kind === 'node' ? '場所' : 'なし'}・最長の相手=${r.longestKind}${r.longestIsTarget === null ? '' : r.longestIsTarget ? '（記憶対象と同じ）' : '（記憶対象と違う）'}`)),
    nodesNow: tally(state.shiohakuNodes.map((n) => n.origin ?? '不明')),
    nodesNowShed: tally(state.shiohakuNodes.map((n) => `${n.origin ?? '不明'}:${n.shedBy !== undefined ? '吐き手あり' : '吐き手なし'}`)),
  };
}
