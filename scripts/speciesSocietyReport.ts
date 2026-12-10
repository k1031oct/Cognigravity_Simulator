/**
 * 3種族の社会形成の実測（docs/three-species-society-spec-2026-12-10.md 6章）
 *
 * 種族別の学習・概念・欲求・医療・信念・職・交易の累計（state.speciesSociety）をシードをまたいで足し、
 * 500tick ごとの標本で共同体・組織・領域の所属構成（混成の数）と、混血の子がどちらの種族の仲間に属しているかを数える。
 * 「社会のレベル」のような値は世界の内側に置かないので、ここで外から数えるだけ。
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import type { WorldAgent } from '../src/models/WorldAgent';
import type { Species } from '../src/models/types';
import { SPECIES_LIST, type SpeciesSocietyStats, createSpeciesSocietyStats } from '../src/models/SpeciesSociety';

type Counts = Record<Species, number>;
const zero = (): Counts => ({ human: 0, abyssal: 0, highlander: 0 });
const LABEL: Record<Species, string> = { human: '人間', abyssal: '海の民', highlander: '山の民' };

export interface SpeciesAgg {
  totals: SpeciesSocietyStats;
  samples: number;
  pop: Counts;
  job: Counts;
  community: Counts;
  org: Counts;
  territory: Counts;
  communities: number;
  mixedCommunities: number;
  nativeOnlyCommunities: Record<string, number>;
  orgs: number;
  mixedOrgs: number;
  territories: number;
  mixedTerritories: number;
  /** 混血の子（海寄り・山寄りの人間）が、海の民・山の民のいる共同体に属していた標本数 */
  seaBornWithAbyssal: number;
  seaBornInCommunity: number;
  mountainBornWithHighlander: number;
  mountainBornInCommunity: number;
  /** 名前の付いた概念（発明者の種族別） */
  namedBySpecies: Record<Species, Map<string, number>>;
  /** 生きている概念の実体（終了時、担い手の種族別・定着） */
  establishedBySpecies: Counts;
}

export function createSpeciesAgg(): SpeciesAgg {
  return {
    totals: createSpeciesSocietyStats(),
    samples: 0,
    pop: zero(),
    job: zero(),
    community: zero(),
    org: zero(),
    territory: zero(),
    communities: 0,
    mixedCommunities: 0,
    nativeOnlyCommunities: {},
    orgs: 0,
    mixedOrgs: 0,
    territories: 0,
    mixedTerritories: 0,
    seaBornWithAbyssal: 0,
    seaBornInCommunity: 0,
    mountainBornWithHighlander: 0,
    mountainBornInCommunity: 0,
    namedBySpecies: { human: new Map(), abyssal: new Map(), highlander: new Map() },
    establishedBySpecies: zero(),
  };
}

function speciesSet(ids: readonly number[], byId: Map<number, WorldAgent>): Set<Species> {
  const s = new Set<Species>();
  for (const id of ids) {
    const a = byId.get(id);
    if (a) s.add(a.species);
  }
  return s;
}

