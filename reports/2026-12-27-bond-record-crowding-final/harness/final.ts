/**
 * 記録の集計だけ（読むだけ。走らせない）。replay.ts の readLog と simulate を使い、日本語の表を標準出力に出す。
 * 使い方（リポジトリの根で）: node_modules/.bin/tsx reports/2026-12-27-bond-record-crowding-final/harness/final.ts
 * .json の拍が 1500 の記録だけを使う（無い・途中のものは先頭に一覧を出して飛ばす）。
 * 試し用: 環境変数 FINAL_RAW で新しい記録（hs_*）の置き場を差し替えられる。
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readLog, simulate, type Gate, type Log, type Result, type Turn, type Eviction } from '../../2026-12-26-bond-record-crowding/harness/replay';

declare const process: { env: Record<string, string | undefined> };
const HERE = dirname(fileURLToPath(import.meta.url));
const OLD = join(HERE, '..', '..', '2026-12-26-bond-record-crowding', 'raw');
const NEW = process.env.FINAL_RAW ?? join(HERE, '..', 'raw');
const OLD_SEEDS = [1598, 1000, 4242];
const SEEDS = [1598, 1000, 4242, 7, 42, 2026];
const GATES: Gate[] = ['K0', 'K4'];

// ---- 読み込み ----
interface World { name: string; dir: string; ver: '2ddd740' | '07aaaac'; own: Gate; seed: number; log: Log }
const worlds = new Map<string, World>();
const missing: string[] = [];
function load(name: string, dir: string, ver: World['ver'], own: Gate, seed: number): void {
  let beats: number | string = '無し';
  try {
    beats = JSON.parse(readFileSync(join(dir, name + '.json'), 'utf8')).beats;
  } catch { /* 無い、または書き込み中 */ }
  if (beats !== 1500) return void missing.push(`${name}(${beats === '無し' ? beats : beats + '拍'})`);
  worlds.set(name, { name, dir, ver, own, seed, log: readLog(join(dir, name)) });
}
for (const g of GATES) for (const s of OLD_SEEDS) load(`k_${g}_${s}`, OLD, '2ddd740', g, s);
for (const s of OLD_SEEDS) load(`head_${s}`, OLD, '07aaaac', 'K4', s);
for (const s of SEEDS) load(`hs_K0_${s}`, NEW, '07aaaac', 'K0', s);
for (const s of [7, 42, 2026]) load(`hs_K4_${s}`, NEW, '07aaaac', 'K4', s);
const ALL = [...worlds.values()];

const cache = new Map<string, Result>();
const run = (w: World, gate: Gate, slots = 4): Result => {
  const key = `${w.name}|${gate}|${slots}`;
  let r = cache.get(key);
  if (!r) cache.set(key, (r = simulate(w.log, { gate, slots, victim: 'weak' })));
  return r;
};
/** 版ごとの対（同じシードの K0 の世界と K4 の世界） */
const pairsOf = (ver: World['ver']): { seed: number; w0: World; w4: World }[] =>
  (ver === '2ddd740' ? OLD_SEEDS : SEEDS).flatMap((seed) => {
    const w0 = worlds.get(ver === '2ddd740' ? `k_K0_${seed}` : `hs_K0_${seed}`);
    const w4 = worlds.get(ver === '2ddd740' ? `k_K4_${seed}` : OLD_SEEDS.includes(seed) ? `head_${seed}` : `hs_K4_${seed}`);
    return w0 && w4 ? [{ seed, w0, w4 }] : [];
  });

