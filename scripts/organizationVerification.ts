/**
 * 組織化（続いていく組織・長と跡継ぎ・集団の目的・街の統治と外交）と記録庫の検証
 *
 * Skyrim規模の世界に2つの街を置き、共同体を直接与えて OrganizationSystem の見直しを呼ぶ。
 * - 共同体から名前のある組織が生まれ、次の見直しでも同じ組織として続き、新しい人が加わる
 * - 長が死ねば跡を継ぐ者が選ばれる
 * - 閉鎖血統の家のある街には領主、ない街には長老会が立ち、税と救済、傭兵団との守りの契約が動く
 * - 住人どうしの揉め事が重なって関係が冷えれば戦になり、小競り合いで食料が動き、戦に倦んだ住人が増えれば講和する
 * - 塩貨と食料は、見直しの前後で増えも減りもしない
 * - 記録庫（RecordsUiState）のタブがすべて描け、記録が積み上がっている
 */

import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import { getWorldScale, metersToNorm } from '../src/data/worldScale';
import { reviewTerritories } from '../src/engine/TerritorySystem';
import { allEconomies } from '../src/engine/LocalEconomy';
import { reviewOrganizations } from '../src/engine/OrganizationSystem';
import { foodInTransit } from '../src/engine/SocietySystem';
import { rawFoodTotal, preservedFoodTotal } from '../src/models/EcosystemGrid';
import { computeRecordsUiState, formatRecordsMarkdown, RECORDS_TAB_LABELS, type RecordsTab } from '../src/state/RecordsUiState';
import type { CommunityTypeId } from '../src/data/conflictsAndCommunities';
import type { Community } from '../src/engine/CommunityPatterns';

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
    a.wealth = 20;
    a.age = a.maxAge * 0.4;
    state.agents.push(a);
    out.push(a);
  }
  return out;
}

const totalCoin = (state: SimulationWorldState): number =>
  state.agents.reduce((s, a) => s + a.wealth, 0) +
  state.organizations.reduce((s, o) => s + o.treasury, 0) +
  state.territories.reduce((s, t) => s + (t.government?.treasury ?? 0), 0) +
  allEconomies(state).reduce((s, e) => s + e.warehouse.saltCurrency + e.foodMarketCoin, 0);

const totalFood = (state: SimulationWorldState): number =>
  allEconomies(state).reduce((s, e) => s + rawFoodTotal(e.warehouse) + preservedFoodTotal(e.warehouse), 0) + foodInTransit(state);

/** 組織の見直し（100tick ごと）を1回。領域の見直しも2回まわして住人を数え直す */
function asCommunities(groups: { type: CommunityTypeId; memberIds: number[] }[]): Community[] {
  return groups.map((g, i) => ({ id: i + 1, purpose: 'future_home', type: g.type, memberIds: g.memberIds, foundedTick: 0, invited: 0 }));
}

/**
 * @param settleWith 集落の創発に使う共同体（同じ共同体の仲間が近くに住むところに集落が生まれる）。省略時は communities
 */
function review(state: SimulationWorldState, communities: { type: CommunityTypeId; memberIds: number[] }[], settleWith?: { type: CommunityTypeId; memberIds: number[] }[]): void {
  state.communities = asCommunities(settleWith ?? communities);
  for (let k = 0; k < 2; k++) {
    state.tick += 50;
    reviewTerritories(state);
  }
  state.communities = asCommunities(communities);
  reviewOrganizations(state);
}

