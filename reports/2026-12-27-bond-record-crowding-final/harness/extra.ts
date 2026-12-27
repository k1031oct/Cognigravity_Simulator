/**
 * 補足の集計（読むだけ）：両側に残る割合、上限なしだけで両側が20に届く組の内訳、直し方の候補の仮想計算。
 * 使い方: node_modules/.bin/tsx reports/2026-12-27-bond-record-crowding-final/harness/extra.ts
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readLog, simulate, ruleName, type Rule, type Result, type Log } from './replay2';
const H = dirname(fileURLToPath(import.meta.url));
const OLD = join(H, '../../2026-12-26-bond-record-crowding/raw'), NEW = join(H, '../raw');
const S3 = [1598, 1000, 4242], S6 = [...S3, 7, 42, 2026];
const K0 = [...S3.map((s) => join(OLD, `k_K0_${s}`)), ...S6.map((s) => join(NEW, `hs_K0_${s}`))];
const K4 = [...S3.map((s) => join(OLD, `k_K4_${s}`)), ...S3.map((s) => join(OLD, `head_${s}`)), ...[7, 42, 2026].map((s) => join(NEW, `hs_K4_${s}`))];
const logs = new Map<string, Log>([...K0, ...K4].map((p) => [p, readLog(p)]));
const pct = (a: number, b: number): string => (b ? ((100 * a) / b).toFixed(1) : '-');
const row = (x: unknown[]): void => console.log('| ' + x.join(' | ') + ' |');
const head = (x: string[]): void => { row(x); row(x.map(() => '---')); };
const nm = (p: string): string => p.split('/').pop()!;

/** 拍の終わりに両側・片側が残った組×拍。向きごとに、その拍の最後の状態で数える */
function kept(r: Result) {
  const gone = new Map<string, number>();
  for (const e of r.evictions) { const k = `${e.t}:${e.holder}:${e.victim}`; gone.set(k, Math.max(gone.get(k) ?? 0, e.order)); }
  const beat = new Map<string, [number, number, number, number]>(); // 番 海,山／残 海,山
  for (const t of r.turns) {
    if (t.dir > 1) continue;
    const k = t.dir === 1 ? `${t.t}:${t.a}:${t.o}` : `${t.t}:${t.o}:${t.a}`;
    let b = beat.get(k);
    if (!b) beat.set(k, (b = [0, 0, 0, 0]));
    b[t.dir] = 1;
    b[2 + t.dir] = t.open && !((gone.get(`${t.t}:${t.a}:${t.o}`) ?? 0) >= t.order) ? 1 : 0;
  }
  let mutual = 0, both = 0, hi = 0, sea = 0;
  for (const b of beat.values()) if (b[0] && b[1]) { mutual++; if (b[2] && b[3]) both++; else if (b[3]) hi++; else if (b[2]) sea++; }
  return { mutual, both, hi, sea };
}
const RULES: Rule[] = [
  { gate: 'K0', slots: 4, victim: 'weak' }, { gate: 'K0', slots: Infinity, victim: 'weak' },
  { gate: 'K4', slots: 4, victim: 'weak' }, { gate: 'K4', slots: 4, victim: 'stay' }, { gate: 'K4', slots: 4, victim: 'gone' }, { gate: 'K4', slots: 4, victim: 'lru' },
  { gate: 'K4', slots: 4, victim: 'weak', pend: 'pendG' }, { gate: 'K4', slots: 6, victim: 'weak' }, { gate: 'K4', slots: 8, victim: 'weak' }, { gate: 'K4', slots: Infinity, victim: 'weak' },
];
for (const [title, ps] of [['K0の世界（9本）', K0], ['K4の世界（9本）', K4]] as const) {
  console.log(`\n## ${title}：同じ入力。両方に番のあった組×拍のうち、拍の終わりに両側／片側だけ記録が残った割合\n`);
  head(['規則', '両側%', '山だけ%', '海だけ%', '追い出し', '自分', '20到達 山', '20到達 海', '20到達 両側', '失った値%', 'いちばん強い記録が現行と違う%']);
  const base = ps.map((p) => simulate(logs.get(p)!, { gate: 'K4', slots: 4, victim: 'weak' }));
  for (const rule of RULES) {
    const rs = ps.map((p) => simulate(logs.get(p)!, rule));
    const k = rs.map(kept).reduce((a, b) => ({ mutual: a.mutual + b.mutual, both: a.both + b.both, hi: a.hi + b.hi, sea: a.sea + b.sea }));
    const ev = rs.flatMap((r) => r.evictions), P = rs.flatMap((r) => r.pairs);
    const g = rs.reduce((a, r) => a + r.totalGain[0] + r.totalGain[1], 0);
    let n = 0, d = 0;
    rs.forEach((r, i) => { for (const [key, v] of r.tops) { const u = base[i].tops.get(key); if (u === undefined || u < 0 || v < 0) continue; n++; if (u !== v) d++; } });
    row([ruleName(rule), pct(k.both, k.mutual), pct(k.hi, k.mutual), pct(k.sea, k.mutual), ev.length, ev.filter((e) => e.self).length,
      P.filter((p) => p.side[1].first20 >= 0).length, P.filter((p) => p.side[0].first20 >= 0).length, P.filter((p) => p.side[0].first20 >= 0 && p.side[1].first20 >= 0).length,
      pct(ev.reduce((a, e) => a + e.v, 0), g), pct(d, n)]);
  }
}
console.log('\n## 門 K4・同じ入力：両側が20に届く組が枠∞にはあり枠4にはない（混雑が止めうる組の上限）\n');
head(['世界', '枠4で両側', '枠∞で両側', '枠∞だけ', 'その山の民の人数', 'うち走行中に別の相手と成立した山の民', '成立(記録)']);
for (const p of [...K0, ...K4]) {
  const L = logs.get(p)!;
  const both = (x: Result) => new Map(x.pairs.filter((q) => q.side[0].first20 >= 0 && q.side[1].first20 >= 0).map((q) => [`${q.h}:${q.a}`, q]));
  const A = both(simulate(L, { gate: 'K4', slots: 4, victim: 'weak' })), B = both(simulate(L, { gate: 'K4', slots: Infinity, victim: 'weak' }));
  const only = [...B.entries()].filter(([k]) => !A.has(k)).map(([, q]) => q.h);
  const m = L.byTick.flat().filter((r) => r[0] === 'm');
  const taken = new Set(m.flatMap((r) => [r[2], r[3]]));
  const hs = [...new Set(only)];
  row([nm(p), A.size, B.size, only.length, hs.length, hs.filter((x) => taken.has(x)).length, m.length]);
}
console.log('\n## 自然走行：向きの内訳と、混み具合（門の番の相手が9人以上の本人×拍）\n');
head(['世界', '追い出し 山→海', '海→山', '本人×拍 5〜8人', '9人以上', '9人以上の拍で起きた追い出し']);
const xs: number[] = [], ys: number[] = [];
for (const p of [...K0, ...K4]) {
  const r = simulate(logs.get(p)!, { gate: K0.includes(p) ? 'K0' : 'K4', slots: 4, victim: 'weak' });
  const m = new Map<string, Set<number>>();
  for (const t of r.turns) if (t.dir === 1) { const k = `${t.t}:${t.a}`; (m.get(k) ?? m.set(k, new Set()).get(k)!).add(t.o); }
  const n = (lo: number, hi: number): number => [...m.values()].filter((x) => x.size >= lo && x.size <= hi).length;
  row([nm(p), r.evictions.filter((e) => e.dir === 1).length, r.evictions.filter((e) => e.dir === 0).length, n(5, 8), n(9, 1e9), r.evictions.filter((e) => (m.get(`${e.t}:${e.holder}`)?.size ?? 0) >= 9).length]);
  if (p !== join(OLD, 'k_K0_1598')) { xs.push(n(5, 1e9)); ys.push(r.evictions.length); } // hs_K0_1598 と数が同じなので片方だけ
}
const mean = (v: number[]): number => v.reduce((a, b) => a + b, 0) / v.length, mx = mean(xs), my = mean(ys);
const cov = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0);
console.log(`\n相手が5人以上の本人×拍と押し出しの数の相関（17走行）：r=${(cov / Math.sqrt(xs.reduce((a, x) => a + (x - mx) ** 2, 0) * ys.reduce((a, y) => a + (y - my) ** 2, 0))).toFixed(2)}`);