// ---- 書式 ----
const sum = (v: number[]): number => v.reduce((a, b) => a + b, 0);
const mean = (v: number[]): number => sum(v) / v.length;
const sd = (v: number[]): number => (v.length < 2 ? NaN : Math.sqrt(sum(v.map((x) => (x - mean(v)) ** 2)) / (v.length - 1)));
const median = (v: number[]): number => {
  const s = [...v].sort((a, b) => a - b);
  return (s[Math.floor((s.length - 1) / 2)] + s[Math.ceil((s.length - 1) / 2)]) / 2;
};
const f = (x: number, d = 1): string => (Number.isFinite(x) ? x.toFixed(d) : '-');
const sg = (x: number, d = 0): string => (Number.isFinite(x) ? (x > 0 ? '+' : '') + x.toFixed(d) : '-');
const pct = (a: number, b: number): string => (b ? f((100 * a) / b) : '-');
const frac = (a: number, b: number): string => `${a} (${pct(a, b)}%)`;
const h = (s: string): void => console.log(`\n## ${s}\n`);
const table = (title: string, def: string, head: (string | number)[], rows: (string | number)[][]): void => {
  console.log(`### ${title}\n定義：${def}\n`);
  if (!rows.length) return void console.log('（使える記録がまだ無い）\n');
  console.log(['| ' + head.join(' | ') + ' |', '|' + head.map(() => '---').join('|') + '|', ...rows.map((r) => '| ' + r.join(' | ') + ' |')].join('\n') + '\n');
};

// ---- 集計の部品 ----
type Out = 'closed' | 'update' | 'room' | 'other' | 'self';
const OUTS: Out[] = ['closed', 'update', 'room', 'other', 'self'];
const OUT_JA = ['閉', '更新', '空き', '他を追出', '自分が出た'];
const outcome = (t: Turn): Out => (!t.open ? 'closed' : t.attempt || 'update');
const formedIn = (w: World): number => sum(w.log.byTick.map((ev) => ev.filter((r) => r[0] === 'm').length));

/** 組×拍（crowd.ts と同じ定義）。拍終わりに残＝開いて、その番以降の同じ本人のその拍の番で相手が追い出されていない */
function crowd(r: Result) {
  const gone = new Map<string, number>();
  for (const e of r.evictions) {
    const k = `${e.t}:${e.holder}:${e.victim}`;
    gone.set(k, Math.max(gone.get(k) ?? 0, e.order));
  }
  const s = { turn: [0, 0], open: [0, 0], end: [0, 0], total: 0, one: 0, oneEnd: 0 };
  const beat = new Map<string, (null | { open: boolean; end: boolean })[]>();
  for (const x of r.turns) {
    if (x.dir > 1) continue;
    const end = x.open && !((gone.get(`${x.t}:${x.a}:${x.o}`) ?? 0) >= x.order);
    s.turn[x.dir]++;
    if (x.open) s.open[x.dir]++;
    if (end) s.end[x.dir]++;
    const k = x.dir === 1 ? `${x.t}:${x.a}:${x.o}` : `${x.t}:${x.o}:${x.a}`;
    let b = beat.get(k);
    if (!b) beat.set(k, (b = [null, null]));
    b[x.dir] = { open: x.open, end };
  }
  for (const [p, q] of beat.values()) {
    s.total++;
    const one = (k: 'open' | 'end'): boolean => (p && q ? p[k] !== q[k] : !!(p ?? q)![k]);
    if (one('open')) s.one++;
    if (one('end')) s.oneEnd++;
  }
  return s;
}

function natural(w: World, gate: Gate = w.own) {
  const r = run(w, gate);
  const c = crowd(r);
  const hb = new Map<string, { all: Set<number>; open: Set<number> }>();
  const holders = new Set<number>();
  for (const t of r.turns) {
    if (t.dir !== 1) continue;
    holders.add(t.a);
    const k = `${t.t}:${t.a}`;
    let e = hb.get(k);
    if (!e) hb.set(k, (e = { all: new Set(), open: new Set() }));
    e.all.add(t.o);
    if (t.open) e.open.add(t.o);
  }
  const by = new Map<number, number>();
  for (const e of r.evictions) by.set(e.holder, (by.get(e.holder) ?? 0) + 1);
  const turns = r.turns.filter((t) => t.dir < 2).length;
  const open = r.turns.filter((t) => t.dir < 2 && t.open).length;
  const attempts = r.turns.filter((t) => t.attempt).length;
  return {
    turns, open, attempts, ev: r.evictions.length, self: r.evictions.filter((e) => e.self).length,
    holders: holders.size, hb: hb.size,
    g5: [...hb.values()].filter((x) => x.all.size >= 5).length, o5: [...hb.values()].filter((x) => x.open.size >= 5).length,
    top1: Math.max(0, ...by.values()), oneOpen: (100 * c.one) / c.total, oneEnd: (100 * c.oneEnd) / c.total, formed: formedIn(w),
  };
}

