/**
 * 海のバイオマスを食べる経路（NativeMetabolism.eatSeaBiomass）の構造確認。実走ではなく、状態を強制して eatSeaBiomass を直接呼ぶ（第1段階の追加修正）。
 * 使い方: npx tsx scripts/emergence/seaEatStructureCheck.ts
 * 海の民1人（いなければ山の民1人の species を一時的に abyssal にする。実走の海の民ではない）を、y を位置別に置いて、
 * 帯5の境目だけ／帯6の境目だけ／帯5の中央／手の届く海の帯域がない位置／量0 の各場合で、帯域別の生態系の変化・食料値・seaEaten・パーツ・personalTaken の変化を見る。
 * 測定のための全体状態は判断へ戻さない。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { reachableBands } from '../../src/engine/Harvesting';
import { eatSeaBiomass, SEA_BANDS } from '../../src/engine/NativeMetabolism';
import { getSpeciesDefinition } from '../../src/models/EcosystemGrid';
import { bandAt, homelandAtLevel, homelandX } from '../../src/models/Geography';
import { meterOf } from '../../src/engine/EmergenceMeter';
import { runBeats } from '../timescale/clock';

/** 地形の段 level の所へ置く（以前の世界の y は地形の段だった。始まりの土地の中で、横の位置は中ほど） */
const atLevel = (a: { x: number; y: number }, level: number): void => { Object.assign(a, homelandAtLevel(homelandX(0.5), level)); };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const out: string[] = [`人口 人間${state.agents.filter((x) => x.species === 'human').length}／山の民${state.agents.filter((x) => x.species === 'highlander').length}／海の民${state.agents.filter((x) => x.species === 'abyssal').length}（Tick5）`];
const defs = state.ecosystem.species.map((sp) => ({ sp, d: getSpeciesDefinition(sp.speciesId) })).filter(({ d }) => d.product === 'rawFood' && SEA_BANDS.includes(d.band));
let a = state.agents.find((x) => x.species === 'abyssal');
let forced: 'highlander' | 'abyssal' | null = null;
if (!a) { a = state.agents.find((x) => x.species === 'highlander'); if (a) { forced = 'highlander'; a.species = 'abyssal'; out.push('実走の海の民は0人。山の民1人を一時的に abyssal にして強制'); } }
if (!a) throw new Error('該当者なし（未検証）');
const who = a;
const bandBiomass = (): Record<number, number> => {
  const o: Record<number, number> = {};
  for (const { sp, d } of defs) o[d.band] = (o[d.band] ?? 0) + sp.patches.reduce((v, p) => v + p, 0);
  return o;
};
const takenOf = (): number => defs.reduce((t, { sp }) => t + (state.harvest.stats.personalTaken[sp.speciesId] ?? 0), 0);
const pouchTotal = (): number => Object.values(who.pouch).reduce((s, v) => s + (v ?? 0), 0);
// 位置：帯5の浅い端（0.68〜）は届く[5]、帯5/6の境目（0.84±0.03）は[5,6]、帯6の深み（>0.87）は[6]、帯4の中（0.5〜0.64）は海の帯域なし
const cases: [string, number, boolean][] = [
  ['帯5の浅い端のみ届く（段0.70）', 0.7, false],
  ['帯5と帯6の境目で両方届く（段0.84）', 0.84, false],
  ['帯6の深みで帯6だけ届く（段0.95）', 0.95, false],
  ['workY=0.64（fisher_hunter）', 0.64, false],
  ['workY=0.66（aquaculturist）', 0.66, false],
  ['届く海の帯域がない（段0.5）', 0.5, false],
  ['帯5の浅い端のみ届く・届く帯域の海の幸を0にする（量0）', 0.7, true],
];
const bandsAll = [...new Set(defs.map(({ d }) => d.band))].sort();
for (const [label, y, zero] of cases) {
  atLevel(who, y); who.satiety = 20;
  const r = reachableBands(who);
  const saved = defs.map(({ sp }) => sp.patches.slice());
  if (zero) for (const { sp, d } of defs) if (r.includes(d.band)) sp.patches.fill(0);
  const b0 = bandBiomass(), s0 = who.satiety, sea0 = state.speciesTraits.seaEaten, p0 = pouchTotal(), t0 = takenOf();
  const got = eatSeaBiomass(state, who, 1.0, 'meal');
  const b1 = bandBiomass();
  out.push(`${label}（帯${bandAt(who.x, who.y)} 届く[${r}]）: 戻り値${got.toFixed(4)} 帯域別の生態系変化 ${bandsAll.map((k) => `帯${k}:${((b1[k] ?? 0) - (b0[k] ?? 0)).toFixed(4)}`).join(' ')} 食料値変化${(who.satiety - s0).toFixed(3)} seaEaten変化${(state.speciesTraits.seaEaten - sea0).toFixed(4)} パーツ変化${(pouchTotal() - p0).toFixed(4)} personalTaken変化${(takenOf() - t0).toFixed(4)}`);
  defs.forEach(({ sp }, i) => sp.patches.splice(0, sp.patches.length, ...saved[i]));
}
if (forced) who.species = forced;
console.log(out.join('\n'));
console.log('causal seaEat:', JSON.stringify(Object.fromEntries(Object.entries(meterOf(state).causal as Record<string, number>).filter(([k]) => k.startsWith('seaEat:')))));
