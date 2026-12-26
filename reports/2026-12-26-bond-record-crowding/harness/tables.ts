/**
 * raw/*.jsonl.gz を読み直して表を作る。使い方: tsx tables.ts > ../raw/tables.txt
 * まだ終わっていない走行（拍 < 1500）と無い走行は使わない（先頭の一覧に出る）
 */
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readLog, simulate, ruleName, type Rule, type Result, type Gate, type Turn, type Eviction, type Pair, type Log } from './replay';

const RAW = join(dirname(fileURLToPath(import.meta.url)), '..', 'raw');
const OLD = join(RAW, '..', '..', '2026-12-26-gate-by-bond', 'raw');
const json = (p: string): any => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null);
const SEEDS = [1598, 1000, 4242];
const WORLDS = [
  { id: 'k_K0', label: 'K0の世界(2ddd740)', own: 'K0' as Gate },
  { id: 'k_K4', label: 'K4の世界(2ddd740)', own: 'K4' as Gate },
  { id: 'head', label: 'HEADの世界(07aaaac)', own: 'K4' as Gate },
];
const DIRS = ['海→山', '山→海', '人間', '計'];

const f = (x: number | null | undefined, d = 1): string => (x === null || x === undefined || !Number.isFinite(x) ? '-' : x.toFixed(d));
const pct = (a: number, b: number): string => (b ? f((100 * a) / b) : '-');
const frac = (a: number, b: number): string => `${a}/${b} (${pct(a, b)}%)`;
const sum = (v: number[]): number => v.reduce((x, y) => x + y, 0);
const q = (s: number[], p: number): number => {
  const i = (s.length - 1) * p;
  return s[Math.floor(i)] + (s[Math.ceil(i)] - s[Math.floor(i)]) * (i - Math.floor(i));
};
const dist = (v: number[], d = 1): string => {
  if (!v.length) return '-';
  const s = [...v].sort((a, b) => a - b);
  return [0, 0.25, 0.5, 0.75, 1].map((p) => f(q(s, p), d)).join('/') + ` (平均${f(sum(v) / v.length, d)})`;
};
const table = (head: (string | number)[], rows: (string | number)[][]): void =>
  console.log(['| ' + head.join(' | ') + ' |', '|' + head.map(() => '---').join('|') + '|', ...rows.map((r) => '| ' + r.join(' | ') + ' |')].join('\n') + '\n');

const RULES: Rule[] = [];
for (const gate of ['K0', 'K4'] as Gate[]) {
  for (const slots of [4, 6, 8]) for (const victim of ['weak', 'lru', 'prot'] as const) RULES.push({ gate, slots, victim });
  RULES.push({ gate, slots: Infinity, victim: 'weak' });
  RULES.push({ gate, slots: 4, victim: 'weak', pend: 'pend' });
  if (gate === 'K4') RULES.push({ gate, slots: 4, victim: 'weak', pend: 'pendG' });
}
const base = (gate: Gate): Rule => ({ gate, slots: 4, victim: 'weak' });

// ---- 読み込み ----
const logs = new Map<string, Log>();
const status: string[] = [];
for (const w of WORLDS) for (const s of SEEDS) {
  const p = join(RAW, `${w.id}_${s}`);
  const m = json(p + '.json');
  if (m && m.beats === 1500) logs.set(`${w.id}_${s}`, readLog(p));
  status.push(`${w.id}_${s}=${m ? `${m.beats}拍 ${m.seconds}秒` : '無し'}`);
}
const cache = new Map<string, Result>();
const run = (world: string, seed: number, rule: Rule): Result => {
  const key = `${world}_${seed}|${ruleName(rule)}`;
  let r = cache.get(key);
  if (!r) cache.set(key, (r = simulate(logs.get(`${world}_${seed}`)!, rule)));
  return r;
};
const have = (world: string, seeds: number[]): boolean => seeds.every((s) => logs.has(`${world}_${s}`));
const SCOPES: { name: string; seeds: number[] }[] = [...SEEDS.map((s) => ({ name: String(s), seeds: [s] })), { name: '合計', seeds: SEEDS }];