console.log('# 蓄積の記録の混雑：最終集計');
console.log(`\n- 使った記録（拍=1500）：${ALL.map((w) => w.name).join('、')}`);
console.log(`- 無い・途中で使っていない記録：${missing.length ? missing.join('、') : 'なし'}`);
console.log('- 版：k_*＝2ddd740、head_*・hs_*＝07aaaac。規則 K0＝門は接触の記憶のみ、K4＝接触の記憶か本人の蓄積の記録。指定がなければ枠4・最弱を追い出す');
console.log('- 向き：海→山＝海の民の番（海側）、山→海＝山の民の番（山側）');

// ---- 1. 検算 ----
h('1. 検算');
table('読み直しと本体の突き合わせ', '走行と同じ門・枠4・最弱で読み直し（verify）。不一致は 門/蓄積/申し出/状態 の件数、押し出しは読み直し対本体の数え',
  ['記録', '門', '不一致', '押し出し 読み直し', '本体', '一致', '人間の番'],
  ALL.map((w) => {
    const v = simulate(w.log, { gate: w.own, slots: 4, victim: 'weak' }, true);
    cache.set(`${w.name}|${w.own}|4`, v);
    return [w.name, w.own, `${v.check.gate}/${v.check.add}/${v.check.intent}/${v.check.snap}`, v.evictions.length, w.log.pushed, v.evictions.length === w.log.pushed ? 'はい' : 'いいえ', v.turns.filter((t) => t.dir === 2).length];
  }));
table('hs_K0 と head の指紋', '同じシードで指紋が一致していた最後の100拍の区切り（最初の不一致より前）', ['シード', '最後に一致', '最初に不一致'],
  OLD_SEEDS.flatMap((s) => {
    const a = worlds.get(`hs_K0_${s}`), b = worlds.get(`head_${s}`);
    if (!a || !b) return [];
    const ks = Object.keys(a.log.meta.fingerprint).map(Number).sort((x, y) => x - y);
    const i = ks.findIndex((k) => a.log.meta.fingerprint[k] !== b.log.meta.fingerprint[k]);
    return [[s, i < 0 ? ks[ks.length - 1] : i ? ks[i - 1] : 'なし', i < 0 ? 'なし' : ks[i]]];
  }));

// ---- 2. 自然走行 ----
h('2. 自然走行');
const nat = new Map(ALL.map((w) => [w.name, natural(w)]));
table('番と追い出し', '門の番＝異種の番、開＝門が開いた番、試み＝開いて相手の記録がなかった番、追出＝枠超えで1件出た回数、自分＝入れたばかりの記録が出た回数',
  ['記録', '門の番', '開', '試み', '追出', '自分', '追出/試み%', '試み/開%', '追出/門の番%'],
  ALL.map((w) => {
    const n = nat.get(w.name)!;
    return [w.name, n.turns, n.open, n.attempts, n.ev, n.self, pct(n.ev, n.attempts), pct(n.attempts, n.open), pct(n.ev, n.turns)];
  }));
table('混雑と成立', '山の本人＝番のあった山の民の人数、本人×拍＝番のあった(山の民,拍)、門5+＝その拍の番の相手（開閉不問）が5人以上、開5+＝開いた相手が5人以上、上位1人%＝追い出しが最も多い本人の占める割合、成立＝記録の m の数',
  ['記録', '山の本人', '本人×拍', '門5+', '開5+', '上位1人%', '成立'],
  ALL.map((w) => {
    const n = nat.get(w.name)!;
    return [w.name, n.holders, n.hb, n.g5, n.o5, pct(n.top1, n.ev), n.formed];
  }));

