/**
 * 人間の家族の蓄え（PopulationCarryingCapacity.processFoodConsumptionAndRegime の kin）を、持ち主の家族が本人から AT_VENUE_M（60m）以内にいる時だけ
 * 食べられるようにしたことの構造確認。実走ではなく、状態を強制して直接呼ぶ（第1段階の追加修正）。
 * 使い方: npx tsx scripts/emergence/kinAtHumanStructureCheck.ts
 * **実走の人間ではない**：シード1000の実走は人間0人なので、Tick5 の状態の山の民から4人を借り、種族を一時的に 'human' にして本人 a・伴侶・母・父として
 * 関係・位置・蓄え・食料値を強制し、state.agents を一時的に4人にして processFoodConsumptionAndRegime を1回呼ぶ。終わりに全て戻す。
 * 「家族の蓄えの効果」（家族の larder・食料源泉 kin・cs.foodFromParent・家族の仕事の一巡りの given・扶養の測定）と、その後段の
 * 「買う・交換・施しの効果」（食料源泉 bought・charity・cs.carry.childBought・cs.foodCharity・本人の塩貨）を分けて出す。
 * 確認：在場する家族からは既存の順（伴侶・母・父）で従来どおり食べられる／59m は在場・61m・300m は家族の蓄えの効果が何も動かない／
 * 不在の家族が先・在場する家族が後なら在場する家族から食べられる／自分の蓄えが従来どおり。測定のための全体状態は判断へ戻さない。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { processFoodConsumptionAndRegime } from '../../src/engine/PopulationCarryingCapacity';
import { meterOf } from '../../src/engine/EmergenceMeter';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { runBeats } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const sizeM = state.scale.sizeM;
const cs = state.commerce;
const allAgents = state.agents;
const causal = (k: string): number => Number((meterOf(state).causal as Record<string, number>)[k] ?? 0);
const food = (a: WorldAgent): number => Object.values(a.larder.food).reduce((t, v) => t + v, 0);
const src = (k: string): number => Number((state.foodSources.human as Record<string, number>)[k] ?? 0);
const given = (a: WorldAgent): number => a.workLots.reduce((t, l) => t + l.given, 0);
const out: string[] = [];
const pool = allAgents.filter((x) => x.species === 'highlander');
if (pool.length < 4) throw new Error(`山の民が4人未満（${pool.length}人。未検証）`);
const [a, k1, k2, k3] = pool;
const all = [a, k1, k2, k3];
const save = all.map((x) => ({ x, sp: x.species, p: x.partnerId, mo: x.motherId, fa: x.fatherId, px: x.x, py: x.y, sat: x.satiety, w: x.wealth, food: { ...x.larder.food }, age: x.age, lots: x.workLots }));
const K = 'kinAtH:';
const scenario = (label: string, offs: [number, number, number], o: { own?: number; kinFood?: number } = {}) => {
  for (const x of all) { x.species = 'human'; for (const key of Object.keys(x.larder.food)) (x.larder.food as any)[key] = 0; }
  a.partnerId = k1.id; a.motherId = k2.id; a.fatherId = k3.id;
  for (const k of [k1, k2, k3]) { k.partnerId = null; k.motherId = -1; k.fatherId = -1; k.satiety = 100; k.wealth = 0; k.age = Math.max(k.age, 30); }
  a.wealth = 0; a.satiety = 20; a.age = Math.max(a.age, 30);
  a.larder.food.greens = o.own ?? 0;
  // 家族の仕事の一巡りの given を確かめるため、家族ごとに食料の結末待ちの品（left 5）を持たせる（終わりに戻す）
  for (const k of [k1, k2, k3]) k.workLots = [{ job: 'fisher_hunter', route: 'structure', kind: 'food', start: 0, done: 0, worked: 0, made: 5, left: 5, coin: 0, sold: 0, traded: 0, self: 0, given: 0, lost: 0 }] as any;
  [k1, k2, k3].forEach((k, i) => { k.larder.food.fish = o.kinFood ?? 1; k.x = a.x + offs[i] / sizeM; k.y = a.y; });
  state.agents = all as any;
  const kin0 = [k1, k2, k3].map(food), own0 = food(a), sat0 = a.satiety;
  const kinSrc0 = src('kin'), ffp0 = cs.foodFromParent, giv0 = [k1, k2, k3].map(given), care0 = causal('self:家族への扶養（手元の食料を分けた）');
  const later0 = [src('bought'), src('charity'), cs.carry.childBought, cs.foodCharity, a.wealth];
  const names = ['不足があって家族の判定に届いた延べ', '不在の家族を見送って残りの家族へ進んだ延べ', '不在の家族の見送りの後、在場する家族から食べられた延べ', '不在なのに家族の蓄え・食料源泉・foodFromParent・given・扶養の測定が動いた'].map((n) => K + n);
  const m0 = names.map(causal);
  processFoodConsumptionAndRegime(state);
  const m1 = names.map(causal);
  const d = (v: number) => +v.toFixed(3);
  const dKin = [k1, k2, k3].map((q, i) => d(kin0[i] - food(q)));
  out.push(
    `${label}（家族の位置[m]=伴侶${offs[0]}・母${offs[1]}・父${offs[2]}）:\n` +
    `  本人の食料値+${(a.satiety - sat0).toFixed(2)} 自分の蓄え-${d(own0 - food(a))}\n` +
    `  家族の蓄えの効果: 家族の蓄えの減り=伴侶${dKin[0]}/母${dKin[1]}/父${dKin[2]} 食料源泉kin+${d(src('kin') - kinSrc0)} foodFromParent+${d(cs.foodFromParent - ffp0)} given=伴侶${d(given(k1) - giv0[0])}/母${d(given(k2) - giv0[1])}/父${d(given(k3) - giv0[2])} 扶養の測定+${d(causal('self:家族への扶養（手元の食料を分けた）') - care0)} ／ 判定+${m1[0] - m0[0]} 見送り+${m1[1] - m0[1]} 見送り後に食べた+${m1[2] - m0[2]} 不在なのに動いた+${m1[3] - m0[3]}\n` +
    `  後段（買う・交換・施し。施しは近くの余らせている人（ここでは家族）から取るので、不在でもここで家族の蓄えと given が動くことがある。施しの条件は変えていない）の効果: bought+${d(src('bought') - later0[0])} charity+${d(src('charity') - later0[1])} carry.childBought+${d(cs.carry.childBought - later0[2])} foodCharity+${d(cs.foodCharity - later0[3])} 本人の塩貨${d(a.wealth - later0[4])}`
  );
  state.agents = allAgents;
};
scenario('全員在場（従来どおり。伴侶から先）', [0, 0, 0]);
scenario('59m（在場）', [59, 59, 59]);
scenario('61m（不在）', [61, 61, 61]);
scenario('300m（不在）', [300, 300, 300]);
scenario('伴侶が不在・母が在場', [61, 0, 0]);
scenario('伴侶・母が不在・父が在場', [61, 300, 0]);
scenario('伴侶と母が在場・父が不在（伴侶から足りる）', [0, 0, 300]);
scenario('伴侶が不在・母が在場で母の蓄えが足りない（父も在場で続く）', [61, 0, 0], { kinFood: 0.01 });
scenario('自分の蓄えで足りる・家族は不在（従来どおり自分だけ）', [61, 61, 61], { own: 1 });
scenario('自分の蓄えが一部・家族は不在', [300, 300, 300], { own: 0.01 });
save.forEach((v) => { v.x.species = v.sp; v.x.partnerId = v.p; v.x.motherId = v.mo; v.x.fatherId = v.fa; v.x.x = v.px; v.x.y = v.py; v.x.satiety = v.sat; v.x.wealth = v.w; v.x.age = v.age; v.x.workLots = v.lots; Object.assign(v.x.larder.food, v.food); });
state.agents = allAgents;
console.log(out.join('\n'));