interface Set_ { turns: (Turn & { seed: number })[]; ev: (Eviction & { seed: number })[]; gain: number }
function collect(world: string, seeds: number[], rule: Rule, dir: number): Set_ {
  const out: Set_ = { turns: [], ev: [], gain: 0 };
  for (const seed of seeds) {
    const r = run(world, seed, rule);
    for (const t of r.turns) if (dir === 3 || t.dir === dir) out.turns.push({ ...t, seed });
    for (const e of r.evictions) if (dir === 3 || e.dir === dir) out.ev.push({ ...e, seed });
    out.gain += dir === 3 ? sum(r.totalGain) : r.totalGain[dir];
  }
  return out;
}

console.log(`# 定義
- 走行：${status.join('、')}
- 世界：K0の世界＝2ddd740+plans を K0 で自然に走らせた記録、K4の世界＝同 K4、HEADの世界＝07aaaac（現行。門は K4 の形）
- 規則：門（K0＝接触の記憶のみ／K4＝接触の記憶か本人の蓄積の記録）× 枠 × 追い出す相手（最弱＝今の値が最小・同値は並びの先／最古更新／申し出保護＝offer・offerSeen の無いものの中の最弱）。pend＝その場で追い出された記録を器の外で積み続け最弱を上回ったら入る（門は器の外を見ない）、pendG＝K4の門が器の外も見る
- 「同じ入力」の読み直し：世界（門の番・gain・接触の記憶・知覚・成立）は記録のまま。規則を変えても行動は変わらない。成立は記録の m で記録を消す
- 向き：海→山＝海の民の番、山→海＝山の民の番、人間＝人間同士（門を通らない。同じ4枠を使う）。計＝3つの和
- 門の番：人間の行は蓄積の番の数（門がない）。挿入の試み＝開いた番で相手の記録がなかった番（人間は記録がなかった蓄積の番）
- 追い出しの内訳：空き＝枠に空きがあった／他＝他の記録を追い出した／自分＝入れたばかりの記録がその場で押し出された
- 分布は 最小/25%/中央/75%/最大
`);

// ---- 検算 ----
console.log('## 検算\n');
const checkRows: (string | number)[][] = [];
for (const w of WORLDS) for (const s of SEEDS) {
  const L = logs.get(`${w.id}_${s}`);
  if (!L) continue;
  const v = simulate(L, base(w.own), true);
  const old = w.id === 'head' ? json(join(RAW, `headclean_${s}.json`)) : json(join(OLD, `hook_${w.own}_${s}.json`));
  const cmp = (key: 'fingerprint' | 'ext'): string => {
    if (!old) return '未取得';
    const ks = Object.keys(L.meta[key]).filter((k) => k in old[key]);
    return `${ks.filter((k) => old[key][k] === L.meta[key][k]).length}/${ks.length}`;
  };
  const stored = w.id === 'head' ? '-' : old?.natural.causal['mate:蓄積の押し出し'] ?? '-';
  checkRows.push([`${w.id}_${s}`, cmp('fingerprint'), cmp('ext'), L.pushed, stored, v.evictions.length, v.turns.length, v.check.adds, v.check.snapRecords, `${v.check.gate}/${v.check.add}/${v.check.intent}/${v.check.snap}`]);
}
table(['記録', '指紋一致(100拍ごと)', '記憶ハッシュ一致', '押し出し(本体の数え)', '押し出し(保存済みの走行)', '押し出し(読み直し)', '番', '突き合わせた蓄積', '突き合わせた記録(100拍ごと)', '不一致 門/蓄積/申し出/状態'], checkRows);
console.log('指紋・ハッシュの比較先：K0/K4 は reports/2026-12-26-gate-by-bond/raw/hook_K*_*.json、HEAD は口なしの 07aaaac（raw/headclean_*.json）\n');