// ---- 3. 対の差 ----
h('3. シードで対にした差（K4 − K0、自然走行どうし）');
const METRICS: [string, keyof ReturnType<typeof natural>, number][] = [
  ['追い出し', 'ev', 0], ['自分が出た', 'self', 0], ['挿入の試み', 'attempts', 0], ['門の番', 'turns', 0], ['開いた番', 'open', 0],
  ['山の本人×拍(門5+)', 'g5', 0], ['片側%(開)', 'oneOpen', 2], ['片側%(拍終わり)', 'oneEnd', 2], ['成立', 'formed', 0],
];
/** 正確な両側の符号反転の並べ替え p（|平均| が観測以上の割合） */
function signP(d: number[]): number {
  const obs = Math.abs(sum(d));
  let n = 0;
  for (let m = 0; m < 1 << d.length; m++) if (Math.abs(sum(d.map((x, i) => (m & (1 << i) ? -x : x)))) >= obs - 1e-9) n++;
  return n / (1 << d.length);
}
for (const ver of ['07aaaac', '2ddd740'] as const) {
  const P = pairsOf(ver);
  const title = `${ver}（${P.length}シード：${P.map((p) => p.seed).join(', ')}）`;
  const stats = (d: number[], digits: number): (string | number)[] =>
    d.every(Number.isFinite) ? [d.map((x) => sg(x, digits)).join(' '), sg(mean(d), digits + 1), f(sd(d), digits + 1), `${d.filter((x) => x > 0).length}/${d.length}`, f(signP(d), 4)] : [d.map((x) => sg(x, digits)).join(' '), '-', '-', '-', '-'];
  table(`${title} 差`, 'シードごとの K4−K0（上の順）、平均、標本SD、正の数、符号反転の並べ替え p（両側、2^n 全列挙）',
    ['指標', 'シードごと', '平均', 'SD', '正', 'p'],
    P.length ? METRICS.map(([n, k, d]) => [n, ...stats(P.map((p) => nat.get(p.w4.name)![k] - nat.get(p.w0.name)![k]), d)]) : []);
  table(`${title} 対数比`, 'シードごとの ln(K4/K0)。0 を含む指標は -', ['指標', 'シードごと', '平均', 'SD', '正', 'p'],
    P.length ? METRICS.map(([n, k]) => [n, ...stats(P.map((p) => {
      const a = nat.get(p.w0.name)![k], b = nat.get(p.w4.name)![k];
      return a > 0 && b > 0 ? Math.log(b / a) : NaN;
    }), 3)]) : []);
}
for (const [label, a, b] of [['K0：hs_K0 − k_K0', 'k_K0', 'hs_K0'], ['K4：head − k_K4', 'k_K4', 'head']] as const) {
  const S = OLD_SEEDS.filter((s) => worlds.has(`${a}_${s}`) && worlds.has(`${b}_${s}`));
  table(`ゆらぎの大きさ ${label}（シード ${S.join(', ')}）`, '同じ門・同じシードで版だけ違う2走行の差（07aaaac − 2ddd740）と対数比。|差|の平均を K4−K0 の差と比べる物差し',
    ['指標', '差(シードごと)', '平均', '|差|の平均', '対数比(シードごと)', '|対数比|の平均'],
    S.length ? METRICS.map(([n, k, d]) => {
      const x = S.map((s) => nat.get(`${a}_${s}`)![k]), y = S.map((s) => nat.get(`${b}_${s}`)![k]);
      const df = y.map((v, i) => v - x[i]), lr = y.map((v, i) => (v > 0 && x[i] > 0 ? Math.log(v / x[i]) : NaN));
      return [n, df.map((v) => sg(v, d)).join(' '), sg(mean(df), d + 1), f(mean(df.map(Math.abs)), d + 1), lr.map((v) => sg(v, 3)).join(' '), f(mean(lr.map(Math.abs)), 3)];
    }) : []);
}

