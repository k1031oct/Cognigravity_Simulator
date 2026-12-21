/**
 * 脅威・三種族社会・親子・月齢の測定（docs/threat-society-spec-2026-12-13.md 測定・報告）
 *
 * シードごとに、世界の終わり・人間の死・討伐／撃退／誘導・巣の位置が生息域内か・出生が拠点で起きるか・
 * 独り立ち前の子の拠点共有率・海の民の肉の割合・人間出生数・種族ごとの食料調達内訳を、数字だけ出す。評価はしない。
 * 外から数えるだけで、世界の内側の判断には使わない。
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import type { Species } from '../src/models/types';
import { FOOD_SOURCES, FOOD_SOURCE_LABELS, type FamilyStats, type FoodSourceStats, type ThreatEncounterStats } from '../src/models/ThreatSocietyTypes';
import { THREAT_DEFINITIONS, type ThreatKind } from '../src/data/threats';
import { inHabitat } from '../src/engine/space/ThreatDens';
import { JUVENILE_SIZE } from '../src/engine/WildPredators';

interface SeedRow {
  seed: number;
  endings: number;
  humanDeaths: number;
  humanDeathsByThreat: number;
  slain: number;
  repelled: number;
  byKind: Record<string, { appeared: number; slain: number; repelled: number }>;
  enc: ThreatEncounterStats;
  denChecks: number;
  denOutside: number;
  denOutsideKinds: Record<string, number>;
  family: FamilyStats;
  food: FoodSourceStats;
  wild: { births: number; bornInDen: number; matured: number; juvenilesEnd: number; rosterEnd: number };
  talkHypotheses: Record<string, number>;
  failed: string[];
}

export interface ThreatSocietyAgg {
  rows: SeedRow[];
  endings: number;
  wasDormant: boolean | null;
  denChecks: number;
  denOutside: number;
  denOutsideKinds: Record<string, number>;
}

export const createThreatSocietyAgg = (): ThreatSocietyAgg => ({ rows: [], endings: 0, wasDormant: null, denChecks: 0, denOutside: 0, denOutsideKinds: {} });

/** 毎ティック：世界の終わりを数え、50tickごとに巣の位置が生息域内かを確かめる */
export function sampleThreatSociety(agg: ThreatSocietyAgg, st: SimulationWorldState): void {
  if (agg.wasDormant === false && st.isDormantEra) agg.endings++;
  agg.wasDormant = st.isDormantEra;
  if (st.tick % 50 !== 0) return;
  for (const p of st.space.places) {
    if (!p.nest) continue;
    agg.denChecks++;
    if (!inHabitat(p.nest.kind, p.x, p.y)) {
      agg.denOutside++;
      agg.denOutsideKinds[p.nest.kind] = (agg.denOutsideKinds[p.nest.kind] ?? 0) + 1;
    }
  }
}

export function collectThreatSociety(agg: ThreatSocietyAgg, st: SimulationWorldState, seed: number): void {
  const talkHypotheses: Record<string, number> = {};
  for (const a of st.agents) {
    for (const h of a.learning?.hypotheses ?? []) {
      if (h.unit !== 'beast_talk') continue;
      talkHypotheses[h.counter] = (talkHypotheses[h.counter] ?? 0) + 1;
    }
  }
  const byKind: SeedRow['byKind'] = {};
  for (const [k, v] of Object.entries(st.threatStats.byKind)) if (v) byKind[k] = { appeared: v.appeared, slain: v.slain, repelled: v.repelled ?? 0 };
  const failed: string[] = [];
  if (agg.denOutside > 0) failed.push(`生息域の外の巣を ${agg.denOutside} 回観測`);
  agg.rows.push({
    seed,
    endings: agg.endings,
    humanDeaths: st.naturalDeaths,
    humanDeathsByThreat: st.threatStats.humanDeaths,
    slain: st.threatStats.slain,
    repelled: st.threatStats.repelled,
    byKind,
    enc: structuredClone(st.threatEncounters),
    denChecks: agg.denChecks,
    denOutside: agg.denOutside,
    denOutsideKinds: { ...agg.denOutsideKinds },
    family: structuredClone(st.family),
    food: structuredClone(st.foodSources),
    wild: {
      births: st.wild.births,
      bornInDen: st.wild.bornInDen,
      matured: st.wild.matured,
      juvenilesEnd: st.wild.roster.filter((w) => w.size < 1 && !w.apex).length,
      rosterEnd: st.wild.roster.length,
    },
    talkHypotheses,
    failed,
  });
  agg.endings = 0;
  agg.wasDormant = null;
  agg.denChecks = 0;
  agg.denOutside = 0;
  agg.denOutsideKinds = {};
}