console.log('### 別実装（前回の影 shadow.ts・gateRun.ts の集計）との突き合わせ\n');
const xrows: (string | number)[][] = [];
for (const w of WORLDS.slice(0, 2)) for (const s of SEEDS) {
  if (!logs.has(`${w.id}_${s}`)) continue;
  const old = json(join(OLD, `hook_${w.own}_${s}.json`));
  for (const gate of ['K0', 'K4'] as Gate[]) {
    const r = run(w.id, s, base(gate));
    const known = [0, 1].map((d) => r.turns.filter((t) => t.dir === d && t.open).length);
    const oldKnown = ['海→山', '山→海'].map((d) => old.shadows[gate][d].known);
    const self = r.evictions.filter((e) => e.self && e.dir < 2).length;
    const nat = gate === w.own ? old.natural : null;
    xrows.push([`${w.id}_${s} 規則${gate}`, `${known.join('/')} vs ${oldKnown.join('/')}`,
      nat ? `${self} vs ${nat.pushedAtAdd}` : '-',
      nat ? `${r.pairBeats.oneSided} vs ${nat.pairBeats.bothTurns_one + nat.pairBeats.oneTurn_open}` : '-',
      nat ? `${r.pairs.length} vs ${nat.pairs.length}` : '-']);
  }
}
table(['記録と規則', '開いた番 海/山（今回 vs 影）', '異種の自分の追い出し vs pushedAtAdd', '片側だけの(組×拍) vs gateRun', '組の数 vs gateRun'], xrows);

// 人間同士の蓄積があるか（無ければ人間の行は出さない）
const humanAdds = [...logs.values()].reduce((n, l) => n + l.byTick.reduce((m, ev) => m + ev.filter((r) => r[0] === 'a' && r[4] === 1).length, 0), 0);
const DIR_ROWS = humanAdds ? [0, 1, 2, 3] : [0, 1, 3];
console.log(`人間同士の蓄積の書き込み（全記録の合計）：${humanAdds}件${humanAdds ? '' : '。以下の表は人間の行を省く（枠を使うのは異種の蓄積だけ）'}\n`);

// ---- A ----
console.log('## A. 門の番と追い出し\n');
const aStats = (x: Set_) => {
  const T = x.turns;
  const attempts = T.filter((t) => t.attempt);
  const c = {
    turns: T.length, closed: T.filter((t) => !t.open).length,
    contactHad: T.filter((t) => t.cross && t.contact && t.hadRecord).length,
    recordOnly: T.filter((t) => t.cross && !t.contact && t.open && t.hadRecord).length,
    recordOnlyInsert: T.filter((t) => t.cross && !t.contact && t.attempt).length,
    update: T.filter((t) => t.open && t.hadRecord).length,
    attempts: attempts.length, room: attempts.filter((t) => t.attempt === 'room').length,
    other: attempts.filter((t) => t.attempt === 'other').length, self: attempts.filter((t) => t.attempt === 'self').length,
  };
  return { ...c, ev: c.other + c.self };
};
const combos = WORLDS.flatMap((w) => (['K0', 'K4'] as Gate[]).map((gate) => ({ w, gate, name: `規則${gate} × ${w.label}` })));
for (const c of combos) {
  const rows: (string | number)[][] = [];
  for (const sc of SCOPES) {
    if (!have(c.w.id, sc.seeds)) continue;
    for (const d of DIR_ROWS) {
      const s = aStats(collect(c.w.id, sc.seeds, base(c.gate), d));
      rows.push([sc.name, DIRS[d], s.turns, s.closed, s.contactHad, s.recordOnly, s.recordOnlyInsert, s.attempts, s.room, s.other, s.self, s.ev, pct(s.ev, s.attempts), pct(s.self, s.attempts), f((100 * s.ev) / s.turns, 2)]);
    }
  }
  if (!rows.length) continue;
  console.log(`### ${c.name}\n`);
  table(['シード', '向き', '門の番', '閉', '接触で開・記録あり', '記録だけで開', '記録だけで開いて挿入', '挿入の試み', '空き', '他を追出', '自分が出た', '追い出し計', '追出/試み%', '自分/試み%', '追出/番%'], rows);
}

