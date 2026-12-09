/**
 * 歴史の厚み（文明の歪みと衰退期の門・文明紀を越える遺構と再興・信念の特異点）の検証
 *
 * Skyrim規模の世界に2つの街を置き、CivilizationSystem と BeliefSystem を直接動かす。
 * - 文明の歪みは食料の欠乏・統治の揺らぎ・抗争・人の減りで高まり、歪みが小さいうちは時代の張力が満ちても衰退期の門は開かない
 * - 歪みの大きい場所ほど衰退期に深く染まる
 * - 人の集まった領域は遺構として残り、次の文明紀にその名を伝える石碑が読めれば、名を継いで再興し、組織の系譜も継がれる
 * - 組織の長の信念が臨界を超えると特異点となり、重力場で住人を改宗させ、最も近い領域に戦を仕掛け、
 *   2度打ち負かすと相手の治める者が屈して領域が染まる。歪みが限界を超えると相転移が反転して崩れ、文明に衝撃が残る
 * - 衰退期の始まりに文明の歪みが小さければ、最も歪みの小さい街の若い者が隠れ里になり、再分化で海・山へ還らず、
 *   時代の歩み（人の数）からは外れ、次の文明紀が始まると暮らしに戻る。歪みの大きい文明紀には隠れ里は生まれない
 * - 塩貨は増えも減りもしない
 */

import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import { getWorldScale, metersToNorm } from '../src/data/worldScale';
import { reviewTerritories } from '../src/engine/TerritorySystem';
import { allEconomies } from '../src/engine/LocalEconomy';
import { reviewOrganizations } from '../src/engine/OrganizationSystem';
import { beginCivilization, declineDepth, effectiveStrain, foundEnclave, reviewCivilization, STRAIN_DECLINE_THRESHOLD } from '../src/engine/CivilizationSystem';
import { processRedifferentiation } from '../src/engine/WorldProcesses';
import { countLivingHumans } from '../src/engine/PhaseGate';
import { activeSingularity, afterSkirmish, beliefDrift, processBelief, reviewBeliefs, W_CRIT } from '../src/engine/BeliefSystem';
import { isPhaseGateOpen } from '../src/engine/PhaseGate';
import { ERA_CRITICAL_CHARGE } from '../src/data/worldConstants';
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

function review(state: SimulationWorldState, communities: { type: CommunityTypeId; memberIds: number[] }[]): void {
  for (let k = 0; k < 2; k++) {
    state.tick += 50;
    reviewTerritories(state);
  }
  state.communities = communities;
  reviewOrganizations(state);
}

function stele(state: SimulationWorldState, x: number, y: number, cycle: number): RecordedMedium {
  return {
    id: state.infoRecords.length + 1000,
    kind: 'SHIOHAKU_CRYSTAL_OR_SALT_STATUE',
    material: '石碑',
    x,
    y,
    packet: { id: 1, topic: 'news', originTick: 0, originCycle: cycle, sourceId: 0, x, y, text: '街の盟約', authorId: 0 } as never,
    fidelity: 1,
    legibility: 1,
    script: 'voice' as never,
    authorId: 0,
    createdTick: 0,
    cycle,
  };
}

