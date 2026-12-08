/**
 * 領域の創発（集落 → 街 → 国 → 廃墟）の検証
 *
 * Skyrim規模の世界に人間の住まいを置き、見直しを直接呼んで段階の移り変わりを確かめる。
 * あわせて legacy の通しの実行で、人間の住まいが1つの領域にまとまり、夕方の社交がこれまでどおり酒場になることを見る。
 */

import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import { getWorldScale, metersToNorm } from '../src/data/worldScale';
import { TOWN_POP } from '../src/data/territories';
import { outlyingGatheringPlace, reviewTerritories } from '../src/engine/TerritorySystem';
import { territoryLabel } from '../src/models/TerritoryTypes';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

function settle(state: SimulationWorldState, rng: SeededRandom, cx: number, cy: number, n: number, spreadM: number): WorldAgent[] {
  const spread = metersToNorm(state.scale, spreadM);
  const out: WorldAgent[] = [];
  for (let i = 0; i < n; i++) {
    const a = new WorldAgent(state.nextId++, 'human', cx, cy, state, rng);
    a.homeX = cx + Math.cos(i * 2.399) * spread * Math.sqrt((i + 1) / n);
    a.homeY = cy + Math.sin(i * 2.399) * spread * Math.sqrt((i + 1) / n);
    a.x = a.homeX;
    a.y = a.homeY;
    state.agents.push(a);
    out.push(a);
  }
  return out;
}

function review(state: SimulationWorldState, times = 1): void {
  for (let k = 0; k < times; k++) {
    state.tick += 50;
    reviewTerritories(state);
  }
}

function verifyEmergence(): void {
  const scale = getWorldScale('skyrim');
  const state = createInitialWorldState(4242, scale);
  state.agents = [];
  const rng = new SeededRandom(9);
  const km = (m: number): number => metersToNorm(scale, m);

  // 5人では集落にならない。6人で生まれる
  settle(state, rng, 0.2, 0.45, 5, 120);
  review(state);
  assert(state.territories.length === 0, '5人の住まいで集落が生まれています');
  settle(state, rng, 0.2, 0.45, 1, 60);
  review(state);
  assert(state.territories.length === 1 && state.territories[0].tier === 'settlement', '6人の住まいで集落が生まれません');

  // 1.5km 離れた2つの集落は別々に生まれ、酒場から離れているので集まり場で社交する
  const far = settle(state, rng, 0.2 + km(1500), 0.45, 8, 150);
  review(state);
  assert(state.territories.filter((t) => t.ruinTick === null).length === 2, '離れた住まいの集まりが別の集落になっていません');
  const square = outlyingGatheringPlace(state, far[0]);
  assert(square !== null && square.id === far[0].territoryId, '酒場から離れた集落の人が自分の集まり場を持っていません');

  // 人が増えると街になり、境界が広がる
  const first = state.territories[0];
  const r0 = first.radius;
  settle(state, rng, first.x, first.y, TOWN_POP, 200);
  review(state, 2);
  assert(first.tier === 'town', `${TOWN_POP}人を超えた集落が街になりません`);
  assert(first.radius > r0, '街の境界が広がっていません');

  // 都の街の 2.5km 以内にもう1つ集落ができると国になる
  settle(state, rng, first.x, 0.45 + km(1800), 7, 120);
  review(state);
  assert(state.nations.length === 1, `都の街と2つの集落で国ができません（領域: ${state.territories.map(territoryLabel).join(' / ')}）`);
  const nation = state.nations[0];
  assert(nation.capitalId === first.id && nation.territoryIds.length === 3, '国の都か領域の数が違います');

  // 離れた集落の人がいなくなると、2回の見直しで廃墟になり、国から抜ける
  const farId = far[0].territoryId;
  state.agents = state.agents.filter((a) => a.territoryId !== farId);
  review(state);
  const farT = state.territories.find((t) => t.id === farId)!;
  assert(farT.ruinTick === null, '1回の見直しで廃墟になっています（2回続いたときだけ）');
  review(state);
  assert(farT.ruinTick !== null, '人の絶えた集落が廃墟になりません');
  assert(state.nations.length === 1 && state.nations[0].territoryIds.length === 2, '廃墟になった集落が国に残っているか、国が早く解けています');
  // 残る集落も絶えると、都だけになった国は解ける
  const southId = state.nations[0].territoryIds.find((id) => id !== first.id)!;
  state.agents = state.agents.filter((a) => a.territoryId !== southId);
  review(state, 2);
  assert(state.nations.length === 0, '都のほかに領域がなくなっても国が解けません');

  console.log(
    `[OK] 領域の創発：6人で集落、${TOWN_POP}人で街、都の街と2つの集落で国、人が絶えると2回の見直しで廃墟、都だけになると国は解ける（${state.territories.map(territoryLabel).join(' / ')}）`
  );
}

function verifyLegacyRun(): void {
  const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1001);
  let maxLive = 0;
  let outlying = 0;
  for (let t = 0; t < 3000; t++) {
    engine.step();
    const st = engine.getState();
    maxLive = Math.max(maxLive, st.territories.filter((x) => x.ruinTick === null).length);
    if (st.tick % 50 === 26) for (const a of st.agents) if (outlyingGatheringPlace(st, a)) outlying++;
  }
  const st = engine.getState();
  assert(st.territoryStats.founded >= 1, 'これまでの規模で人間の領域が1つも生まれていません');
  assert(maxLive === 1, `これまでの規模で領域が${maxLive}つに分かれています（狭い世界では1つにまとまる）`);
  assert(outlying === 0, 'これまでの規模で酒場の外の集まり場へ行く人がいます（夕方の社交が変わってしまう）');
  console.log(
    `[OK] これまでの規模の通しの実行 (Seed=1001, 3000Tick)：領域は常に1つ（集落の創発${st.territoryStats.founded}・街${st.territoryStats.promotedToTown}・廃墟${st.territoryStats.ruined}）、夕方の社交は酒場のまま`
  );
}

export function runTerritoryVerification(): void {
  verifyEmergence();
  verifyLegacyRun();
}
