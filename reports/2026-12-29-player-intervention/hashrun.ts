import { WorldConfigRepository } from './src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from './src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from './src/engine/SimulationEngine';
import { stepBeat } from './scripts/timescale/clock';
import { stateHash } from './scripts/parallel/stateHash.mjs';
const [seed, n, every] = process.argv.slice(2).map(Number);
const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const t = Date.now();
for (let i = 1; i <= n; i++) { stepBeat(e); if (i % every === 0) { const s = e.getState(); const c: any = {}; for (const a of s.agents) c[a.species] = (c[a.species] ?? 0) + 1;
 console.log(i, stateHash(s), JSON.stringify(c), 'terr', s.territories.length, 'chron', s.chronicleEntries.length, 'rec', s.infoRecords.length, 'stores', s.space.stores.list.length, 'org', s.organizations.length, ((Date.now()-t)/1000).toFixed(0)+'s'); } }