// ---- 4. 分解 ----
h('4. 追い出しの増え方の分解');
for (const ver of ['07aaaac', '2ddd740'] as const) {
  const P = pairsOf(ver);
  const rows: (string | number)[][] = [];
  const prod: (string | number)[][] = [];
  const tot = { e00: 0, e40: 0, e04: 0, e44: 0, t0: 0, a0: 0, t4: 0, a4: 0 };
  const line = (label: string | number, x: typeof tot): void => {
    rows.push([label, x.e00, x.e40, x.e04, x.e44, sg(x.e44 - x.e00), `${sg(x.e40 - x.e00)} / ${sg(x.e44 - x.e40)}`, `${sg(x.e44 - x.e04)} / ${sg(x.e04 - x.e00)}`]);
    const l = [Math.log(x.t4 / x.t0), Math.log(x.a4 / x.t4 / (x.a0 / x.t0)), Math.log(x.e44 / x.a4 / (x.e00 / x.a0))];
    prod.push([label, `${x.t0}→${x.t4}`, `${f(x.a0 / x.t0, 4)}→${f(x.a4 / x.t4, 4)}`, `${f(x.e00 / x.a0, 4)}→${f(x.e44 / x.a4, 4)}`, sg(Math.log(x.e44 / x.e00), 3), ...l.map((v) => sg(v, 3))]);
  };
  for (const p of P) {
    const n00 = natural(p.w0, 'K0'), n44 = natural(p.w4, 'K4');
    const x = { e00: n00.ev, e40: run(p.w0, 'K4').evictions.length, e04: run(p.w4, 'K0').evictions.length, e44: n44.ev, t0: n00.turns, a0: n00.attempts, t4: n44.turns, a4: n44.attempts };
    for (const k of Object.keys(tot) as (keyof typeof tot)[]) tot[k] += x[k];
    line(p.seed, x);
  }
  if (P.length) line('合計', tot);
  table(`${ver} 規則×世界`, 'E(規則,世界)＝同じ入力の読み直しの追い出し数。順1＝規則(K0世界)/世界(規則K4)、順2＝規則(K4世界)/世界(規則K0)',
    ['シード', 'E(K0,K0世界)', 'E(K4,K0世界)', 'E(K0,K4世界)', 'E(K4,K4世界)', '自然の差', '順1 規則/世界', '順2 規則/世界'], rows);
  table(`${ver} 積の分解`, '追出＝門の番×(試み/門の番)×(追出/試み)。右3列は各因子の ln(K4自然/K0自然)、和が ln(追出の比)',
    ['シード', '門の番', '試み/番', '追出/試み', 'ln追出比', 'ln番', 'ln(試み/番)', 'ln(追出/試み)'], prod);
}

// ---- 5. 規則だけの変化 ----
h('5. 規則だけを替えた変化（同じ入力）');
table('世界ごとの K0→K4', '各記録を K0 と K4 で読み直した値（K0 → K4）', ['世界', '開いた番', '試み', '追出', '自分'],
  ALL.map((w) => {
    const [a, b] = GATES.map((g) => natural(w, g));
    return [w.name, ...(['open', 'attempts', 'ev', 'self'] as const).map((k) => `${a[k]}→${b[k]} (${sg(b[k] - a[k])})`)];
  }));