console.log('## A2. 追い出しの増え方の分解（規則の変更と世界の変更。2ddd740 の K0/K4）\n');
console.log('E(規則,世界)＝追い出し数。試みの分解は Δ＝(試みの差)×(元の率)＋(後の試み)×(率の差)。順2は Δ＝(試みの差)×(後の率)＋(元の試み)×(率の差)\n');
for (const [label, key] of [['追い出し計', 'ev'], ['自分が出た', 'self']] as const) {
  const rows: (string | number)[][] = [];
  const rows2: (string | number)[][] = [];
  for (const sc of SCOPES) {
    if (!have('k_K0', sc.seeds) || !have('k_K4', sc.seeds)) continue;
    for (const d of DIR_ROWS) {
      const E = (g: Gate, w: string) => aStats(collect(w, sc.seeds, base(g), d));
      const e00 = E('K0', 'k_K0'), e40 = E('K4', 'k_K0'), e04 = E('K0', 'k_K4'), e44 = E('K4', 'k_K4');
      const v = (s: ReturnType<typeof aStats>) => s[key];
      rows.push([sc.name, DIRS[d], v(e00), v(e40), v(e04), v(e44), v(e44) - v(e00), `${v(e40) - v(e00)} + ${v(e44) - v(e40)}`, `${v(e04) - v(e00)} + ${v(e44) - v(e04)}`]);
      const split = (x: ReturnType<typeof aStats>, y: ReturnType<typeof aStats>): string => {
        const r0 = x.attempts ? v(x) / x.attempts : 0, r1 = y.attempts ? v(y) / y.attempts : 0;
        return `${f((y.attempts - x.attempts) * r0)} + ${f(y.attempts * (r1 - r0))} ｜ ${f((y.attempts - x.attempts) * r1)} + ${f(x.attempts * (r1 - r0))}`;
      };
      rows2.push([sc.name, DIRS[d], `${e00.attempts}→${e44.attempts}`, `${pct(v(e00), e00.attempts)}→${pct(v(e44), e44.attempts)}`, split(e00, e44), split(e00, e40), split(e40, e44), split(e00, e04), split(e04, e44)]);
    }
  }
  console.log(`### ${label}\n`);
  table(['シード', '向き', 'E(K0,K0世界)', 'E(K4,K0世界)', 'E(K0,K4世界)', 'E(K4,K4世界)', '自然の差', '順1: 規則(K0世界)+世界(規則K4)', '順2: 世界(規則K0)+規則(K4世界)'], rows);
  console.log(`#### ${label}：試みの数の変化と、試みあたりの率の変化（各欄「順1の 数分+率分 ｜ 順2の 数分+率分」）\n`);
  table(['シード', '向き', '試み(自然)', '率%(自然)', '自然の差', '規則(K0世界)', '世界(規則K4)', '世界(規則K0)', '規則(K4世界)'], rows2);
}

// ---- B, C, D ----
const CONDS = [
  { w: 'k_K0', gate: 'K0' as Gate, name: 'K0自然' },
  { w: 'k_K0', gate: 'K4' as Gate, name: 'K4規則×K0世界' },
  { w: 'k_K4', gate: 'K0' as Gate, name: 'K0規則×K4世界' },
  { w: 'k_K4', gate: 'K4' as Gate, name: 'K4自然' },
  { w: 'head', gate: 'K0' as Gate, name: 'K0規則×HEAD世界' },
  { w: 'head', gate: 'K4' as Gate, name: 'HEAD自然(K4)' },
];
const groupBy = <T>(v: T[], k: (x: T) => string): Map<string, T[]> => {
  const m = new Map<string, T[]>();
  for (const x of v) {
    const g = m.get(k(x));
    if (g) g.push(x);
    else m.set(k(x), [x]);
  }
  return m;
};
/** 同じ本人・相手が連続する拍で自分の追い出しになった長さ */
const streaks = (ev: (Eviction & { seed: number })[]): number[] => {
  const out: number[] = [];
  for (const g of groupBy(ev.filter((e) => e.self), (e) => `${e.seed}:${e.holder}>${e.victim}`).values()) {
    const t = [...new Set(g.map((e) => e.t))].sort((a, b) => a - b);
    let n = 1;
    for (let i = 1; i <= t.length; i++) {
      if (i < t.length && t[i] === t[i - 1] + 1) n++;
      else {
        out.push(n);
        n = 1;
      }
    }
  }
  return out;
};
const share = (v: number[], edges: [string, number, number][]): string => edges.map(([n, lo, hi]) => `${n}:${v.filter((x) => x >= lo && x <= hi).length}`).join(' ');
const BINS: [string, number, number][] = [['≤4', 0, 4], ['5-6', 5, 6], ['7-8', 7, 8], ['9+', 9, 1e9]];

