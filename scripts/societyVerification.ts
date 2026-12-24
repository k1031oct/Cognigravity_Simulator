/**
 * 社会を回す仕組み（依頼・隊商と街道・市・祭り・裁き・徒弟）の検証
 *
 * 世界に統治のある2つの街を置き、SocietySystem を直接動かす。
 * - 街の近くに脅威が出ると見た人が討伐を依頼し、報酬に惹かれた大人が自分で引き受けて向かい、脅威が去れば報酬を分け合う
 * - 隊商は積荷を道中に持ち、着くと買い手の倉庫に入れて代金を受け取る。同じ道を2回通ると街道になる
 * - 買い物の課題を抱えた住人が揃うと商人が市を開き、買い手が集まって値切る
 * - 裁きは恨みを晴らして科料を取る
 * - 塩貨は、市を開く費え（受け手のない支払い）で開いた市の数だけ減るほかは増減せず、食料（道中の積荷を含む）は増えも減りもしない
 */

import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import { WORLD_SCALE, metersToNorm } from '../src/data/worldScale';
import { reviewTerritories } from '../src/engine/TerritorySystem';
import { reviewOrganizations } from '../src/engine/OrganizationSystem';
import { dispatchCaravan, foodInTransit, holdTrials, processSociety } from '../src/engine/SocietySystem';
import { rawFoodTotal, preservedFoodTotal } from '../src/models/EcosystemGrid';
import type { Threat } from '../src/engine/ThreatSystem';

// 市を開く費え。src/engine/Gatherings.ts の BAZAAR_OPEN_COST（export されていないので写す）。
// 同ファイル tryBazaar が開き手の懐から引き、受け手はいない。開いた回数は state.commerce.carry.bazaarOpened
const BAZAAR_OPEN_COST = 1;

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
  // 依頼主が預けた報酬（依頼が果たされるか返されるまで依頼の中にある）
  state.quests.reduce((s, q) => s + (q.payer.kind === 'person' ? q.payer.escrow : 0), 0) +
  state.warehouse.saltCurrency;

const totalFood = (state: SimulationWorldState): number =>
  state.agents.reduce((s, a) => s + rawFoodTotal(a.larder) + preservedFoodTotal(a.larder), 0) + foodInTransit(state);

/** 務めのある人をその場所まで歩かせる（行動の処理の代わり） */
function walk(state: SimulationWorldState): void {
  for (const a of state.agents) {
    if (!a.task) continue;
    a.x = a.task.x;
    a.y = a.task.y;
  }
}

function advance(state: SimulationWorldState, ticks: number, walking = true): void {
  for (let k = 0; k < ticks; k++) {
    state.tick++;
    if (walking) walk(state);
    processSociety(state);
  }
}

