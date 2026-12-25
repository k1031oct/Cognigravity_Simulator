// 自然走行 1001：FROM 拍までは3件とも切って（基準と同じ世界）、そこから働かせる。陸に結ばれた組の海の民を追う
declare const process: { argv: string[] };
const on = process.argv[2].split(',');
const ids = process.argv[3].split(',').map(Number);
const FROM = Number(process.argv[4]);
const days = Number(process.argv[5]);
const R = ((globalThis as any).__r = { pull: false, loop: false, arrive: false, back: false } as any);
const { newEngine, fingerprint } = await import('../timescale/lib');
const { belowNativeLines } = await import('../../src/models/SeaHomeward');
const e = newEngine(1001);
const s = e.getState();
const M = s.scale.sizeM;
let tick = s.tick;
const st = new Map<number, any>();
const refs = new Map<number, any>();
for (let t = 0; t < days * 86400; ) {
  t += e.stepParked(Math.min(days * 86400 - t, 86400 - (t % 86400))).ticks;
  if (t % 86400 === 0) console.log(`# ${t / 86400}日目 ${fingerprint(s)} 荷 ${s.space.stores.stats.hauls.abyssal} 置いた ${s.space.stores.stats.puts.abyssal} 歩行中に置いた ${(s.space.stats as any).putsOnWay} 輪を抜けた ${(s.space.stats as any).loopsLeft}`);
  if (s.tick === tick) continue;
  tick = s.tick;
  if (tick === FROM) Object.assign(R, { pull: on.includes('pull'), loop: on.includes('loop'), arrive: on.includes('arrive'), back: on.includes('loop') });
  for (const id of ids) {
    const a: any = s.agents.find((x) => x.id === id && x.species === 'abyssal');
    const p = st.get(id) ?? { trip: null, note: -1 };
    st.set(id, p);
    const say = (w: string): void => console.log(JSON.stringify({ id, t: tick, w, e: a ? +a.energy.toFixed(1) : null, sat: a ? +a.satiety.toFixed(1) : null, dBond: a ? Math.round(Math.hypot(a.x - a.bondX, a.y - a.bondY) * M) : null }));
    if (!a) { const r = refs.get(id); if (r) { console.log(JSON.stringify({ id, t: tick, w: '亡くなった', e: +r.energy.toFixed(1), sat: +r.satiety.toFixed(1) })); refs.delete(id); } continue; }
    refs.set(id, a);
    if (a.partnerId !== null && belowNativeLines(a) && !p.below) { p.below = true; say('線を割った'); }
    if (a.forage && p.trip !== a.forage) { p.trip = a.forage; p.r = p.f = p.h = false; say('食べに出た'); }
    if (p.trip) {
      if (p.trip.reached >= 0 && !p.r) { p.r = true; say('食べる段に着いた'); }
      if (p.trip.fed >= 0 && !p.f) { p.f = true; say('食べ終えた'); }
      if (a.storeHaul?.full && !p.h) { p.h = true; say(`運び始めた ${a.storeHaul.units.toFixed(2)}`); }
      if (!a.forage) { p.trip = null; say('往復を終えた'); }
    }
    if (a.storeNote && a.storeNote.tick > p.note) { p.note = a.storeNote.tick; say(`置いた（蓄え ${a.storeNote.left.toFixed(2)}）`); }
  }
}
