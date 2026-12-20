/**
 * 親から子への手渡し（2026-12-20。設計判断項目7）の終了時の要約。測定のみ・判断へ戻さない。runOne.ts から呼ばれる。
 * 終了時に生きている人の handOffs（渡した親・受けた子の両方に1件ずつ入る記録）を数える。亡くなった人の記録はその人と共に消えるので、
 * 実行全体の件数は FamilyMeter の「手渡し:」の欄を見る。
 */
import type { SimulationWorldState } from '../../src/models/WorldState';

export function handOffSummary(state: SimulationWorldState): unknown {
  const byGoods: Record<string, { gave: number; got: number; amountGave: number }> = {};
  let givers = 0;
  let receivers = 0;
  for (const a of state.agents) {
    let gave = false;
    let got = false;
    for (const r of a.handOffs) {
      const g = (byGoods[r.goods] ??= { gave: 0, got: 0, amountGave: 0 });
      if (r.fromId === a.id) {
        g.gave++;
        g.amountGave += r.amount;
        gave = true;
      }
      if (r.toId === a.id) {
        g.got++;
        got = true;
      }
    }
    if (gave) givers++;
    if (got) receivers++;
  }
  return { givers, receivers, byGoods };
}