export function runSocietyVerification(): void {
  const state = createInitialWorldState(4242, WORLD_SCALE);
  state.agents = [];
  const rng = new SeededRandom(21);
  const city = settle(state, rng, 0.5, 0.48, 30);
  const far = settle(state, rng, 0.06, 0.45, 26);
  // 集落は共同体（の芽）の仲間が近くに住むところに生まれる
  state.communities = [city, far].map((g, i) => ({ id: i + 1, purpose: 'future_home' as const, type: 'hybrid_nomads' as const, memberIds: g.slice(0, 3).map((a) => a.id), foundedTick: 0, invited: 0 }));
  for (let k = 0; k < 2; k++) {
    state.tick += 50;
    reviewTerritories(state);
  }
  state.communities = [];
  reviewOrganizations(state);
  const cityT = state.territories.find((t) => t.memberIds.includes(city[0].id))!;
  const farT = state.territories.find((t) => t.memberIds.includes(far[0].id))!;
  assert(!!cityT.government && !!farT.government, '2つの街に統治が立っていません');
  cityT.government!.treasury = 30;
  farT.government!.treasury = 30;
  // 食料は人が持つ（倉庫はない）：離れた街の人は余るほど蓄え、都市の人は少しだけ
  for (const a of city) a.larder.food.fish = 1;
  for (const a of far) a.larder.food.fish = 120 / far.length;
  state.warehouse.materials = 200;
  // 街には懐の寂しい者もいる（小さな報酬でも依頼を引き受ける）
  for (const a of city.slice(10, 18)) a.wealth = 1;
  // 市と祭りが始まらない時刻から始める
  state.tick = 1000 * 160 + 1;
  const coin0 = totalCoin(state);
  const bazaarsOpened0 = state.commerce.carry.bazaarOpened;
  const food0 = totalFood(state);

  // 1. 討伐の依頼：街の近くに脅威が出ると掲示され、引き受け手が向かい、脅威が去れば報酬を分け合う
  const threat: Threat = {
    id: 9001,
    kind: 'salt_eel',
    x: cityT.x + metersToNorm(state.scale, 100),
    y: cityT.y,
    hp: 30,
    fed: 0,
    bornTick: state.tick,
    retreating: false,
    leaderId: null,
  } as unknown as Threat;
  state.threats.push(threat);
  while (state.tick % 20 !== 7) state.tick++;
  processSociety(state);
  const hunt = state.quests.find((q) => q.kind === 'hunt');
  assert(!!hunt && hunt.takerIds.length > 0, '街の近くの脅威に討伐の依頼が出ないか、引き受け手がいません');
  const hunters = hunt!.takerIds.map((id) => state.agents.find((a) => a.id === id)!);
  assert(hunters.every((a) => a.task?.kind === 'quest'), '依頼の引き受け手に務めがついていません');
  advance(state, 2);
  const wealthBefore = hunters.reduce((s, a) => s + a.wealth, 0);
  state.threats = [];
  advance(state, 1);
  assert(hunt!.status === 'done' && state.societyStats.threatsHunted === 1, '脅威が去っても討伐の依頼が果たされません');
  assert(Math.abs(hunters.reduce((s, a) => s + a.wealth, 0) - wealthBefore - hunt!.reward) < 1e-6, '討伐の報酬が引き受け手に渡っていません');
  assert(hunters.every((a) => a.task === null), '依頼を果たした者の務めが解かれていません');

  // 2. 隊商：率いる人が送り手の住人から余った食料を買い集め、積荷は道中にあり、着くと行き先の住人に売る。2回通ると街道になる
  const byId = new Map(state.agents.map((a) => [a.id, a]));
  for (let trip = 0; trip < 2; trip++) {
    const loaded = dispatchCaravan(state, farT, cityT, 0.1, byId);
    assert(loaded > 0 && state.caravans.length === 1, '隊商が出発しません');
    assert(Math.abs(totalFood(state) - food0) < 1e-6, '隊商に積んだ食料が数えられていません');
    for (let k = 0; k < 200 && state.caravans.length > 0; k++) advance(state, 1);
    assert(state.caravans.length === 0, '隊商が行き先に着きません');
  }
  assert(state.societyStats.caravansArrived === 2 && state.roads[0]?.trips === 2 && state.societyStats.roadsBuilt === 1, '2回通った道が街道になりません');
  assert(Math.abs(totalFood(state) - food0) < 1e-6, '隊商の行き来で食料が増減しています');

  // 3. 市：買い物の課題を抱えた住人が3人以上いると、商人が市を開き、買い手が集まって値切る
  for (const a of state.agents) a.task = null;
  const merchant = city[20];
  merchant.job = 'merchant';
  const buyers = city.slice(21, 25);
  for (const b of buyers) b.mission = { kind: 'tool', route: 'buy', target: 10, since: state.tick, progress: 0, urgency: 1, deadline: state.tick + 400, askedHelp: false };
  while (state.tick % 20 !== 10) state.tick++;
  state.lastGatheringTick = {};
  advance(state, 1, false);
  const bazaar = state.gatherings.find((g) => g.kind === 'bazaar' && g.territoryId === cityT.id);
  assert(!!bazaar && bazaar.organizerId === merchant.id && buyers.every((b) => bazaar.attendeeIds.includes(b.id)), '買い手が揃っても商人が市を開かないか、買い手が集まりません');
  const shopper = buyers[0];
  advance(state, 17);
  assert(state.societyStats.bazaars >= 1 && (shopper.mission?.target ?? 10) < 10, '市で値切りが起きません');
  assert(state.orgRecords.some((r) => r.category === 'society' && r.text.includes('に市を開き')), '市が年表に残っていません');

  // 4. 裁き：恨みを抱えた住人の争いを裁き、科料を取る
  const plaintiff = city[5];
  plaintiff.conformity = 0.8;
  plaintiff.holdGrudge(state.tick);
  holdTrials(state, cityT, city);
  assert(plaintiff.grudgeUntil <= state.tick && state.societyStats.trials >= 1, '裁きで恨みが晴れていません');
  // 減った額は、この実行で開かれた市の数×費えにちょうど等しい（ほかの理由の増減は許さない）
  const bazaarsOpened = state.commerce.carry.bazaarOpened - bazaarsOpened0;
  const coinLost = coin0 - totalCoin(state);
  assert(
    Math.abs(coinLost - bazaarsOpened * BAZAAR_OPEN_COST) < 1e-6,
    `依頼・隊商・市・裁きで塩貨が増減しています（減った額 ${coinLost}、開かれた市 ${bazaarsOpened}×費え ${BAZAAR_OPEN_COST}）`
  );

  console.log(
    `[OK] 社会の仕組み：討伐の依頼を${hunters.length}人が果たして報酬${hunt!.reward}を分け、隊商が2往復して街道ができ、` +
      `商人の開いた市に${bazaar!.attendeeIds.length}人が集まって値切り、裁きで恨みが晴れた。塩貨の減りは市を開く費え（${bazaarsOpened}回×${BAZAAR_OPEN_COST}）だけ、食料（道中の積荷を含む）は保存`
  );
}
