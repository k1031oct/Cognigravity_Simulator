/**
 * 測定のみ（src は書き換えない）。実走の居場所を地理の升（192×288）ごとに数えて書き出す。
 * 地形の新しい欄（要素など）を読まないので、変更前のコードでも同じスクリプトがそのまま動く
 * （同じ場所の範囲で変更前と今回を並べるため。並べるのは landformCompare.ts）。
 *
 * 使い方: npx tsx scripts/emergence/placeGridProbe.ts <seed=1000> <ticks=3000> <out.json>
 * 出すもの：10 Tick ごとの写しの、種 → { 升の番号: 延べ }、500 Tick ごとの人口、終了時の自然洞窟の位置・入った件数、大結晶の位置
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { writeFileSync as writeFileSyncRaw } from 'node:fs';
const writeFileSync = writeFileSyncRaw as (f: string, d: string) => void;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { setMeterCompare } from '../../src/engine/MeterScope';
import { geoIndex } from '../../src/models/Geography';
import { stepBeat } from '../timescale/clock';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const ticks = Number(process.argv[3] ?? 3000);
const file = process.argv[4] ?? 'place-grid.json';

setMeterCompare(true);
setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const grid: Record<string, Record<number, number>> = {};
const population: { tick: number; human: number; highlander: number; abyssal: number; nodes: number }[] = [];
const caves0 = engine.getState().space.places.filter((p) => p.origin === 'natural').map((p) => ({ x: p.x, y: p.y, band: p.band, depth: p.depth }));
let error: string | null = null;
let last = 0;
const t0 = Date.now();
try {
  for (let t = 1; t <= ticks; t++) {
    stepBeat(engine);
    last = t;
    const st = engine.getState();
    if (t % 10 === 0)
      for (const a of st.agents) {
        const g = (grid[a.species] ??= {});
        const i = geoIndex(a.x, a.y);
        g[i] = (g[i] ?? 0) + 1;
      }
    if (t % 500 === 0) {
      const n = (s: string): number => st.agents.filter((a) => a.species === s).length;
      population.push({ tick: t, human: n('human'), highlander: n('highlander'), abyssal: n('abyssal'), nodes: st.shiohakuNodes.length });
    }
  }
} catch (e) {
  error = e instanceof Error ? `${e.message}\n${e.stack}` : String(e);
}
const st = engine.getState();
const caves = st.space.stats.caves;
writeFileSync(file, JSON.stringify({
  seed, ticks, last, error, seconds: Math.round((Date.now() - t0) / 1000), population, grid,
  crystal: { x: st.greatCrystal.x, y: st.greatCrystal.y }, naturalCaves: caves0,
  caveStats: { entries: caves.entries, entriesByBand: caves.entriesByBand, found: caves.found, collapses: caves.collapses, naturalByBand: caves.naturalByBand },
  dens: { nestsNow: st.space.places.filter((p) => p.nest !== null).length },
}));
console.log(JSON.stringify({ seed, last, error, population, caveEntries: caves.entries, found: caves.found }));
