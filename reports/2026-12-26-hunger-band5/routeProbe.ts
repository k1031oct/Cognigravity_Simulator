/** 食べに戻る行き先の内訳と、採れなかった記憶が使われたかを数える（測定のみ）。使い方: npx tsx routeProbe.ts <シード> <拍数> */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { stepBeat } from '../../scripts/timescale/clock';
declare const process: { argv: string[] };
const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), Number(process.argv[2]));
const st = e.getState();
let remembered = 0;
for (let b = 1; b <= Number(process.argv[3]); b++) {
  stepBeat(e);
  remembered += st.agents.filter((a) => a.seaEmpty.length > 0).length;
  if (b % 500 === 0) {
    const rows = Object.entries(st.familyMeter.counts).filter(([k]) => /5 行き先:.*(故郷の海の民|採食の往復|帰ろうとしている.*海の民)/.test(k)).map(([k, v]) => `${k}=${v}`);
    console.log(`${b} 拍・記憶を持つ人の延べ拍 ${remembered}\n  ${rows.join('\n  ')}`);
  }
}
