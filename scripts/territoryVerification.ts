/**
 * 領域の創発（集落 → 街 → 国 → 廃墟）の検証
 *
 * 世界に人間の住まいを置き、見直しを直接呼んで段階の移り変わりを確かめる。
 */

import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import { WORLD_SCALE, metersToNorm } from '../src/data/worldScale';
import { TOWN_POP } from '../src/data/territories';
import { reviewTerritories } from '../src/engine/TerritorySystem';
import { economyTerritoryOf } from '../src/engine/LocalEconomy';
import { gatherPlace } from '../src/engine/Venues';
import { territoryLabel } from '../src/models/TerritoryTypes';
import { GOVERNMENT_MIN_POP } from '../src/data/organizations';
import { stepBeat } from './timescale/clock';
import { runGovernmentChainVerification } from './governmentChainVerification';
import { runSurvivalSectionVerification } from './survivalSectionVerification';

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

/**
 * 集落は共同体（の芽）の仲間が近くに住むところに生まれる（性質定義 7-1）。ここでは住人全員を一つの共同体の芽として扱う
 * （together=false なら共同体なし）
 */
function review(state: SimulationWorldState, times = 1, together = true): void {
  const ids = state.agents.filter((a) => a.species === 'human').map((a) => a.id);
  state.communities = together ? [{ id: 1, purpose: 'future_home', type: 'hybrid_nomads', memberIds: ids, foundedTick: 0, invited: 0 }] : [];
  for (let k = 0; k < times; k++) {
    state.tick += 50;
    reviewTerritories(state);
  }
}

function verifyEmergence(): void {
  const scale = WORLD_SCALE;
  const state = createInitialWorldState(4242, scale);
  state.agents = [];
  const rng = new SeededRandom(9);
  const km = (m: number): number => metersToNorm(scale, m);

  // 5人では集落にならない。6人いても共同体がなければ生まれず、共同体の仲間が核になれば生まれる
  settle(state, rng, 0.06, 0.45, 5, 120);
  review(state);
  assert(state.territories.length === 0, '5人の住まいで集落が生まれています');
  settle(state, rng, 0.06, 0.45, 1, 60);
  review(state, 1, false);
  assert(state.territories.length === 0, '共同体のない6人の住まいで集落が生まれています');
  review(state);
  assert(state.territories.length === 1 && state.territories[0].tier === 'settlement', '6人の住まいで集落が生まれません');

  // 1.5km 離れた2つの集落は別々に生まれる。領域に倉庫と市場は自動では付かない（必需品と商売 2章）。
  // 集落の人の集まり場は、その集落の中心（固定の施設の場所はない）
  settle(state, rng, 0.5, 0.48, 10, 100);
  review(state);
  const cityT = state.territories.find((t) => t.memberIds.length === 10)!;
  assert(cityT.economy === null, '酒場を含む都市の領域が倉庫を持っています');
  const far = settle(state, rng, 0.06 + km(1500), 0.45, 8, 150);
  review(state);
  assert(!state.hasLocalEconomies && state.territories.every((t) => t.economy === null), '領域に倉庫と市場が自動で付いています');
  const place = gatherPlace(state, far[0]);
  const farT0 = state.territories.find((t) => t.id === far[0].territoryId)!;
  assert(Math.hypot(place.x - farT0.x, place.y - farT0.y) <= farT0.radius, '集落の人の集まり場が境界の外にあります');
  assert(state.territories.filter((t) => t.ruinTick === null).length === 3, '離れた住まいの集まりが別の集落になっていません');
  assert(economyTerritoryOf(state, far[0]) === null, '酒場から離れた集落の人が領域の倉庫と市場を持っています');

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
    `[OK] 領域の創発：6人で集落、${TOWN_POP}人で街、都の街と2つの集落で国、領域に倉庫と市場は付かず（離れた集落の集まり場は境界の中）、人が絶えると2回の見直しで廃墟、都だけになると国は解ける（${state.territories.map(territoryLabel).join(' / ')}）`
  );
}

