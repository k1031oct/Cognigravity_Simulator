/**
 * 欲求・知性・性差の実測（複数シード長時間実測から呼ぶ。docs/desire-intellect-scale-spec-2026-12-10.md 7章・9章）
 *
 * - 欲求：軸別・方向別の目的の生成・充足・期限切れ、w3 高の人の蓄積・見栄・貸借・雇用
 * - 知性：生まれつきの値の分布、性別・世代別の推移、外れ値の数
 * - 概念の発明者の知性と性別、血統の中での発明者の性別の交代
 * - 知性の高い人が濃霧・潮珀（塩化・霧化）を避けているか
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import { DESIRE_IDS, DESIRE_LABELS, type DesireId } from '../src/models/DesireTypes';
import { INNATE_OUTLIER_LINE } from '../src/models/IntellectEndowment';

export interface DesireIntellectAgg {
  generated: Record<string, number>;
  satisfied: Record<string, number>;
  lapsed: Record<string, number>;
  money: Record<string, number>;
  /** w3 高（>0.3）とそれ以外の塩貨の標本 */
  wealthHigh: number[];
  wealthOther: number[];
  births: number;
  outliers: number;
  hist: number[];
  bySex: Record<'male' | 'female', { n: number; sum: number; outliers: number }>;
  genValues: number[][];
  inventors: { innate: number; intellect: number; sex: string }[];
  inventorPairs: { same: number; different: number };
  /** 知性の高い人（実効 ≥0.3）と低い人の、毒の場（霧の帯・満潮の浜）にいる割合と塩化＋霧化 */
  exposure: { high: [number, number, number]; low: [number, number, number] };
  protective: number;
}

export function createDesireIntellectAgg(): DesireIntellectAgg {
  const z = (): Record<string, number> => Object.fromEntries(DESIRE_IDS.map((d) => [d, 0]));
  return {
    generated: z(),
    satisfied: z(),
    lapsed: z(),
    money: {},
    wealthHigh: [],
    wealthOther: [],
    births: 0,
    outliers: 0,
    hist: new Array(11).fill(0),
    bySex: { male: { n: 0, sum: 0, outliers: 0 }, female: { n: 0, sum: 0, outliers: 0 } },
    genValues: [],
    inventors: [],
    inventorPairs: { same: 0, different: 0 },
    exposure: { high: [0, 0, 0], low: [0, 0, 0] },
    protective: 0,
  };
}

/** 途中の標本（500tick ごと） */
export function sampleDesireIntellect(agg: DesireIntellectAgg, st: SimulationWorldState): void {
  for (const a of st.agents) {
    if (a.species !== 'human' || a.age / Math.max(1, a.maxAge) < 0.2) continue;
    (a.w[2] > 0.3 ? agg.wealthHigh : agg.wealthOther).push(a.wealth);
    const e = a.effectiveIntellect >= INNATE_OUTLIER_LINE ? agg.exposure.high : agg.exposure.low;
    e[0]++;
    if (a.y < 0.26 || a.y > 0.7) e[1]++;
    e[2] += a.saltLevel + a.etherealness;
  }
}

/** ランの終わりに累計を集める */
export function collectDesireIntellect(agg: DesireIntellectAgg, st: SimulationWorldState): void {
  const ds = st.desires.stats;
  for (const d of DESIRE_IDS) {
    agg.generated[d] += ds.generated[d];
    agg.satisfied[d] += ds.satisfied[d];
    agg.lapsed[d] += ds.lapsed[d];
  }
  for (const [k, v] of Object.entries(ds)) if (typeof v === 'number') agg.money[k] = (agg.money[k] ?? 0) + v;
  const ib = st.learning.stats.intellectBirths;
  agg.births += ib.count;
  agg.outliers += ib.outliers;
  ib.hist.forEach((v, i) => (agg.hist[i] += v));
  for (const s of ['male', 'female'] as const) {
    agg.bySex[s].n += ib.bySex[s].n;
    agg.bySex[s].sum += ib.bySex[s].sum;
    agg.bySex[s].outliers += ib.bySex[s].outliers;
  }
  ib.byGen.forEach((g, i) => {
    while (agg.genValues.length <= i) agg.genValues.push([]);
    agg.genValues[i].push(...g.values);
  });
  const sexOf = new Map<number, string>();
  for (const c of st.learning.concepts) {
    if (c.parentId !== null) continue;
    agg.inventors.push({ innate: c.inventor.innate, intellect: c.inventor.intellect, sex: c.inventor.sex });
    sexOf.set(c.inventorId, c.inventor.sex);
    if (c.motiveUnit === 'salt' || c.motiveUnit === 'mist') agg.protective++;
  }
  // 血統の中の交代：親も発明者だった発明者の、親と自分の性別
  for (const c of st.learning.concepts) {
    if (c.parentId !== null) continue;
    for (const pid of [c.inventor.motherId, c.inventor.fatherId]) {
      const ps = sexOf.get(pid);
      if (!ps || pid === c.inventorId) continue;
      if (ps === c.inventor.sex) agg.inventorPairs.same++;
      else agg.inventorPairs.different++;
    }
  }
}