const SPECIES_LABEL: Record<Species, string> = { human: '人間', abyssal: '海の民', highlander: '山の民' };
const SPECIES: readonly Species[] = ['human', 'abyssal', 'highlander'];
const pct = (a: number, b: number): string => (b > 0 ? `${((100 * a) / b).toFixed(1)}%` : '-');
const f1 = (x: number): string => x.toFixed(1);
const bySp = (r: Record<Species, number>): string => SPECIES.map((s) => `${SPECIES_LABEL[s]} ${r[s]}`).join('・');
const COUNTER: Record<string, string> = { learn_beast_tongue: '獣の言葉を学ぶ', ask_interpreter: '通訳を頼る', avoid_beasts: '通じない相手を避ける' };

export function printThreatSociety(agg: ThreatSocietyAgg): void {
  console.log('   [脅威・三種族社会・親子]');
  for (const r of agg.rows) {
    const fam = r.family;
    const e = r.enc;
    console.log(`     シード ${r.seed}：`);
    console.log(`       世界の終わり ${r.endings}回、人間の死 ${e.deaths.human}（うち脅威の傷がもと ${e.deathsByThreat.human}）、海の民の死 ${e.deaths.abyssal}（同 ${e.deathsByThreat.abyssal}）、山の民の死 ${e.deaths.highlander}（同 ${e.deathsByThreat.highlander}）`);
    console.log(`       討伐 ${r.slain}・撃退（傷ついて退いた）${r.repelled}・誘導（山の民の言葉で巣へ帰した）${e.guided}`);
    console.log(`       討伐した種族：${bySp(e.slainBy)}、撃退した種族：${bySp(e.repelledBy)}、傷を負わされた（のべ）：${bySp(e.hitsOn)}`);
    console.log(`       種類別（出現／討伐／撃退）：${Object.entries(r.byKind).map(([k, v]) => `${THREAT_DEFINITIONS[k as ThreatKind]?.label ?? k} ${v.appeared}/${v.slain}/${v.repelled}`).join('・') || 'なし'}`);
    console.log(`       意思疎通：試みた ${bySp(e.talkTried)}、しくじった ${bySp(e.talkFailed)}、通訳を頼って試みた ${e.talkViaInterpreter}、海の民の狩りの試み（のべ）${e.hunts.abyssal}`);
    console.log(`       終了時の仮説（beast_talk）：${Object.entries(r.talkHypotheses).map(([k, n]) => `${COUNTER[k] ?? k} ${n}`).join('・') || 'なし'}`);
    console.log(`       巣の位置：確かめた巣（50tickごと、のべ）${r.denChecks}、生息域の外 ${r.denOutside}${r.denOutside > 0 ? `（${Object.entries(r.denOutsideKinds).map(([k, n]) => `${THREAT_DEFINITIONS[k as ThreatKind]?.label ?? k} ${n}`).join('・')}）` : ''}、全て生息域内 ${r.denOutside === 0 ? 'はい' : 'いいえ'}`);
    console.log(`       脅威の発生と成長：生まれた ${r.wild.births}（うち親の巣で ${r.wild.bornInDen}）・幼体（大きさ ${JUVENILE_SIZE} から）が成体に育った ${r.wild.matured}、終了時の名簿 ${r.wild.rosterEnd}（うち育ちきらない個体 ${r.wild.juvenilesEnd}）`);
    console.log(`       人間出生数 ${fam.births}（人間どうし ${fam.birthsPure}・混血 ${fam.birthsHybrid}）、拠点で生まれた ${fam.birthsAtBase}（${pct(fam.birthsAtBase, fam.births)}）`);
    console.log(`       拠点づくり：建てた ${fam.basesBuilt}（うち既存の住まいから移した ${fam.basesMoved}）・伴侶の拠点へ移った ${fam.basesJoined}・材が足りずしくじった ${fam.baseBuildFailed}、拠点がなく懐胎を見送った（のべ）${fam.conceptionDeferred}`);
    console.log(`       独り立ち前の子の拠点共有率 ${pct(fam.sharedSamples, fam.childSamples)}（標本 ${fam.childSamples}）、親が拠点へ戻った（のべ）${fam.parentReturns}、独り立ち ${fam.independent}（平均の年齢割合 ${fam.independent > 0 ? (fam.independentAgeSum / fam.independent).toFixed(3) : '-'}）`);
    const sea = r.food.abyssal;
    const seaTotal = FOOD_SOURCES.reduce((s, k) => s + sea[k], 0);
    console.log(`       海の民の肉の割合 ${pct(sea.meat, seaTotal)}`);
    for (const s of SPECIES) {
      const row = r.food[s];
      const total = FOOD_SOURCES.reduce((x, k) => x + row[k], 0);
      console.log(`       食料調達内訳（${SPECIES_LABEL[s]}、合計 ${f1(total)}）：${FOOD_SOURCES.map((k) => `${FOOD_SOURCE_LABELS[k]} ${f1(row[k])}（${pct(row[k], total)}）`).join('・')}`);
    }
    if (r.failed.length > 0) console.log(`       失敗：${r.failed.join('、')}`);
  }
}