/** 個人の蓄えと売り買いを含めて同じシードなら同じ結果になること。通しの実行は実測の記録 */
function verifyDeterminismAndRun(): void {
  const run = (ticks: number): { csv: string; st: SimulationWorldState; peak: number } => {
    const history = new SimulationHistoryRepository();
    const engine = new SimulationEngine(new WorldConfigRepository(), history, 4242);
    let peak = 0;
    for (let t = 0; t < ticks; t++) {
      stepBeat(engine);
      peak = Math.max(peak, engine.getState().agents.filter((a) => a.species === 'human').length);
    }
    return { csv: history.exportToCsvString(), st: engine.getState(), peak };
  };
  const a = run(2400);
  assert(a.csv === run(2400).csv, '同じシードの結果が一致しません');
  console.log('[OK] 再現性 (Seed=4242, 2400Tick)：個人の蓄えと売り買いを含めて完全一致');

  // 通しの実行（実測の記録のみ。合否に数えない）：時代の門を撤去したので、人の数・街・国・特異点・周回は要件にしない（ユーザー決定 2026-12-09）。
  // 集落・組織・統治も要件にしない：長老になれる年齢に最も早い種族でも約30万拍かかり、この長さでは立ちようがない。
  // 統治が立つことは、年齢を満たした世界を入口に置く区間（governmentChainVerification）で確かめる。
  // その年齢まで生き延びることは、生き残りの区間（survivalSectionVerification）で別に測る。
  // 人間の出生も要件にしない（懐胎0.75年はこの実行に入らない。出生は birthChainVerification）
  const long = run(5000);
  const st = long.st;
  const c = st.conflictCounts;
  const unreached: string[] = [];
  if (st.territoryStats.founded < 1) unreached.push('集落の創発');
  if (st.orgStats.founded < 1) unreached.push('組織の結成');
  if (st.orgStats.governments < 1) {
    const pop = Math.max(0, ...st.territories.filter((t) => t.ruinTick === null).map((t) => t.memberIds.length));
    const age = Math.max(0, ...st.agents.map((x) => x.age / Math.max(1, x.maxAge)));
    unreached.push(`統治（最大の領域の住人${pop}／${GOVERNMENT_MIN_POP}人、最年長の年齢/寿命 ${age.toFixed(4)}）`);
  }
  console.log(
    `[記録のみ] 通しの実行・実測 (Seed=4242, 5000Tick)：${unreached.length > 0 ? `届かなかった条件：${unreached.join('・')}。` : ''}人間は最大${long.peak}人、集落の創発${st.territoryStats.founded}・街${st.territoryStats.promotedToTown}・国${st.territoryStats.nationsFounded}・廃墟${st.territoryStats.ruined}、抗争 内紛${c.faction_strife}・決闘${c.tidepool_duel}・塩一揆${c.salt_riot}・採掘${c.mining_skirmish}、第${st.cycleCount}文明紀へ。組織 結成${st.orgStats.founded}・代替わり${st.orgStats.successions}・分派${st.orgStats.schisms}、統治${st.orgStats.governments}（領主制${st.orgStats.lordships}）、協定${st.orgStats.treaties}・開戦${st.orgStats.wars}。依頼${st.societyStats.questsDone}・隊商${st.societyStats.caravansArrived}・市${st.societyStats.bazaars}・祭り${st.societyStats.festivals}。信念の特異点${st.beliefStats.risen}（継承${st.beliefStats.inherited}・崩壊${st.beliefStats.collapsed}・改宗${st.beliefStats.converts}）`
  );
}

export function runTerritoryVerification(): void {
  verifyEmergence();
  // 統治の区間の失敗は、残りの検証を流してからまとめて失敗にする
  const failures = runGovernmentChainVerification();
  // 生き残りの区間は統治の区間とは別に数える。止まっている・未判定は実測の結果として表示するだけで、失敗にするのは不成立の対照だけ
  const survival = runSurvivalSectionVerification();
  verifyDeterminismAndRun();
  console.log(`[${survival.verdict}] 生き残りの区間（統治の区間とは別に数える。上の記録を参照）：統治の区間の入口が肩代わりしている「創世の民が N 拍を生き延びる」ことの実測`);
  const problems: string[] = [];
  if (failures.length > 0) problems.push(`統治の区間が止まっているか、不成立の対照があります：${failures.join(' ／ ')}`);
  if (survival.failures.length > 0) problems.push(`生き残りの区間に不成立の対照があります：${survival.failures.join(' ／ ')}`);
  assert(problems.length === 0, problems.join('。'));
}
