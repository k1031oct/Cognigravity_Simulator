/**
 * 測定のみ。src には触れず、乱数も使わない（k>0 の時だけ、世界を作った直後に engine の rng を k 回空引きする＝揺らぎの複製）。
 * 使い方：ROOT=<worktree> tsx deaths_ledger.ts <シード> <日数> <出力.jsonl> [k]
 * 体力の増減は、個体の energy を同じ値を持つアクセサに差し替えて、書いた関数（関数名@ファイル）ごとに数える。
 */
// @ts-expect-error node の型は入れていない
import * as fs from 'node:fs';
declare const process: { argv: string[]; env: Record<string, string> };
/* eslint-disable @typescript-eslint/no-explicit-any */
const ROOT = process.env.ROOT;
const [seedArg, daysArg, out, kArg] = process.argv.slice(2);
const imp = (p: string): Promise<any> => import(`${ROOT}/${p}`);
async function main(): Promise<void> {
  const { newEngine, fingerprint, countOf } = await imp('scripts/timescale/lib.ts');
  const { deathInfoOf } = await imp('src/engine/IgnitionFunnel.ts');
  const Geo = await imp('src/models/Geography.ts');
  const { atRidge } = await imp('src/engine/NativeMetabolism.ts');
  const { turbidityAt } = await imp('src/models/DecomposerLayer.ts');
  const Ex = await imp('src/engine/Exposure.ts');
  const Cl = await imp('src/engine/space/Climate.ts');
  (globalThis as any).__W = (_a: any, _k: string, f: () => void): void => f();
  const engine = newEngine(Number(seedArg));
  const state = engine.getState();
  const geoHash = (): string => {
    let h = 0x811c9dc5;
    for (let i = 0; i < 80; i++) for (let j = 0; j < 80; j++) h = Math.imul(h ^ Math.round(Geo.levelOf({ x: (i + 0.5) / 80, y: (j + 0.5) / 80 }) * 1e6) ^ Geo.bandAt((i + 0.5) / 80, (j + 0.5) / 80), 0x01000193);
    return (h >>> 0).toString(16);
  };
  const k = Number(kArg ?? 0);
  for (let i = 0; i < k; i++) (engine as any).rng.next();
  fs.writeFileSync(out, '');
  const write = (o: unknown): void => fs.appendFileSync(out, `${JSON.stringify(o)}\n`);
  write({ k: 'start', root: ROOT, seed: seedArg, perturb: k, geo: geoHash(), worldSeed: state.worldSeed, fp0: fingerprint(state), count: countOf(state), agents0: state.agents.map((a: any) => `${a.x.toFixed(6)},${a.y.toFixed(6)}`).join(';').length });

  const add = (o: Record<string, number>, key: string, v: number): void => { o[key] = (o[key] ?? 0) + v; };
  interface Rec { a: any; born: number; loss: Record<string, number>; gain: Record<string, number>; expo: Record<string, number>; band: Record<string, number>; beats: number; ridge: number; detour: number; lastRidge: number; mist: number; sat: number; hist: { loss: Record<string, number>; expo: Record<string, number>; band: number; ridge: number; detour: number; mist: number; sat: number; lv: number }[] }
  const recs = new Map<number, Rec>();
  let dLoss: Record<string, number> = {}, dGain: Record<string, number> = {}, dExpo: Record<string, number> = {}, dBeat: Record<string, number> = {};
  // 体力を書く文は、測定用の複製の src で __W(個体, '関数@ファイル', 元の文) に包んである（deaths_instrument.py）
  (globalThis as any).__W = (a: any, key: string, f: () => void): void => {
    const before = a.energy;
    f();
    const d = a.energy - before;
    if (d === 0 || Number.isNaN(d)) return;
    const r = recs.get(a.id);
    if (!r || r.a !== a) return;
    if (d < 0) {
      add(r.loss, key, -d);
      add(dLoss, a.species + '|' + key, -d);
      if (key.startsWith('processExposure@')) {
        const p = parts(a);
        const sum = Object.values(p).reduce((x, y) => x + y, 0);
        if (sum <= 0) { add(r.expo, '今は成分なし（溜まりの残り）', -d); add(dExpo, a.species + '|今は成分なし（溜まりの残り）', -d); }
        else for (const [n2, w] of Object.entries(p)) if (w > 0) { add(r.expo, n2, (-d * w) / sum); add(dExpo, a.species + '|' + n2, (-d * w) / sum); }
      }
    } else {
      add(r.gain, key, d);
      add(dGain, a.species + '|' + key, d);
    }
  };
  /** 曝露の生の成分（守りの前。src/engine/Exposure.ts の rawExposure と同じ式。TOLERANCE の値を写した） */
  const TOL: Record<string, number[]> = { human: [1, 1, 1, 1, 1], abyssal: [1.2, 0.1, 0.5, 1.2, 0.3], highlander: [0.3, 1.5, 0.5, 0.25, 1.2] };
  function parts(a: any): Record<string, number> {
    const t = TOL[a.species];
    const band = Geo.bandAt(a.x, a.y);
    const level = Geo.levelOf(a);
    const s = a.spatial;
    const alt = band <= 2 ? Math.max(0, (0.28 - level) / 0.28) : 0;
    const deep = band >= 6 ? Math.max(0, (level - 0.84) / 0.16) : 0;
    const night = s.sensed ? Cl.chillOf(a, { sunAltitude: 1 }) : 0;
    const mist = s.sensed && s.mist > 0.45 && band <= 3 ? (s.mist - 0.45) / 0.55 : 0;
    const murk = Math.min(1, 2 * turbidityAt(state.ecosystem.decomposer, a.x, a.y));
    let shift = 0;
    if (s.sensed && Cl.airOf) shift = Cl.airOf(state, a).shift;
    // CHILL_PER_C = 0.3/(2*dayC)
    const seasonTerm = shift && W ? (0.3 / (2 * W.dayC)) * shift * t[2] : 0;
    const base = 0.8 * alt * t[0] + 0.3 * night * t[2];
    const cold = Math.max(0, base - seasonTerm);
    const scale = base > 0 ? Math.min(1, cold / base) : 0;
    const o: Record<string, number> = { 高み: 0.8 * alt * t[0] * scale, 寒さ夜風: 0.3 * night * t[2] * scale, 季節地熱の冷え: Math.max(0, cold - base), 深み: 0.8 * deep * t[1], 霧: mist * t[3], 濁り: murk * t[4] };
    if (Ex.stormExposure) o['嵐'] = Ex.stormExposure(state, a);
    return o;
  }
  let W: any = null;
  try { W = (await imp('src/data/fieldRules.ts')).WEATHER; } catch { /* 無い層 */ }

  function watch(a: any): void {
    if (recs.has(a.id) || a.species === 'human') return;
    const r: Rec = { a, born: state.tick, loss: {}, gain: {}, expo: {}, band: {}, beats: 0, ridge: 0, detour: 0, lastRidge: atRidge(a) ? state.tick : -1, mist: 0, sat: 0, hist: [] };
    recs.set(a.id, r);
  }
  const r2 = (x: number): number => Math.round(x * 100) / 100;
  const round = (o: Record<string, number>): Record<string, number> => Object.fromEntries(Object.entries(o).map(([key, v]) => [key, r2(v)]));
  const diff = (now: Record<string, number>, old: Record<string, number>): Record<string, number> => Object.fromEntries(Object.entries(now).map(([key, v]) => [key, r2(v - (old[key] ?? 0))]).filter(([, v]) => v !== 0));
  for (const a of state.agents) watch(a);
  const t0 = Date.now();
  for (let day = 1; day <= Number(daysArg); day++) {
    const deaths: Record<string, number> = { highlander: 0, abyssal: 0, human: 0 };
    let ids = new Map<number, string>(state.agents.map((a: any) => [a.id, a.species]));
    const causes: Record<string, number> = {};
    for (let b = 0; b < Number(process.env.BEATS ?? 240); b++) {
      for (let t = 0; t < 360; t++) engine.step(1);
      const now = new Map<number, any>(state.agents.map((a: any) => [a.id, a]));
      for (const [id, sp] of ids) if (!now.has(id)) deaths[sp]++;
      ids = new Map(state.agents.map((a: any) => [a.id, a.species]));
      for (const [id, r] of recs) {
        if (now.has(id)) continue;
        const a = r.a;
        const info = deathInfoOf(state, a);
        const cause = `${info.cause}`;
        add(causes, `${a.species}|${cause}`, 1);
        const past = r.hist[Math.max(0, r.hist.length - 1 - 240)];
        const h0 = r.hist.length > 240 ? past : null;
        const n = h0 ? 240 : Math.max(1, r.beats);
        write({ k: 'death', day, beat: state.tick, id, sp: a.species, cause, sat: r2(a.satiety), x: r2(a.x), y: r2(a.y), band: Geo.bandAt(a.x, a.y), level: r2(Geo.levelOf(a)), beats: r.beats, partner: a.partnerId !== null, intent: a.intent, sinceRidge: r.lastRidge < 0 ? -1 : state.tick - r.lastRidge,
          life: { loss: round(r.loss), gain: round(r.gain), expo: round(r.expo), ridge: r2(r.ridge / Math.max(1, r.beats)), detour: r2(r.detour / Math.max(1, r.beats)), mist: r2(r.mist / Math.max(1, r.beats)) },
          last1: { n, loss: diff(r.loss, h0?.loss ?? {}), expo: diff(r.expo, h0?.expo ?? {}), ridge: r2((r.ridge - (h0?.ridge ?? 0)) / n), detour: r2((r.detour - (h0?.detour ?? 0)) / n), mist: r2((r.mist - (h0?.mist ?? 0)) / n) } });
        recs.delete(id);
      }
      for (const a of state.agents) {
        watch(a);
        const r = recs.get(a.id);
        if (!r) continue;
        const band = Geo.bandAt(a.x, a.y);
        const s = a.species;
        r.beats++;
        add(r.band, `${band}`, 1);
        add(dBeat, `${s}|人拍`, 1);
        add(dBeat, `${s}|帯${band}`, 1);
        if (atRidge(a)) { r.ridge++; r.lastRidge = state.tick; add(dBeat, `${s}|稜線帯`, 1); }
        if (a.detour) { r.detour++; add(dBeat, `${s}|伝い歩き中`, 1); }
        r.mist += a.spatial.mist;
        r.sat += a.satiety;
        add(dBeat, `${s}|霧`, a.spatial.mist);
        add(dBeat, `${s}|食料値`, a.satiety);
        add(dBeat, `${s}|体力`, a.energy);
        add(dBeat, `${s}|高さ段`, Geo.levelOf(a));
        if (a.partnerId !== null) add(dBeat, `${s}|伴侶あり`, 1);
        r.hist.push({ loss: { ...r.loss }, expo: { ...r.expo }, band, ridge: r.ridge, detour: r.detour, mist: r.mist, sat: r.sat, lv: 0 });
        if (r.hist.length > 241) r.hist.shift();
      }
    }
    const st = (state.space as any).stores?.stats;
    // 砂絵：描けた／その場所の容量で描けなかった（累計。PlaceCapacityMeter の既存の数え）
    const sand: Record<string, number> = {};
    for (const [key, n] of Object.entries((state as any).familyMeter.counts as Record<string, number>)) if (key.includes('砂絵:')) add(sand, key.includes(':描けた:') ? '描けた' : '容量で描けなかった', n);
    write({ k: 'day', sand, day, sec: Math.round((Date.now() - t0) / 1000), fingerprint: fingerprint(state), count: countOf(state), deaths, causes, beat: round(dBeat), loss: round(dLoss), gain: round(dGain), expo: round(dExpo), exposureDamage: { ...state.necessities.exposureDamage }, blocked: (state.space.stats as any).blockedMoves ?? null, detours: (state.space.stats as any).detoursBegun ?? null, stores: st ? { hauls: st.hauls, puts: st.puts, takes: st.takes } : null });
    dLoss = {}; dGain = {}; dExpo = {}; dBeat = {};
  }
  write({ k: 'end' });
}
void main();
