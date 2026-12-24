/**
 * 蓄え場の担い手の採取（ConceptEmergence の溜め場×運び物。forageForCache）の構造確認。実走ではなく、状態を強制して processConcepts（Tick を10の倍数に）を通す（第1段階の追加修正）。
 * 使い方: npx tsx scripts/emergence/cacheForageStructureCheck.ts
 * 合成する概念：場所に溜める×物に持たせる。動機 hunger（rawFood。帯1〜6）／wound（herbs。無影シダの帯2だけ）の実体を、担い手のそばに置く。
 * 担い手の y を、その産出物の帯が手の届く帯域に（一部だけ）含まれる位置／含まれない位置／含まれるが量0／蓄えが上限の手前（切れる）にして1回通す。
 * 実体は合成の1件だけにして、他の概念・他者の食事（満腹）は一時的に外し、終わりに戻す。人間が世界にいなければ人間は種族を一時的に強制する（実走の人間ではない）。
 * 測定のための全体状態は判断へ戻さない。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { processConcepts } from '../../src/engine/ConceptEmergence';
import { aliveById } from '../../src/engine/InstitutionExpectation';
import { reachableBands } from '../../src/engine/Harvesting';
import { getSpeciesDefinition } from '../../src/models/EcosystemGrid';
import { bandAt, homelandAtLevel, homelandX } from '../../src/models/Geography';
import type { Concept, ConceptInstance } from '../../src/models/LearningTypes';
import { runBeats } from '../timescale/clock';

/** 地形の段 level の所へ置く（以前の世界の y は地形の段だった。始まりの土地の中で、横の位置は中ほど） */
const atLevel = (a: { x: number; y: number }, level: number): void => { Object.assign(a, homelandAtLevel(homelandX(0.5), level)); };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const defs = state.ecosystem.species.map((sp) => ({ sp, d: getSpeciesDefinition(sp.speciesId) }));
const out: string[] = [`人口 人間${state.agents.filter((x) => x.species === 'human').length}／山の民${state.agents.filter((x) => x.species === 'highlander').length}／海の民${state.agents.filter((x) => x.species === 'abyssal').length}（Tick5）`];
const ys = Array.from({ length: 101 }, (_, i) => i / 100);
const savedLearning = { instances: state.learning.instances, concepts: state.learning.concepts };
const savedSat = state.agents.map((x) => x.satiety);
for (const [product, motive] of [['rawFood', 'hunger'], ['herbs', 'wound']] as const) {
  const pd = defs.filter(({ d }) => d.product === product);
  const pBands = [...new Set(pd.map(({ d }) => d.band))].sort();
  out.push(`-- ${product}（動機 ${motive}）の種の帯 [${pBands}]`);
  const bandBiomass = (): Record<number, number> => {
    const o: Record<number, number> = {};
    for (const { sp, d } of pd) o[d.band] = (o[d.band] ?? 0) + sp.patches.reduce((v, p) => v + p, 0);
    return o;
  };
  for (const species of ['human', 'highlander', 'abyssal'] as const) {
    let a = state.agents.find((x) => x.species === species);
    let forcedFrom: 'highlander' | null = null;
    if (!a && species === 'human') {
      a = state.agents.find((x) => x.species === 'highlander');
      if (a) { forcedFrom = 'highlander'; a.species = 'human'; out.push('human: 実走の人間は0人。山の民1人の species を一時的に human にして強制（実走の人間ではない）'); }
    }
    if (!a) { out.push(`${species}: 該当者なし（未検証）`); continue; }
    const keeper = a;
    const has = (y: number): boolean => { atLevel(keeper, y); return reachableBands(keeper).some((b) => pBands.includes(b)); };
    const inY = ys.find(has);
    const outY = ys.find((y) => !has(y));
    const partY = ys.find((y) => { atLevel(keeper, y); const r = reachableBands(keeper); return r.some((b) => pBands.includes(b)) && pBands.some((b) => !r.includes(b)); });
    for (const [label, y, zero, stock0] of [
      ['産出物の帯が手の届く帯域に含まれる（届かない帯にも種あり）', partY ?? inY, false, 0],
      ['産出物の帯が手の届く帯域に含まれない', outY, false, 0],
      ['含まれるが量0（手の届く帯域の産出物を0にする）', partY ?? inY, true, 0],
      ['含まれる・蓄えが上限の手前（4.9。CACHE_CAP=5 で切れる）', partY ?? inY, false, 4.9],
    ] as const) {
      if (y === undefined) { out.push(`${product}/${species}/${label}: そのyが見つからない（この産出物の帯が全位置で手の届く帯域に含まれる、または含まれない）`); continue; }
      atLevel(keeper, y); keeper.energy = 100;
      const c = { id: 99001, primitives: ['store_at_place', 'carry_object'], motiveUnit: motive, motiveStruct: 0, named: false, instances: 1, abandoned: 0 } as unknown as Concept;
      // 実体の見回りの番は立てた時（foundedTick）から10 Tickごと。0 にして、下で tick を10の倍数にすると番が来る
      const inst = { id: 99002, conceptId: 99001, keeperId: keeper.id, x: keeper.x, y: keeper.y, status: 'established', stock: stock0, box: [], uses: 0, foundedTick: 0, lastUseTick: state.tick, trialUntil: 1e9 } as unknown as ConceptInstance;
      state.learning.concepts = [c];
      state.learning.instances = [inst];
      for (const x of state.agents) x.satiety = 100;
      const saved = defs.map(({ sp }) => sp.patches.slice());
      const r = reachableBands(keeper);
      if (zero) for (const { sp, d } of pd) if (r.includes(d.band)) sp.patches.fill(0);
      const b0 = bandBiomass(), e0 = keeper.energy;
      const t0 = state.tick;
      state.tick = Math.ceil((t0 + 1) / 10) * 10;
      processConcepts(state, aliveById(state));
      state.tick = t0;
      const b1 = bandBiomass();
      const d = Object.keys(b1).map((k) => `帯${k}:${(b1[+k] - b0[+k]).toFixed(4)}`).join(' ');
      out.push(`${product}/${species}/${label}（担い手の段=${y.toFixed(2)} 帯${bandAt(keeper.x, keeper.y)} 届く帯域[${r}]）: 帯域別の生態系変化 ${d} 蓄え変化${(inst.stock - stock0).toFixed(4)}（上限5） 体力変化${keeper.energy - e0}`);
      defs.forEach(({ sp }, i) => sp.patches.splice(0, sp.patches.length, ...saved[i]));
    }
    if (forcedFrom) keeper.species = forcedFrom;
  }
}
state.learning.instances = savedLearning.instances;
state.learning.concepts = savedLearning.concepts;
state.agents.forEach((x, i) => { x.satiety = savedSat[i]; });
console.log(out.join('\n'));
