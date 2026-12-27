/** 照合用：測定の道具なしで拍を進め、longTrace.ts と同じ状態のハッシュだけを出す。使い方: npx tsx hashOnly.ts <シード> <拍数> */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { stepBeat } from '../../scripts/timescale/clock';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1598);
const BEATS = Number(process.argv[3] ?? 500);
const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const st = e.getState();
const hashState = (): string => {
  let h = 2166136261;
  for (const a of st.agents) for (const ch of `${a.id}|${a.species}|${a.x}|${a.y}|${a.satiety}|${a.energy}|${a.noise}|${a.wealth}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  for (const sp of st.ecosystem.species) for (const ch of sp.patches.join()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0).toString(16);
};
console.log(`0,${hashState()}`);
for (let b = 1; b <= BEATS; b++) {
  stepBeat(e);
  if (b % 250 === 0 || b === BEATS) console.log(`${st.tick},${hashState()}`);
}