type M = [string, (x: Set_) => string | number];
const attemptsOf = (x: Set_) => x.turns.filter((t) => t.attempt);
const others = (x: Set_) => x.ev.filter((e) => !e.self);
const selves = (x: Set_) => x.ev.filter((e) => e.self);
const B: M[] = [
  ['追い出し', (x) => x.ev.length],
  ['追い出された(本人,相手)の組の異なり数', (x) => new Set(x.ev.map((e) => `${e.seed}:${e.holder}>${e.victim}`)).size],
  ['1組あたりの追い出し回数', (x) => dist([...groupBy(x.ev, (e) => `${e.seed}:${e.holder}>${e.victim}`).values()].map((g) => g.length))],
  ['挿入の試み', (x) => attemptsOf(x).length],
  ['うち前に追い出した相手の入れ直し', (x) => frac(attemptsOf(x).filter((t) => t.evictedBefore).length, attemptsOf(x).length)],
  ['入れ直しまでの拍', (x) => dist(attemptsOf(x).filter((t) => t.evictedBefore).map((t) => t.reinsertGap!))],
  ['入れ直しの拍の内訳', (x) => share(attemptsOf(x).filter((t) => t.evictedBefore).map((t) => t.reinsertGap!), [['0', 0, 0], ['1', 1, 1], ['2-10', 2, 10], ['11-100', 11, 100], ['101+', 101, 1e9]])],
  ['追い出しのあった本人の数', (x) => new Set(x.ev.map((e) => `${e.seed}:${e.holder}`)).size],
  ['上位の本人が占める追い出し(1/5/10人)', (x) => {
    const c = [...groupBy(x.ev, (e) => `${e.seed}:${e.holder}`).values()].map((g) => g.length).sort((a, b) => b - a);
    return [1, 5, 10].map((n) => pct(sum(c.slice(0, n)), x.ev.length) + '%').join(' / ');
  }],
  ...BINS.map(([n, lo, hi]): M => [`その拍の開いた相手${n}人：追出/試み`, (x) => frac(x.ev.filter((e) => e.openPartners >= lo && e.openPartners <= hi).length, attemptsOf(x).filter((t) => t.openPartners >= lo && t.openPartners <= hi).length)]),
  ...BINS.map(([n, lo, hi]): M => [`その拍の開いた相手${n}人：自分が出た/試み`, (x) => frac(selves(x).filter((e) => e.openPartners >= lo && e.openPartners <= hi).length, attemptsOf(x).filter((t) => t.openPartners >= lo && t.openPartners <= hi).length)]),
  ...BINS.map(([n, lo, hi]): M => [`その拍の開いた相手${n}人：開いた番`, (x) => x.turns.filter((t) => t.open && t.openPartners >= lo && t.openPartners <= hi).length]),
];
const C: M[] = [
  ['自分が出た回数', (x) => selves(x).length],
  ['その番の gain（出た値）', (x) => dist(selves(x).map((e) => e.v), 2)],
  ['他の4件の最小の今の値', (x) => dist(selves(x).map((e) => e.minOther), 2)],
  ['gain÷最小', (x) => dist(selves(x).map((e) => e.v / e.minOther), 2)],
  ['gain÷最小の内訳', (x) => { const v = selves(x).map((e) => e.v / e.minOther); return `<0.25:${v.filter((r) => r < 0.25).length} 0.25-0.5:${v.filter((r) => r >= 0.25 && r < 0.5).length} 0.5-0.75:${v.filter((r) => r >= 0.5 && r < 0.75).length} 0.75-1:${v.filter((r) => r >= 0.75).length}`; }],
  ['同じ組が連続する拍で出た長さ', (x) => dist(streaks(x.ev))],
  ['長さの内訳（連続の本数）', (x) => share(streaks(x.ev), [['1', 1, 1], ['2-5', 2, 5], ['6-20', 6, 20], ['21-100', 21, 100], ['101+', 101, 1e9]])],
  ['本人のその拍の番の順（自分が出た番）', (x) => dist(selves(x).map((e) => e.order))],
  ['本人のその拍の番の数', (x) => dist(selves(x).map((e) => e.turnsOfHolder))],
  ['順の相対位置 (順-1)/(数-1)：自分が出た番', (x) => dist(selves(x).filter((e) => e.turnsOfHolder > 1).map((e) => (e.order - 1) / (e.turnsOfHolder - 1)), 2)],
  ['順の相対位置：開いた番すべて', (x) => dist(x.turns.filter((t) => t.open && t.turnsOfHolder > 1).map((t) => (t.order - 1) / (t.turnsOfHolder - 1)), 2)],
  ['順が5番目以降の割合：自分が出た番', (x) => frac(selves(x).filter((e) => e.order >= 5).length, selves(x).length)],
  ['順が5番目以降の割合：開いた番すべて', (x) => frac(x.turns.filter((t) => t.open && t.order >= 5).length, x.turns.filter((t) => t.open).length)],
  ['本人の他の記録の古さ（できてからの拍）', (x) => dist(selves(x).flatMap((e) => e.ages), 0)],
  ['本人の他の記録の最後の更新からの拍', (x) => dist(selves(x).flatMap((e) => e.idle), 0)],
  ['他の4件がすべて同じ拍に更新されていた', (x) => frac(selves(x).filter((e) => e.idle.every((i) => i === 0)).length, selves(x).length)],
  ['他を追い出した回数', (x) => others(x).length],
  ['追い出された記録の今の値', (x) => dist(others(x).map((e) => e.v), 2)],
  ['それまでの蓄積の回数', (x) => dist(others(x).map((e) => e.adds), 0)],
  ['うち1回だけ', (x) => frac(others(x).filter((e) => e.adds === 1).length, others(x).length)],
  ['最後の更新からの拍', (x) => dist(others(x).map((e) => e.sinceUpdate), 0)],
  ['うち同じ拍に更新されていた', (x) => frac(others(x).filter((e) => e.updatedNow).length, others(x).length)],
  ['最後の更新から2拍以上', (x) => frac(others(x).filter((e) => e.sinceUpdate >= 2).length, others(x).length)],
  ['今の値がちょうど同じ記録が他にある（全追い出し）', (x) => frac(x.ev.filter((e) => e.tie).length, x.ev.length)],
  ['直前の拍か同じ拍に追い出した相手の入れ直し／入れ直し', (x) => { const r = attemptsOf(x).filter((t) => t.evictedBefore); return frac(r.filter((t) => t.reinsertGap! <= 1).length, r.length); }],
];
const D: M[] = [
  ['蓄積の gain の総和', (x) => f(x.gain, 0)],
  ['失った値の和：他を追い出した', (x) => `${f(sum(others(x).map((e) => e.v)), 0)} (${pct(sum(others(x).map((e) => e.v)), x.gain)}%)`],
  ['失った値の和：自分が出た', (x) => `${f(sum(selves(x).map((e) => e.v)), 0)} (${pct(sum(selves(x).map((e) => e.v)), x.gain)}%)`],
  ['追い出された記録に offer（本人が申し出済み）', (x) => frac(x.ev.filter((e) => e.offer).length, x.ev.length)],
  ['追い出された記録に offerSeen（相手の申し出を見た）', (x) => frac(x.ev.filter((e) => e.offerSeen).length, x.ev.length)],
  ['後で記録に戻った（他を追い出した分）', (x) => frac(others(x).filter((e) => e.readded).length, others(x).length)],
  ['後で記録に戻った（自分が出た分）', (x) => frac(selves(x).filter((e) => e.readded).length, selves(x).length)],
  ['追い出しの時に相手が本人の記録を持つ（他）＝両側→片側にした', (x) => frac(others(x).filter((e) => e.otherHeld).length, others(x).length)],
  ['追い出しの時に相手が本人の記録を持つ（自分）＝片側のままにした', (x) => frac(selves(x).filter((e) => e.otherHeld).length, selves(x).length)],
];
for (const [title, metrics] of [['B. 入れ替わり', B], ['C. 追い出しの中身', C], ['D. 失ったもの', D]] as const) {
  console.log(`## ${title}\n`);
  for (const sc of [...SCOPES].reverse()) for (const d of [3, 0, 1, 2]) {
    if (d === 2 && (!humanAdds || sc.name !== '合計')) continue;
    const conds = CONDS.filter((c) => have(c.w, sc.seeds));
    if (!conds.length) continue;
    const sets = conds.map((c) => collect(c.w, sc.seeds, base(c.gate), d));
    console.log(`### ${title.slice(0, 1)}：${sc.name}・${DIRS[d]}\n`);
    table(['指標', ...conds.map((c) => c.name)], metrics.map(([n, g]) => [n, ...sets.map(g)]));
  }
}

