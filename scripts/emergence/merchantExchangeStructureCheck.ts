/**
 * 商人の交換の置き換え（2026-12-20 その5）の構造確認。**実走の事例ではない**（位置・蓄え・言い値の覚え・霧を強制する）。
 * 実際の MerchantExchange.merchantExchange を通し、ソースも検査する。
 * 使い方: npx tsx scripts/emergence/merchantExchangeStructureCheck.ts
 *  M. 世界側の決定（世界の全個体の走査・固定の値段・相手の蓄えの半分）なしに、商人の交換が本人の知覚・相手の申し出・本人の覚えだけで進む
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { merchantExchange } from '../../src/engine/MerchantExchange';
import { askPrice, sellable } from '../../src/engine/Trade';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { sightReach } from '../../src/engine/space/Sight';
import { infoDistance } from '../../src/data/informationChannels';
import { metersToNorm } from '../../src/data/worldScale';
import { FOOD_ITEMS } from '../../src/data/foodItems';
import { rawFoodTotal, preservedFoodTotal } from '../../src/models/EcosystemGrid';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { runBeats } from '../timescale/clock';

declare const process: { exitCode?: number };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const out: string[] = [];
let bad = 0;
const ok = (c: boolean): string => {
  if (!c) bad++;
  return c ? '成立' : '【不成立】';
};
const near = (x: number, y: number): boolean => Math.abs(x - y) < 1e-9;
const src = (f: string): string => readFileSync(f, 'utf8').replace(/\/\*\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

const all = [...state.agents].sort((p, q) => p.id - q.id);
const M = all.find((a) => a.species === 'human') ?? all[0];
const natives = all.filter((a) => a.species !== 'human' && a !== M).slice(0, 3);
if (natives.length < 3) throw new Error('非人間の個体が足りない（未検証）');
const [N1, N2, FAR] = natives;
if (M.species !== 'human') out.push(`（注）tick 5 に人間がいないので、商人の役は #${M.id}（${M.species}）を使う。種族は書き換えていない`);
M.job = 'merchant';
// 強制した状態：空間の区切りを外し（nearbyAgents は state.agents を返す）、世界にはこの4人だけを置く
state.agentGrid = null;
state.agents = [M, N1, N2, FAR];
state.space.running = false;
const deed = infoDistance(state.scale, 'deedSee');
const m = metersToNorm(state.scale, 1);
const ORIGIN = { x: 0.5, y: 0.5 };
const held = (a: WorldAgent): number => rawFoodTotal(a.larder) + preservedFoodTotal(a.larder);
const setFood = (a: WorldAgent, v: number): void => {
  for (const f of FOOD_ITEMS) a.larder.food[f.id] = 0;
  a.larder.food[FOOD_ITEMS[1].id] = v;
};
const place = (a: WorldAgent, dxM: number): void => {
  a.x = ORIGIN.x + dxM * m;
  a.y = ORIGIN.y;
};
const reset = (): void => {
  for (const a of [M, N1, N2, FAR]) {
    a.spatial.mist = 0;
    a.spatial.trapped = null;
    a.familyNeed = 0;
    a.setAside = 0;
    a.ledger = [];
    a.lastSoldTick = 0;
    a.priceSeen.food = 1;
  }
  place(M, 0);
  place(N1, 40);
  place(N2, 60);
  place(FAR, 50000);
  setFood(M, 0);
  setFood(N1, 0);
  setFood(N2, 0);
  setFood(FAR, 50);
  M.wealth = 10;
  N1.wealth = 0;
  N2.wealth = 0;
  M.satiety = 70;
};
const CARRY = 0.65;

// M1：ソース
{
  const me = src('src/engine/MerchantExchange.ts');
  const ind = src('src/engine/IndustrySupplyChainEngine.ts');
  const body = ind.slice(ind.indexOf('function deliverWorkerFood'), ind.indexOf('function preserveFoodPerTick'));
  const mcase = body.slice(body.indexOf("case 'merchant'"), body.indexOf('break;', body.indexOf("case 'merchant'")));
  const c =
    !/state\.agents/.test(me) &&
    !/state\.agents\.some/.test(body) &&
    !/\b0\.5\b/.test(me.replace(/MIN_FOOD_OFFER = 0\.05/, '')) &&
    !/held\s*\*\s*0\.5/.test(body) &&
    /merchantExchange\(state, a, MERCHANT_FOOD_PER_DAY \* days\)/.test(mcase) &&
    !/larder/.test(mcase) &&
    /perceivesPerson\(state, a, o\)/.test(me) &&
    /sellable\(o, 'food'\)/.test(me) &&
    /askPrice\(o, 'food', stock\)/.test(me) &&
    /settlePrice\(state, a, o, 'food', bidPrice\(a, 'food'/.test(me) &&
    /noteSeenFoodDeal\(/.test(me);
  out.push(`M1. ソース：deliverWorkerFood の商人の分岐は merchantExchange を呼ぶだけで、世界の全個体の走査（state.agents.some）・固定の値段 0.5・相手の蓄えの半分を持たない。merchantExchange は state.agents を読まず、相手は perceivesPerson、量と言い値は相手の sellable / askPrice、値は本人の bidPrice と settlePrice、記録は noteSeenFoodDeal ${ok(c)}`);
}

// M2：知覚している相手がいない（非人間は世界の遠くにだけいる）
{
  reset();
  const w0 = M.wealth;
  const f0 = held(FAR);
  place(N1, 50000);
  place(N2, 50000);
  merchantExchange(state, M, CARRY);
  out.push(`M2. 非人間は 50km 先にだけいる（食料 ${f0}）：交換しない（塩貨 ${w0}→${M.wealth}、遠くの相手の食料 ${f0}→${held(FAR)}、商人の食料 ${held(M)}） ${ok(M.wealth === w0 && held(FAR) === f0 && held(M) === 0)}`);
}

// M3：見える距離（deedSee）の内だが、霧で知覚していない相手（基準ではこの相手から蓄えの半分を固定の値段で移していた）
{
  reset();
  setFood(N1, 20);
  place(N2, 50000);
  M.spatial.mist = 1;
  const reachMist = sightReach(state, M, 'person', ORIGIN.x, ORIGIN.y);
  const dM = Math.min(deed, reachMist + 5 * m) / m;
  if (reachMist < deed - 1e-9) {
    place(N1, dM);
    const w0 = M.wealth;
    const seen = perceivesPerson(state, M, N1);
    merchantExchange(state, M, CARRY);
    out.push(`M3. 霧を強制（商人の mist=1）：知覚できる距離 ${(reachMist / m).toFixed(1)}m、相手は ${dM.toFixed(1)}m（deedSee ${(deed / m).toFixed(0)}m の内）。知覚 ${seen ? 'する' : 'しない'}。交換しない（塩貨 ${w0}→${M.wealth}、相手の食料 20→${held(N1)}） ${ok(!seen && M.wealth === w0 && held(N1) === 20)}`);
  } else {
    out.push(`M3. 霧を強制しても知覚できる距離 ${(reachMist / m).toFixed(1)}m が deedSee ${(deed / m).toFixed(0)}m 以上で、見える距離の内で知覚していない状態を作れなかった（未検証）`);
  }
}

// M4：知覚した相手は食料を持つが、自分の分を残すと売りに出す余りがない（基準では蓄えの半分を移していた）
{
  reset();
  place(N2, 50000);
  setFood(N1, 0.04);
  const w0 = M.wealth;
  merchantExchange(state, M, CARRY);
  out.push(`M4. 知覚した相手の食料 0.04（相手が売りに出す量 ${sellable(N1, 'food').toFixed(3)}）：交換しない（塩貨 ${w0}→${M.wealth}、相手の食料 0.04→${held(N1).toFixed(3)}） ${ok(M.wealth === w0 && near(held(N1), 0.04))}`);
}

// M5：知覚した相手が余りを持ち、本人の付け値が言い値に届く → 相手の言い値で、持ち帰れる量だけ。双方の覚えと記録が残る
{
  reset();
  place(N2, 50000);
  setFood(N1, 20);
  N1.priceSeen.food = 0.9;
  M.priceSeen.food = 2;
  state.tick += 1;
  const stock = sellable(N1, 'food');
  const ask = askPrice(N1, 'food', stock);
  const w0 = M.wealth;
  merchantExchange(state, M, CARRY);
  const moved = held(M);
  const paid = w0 - M.wealth;
  const rec = M.ledger.some((e) => e.ok > 0) && N1.ledger.some((e) => e.ok > 0);
  out.push(
    `M5. 相手の言い値 ${ask.toFixed(4)}（相手の覚え 0.9 と手持ちから）、本人の付け値 ${(2 * 0.8).toFixed(2)}：持ち帰った ${moved.toFixed(4)}（持ち帰れる量 ${CARRY}）、払った ${paid.toFixed(4)}（量×言い値 ${(moved * ask).toFixed(4)}、固定の 0.5 なら ${(moved * 0.5).toFixed(4)}）、相手の売った tick ${N1.lastSoldTick === state.tick ? '今' : N1.lastSoldTick}、双方の取引の覚え ${rec ? 'あり' : 'なし'}、本人の言い値の覚え 2→${M.priceSeen.food.toFixed(4)} ${ok(near(moved, CARRY) && near(paid, moved * ask) && N1.lastSoldTick === state.tick && rec && M.priceSeen.food < 2)}`
  );
}

// M6：付け値が言い値に遠い → 成らない（食料も塩貨も動かず、双方の覚えが寄る）
{
  reset();
  place(N2, 50000);
  setFood(N1, 20);
  N1.priceSeen.food = 3;
  M.priceSeen.food = 0.5;
  const w0 = M.wealth;
  merchantExchange(state, M, CARRY);
  out.push(`M6. 相手の覚え 3、本人の覚え 0.5：交換しない（塩貨 ${w0}→${M.wealth}、相手の食料 20→${held(N1)}）、本人の覚え 0.5→${M.priceSeen.food.toFixed(4)}（上がる）、相手の覚え 3→${N1.priceSeen.food.toFixed(4)}（下がる） ${ok(M.wealth === w0 && held(N1) === 20 && M.priceSeen.food > 0.5 && N1.priceSeen.food < 3)}`);
}

// M7：知覚した二人のうち、言い値の安い相手（距離の近さではない）
{
  reset();
  setFood(N1, 20);
  setFood(N2, 20);
  N1.priceSeen.food = 1.5;
  N2.priceSeen.food = 0.8;
  M.priceSeen.food = 3;
  merchantExchange(state, M, CARRY);
  out.push(`M7. 40m の相手（覚え 1.5）と 60m の相手（覚え 0.8）：60m の相手から買った（近い相手 20→${held(N1)}、遠い相手 20→${held(N2).toFixed(4)}） ${ok(held(N1) === 20 && held(N2) < 20)}`);
}

// M8：手持ちの塩貨で払える分だけ
{
  reset();
  place(N2, 50000);
  setFood(N1, 20);
  N1.priceSeen.food = 1;
  M.priceSeen.food = 3;
  M.wealth = 0.1;
  const ask = askPrice(N1, 'food', sellable(N1, 'food'));
  merchantExchange(state, M, CARRY);
  out.push(`M8. 手持ち 0.1 塩貨、言い値 ${ask.toFixed(4)}：持ち帰った ${held(M).toFixed(4)}（0.1÷言い値 ${(0.1 / ask).toFixed(4)}）、残りの塩貨 ${M.wealth.toFixed(6)} ${ok(near(held(M), 0.1 / ask) && M.wealth < 1e-9)}`);
}

// M9：世界の遠くの非人間の数・蓄えを変えても、結果は変わらない（世界の合算を読まない）
{
  const run = (farFood: number, farAt: number): [number, number] => {
    reset();
    place(N2, 50000);
    setFood(N1, 20);
    N1.priceSeen.food = 1;
    M.priceSeen.food = 3;
    setFood(FAR, farFood);
    place(FAR, farAt);
    merchantExchange(state, M, CARRY);
    return [held(M), M.wealth];
  };
  const a = run(50, 50000);
  const b = run(0, 80000);
  state.agents = [M, N1, N2];
  const c = run(0, 80000);
  state.agents = [M, N1, N2, FAR];
  out.push(`M9. 遠くの非人間の食料・位置を変え、世界から外しても：持ち帰った ${a[0].toFixed(4)}／${b[0].toFixed(4)}／${c[0].toFixed(4)}、残りの塩貨 ${a[1].toFixed(4)}／${b[1].toFixed(4)}／${c[1].toFixed(4)} ${ok(near(a[0], b[0]) && near(a[0], c[0]) && near(a[1], b[1]) && near(a[1], c[1]))}`);
}

// M10：閉じ込められた商人は交換しない
{
  reset();
  place(N2, 50000);
  setFood(N1, 20);
  M.spatial.trapped = { placeId: -1, x: M.x, y: M.y, since: state.tick, pinned: 0 } as typeof M.spatial.trapped;
  const w0 = M.wealth;
  merchantExchange(state, M, CARRY);
  out.push(`M10. 閉じ込められた商人：交換しない（塩貨 ${w0}→${M.wealth}、相手の食料 20→${held(N1)}） ${ok(M.wealth === w0 && held(N1) === 20)}`);
}

out.push(`不成立 ${bad}`);
console.log(out.join('\n'));
if (bad > 0) process.exitCode = 1;