table('記録だけで開いた番と、結果が変わった番', '記録だけ＝規則K4で開き接触の記憶にない番。直接の追出＝その番自身で出た件数（記録がある相手なので挿入が起きず、作りの上で0）。右3列は同じ番で K4 が追い出し、K0 が違う結果のもの',
  ['世界', '記録だけで開', 'うち試み', '直接の追出', 'K4自分・K0他を追出', 'K4自分・K0追出なし', 'K4他を追出・K0追出なし'],
  ALL.map((w) => {
    const a = run(w, 'K0').turns, b = run(w, 'K4').turns;
    const only = b.filter((t) => t.cross && t.open && !t.contact);
    const n = (from: Out[], to: Out): number => b.filter((t, i) => outcome(t) === to && from.includes(outcome(a[i]))).length;
    return [w.name, only.length, only.filter((t) => t.attempt).length, only.filter((t) => t.attempt === 'self' || t.attempt === 'other').length,
      n(['other'], 'self'), n(['closed', 'update', 'room'], 'self'), n(['closed', 'update', 'room'], 'other')];
  }));
const GROUPS: { name: string; ws: World[] }[] = [
  ...(['07aaaac', '2ddd740'] as const).flatMap((ver) => GATES.map((g) => ({ name: `${ver} ${g}の世界`, ws: ALL.filter((w) => w.ver === ver && w.own === g) }))),
  { name: '全世界', ws: ALL },
].filter((g) => g.ws.length);
for (const g of GROUPS) {
  const m = OUTS.map(() => OUTS.map(() => 0));
  for (const w of g.ws) {
    const a = run(w, 'K0').turns, b = run(w, 'K4').turns;
    a.forEach((t, i) => {
      if (t.t !== b[i].t || t.a !== b[i].a || t.o !== b[i].o) throw new Error('番の対応がずれた ' + w.name);
      m[OUTS.indexOf(outcome(t))][OUTS.indexOf(outcome(b[i]))]++;
    });
  }
  table(`遷移 ${g.name}（${g.ws.length}本）`, '同じ番の結果。行＝K0の読み直し、列＝K4の読み直し', ['K0＼K4', ...OUT_JA, '計'],
    m.map((r, i) => [OUT_JA[i], ...r, sum(r)]));
}

