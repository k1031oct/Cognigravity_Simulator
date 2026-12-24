/**
 * 漁師・猟師の野生の食料の採取（IndustrySupplyChainEngine.huntWildForFisher。deliverWorkerFood が一巡した時に呼ぶ）の構造確認。
 * 実走ではなく、状態を強制して huntWildForFisher を直接1回ずつ呼ぶ（第1段階の追加修正）。周期・atWorkNow の側は変えていないので通していない。
 * 使い方: npx tsx scripts/emergence/fishWildStructureCheck.ts
 * 人間の本人を1人（人間が世界にいなければ山の民1人の species を一時的に human にする。実走の人間ではない）、y を位置別に置き、
 * 手の届く帯域が rawFood の帯の一部だけの位置／量0／ふつうに獲れる位置で、帯域別の生態系の変化・a.larder の生食料・手元の素材（パーツ）・personalTaken の変化を見る。
 * 測定のための全体状態は判断へ戻さない。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { reachableBands } from '../../src/engine/Harvesting';
import { huntWildForFisher } from '../../src/engine/IndustrySupplyChainEngine';
import { getSpeciesDefinition, harvestWildFood, rawFoodTotal } from '../../src/models/EcosystemGrid';
import { bandAt } from '../../src/models/Geography';
import { meterOf } from '../../src/engine/EmergenceMeter';
import type { BandId } from '../../src/data/biomes';
import { runBeats } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const out: string[] = [`人口 人間${state.agents.filter((x) => x.species === 'human').length}／山の民${state.agents.filter((x) => x.species === 'highlander').length}／海の民${state.agents.filter((x) => x.species === 'abyssal').length}（Tick5）`];
const defs = state.ecosystem.species.map((sp) => ({ sp, d: getSpeciesDefinition(sp.speciesId) })).filter(({ d }) => d.product === 'rawFood');
const rawBands = [...new Set(defs.map(({ d }) => d.band))].sort();
out.push(`rawFood の種の帯 [${rawBands}]`);
let a = state.agents.find((x) => x.species === 'human');
let forced: 'highlander' | null = null;
if (!a) {
  a = state.agents.find((x) => x.species === 'highlander');
  if (a) { forced = 'highlander'; a.species = 'human'; out.push('実走の人間は0人。山の民1人の species を一時的に human にして強制（実走の人間ではない）'); }
}
if (!a) throw new Error('該当者なし（未検証）');
const who = a;
const bandBiomass = (): Record<number, number> => {
  const o: Record<number, number> = {};
  for (const { sp, d } of defs) o[d.band] = (o[d.band] ?? 0) + sp.patches.reduce((v, p) => v + p, 0);
  return o;
};
const takenOf = (): number => defs.reduce((t, { sp }) => t + (state.harvest.stats.personalTaken[sp.speciesId] ?? 0), 0);
const pouchTotal = (): number => Object.values(who.pouch).reduce((s, v) => s + (v ?? 0), 0);
const ys = Array.from({ length: 101 }, (_, i) => i / 100);
const reachAt = (y: number): BandId[] => { who.y = y; return reachableBands(who); };
const partY = ys.find((y) => reachAt(y).length < rawBands.length && reachAt(y).some((b) => rawBands.includes(b)));
const noneY = ys.find((y) => !reachAt(y).some((b) => rawBands.includes(b)));
out.push(`届く帯域が rawFood の帯の一部だけになる位置: ${partY === undefined ? 'なし' : `y=${partY} 帯${bandAt(0.5, partY)} 届く[${reachAt(partY)}]`}／rawFood の帯が1つも届かない位置: ${noneY === undefined ? 'なし（構造上どの位置でも rawFood の帯が1つ以上届く）' : `y=${noneY}`}`);
const savedLarder = JSON.parse(JSON.stringify(who.larder.food));
for (const [label, y, zero] of [
  ['届く帯域＝rawFood の帯の一部（届かない帯にも種あり）', partY ?? 0.5, false],
  ['届く帯域の rawFood を0にする（量0）', partY ?? 0.5, true],
  ['rawFood の帯が1つも届かない位置', noneY, false],
] as const) {
  if (y === undefined) { out.push(`${label}: そのyが見つからない`); continue; }
  const r = reachAt(y);
  who.energy = 100;
  const saved = defs.map(({ sp }) => sp.patches.slice());
  if (zero) for (const { sp, d } of defs) if (r.includes(d.band)) sp.patches.fill(0);
  const b0 = bandBiomass(), l0 = rawFoodTotal(who.larder), p0 = pouchTotal(), t0 = takenOf(), e0 = who.energy;
  huntWildForFisher(state, who, 1.0);
  const b1 = bandBiomass();
  const d = rawBands.map((k) => `帯${k}:${((b1[k] ?? 0) - (b0[k] ?? 0)).toFixed(4)}`).join(' ');
  out.push(`${label}（y=${y.toFixed(2)} 帯${bandAt(0.5, y)} 届く[${r}]）: 帯域別の生態系変化 ${d} 蓄え(生食料)変化${(rawFoodTotal(who.larder) - l0).toFixed(4)} パーツ変化${(pouchTotal() - p0).toFixed(4)} personalTaken変化${(takenOf() - t0).toFixed(4)} 体力変化${who.energy - e0}`);
  defs.forEach(({ sp }, i) => sp.patches.splice(0, sp.patches.length, ...saved[i]));
}
who.larder.food = savedLarder;
if (forced) who.species = forced;
console.log(out.join('\n'));
const out2: string[] = [];
const c = meterOf(state).causal as Record<string, number>;
// 手の届く帯域に rawFood の種がない場合の経路（位置では作れないので、bands を空にして harvestWildFood を直接呼ぶ）
{
  const b0 = bandBiomass(), l0 = rawFoodTotal(who.larder);
  const got = harvestWildFood(state.ecosystem, who.larder, 1.0, undefined, []);
  const b1 = bandBiomass();
  out2.push(`bands=[]（rawFood の帯が1つも届かない場合の呼び出し）: 戻り値${got} 生態系変化 ${rawBands.map((k) => ((b1[k] ?? 0) - (b0[k] ?? 0)).toFixed(4)).join('/')} 蓄え変化${(rawFoodTotal(who.larder) - l0).toFixed(4)}`);
}
console.log(out2.join('\n'));
console.log('causal fishWild:', JSON.stringify(Object.fromEntries(Object.entries(c).filter(([k]) => k.startsWith('fishWild:')))));
