/**
 * 測定のみ（src を読むだけで書かない。判断へ戻さない）。異種の蓄積（意識直後の山の民と海の民）の呼び出しの時点で、
 * 本人が相手を接触の記憶（ContactMemory）に持っているか、本人の接触の記憶の件数、本人の相手の言葉の理解（LanguageTypes.understanding）を数える。
 * 50 Tick ごとに、種・genesis ごとの接触の記憶の相手の内訳（相手の種・via・推量の有無）も数える。
 * 使い方: npx tsx scripts/emergence/crossContactProbe.ts <ticks=1500>（シード1000、三機構すべて有効、METER_COMPARE on）
 * 蓄積の呼び出しの見分け方は relayPlaceMateTrack.ts と同じ（bondWith の記録の t がその Tick に書き換わった組）
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { setMeterCompare } from '../../src/engine/MeterScope';
import { langOf } from '../../src/models/WorldAgent';
import { understanding } from '../../src/models/LanguageTypes';
import { stepBeat } from '../timescale/clock';
declare const process: { argv: string[] };
setMeterCompare(true);
setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const ticks = Number(process.argv[2] ?? 1500);
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
const c: Record<string, number> = {};
const bump = (k: string, n = 1) => (c[k] = (c[k] ?? 0) + n);
const uHist: Record<string, number> = {};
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
      bump(`call:${a.species}`);
      const u = understanding(a, langOf(o));
      const key = `${a.species}:u=${u < 0.05 ? '<0.05' : u < 0.1 ? '0.05-0.10' : u < 0.3 ? '0.10-0.30' : '>=0.30'}:lang ${langOf(a)}->${langOf(o)}`;
      uHist[key] = (uHist[key] ?? 0) + 1;
      bump(`call:${a.species}:contacts=${Math.min(a.contacts.length, 8)}`);
      if (a.contacts.some((x) => x.fromId === o.id)) bump('call:inMemory');
    }
  }
  if (state.tick % 50 === 0) {
    for (const a of state.agents) {
      const tag = a.species === 'highlander' ? `hl:${a.genesis}` : a.species;
      bump(`snap:${tag}:n`);
      for (const x of a.contacts) { const o = byId.get(x.fromId); bump(`snap:${tag}:contact->${o ? (o.species === 'highlander' ? 'hl:' + o.genesis : o.species) : 'dead'}:via ${x.via}${x.guessW ? ':guess' : ''}`); }
    }
  }
}
console.log(JSON.stringify(c, null, 1));
console.log(JSON.stringify(uHist, null, 1));
