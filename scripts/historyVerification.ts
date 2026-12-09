/**
 * 歴史の厚み（信念の特異点の成立・ミッション・崩壊と継承、遺構と再興）の検証（性質定義 7・8）
 *
 * Skyrim規模の世界に2つの街を置き、OrganizationSystem と BeliefSystem を直接動かす。
 * - 特異点は時代の門ではなく、長の考え方が自分の暮らす単位の人々の広がりから外れている度合い（z）と
 *   本人の不満から成立する（z / 4 + 0.4·不満/100 ≥ 1）。外れていなければ不満があっても立たない
 * - 特異点の組織は熱量を元手に信念型ミッションを動かし、成功・失敗が熱量と不満に返る
 * - 継げる者（長より熱い構成員）がいないまま不満が臨界を超えると崩壊し、組織は砕ける。継げる者がいれば継承で終わる
 * - 人の集まった領域は遺構として残り、次の文明紀にその名を伝える石碑が読めれば、名を継いで再興し、組織の系譜も継がれる
 * - 塩貨は増えも減りもしない
 */

import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import { getWorldScale, metersToNorm } from '../src/data/worldScale';
import { reviewTerritories } from '../src/engine/TerritorySystem';
import { allEconomies } from '../src/engine/LocalEconomy';
import { reviewOrganizations } from '../src/engine/OrganizationSystem';
import { CIV_REVIEW_INTERVAL, processCivilization } from '../src/engine/CivilizationSystem';
import { activeSingularity, processBelief, reviewBeliefs, singularityOfOrg, unitStats } from '../src/engine/BeliefSystem';
import type { Community, PurposeKind } from '../src/engine/CommunityPatterns';
import type { CommunityTypeId } from '../src/data/conflictsAndCommunities';
import type { RecordedMedium } from '../src/models/InformationTypes';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

