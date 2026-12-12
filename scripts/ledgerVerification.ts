/**
 * 取引記録と経済不戦協定の場面検証（docs/necessities-commerce-spec-2026-12-11.md 6章）
 *
 * - 取引記録：成った・競争の負け・言葉の失敗・妨害を分けて数え、記録者は相手の領域ごとに覚える
 * - 締め出し：違う領域の住人どうしで、地元の側が W の非対称な重みで相手を受け付けない時だけ起き、受け付ける相手や同じ領域では起きない
 * - 交渉：ふつうの競争の負けだけでは交渉しない。妨害が繰り返すと交渉し、相手側に利益があれば受け入れられて協定になる。
 *   戦のさなかは退けられ、言葉が通じなければ物別れ、両方の言葉がわかる人がいれば取り持つ
 * - 協定のあと妨害が下がる。それでも妨害が重なれば（日ごとの持ち直しを越えて）協定破りとして破棄される
 * - 台帳の継承：亡くなった人の覚えが、言葉の理解に応じて子へ受け継がれる
 * - 同じ場面は同じ結果になる（決定性）
 */

import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import type { Territory } from '../src/models/TerritoryTypes';
import type { CognitionVector } from '../src/models/types';
import type { LangId } from '../src/models/LanguageTypes';
import { crossDealBlocked, inheritLedger, pactBetween, processLedgers, recordObstruction, recordTrade } from '../src/engine/TradeLedger';
import { FOOD_DAY_TICKS } from '../src/data/ecologyAndIndustries';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

const ABILITY: CognitionVector = [0.8, 0, 0, 0];
const WEALTH: CognitionVector = [0, 0, 0.8, 0];
const HEIR: CognitionVector = [0, 0, 0, 0.8];

function territory(state: SimulationWorldState, id: number, x: number): Territory {
  const t: Territory = { id, baseName: `検${id}`, tier: 'settlement' as Territory['tier'], x, y: 0.45, radius: 0.1, memberIds: [], foundedTick: 0, peakPop: 0, nationId: null, ruinTick: null, emptyReviews: 0, economy: null, government: null };
  state.territories.push(t);
  return t;
}

function person(state: SimulationWorldState, rng: SeededRandom, t: Territory, w: CognitionVector, tongue: LangId = 2): WorldAgent {
  const a = new WorldAgent(state.nextId++, 'human', t.x, 0.45, state, rng);
  a.x = t.x;
  a.y = 0.45;
  a.homeX = t.x;
  a.homeY = 0.45;
  a.w = [...w] as CognitionVector;
  a.tongue = tongue;
  a.territoryId = t.id;
  a.wealth = 20;
  a.age = a.maxAge * 0.5;
  t.memberIds.push(a.id);
  state.agents.push(a);
  return a;
}

function nextDay(state: SimulationWorldState): void {
  state.tick += FOOD_DAY_TICKS;
  state.tick -= state.tick % FOOD_DAY_TICKS;
  state.tick += 17;
  processLedgers(state);
}

