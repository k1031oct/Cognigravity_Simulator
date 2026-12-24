/**
 * 測定のみ（src を読むだけで書かない。判断へ戻さない）。知覚した居合わせ → 接触の記憶の経路と、伴侶の蓄積のゲート（2026-12-21 ユーザー判断）の実走の数。
 * crossContactProbe.ts と同じ見分け方に、推量の有無・書き込み・押し出し・ゲートの欄を足した。基準（経路のないコード）でも走り、無い欄は出ない。
 * 使い方: npx tsx scripts/emergence/perceivedContactProbe.ts <seed=1000> <ticks=3000>（三機構すべて有効、METER_COMPARE on）
 * 蓄積の呼び出しの見分け方は relayPlaceMateTrack.ts と同じ（bondWith の記録の t がその Tick に書き換わった組。意識直後の山の民と海の民）
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { setMeterCompare } from '../../src/engine/MeterScope';
import { stepBeat } from '../timescale/clock';
declare const process: { argv: string[] };
setMeterCompare(true);
setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const seed = Number(process.argv[2] ?? 1000);
const ticks = Number(process.argv[3] ?? 3000);
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const state = engine.getState();
const c: Record<string, number> = {};
const bump = (key: string, n = 1) => (c[key] = (c[key] ?? 0) + n);
const t0 = Date.now();
for (let t = 0; t < ticks; t++) {
  stepBeat(engine);
  const byId = new Map(state.agents.map((a) => [a.id, a]));
  for (const a of state.agents) {
    for (const e of a.bondWith) {
      if (e.t !== state.tick) continue;
      const o = byId.get(e.id);
      if (!o || a.species === o.species) continue;
      const hl = a.species === 'highlander' ? a : o;
      if (hl.genesis !== 'conscious') continue;
      const mem = a.contacts.find((x) => x.fromId === o.id);
      bump(`蓄積の呼び出し:${a.species}`);
      bump(`蓄積の呼び出し:${a.species}:${mem ? '相手が接触の記憶に載っていた' : '載っていなかった'}`);
      if (mem) bump(`蓄積の呼び出し:${a.species}:載っていた:via ${mem.via}:${mem.guessW ? '推量あり' : '推量なし'}`);
    }
  }
  // 測定のみ（2026-12-21 追加）：掘り集めている個体（採掘の巡り rawShiohaku の内で、いま仕事場で働いた＝atWorkTick が今か直前）の Tick×個体
  for (const a of state.agents) {
    if (a.workRound?.kind === 'rawShiohaku' && state.tick - a.atWorkTick <= 1) {
      const tag = a.species === 'highlander' ? `山の民(${a.genesis})` : a.species === 'abyssal' ? '海の民' : '人間';
      bump(`掘り集めている:${tag}（Tick×個体）`);
    }
  }
  if (state.tick % 50 === 0) {
    for (const a of state.agents) {
      const tag = a.species === 'highlander' ? `山の民(${a.genesis})` : a.species === 'abyssal' ? '海の民' : '人間';
      bump(`写し:${tag}:延べ個体`);
      bump(`写し:${tag}:記憶の件数の計`, a.contacts.length);
      if (a.contacts.length >= 8) bump(`写し:${tag}:器が満杯（8件）`);
      for (const x of a.contacts) {
        const o = byId.get(x.fromId);
        const os = o ? (o.species === 'highlander' ? `山の民(${o.genesis})` : o.species === 'abyssal' ? '海の民' : '人間') : '亡くなった人';
        bump(`写し:${tag}:相手 ${os}:via ${x.via}:${x.guessW ? '推量あり' : '推量なし'}`);
      }
    }
  }
}
const fam = state.familyMeter.counts;
const pick = (prefix: string): Record<string, number> => Object.fromEntries(Object.entries(fam).filter(([key]) => key.startsWith(prefix)).sort());
console.log(JSON.stringify({
  seed, ticks, secs: Math.round((Date.now() - t0) / 1000),
  population: { human: state.agents.filter((a) => a.species === 'human').length, highlander: state.agents.filter((a) => a.species === 'highlander').length, abyssal: state.agents.filter((a) => a.species === 'abyssal').length },
  probe: Object.fromEntries(Object.entries(c).sort()),
  relationStats: state.relationStats,
  written: pick('居合わせ:知覚した居合わせ:'),
  gate: pick('居合わせ:蓄積のゲート:'),
  copresentBond: pick('居合わせ:蓄積:'),
  contactPaths: pick('居合わせ:接触:'),
  wInference: pick('W推量:'),
  voices: { child: pick('声:子:'), responder: pick('応え手:'), threatSpace: Object.fromEntries(Object.entries(fam).filter(([key]) => key.includes('救助:声')).sort()), warnings: state.infoStats.warnings },
  jobs: Object.fromEntries(Object.entries(state.agents.reduce((m: Record<string, number>, a) => { const k = `${a.species}:${a.job ?? 'null'}`; m[k] = (m[k] ?? 0) + 1; return m; }, {})).sort()),
}, null, 1));
