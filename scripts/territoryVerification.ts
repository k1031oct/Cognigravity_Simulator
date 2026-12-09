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
import { reviewTerritories } from '../src/engine/TerritorySystem';
import { allEconomies, economyTerritoryOf, siteFor } from '../src/engine/LocalEconomy';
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
  settle(state, rng, 0.06, 0.45, 5, 120);
  review(state);
  assert(state.territories.length === 0, '5人の住まいで集落が生まれています');
  settle(state, rng, 0.06, 0.45, 1, 60);
  review(state);
  assert(state.territories.length === 1 && state.territories[0].tier === 'settlement', '6人の住まいで集落が生まれません');

  // 1.5km 離れた2つの集落は別々に生まれ、酒場から離れているので自分の倉庫と市場を持つ。
  // 倉庫の在庫と市場の金庫は都市から人数の割合で分けてもらい、増えも減りもしない
  // 酒場のまわりの都市（世界の倉庫を使う）。最初の集落からは 2.5km より遠い
  settle(state, rng, 0.5, 0.48, 10, 100);
  review(state);
  const cityT = state.territories.find((t) => t.memberIds.length === 10)!;
  assert(cityT.economy === null, '酒場を含む都市の領域が自分の倉庫を持っています（世界の倉庫を使うはず）');
  state.warehouse.food.fish = 100;
  state.warehouse.saltCurrency = 50;
  state.foodMarketCoin = 30;
  const totalBefore = (): number =>
    allEconomies(state).reduce((sum, e) => sum + e.warehouse.food.fish + e.warehouse.saltCurrency + e.foodMarketCoin, 0);
  const before = totalBefore();
  const far = settle(state, rng, 0.06 + km(1500), 0.45, 8, 150);
  review(state);
  assert(state.hasLocalEconomies, '酒場から離れた集落が自分の倉庫を持っていません');
  assert(Math.abs(totalBefore() - before) < 1e-9, '倉庫を分けたときに在庫か金庫が増減しています');
  const farEcon = state.territories.find((t) => t.id === far[0].territoryId)!.economy!;
  assert(farEcon.warehouse.food.fish > 0 && farEcon.warehouse.food.fish < 100, '集落が都市の在庫を人数の割合で分けてもらっていません');
  // 集落の人が働く施設は、その集落の境界の中にある
  const workshop = siteFor(state, far[0], 0.32, 0.58);
  const farT0 = state.territories.find((t) => t.id === far[0].territoryId)!;
  assert(Math.hypot(workshop.x - farT0.x, workshop.y - farT0.y) <= farT0.radius, '集落の工房が境界の外にあります');
  assert(state.territories.filter((t) => t.ruinTick === null).length === 3, '離れた住まいの集まりが別の集落になっていません');
  const square = economyTerritoryOf(state, far[0]);
  assert(square !== null && square.id === far[0].territoryId, '酒場から離れた集落の人が自分の倉庫と市場を持っていません');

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
  assert(farT.economy === null && Math.abs(totalBefore() - before) < 1e-9, '廃墟の倉庫の在庫が都市へ戻っていません');
  assert(state.nations.length === 1 && state.nations[0].territoryIds.length === 2, '廃墟になった集落が国に残っているか、国が早く解けています');
  // 残る集落も絶えると、都だけになった国は解ける
  const southId = state.nations[0].territoryIds.find((id) => id !== first.id)!;
  state.agents = state.agents.filter((a) => a.territoryId !== southId);
  review(state, 2);
  assert(state.nations.length === 0, '都のほかに領域がなくなっても国が解けません');

  console.log(
    `[OK] 領域の創発：6人で集落、${TOWN_POP}人で街、都の街と2つの集落で国、酒場から離れた集落は在庫を分けてもらって自分の倉庫と市場を持ち、人が絶えると2回の見直しで廃墟（在庫は都市へ戻る）、都だけになると国は解ける（${state.territories.map(territoryLabel).join(' / ')}）`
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
    if (st.tick % 50 === 26) for (const a of st.agents) if (economyTerritoryOf(st, a)) outlying++;
  }
  const st = engine.getState();
  assert(st.territoryStats.founded >= 1, 'これまでの規模で人間の領域が1つも生まれていません');
  assert(maxLive === 1, `これまでの規模で領域が${maxLive}つに分かれています（狭い世界では1つにまとまる）`);
  assert(outlying === 0, 'これまでの規模で自分の倉庫を持つ領域ができています（経済は世界で一つのまま）');
  console.log(
    `[OK] これまでの規模の通しの実行 (Seed=1001, 3000Tick)：領域は常に1つ（集落の創発${st.territoryStats.founded}・街${st.territoryStats.promotedToTown}・廃墟${st.territoryStats.ruined}）、経済は世界で一つのまま`
  );
}

