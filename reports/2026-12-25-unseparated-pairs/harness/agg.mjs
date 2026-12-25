// C の結果と A の rows の集計。使い方: node agg.mjs raw の場所
import { readFileSync } from 'node:fs';
const R = process.argv[2];
for (const v of ['ff01476', '23d2799']) {
  const c = JSON.parse(readFileSync(`${R}/C-asymmetry-${v}.json`, 'utf8'));
  const A = JSON.parse(readFileSync(`${R}/A-${v}/summary.json`, 'utf8'));
  console.log(`==== ${v} 指紋 ${A.fingerprint} 追跡の組 ${A.pairs.length}`);
  for (const cat of ['片方だけ申し出', '成立']) {
    const ps = c.pairs.filter((p) => p.category === cat);
    const t = { n: ps.length, diff: 0, a: 0, b: 0, fade: 0, evict: 0, both: 0, onlyX: 0, onlyY: 0, evX: 0, evY: 0 };
    const g = {}, bg = {};
    for (const p of ps) {
      const x = p.atFirstOffer;
      t.diff += x.diff; t.a += x.a_beatCount; t.b += x.b_gain; t.fade += x.c_fade; t.evict += x.c_evict; t.both += x.bothBeats; t.onlyX += x.onlyXBeats; t.onlyY += x.onlyYBeats; t.evX += x.evictionsX; t.evY += x.evictionsY;
      for (const [o, src] of [[g, x.a_byGate], [bg, x.b_byGuess]]) for (const [k, e] of Object.entries(src)) { o[k] ??= { beats: 0, v: 0, pairs: 0 }; o[k].beats += e.beats; o[k].v = +(o[k].v + e.v).toFixed(2); o[k].pairs++; }
    }
    for (const k of ['diff', 'a', 'b', 'fade', 'evict']) t[k] = +t[k].toFixed(2);
    console.log(cat, '（最初の申し出の時点。X＝山→海、Y＝海→山）', JSON.stringify(t));
    console.log(' a(ゲート別)', JSON.stringify(g));
    console.log(' b(推量別)', JSON.stringify(bg));
  }
  const all = { acc: {}, gates: {} };
  for (const d of ['ha', 'ah']) {
    let acc = 0, gain = 0, guess = 0; const g = {};
    for (const p of A.pairs) { const x = p[d]; acc += x.accBeats; gain += x.gainSum; guess += x.guessBeats; for (const [k, n] of Object.entries(x.gates)) g[k] = (g[k] ?? 0) + n; }
    console.log(d === 'ha' ? '山→海' : '海→山', '蓄積拍', acc, '増分計', +gain.toFixed(1), '推量あり拍', guess, '止めたゲート(1500拍まで)', JSON.stringify(g));
  }
  const offers = A.pairs.flatMap((p) => p.offers);
  const by = {};
  for (const o of offers) { const k = `${o.offererSpecies}→${o.targetSpecies}`; by[k] ??= { n: 0, consented: 0 }; by[k].n++; if (o.consentedTick) by[k].consented++; }
  console.log('申し出の向き', JSON.stringify(by));
}
