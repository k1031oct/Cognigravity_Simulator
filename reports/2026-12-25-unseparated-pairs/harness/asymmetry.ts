/**
 * ハーネスC：A の記録から、向き合う二人の蓄積の差を分ける（静的な集計。世界は動かさない）
 * 使い方: npx tsx .../asymmetry.ts Aの出力先 出力.json
 * X＝山の民→海の民の蓄積（ha）、Y＝海の民→山の民（ah）。時点 T の差 v_X(T)−v_Y(T) ＝ (a) 片方だけが蓄積した拍（止めたゲート別）＋(b) 双方が蓄積した拍の増分の差
 *  ＋(c1) 薄れ exp(−(T−t)/1000) ＋(c2) 押し出し。残差を出す
 */
import { readFileSync, writeFileSync } from 'node:fs';

declare const process: { argv: string[] };
type D = { acc: boolean; gate: string | null; v: number; gain: number; guess: boolean | null; lost: string | null; offer: number | null };
type Row = { pair: string; t: number; ha: D; ah: D };
const [dir, outFile] = process.argv.slice(2);
const LAST = (JSON.parse(readFileSync(`${dir}/summary.json`, 'utf8')) as { beats?: number }).beats ?? Infinity;
// summary.json の後に同じプロセスで走らせた介入の拍は除く（拍＝tick）
const rows = readFileSync(`${dir}/rows.jsonl`, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Row).filter((r) => r.t <= LAST);
const events = readFileSync(`${dir}/events.jsonl`, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l) as Record<string, any>).filter((e) => e.tick <= LAST);
const byPair = new Map<string, Row[]>();
for (const r of rows) (byPair.get(r.pair) ?? byPair.set(r.pair, []).get(r.pair)!).push(r);

function split(pair: string, rs: Row[], T: number, measured: { x: number; y: number }): Record<string, unknown> {
  const a: Record<string, { beats: number; v: number }> = {};
  const b: Record<string, { beats: number; v: number }> = {};
  const add = (o: typeof a, k: string, v: number): void => {
    const e = (o[k] ??= { beats: 0, v: 0 });
    e.beats++;
    e.v += v;
  };
  let fade = 0;
  let evict = 0;
  let both = 0;
  let onlyX = 0;
  let onlyY = 0;
  let evictX = 0;
  let evictY = 0;
  let prev: { t: number; x: number; y: number } | null = null;
  const decay = (t: number): number => Math.exp(-(T - t) / 1000);
  for (const r of rs) {
    if (r.t > T) break;
    const gX = r.ha.acc ? r.ha.gain : 0;
    const gY = r.ah.acc ? r.ah.gain : 0;
    if (r.ha.acc && r.ah.acc) {
      both++;
      add(b, `推量 X=${r.ha.guess ? 'あり' : 'なし'} Y=${r.ah.guess ? 'あり' : 'なし'}`, gX - gY);
    } else if (r.ha.acc) {
      onlyX++;
      add(a, `Yを止めた:${r.ah.gate}`, gX);
    } else if (r.ah.acc) {
      onlyY++;
      add(a, `Xを止めた:${r.ha.gate}`, -gY);
    }
    fade += gX * (decay(r.t) - 1) - gY * (decay(r.t) - 1);
    // 押し出し：拍の後の値が「前の値×薄れ＋この拍の増分」より小さい分（同じ拍の中で押し出されて作り直された分も含む）。
    // 成立の拍は記録が空になるので、測った成立時点の値を使う
    const vx = r.t === T ? measured.x : r.ha.v;
    const vy = r.t === T ? measured.y : r.ah.v;
    const f = prev ? Math.exp(-(r.t - prev.t) / 1000) : 0;
    const lossX = (prev ? prev.x * f : 0) + gX - vx;
    const lossY = (prev ? prev.y * f : 0) + gY - vy;
    // 成立の拍の値は events の丸め（3桁）なので、その大きさの差は押し出しに数えない
    if (lossX > 0.002) (evictX++, (evict -= lossX * decay(r.t)));
    if (lossY > 0.002) (evictY++, (evict += lossY * decay(r.t)));
    prev = { t: r.t, x: vx, y: vy };
  }
  const sum = (o: typeof a): number => Object.values(o).reduce((s, e) => s + e.v, 0);
  const diff = measured.x - measured.y;
  const rnd = (o: typeof a): unknown => Object.fromEntries(Object.entries(o).map(([k, e]) => [k, { beats: e.beats, v: +e.v.toFixed(4) }]));
  return { pair, T, vX: +measured.x.toFixed(4), vY: +measured.y.toFixed(4), diff: +diff.toFixed(4), bothBeats: both, onlyXBeats: onlyX, onlyYBeats: onlyY, evictionsX: evictX, evictionsY: evictY, a_beatCount: +sum(a).toFixed(4), a_byGate: rnd(a), b_gain: +sum(b).toFixed(4), b_byGuess: rnd(b), c_fade: +fade.toFixed(4), c_evict: +evict.toFixed(4), residual: +(diff - sum(a) - sum(b) - fade - evict).toFixed(6) };
}