/** Skyrim規模でも、領域ごとの経済を含めて同じシードなら同じ結果になり、1文明紀を通して社会が育って絶えること */
function verifySkyrimDeterminism(): void {
  const run = (ticks: number): { csv: string; st: SimulationWorldState; peak: number } => {
    const history = new SimulationHistoryRepository();
    const engine = new SimulationEngine(new WorldConfigRepository(), history, 4242, getWorldScale('skyrim'));
    let peak = 0;
    for (let t = 0; t < ticks; t++) {
      engine.step();
      peak = Math.max(peak, engine.getState().agents.filter((a) => a.species === 'human' && !a.isLegend).length);
    }
    return { csv: history.exportToCsvString(), st: engine.getState(), peak };
  };
  const a = run(700);
  assert(a.st.hasLocalEconomies, 'Skyrim規模の700Tickで、自分の倉庫を持つ集落・街が生まれていません');
  assert(a.csv === run(700).csv, 'Skyrim規模で同じシードの結果が一致しません');
  console.log('[OK] Skyrim規模の再現性 (Seed=4242, 700Tick)：領域ごとの倉庫と市場を含めて完全一致');

  // 1文明紀を通すと、数百人の社会に街と国が生まれ、街ごとに抗争が起き、文明の終わりに人が絶える
  // （衰退期の門は文明の歪みで開くので、1文明紀は3000tickを超えることがある）
  const long = run(5000);
  const st = long.st;
  const c = st.conflictCounts;
  assert(long.peak >= 400, `Skyrim規模で人間が${long.peak}人までしか増えません（数百人の社会になるはず）`);
  assert(st.territoryStats.promotedToTown >= 2 && st.territoryStats.nationsFounded >= 1, 'Skyrim規模で街か国が生まれません');
  assert(c.faction_strife + c.tidepool_duel >= 10, 'Skyrim規模で街ごとの抗争がほとんど起きていません');
  assert(st.cycleCount >= 2, 'Skyrim規模で5000Tickのうちに次の文明紀へ進みません');
  // 信念の特異点：組織の長が臨界を超え、世界を染めようとする
  assert(st.beliefStats.risen >= 1, 'Skyrim規模で信念の特異点が一度も現れません');
  // 組織化：組織が生まれて長が代替わりし、街に統治が立って税を集め、街どうしの協定が結ばれる
  const o = st.orgStats;
  assert(o.founded >= 10 && o.successions >= 5, `Skyrim規模で組織が育ちません（結成${o.founded}・代替わり${o.successions}）`);
  assert(o.governments >= 3 && o.taxCollected > 0, `Skyrim規模で街の統治が立ちません（成立${o.governments}）`);
  assert(o.treaties + o.wars >= 1, 'Skyrim規模で街どうしの外交がまったく起きません');
  // 社会を回す仕組み：依頼が果たされ、市が立ち、交易の食料を隊商が運ぶ
  const so = st.societyStats;
  assert(so.questsDone >= 5 && so.bazaars >= 5, `Skyrim規模で依頼か市が回りません（依頼${so.questsDone}・市${so.bazaars}）`);
  assert(so.caravansArrived >= 1, 'Skyrim規模で隊商が1度も着きません');
  console.log(
    `[OK] Skyrim規模の1文明紀 (Seed=4242, 5000Tick)：人間は最大${long.peak}人、集落の創発${st.territoryStats.founded}・街${st.territoryStats.promotedToTown}・国${st.territoryStats.nationsFounded}・廃墟${st.territoryStats.ruined}、抗争 内紛${c.faction_strife}・決闘${c.tidepool_duel}・塩一揆${c.salt_riot}・採掘${c.mining_skirmish}、第${st.cycleCount}文明紀へ。組織 結成${st.orgStats.founded}・代替わり${st.orgStats.successions}・分派${st.orgStats.schisms}、統治${st.orgStats.governments}（領主制${st.orgStats.lordships}）、協定${st.orgStats.treaties}・開戦${st.orgStats.wars}。依頼${st.societyStats.questsDone}・隊商${st.societyStats.caravansArrived}・市${st.societyStats.bazaars}・祭り${st.societyStats.festivals}。信念の特異点${st.beliefStats.risen}（信念の戦${st.beliefStats.wars}・改宗${st.beliefStats.converts}）`
  );
}

export function runTerritoryVerification(): void {
  verifyEmergence();
  verifySkyrimDeterminism();
  verifyLegacyRun();
}
