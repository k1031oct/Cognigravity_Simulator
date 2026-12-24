/**
 * 家族の蓄え（NativeMetabolism.feedFromSociety の kin）を、持ち主の家族が本人から AT_VENUE_M（60m）以内にいる時だけ食べられるようにしたことの構造確認。
 * 実走ではなく、状態を強制して直接呼ぶ（第1段階の追加修正）。
 * 使い方: npx tsx scripts/emergence/kinAtStructureCheck.ts
 * 同じ種族の社会的な個体4人を借り、本人 a・伴侶・母・父として関係・位置・蓄えを強制し、feedFromSociety を1回呼ぶ。終わりに戻す。
 * 確認：在場する家族からは既存の順（伴侶・母・父）で従来どおり食べられる／59m は在場・61m・300m は何も動かない／不在の家族が先・在場する家族が後なら在場する家族から食べられる／
 * 自分の蓄え（海の民の肉優先を含む）が従来どおり。人間は未検証（シード1000の人間は0人）。測定のための全体状態は判断へ戻さない。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { feedFromSociety } from '../../src/engine/NativeMetabolism';
import { isSocialBeing } from '../../src/models/SpeciesSociety';
import { meterOf } from '../../src/engine/EmergenceMeter';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { runBeats } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const sizeM = state.scale.sizeM;
const out: string[] = [];
const causal = (k: string): number => Number((meterOf(state).causal as Record<string, number>)[k] ?? 0);
const food = (a: WorldAgent): number => Object.values(a.larder.food).reduce((t, v) => t + v, 0);
const srcSum = (sp: string): number => Object.values((state.foodSources as any)[sp] as Record<string, number>).reduce((t, v) => t + v, 0);
const WANT = 0.2;
for (const species of ['highlander', 'abyssal'] as const) {
  const pool = state.agents.filter((x) => x.species === species && isSocialBeing(x));
  if (pool.length < 4) { out.push(`${species}: 社会的な個体が4人未満（${pool.length}人。未検証）`); continue; }
  const [a, k1, k2, k3] = pool;
  const all = [a, k1, k2, k3];
  const save = all.map((x) => ({ x, p: x.partnerId, mo: x.motherId, fa: x.fatherId, px: x.x, py: x.y, sat: x.satiety, w: x.wealth, food: { ...x.larder.food } }));
  const keys = ['伴侶', '母', '父'];
  const scenario = (label: string, offs: [number, number, number], o: { own?: number; ownMeat?: number; kinFood?: number } = {}) => {
    a.partnerId = k1.id; a.motherId = k2.id; a.fatherId = k3.id;
    for (const k of [k1, k2, k3]) { k.partnerId = null; k.motherId = -1; k.fatherId = -1; }
    a.wealth = 0; a.satiety = 20;
    for (const x of all) for (const key of Object.keys(x.larder.food)) (x.larder.food as any)[key] = 0;
    a.larder.food.greens = o.own ?? 0;
    a.larder.food.meat = o.ownMeat ?? 0;
    [k1, k2, k3].forEach((k, i) => { k.larder.food.fish = o.kinFood ?? 1; k.x = a.x + offs[i] / sizeM; k.y = a.y; });
    const kin0 = [k1, k2, k3].map(food), own0 = food(a), sat0 = a.satiety, src0 = srcSum(species), meat0 = a.larder.food.meat;
    const k = (n: string) => causal(n);
    const names = ['kinAt:不足があって家族の判定に届いた延べ（種族）:' + species, 'kinAt:不在の家族を見送って残りの家族へ進んだ延べ（種族）:' + species, 'kinAt:不在の家族の見送りの後、在場する家族から食べられた延べ（種族）:' + species, 'kinAt:不在なのに家族の蓄え・食料源泉が動いた'];
    const m0 = names.map(k);
    const byId = new Map(all.map((x) => [x.id, x]));
    const rest = feedFromSociety(state, a, WANT, byId);
    const m1 = names.map(k);
    const dKin = [k1, k2, k3].map((q, i) => +(kin0[i] - food(q)).toFixed(3));
    out.push(`${species}/${label}（家族の位置[m]=伴侶${offs[0]}・母${offs[1]}・父${offs[2]}）: 残りwant=${rest.toFixed(3)} 本人の食料値+${(a.satiety - sat0).toFixed(2)} 自分の蓄え-${(own0 - food(a)).toFixed(3)}(肉-${(meat0 - a.larder.food.meat).toFixed(3)}) 家族の蓄えの減り=伴侶${dKin[0]}/母${dKin[1]}/父${dKin[2]} 食料源泉+${(srcSum(species) - src0).toFixed(3)} ／ 判定+${m1[0] - m0[0]} 見送り+${m1[1] - m0[1]} 見送り後に食べた+${m1[2] - m0[2]} 不在なのに動いた+${m1[3] - m0[3]}`);
  };
  void keys;
  scenario('全員在場（従来どおり。伴侶から先）', [0, 0, 0]);
  scenario('59m（在場）', [59, 59, 59]);
  scenario('61m（不在）', [61, 61, 61]);
  scenario('300m（不在）', [300, 300, 300]);
  scenario('伴侶が不在・母が在場', [61, 0, 0]);
  scenario('伴侶・母が不在・父が在場', [61, 300, 0]);
  scenario('伴侶と母が在場・父が不在（伴侶から足りる）', [0, 0, 300]);
  scenario('伴侶が不在・母が在場（母の蓄えが足りない→父も在場で続く）', [61, 0, 0], { kinFood: 0.12 });
  scenario('自分の蓄えで足りる・家族は不在（従来どおり自分だけ）', [61, 61, 61], { own: 1 });
  scenario('自分の蓄えが一部・家族は不在（家族に届かない分は残る）', [300, 300, 300], { own: 0.05 });
  if (species === 'abyssal') scenario('海の民：自分の肉あり（肉優先）・家族は不在', [61, 61, 61], { ownMeat: 1, own: 1 });
  save.forEach((v) => { v.x.partnerId = v.p; v.x.motherId = v.mo; v.x.fatherId = v.fa; v.x.x = v.px; v.x.y = v.py; v.x.satiety = v.sat; v.x.wealth = v.w; Object.assign(v.x.larder.food, v.food); });
}
console.log(out.join('\n'));