function scenario(seed: number): { text: string; key: string } {
  const state = createInitialWorldState(seed);
  state.agents = [];
  state.territories = [];
  const rng = new SeededRandom(seed);
  const st = state.commerce.ledger.stats;
  const A = territory(state, 1, 0.3);
  const B = territory(state, 2, 0.6);
  // 財力第一の A の商人と、能力第一の B の地元の人（能力第一は財力第一から離れる＝地元が受け付けない側）。継承第一の地元は財力第一に寄る
  const merchant = person(state, rng, A, WEALTH);
  const hostile = person(state, rng, B, ABILITY);
  const friendly = person(state, rng, B, HEIR);
  const neighbor = person(state, rng, A, ABILITY);

  // 記録の種類
  recordTrade(state, merchant, friendly, 'ok', 'food', 2);
  recordTrade(state, merchant, friendly, 'competition', 'food', 0, 'price');
  recordTrade(state, merchant, friendly, 'comm', 'food', 0);
  const e0 = merchant.ledger.find((e) => e.key === B.id)!;
  assert(!!e0 && e0.ok === 1 && e0.lost === 1 && e0.commFail === 1, '取引記録が相手の領域ごとに成否と理由を分けて覚えません');

  // 締め出し：商人が B へ出向いて買う（地元は B の人）。受け付けない地元からは何度かに1度締め出され、受け付ける地元からは締め出されない
  merchant.x = B.x + 0.001;
  let blockedHostile = 0;
  let blockedFriendly = 0;
  let blockedSame = 0;
  for (let k = 0; k < 60; k++) {
    state.tick++;
    if (crossDealBlocked(state, merchant, hostile, 'food')) blockedHostile++;
    if (crossDealBlocked(state, merchant, friendly, 'food')) blockedFriendly++;
    if (crossDealBlocked(state, merchant, neighbor, 'food')) blockedSame++;
  }
  assert(blockedHostile > 0 && blockedFriendly === 0 && blockedSame === 0, `締め出しが敵意のある地元だけから起きる、になっていません（${blockedHostile}/${blockedFriendly}/${blockedSame}）`);
  const preRate = blockedHostile / 60;

  // ふつうの競争の負けだけでは交渉しない
  const loser = person(state, rng, A, ABILITY);
  for (let k = 0; k < 10; k++) recordTrade(state, loser, friendly, 'ok', 'food', 1);
  for (let k = 0; k < 30; k++) recordTrade(state, loser, friendly, 'competition', 'food', 0, 'price');
  const neg0 = st.negotiations;
  // 戦のさなかは退けられる
  state.relations.push({ a: 't1', b: 't2', value: -0.5, status: 'war', since: 0, raids: 0, traded: 0 });
  for (let k = 0; k < 6; k++) recordTrade(state, merchant, friendly, 'ok', 'food', 1);
  nextDay(state);
  assert(st.rejected.war === 1 && !pactBetween(state, A.id, B.id), '戦のさなかの交渉が退けられません');
  const loserTriggered = st.negotiations - neg0 > 1;
  assert(!loserTriggered, '競争の負けだけで交渉が起きています');
  // 戦が終わる。言葉の通じない相手とは物別れ、両方の言葉がわかる人がいれば取り持つ
  state.relations[0].status = 'neutral';
  state.relations[0].value = 0;
  for (const id of B.memberIds) state.agents.find((x) => x.id === id)!.tongue = 4 as LangId;
  // 相手側の利益：B の住人も A から妨害を受けている（損失回避）
  recordObstruction(state, hostile, neighbor, 'exclude', 'food', 1);
  recordObstruction(state, friendly, neighbor, 'exclude', 'food', 1);
  for (let k = 0; k < 10; k++) recordTrade(state, friendly, merchant, 'ok', 'food', 1);
  recordObstruction(state, merchant, hostile, 'exclude', 'food', 1);
  state.tick += 10 * FOOD_DAY_TICKS;
  nextDay(state);
  assert(st.rejected.language >= 1 && !pactBetween(state, A.id, B.id), '言葉の通じない交渉が物別れになりません');
  const bridge = person(state, rng, A, HEIR);
  bridge.x = merchant.x;
  bridge.y = merchant.y;
  bridge.langSkill[4] = 1;
  recordObstruction(state, merchant, hostile, 'exclude', 'food', 1);
  state.tick += 10 * FOOD_DAY_TICKS;
  nextDay(state);
  const pact = pactBetween(state, A.id, B.id);
  assert(!!pact && st.accepted === 1 && st.mediatedNegotiations === 1 && bridge.mediations === 1, '妨害の繰り返しから交渉が成り、取り持ちのもとで協定になりません');
  assert((state.relations[0].status as string) === 'trade', '統治の関係が交易の協定になりません');

  // 協定のあとは締め出しが下がる
  // （協定が生きている間で数える。協定破りが重なれば破棄される）
  let blockedAfter = 0;
  let triesAfter = 0;
  const v0 = st.violations;
  while (pact!.broken === null && triesAfter < 120) {
    state.tick++;
    triesAfter++;
    if (crossDealBlocked(state, merchant, hostile, 'food')) blockedAfter++;
  }
  const postRate = blockedAfter / triesAfter;
  assert(postRate < preRate, `協定のあとも締め出しが下がりません（${preRate}→${postRate}）`);
  // それでも妨害が重なれば協定破りとして破棄される（1度では破棄しない）
  recordObstruction(state, merchant, hostile, 'refuse', 'food', 0.5);
  assert(pact!.broken === null || st.violations - v0 >= 3, '協定破り1度で協定が破棄されました');
  for (let k = 0; k < 8 && pact!.broken === null; k++) recordObstruction(state, merchant, hostile, 'refuse', 'food', 0.5);
  assert(pact!.broken !== null && st.pactsBroken === 1 && st.violations - v0 >= 3 && (state.relations[0].status as string) === 'neutral', '協定破りが重なっても破棄されません');

  // 台帳の継承：同じ言葉の子はまるごと、言葉の違う子は理解の分だけ受け継ぐ
  const childSame = person(state, rng, A, ABILITY);
  const childFar = person(state, rng, A, ABILITY, 3 as LangId);
  inheritLedger(state, merchant, [childSame]);
  inheritLedger(state, merchant, [childFar]);
  const okSame = childSame.ledger.find((e) => e.key === B.id)?.ok ?? 0;
  const okFar = childFar.ledger.find((e) => e.key === B.id)?.ok ?? 0;
  assert(okSame > okFar && okSame > 0 && st.inherited === 2, '台帳が言葉の理解に応じて子へ受け継がれません');
  return {
    text: `締め出し 敵意のある地元 ${blockedHostile}/60・受け付ける地元 ${blockedFriendly}・同じ領域 ${blockedSame}、戦で退け ${st.rejected.war}・言葉で物別れ ${st.rejected.language}・取り持たれて協定 ${st.accepted}、協定の前後の締め出し ${(100 * preRate).toFixed(0)}%→${(100 * postRate).toFixed(0)}%（${triesAfter}回）、協定破り ${st.violations - v0}で破棄、台帳の継承 同じ言葉 ${okSame}・違う言葉 ${okFar}`,
    key: `${blockedHostile}|${blockedAfter}|${st.records}|${okSame}|${okFar}|${pact!.id}`,
  };
}

export function runLedgerVerification(): void {
  const a = scenario(7);
  const b = scenario(7);
  assert(a.key === b.key, '同じ場面で取引記録と協定が食い違います（決定性）');
  console.log(`[OK] 取引記録と経済不戦協定：${a.text}。決定性 OK`);
}