function settle(state: SimulationWorldState, rng: SeededRandom, cx: number, cy: number, n: number): WorldAgent[] {
  const spread = metersToNorm(state.scale, 150);
  const out: WorldAgent[] = [];
  for (let i = 0; i < n; i++) {
    const a = new WorldAgent(state.nextId++, 'human', cx, cy, state, rng);
    a.homeX = cx + Math.cos(i * 2.399) * spread * Math.sqrt((i + 1) / n);
    a.homeY = cy + Math.sin(i * 2.399) * spread * Math.sqrt((i + 1) / n);
    a.x = a.homeX;
    a.y = a.homeY;
    a.wealth = 20;
    a.energy = 80;
    a.satiety = 80;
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

let nextCommunityId = 1;
function community(state: SimulationWorldState, type: CommunityTypeId, purpose: PurposeKind, members: WorldAgent[]): Community {
  return { id: nextCommunityId++, purpose, type, memberIds: members.map((a) => a.id), foundedTick: state.tick, invited: 0 };
}

function review(state: SimulationWorldState, communities: Community[]): void {
  state.communities = communities;
  for (let k = 0; k < 2; k++) {
    state.tick += 50;
    reviewTerritories(state);
  }
  reviewOrganizations(state);
}

function stele(state: SimulationWorldState, x: number, y: number, cycle: number): RecordedMedium {
  return {
    id: state.infoRecords.length + 1000,
    kind: 'SHIOHAKU_CRYSTAL_OR_SALT_STATUE',
    material: '石碑',
    x,
    y,
    packet: { id: 1, topic: 'event', originTick: 0, originCycle: cycle, sourceId: 0, x, y, text: '街の盟約', authorId: 0 } as never,
    fidelity: 1,
    legibility: 1,
    script: 'voice' as never,
    authorId: 0,
    createdTick: 0,
    cycle,
  };
}

/** 長の信条の軸で、長を街の人々の広がりの zTarget 倍だけ外す */
function pushLeaderOut(state: SimulationWorldState, leader: WorldAgent, axis: 0 | 1 | 2 | 3, territoryId: number, zTarget: number): void {
  const stats = unitStats(state, territoryId);
  const dir = leader.w[axis] >= stats.mean[axis] ? 1 : -1;
  leader.w[axis] = Math.max(-1, Math.min(1, stats.mean[axis] + dir * zTarget * Math.max(stats.sd[axis], 0.05)));
}

export function runHistoryVerification(): void {
  const state = createInitialWorldState(4242, getWorldScale('skyrim'));
  state.agents = [];
  const rng = new SeededRandom(31);
  const city = settle(state, rng, 0.5, 0.48, 30);
  const far = settle(state, rng, 0.2, 0.45, 30);
  // 街の人々の考え方はおおむね揃っている（広がりが小さい）
  for (const a of [...city, ...far]) for (let k = 0; k < 4; k++) a.w[k] = 0.1 + rng.range(-0.05, 0.05);
  // 集落は同じ共同体の仲間が近くに住むところから生まれる
  const seeds = [community(state, 'hybrid_nomads', 'future_home', city.slice(26, 29)), community(state, 'hybrid_nomads', 'future_home', far.slice(26, 29))];
  review(state, seeds);
  const cityT = state.territories.find((t) => t.memberIds.includes(city[0].id))!;
  const farT = state.territories.find((t) => t.memberIds.includes(far[0].id))!;
  assert(!!cityT.government && !!farT.government, '2つの街に統治が立っていません');
  const coin0 = totalCoin(state);

  // 1. 特異点は z と不満から立つ。外れていない長は不満があっても立たない
  const miners = city.slice(0, 14);
  review(state, [community(state, 'slum_miners', 'relieve_poverty', miners)]);
  const org = state.organizations.find((o) => o.kind === 'slum_miners')!;
  assert(!!org && org.leaderId !== null && org.creedAxis !== undefined, '採掘団が生まれていないか、信条がありません');
  const leader = state.agents.find((a) => a.id === org.leaderId)!;
  const axis = org.creedAxis!;
  pushLeaderOut(state, leader, axis, cityT.id, 1);
  leader.grievance = 60;
  state.tick += 50;
  reviewBeliefs(state);
  assert(!singularityOfOrg(state, org.id), '広がりから外れていない長（z≈1）が特異点になりました');
  pushLeaderOut(state, leader, axis, cityT.id, 6);
  leader.zeal = 1;
  state.tick += 50;
  reviewBeliefs(state);
  const s = activeSingularity(state);
  assert(!!s && s.orgId === org.id && s.leaderId === leader.id && s.seatId === cityT.id, '広がりから大きく外れ、不満を抱えた長が特異点になりません');

  // 2. 信念型ミッション：熱量を元手に動き、成功・失敗が返る
  for (let k = 0; k < 600; k++) {
    state.tick++;
    processBelief(state);
  }
  const ran = s!.missionsDone + s!.missionsFailed;
  assert(ran > 0, '特異点の組織が信念型ミッションを動かしません');

  // 3. 崩壊：長より熱い構成員がいないまま、不満が臨界を超える
  for (const id of org.memberIds) {
    const m = state.agents.find((a) => a.id === id);
    if (m && m !== leader) m.zeal = Math.min(m.zeal, 0.5);
  }
  leader.zeal = 1;
  // 特異点になってから不満が積み重なっていく
  for (const g of [10, 40, 70, 100]) {
    leader.grievance = g;
    state.tick += 50;
    reviewBeliefs(state);
    if (s!.endedTick !== null) break;
  }
  assert(s!.endedTick !== null && s!.outcome === '崩壊', `継げる者がいないまま不満が臨界を超えても崩壊しません（${s!.outcome ?? '継続中'}）`);
  assert(!state.organizations.includes(org), '崩壊で組織が砕けていません');
  assert(state.orgRecords.some((r) => r.category === 'belief' && r.text.includes('崩壊')), '崩壊の記録が年表にありません');

  // 4. 継承：長より熱い構成員がいれば、特異点は継承で終わる
  review(state, [community(state, 'temple_mediation', 'future_stillness', far.slice(0, 12))]);
  const temple = state.organizations.find((o) => o.kind === 'temple_mediation' && o.territoryId === farT.id)!;
  assert(!!temple && temple.leaderId !== null && temple.creedAxis !== undefined, '神殿が生まれていないか、信条がありません');
  const priest = state.agents.find((a) => a.id === temple.leaderId)!;
  pushLeaderOut(state, priest, temple.creedAxis!, farT.id, 6);
  priest.grievance = 40;
  priest.zeal = 0.4;
  state.tick += 50;
  reviewBeliefs(state);
  const s2 = singularityOfOrg(state, temple.id);
  assert(!!s2, '二つ目の特異点が立ちません');
  const devout = state.agents.find((a) => a.id !== priest.id && temple.memberIds.includes(a.id))!;
  devout.zeal = 0.95;
  state.tick += 50;
  reviewBeliefs(state);
  assert(s2!.outcome === '継承' && temple.leaderId === devout.id && state.organizations.includes(temple), '長より熱い構成員がいるのに継承で終わりません');
  assert(Math.abs(totalCoin(state) - coin0) < 1e-6, `信念の特異点で塩貨が増減しています（${coin0.toFixed(3)} → ${totalCoin(state).toFixed(3)}）`);

  // 5. 遺構と再興
  for (let k = 0; k < 3; k++) {
    state.tick += CIV_REVIEW_INTERVAL - (state.tick % CIV_REVIEW_INTERVAL) + 53;
    processCivilization(state);
  }
  const site = state.legacies.find((l) => l.territoryId === farT.id);
  assert(!!site && site.orgs.some((o) => o.kind === 'temple_mediation'), '街が遺構として残っていません');
  state.agents = state.agents.filter((a) => !far.includes(a));
  for (let k = 0; k < 4; k++) {
    state.tick += 50;
    reviewTerritories(state);
  }
  assert(farT.ruinTick !== null, '人の絶えた街が廃墟になりません');
  state.cycleCount++;
  state.infoRecords.push(stele(state, site!.x, site!.y, site!.cycle));
  const settlers = settle(state, rng, site!.x, site!.y, 12);
  const newcomers = [community(state, 'temple_mediation', 'future_stillness', settlers.slice(0, 8))];
  review(state, newcomers);
  const revived = state.territories.find((t) => t.memberIds.includes(settlers[0].id));
  assert(!!revived && revived.baseName === site!.name && revived.revival?.fromTerritoryId === farT.id, '石碑の残る遺構の近くで、名を継いだ再興が起きません');
  const heir = state.organizations.find((o) => o.kind === 'temple_mediation' && o.territoryId === revived!.id);
  assert(!!heir && heir.lineageCycle === site!.cycle && heir.generations > 1, '再興した街の神殿が前の文明紀の系譜を継いでいません');

  console.log(
    `[OK] 歴史の厚み：外れの小さい長は不満があっても立たず、外れの大きい長が「${s!.title}」となって信念型ミッションを${ran}件動かし（成功${s!.missionsDone}・失敗${s!.missionsFailed}・改宗${s!.converts}人）、` +
      `継げる者のないまま不満が溜まって崩壊した。「${s2!.title}」は熱い構成員に継承された。` +
      `廃墟『${site!.name}』は次の文明紀に石碑の名を継いで再興し、神殿は${heir!.generations}代目として系譜を継いだ。塩貨は保存`
  );
}
