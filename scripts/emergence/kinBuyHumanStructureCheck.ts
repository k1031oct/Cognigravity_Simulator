/**
 * 親が子の分を買って食べさせる経路（PopulationCarryingCapacity.processFoodConsumptionAndRegime の、子どもの「親が自分の懐で子の分を買う」）を、
 * 親が子から AT_VENUE_M（60m）以内にいる時だけにしたことの構造確認。実走ではなく、状態を強制して直接呼ぶ（第1段階の追加修正）。
 * 使い方: npx tsx scripts/emergence/kinBuyHumanStructureCheck.ts
 * **実走の人間ではない**：シード1000の実走は人間0人なので、Tick5 の状態の山の民4人を借り、種族を一時的に 'human' にして
 * 子 a（年齢1）・母・父（成人・塩貨10）・売り手（成人・食料 fish 20）として関係・位置・蓄え・食料値を強制し、state.agents を一時的に4人にして
 * processFoodConsumptionAndRegime を1回呼ぶ。終わりに全て戻す。売り手は子の位置に置く（TRADE_REACH_M=2000m の内）。
 * 「親が買う効果」（親の塩貨・食料源泉 bought・cs.carry.childBought・扶養の測定（親が買って食べさせた））と、
 * その後段の「子の施しの効果」（食料源泉 charity・cs.foodCharity）を分けて出す。測定のための全体状態は判断へ戻さない。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { processFoodConsumptionAndRegime } from '../../src/engine/PopulationCarryingCapacity';
import { meterOf } from '../../src/engine/EmergenceMeter';
import { runBeats } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const sizeM = state.scale.sizeM;
const cs = state.commerce;
const allAgents = state.agents;
const causal = (k: string): number => Number((meterOf(state).causal as Record<string, number>)[k] ?? 0);
const food = (a: { larder: { food: Record<string, number> } }): number => Object.values(a.larder.food).reduce((t, v) => t + v, 0);
const src = (k: string): number => Number((state.foodSources.human as Record<string, number>)[k] ?? 0);
const out: string[] = [];
const pool = allAgents.filter((x) => x.species === 'highlander');
if (pool.length < 4) throw new Error(`山の民が4人未満（${pool.length}人。未検証）`);
const [a, mo, fa, sl] = pool;
const all = [a, mo, fa, sl];
const save = all.map((x) => ({ x, sp: x.species, p: x.partnerId, mo: x.motherId, fa: x.fatherId, px: x.x, py: x.y, sat: x.satiety, w: x.wealth, food: { ...x.larder.food }, age: x.age }));
const K = 'kinBuyH:';
const scenario = (label: string, offs: [number, number], o: { moWealth?: number } = {}) => {
  for (const x of all) { x.species = 'human'; for (const key of Object.keys(x.larder.food)) (x.larder.food as any)[key] = 0; x.partnerId = null; }
  a.motherId = mo.id; a.fatherId = fa.id; a.age = 1; a.satiety = 20; a.wealth = 0;
  for (const k of [mo, fa, sl]) { k.motherId = -1; k.fatherId = -1; k.satiety = 100; k.age = Math.max(k.age, k.maxAge * 0.3); }
  mo.wealth = o.moWealth ?? 10; fa.wealth = 10; sl.wealth = 0;
  sl.larder.food.fish = 20;
  mo.x = a.x + offs[0] / sizeM; mo.y = a.y; fa.x = a.x + offs[1] / sizeM; fa.y = a.y; sl.x = a.x; sl.y = a.y;
  state.agents = all as any;
  const sat0 = a.satiety, w0 = [mo.wealth, fa.wealth], slF0 = food(sl);
  const bought0 = src('bought'), chg0 = src('charity'), cb0 = cs.carry.childBought, fc0 = cs.foodCharity, care0 = causal('self:家族への扶養（親が買って食べさせた）');
  const names = ['不足があって親の判定に届いた延べ', '不在の親を見送って残りの親へ進んだ延べ', '不在の親の見送りの後、在場する親から買えた延べ', '不在なのに親の塩貨・食料源泉 bought・childBought・扶養の測定が動いた'].map((n) => K + n);
  const m0 = names.map(causal);
  processFoodConsumptionAndRegime(state);
  const m1 = names.map(causal);
  const d = (v: number) => +v.toFixed(3);
  out.push(
    `${label}（親の位置[m]=母${offs[0]}・父${offs[1]}。売り手は子の位置）:\n` +
    `  子の食料値+${(a.satiety - sat0).toFixed(2)} 売り手の蓄えの減り（親が買った分と施しの合計）${d(slF0 - food(sl))}\n` +
    `  親が買う効果: 親の塩貨の減り=母${d(w0[0] - mo.wealth)}/父${d(w0[1] - fa.wealth)} 食料源泉bought+${d(src('bought') - bought0)} carry.childBought+${d(cs.carry.childBought - cb0)} 扶養の測定+${d(causal('self:家族への扶養（親が買って食べさせた）') - care0)} ／ 判定+${m1[0] - m0[0]} 見送り+${m1[1] - m0[1]} 見送り後に買えた+${m1[2] - m0[2]} 不在なのに動いた+${m1[3] - m0[3]}\n` +
    `  後段（子の施し）の効果: 食料源泉charity+${d(src('charity') - chg0)} foodCharity+${d(cs.foodCharity - fc0)}`
  );
  state.agents = allAgents;
};
scenario('全員在場（従来どおり。母から先）', [0, 0]);
scenario('59m（在場）', [59, 59]);
scenario('61m（不在）', [61, 61]);
scenario('300m（不在）', [300, 300]);
scenario('母が不在・父が在場', [61, 0]);
scenario('母が在場・父が不在（母から買える）', [0, 300]);
scenario('母が不在で塩貨なし・父が在場（塩貨なしは従来どおり見ない）', [61, 0], { moWealth: 0 });
save.forEach((v) => { v.x.species = v.sp; v.x.partnerId = v.p; v.x.motherId = v.mo; v.x.fatherId = v.fa; v.x.x = v.px; v.x.y = v.py; v.x.satiety = v.sat; v.x.wealth = v.w; v.x.age = v.age; Object.assign(v.x.larder.food, v.food); });
state.agents = allAgents;
console.log(out.join('\n'));