// ---- E ----
console.log('## E. 規則ごとの候補3への効き（同じ入力。行動へは戻らない）\n');
console.log('開いた率＝開いた番/門の番。残った率＝開いてその番の後も記録がある番/門の番。片側(組×拍)は tables.mjs と同じ定義（残った版は開いた側を残った側に置き換え）。片側のままの組＝蓄積（残った版は残った蓄積）が一度でもあった組のうち片側だけの組。20到達＝番の後に記録が残り値≥20。20までの拍＝組の最初の門の番から\n');
const eStats = (world: string, seeds: number[], rule: Rule) => {
  const rs = seeds.map((s) => run(world, s, rule));
  const T = rs.flatMap((r) => r.turns.filter((t) => t.cross));
  const pairs = rs.flatMap((r) => r.pairs);
  const rate = (d: number, k: 'open' | 'retained'): string => pct(T.filter((t) => t.dir === d && t[k]).length, T.filter((t) => t.dir === d).length);
  const oneEnd = (k: 'adds' | 'kept'): string => {
    const a = pairs.filter((p) => p.side[0][k] || p.side[1][k]);
    return `${a.filter((p) => !p.side[0][k] || !p.side[1][k]).length}/${a.length}`;
  };
  const reach = pairs.filter((p) => p.side[0].first20 >= 0 || p.side[1].first20 >= 0);
  const to20 = (d: 0 | 1): string => {
    const v = pairs.filter((p) => p.side[d].first20 >= 0).map((p) => p.side[d].first20 - p.first).sort((a, b) => a - b);
    return v.length ? `${f(q(v, 0.5), 0)}(n=${v.length})` : '-';
  };
  const ev = rs.flatMap((r) => r.evictions);
  const pb = (k: 'total' | 'oneSided' | 'oneSidedKept' | 'bothSided' | 'bothSidedKept'): number => sum(rs.map((r) => r.pairBeats[k]));
  return [rate(0, 'open'), rate(1, 'open'), rate(0, 'retained'), rate(1, 'retained'), ev.length, ev.filter((e) => e.self).length,
    frac(pb('oneSided'), pb('total')), frac(pb('oneSidedKept'), pb('total')), pb('bothSided'), pb('bothSidedKept'), oneEnd('adds'), oneEnd('kept'),
    reach.filter((p) => !(p.side[0].first20 >= 0 && p.side[1].first20 >= 0)).length, reach.filter((p) => p.side[0].first20 >= 0 && p.side[1].first20 >= 0).length, to20(0), to20(1), sum(rs.map((r) => r.wouldConsent))];
};
const EHEAD = ['規則', '開 海→山%', '開 山→海%', '残 海→山%', '残 山→海%', '追出', '自分', '片側(組×拍)', '片側(残)', '両側(組×拍)', '両側(残)', '片側のままの組', '同(残)', '20到達 片側の組', '20到達 両側の組', '20までの拍 海(中央)', '同 山', '申し出を見た上で閾値の番(番の数)'];
for (const w of WORLDS) for (const sc of [...SCOPES].reverse()) {
  if (!have(w.id, sc.seeds)) continue;
  console.log(`### E：${w.label}・${sc.name}\n`);
  table(EHEAD, RULES.map((r) => [ruleName(r), ...eStats(w.id, sc.seeds, r)]));
}

