/**
 * 出生後の育ち（2026-12-20。設計判断項目8）の終了時の要約。測定のみ・判断へ戻さない。runOne.ts から呼ばれる。
 * 終了時に生きている、出生した人間の子（upbringing を持つ人）を数える。亡くなった子の記録はその子と共に消えるので、
 * 実行全体の件数は FamilyMeter の「育ち:」の欄を見る。
 */
import type { SimulationWorldState } from '../../src/models/WorldState';
import { LANG_SHORT, type LangId } from '../../src/models/LanguageTypes';

export function upbringingSummary(state: SimulationWorldState): unknown {
  let born = 0;
  let settled = 0;
  let unsettled = 0;
  let w4Formed = 0;
  let w4Unformed = 0;
  let w4Open = 0;
  let w4Zero = 0;
  const tongues: Record<string, number> = {};
  const langInputs: Record<string, number> = {};
  for (const a of state.agents) {
    const u = a.upbringing;
    if (!u) continue;
    born++;
    if (a.tongueSettled) {
      settled++;
      const k = LANG_SHORT[a.tongue];
      tongues[k] = (tongues[k] ?? 0) + 1;
    } else unsettled++;
    if (u.w4FormedTick >= 0) w4Formed++;
    else if (u.w4Unformed) w4Unformed++;
    else w4Open++;
    if (a.w[3] === 0) w4Zero++;
    u.langInputs.forEach((v, l) => {
      if (v > 0) langInputs[LANG_SHORT[l as LangId]] = (langInputs[LANG_SHORT[l as LangId]] ?? 0) + v;
    });
  }
  return { born, settled, unsettled, tongues, w4Formed, w4Unformed, w4Open, w4Zero, langInputs };
}