export function runHistoryVerification(): void {
  const state = createInitialWorldState(4242, getWorldScale('skyrim'));
  state.agents = [];
  const rng = new SeededRandom(31);
  const city = settle(state, rng, 0.5, 0.48, 30);
  const far = settle(state, rng, 0.2, 0.45, 30);
  review(state, []);
  review(state, []);
  const cityT = state.territories.find((t) => t.memberIds.includes(city[0].id))!;
  const farT = state.territories.find((t) => t.memberIds.includes(far[0].id))!;
  assert(!!cityT.government && !!farT.government, '2つの街に統治が立っていません');

  // 1. 文明の歪みと衰退期の門
  state.currentPhaseIdx = 3;
  state.eraTension = ERA_CRITICAL_CHARGE * 1000;
  state.civ.startTick = state.tick;
  reviewCivilization(state);
  const calm = effectiveStrain(state);
  assert(calm < STRAIN_DECLINE_THRESHOLD && !isPhaseGateOpen(state, 60), `穏やかな文明紀（歪み${calm.toFixed(2)}）で衰退期の門が開きました`);
  state.foodRegime = 'famine';
  farT.economy!.foodRegime = 'famine';
  for (const a of [...city, ...far]) a.rebellion = 60;
  // 抗争が続き、人が最盛期から減っていく
  state.maxHumanPop = 120;
  for (let k = 0; k < 6; k++) {
    state.cycleConflictsCount += 4;
    reviewCivilization(state);
  }
  const strained = effectiveStrain(state);
  assert(strained >= STRAIN_DECLINE_THRESHOLD && isPhaseGateOpen(state, 60), `飢え・反逆心・抗争・人の減りが重なっても歪みが ${strained.toFixed(2)} にしかならず、門が開きません`);
  for (const a of far) a.rebellion = 0;
  farT.economy!.foodRegime = 'abundance';
  reviewCivilization(state);
  assert(declineDepth(state, city[0]) > declineDepth(state, far[0]), '歪みの大きい街ほど衰退期に深く染まるはずです');
  state.foodRegime = 'abundance';
  for (const a of city) a.rebellion = 0;
  state.currentPhaseIdx = 2;
  state.eraTension = 0;

  // 2. 信念の特異点
  const coin0 = totalCoin(state);
  const miners = city.slice(0, 22);
  review(state, [{ type: 'slum_miners', memberIds: miners.map((a) => a.id) }]);
  const org = state.organizations.find((o) => o.kind === 'slum_miners')!;
  assert(!!org && org.leaderId !== null, '採掘団が生まれていません');
  state.foodRegime = 'famine';
  org.zeal = W_CRIT + 0.2;
  state.lastSingularityEndTick = -100000;
  reviewBeliefs(state);
  const s = activeSingularity(state);
  assert(!!s && s.archetype === 'accelerationist' && s.seatId === cityT.id, '信念が臨界を超えた長が特異点になりません');
  assert(cityT.government!.leaderId === s!.leaderId, '本拠の統治が特異点の手に落ちていません');
  // 重力場：染まった街の住人に改宗の圧が溜まり、組織に加わっていく
  const before = org.memberIds.length;
  for (let k = 0; k < 400; k++) {
    state.tick++;
    processBelief(state);
  }
  assert(s!.converts > 0 && org.memberIds.length > before, '重力場で改宗が起きません');
  // 戦：染まっていない最も近い街へ戦を仕掛け、2度打ち負かすと治める者が屈して領域が染まる
  assert(beliefDrift(state, cityT, farT) <= -0.3, '特異点が近くの街へ戦を仕掛けません');
  const rel = { a: `t${Math.min(cityT.id, farT.id)}`, b: `t${Math.max(cityT.id, farT.id)}`, value: -0.8, status: 'war' as const, since: state.tick, raids: 0, traded: 0 };
  state.relations = [rel];
  const ruler = far.find((a) => a.id === farT.government!.leaderId) ?? far[0];
  afterSkirmish(state, rel, cityT, farT, city.slice(0, 3), far.slice(0, 3), ruler);
  assert(s!.domainIds.length === 1, '1度の勝利で領域が染まってしまいました');
  afterSkirmish(state, rel, cityT, farT, city.slice(0, 3), far.slice(0, 3), ruler);
  assert(s!.domainIds.includes(farT.id) && (rel.status as string) === 'alliance' && ruler.orgId === org.id, '2度打ち負かしても相手の街が染まりません');
  // 相転移の反転
  const shock0 = state.civ.shock;
  s!.strain = 5;
  reviewBeliefs(state);
  assert(s!.endedTick !== null && s!.outcome === '相転移の反転', '歪みが限界を超えても特異点が崩れません');
  assert(!state.organizations.includes(org) && state.civ.shock > shock0, '反転で組織が砕けず、文明に衝撃が残りません');
  assert(Math.abs(totalCoin(state) - coin0) < 1e-6, '信念の特異点で塩貨が増減しています');
  assert(state.orgRecords.some((r) => r.category === 'belief' && r.text.includes('相転移の反転')), '特異点の記録が年表にありません');

  // 3. 遺構と再興：人の集まった街は遺構として残り、次の文明紀に名を伝える石碑が読めれば、名を継いで再興する
  review(state, [{ type: 'temple_mediation', memberIds: far.slice(0, 10).map((a) => a.id) }]);
  const temple = state.organizations.find((o) => o.kind === 'temple_mediation' && o.territoryId === farT.id);
  assert(!!temple, '神殿が生まれていません');
  reviewCivilization(state);
  const site = state.legacies.find((l) => l.territoryId === farT.id);
  assert(!!site && site.orgs.some((o) => o.kind === 'temple_mediation'), '街が遺構として残っていません');
  // 街の人が絶えて廃墟になり、次の文明紀へ
  state.agents = state.agents.filter((a) => !far.includes(a));
  for (let k = 0; k < 4; k++) {
    state.tick += 50;
    reviewTerritories(state);
  }
  assert(farT.ruinTick !== null, '人の絶えた街が廃墟になりません');
  state.cycleCount++;
  state.infoRecords.push(stele(state, site!.x, site!.y, site!.cycle));
  const settlers = settle(state, rng, site!.x, site!.y, 12);
  review(state, [{ type: 'temple_mediation', memberIds: settlers.slice(0, 8).map((a) => a.id) }]);
  const revived = state.territories.find((t) => t.memberIds.includes(settlers[0].id));
  assert(!!revived && revived.baseName === site!.name && revived.revival?.fromTerritoryId === farT.id, '石碑の残る遺構の近くで、名を継いだ再興が起きません');
  assert(!state.territories.includes(farT), '再興した街が廃墟に置き換わっていません');
  const heir = state.organizations.find((o) => o.kind === 'temple_mediation' && o.territoryId === revived!.id);
  assert(!!heir && heir.lineageCycle === site!.cycle && heir.generations > 1, '再興した街の神殿が前の文明紀の系譜を継いでいません');

  const enclave = verifyEnclave();

  console.log(
    `[OK] 歴史の厚み：穏やかな文明紀（歪み${calm.toFixed(2)}）は門を閉ざし、飢え・反逆心・抗争・人の減りで歪み${strained.toFixed(2)}になると衰退期の門が開き、` +
      `「${s!.title}」が${s!.converts}人を改宗させ2度の勝利で隣の街を染め、相転移の反転で砕けた。` +
      `廃墟『${site!.name}』は次の文明紀に石碑の名を継いで再興し、神殿は${heir!.generations}代目として系譜を継いだ。${enclave}。塩貨は保存`
  );
}

