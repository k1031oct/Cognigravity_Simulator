/**
 * 細かい層と 4D Space Engine の接続の確認（DATA_FLOW.md 7章）
 *
 * 使い方: npx tsx scripts/spaceFineCheck.ts [エンジンの場所（既定 ../SpaceEngine）]
 * エンジンのリポジトリは読むだけで変えない。エンジンが手元になければ、その旨を表示して終わる。verify:sim には含めない。
 */

import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { runFineWindow, type FineEngine } from '../src/engine/space/FineWindow';

declare const process: { argv: string[]; cwd(): string };
const given = (process.argv[2] ?? `${process.cwd()}/../SpaceEngine`).replace(/\\/g, '/');
const file = new URL(`file:///${given.replace(/^\//, '')}/src/core/SpaceEngineCore.ts`).href;

type EngineModule = { SpaceEngineCore: new (config: object) => FineEngine };
let mod: EngineModule | null = null;
try {
  mod = (await import(file)) as EngineModule;
} catch (e) {
  console.log(`エンジンを読み込めません（${file}）。細かい層は動かさずに終わります。理由: ${String(e).slice(0, 160)}`);
}

if (mod) {
  const { SpaceEngineCore } = mod;
  const N = 16;
  const engine = new SpaceEngineCore({
    nx: N, ny: N, nz: N, cellSize: 2, center: [0, 0, 0], waveSpeed: 10, cflFactor: 0.4, diffusionRate: 0.1, phiDamping: 0.1,
    momentumDamping: 0.1, vorticityDamping: 0.1, chargeCoupling: 0, gravitationalConstant: 0, restitution: 0.5, maxFrameDt: 0.05,
  });
  const run = (look: boolean): { csv: string; lines: string[] } => {
    const history = new SimulationHistoryRepository();
    const sim = new SimulationEngine(new WorldConfigRepository(), history, 1000);
    const lines: string[] = [];
    for (let t = 1; t <= 800; t++) {
      sim.step();
      if (!look || t % 100 !== 0) continue;
      const t0 = performance.now();
      const w = runFineWindow(sim.getState(), engine, 0.5, 0.21, 10);
      const ms = performance.now() - t0;
      let sum = 0;
      let n = 0;
      let min = Infinity;
      let max = -Infinity;
      for (let i = 0; i < w.mist.length; i++) {
        if (engine.grid.isBoundary[i]) continue;
        sum += w.mist[i];
        n++;
        min = Math.min(min, w.mist[i]);
        max = Math.max(max, w.mist[i]);
      }
      lines.push(`  t${t}: 粗い霧 ${w.boundary.mist.toFixed(4)}・細かい霧の平均 ${(sum / n).toFixed(4)}（${min.toFixed(3)}〜${max.toFixed(3)}）・${ms.toFixed(0)}ms/10回`);
    }
    return { csv: history.exportToCsvString(), lines };
  };
  const seen = run(true);
  const alone = run(false);
  console.log(`[細かい層：${N}³・1升2m・谷の1地点]`);
  for (const l of seen.lines) console.log(l);
  console.log(`  細かい層を動かした世界と動かさない世界の履歴CSV（800Tick）：${seen.csv === alone.csv ? '完全一致' : '食い違い'}`);
}