export function runOrganizationVerification(): void {
  const scale = getWorldScale('skyrim');
  const state = createInitialWorldState(4242, scale);
  state.agents = [];
  const rng = new SeededRandom(11);

  // 酒場のまわりの都市（世界の倉庫）と、5km ほど離れた自前の倉庫を持つ街
  const city = settle(state, rng, 0.5, 0.48, 30, 150);
  const far = settle(state, rng, 0.06, 0.45, 26, 150);
  review(state, [], [
    { type: 'hybrid_nomads', memberIds: city.slice(0, 3).map((a) => a.id) },
    { type: 'hybrid_nomads', memberIds: far.slice(0, 3).map((a) => a.id) },
  ]);
  const cityT = state.territories.find((t) => t.memberIds.includes(city[0].id))!;
  const farT = state.territories.find((t) => t.memberIds.includes(far[0].id))!;
  assert(cityT && farT && cityT !== farT && farT.economy !== null, '2つの街が別々の領域として生まれていません');
  state.warehouse.food.fish = 200;
  farT.economy!.warehouse.food.fish = 40;
  farT.economy!.foodMarketCoin = 30;

  // 1. 共同体から組織が生まれ、統治が立つ
  const guild = city.slice(0, 10).map((a) => a.id);
  const house = far.slice(0, 6).map((a) => a.id);
  const mercs = city.slice(20, 28).map((a) => a.id);
  let coin0 = totalCoin(state);
  const food0 = totalFood(state);
  review(state, [
    { type: 'tidal_guild', memberIds: guild },
    { type: 'noble_bloodline', memberIds: house },
    { type: 'mercenary_guard', memberIds: mercs },
  ]);
  assert(state.organizations.length === 3, `共同体3つから組織が${state.organizations.length}つ生まれました（3つのはず）`);
  const guildOrg = state.organizations.find((o) => o.kind === 'tidal_guild')!;
  assert(guildOrg.name === `${cityT.baseName}の潮汐商業ギルド`, `組織の名前が本拠の街の名前になっていません（${guildOrg.name}）`);
  assert(state.organizations.every((o) => o.leaderId !== null && o.generations === 1), '組織に初代の長が就いていません');
  // 統治は組織の見直しで立つ（貴族の家が4人以上いる街は領主、いない街は長老会）
  assert(cityT.government?.form === 'council', '貴族の家のない街に長老会が立っていません');
  assert(farT.government?.form === 'lord', '閉鎖血統の家のある街に領主が立っていません');
  assert(Math.abs(totalCoin(state) - coin0) < 1e-6, '組織と統治の見直しで塩貨が増減しています');

  // 2. 次の見直しでも同じ組織として続き、新しい人が加わる。長が死ねば跡が継がれる
  const leaderBefore = guildOrg.leaderId!;
  const dead = state.agents.find((a) => a.id === leaderBefore)!;
  state.agents = state.agents.filter((a) => a !== dead);
  coin0 -= dead.wealth; // 死者の富は数えない
  review(state, [
    { type: 'tidal_guild', memberIds: [...guild.filter((id) => id !== leaderBefore), city[10].id, city[11].id] },
    { type: 'noble_bloodline', memberIds: house },
    { type: 'mercenary_guard', memberIds: mercs },
  ]);
  assert(state.organizations.length === 3 && state.organizations.includes(guildOrg), '同じ共同体が、続く組織として扱われていません');
  assert(guildOrg.memberIds.includes(city[10].id) && guildOrg.memberIds.length === 11, '組織に新しい人が加わっていません');
  assert(guildOrg.leaderId !== leaderBefore && guildOrg.generations === 2, '長が死んだあと、跡を継ぐ者が選ばれていません');
  assert(guildOrg.treasury > 0, 'ギルドの金庫に会費が入っていません');
  assert(cityT.government!.taxCollected > 0 && farT.government!.taxCollected > 0, '統治が税を集めていません');
  assert(
    cityT.government!.guardOrgId === state.organizations.find((o) => o.kind === 'mercenary_guard')!.id,
    '街の統治が傭兵団と守りの契約を結んでいません'
  );
  assert(Math.abs(totalCoin(state) - coin0) < 1e-6, '会費・税・守りの報酬で塩貨が増減しています');

  // 3. 2つの街の住人どうしの揉め事が重なって関係が冷え、戦になり、食料が奪い合われ、戦に倦めば講和する
  const incidentKey = `${Math.min(cityT.id, farT.id)}-${Math.max(cityT.id, farT.id)}`;
  const groups = [
    { type: 'tidal_guild' as CommunityTypeId, memberIds: guildOrg.memberIds },
    { type: 'noble_bloodline' as CommunityTypeId, memberIds: house },
    { type: 'mercenary_guard' as CommunityTypeId, memberIds: mercs },
  ];
  for (let k = 0; k < 12 && state.orgStats.wars === 0; k++) {
    state.crossIncidents[incidentKey] = 6;
    review(state, groups);
  }
  const rel = state.relations[0];
  assert(state.orgStats.wars === 1 && rel?.status === 'war', '住人どうしの揉め事が重なっても2つの街が戦になりません');
  for (let k = 0; k < 3; k++) review(state, groups);
  assert(rel.raids >= 3, '戦のあいだに小競り合いが起きていません');
  // 戦に倦んだ住人（不満の溜まった人）が増えると講和に傾く
  for (const a of state.agents) a.grievance = 60;
  for (let k = 0; k < 20 && rel.status === 'war'; k++) review(state, groups);
  assert(rel.status !== 'war' && state.orgStats.peaces === 1, '戦に倦んだ住人が増えても講和しません');
  assert(Math.abs(totalFood(state) - food0) < 1e-6, '交易・略奪で食料が増減しています');
  assert(Math.abs(totalCoin(state) - coin0) < 1e-6, '外交のあいだに塩貨が増減しています');

  // 4. 記録庫：タブがすべて描け、年表に4つの分類の出来事が残り、統治の成立と開戦・講和は石碑に刻まれる
  for (const tab of Object.keys(RECORDS_TAB_LABELS) as RecordsTab[]) {
    const ui = computeRecordsUiState(state, true, tab, null);
    if (tab !== 'society') assert(ui.sections.some((s) => s.lines.length > 0), `記録庫の「${RECORDS_TAB_LABELS[tab]}」タブが空です`);
  }
  const cats = new Set(state.orgRecords.map((r) => r.category));
  assert(['organization', 'leader', 'governance', 'diplomacy'].every((c) => cats.has(c as never)), `年表の分類が ${[...cats].join('・')} しかありません（組織・長・統治・外交のはず）`);
  const steles = state.infoRecords.filter((r) => r.material === '石碑' && r.packet.topic === 'event');
  assert(steles.length >= 4, `統治と外交の石碑が${steles.length}基しか刻まれていません`);
  assert(formatRecordsMarkdown(state).includes('## 年表'), '記録庫のコピー用テキストに年表がありません');

  console.log(
    `[OK] 組織化：共同体から『${guildOrg.name}』ほか${state.orgStats.founded}組織が生まれて続き、長の死で跡が継がれ（${guildOrg.generations}代目）、` +
      `長老会と領主が税を集め、傭兵団と守りの契約を結び（最後は${cityT.baseName}が${territoryName(cityT.government!.form)}・${farT.baseName}が${territoryName(farT.government!.form)}）、` +
      `揉め事の重なりで戦（小競り合い${rel.raids}回）→厭戦で講和。塩貨と食料は保存、記録庫の各タブ・年表${state.orgRecords.length}件・石碑${steles.length}基`
  );
}

const territoryName = (form: 'council' | 'lord'): string => (form === 'lord' ? '領主' : '長老会');
