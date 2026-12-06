/**
 * 偉人の結末が種族に依存せず機能することの検証（ISSUE-04）
 *
 * 通常の進行ではガレン（immortal_swordsman）は effCharge の高い海・山の民が選ばれやすく、
 * 人間がガレンになる場面はまれ。そこで第V期の直前まで進めた世界で人間を強制的に昇格させ、
 * 炉心潜行（core_melt）の結末まで到達することを確認する。
 */

import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { promotePhaseLegend } from '../src/engine/WorldProcesses';
import { SeededRandom } from '../src/utils/prng';

const SEEDS: readonly number[] = [1000, 1148, 2026, 4242];
const MAX_TICKS_TO_MELT = 4000;

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

function verifyHumanGalen(seed: number): number {
  const config = new WorldConfigRepository();
  const engine = new SimulationEngine(config, new SimulationHistoryRepository(), seed);
  const state = engine.getState();

  let guard = 0;
  while (
    !(state.currentPhaseIdx === 2 && state.agents.some((a) => a.species === 'human' && !a.isLegend))
  ) {
    engine.step();
    assert(++guard < 20000, `Seed=${seed} で第V期待ちの状態に到達しませんでした`);
  }

  const phaseDef = config.getPhaseByIndex(2);
  const branch = phaseDef?.branches.find((b) => b.id === 'immortal_swordsman');
  assert(!!phaseDef && !!branch, 'immortal_swordsman 分岐定義が見つかりません');
  const human = state.agents
    .filter((a) => a.species === 'human' && !a.isLegend)
    .sort((x, y) => y.effCharge - x.effCharge)[0];

  const { forged } = promotePhaseLegend(state, config, new SeededRandom(seed), phaseDef!, {
    candidate: human,
    branch: branch!,
  });
  const entryId = forged.entryId;
  const startTick = state.tick;

  for (let t = 0; t < MAX_TICKS_TO_MELT; t++) {
    engine.step();
    if (state.legendStatuses[entryId] === 'completed') {
      const entry = state.chronicleEntries.find((e) => e.entryId === entryId);
      assert(
        !!entry?.fateOutcomeText?.includes('炉心溶解'),
        `Seed=${seed} の人間ガレンが炉心溶解以外の結末を迎えました`
      );
      return state.tick - startTick;
    }
  }
  throw new Error(`検証失敗: Seed=${seed} の人間ガレンが ${MAX_TICKS_TO_MELT}Tick 以内に炉心へ到達しませんでした`);
}

export function runLegendFateVerification(): void {
  const durations = SEEDS.map((seed) => `${seed}:${verifyHumanGalen(seed)}T`);
  console.log(`[OK] 人間ガレンの炉心潜行検証完了（昇格から炉心溶解まで ${durations.join(', ')}）`);
}
