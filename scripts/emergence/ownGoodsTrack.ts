/**
 * 本人の作った・売った品の履歴（2026-12-20。設計判断項目6）の終了時の要約。測定のみ・判断へ戻さない。runOne.ts から呼ばれる。
 * 「職の名と履歴の品の食い違い」を数えるために、基準（5357348）の src/data/jobProducts.ts の固定表 JOB_PRODUCT の写しをここに置く。
 * この写しは測定の比べる先としてだけ使い、src からは読まない。
 */
import type { SimulationWorldState } from '../../src/models/WorldState';
import type { TradeKind } from '../../src/models/CommerceTypes';
import { isSocialBeing } from '../../src/models/SpeciesSociety';
import { outKindOf } from '../../src/engine/WorkRounds';

/** 基準の固定表の写し（測定の比べる先だけ） */
const OLD_JOB_PRODUCT: Record<string, readonly TradeKind[]> = {
  fisher_hunter: ['food'],
  farmer: ['food', 'mistMoss', 'herbs'],
  aquaculturist: ['food', 'rawShiohaku'],
  forester: ['materials', 'reeds'],
  miner: ['rawShiohaku'],
  herder: ['food'],
  artisan: ['tool', 'gloves'],
  apothecary: ['mistWater'],
  weaponsmith: ['weapon'],
};

const bump = (r: Record<string, number>, k: string, n = 1): void => {
  r[k] = (r[k] ?? 0) + n;
};

export function ownGoodsSummary(state: SimulationWorldState): unknown {
  const alive = state.agents.filter((a) => isSocialBeing(a));
  const bySpecies: Record<string, { people: number; withHistory: number; noHistory: number; withJob: number; withJobNoHistory: number }> = {};
  const entriesByOut: Record<string, number> = {};
  const madeByOut: Record<string, number> = {};
  const soldByOut: Record<string, number> = {};
  let entries = 0;
  let entriesMadeOnly = 0;
  let entriesSoldOnly = 0;
  let entriesBoth = 0;
  let entriesOtherThanJob = 0;
  // 職の名と履歴の品の食い違い（基準の表の写しと比べる。測定のみ）
  let jobTablePeople = 0;
  let jobTableNoneOfTable = 0;
  let jobTableHasOutside = 0;
  let jobNoTableButHistory = 0;
  const outsideByJob: Record<string, number> = {};
  for (const a of alive) {
    const sp = (bySpecies[a.species] ??= { people: 0, withHistory: 0, noHistory: 0, withJob: 0, withJobNoHistory: 0 });
    sp.people++;
    const has = a.ownGoods.length > 0;
    if (has) sp.withHistory++;
    else sp.noHistory++;
    if (a.job !== null) {
      sp.withJob++;
      if (!has) sp.withJobNoHistory++;
    }
    for (const g of a.ownGoods) {
      entries++;
      bump(entriesByOut, g.out);
      bump(madeByOut, g.out, g.made);
      bump(soldByOut, g.out, g.sold);
      if (g.made > 0 && g.sold > 0) entriesBoth++;
      else if (g.made > 0) entriesMadeOnly++;
      else entriesSoldOnly++;
      if (g.job !== a.job) entriesOtherThanJob++;
    }
    if (a.job === null) continue;
    const table = OLD_JOB_PRODUCT[a.job];
    const outs = new Set(a.ownGoods.map((g) => g.out));
    if (!table) {
      if (outs.size > 0) jobNoTableButHistory++;
      continue;
    }
    jobTablePeople++;
    const tableOuts = new Set(table.map(outKindOf));
    if (![...tableOuts].some((o) => outs.has(o))) jobTableNoneOfTable++;
    const outside = [...outs].filter((o) => !tableOuts.has(o));
    if (outside.length > 0) {
      jobTableHasOutside++;
      for (const o of outside) bump(outsideByJob, `${a.job}→${o}`);
    }
  }
  return {
    people: alive.length,
    bySpecies,
    entries,
    entriesMadeOnly,
    entriesSoldOnly,
    entriesBoth,
    entriesOtherThanJob,
    entriesByOut,
    madeByOut: Object.fromEntries(Object.entries(madeByOut).map(([k, v]) => [k, Number(v.toFixed(2))])),
    soldByOut,
    jobTablePeople,
    jobTableNoneOfTable,
    jobTableHasOutside,
    jobNoTableButHistory,
    outsideByJob,
  };
}