/** 500tick ごとの標本：所属構成と混成の数 */
export function sampleSpecies(agg: SpeciesAgg, st: SimulationWorldState): void {
  agg.samples++;
  const byId = new Map(st.agents.map((a) => [a.id, a]));
  const inCommunity = new Map<number, Set<Species>>();
  for (const a of st.agents) {
    agg.pop[a.species]++;
    if (a.job !== null) agg.job[a.species]++;
    if (a.orgId !== null) agg.org[a.species]++;
    if (a.territoryId !== null) agg.territory[a.species]++;
  }
  for (const c of st.communities) {
    const sp = speciesSet(c.memberIds, byId);
    if (sp.size === 0) continue;
    agg.communities++;
    if (sp.size > 1) agg.mixedCommunities++;
    else if (!sp.has('human')) {
      const k = [...sp][0];
      agg.nativeOnlyCommunities[k] = (agg.nativeOnlyCommunities[k] ?? 0) + 1;
    }
    for (const id of c.memberIds) {
      const a = byId.get(id);
      if (!a) continue;
      agg.community[a.species]++;
      inCommunity.set(id, sp);
    }
  }
  for (const o of st.organizations) {
    const sp = speciesSet(o.memberIds, byId);
    if (sp.size === 0) continue;
    agg.orgs++;
    if (sp.size > 1) agg.mixedOrgs++;
  }
  for (const t of st.territories) {
    if (t.ruinTick !== null) continue;
    const sp = speciesSet(t.memberIds, byId);
    if (sp.size === 0) continue;
    agg.territories++;
    if (sp.size > 1) agg.mixedTerritories++;
  }
  // 混血の子：海寄り（heritage > 0.25）・山寄り（< −0.25）の人間がどちらの種族のいる共同体に属しているか
  for (const a of st.agents) {
    if (a.species !== 'human') continue;
    const sp = inCommunity.get(a.id);
    if (!sp) continue;
    if (a.heritage > 0.25) {
      agg.seaBornInCommunity++;
      if (sp.has('abyssal')) agg.seaBornWithAbyssal++;
    } else if (a.heritage < -0.25) {
      agg.mountainBornInCommunity++;
      if (sp.has('highlander')) agg.mountainBornWithHighlander++;
    }
  }
}

function addCounts(to: Counts, from: Counts): void {
  for (const k of SPECIES_LIST) to[k] += from[k];
}

/** ラン終わり：累計を足す */
export function collectSpecies(agg: SpeciesAgg, st: SimulationWorldState): void {
  const T = agg.totals;
  const S = st.speciesSociety;
  for (const key of Object.keys(T) as (keyof SpeciesSocietyStats)[]) {
    const v = S[key];
    const to = T[key];
    if (typeof v === 'number') (T as unknown as Record<string, number>)[key] = (to as number) + v;
    else if (key === 'desireGenerated' || key === 'desireSatisfied') {
      for (const sp of SPECIES_LIST) {
        const src = (v as Record<Species, Record<string, number>>)[sp];
        const dst = (to as Record<Species, Record<string, number>>)[sp];
        for (const [k, n] of Object.entries(src)) dst[k] = (dst[k] ?? 0) + n;
      }
    } else if (key === 'problems' || key === 'nativeFailures') {
      const dst = to as Record<string, number>;
      for (const [k, n] of Object.entries(v as Record<string, number>)) dst[k] = (dst[k] ?? 0) + n;
    } else addCounts(to as Counts, v as Counts);
  }
  for (const c of st.learning.concepts) {
    if (!c.named || !c.name) continue;
    const sp = c.inventorSpecies ?? 'human';
    const m = agg.namedBySpecies[sp];
    m.set(c.name, (m.get(c.name) ?? 0) + 1);
  }
  const byId = new Map(st.agents.map((a) => [a.id, a]));
  for (const inst of st.learning.instances) {
    if (inst.status !== 'established') continue;
    const c = st.learning.concepts.find((x) => x.id === inst.conceptId);
    const sp = c?.inventorSpecies ?? byId.get(inst.keeperId)?.species;
    if (sp) agg.establishedBySpecies[sp]++;
  }
}

const per = (c: Counts, pop: Counts): string =>
  SPECIES_LIST.map((sp) => `${LABEL[sp]} ${pop[sp] > 0 ? ((c[sp] / pop[sp]) * 100).toFixed(0) : '-'}%`).join('・');
const cnt = (c: Counts): string => SPECIES_LIST.map((sp) => `${LABEL[sp]} ${Math.round(c[sp])}`).join('・');
const ratio = (a: Counts, b: Counts): string =>
  SPECIES_LIST.map((sp) => `${LABEL[sp]} ${b[sp] > 0 ? ((a[sp] / b[sp]) * 100).toFixed(0) : '-'}%(${b[sp]})`).join('・');
const desires = (m: Record<string, number>): string =>
  Object.entries(m)
    .sort((x, y) => y[1] - x[1])
    .map(([k, v]) => `${k} ${v}`)
    .join('・') || 'なし';