// ---- 6. 追い出しの条件 ----
h('6. 自分が出た追い出し／他を追い出した追い出しの条件');
interface Case { self: boolean; allGE: boolean; adds: number; age: number; again: boolean; gap: number; order: number; partners: number; tie: boolean }
interface Rec { id: number; v: number; t: number; born: number; adds: number }
const live = (tick: number, e: Rec): number => e.v * Math.exp(-(tick - e.t) / 1000);
/** replay の番と追い出しに沿って記録の並びを作り直し、いちばん弱い既存の記録の回数と古さを取る（相手と値の一致を確かめる） */
function cases(w: World): Case[] {
  const r = run(w, w.own);
  const recs = new Map<number, Rec[]>();
  const out: Case[] = [];
  let ti = 0, ei = 0;
  for (const events of w.log.byTick) for (const row of events) {
    if (row[0] === 'm') {
      recs.set(row[2], []);
      recs.set(row[3], []);
      continue;
    }
    if (!(row[0] === 'g' || (row[0] === 'a' && row[4] === 1))) continue;
    const t = r.turns[ti++];
    if (!t.open) continue;
    let l = recs.get(t.a);
    if (!l) recs.set(t.a, (l = []));
    const e = l.find((x) => x.id === t.o);
    if (e) {
      e.v = live(t.t, e) + Math.max(0, t.gain);
      e.t = t.t;
      e.adds++;
      continue;
    }
    const rivals = l.slice();
    l.push({ id: t.o, v: Math.max(0, t.gain), t: t.t, born: t.t, adds: 1 });
    if (t.attempt !== 'self' && t.attempt !== 'other') continue;
    const ev: Eviction = r.evictions[ei++];
    let weak = rivals[0];
    for (const x of rivals) if (live(t.t, x) < live(t.t, weak)) weak = x;
    const gain = Math.max(0, t.gain);
    if (ev.holder !== t.a || (ev.self ? ev.victim !== t.o || live(t.t, weak) !== ev.minOther : ev.victim !== weak.id || live(t.t, weak) !== ev.v)) throw new Error(`作り直しが読み直しと合わない ${w.name} t=${t.t}`);
    out.push({ self: ev.self, allGE: rivals.every((x) => live(t.t, x) >= gain), adds: weak.adds, age: t.t - weak.born, again: t.evictedBefore, gap: t.reinsertGap ?? -1, order: t.order, partners: ev.openPartners, tie: ev.tie });
    l.splice(l.findIndex((x) => x.id === ev.victim), 1);
  }
  if (ti !== r.turns.length || ei !== r.evictions.length) throw new Error('作り直しの数が合わない ' + w.name);
  return out;
}
const byGate = GATES.map((g) => ALL.filter((w) => w.own === g).flatMap(cases));
const cols = byGate.flatMap((c) => [c.filter((x) => x.self), c.filter((x) => !x.self)]);
const AGE: [string, number, number][] = [['0', 0, 0], ['1', 1, 1], ['2-10', 2, 10], ['11-100', 11, 100], ['101-300', 101, 300], ['301+', 301, 1e9]];
const share = (name: string, pred: (x: Case) => boolean): (string | number)[] => [name, ...cols.map((c) => frac(c.filter(pred).length, c.length))];
table(`K0の世界(${ALL.filter((w) => w.own === 'K0').length}本)・K4の世界(${ALL.filter((w) => w.own === 'K4').length}本)を版をまたいで合算`,
  '走行と同じ規則の追い出し。既存4件＝挿入前の4記録、最弱＝その中で今の値が最小（同値は並びの先）。割合は列の追い出し数に対する',
  ['条件', 'K0 自分', 'K0 他', 'K4 自分', 'K4 他'],
  cols.some((c) => c.length) ? [
    ['件数', ...cols.map((c) => c.length)],
    share('既存4件すべて ≥ 新入りの gain', (x) => x.allGE),
    share('最弱の蓄積回数 1', (x) => x.adds === 1),
    share('最弱の蓄積回数 2+', (x) => x.adds >= 2),
    share('新入り：初めての挿入', (x) => !x.again),
    share('新入り：追い出し後の入れ直し', (x) => x.again),
    ...([['0', 0, 0], ['1', 1, 1], ['2-10', 2, 10], ['11-100', 11, 100], ['101+', 101, 1e9]] as const).map(([n, lo, hi]) => share(`入れ直しまで ${n}拍`, (x) => x.gap >= lo && x.gap <= hi)),
    ...([['1', 1, 1], ['2-4', 2, 4], ['5', 5, 5], ['6-8', 6, 8], ['9+', 9, 1e9]] as const).map(([n, lo, hi]) => share(`本人のその拍で ${n} 番目`, (x) => x.order >= lo && x.order <= hi)),
    ...([['≤4', 0, 4], ['5-6', 5, 6], ['7-8', 7, 8], ['9+', 9, 1e9]] as const).map(([n, lo, hi]) => share(`その拍の開いた相手 ${n}人`, (x) => x.partners >= lo && x.partners <= hi)),
    share('出た記録と今の値が同じ記録が他にある', (x) => x.tie),
  ] : []);
table('P(自分が出た | 追い出し)：最弱の古さ別', '古さ＝最弱の記録ができてからの拍。欄は 自分/追い出し (%)', ['最弱の古さ', 'K0の世界', 'K4の世界'],
  AGE.map(([n, lo, hi]) => [n, ...byGate.map((c) => {
    const x = c.filter((y) => y.age >= lo && y.age <= hi), s = x.filter((y) => y.self).length;
    return `${s}/${x.length} (${pct(s, x.length)}%)`;
  })]));

