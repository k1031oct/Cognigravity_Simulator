/**
 * 測定のみ（src を読むだけで書かない。判断へ戻さない）。知覚した居合わせ（via 'seen'）の「同じ相手との居合わせの続いた長さ」と、
 * その間に相手が本人の接触の記憶に残っていたかを、Tick の終わりの位置から外で数える（2026-12-21 停止報告の材料）。
 * 条件は AgentInteraction の notePerceivedPresence の呼び出しと同じ式（影響圏の内かつ 0.085k の内、本人が相手を perceivesPerson）を
 * Tick の終わりの位置で読み直したもの（Tick の途中の位置とはずれる。近似）。対象は意識直後の山の民と海の民の異種の組（向きつき）。
 * 使い方: npx tsx scripts/emergence/seenRunProbe.ts <seed=1000> <ticks=3000>（三機構すべて有効、METER_COMPARE on）
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { setMeterCompare } from '../../src/engine/MeterScope';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { FORCE_REFERENCE_SIDE_M } from '../../src/models/AgentInteraction';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { stepBeat } from '../timescale/clock';
declare const process: { argv: string[] };
setMeterCompare(true);
setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const seed = Number(process.argv[2] ?? 1000);
const ticks = Number(process.argv[3] ?? 3000);
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const state = engine.getState();
const FADE = 600;
const c: Record<string, number> = {};
const bump = (key: string, n = 1) => (c[key] = (c[key] ?? 0) + n);
const bin = (n: number) => (n <= 1 ? '1' : n <= 5 ? '2-5' : n <= 20 ? '6-20' : n <= 100 ? '21-100' : '101以上');
/** 向きつきの組 → 今の連続の長さ・その連続のうち Tick の終わりに記憶に載っていた Tick 数 */
const runs = new Map<string, { len: number; held: number; dir: string }>();
let longest: Record<string, number> = {};
const live = (s: number, r: number) => s * Math.exp(-(state.tick - r) / FADE);
const close = (key: string) => {
  const r = runs.get(key)!;
  bump(`連続:${r.dir}:本数`);
  bump(`連続:${r.dir}:長さ ${bin(r.len)}`);
  bump(`連続:${r.dir}:延べTick`, r.len);
  bump(`連続:${r.dir}:延べTickのうち記憶に載っていた`, r.held);
  if (r.held === 0) bump(`連続:${r.dir}:一度も記憶に残らなかった本数`);
  if (r.held === 0) bump(`連続:${r.dir}:一度も記憶に残らなかった本数:長さ ${bin(r.len)}`);
  longest[r.dir] = Math.max(longest[r.dir] ?? 0, r.len);
  runs.delete(key);
};
const t0 = Date.now();
for (let t = 0; t < ticks; t++) {
  stepBeat(engine);
  const k = FORCE_REFERENCE_SIDE_M / state.scale.sizeM;
  const seen = new Set<string>();
  const hl: WorldAgent[] = [];
  const ab: WorldAgent[] = [];
  for (const a of state.agents) {
    if (a.species === 'highlander' && a.genesis === 'conscious') hl.push(a);
    else if (a.species === 'abyssal') ab.push(a);
  }
  const look = (a: WorldAgent, o: WorldAgent, dir: string) => {
    const d = Math.hypot(o.x - a.x, o.y - a.y);
    const infl = 0.075 * Math.sqrt(Math.max(0.1, a.scaleFactor)) * k;
    if (!(d < infl && d < 0.085 * k && perceivesPerson(state, a, o))) return;
    const key = `${a.id}>${o.id}`;
    seen.add(key);
    const mem = a.contacts.find((x) => x.fromId === o.id);
    const r = runs.get(key) ?? { len: 0, held: 0, dir };
    r.len++;
    if (mem) r.held++;
    runs.set(key, r);
    bump(`Tick×組:${dir}`);
    if (mem) bump(`Tick×組:${dir}:記憶に載っていた`);
    if (mem) bump(`Tick×組:${dir}:記憶に載っていた:強さ ${live(mem.strength, mem.refreshed) >= 2.95 ? '上限近く(≧2.95)' : live(mem.strength, mem.refreshed) >= 1 ? '1〜2.95' : '1未満'}`);
    if (!mem && a.contacts.length >= 8) {
      // 器が満杯で載っていない：器でいちばん薄い記憶の今の強さ（これより強く書かれないと押し出される）
      let w = Infinity;
      for (const x of a.contacts) w = Math.min(w, live(x.strength, x.refreshed));
      bump(`Tick×組:${dir}:載っておらず器が満杯`);
      bump(`Tick×組:${dir}:載っておらず器が満杯:いちばん薄い記憶 ${w >= 2.95 ? '≧2.95' : w >= 2 ? '2〜2.95' : w >= 1 ? '1〜2' : w >= 0.3 ? '0.3〜1' : '0.3未満'}`);
      bump(`Tick×組:${dir}:載っておらず器が満杯:いちばん薄い記憶の強さの和`, w);
    } else if (!mem) bump(`Tick×組:${dir}:載っておらず器に空き`);
    // 器の外の積み（2026-12-21 ユーザー判断。基準のコードには無い欄で、無ければ出ない）
    const pend = (a as { seenPending?: { fromId: number; strength: number; refreshed: number }[] }).seenPending?.find((x) => x.fromId === o.id);
    if (pend && mem) bump(`Tick×組:${dir}:器に載っていて器の外の積みもある（二重）`);
    if (pend && !mem) {
      bump(`Tick×組:${dir}:載っておらず器の外の積みがある`);
      bump(`Tick×組:${dir}:載っておらず器の外の積みがある:強さ ${pend.strength >= 2.95 ? '2.95以上' : pend.strength >= 2 ? '2〜2.95' : pend.strength >= 1 ? '1〜2' : pend.strength > 0.31 ? '0.3〜1' : '0.3'}`);
    }
  };
  for (const a of hl) for (const o of ab) {
    look(a, o, '山の民(意識直後)→海の民');
    look(o, a, '海の民→山の民(意識直後)');
  }
  for (const key of [...runs.keys()]) if (!seen.has(key)) close(key);
}
for (const key of [...runs.keys()]) close(key);
console.log(JSON.stringify({ seed, ticks, secs: Math.round((Date.now() - t0) / 1000), longest, probe: Object.fromEntries(Object.entries(c).sort()) }, null, 1));
