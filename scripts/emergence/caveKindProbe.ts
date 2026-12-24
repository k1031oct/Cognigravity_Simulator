/**
 * 測定のみ（src は書き換えない）。自然洞窟を成り立ち（鍾乳洞・海食洞・珊瑚・海溝）ごとに、入った延べ・終了時の巣・置いた所の地面の高さで数える。
 * 終了時の仕事と警報の数も出す。
 *
 * 使い方: npx tsx scripts/emergence/caveKindProbe.ts <seed=1000> <ticks=3000>（三機構すべて有効、METER_COMPARE on）
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { setMeterCompare } from '../../src/engine/MeterScope';
import { elevationAt, geographyFor } from '../../src/models/Geography';
import { heightAt } from '../../src/engine/space/Terrain';
import { runBeats } from '../timescale/clock';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const ticks = Number(process.argv[3] ?? 3000);
setMeterCompare(true);
setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const kinds = geographyFor(seed).caves.map((c) => c.kind);
const ids = engine.getState().space.places.filter((p) => p.origin === 'natural').map((p) => p.id);
runBeats(engine, ticks);
const st = engine.getState();
const rows = ids.map((id, n) => {
  const p = st.space.places.find((q) => q.id === id);
  if (!p) throw new Error(`自然洞窟 ${id} がなくなっている`);
  return { kind: kinds[n], x: p.x, y: p.y, visits: p.visits, nest: p.nest?.kind ?? null, elevationM: Math.round(elevationAt(p.x, p.y)), groundM: Math.round(heightAt(st, p.x, p.y)) };
});
for (const k of [...new Set(kinds)]) {
  const v = rows.filter((r) => r.kind === k);
  console.log(JSON.stringify({ kind: k, caves: v.length, visits: v.reduce((s, r) => s + r.visits, 0), nests: v.filter((r) => r.nest).map((r) => r.nest).sort() }));
}
for (const r of rows) if (r.kind === 'coral' || r.kind === 'trench') console.log(JSON.stringify(r));
const jobs: Record<string, number> = {};
for (const a of st.agents) jobs[`${a.species}:${a.job ?? 'なし'}`] = (jobs[`${a.species}:${a.job ?? 'なし'}`] ?? 0) + 1;
console.log(JSON.stringify({ seed, ticks, jobs, warnings: st.infoStats.warnings, nestsNow: st.space.places.filter((p) => p.nest !== null).length }));
