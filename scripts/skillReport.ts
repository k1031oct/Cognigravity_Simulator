/**
 * 技能の使われ方と収入の測定（docs/fix-plan-2-2026-12-12.md 4章）
 *
 * 技能ごとの使用・支払い・教わった数・呼び名と、通訳の定着。外から数えるだけで、世界の内側の判断には使わない。
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import { SKILL_IDS, createSkillStats, skillLabel, type SkillId, type SkillStats } from '../src/models/SkillTypes';

export interface SkillAgg {
  totals: SkillStats;
  /** 終わりの人：その技能を使ったことのある人・習熟の合計・0.25以上の人・その名で呼ばれている人 */
  people: Partial<Record<SkillId, { users: number; level: number; able: number; called: number }>>;
  /** 終わりの、1人が持つ（習熟0.25以上の）技能の数ごとの人数（0・1・2・3以上） */
  breadth: [number, number, number, number];
}

export const createSkillAgg = (): SkillAgg => ({ totals: createSkillStats(), people: {}, breadth: [0, 0, 0, 0] });

export function collectSkills(agg: SkillAgg, st: SimulationWorldState): void {
  for (const k of Object.keys(agg.totals) as (keyof SkillStats)[]) {
    const v = st.skills[k];
    if (typeof v === 'number') (agg.totals[k] as number) += v;
    else {
      const to = agg.totals[k] as Record<string, number>;
      for (const [s, n] of Object.entries(v)) to[s] = (to[s] ?? 0) + n;
    }
  }
  for (const a of st.agents) {
    let able = 0;
    for (const s of SKILL_IDS) {
      const k = a.skills[s];
      if (!k) continue;
      const p = (agg.people[s] ??= { users: 0, level: 0, able: 0, called: 0 });
      p.users++;
      p.level += k.level;
      if (k.level >= 0.25) {
        p.able++;
        able++;
      }
      if (a.label === s) p.called++;
    }
    if (a.species === 'human') agg.breadth[Math.min(3, able)]++;
  }
}

const per = (a: number, b: number, d = 2): string => (b > 0 ? (a / b).toFixed(d) : '—');
const pct = (a: number, b: number): string => (b > 0 ? `${((100 * a) / b).toFixed(1)}%` : '—');

export function printSkills(agg: SkillAgg): void {
  const t = agg.totals;
  console.log('   [技能：使われ方・収入・呼び名]');
  for (const s of SKILL_IDS) {
    if (!t.uses[s]) continue;
    const p = agg.people[s] ?? { users: 0, level: 0, able: 0, called: 0 };
    console.log(
      `     ${skillLabel(s)}：使った ${t.uses[s]!.toFixed(0)}・支払いを受けた ${t.paid[s] ?? 0}（計 ${(t.coin[s] ?? 0).toFixed(1)}塩貨・1回 ${per(t.coin[s] ?? 0, t.paid[s] ?? 0)}）・相手に持ち合わせがなく受け取れず ${t.unpaid[s] ?? 0}・教わった ${t.taught[s] ?? 0}・` +
        `この名で呼ばれ始めた ${t.labelStarts[s] ?? 0}（1回の長さ ${per(t.labelDays[s] ?? 0, t.labelStarts[s] ?? 0, 1)}生活日）・終わりに使える人 ${p.users}（習熟の平均 ${per(p.level, p.users)}・0.25以上 ${p.able}・この名の人 ${p.called}）`
    );
  }
  const days = Object.values(t.labelDays).reduce((x, y) => x + y, 0);
  console.log(`     昼の仕事と違う技能の名で呼ばれていた人日 ${t.labelOffJob}（${pct(t.labelOffJob, days)}）・治す職でない人の治療 ${t.treatedOffJob}（治せた ${t.curedOffJob}）`);
  console.log(`     終わりの人間が持つ、習熟0.25以上の技能の数：0 ${agg.breadth[0]}人・1つ ${agg.breadth[1]}人・2つ ${agg.breadth[2]}人・3つ以上 ${agg.breadth[3]}人`);
  console.log(`     通訳の定着：通訳になった人の、なってからの人日 ${t.interpreterDays}（うち通訳の名で呼ばれていた ${t.interpreterLabelDays}・${pct(t.interpreterLabelDays, t.interpreterDays)}）・なってからの仲介 ${t.mediationsAfter}（1生活日に ${per(t.mediationsAfter, t.interpreterDays)}）・なってから受け取った塩貨 ${t.coinAfter.toFixed(1)}（1生活日に ${per(t.coinAfter, t.interpreterDays)}）`);
}
