/**
 * 洞窟・遺跡を脅威の巣にする測定（docs/threat-dens-spec-2026-12-13.md 測定と報告）
 *
 * シードごとの人口（最大・終了時）、巣になった洞窟・遺跡の数、襲われた件数、巣を潰した件数。評価はせず、数字をそのまま出す。
 * 終了時点の画像は writeReport.mjs が書く（inspection/）。外から数えるだけで、世界の内側の判断には使わない。
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import type { DenStats } from '../src/models/DenTypes';
import { THREAT_DEFINITIONS, type ThreatKind } from '../src/data/threats';
import { isSocialBeing } from '../src/models/SpeciesSociety';

interface SeedDens {
  seed: number;
  peopleMax: number;
  peopleEnd: number;
  stats: DenStats;
  densEnd: number;
  densEndRuin: number;
  residentsEnd: number;
  densPeak: number;
  knowers: number;
  hypotheses: Record<string, number>;
  trusted: Record<string, number>;
}

export interface DenAgg {
  seeds: SeedDens[];
  peopleMax: number;
  densPeak: number;
}

export const createDenAgg = (): DenAgg => ({ seeds: [], peopleMax: 0, densPeak: 0 });

const people = (st: SimulationWorldState): number => st.agents.filter((a) => isSocialBeing(a)).length;

export function sampleDens(agg: DenAgg, st: SimulationWorldState): void {
  agg.peopleMax = Math.max(agg.peopleMax, people(st));
  if (st.tick % 50 === 0) agg.densPeak = Math.max(agg.densPeak, st.space.places.filter((p) => p.nest !== null).length);
}

export function collectDens(agg: DenAgg, st: SimulationWorldState, seed: number): void {
  const dens = st.space.places.filter((p) => p.nest !== null);
  const hypotheses: Record<string, number> = {};
  const trusted: Record<string, number> = {};
  for (const a of st.agents) {
    for (const h of a.learning?.hypotheses ?? []) {
      if (h.unit !== 'den') continue;
      hypotheses[h.counter] = (hypotheses[h.counter] ?? 0) + 1;
      if (h.directOk >= 1 && h.directOk >= h.trials / 2) trusted[h.counter] = (trusted[h.counter] ?? 0) + 1;
    }
  }
  agg.seeds.push({
    seed,
    peopleMax: agg.peopleMax,
    peopleEnd: people(st),
    stats: structuredClone(st.space.dens),
    densEnd: dens.length,
    densEndRuin: dens.filter((p) => p.kind === 'ruin').length,
    residentsEnd: st.wild.roster.filter((w) => w.denId !== null).length,
    densPeak: agg.densPeak,
    knowers: st.agents.filter((a) => isSocialBeing(a) && a.spatial.dens.size > 0).length,
    hypotheses,
    trusted,
  });
  agg.peopleMax = 0;
  agg.densPeak = 0;
}

const COUNTER: Record<string, string> = { avoid_den: '縄張りを避ける', clear_den: '巣を潰しに行く', leave_offering: '食べ物を置いて共に暮らす' };
const list = (r: Record<string, number>, label: (k: string) => string): string => Object.entries(r).map(([k, n]) => `${label(k)} ${n}`).join('・') || 'なし';

export function printDens(agg: DenAgg): void {
  console.log('   [脅威の巣]');
  for (const s of agg.seeds) {
    const t = s.stats;
    console.log(`     シード ${s.seed}：`);
    console.log(`       人口（3種族の社会的な個体）：最大 ${s.peopleMax}・終了時 ${s.peopleEnd}`);
    console.log(`       巣になった数：洞窟 ${t.formedCave}・遺跡 ${t.formedRuin}（種類別 ${list(t.byKind, (k) => THREAT_DEFINITIONS[k as ThreatKind]?.label ?? k)}）、住み着いた個体（のべ）${t.settled}`);
    console.log(`       同時にあった巣の最大 ${s.densPeak}、終了時の巣 ${s.densEnd}（うち遺跡 ${s.densEndRuin}）・巣に住む個体 ${s.residentsEnd}`);
    console.log(`       襲われた件数：巣から出た獣に ${t.attacks}（うち縄張りの中で ${t.attacksInTerritory}）、巣から縄張りの人へ向かった回数 ${t.sorties}`);
    console.log(`       巣を潰した件数 ${t.cleared}、荒らしに行った回数 ${t.raids}、騒がしくて獣が去った ${t.vacated}、住む獣が絶えて空になった巣 ${t.diedOut}`);
    console.log(`       兆候に気づいた（のべ）${t.signsNoticed}・巣に入って痕跡に気づいた ${t.tracesNoticed}、終了時に巣を知っている人 ${s.knowers}`);
    console.log(`       対策：縄張りを避けた歩み ${t.avoidedSteps}・供え物 ${t.offerings}`);
    console.log(`       終了時の仮説（den）：${list(s.hypotheses, (k) => COUNTER[k] ?? k)}、うち自分で確かめて半分以上効いた ${list(s.trusted, (k) => COUNTER[k] ?? k)}`);
  }
}