console.log('## E2. 実際に成立した組（記録の m）。追い出し＝成立までにその組の記録が押し出された回数（規則ごと）。両側20＝両側が20に届いた拍（残った記録。- は届かず）\n');
const FRULES: Rule[] = (['K0', 'K4'] as Gate[]).flatMap((g) => [base(g), { gate: g, slots: 8, victim: 'weak' } as Rule, { gate: g, slots: Infinity, victim: 'weak' } as Rule]);
for (const w of WORLDS) {
  const rows: (string | number)[][] = [];
  for (const s of SEEDS) {
    if (!have(w.id, [s])) continue;
    const own = run(w.id, s, base(w.own));
    for (const p of own.pairs.filter((x) => x.formed >= 0).sort((a, b) => a.formed - b.formed)) {
      const cells = FRULES.map((r) => {
        const x = run(w.id, s, r).pairs.find((y: Pair) => y.h === p.h && y.a === p.a)!;
        const both = x.side[0].first20 >= 0 && x.side[1].first20 >= 0 ? Math.max(x.side[0].first20, x.side[1].first20) : '-';
        return `${x.evictionsAtForm} / ${both}`;
      });
      rows.push([s, `${p.h}-${p.a}`, p.first, p.formed, ...cells]);
    }
  }
  if (!rows.length) continue;
  console.log(`### ${w.label}（各欄：追い出し / 両側20の拍）\n`);
  table(['シード', '山-海', '最初の門の番', '成立', ...FRULES.map(ruleName)], rows);
}