const out: unknown[] = [];
const equalish: unknown[] = [];
for (const [pair, rs] of byPair) {
  const [h, a] = pair.split('-').map(Number);
  const offers = events.filter((e) => e.kind === 'offer' && e.pair === pair);
  const consent = events.find((e) => e.kind === 'consent' && e.pair === pair);
  const onlyOne = rs.some((r) => r.ha.acc !== r.ah.acc);
  const offerers = new Set(offers.map((o) => o.offerer));
  const category = consent ? '成立' : offerers.size === 1 ? '片方だけ申し出' : offerers.size === 2 ? '双方申し出・未成立' : onlyOne ? '申し出なし・片方だけの拍あり' : '申し出なし・常に双方';
  const at = (T: number): Record<string, unknown> => {
    const row = [...rs].reverse().find((r) => r.t <= T)!;
    let measured = { x: row.ha.v, y: row.ah.v };
    if (consent && T === consent.tick) measured = consent.consenter === h ? { x: consent.vConsenter, y: consent.vOfferer } : { x: consent.vOfferer, y: consent.vConsenter };
    else measured = { x: row.ha.v * Math.exp(-(T - row.t) / 1000), y: row.ah.v * Math.exp(-(T - row.t) / 1000) };
    return split(pair, rs, T, measured);
  };
  const lastAcc = [...rs].reverse().find((r) => r.ha.acc || r.ah.acc)!.t;
  for (const o of offers) {
    const r = rs.find((x) => x.t === o.tick)!;
    const tgt = o.target === h ? r.ha : r.ah;
    const gains = rs.map((x) => (o.target === h ? x.ha : x.ah)).filter((d) => d.acc).map((d) => d.gain);
    const oneBeat = tgt.acc ? tgt.gain : gains.length ? gains.reduce((s, g) => s + g, 0) / gains.length : 0;
    equalish.push({ pair, tick: o.tick, offerer: o.offerer, offererIs: o.offererSpecies, vOfferer: +o.vOfferer.toFixed(3), vTarget: +o.vTarget.toFixed(3), targetOneBeatGain: +oneBeat.toFixed(3), withinOneBeat: Math.abs(o.vOfferer - o.vTarget) <= oneBeat + 1e-9, within10pct: o.vTarget >= 18 });
  }
  out.push({ pair, hl: h, ab: a, category, atFirstOffer: offers.length ? at(offers[0].tick) : null, atLastAccumulation: at(lastAcc) });
}
writeFileSync(outFile, JSON.stringify({ pairs: out, offers: equalish }, null, 1));
const cats: Record<string, number> = {};
for (const p of out as { category: string }[]) cats[p.category] = (cats[p.category] ?? 0) + 1;
const maxRes = Math.max(0, ...(out as any[]).flatMap((p) => [p.atFirstOffer, p.atLastAccumulation]).filter(Boolean).map((x) => Math.abs(x.residual)));
console.log('組の分類', JSON.stringify(cats), '残差の最大', maxRes);
console.log('申し出', equalish.length, '1拍分以内', (equalish as any[]).filter((x) => x.withinOneBeat).length, '相手が18以上', (equalish as any[]).filter((x) => x.within10pct).length);
for (const p of out as any[]) if (p.atFirstOffer) console.log(JSON.stringify({ category: p.category, ...p.atFirstOffer }));
