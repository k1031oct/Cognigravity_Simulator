/**
 * 種族偏差・集合知・風化欲求・欲求の対・食性の実測
 * （docs/species-deviation-spec-2026-12-10.md 6章、docs/food-ecology-spec-2026-12-10.md 3章）
 *
 * state.speciesTraits の累計をシードをまたいで足し、標本で海のバイオマスと種族別の人口・山の民の高さを数える。
 * 外から数えるだけで、世界の内側の判断には使わない。
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import type { Species } from '../src/models/types';
import { SPECIES_LIST } from '../src/models/SpeciesSociety';
import { type Moments, type SpeciesTraitStats, createSpeciesTraitStats, meanSd } from '../src/models/SpeciesEndowment';
import { seaFoodRatio } from '../src/engine/WorldLifecycleProcesses';
import { DESIRE_IDS } from '../src/models/DesireTypes';

const LABEL: Record<Species, string> = { human: '人間', abyssal: '海の民', highlander: '山の民' };

export interface TraitsAgg {
  totals: SpeciesTraitStats;
  samples: number;
  sea: number;
  seaMin: number;
  pop: Record<Species, number>;
  highlanderY: number;
  highlanderYn: number;
  desireGenerated: Record<string, number>;
  desireSatisfied: Record<string, number>;
}

export function createTraitsAgg(): TraitsAgg {
  return {
    totals: createSpeciesTraitStats(),
    samples: 0,
    sea: 0,
    seaMin: 1,
    pop: { human: 0, abyssal: 0, highlander: 0 },
    highlanderY: 0,
    highlanderYn: 0,
    desireGenerated: {},
    desireSatisfied: {},
  };
}

export function sampleTraits(agg: TraitsAgg, st: SimulationWorldState): void {
  agg.samples++;
  const sea = seaFoodRatio(st);
  agg.sea += sea;
  agg.seaMin = Math.min(agg.seaMin, sea);
  for (const a of st.agents) {
    agg.pop[a.species]++;
    if (a.species === 'highlander' && a.genesis === 'climbed') {
      agg.highlanderY += a.y;
      agg.highlanderYn++;
    }
  }
}

function addM(to: Moments, from: Moments): void {
  to.n += from.n;
  to.sum += from.sum;
  to.sumSq += from.sumSq;
}

export function collectTraits(agg: TraitsAgg, st: SimulationWorldState): void {
  const t = agg.totals;
  const s = st.speciesTraits;
  for (const sp of SPECIES_LIST) {
    addM(t.intellect[sp], s.intellect[sp]);
    addM(t.energyCap[sp], s.energyCap[sp]);
    addM(t.saltIntake[sp], s.saltIntake[sp]);
    for (let i = 0; i < 4; i++) addM(t.w[sp][i], s.w[sp][i]);
    addM(t.satiety[sp], s.satiety[sp]);
    t.starving[sp] += s.starving[sp];
    t.eaten[sp] += s.eaten[sp];
    t.ownFoodByJob[sp] += s.ownFoodByJob[sp];
    t.starvedDeaths[sp] += s.starvedDeaths[sp];
  }
  t.crystalDeposits += s.crystalDeposits;
  t.crystalReceipts += s.crystalReceipts;
  t.crystalUsed += s.crystalUsed;
  t.crystalOk += s.crystalOk;
  addM(t.crystalReceiverIntellect, s.crystalReceiverIntellect);
  t.weatherGained += s.weatherGained;
  t.weatherPulls += s.weatherPulls;
  addM(t.highlanderLifespan, s.highlanderLifespan);
  t.highlanderTidalSamples += s.highlanderTidalSamples;
  t.highlanderSamples += s.highlanderSamples;
  t.pairDrops += s.pairDrops;
  t.pairDropSum += s.pairDropSum;
  t.seaEaten += s.seaEaten;
  t.mistInhaled += s.mistInhaled;
  t.mineralsTaken += s.mineralsTaken;
  t.shiohakuTaken += s.shiohakuTaken;
  for (const id of DESIRE_IDS) {
    agg.desireGenerated[id] = (agg.desireGenerated[id] ?? 0) + st.desires.stats.generated[id];
    agg.desireSatisfied[id] = (agg.desireSatisfied[id] ?? 0) + st.desires.stats.satisfied[id];
  }
}

const ms = (m: Moments, d = 3): string => {
  const r = meanSd(m);
  return `${r.mean.toFixed(d)}±${r.sd.toFixed(d)}`;
};

export function printTraits(agg: TraitsAgg): void {
  const t = agg.totals;
  const n = Math.max(1, agg.samples);
  console.log('     種族偏差・集合知・風化欲求・欲求の対・食性');
  console.log(
    '       生まれつきの分布（平均±標準偏差）: ' +
      SPECIES_LIST.map(
        (sp) =>
          `${LABEL[sp]} 知性 ${ms(t.intellect[sp])}・体力の上限 ${ms(t.energyCap[sp], 1)}・塩化の溜まりやすさ ${ms(t.saltIntake[sp], 2)}・W ${t.w[sp].map((m) => ms(m, 2)).join('/')}`
      ).join('／')
  );
  console.log(
    `       深海の大結晶: 預け入れ ${t.crystalDeposits}・受け取り ${t.crystalReceipts}（受け取った海の民の実効の知性 ${ms(t.crystalReceiverIntellect)}）・受け取った知識の実行 ${t.crystalUsed}・成功 ${t.crystalOk}`
  );
  console.log(
    `       山の民の風化欲求: 溜まった量 ${t.weatherGained.toFixed(1)}・稜線へ帰る引きに達した ${t.weatherPulls}回、存在期間 ${ms(t.highlanderLifespan, 0)}tick（${t.highlanderLifespan.n}体）、潮間帯にいた割合 ${((t.highlanderTidalSamples / Math.max(1, t.highlanderSamples)) * 100).toFixed(1)}%・平均の高さ y=${(agg.highlanderY / Math.max(1, agg.highlanderYn)).toFixed(3)}`
  );
  console.log(
    `       欲求の対: 一方の充足で対の充足が下がった ${t.pairDrops}回（平均 ${(t.pairDropSum / Math.max(1, t.pairDrops)).toFixed(3)}）、目的の生成/充足 ${DESIRE_IDS.map((id) => `${id} ${agg.desireGenerated[id] ?? 0}/${agg.desireSatisfied[id] ?? 0}`).join('・')}`
  );
  console.log(
    '       食性: ' +
      SPECIES_LIST.map(
        (sp) =>
          `${LABEL[sp]} 食料値 ${ms(t.satiety[sp], 1)}・飢え ${((t.starving[sp] / Math.max(1, t.satiety[sp].n)) * 100).toFixed(1)}%・食べた ${t.eaten[sp].toFixed(0)}・飢えで尽きた ${t.starvedDeaths[sp]}`
      ).join('／')
  );
  console.log(
    `       食料源: 海のバイオマスを海の民が食べた ${t.seaEaten.toFixed(0)}（うち漁・養殖の職で ${t.ownFoodByJob.abyssal.toFixed(0)}）・山の民が吸った霧 ${t.mistInhaled.toFixed(0)}・鉱物 ${t.mineralsTaken.toFixed(1)}・潮珀 ${t.shiohakuTaken.toFixed(0)}、海の生食料のバイオマス 平均 ${((agg.sea / n) * 100).toFixed(0)}%・最小 ${(agg.seaMin * 100).toFixed(0)}%（収容力比）`
  );
  console.log(`       平均人口（標本） ${SPECIES_LIST.map((sp) => `${LABEL[sp]} ${(agg.pop[sp] / n).toFixed(0)}`).join('・')}`);
}
