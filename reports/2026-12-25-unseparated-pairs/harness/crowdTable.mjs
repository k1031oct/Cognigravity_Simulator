// ハーネスDの集計。使い方: node crowdTable.mjs crowd.jsonl
import { readFileSync } from 'node:fs';
const r = readFileSync(process.argv[2], 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const avg = (q, f) => (q.length ? +(q.reduce((a, x) => a + f(x), 0) / q.length).toFixed(2) : null);
for (const d of ['山→海', '海→山']) for (const k of [true, false]) {
  const q = r.filter((x) => x.dir === d && x.known === k);
  console.log(d, k ? '記憶にある' : '記憶にない', JSON.stringify({ 番: q.length, 器の件数: avg(q, (x) => x.n), 器の最小の強さ: avg(q, (x) => x.min), 最小が3の割合: avg(q, (x) => (x.min >= 2.99 ? 1 : 0)), そばで見えている人数: avg(q, (x) => x.crowd), そばが9人以上の割合: avg(q, (x) => (x.crowd > 8 ? 1 : 0)), 器の内のそばの人: avg(q, (x) => x.presentInMemory), 積み: avg(q, (x) => x.pend), 積み3未満の割合: avg(q, (x) => (x.pend < 2.99 ? 1 : 0)) }));
}
for (const d of ['山→海', '海→山']) {
  const o = {};
  for (const x of r.filter((y) => y.dir === d)) { const b = x.crowd <= 8 ? '8人以下' : x.crowd <= 12 ? '9-12人' : x.crowd <= 16 ? '13-16人' : '17人以上'; (o[b] ??= [0, 0])[x.known ? 0 : 1]++; }
  console.log(d, 'そばの人数ごと［記憶にある番, ない番］', JSON.stringify(o));
  const t = {};
  for (const x of r.filter((y) => y.dir === d)) { const b = Math.floor(x.timer / 10) * 10; (t[b] ??= [0, 0])[x.known ? 0 : 1]++; }
  console.log(d, '意識を得てからの拍ごと［ある, ない］', JSON.stringify(t));
}
const runs = [];
const by = {};
for (const x of r) (by[`${x.a}>${x.o}`] ??= []).push(x);
const last = { '山→海': { in: 0, out: 0, evictFull: 0 }, '海→山': { in: 0, out: 0, evictFull: 0 } };
for (const q of Object.values(by)) for (let i = 1; i < q.length; i++) if (q[i].t === q[i - 1].t + 1) {
  const L = last[q[i].dir];
  if (!q[i - 1].known && q[i].known) L.in++;
  if (q[i - 1].known && !q[i].known) { L.out++; if (q[i].min >= 2.99) L.evictFull++; }
}
console.log('隣り合う拍での出入り（out のうち evictFull＝器が全員 3 で埋まっていた）', JSON.stringify(last));