// ---- F ----
console.log('## F. 副作用（その拍に番のあった本人について、拍の終わりに数える。成立で空にした本人を含む）\n');
console.log('いちばん強い記録が違う割合は、両方に記録がある(本人,拍)のうち相手の id が違う割合。比較先は「同じ門・枠4・最弱」と「K4・枠4・最弱（現行の本体）」。意識の主を覚えた山の民は本体では主が優先されるが、ここでは区別していない\n');
const differ = (world: string, seeds: number[], a: Rule, b: Rule): string => {
  let n = 0, d = 0;
  for (const s of seeds) {
    const x = run(world, s, a).tops, y = run(world, s, b).tops;
    for (const [k, v] of x) {
      const u = y.get(k);
      if (u === undefined || u < 0 || v < 0) continue;
      n++;
      if (u !== v) d++;
    }
  }
  return `${pct(d, n)}% (${d}/${n})`;
};
for (const w of WORLDS) for (const sc of [...SCOPES].reverse()) {
  if (!have(w.id, sc.seeds)) continue;
  console.log(`### F：${w.label}・${sc.name}\n`);
  table(['規則', '記録/本人 平均', '最大', '違う：同じ門の現行枠と', '違う：K4現行と'], RULES.map((r) => {
    const rs = sc.seeds.map((s) => run(w.id, s, r));
    return [ruleName(r), f(sum(rs.map((x) => x.sizes.sum)) / sum(rs.map((x) => x.sizes.n)), 2), Math.max(...rs.map((x) => x.sizes.max)), differ(w.id, sc.seeds, r, base(r.gate)), differ(w.id, sc.seeds, r, base('K4'))];
  }));
}
