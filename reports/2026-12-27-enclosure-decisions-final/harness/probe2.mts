/** 自然走行の記録（src は変えない）。引数：木の根 シード 日数 出力 印（避ける升。mask.mts の写し。両方の版で同じものを使う） */
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
const [root, seedS, daysS, out, mask] = process.argv.slice(2);
const { newEngine, fingerprint } = await import(`${root}/scripts/timescale/lib.ts`);
const { bandAt } = await import(`${root}/src/models/Geography.ts`);
const { geoIndex } = await import(`${root}/src/models/geo/GeoGrid.ts`);
const { bodyTermsOf, atFeedBand } = await import(`${root}/src/models/BodyTerms.ts`);
const m = readFileSync(mask);
const e = newEngine(+seedS);
let s = e.getState();
const path = (a: any, tick: number): string => tick === 0 ? '創世' : a.role?.includes?.('原型') || a.genesis === 'prototype' ? '原型' : a.species === 'human' ? '人間（出生・昇華など）' : a.motherId >= 0 && a.fatherId >= 0 ? '出生' : a.motherId >= 0 || a.fatherId >= 0 ? '再出現' : a.species === 'abyssal' ? '湧き' : '不明';
const rec = new Map<number, any>();
const inc = (o: Record<string, number>, k: string, n = 1): void => { o[k] = (o[k] ?? 0) + n; };
const X: any = { apart: {}, apartP: {}, strandedFeed: {}, homeRebel: {} };
const T: Record<string, Record<string, number>> = { 表示: {}, 食い違い: {}, 動き: {}, 意図: {}, 職務: {}, 行き先: {}, 材場: {}, 回数の変化: {}, 遷移: {} };
const look = (tick: number): void => {
  for (const a of s.agents) {
    const c = geoIndex(a.x, a.y), band = bandAt(a.x, a.y);
    let r = rec.get(a.id);
    if (!r) rec.set(a.id, (r = { id: a.id, sp: a.species, founder: tick === 0, how: path(a, tick), born: tick, startMask: m[c], startBand: band, enc: 0, run: 0, maxRun: 0, last: tick, rebel: 0, apart: 0, noWay: 0, px: a.x, py: a.y, pf: null, pc: '', ps: 0 }));
    r.last = tick;
    if (m[c] & 2) { r.enc++; r.run++; r.maxRun = Math.max(r.maxRun, r.run); } else r.run = 0;
    r.noWay = Math.max(r.noWay, a.noWay?.length ?? 0);
    if (a.intent?.startsWith('拠点の材（黒木材）を採り')) inc(T.材場, `${a.species}:${a.noWay?.length ? '着けない覚えあり' : '覚えなし'}`);
    const feed = a.species === 'human' ? null : atFeedBand(bodyTermsOf(a), a);
    if (a.isRebel && a.species !== 'human') {
      const st = a.cycleState, k = `${a.species}:${st}`, d = Math.hypot(a.x - r.px, a.y - r.py);
      r.rebel++; if (st === 'apart') r.apart++;
      inc(T.表示, `${k}:${feed ? '食べ・休める帯の中' : '帯の外'}`);
      const want = (f: boolean): string => (f ? 'apart' : 'stranded');
      if (st !== want(feed)) inc(T.食い違い, `${k}:${r.pf === null ? 'その拍に現れた' : r.pc === '' ? 'その拍に反抗した' : st === want(r.pf) ? '拍の初めの位置とは合う（その拍に帯をまたいだ）' : '拍の初めの位置とも合わない'}`);
      if (r.pc && r.pc !== st) inc(T.遷移, `${a.species}:${r.pc}→${st}`);
      if (st === 'apart' && r.pc === 'apart' && r.ps !== a.strandedCycles) inc(T.回数の変化, a.species);
      if (st === 'apart') {
        const q = a.motion, dd = q ? Math.hypot(q.target.x - a.x, q.target.y - a.y) : -1;
        const why = !q ? '行き先なし' : a.spatial?.trapped ? '閉じ込め' : q.leave ? '避ける向き' : q.rel <= 0 ? '留まる判断(rel0)' : dd <= 0.015 ? '行き先に着いている' : a.detour ? '伝い歩き中' : '行き先へまっすぐ';
        inc(X.apart, `${a.species}:${why}:${d * 6100 < 1 ? '1m未満' : '1m以上'}`);
        const p = (X.apartP[a.id] ??= { sp: a.species, n: 0, walked: 0, x0: a.x, y0: a.y, t0: tick, still: 0, why: {} });
        p.n++; p.walked += d * 6100; p.x1 = a.x; p.y1 = a.y; p.t1 = tick; p.dd = dd * 6100; p.e = a.energy; p.sat = a.satiety; if (d * 6100 < 1) p.still++; inc(p.why, why);
      }
      if (st === 'stranded' && feed && r.pf && r.pc) inc(X.strandedFeed, `${a.id}:${a.species}:${a.genesis}:${String(a.intent).slice(0, 40)}`);
      if (st === 'home') inc(X.homeRebel, `${a.id}:${a.species}:${a.genesis}:${String(a.intent).slice(0, 40)}`);
      if (st === 'apart' || st === 'stranded') {
        const move = d * 6096 < 1 ? '1m未満' : d * 6096 < 100 ? '1〜100m' : '100m以上';
        inc(T.動き, `${k}:${move}`); inc(T.意図, `${k}:${String(a.intent).replace(/[0-9.]+/g, '#').slice(0, 60)}`);
        inc(T.職務, `${k}:職${a.job ? 'あり' : 'なし'}・伴侶${a.partnerId !== null ? 'あり' : 'なし'}・帰還中${a.homeward ? 'はい' : 'いいえ'}`);
        const g = a.motion?.target ?? a.motion; const gx = g?.tx ?? g?.x, gy = g?.ty ?? g?.y;
        if (typeof gx === 'number') inc(T.行き先, `${k}:行き先の帯${bandAt(gx, gy)}`);
      }
    }
    r.px = a.x; r.py = a.y; r.pf = feed; r.pc = a.isRebel ? a.cycleState : ''; r.ps = a.strandedCycles;
  }
};
look(0); writeFileSync(out + '.log', ''); const t0 = Date.now();
for (let d = 1; d <= +daysS; d++) {
  for (let b = 0; b < 240; b++) { const f = e.getState().tick; while (e.getState().tick === f) e.stepParked(); s = e.getState(); look((d - 1) * 240 + b + 1); }
  const n = (sp: string, f = false): number => s.agents.filter((a: any) => a.species === sp && (!f || rec.get(a.id).founder)).length;
  const trapped = s.agents.filter((a: any) => rec.get(a.id).run >= 240);
  appendFileSync(out + '.log', `${d}日 山${n('highlander')}(創世${n('highlander', true)}) 海${n('abyssal')}(創世${n('abyssal', true)}) 人${n('human')} 1日以上囲いだった升に続けている${trapped.length} ${fingerprint(s)} ${((Date.now() - t0) / 1000) | 0}s\n`);
  const alive = new Set(s.agents.map((a: any) => a.id));
  const fam = Object.fromEntries(Object.entries(s.familyMeter.counts).filter(([k]) => /着けない|周期の表示|山の民の帰還|現れた（件）/.test(k)));
  writeFileSync(out + '.json', JSON.stringify({ day: d, people: [...rec.values()].map(({ px, py, pf, pc, ps, run, ...r }: any) => ({ ...r, alive: alive.has(r.id) })), T, X, fam }));
}