export function printSpecies(agg: SpeciesAgg): void {
  const T = agg.totals;
  const n = Math.max(1, agg.samples);
  const avgPop: Counts = { human: agg.pop.human / n, abyssal: agg.pop.abyssal / n, highlander: agg.pop.highlander / n };
  console.log(`     3種族の社会形成（種族別。500tickごとの標本 ${agg.samples}）`);
  console.log(`       平均人口 ${cnt(avgPop)}。所属の割合 職 ${per(agg.job, agg.pop)}、共同体 ${per(agg.community, agg.pop)}、組織 ${per(agg.org, agg.pop)}、領域 ${per(agg.territory, agg.pop)}`);
  console.log(
    `       混成：共同体 ${agg.mixedCommunities}/${agg.communities}（種族だけの共同体 ${Object.entries(agg.nativeOnlyCommunities).map(([k, v]) => `${LABEL[k as Species]} ${v}`).join('・') || 'なし'}）、組織 ${agg.mixedOrgs}/${agg.orgs}、領域 ${agg.mixedTerritories}/${agg.territories}`
  );
  console.log(
    `       混血の子の所属：海寄りの子が海の民のいる共同体に ${agg.seaBornWithAbyssal}/${agg.seaBornInCommunity}、山寄りの子が山の民のいる共同体に ${agg.mountainBornWithHighlander}/${agg.mountainBornInCommunity}`
  );
  console.log(
    `       学習 生成 ${cnt(T.learnGenerated)}／照合 ${cnt(T.learnMatched)}（別の単位への転用 ${cnt(T.learnCross)}）／実行 ${cnt(T.learnExecuted)}／成功 ${cnt(T.learnOk)}／語った ${cnt(T.learnPropagated)}／取り込んだ ${cnt(T.learnAdopted)}（種族を越えて ${T.learnAdoptedCrossSpecies}）`
  );
  console.log(`       生理の失敗 ${Object.entries(T.nativeFailures).map(([k, v]) => `${k} ${v}`).join('・') || 'なし'}、問題の記憶 ${Object.entries(T.problems).sort().map(([k, v]) => `${k} ${v}`).join('・')}`);
  console.log(
    `       概念 試み ${cnt(T.conceptTried)}／名前 ${cnt(T.conceptNamed)}／廃れ ${cnt(T.conceptAbandoned)}／写し ${cnt(T.conceptCopies)}（種族を越えて ${T.conceptCrossCopies}）／変異 ${cnt(T.conceptMutants)}／語った ${cnt(T.conceptTold)}（種族を越えて ${T.conceptCrossTold}）、終了時の定着 ${cnt(agg.establishedBySpecies)}`
  );
  for (const sp of SPECIES_LIST) {
    const m = agg.namedBySpecies[sp];
    console.log(`         ${LABEL[sp]}の名前の付いた概念: ${[...m].map(([k, v]) => `${k}×${v}`).join('・') || 'なし'}`);
  }
  for (const sp of SPECIES_LIST) {
    console.log(`       欲求 ${LABEL[sp]}：生成 ${desires(T.desireGenerated[sp])}／充足 ${desires(T.desireSatisfied[sp])}`);
  }
  console.log(
    `       医療 治療者として 治療 ${cnt(T.healerTreated)}・治した ${cnt(T.healerCured)}、患者として 治療を受けた ${cnt(T.patientTreated)}・治った ${cnt(T.patientCured)}、種族を越えた治療 ${T.crossTreated}（治癒率 ${ratio(T.patientCured, T.patientTreated)}）`
  );
  console.log(
    `       信念 特異点の成立（長の種族）${cnt(T.beliefRisen)}、改宗 ${cnt(T.converts)}（種族を越えて ${T.crossConverts}）、種族を越えた継承 ${T.crossInherited}`
  );
  console.log(
    `       職 就いた ${cnt(T.jobsTaken)}・離れた ${cnt(T.jobsLeft)}、種族を越えた売り買い（買い手）${cnt(T.crossTrades)}・塩貨 ${T.crossTradeCoin.toFixed(0)}`
  );
}