const median = (xs: number[]): number => {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor((s.length - 1) / 2)];
};
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

export function printDesireIntellect(agg: DesireIntellectAgg): void {
  const short = (d: DesireId): string => DESIRE_LABELS[d].split('（')[0];
  const m = agg.money;
  console.log(
    `     欲求（目的の生成/充足/期限切れ）: ${DESIRE_IDS.map((d) => `${short(d)} ${agg.generated[d]}/${agg.satisfied[d]}/${agg.lapsed[d]}`).join('・')}`
  );
  console.log(
    `       w3 高の行動: 必要を超えた蓄積 ${m.hoardReached}回（目標の平均 ${(m.hoardTargetSum / Math.max(1, m.hoardReached)).toFixed(1)}）・見栄 ${m.displays}回（見る者 延べ${m.displayWitnesses}人、見る者なしで見送り ${m.displaysNoAudience}）・` +
      `貸し ${m.loans}件（元本 ${m.loanPrincipal.toFixed(1)}、返済 ${m.repaid}・利 ${m.interestEarned.toFixed(1)}・貸し倒れ ${m.defaulted}、借りを断った ${m.loansRefused}）・雇用 ${m.hires}件（果たされた ${m.hiresDone}、報酬 ${m.wagesPaid.toFixed(1)}、利 ${m.hireProfit.toFixed(1)}）`
  );
  console.log(
    `       塩貨の中央値 w3 高（>0.3）${median(agg.wealthHigh).toFixed(1)}（標本${agg.wealthHigh.length}）／それ以外 ${median(agg.wealthOther).toFixed(1)}（標本${agg.wealthOther.length}）、` +
      `ほかの手段: 欲求からの課題 ${m.missionsByDesire}・職に留まる ${m.stayedInJob}・記録 ${m.recordsByDesire}・遠出 ${m.journeys}・自給 ${m.forages}・手放す ${m.gifts}・移住 ${m.relocations}`
  );
  const sx = agg.bySex;
  console.log(
    `     生まれつきの知性: ${agg.births}人、外れ値（≥${INNATE_OUTLIER_LINE}）${agg.outliers}人（${((agg.outliers / Math.max(1, agg.births)) * 100).toFixed(1)}%）、分布（0.05刻み）${agg.hist.join('/')}、` +
      `平均 男${(sx.male.sum / Math.max(1, sx.male.n)).toFixed(3)}（外れ値${sx.male.outliers}）・女${(sx.female.sum / Math.max(1, sx.female.n)).toFixed(3)}（外れ値${sx.female.outliers}）`
  );
  console.log(
    `       世代別の中央値: ${agg.genValues.map((v, i) => (v.length > 0 ? `${i}:${median(v).toFixed(3)}(${v.length})` : '')).filter(Boolean).join(' ')}`
  );
  const inv = agg.inventors;
  const allMed = median(agg.genValues.flat());
  console.log(
    `     概念の発明者: ${inv.length}人、生まれつきの知性の中央値 ${median(inv.map((x) => x.innate)).toFixed(3)}（生まれ全体 ${allMed.toFixed(3)}）、発明時の実効の平均 ${mean(inv.map((x) => x.intellect)).toFixed(3)}、` +
      `外れ値の割合 ${((inv.filter((x) => x.innate >= INNATE_OUTLIER_LINE).length / Math.max(1, inv.length)) * 100).toFixed(1)}%、性別 男${inv.filter((x) => x.sex === 'male').length}・女${inv.filter((x) => x.sex === 'female').length}、` +
      `親子の発明者の性別 異${agg.inventorPairs.different}・同${agg.inventorPairs.same}、塩化・霧の毒から生まれた試み ${agg.protective}`
  );
  const ex = (e: [number, number, number]): string => `毒の場にいる ${((e[1] / Math.max(1, e[0])) * 100).toFixed(1)}%・塩化＋霧化 平均${(e[2] / Math.max(1, e[0])).toFixed(1)}（標本${e[0]}）`;
  console.log(`     知性と毒の場: 実効 ≥0.3 の人 ${ex(agg.exposure.high)}／それ未満 ${ex(agg.exposure.low)}`);
}