// ---- 7. 進みへの効き ----
h('7. 枠 4・8・∞ の進みへの効き（同じ入力）');
const SLOTS = [4, 8, Infinity];
const slotName = (s: number): string => (s === Infinity ? '∞' : String(s));
const pkey = (p: { h: number; a: number }): string => `${p.h}:${p.a}`;
for (const g of GROUPS) {
  const rate: (string | number)[][] = [], reach: (string | number)[][] = [], formed: (string | number)[][] = [];
  for (const gate of GATES) {
    for (const slots of SLOTS) {
      const rs = g.ws.map((w) => run(w, gate, slots));
      const cs = rs.map(crowd);
      const c = (fn: (x: ReturnType<typeof crowd>) => number): number => sum(cs.map(fn));
      const P = rs.flatMap((r) => r.pairs);
      const E = rs.flatMap((r) => r.evictions);
      const name = `${gate} 枠${slotName(slots)}`;
      rate.push([name, pct(c((x) => x.open[0]), c((x) => x.turn[0])), pct(c((x) => x.open[1]), c((x) => x.turn[1])), pct(c((x) => x.end[0]), c((x) => x.turn[0])), pct(c((x) => x.end[1]), c((x) => x.turn[1])),
        pct(c((x) => x.one), c((x) => x.total)), pct(c((x) => x.oneEnd), c((x) => x.total)), E.length, pct(sum(E.map((e) => e.v)), sum(rs.flatMap((r) => r.totalGain)))]);
      reach.push([name, P.length, P.filter((p) => p.side[1].first20 >= 0).length, P.filter((p) => p.side[0].first20 >= 0).length, P.filter((p) => p.side[0].first20 >= 0 && p.side[1].first20 >= 0).length]);
      const F = P.filter((p) => p.formed >= 0);
      formed.push([name, F.length, F.filter((p) => p.evictionsAtForm > 0).length]);
    }
  }
  table(`率と片側 ${g.name}`, '開%＝開いた番/門の番、残%＝拍終わりに残った番/門の番、片側＝組×拍のうち片方だけ（開／拍終わり）（いずれも crowd.ts の定義）。失った値%＝追い出された記録の今の値の和/全 gain の和',
    ['規則', '開 海→山%', '開 山→海%', '残 海→山%', '残 山→海%', '片側(開)%', '片側(拍終わり)%', '追出', '失った値%'], rate);
  table(`20到達 ${g.name}`, '番の直後に記録が残り値≥20になったことのある側を持つ組の数（山側＝山→海、海側＝海→山）', ['規則', '組', '山側', '海側', '両側'], reach);
  table(`成立した組 ${g.name}`, '記録上で実際に成立した組のうち、成立までにその組の記録（どちらかの側）が1回以上追い出された組', ['規則', '成立', '追い出しあり'], formed);
  const delay: (string | number)[][] = [];
  for (const gate of GATES) {
    const d: number[] = [];
    let only = 0, onlySeaInf = 0, onlySea4 = 0, onlyFormed = 0;
    for (const w of g.ws) {
      const four = new Map(run(w, gate, 4).pairs.map((p) => [pkey(p), p]));
      for (const q of run(w, gate, Infinity).pairs) {
        const p = four.get(pkey(q))!;
        if (q.side[1].first20 < 0) continue;
        if (p.side[1].first20 >= 0) d.push(p.side[1].first20 - q.side[1].first20);
        else {
          only++;
          if (q.side[0].first20 >= 0) onlySeaInf++;
          if (p.side[0].first20 >= 0) onlySea4++;
          if (q.formed >= 0) onlyFormed++;
        }
      }
    }
    delay.push([gate, d.length, d.length ? f(median(d)) : '-', d.length ? Math.max(...d) : '-', d.filter((x) => x > 0).length, only, onlySeaInf, onlySea4, onlyFormed]);
  }
  table(`山側の20到達の遅れと、∞だけで届く組 ${g.name}`, '遅れ＝山側が最初に20に届いた拍（枠4 − 枠∞）、両方で届いた組。∞のみ＝山側が枠∞では届き枠4では届かない組。そのうち海側も届く数（枠∞／枠4）と、記録上は成立した数',
    ['規則', '両方届く組', '遅れ中央', '遅れ最大', '遅れ>0の組', '∞のみ', '海側も(∞)', '海側も(枠4)', '成立(記録)'], delay);
}