/** 隠れ里：歪みの小さい文明紀の衰退期に、若い者が時代から離れて次の文明紀の種になる */
function verifyEnclave(): string {
  const state = createInitialWorldState(4242, getWorldScale('skyrim'));
  state.agents = [];
  const rng = new SeededRandom(47);
  const city = settle(state, rng, 0.5, 0.48, 30);
  const far = settle(state, rng, 0.2, 0.45, 30);
  review(state, []);
  review(state, []);
  const farT = state.territories.find((t) => t.memberIds.includes(far[0].id))!;
  assert(farT.economy !== null, '離れた街が自分の倉庫を持っていません');
  // 歪みの大きい文明紀には隠れ里は生まれない
  state.civ.strain = 0.6;
  reviewCivilization(state);
  state.civ.strain = 0.6;
  foundEnclave(state);
  assert(state.civ.enclave === null, '歪みの大きい文明紀に隠れ里が生まれました');
  // 穏やかな文明紀では、自分の倉庫を持つ街の若い者が隠れ里になる
  state.civ.strain = 0.1;
  reviewCivilization(state);
  state.civ.strain = 0.1;
  foundEnclave(state);
  const enclave = state.civ.enclave;
  const folk = state.agents.filter((a) => a.holdout);
  assert(!!enclave && enclave.territoryId === farT.id && folk.length >= 10 && folk.every((a) => far.includes(a)), '穏やかな文明紀に隠れ里が生まれません');
  assert(countLivingHumans(state) === city.length + far.length - folk.length, '隠れ里の遺民が時代の歩みの人数に数えられています');
  // 再分化：ほかの人間は海・山へ還っていくが、遺民は人間のまま残る
  state.rediffActive = true;
  for (let k = 0; k < 2000 && !state.rediffDone; k++) processRedifferentiation(state);
  assert(countLivingHumans(state) === 0 && state.rediffDone, '再分化が終わりません');
  assert(folk.every((a) => a.species === 'human' && state.agents.includes(a)), '隠れ里の遺民が海・山へ還ってしまいました');
  // 次の文明紀が始まると、遺民は暮らしに戻る
  state.cycleCount++;
  beginCivilization(state);
  assert(state.civ.enclave === null && state.agents.every((a) => !a.holdout) && state.legacyStats.enclavesRestored === 1, '次の文明紀に遺民が暮らしに戻りません');
  assert(state.orgRecords.some((r) => r.text.includes('隠れ里からの再起')), '隠れ里からの再起が年表にありません');
  return `隠れ里『${enclave!.name}』の${folk.length}人は再分化を逃れ、次の文明紀の種になった`;
}
