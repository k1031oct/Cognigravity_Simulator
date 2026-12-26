/**
 * 補足の集計：拍の終わりまで残った割合と、混雑の度合い。replay.ts の読み直しを使う（読むだけ）。
 * tables.ts の「残った」は本人の番の直後。ここでは、同じ拍の本人の後の番で押し出された分も除く。
 * 使い方: tsx crowd.ts 見出し:K0|K4:記録名,記録名,... ...（記録名は拡張子なし。, でつないだ記録は合計する）
 */
import { readLog, simulate, ruleName, type Rule } from './replay';
declare const process: { argv: string[] };
const pct = (x: number, y: number): string => (y ? ((100 * x) / y).toFixed(1) : '-');
const variants: Omit<Rule, 'gate'>[] = [
  { slots: 4, victim: 'weak' }, { slots: 4, victim: 'lru' }, { slots: 4, victim: 'weak', pend: 'pend' }, { slots: 4, victim: 'weak', pend: 'pendG' },
  { slots: 6, victim: 'weak' }, { slots: 8, victim: 'weak' }, { slots: Infinity, victim: 'weak' },
];
const row = (x: unknown[]): void => console.log('| ' + x.join(' | ') + ' |');
row(['記録', '規則', '番 海→山', '番 山→海', '開 海→山%', '開 山→海%', '拍終わりに残 海→山%', '拍終わりに残 山→海%', '両側の番(組×拍)', '組×拍', '片側(開)%', '片側(拍終わり)%', '両側(開)%', '両側(拍終わり)%', '挿入の試み', '押し出し', '自分', '山の本人×拍', '開いた相手5人以上', '9人以上', '番のあった山の民', '上位1人の押し出し%', '上位3人%', '成立(記録)']);
console.log('|' + '---|'.repeat(24));
for (const arg of process.argv.slice(2)) {
  const [name, gate, files] = arg.split(':');
  const logs = files.split(',').map(readLog);
  for (const v of variants) {
    const rule: Rule = { gate: gate as 'K0' | 'K4', ...v };
    if (v.pend === 'pendG' && gate === 'K0') continue;
    const s = { turn: [0, 0], open: [0, 0], end: [0, 0], both: 0, total: 0, one: 0, oneEnd: 0, two: 0, twoEnd: 0, att: 0, ev: 0, self: 0, hb: 0, h5: 0, h9: 0, hi: 0, formed: 0 };
    const tops: number[] = [];
    for (const log of logs) {
      const r = simulate(log, rule);
      // その番より後（同じ番を含む）に、同じ本人のその拍の番で押し出されたか
      const gone = new Map<string, number>();
      for (const e of r.evictions) gone.set(`${e.t}:${e.holder}:${e.victim}`, Math.max(gone.get(`${e.t}:${e.holder}:${e.victim}`) ?? 0, e.order));
      const beat = new Map<string, (null | { open: boolean; end: boolean })[]>();
      const holders = new Map<string, number>();
      const hi = new Set<number>();
      for (const x of r.turns) {
        if (x.dir > 1) continue;
        const end = x.open && !((gone.get(`${x.t}:${x.a}:${x.o}`) ?? 0) >= x.order);
        s.turn[x.dir]++;
        if (x.open) s.open[x.dir]++;
        if (end) s.end[x.dir]++;
        if (x.attempt) s.att++;
        const k = x.dir === 1 ? `${x.t}:${x.a}:${x.o}` : `${x.t}:${x.o}:${x.a}`;
        let b = beat.get(k);
        if (!b) beat.set(k, (b = [null, null]));
        b[x.dir] = { open: x.open, end };
        if (x.dir === 1) {
          holders.set(`${x.t}:${x.a}`, x.openPartners);
          hi.add(x.a);
        }
      }
      for (const [p, q] of beat.values()) {
        s.total++;
        if (p && q) s.both++;
        const one = (f: 'open' | 'end'): boolean => (p && q ? p[f] !== q[f] : !!(p ?? q)![f]);
        const two = (f: 'open' | 'end'): boolean => !!p && !!q && p[f] && q[f];
        if (one('open')) s.one++;
        if (one('end')) s.oneEnd++;
        if (two('open')) s.two++;
        if (two('end')) s.twoEnd++;
      }
      const by = new Map<number, number>();
      for (const e of r.evictions) by.set(e.holder, (by.get(e.holder) ?? 0) + 1);
      tops.push(...by.values());
      s.ev += r.evictions.length;
      s.self += r.evictions.filter((e) => e.self).length;
      for (const n of holders.values()) {
        s.hb++;
        if (n >= 5) s.h5++;
        if (n >= 9) s.h9++;
      }
      s.hi += hi.size;
      s.formed += r.pairs.filter((p) => p.formed >= 0).length;
    }
    tops.sort((a, b) => b - a);
    row([name, ruleName(rule), s.turn[0], s.turn[1], pct(s.open[0], s.turn[0]), pct(s.open[1], s.turn[1]), pct(s.end[0], s.turn[0]), pct(s.end[1], s.turn[1]), s.both, s.total, pct(s.one, s.total), pct(s.oneEnd, s.total), pct(s.two, s.total), pct(s.twoEnd, s.total),
      s.att, s.ev, s.self, s.hb, s.h5, s.h9, s.hi, pct(tops[0] ?? 0, s.ev), pct(tops.slice(0, 3).reduce((a, b) => a + b, 0), s.ev), s.formed]);
  }
}
